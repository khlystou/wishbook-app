<?php

namespace App\Http\Controllers;

use App\Models\Project;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Support\Facades\URL;

class ProjectController extends Controller
{
    private function validateProject(Request $request): array
    {
        abort_if(strlen($request->getContent()) > 8_000_000, 413);
        $appearance = [
            'backgroundImage' => 'sometimes|nullable|string',
            'backgroundOpacity' => 'sometimes|numeric|between:0,100',
            'backgroundColor' => 'sometimes|string',
            'accentColor' => 'sometimes|string',
            'textColor' => 'sometimes|string',
        ];
        $appearanceRules = [];
        foreach ($appearance as $key => $rule) {
            $appearanceRules['book.'.$key] = $rule;
            $appearanceRules['book.pageAppearance.*.'.$key] = $rule;
        }

        $data = $request->validate([
            'book' => 'required|array',
            'book.title' => 'present|string|max:48',
            'book.recipient' => 'sometimes|string|max:100',
            'book.issued' => 'sometimes|string|max:10',
            'book.validFrom' => 'sometimes|string|max:10',
            'book.validUntil' => 'sometimes|string|max:10',
            'book.coverPalette' => 'sometimes|integer|min:0',
            'book.printFormat' => 'sometimes|string|max:20',
            'book.template' => 'sometimes|string|max:30',
            'book.pattern' => 'sometimes|string|max:30',
            'book.patternDensity' => 'sometimes|numeric',
            'book.patternSeed' => 'sometimes|numeric',
            'book.pageAppearance' => 'sometimes|array|max:32',
            'book.count' => 'required|integer|min:1|max:30',
            'book.completed' => 'sometimes|array|list|max:32',
            'book.completed.*' => 'integer|min:1|max:32|distinct',
            'book.wishes' => 'required|array|max:30',
            'book.rules' => 'required|array|min:1|max:5',
            'book.rules.*' => 'present|string|max:125',
            'book.wishes.*' => 'array',
            'book.wishes.*.text' => 'present|string|max:100',
            'book.wishes.*.art' => 'sometimes|string|max:30',
            'book.wishes.*.palette' => 'sometimes|integer|min:0',
            'book.wishes.*.image' => 'sometimes|nullable|string',
            'book.wishes.*.imageBackground' => 'sometimes|array:enabled,color,opacity',
            'book.wishes.*.imageBackground.enabled' => 'required_with:book.wishes.*.imageBackground|boolean',
            'book.wishes.*.imageBackground.color' => 'required_with:book.wishes.*.imageBackground|regex:/^#[0-9a-f]{6}$/i',
            'book.wishes.*.imageBackground.opacity' => 'required_with:book.wishes.*.imageBackground|integer|between:0,100',
            'book.wishes.*.iconLayout' => 'sometimes|array:x,y,size',
            'book.wishes.*.iconLayout.x' => 'required_with:book.wishes.*.iconLayout|numeric',
            'book.wishes.*.iconLayout.y' => 'required_with:book.wishes.*.iconLayout|numeric',
            'book.wishes.*.iconLayout.size' => 'required_with:book.wishes.*.iconLayout|numeric',
            'book.coverTitle' => 'required|string|max:55',
            'step' => 'required|integer|min:0|max:33',
            'revision' => 'sometimes|required|integer|min:1',
        ] + $appearanceRules);
        $check = function (array $values) use (&$check): void {
            foreach ($values as $key => $value) {
                if (is_array($value)) {
                    $check($value);
                    continue;
                }
                if (in_array($key, ['image', 'backgroundImage'], true) && $value) {
                    abort_unless(is_string($value) && preg_match('#^data:image/(svg\+xml|png|jpeg|webp|gif)[;,]#', $value), 422, 'Недопустимое изображение.');
                    abort_if(strlen($value) > 800000, 422, 'Изображение слишком большое.');
                }
                if (in_array($key, ['backgroundColor', 'accentColor', 'textColor'], true) && $value) {
                    abort_unless(is_string($value) && preg_match('/^#[0-9a-f]{6}$/i', $value), 422);
                }
            }
        };
        $check($data['book']);
        return $data;
    }

    public function store(Request $request)
    {
        $data = $this->validateProject($request);
        return response()->json(Project::create([
            'id' => (string) Str::uuid(), 'book' => $data['book'], 'step' => $data['step'],
        ]), 201);
    }

    public function show(Project $project)
    {
        if ($paid = $project->paidInvoice()) {
            return response()->json([
                'id' => $project->id,
                'book' => $paid->snapshot,
                'download' => URL::temporarySignedRoute('project.download', now()->addMinutes(5), ['invoice' => $paid->id], false),
            ])->header('Cache-Control', 'no-store');
        }

        $book = $project->book;
        if (!isset($book['completed'])) {
            $lastCompleted = min($project->step - 1, $book['count'] + 2);
            $book['completed'] = $lastCompleted > 0 ? range(1, $lastCompleted) : [];
            $project->book = $book;
        }
        $promo = $project->promo_code_id ? \App\Models\PromoCode::find($project->promo_code_id) : null;
        $project->setAttribute('promo', $promo ? ['code' => $promo->code, 'amount_minor' => $promo->amount()] : null);
        return response()->json($project)->header('Cache-Control', 'no-store');
    }

    public function update(Request $request, Project $project)
    {
        $data = $this->validateProject($request);
        abort_unless(isset($data['revision']), 422);
        return DB::transaction(function () use ($data, $project) {
            $current = Project::lockForUpdate()->findOrFail($project->id);
            $current->ensureEditable();
            abort_unless($current->revision === $data['revision'], 409, 'Проект изменён в другой вкладке. Обновите страницу.');
            $current->update(['book' => $data['book'], 'step' => $data['step'], 'revision' => $current->revision + 1]);
            return response()->json($current);
        });
    }

    public function destroy(Project $project)
    {
        DB::transaction(function () use ($project) {
            $current = Project::lockForUpdate()->findOrFail($project->id);
            $current->ensureEditable();
            $current->removeResources();
            if (!\App\Models\Invoice::where('project_id', $current->id)->exists()) {
                $current->forceDelete();
            } else {
                // Preserve the checkout snapshot until ExpressPay confirms the outcome.
                $current->update(['book' => []]);
                $current->delete();
            }
        });
        return response()->noContent();
    }
}

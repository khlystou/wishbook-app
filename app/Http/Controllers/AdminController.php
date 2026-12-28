<?php

namespace App\Http\Controllers;

use App\Models\Invoice;
use App\Models\Project;
use App\Models\PromoCode;
use App\Services\ExpressPay;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class AdminController extends Controller
{
    public function index(Request $request): Response
    {
        return response()->view('admin', [
            'email' => $request->user()?->can('admin') ? $request->user()->email : '',
        ])->header('Cache-Control', 'no-store');
    }

    public function login(Request $request): Response
    {
        $credentials = $request->validate(['email' => 'required|email', 'password' => 'required|string']);
        abort_unless(Auth::attempt($credentials + ['is_admin' => true]), 401, 'Неверная почта или пароль.');
        $request->session()->regenerate();

        return response()->noContent();
    }

    public function logout(Request $request): Response
    {
        Auth::logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return response()->noContent();
    }

    private function listing(Builder $query, Request $request, array $columns): JsonResponse
    {
        $request->validate(['q' => 'nullable|string|max:100', 'page' => 'sometimes|integer|min:1']);
        if ($request->filled('q')) {
            $query->where(function (Builder $filter) use ($columns, $request) {
                foreach ($columns as $column) {
                    $filter->orWhere($column, 'like', '%'.$request->input('q').'%');
                }
            });
        }

        return response()->json($query->paginate(20))->header('Cache-Control', 'no-store');
    }

    public function projects(Request $request): JsonResponse
    {
        $completed = Invoice::whereColumn('project_id', 'projects.id')->whereIn('status', ['paid', 'free']);
        $query = Project::select(['id', 'book->title as title', 'book->recipient as recipient', 'step', 'updated_at'])
            ->selectSub((clone $completed)->select('status')->orderByDesc('revision')->latest('updated_at')->limit(1), 'completion')
            ->latest('updated_at')->orderBy('id');
        if ($request->input('status') === 'draft') {
            $query->whereNotExists($completed);
        } elseif ($request->filled('status')) {
            $query->whereExists($completed->where('status', $request->string('status')->toString()));
        }

        return $this->listing($query, $request, ['id', 'book->title', 'book->recipient']);
    }

    public function invoices(Request $request): JsonResponse
    {
        $request->validate(['promo' => 'sometimes|integer|min:1']);
        $query = Invoice::leftJoin('promo_codes', 'promo_codes.id', '=', 'invoices.promo_code_id')
            ->select(['invoices.id', 'project_id', 'account_no', 'provider_id', 'amount_minor', 'status', 'created_at', 'invoices.expires_at', 'code'])
            ->when($request->filled('status'), fn ($q) => $q->where('status', (string) $request->string('status')))
            ->when($request->filled('promo'), fn ($q) => $q->where('invoices.promo_code_id', $request->integer('promo')))
            ->latest('created_at')->orderBy('invoices.id');

        return $this->listing($query, $request, ['invoices.id', 'project_id', 'account_no', 'provider_id', 'code']);
    }

    public function refresh(Invoice $invoice, ExpressPay $provider): Response
    {
        abort_unless(in_array($invoice->status, ['pending', 'partial', 'unknown'], true), 409, 'Счёт уже обработан или ещё создаётся.');
        try {
            $provider->refreshStatus($invoice);
        } catch (\Throwable $error) {
            report($error);
            abort(502, 'Не удалось проверить счёт в ExpressPay.');
        }
        abort_unless($invoice->provider_id, 409, 'Счёт пока не найден в ExpressPay.');

        return response()->noContent();
    }

    public function promos(Request $request): JsonResponse
    {
        $query = PromoCode::select('promo_codes.*')
            ->selectSub(Invoice::selectRaw('count(*)')->whereColumn('promo_code_id', 'promo_codes.id')
                ->where(fn ($q) => $q->whereNotNull('promo_redeemed_at')->orWhereNotIn('status', ['expired', 'cancelled'])), 'reserved')
            ->selectSub(Invoice::selectRaw('count(*)')->whereColumn('promo_code_id', 'promo_codes.id')->whereNotNull('promo_redeemed_at'), 'used')
            ->selectSub(Project::withTrashed()->select('id')->whereColumn('promo_code_id', 'promo_codes.id')->limit(1), 'linked_project')
            ->selectSub(Invoice::select('id')->whereColumn('promo_code_id', 'promo_codes.id')->limit(1), 'linked_invoice')
            ->orderByDesc('id');

        return $this->listing($query, $request, ['code']);
    }

    private function ensureUnused(PromoCode $promo): void
    {
        abort_if(Project::withTrashed()->where('promo_code_id', $promo->id)->exists()
            || Invoice::where('promo_code_id', $promo->id)->exists(), 409, 'Промокод уже применён. Его можно отключить.');
    }

    public function deletePromo(PromoCode $promo): Response
    {
        DB::transaction(function () use ($promo) {
            $record = PromoCode::lockForUpdate()->findOrFail($promo->id);
            $this->ensureUnused($record);
            $record->delete();
        });

        return response()->noContent();
    }

    public function save(Request $request, ?PromoCode $promo = null): Response
    {
        $request->merge(['code' => mb_strtoupper(trim((string) $request->string('code')))]);
        $data = $request->validate([
            'code' => ['required', 'string', 'max:64', 'regex:/^[\pL\pN_-]+$/u', Rule::unique('promo_codes')->ignore($promo?->id)],
            'percent' => 'required|integer|between:1,100',
            'use_limit' => 'present|nullable|integer|between:1,2147483647',
            'expires_at' => 'present|nullable|date',
            'active' => 'required|boolean',
        ], ['code.unique' => 'Такой промокод уже есть.', 'code.regex' => 'Используйте буквы, цифры, дефис или подчёркивание.']);
        if ($data['expires_at']) {
            $data['expires_at'] = $request->date('expires_at')->setTimezone(config('app.timezone'));
        }
        DB::transaction(function () use ($promo, $data) {
            $record = $promo ? PromoCode::lockForUpdate()->findOrFail($promo->id) : new PromoCode;
            $record->fill($data);
            if ($promo && $record->isDirty(['code', 'percent'])) {
                $this->ensureUnused($record);
            }
            $record->save();
        });

        return response()->noContent();
    }
}

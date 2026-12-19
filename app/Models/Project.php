<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Prunable;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;

class Project extends Model
{
    use Prunable, SoftDeletes;

    public $incrementing = false;
    protected $keyType = 'string';
    protected $guarded = [];
    protected function casts(): array
    {
        return ['book' => 'array', 'step' => 'integer', 'revision' => 'integer'];
    }

    public function paidInvoice(): ?Invoice
    {
        return Invoice::where('project_id', $this->id)->where('status', 'paid')
            ->orderByDesc('revision')->latest('updated_at')->first();
    }

    public function ensureEditable(): void
    {
        abort_if($this->paidInvoice(), 409, 'Проект оплачен и доступен только для скачивания.');
    }

    public function prunable(): Builder
    {
        return static::query()
            ->where('created_at', '<=', now()->subDay())
            ->where(fn (Builder $query) => $query->whereNotNull('deleted_at')
                ->orWhereNotExists(FreeDownload::query()->whereColumn('project_id', 'projects.id')))
            ->whereNotExists(Invoice::query()->whereColumn('project_id', 'projects.id')
                ->where(fn (Builder $query) => $query
                    ->whereNotIn('status', ['expired', 'cancelled'])
                    ->orWhereNotNull('promo_redeemed_at')));
    }

    // Called with the project locked inside a transaction.
    public function removeResources(): void
    {
        $grants = FreeDownload::where('project_id', $this->id);
        $invoices = Invoice::where('project_id', $this->id)
            ->whereIn('status', ['expired', 'cancelled'])->whereNull('promo_redeemed_at');

        $keys = $grants->pluck('id')->map(fn ($id) => 'free-'.$id)
            ->merge($invoices->pluck('id')->map(fn ($id) => 'paid-'.$id));

        PdfExport::whereKey($keys->all())->delete();
        $grants->delete();
        $invoices->delete();

        DB::afterCommit(function () use ($keys) {
            foreach ($keys as $key) {
                $path = PdfExport::path($key);
                $files = array_filter(array_merge([$path], File::glob($path.'.*.tmp')), 'is_file');
                if ($files && !File::delete($files)) {
                    logger()->warning('Could not remove a project PDF', ['export' => $key]);
                }
            }
        });
    }

    public function prune(): ?bool
    {
        return DB::transaction(function () {
            $project = static::withTrashed()->lockForUpdate()->find($this->getKey());
            if (!$project) {
                return false;
            }

            $invoices = Invoice::where('project_id', $project->id);
            // Block concurrent payment status updates until pruning commits.
            (clone $invoices)->lockForUpdate()->get(['id']);
            if (!$this->prunable()->withTrashed()->whereKey($project->id)->exists()) {
                return false;
            }

            $project->removeResources();
            return $project->forceDelete();
        });
    }
}

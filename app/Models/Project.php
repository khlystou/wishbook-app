<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Prunable;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Facades\DB;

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
            ->whereNotExists(FreeDownload::query()->whereColumn('project_id', 'projects.id'))
            ->whereNotExists(Invoice::query()->whereColumn('project_id', 'projects.id')
                ->where(fn (Builder $query) => $query
                    ->whereNotIn('status', ['expired', 'cancelled'])
                    ->orWhereNotNull('promo_redeemed_at')));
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

            $invoices->delete();
            return $project->forceDelete();
        });
    }
}

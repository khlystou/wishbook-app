<?php

namespace App\Http\Controllers;

use App\Models\Invoice;
use App\Models\PromoCode;
use Illuminate\Http\Request;
use App\Models\Project;
use App\Services\ExpressPay;
use App\Services\InvoiceAccountNumber;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Throwable;
use App\Jobs\GeneratePdf;
use App\Models\PdfExport;
use Illuminate\Support\Facades\Queue;

class PaymentController extends Controller
{
    public function applyPromo(Project $project, Request $request, ExpressPay $provider)
    {
        $code = mb_strtoupper(trim($request->validate(['code' => 'required|string|max:64'])['code']));
        return DB::transaction(function () use ($project, $provider, $code) {
            $project = Project::lockForUpdate()->findOrFail($project->id);
            $project->ensureEditable();
            $promo = PromoCode::where('code', $code)->lockForUpdate()->first();
            abort_unless($promo, 422, 'Промокод не найден.');
            $invoice = Invoice::where('project_id', $project->id)->where('revision', $project->revision)
                ->whereNotIn('status', ['expired','cancelled'])->latest()->lockForUpdate()->first();
            $promo->checkAvailable($invoice);
            if ($invoice && (int) $promo->percent !== 100) {
                abort_unless($invoice->status === 'pending' && $invoice->provider_id && $invoice->expires_at->isFuture(),
                    409, 'Проверьте статус выставленного счёта.');
                abort_unless($provider->status($invoice) === 1, 409, 'Статус счёта изменился. Проверьте оплату.');
                if ($invoice->promo_code_id != $promo->id) {
                    $provider->updateAmount($invoice, $promo->amount(), $promo->code);
                    $invoice->update(['promo_code_id' => $promo->id, 'amount_minor' => $promo->amount()]);
                }
            }
            $project->update(['promo_code_id' => $promo->id]);
            $result = ['code' => $promo->code, 'amount_minor' => $promo->amount()];
            if ((int) $promo->percent === 100) {
                $this->validateBook($project->book);
                $result['download'] = $this->completeFree($project, $promo)->downloadUrl();
            }
            return response()->json($result);
        });
    }

    public function store(Project $project, ExpressPay $provider)
    {
        $invoice = DB::transaction(function () use ($project) {
            $project = Project::lockForUpdate()->findOrFail($project->id);
            if ($completed = $project->completedInvoice()) return $completed;
            $this->validateBook($project->book);
            $promo = $project->promo_code_id ? PromoCode::lockForUpdate()->findOrFail($project->promo_code_id) : null;
            if ($promo && (int) $promo->percent === 100) {
                $promo->checkAvailable();
                return $this->completeFree($project, $promo);
            }
            abort_unless(config('expresspay.token') && config('expresspay.secret'), 503, 'Оплата ещё не настроена.');
            $previous = Invoice::where('project_id', $project->id)->where('revision', $project->revision)
                ->whereIn('status', ['creating','pending','paid','unknown'])->latest()->first();
            if ($previous && ($previous->status === 'paid' || $previous->expires_at->isFuture())) {
                return $previous;
            }
            $promo?->checkAvailable();
            $account = app(InvoiceAccountNumber::class)->reserve();
            return Invoice::create($account + [
                'id' => (string) Str::uuid(), 'project_id' => $project->id,
                'revision' => $project->revision,
                'promo_code_id' => $promo?->id, 'amount_minor' => $promo?->amount() ?? config('expresspay.price_minor'),
                'snapshot' => $project->book, 'expires_at' => now()->addDay(),
            ]);
        });
        if ($invoice->wasRecentlyCreated && $invoice->status !== 'free') {
            try {
                $invoice->update($provider->create($invoice) + ['status' => 'pending']);
            } catch (Throwable $e) {
                $invoice->update(['status' => 'unknown']);
                abort(502, 'Не удалось подтвердить создание счёта. Повторная оплата заблокирована до проверки.');
            }
        }
        return $this->present($invoice, $provider);
    }

    private function validateBook(array $book): void
    {
        abort_unless(trim($book['title'] ?? '') !== '', 422, 'Укажите название проекта.');
        for ($index = 0; $index < ($book['count'] ?? 0); $index++) {
            abort_unless(trim($book['wishes'][$index]['text'] ?? '') !== '', 422, 'Заполните все желания.');
        }
    }

    private function completeFree(Project $project, PromoCode $promo): Invoice
    {
        $account = app(InvoiceAccountNumber::class)->reserve();

        return Invoice::create($account + [
            'id' => (string) Str::uuid(),
            'project_id' => $project->id,
            'revision' => $project->revision,
            'status' => 'free',
            'promo_code_id' => $promo->id,
            'promo_redeemed_at' => now(),
            'amount_minor' => 0,
            'snapshot' => $project->book,
            'expires_at' => now(),
        ]);
    }

    public function show(Project $project, Invoice $invoice, ExpressPay $provider)
    {
        abort_unless($invoice->project_id === $project->id, 404);
        if ($invoice->status !== 'free') $provider->refreshStatus($invoice);
        return $this->present($invoice, $provider);
    }

    private function present(Invoice $invoice, ExpressPay $provider)
    {
        $pending = $invoice->status === 'pending' && $invoice->expires_at->isFuture();

        return response()->json([
            'id' => $invoice->id, 'status' => $invoice->status, 'amount' => number_format($invoice->amount_minor / 100, 2, '.', ''), 'currency' => 'BYN',
            'personal_account' => $invoice->status === 'free' ? null : '45771-1-'.$invoice->account_no,
            'payment_url' => $pending ? $invoice->payment_url : null,
            'qr' => $pending ? rescue(fn () => $provider->qr($invoice)) : null,
            'download' => in_array($invoice->status, ['paid', 'free'], true) ? $invoice->downloadUrl() : null,
        ])->header('Cache-Control', 'no-store');
    }

    public function download(Invoice $invoice)
    {
        abort_unless($invoice->status === 'paid', 403);
        return $this->downloadExport($invoice->id, $invoice->project_id, false);
    }

    public function freeDownload(Invoice $grant)
    {
        abort_unless($grant->status === 'free', 403);
        return $this->downloadExport($grant->id, $grant->project_id, true);
    }

    public function freeRender(Invoice $grant)
    {
        abort_unless($grant->status === 'free', 403);
        return response()->json(['book' => $grant->snapshot])->header('Cache-Control', 'no-store');
    }

    private function downloadExport(string $id, string $projectId, bool $free)
    {
        $key = ($free ? 'free-' : 'paid-').$id;
        $export = DB::transaction(function () use ($id, $free, $key, $projectId) {
            Project::lockForUpdate()->findOrFail($projectId);
            if ($free) Invoice::whereKey($id)->where('status', 'free')->firstOrFail();
            PdfExport::insertOrIgnore(['id' => $key, 'status' => 'new', 'created_at' => now(), 'updated_at' => now()]);
            $export = PdfExport::lockForUpdate()->findOrFail($key);
            $databaseQueue = Queue::connection('database');
            $path = PdfExport::path($key);
            clearstatcache(true, $path);
            if ($export->status === 'ready' && !is_readable($path)) {
                logger()->warning('PDF ready but file unavailable to web', ['export' => $key, 'release' => basename(base_path())]);
                $export->update(['status' => 'failed']);
            }
            if ($export->status === 'pending') {
                $queueConfig = config('queue.connections.database');
                $jobMissing = $export->queue_job_id !== null
                    ? !DB::connection($queueConfig['connection'])->table($queueConfig['table'])
                        ->where('id', $export->queue_job_id)->where('queue', 'pdf')->exists()
                    : $export->updated_at->lte(now()->subMinutes(5));

                if ($jobMissing) {
                    logger()->warning('PDF queue job missing', ['export' => $key, 'job' => $export->queue_job_id]);
                    $export->update(['status' => 'failed', 'queue_job_id' => null]);
                }
            }

            // Polling never starts a new attempt after a terminal failure.
            if ($export->status === 'failed' && request()->header('X-Pdf-Poll') === '1') return $export;
            if (in_array($export->status, ['new', 'failed'], true)) {
                $jobId = $databaseQueue->pushOn('pdf', new GeneratePdf($id, $free));
                $export->update(['status' => 'pending', 'queue_job_id' => $jobId]);
                logger()->info('PDF job enqueued', ['export' => $key, 'job' => $jobId]);
            }
            return $export;
        });

        if ($export->status === 'failed') {
            abort(503, 'Не удалось сформировать PDF. Попробуйте ещё раз.');
        }

        return $export->status === 'ready'
            ? response()->download(PdfExport::path($key), 'wishbook-'.$projectId.'.pdf', ['Cache-Control' => 'private, no-store'])
            : response()->json(['status' => 'pending'], 202, ['Cache-Control' => 'no-store', 'Retry-After' => '2']);
    }

    public function render(Invoice $invoice)
    {
        abort_unless($invoice->status === 'paid', 403);
        return response()->json(['book' => $invoice->snapshot])->header('Cache-Control', 'no-store');
    }
}

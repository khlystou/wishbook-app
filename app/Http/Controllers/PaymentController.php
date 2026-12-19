<?php

namespace App\Http\Controllers;

use App\Models\Invoice;
use App\Models\FreeDownload;
use App\Models\PromoCode;
use Illuminate\Http\Request;
use App\Models\Project;
use App\Services\ExpressPay;
use App\Services\InvoiceAccountNumber;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\URL;
use Illuminate\Support\Str;
use Throwable;
use Symfony\Component\Process\Process;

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
                    $provider->updateAmount($invoice, $promo->amount());
                    $invoice->update(['promo_code_id' => $promo->id, 'amount_minor' => $promo->amount()]);
                }
            }
            $project->update(['promo_code_id' => $promo->id]);
            return response()->json(['code' => $promo->code, 'amount_minor' => $promo->amount()]);
        });
    }

    public function store(Project $project, ExpressPay $provider)
    {
        $invoice = DB::transaction(function () use ($project) {
            $project = Project::lockForUpdate()->findOrFail($project->id);
            if ($paid = $project->paidInvoice()) return $paid;
            $book = $project->book;
            abort_unless(trim($book['title'] ?? '') !== '', 422, 'Укажите название проекта.');
            for ($index = 0; $index < ($book['count'] ?? 0); $index++) {
                abort_unless(trim($book['wishes'][$index]['text'] ?? '') !== '', 422, 'Заполните все желания.');
            }
            $grant = FreeDownload::where('project_id', $project->id)->where('revision', $project->revision)->first();
            if ($grant) return $grant;
            $promo = $project->promo_code_id ? PromoCode::lockForUpdate()->findOrFail($project->promo_code_id) : null;
            if ($promo && (int) $promo->percent === 100) {
                $promo->checkAvailable();
                return FreeDownload::create(['project_id' => $project->id, 'revision' => $project->revision,
                    'promo_code_id' => $promo->id, 'snapshot' => $book]);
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
        if ($invoice instanceof FreeDownload) {
            return response()->json(['id' => $invoice->id, 'status' => 'free', 'amount' => '0.00', 'currency' => 'BYN',
                'download' => URL::temporarySignedRoute('free.download', now()->addMinutes(5), ['grant' => $invoice->id], false),
            ])->header('Cache-Control', 'no-store');
        }
        if ($invoice->wasRecentlyCreated) {
            try {
                $invoice->update(['provider_id' => $provider->create($invoice), 'status' => 'pending']);
            } catch (Throwable $e) {
                $invoice->update(['status' => 'unknown']);
                abort(502, 'Не удалось подтвердить создание счёта. Повторная оплата заблокирована до проверки.');
            }
        }
        return $this->present($invoice, $provider);
    }

    public function show(Project $project, Invoice $invoice, ExpressPay $provider)
    {
        abort_unless($invoice->project_id === $project->id, 404);
        $provider->refreshStatus($invoice);
        return $this->present($invoice, $provider);
    }

    private function present(Invoice $invoice, ExpressPay $provider)
    {
        return response()->json([
            'id' => $invoice->id, 'status' => $invoice->status, 'amount' => number_format($invoice->amount_minor / 100, 2, '.', ''), 'currency' => 'BYN',
            'personal_account' => '45771-1-'.$invoice->account_no,
            'qr' => $invoice->status === 'pending' ? $provider->qr($invoice) : null,
            'download' => $invoice->status === 'paid'
                ? URL::temporarySignedRoute('project.download', now()->addMinutes(5), ['invoice' => $invoice->id], false) : null,
        ])->header('Cache-Control', 'no-store');
    }

    public function download(Invoice $invoice)
    {
        abort_unless($invoice->status === 'paid', 403);
        $url = URL::temporarySignedRoute('invoice.render', now()->addMinutes(2), ['invoice' => $invoice->id], false);
        return $this->exportPdf($url, $invoice->id, $invoice->project_id);
    }

    public function freeDownload(FreeDownload $grant)
    {
        $url = URL::temporarySignedRoute('free.render', now()->addMinutes(2), ['grant' => $grant->id], false);
        return $this->exportPdf($url, $grant->id, $grant->project_id, true);
    }

    public function freeRender(FreeDownload $grant)
    {
        return response()->json(['book' => $grant->snapshot])->header('Cache-Control', 'no-store');
    }

    private function exportPdf(string $url, string $id, string $projectId, bool $free = false)
    {
        $query = parse_url($url, PHP_URL_QUERY);
        $origin = (string) config('pdf.render_origin');
        if (!filter_var($origin, FILTER_VALIDATE_URL) || !in_array(parse_url($origin, PHP_URL_SCHEME), ['http', 'https'], true)) {
            logger()->warning('PDF render failed', ['stage' => 'render-origin']);
            abort(503, 'Не удалось сформировать PDF. Повторите скачивание позже.');
        }
        $target = rtrim($origin, '/').'/?render_invoice='.$id.($free ? '&free=1' : '').'&'.$query;
        $path = storage_path('app/private/'.Str::uuid().'.pdf');
        $process = new Process([config('pdf.node_path'), base_path('scripts/export-pdf.mjs')], base_path());
        $process->setTimeout(60);
        $process->setInput(json_encode(['url' => $target, 'path' => $path, 'executablePath' => config('pdf.chrome_path')]));
        try {
            $process->mustRun();
        } catch (Throwable $e) {
            // Process output may include a signed URL. Keep only the renderer's stage code.
            $output = $process->isStarted() ? $process->getErrorOutput() : '';
            preg_match('/^PDF_STAGE=([a-z0-9-]+)\r?$/m', $output, $match);
            logger()->warning('PDF render failed', [
                'stage' => $match[1] ?? 'node-process',
                'error' => get_class($e),
                'exit_code' => $process->getExitCode(),
            ]);
            @unlink($path);
            abort(503, 'Не удалось сформировать PDF. Повторите скачивание позже.');
        }
        return response()->download($path, 'wishbook-'.$projectId.'.pdf')->deleteFileAfterSend();
    }

    public function render(Invoice $invoice)
    {
        abort_unless($invoice->status === 'paid', 403);
        return response()->json(['book' => $invoice->snapshot])->header('Cache-Control', 'no-store');
    }
}

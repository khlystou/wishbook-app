<?php

namespace App\Http\Controllers;

use App\Models\Invoice;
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
    public function store(Project $project, ExpressPay $provider)
    {
        abort_unless(config('expresspay.token') && config('expresspay.secret'), 503, 'Оплата ещё не настроена.');
        $invoice = DB::transaction(function () use ($project) {
            $project = Project::lockForUpdate()->findOrFail($project->id);
            $book = $project->book;
            abort_unless(trim($book['title'] ?? '') !== '', 422, 'Укажите название проекта.');
            for ($index = 0; $index < ($book['count'] ?? 0); $index++) {
                abort_unless(trim($book['wishes'][$index]['text'] ?? '') !== '', 422, 'Заполните все желания.');
            }
            $previous = Invoice::where('project_id', $project->id)->where('revision', $project->revision)
                ->whereIn('status', ['creating','pending','paid','unknown'])->latest()->first();
            if ($previous && ($previous->status === 'paid' || $previous->expires_at->isFuture())) {
                return $previous;
            }
            $account = app(InvoiceAccountNumber::class)->reserve();
            return Invoice::create($account + [
                'id' => (string) Str::uuid(), 'project_id' => $project->id,
                'revision' => $project->revision,
                'snapshot' => $project->book, 'expires_at' => now()->addDay(),
            ]);
        });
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
        if (!$invoice->provider_id) {
            $providerId = $provider->find($invoice);
            if ($providerId) $invoice->update(['provider_id' => $providerId, 'status' => 'pending']);
        }
        if ($invoice->provider_id && $invoice->status !== 'paid') {
            $status = $provider->status($invoice);
            $invoice->update(['status' => match ($status) {
                3, 6 => 'paid', 2 => 'expired', 5 => 'cancelled',
                4 => 'partial', 7, 8 => 'refunded', 1 => 'pending', default => 'unknown',
            }]);
        }
        return $this->present($invoice, $provider);
    }

    private function present(Invoice $invoice, ExpressPay $provider)
    {
        return response()->json([
            'id' => $invoice->id, 'status' => $invoice->status, 'amount' => '6.90', 'currency' => 'BYN',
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
        $query = parse_url($url, PHP_URL_QUERY);
        $target = rtrim(config('pdf.render_origin'), '/').'/?render_invoice='.$invoice->id.'&'.$query;
        $path = storage_path('app/private/'.Str::uuid().'.pdf');
        $process = new Process([config('pdf.node_path'), base_path('../scripts/export-pdf.mjs')], base_path('..'));
        $process->setTimeout(60);
        $process->setInput(json_encode(['url' => $target, 'path' => $path, 'executablePath' => config('pdf.chrome_path')]));
        try {
            $process->mustRun();
        } catch (Throwable $e) {
            logger()->warning('PDF render failed', ['error' => get_class($e)]);
            @unlink($path);
            abort(503, 'Не удалось сформировать PDF. Повторите скачивание позже.');
        }
        return response()->download($path, 'wishbook-'.$invoice->project_id.'.pdf')->deleteFileAfterSend();
    }

    public function render(Invoice $invoice)
    {
        abort_unless($invoice->status === 'paid', 403);
        return response()->json(['book' => $invoice->snapshot])->header('Cache-Control', 'no-store');
    }
}

<?php

namespace App\Jobs;

use App\Models\FreeDownload;
use App\Models\Invoice;
use App\Models\PdfExport;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\URL;
use Illuminate\Support\Str;
use RuntimeException;
use Symfony\Component\Process\Process;
use Throwable;

class GeneratePdf implements ShouldQueue
{
    use Queueable;

    public int $timeout = 80;
    public int $tries = 2;
    public bool $failOnTimeout = true;

    public function __construct(public string $id, public bool $free) {}

    public function handle(): void
    {
        $key = $this->key();
        $path = PdfExport::path($key);
        if (!PdfExport::whereKey($key)->exists()) {
            logger()->warning('PDF job skipped: export record missing', ['export' => $key, 'release' => basename(base_path())]);
            return;
        }
        logger()->info('PDF job started', ['export' => $key, 'release' => basename(base_path())]);
        if (is_file($path)) {
            PdfExport::whereKey($key)->update(['status' => 'ready']);
            return;
        }

        if ($this->free) {
            FreeDownload::findOrFail($this->id);
        } else {
            Invoice::whereKey($this->id)->where('status', 'paid')->firstOrFail();
        }
        $origin = (string) config('pdf.render_origin');
        if (!filter_var($origin, FILTER_VALIDATE_URL) || !in_array(parse_url($origin, PHP_URL_SCHEME), ['http', 'https'], true)) {
            throw new RuntimeException('PDF render failed: render-origin.');
        }
        // Sign only when the worker starts, so time spent in the queue does not consume the TTL.
        $route = $this->free ? 'free.render' : 'invoice.render';
        $parameter = $this->free ? 'grant' : 'invoice';
        $signed = URL::temporarySignedRoute($route, now()->addMinutes(2), [$parameter => $this->id], false);
        $target = rtrim($origin, '/').'/?render_invoice='.$this->id.($this->free ? '&free=1' : '').'&'.parse_url($signed, PHP_URL_QUERY);

        File::ensureDirectoryExists(dirname($path));
        $temporary = $path.'.'.Str::uuid().'.tmp';
        $process = new Process([config('pdf.node_path'), base_path('scripts/export-pdf.mjs')], base_path());
        $process->setTimeout(60);
        $process->setInput(json_encode(['url' => $target, 'path' => $temporary, 'executablePath' => config('pdf.chrome_path')], JSON_THROW_ON_ERROR));
        try {
            $process->mustRun();
            if (!is_file($temporary) || file_get_contents($temporary, false, null, 0, 5) !== '%PDF-') {
                throw new RuntimeException('Could not publish PDF.');
            }
            DB::transaction(function () use ($key, $temporary, $path) {
                $export = PdfExport::lockForUpdate()->find($key);
                if (!$export) return;
                if (!rename($temporary, $path)) throw new RuntimeException('Could not publish PDF.');
                $export->update(['status' => 'ready']);
                logger()->info('PDF job published', ['export' => $key, 'bytes' => filesize($path)]);
            });
        } catch (Throwable $exception) {
            $output = $process->isStarted() ? $process->getErrorOutput() : '';
            preg_match('/^PDF_STAGE=([a-z0-9-]+)\r?$/m', $output, $match);
            $stage = $match[1] ?? 'node-process';
            // Avoid storing the process input or signed URL in queue failure logs.
            logger()->warning('PDF job render failed', ['export' => $key, 'stage' => $stage]);
            throw new RuntimeException('PDF render failed: '.$stage.'.');
        } finally {
            if (is_file($temporary)) File::delete($temporary);
        }
    }

    public function failed(?Throwable $exception): void
    {
        PdfExport::whereKey($this->key())->where('status', 'pending')->update(['status' => 'failed']);
        logger()->warning('PDF job failed', ['export' => $this->key(), 'error' => $exception ? $exception::class : null]);
    }

    private function key(): string
    {
        return ($this->free ? 'free-' : 'paid-').$this->id;
    }
}

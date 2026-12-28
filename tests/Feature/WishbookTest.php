<?php

namespace Tests\Feature;

use App\Models\Invoice;
use App\Models\Project;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\URL;
use Illuminate\Support\Str;
use Tests\TestCase;

class WishbookTest extends TestCase
{
    use RefreshDatabase;

    private function payload(): array
    {
        return ['book' => ['title' => 'Тест', 'count' => 1, 'coverTitle' => 'Книжка',
            'wishes' => [['text' => 'Кино']], 'rules' => ['Одно желание в день']], 'step' => 0];
    }

    public function test_pruning_removes_old_unpaid_projects_but_keeps_downloads_and_unresolved_payments(): void
    {
        $create = fn () => $this->postJson('/api/projects', $this->payload())->assertCreated()->json('id');
        $young = $create();
        $draft = $create();
        $expired = $create();
        $pending = $create();
        $paid = $create();
        $free = $create();
        Project::whereIn('id', [$draft, $expired, $pending, $paid, $free])->update(['created_at' => now()->subDay()]);

        foreach ([$expired => 'expired', $pending => 'pending', $paid => 'paid'] as $id => $status) {
            Invoice::create(['id' => (string) Str::uuid(), 'project_id' => $id, 'account_no' => $status,
                'revision' => 1, 'snapshot' => $this->payload()['book'], 'status' => $status,
                'expires_at' => now()->subMinute()]);
        }
        $this->postJson('/api/projects/'.$free.'/promo', ['code' => 'FREE100'])->assertOk();
        $this->postJson('/api/projects/'.$free.'/invoices')->assertOk()->assertJsonPath('status', 'free');

        $this->assertSame(2, (new Project)->pruneAll());
        $this->assertDatabaseMissing('projects', ['id' => $draft]);
        $this->assertDatabaseMissing('projects', ['id' => $expired]);
        $this->assertDatabaseMissing('invoices', ['project_id' => $expired]);
        foreach ([$young, $pending, $paid, $free] as $id) {
            $this->assertDatabaseHas('projects', ['id' => $id]);
        }
    }

    public function test_pdf_download_queues_once_and_retry_requires_an_explicit_request(): void
    {
        $base = '/api/projects/'.$this->postJson('/api/projects', $this->payload())->json('id');
        $this->postJson($base.'/promo', ['code' => 'FREE100'])->assertOk();
        $grant = $this->postJson($base.'/invoices')->assertOk()->json();
        $url = $grant['download'];
        $this->getJson('/api/free-downloads/'.$grant['id'])->assertForbidden();
        $this->getJson($url)->assertAccepted();
        $this->getJson($url, ['X-Pdf-Poll' => '1'])->assertAccepted();
        $this->assertDatabaseCount('jobs', 1);

        $job = new \App\Jobs\GeneratePdf($grant['id'], true);
        $job->failed(null);
        $this->getJson($url, ['X-Pdf-Poll' => '1'])->assertStatus(503);
        $this->assertDatabaseCount('jobs', 1);
        $this->getJson($url)->assertAccepted();
        $this->assertDatabaseCount('jobs', 2);

        $export = \App\Models\PdfExport::findOrFail('free-'.$grant['id']);
        \Illuminate\Support\Facades\DB::table('jobs')->where('id', $export->queue_job_id)->delete();
        $this->getJson($url, ['X-Pdf-Poll' => '1'])->assertStatus(503);
        $this->assertDatabaseCount('jobs', 1);
        $this->getJson($url)->assertAccepted();
        $this->assertDatabaseCount('jobs', 2);
    }

    public function test_paid_project_only_downloads_the_purchased_revision(): void
    {
        Http::preventStrayRequests();
        $payload = $this->payload();
        $project = $this->postJson('/api/projects', $payload)->assertCreated()->json('id');
        $url = '/api/projects/'.$project;
        $this->putJson($url, $payload + ['revision' => 1])->assertOk();
        $snapshot = $payload['book'];
        $snapshot['title'] = 'Purchased edition';
        $invoice = Invoice::create(['id' => (string) Str::uuid(), 'project_id' => $project,
            'account_no' => 'PAIDTEST', 'status' => 'paid', 'revision' => 1,
            'snapshot' => $snapshot, 'expires_at' => now()->subDay()]);

        $this->getJson($url)->assertOk()->assertJsonPath('book.title', 'Purchased edition')
            ->assertJsonStructure(['download']);
        $this->putJson($url, $payload + ['revision' => 2])->assertStatus(409);
        $this->deleteJson($url)->assertStatus(409);
        $this->postJson($url.'/promo', ['code' => 'FREE100'])->assertStatus(409);
        $this->postJson($url.'/invoices')->assertOk()->assertJsonPath('id', $invoice->id);
        $this->assertDatabaseCount('invoices', 1);
        Http::assertNothingSent();
    }

    public function test_saved_images_reach_the_print_snapshot(): void
    {
        $payload = $this->payload();
        $url = '/api/projects/'.$this->postJson('/api/projects', $payload)->assertCreated()->json('id');
        $svg = 'data:image/svg+xml;base64,'.base64_encode('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><rect width="10" height="10" fill="red"/></svg>');
        $payload['book']['backgroundImage'] = $svg;
        $payload['book']['pageAppearance']['wish-0'] = ['backgroundImage' => $svg, 'backgroundOpacity' => 50];
        $payload['book']['wishes'][0]['image'] = $svg;
        $payload['book']['wishes'][0]['imageBackground'] = ['enabled' => true, 'color' => '#cc8855', 'opacity' => 35];
        $payload['book']['wishes'][0]['iconLayout'] = ['x' => 10, 'y' => -4, 'size' => 120];
        $this->putJson($url, $payload + ['revision' => 1])->assertOk();
        $this->getJson($url)->assertOk()->assertJsonPath('book.backgroundImage', $svg)
            ->assertJsonPath('book.pageAppearance.wish-0.backgroundOpacity', 50)
            ->assertJsonPath('book.wishes.0.image', $svg);

        $this->postJson($url.'/promo', ['code' => 'FREE100'])->assertOk();
        $grant = $this->postJson($url.'/invoices')->assertOk()->json('id');
        $render = URL::temporarySignedRoute('free.render', now()->addMinute(), ['grant' => $grant], false);
        $this->getJson($render)->assertOk()->assertJsonPath('book.backgroundImage', $svg)
            ->assertJsonPath('book.pageAppearance.wish-0.backgroundImage', $svg)
            ->assertJsonPath('book.wishes.0.image', $svg)
            ->assertJsonPath('book.wishes.0.iconLayout.size', 120)
            ->assertJsonPath('book.wishes.0.imageBackground', ['enabled' => true, 'color' => '#cc8855', 'opacity' => 35]);

        $payload['book']['backgroundImage'] = 'https://example.com/background.png';
        $this->postJson('/api/projects', $payload)->assertStatus(422);
    }

    public function test_project_roundtrip_conflict_and_deletion(): void
    {
        $created = $this->postJson('/api/projects', $this->payload())->assertCreated()->json();
        $id = $created['id'];
        $this->assertTrue(Str::isUuid($id));
        $this->getJson('/api/projects/'.$id)->assertOk()->assertJsonPath('book.title', 'Тест');
        $this->putJson('/api/projects/'.$id, $this->payload() + ['revision' => 1])->assertOk()->assertJsonPath('revision', 2);
        $this->putJson('/api/projects/'.$id, $this->payload() + ['revision' => 1])->assertStatus(409);
        $this->deleteJson('/api/projects/'.$id)->assertNoContent();
        $this->getJson('/api/projects/'.$id)->assertNotFound();
    }

    public function test_sidebar_pages_survive_reload_and_recover_for_older_projects(): void
    {
        $payload = $this->payload();
        $payload['step'] = 4;
        $id = $this->postJson('/api/projects', $payload)->assertCreated()->json('id');
        $url = '/api/projects/'.$id;
        $this->getJson($url)->assertOk()->assertJsonPath('book.completed', [1, 2, 3]);
        $payload['book']['completed'] = [1, 2, 3];
        $payload['step'] = 1;
        $this->putJson($url, $payload + ['revision' => 1])->assertOk();
        $this->getJson($url)->assertOk()->assertJsonPath('book.completed', [1, 2, 3]);
    }

    public function test_account_numbers_are_globally_unique(): void
    {
        $this->travelTo(\Carbon\Carbon::parse('2026-12-17 20:59:59', 'UTC'));
        $allocator = app(\App\Services\InvoiceAccountNumber::class);
        $first = \Illuminate\Support\Facades\DB::transaction(fn () => $allocator->reserve());
        $second = \Illuminate\Support\Facades\DB::transaction(fn () => $allocator->reserve());
        $this->assertMatchesRegularExpression('/^[A-Z0-9]{8}$/', $first['account_no']);
        $this->assertNotSame($first['account_no'], $second['account_no']);
        $this->assertSame('2026-12-17', $first['account_date']);
        $this->travelTo(\Carbon\Carbon::parse('2026-12-17 21:00:00', 'UTC'));
        $nextDay = \Illuminate\Support\Facades\DB::transaction(fn () => $allocator->reserve());
        $this->assertSame('2026-12-18', $nextDay['account_date']);
        $allocator = new class($first['account_no']) extends \App\Services\InvoiceAccountNumber {
            public function __construct(private string $collision) {}
            protected function generate(): string
            {
                static $attempt = 0;
                return $attempt++ === 0 ? $this->collision : 'ZX90AB12';
            }
        };
        $reserved = \Illuminate\Support\Facades\DB::transaction(fn () => $allocator->reserve());
        $this->assertSame('ZX90AB12', $reserved['account_no']);
        $this->assertDatabaseCount('invoice_global_account_reservations', 4);
    }

    public function test_blank_project_title_is_preserved(): void
    {
        $payload = $this->payload();
        $payload['book']['title'] = '';
        $this->postJson('/api/projects', $payload)->assertCreated()->assertJsonPath('book.title', '');
    }

    public function test_payment_requires_configuration_and_cannot_download_unpaid_invoice(): void
    {
        config(['expresspay.token' => null, 'expresspay.secret' => null]);
        $id = $this->postJson('/api/projects', $this->payload())->json('id');
        $this->postJson('/api/projects/'.$id.'/invoices')->assertStatus(503);
        $this->getJson('/api/downloads/'.Str::uuid())->assertNotFound();
    }

    public function test_limited_code_reserves_three_invoices_and_releases_cancelled_slot(): void
    {
        config(['expresspay.token' => 'test', 'expresspay.secret' => 'test']);
        $number = 100;
        Http::fake(function ($request) use (&$number) {
            if (str_contains($request->url(), 'qrcode')) return Http::response(['QrCodeBody' => base64_encode('test')]);
            if (str_contains($request->url(), '/status')) return Http::response(['Status' => 5]);
            $this->assertSame('4,13', $request['Amount']);
            $this->assertMatchesRegularExpression('/^Книжка желаний: [0-9a-f]{12}\r\nПромокод: NEWYEAR2027$/uD', $request['Info']);
            return Http::response(['InvoiceNo' => ++$number]);
        });
        $projects = [];
        for ($i = 0; $i < 4; $i++) {
            $base = '/api/projects/'.$this->postJson('/api/projects', $this->payload())->json('id');
            $this->postJson($base.'/promo', ['code' => 'NEWYEAR2027'])->assertOk();
            $projects[] = $base;
        }
        foreach (array_slice($projects, 0, 3) as $base) {
            $id = $this->postJson($base.'/invoices')->assertOk()->json('id');
        }
        $this->postJson($projects[3].'/invoices')->assertStatus(422);
        $this->getJson($projects[2].'/invoices/'.$id)->assertOk()->assertJsonPath('status','cancelled');
        $this->postJson($projects[3].'/invoices')->assertOk();
        \App\Models\PromoCode::query()->update(['expires_at' => now()->subDay()]);
        $this->postJson($projects[2].'/promo', ['code' => 'NEWYEAR2027'])->assertStatus(422);
    }

    public function test_free_promo_locks_project_without_contacting_payment_provider(): void
    {
        Http::preventStrayRequests();
        config(['expresspay.token' => null, 'expresspay.secret' => null]);
        $base = '/api/projects/'.$this->postJson('/api/projects', $this->payload())->json('id');
        $this->postJson($base.'/promo', ['code' => 'free100'])->assertOk()->assertJsonPath('amount_minor', 0)
            ->assertJsonStructure(['download']);
        $this->putJson($base, $this->payload() + ['revision' => 1])->assertStatus(409);
        $this->deleteJson($base)->assertStatus(409);
        $this->postJson($base.'/promo', ['code' => 'NEWYEAR2027'])->assertStatus(409);
        $this->getJson($base)->assertOk()->assertJsonStructure(['download']);
        $grant = $this->postJson($base.'/invoices')->assertOk()->assertJsonPath('status', 'free')->json();
        $this->postJson($base.'/invoices')->assertOk()->assertJsonPath('id', $grant['id']);
        $this->assertDatabaseHas('invoices', ['status' => 'free', 'amount_minor' => 0, 'provider_id' => null]);
        $this->getJson('/api/free-render/'.$grant['id'])->assertForbidden();
        $url = URL::temporarySignedRoute('free.render', now()->addMinute(), ['grant' => $grant['id']], false);
        $this->getJson($url)->assertOk()->assertJsonPath('book.title', 'Тест');
        Http::assertNothingSent();
    }

    public function test_discounted_invoice_is_updated_and_redeemed_once(): void
    {
        config(['expresspay.token' => 'test', 'expresspay.secret' => 'test']);
        $status = 1;
        Http::fake(function ($request) use (&$status) {
            if ($request->method() === 'PUT') {
                $this->assertSame('4,13', $request['Amount']);
                $this->assertMatchesRegularExpression('/^Книжка желаний: [0-9a-f]{12}\r\nПромокод: NEWYEAR2027$/uD', $request['Info']);
                $this->assertSame('123', (string) $request['InvoiceId']);
                return Http::response(['Success' => true]);
            }
            if (str_contains($request->url(), '/status')) return Http::response(['Status' => $status]);
            if (str_contains($request->url(), 'qrcode')) return Http::response(['QrCodeBody' => base64_encode('test')]);
            return Http::response(['InvoiceNo' => 123]);
        });
        $id = $this->postJson('/api/projects', $this->payload())->json('id');
        $base = '/api/projects/'.$id;
        $invoice = $this->postJson($base.'/invoices')->assertOk()->json('id');
        $this->postJson($base.'/promo', ['code' => 'missing'])->assertStatus(422);
        $this->postJson($base.'/promo', ['code' => 'newyear2027'])->assertOk()->assertJsonPath('amount_minor', 413);
        Http::assertSent(fn ($request) => $request->method() === 'PUT');
        $this->assertDatabaseHas('invoices', ['id' => $invoice, 'amount_minor' => 413, 'promo_redeemed_at' => null]);
        $status = 3;
        $this->getJson($base.'/invoices/'.$invoice)->assertOk()->assertJsonPath('amount','4.13');
        $first = Invoice::findOrFail($invoice)->promo_redeemed_at;
        $this->assertNotNull($first);
        $this->travel(1)->minute();
        $this->getJson($base.'/invoices/'.$invoice)->assertOk();
        $this->assertSame($first, Invoice::findOrFail($invoice)->promo_redeemed_at);
    }

    public function test_manual_payment_remains_available_without_a_trusted_link_or_qr(): void
    {
        config(['expresspay.token' => 'test-token', 'expresspay.secret' => 'test-secret']);
        Http::preventStrayRequests();
        Http::fake([
            '*/invoices?*' => Http::response(['InvoiceNo' => 123, 'InvoiceUrl' => 'https://express-pay.by.example.org/test']),
            '*/qrcode/getqrcode/*' => Http::response([], 503),
        ]);
        $id = $this->postJson('/api/projects', $this->payload())->json('id');
        $this->postJson('/api/projects/'.$id.'/invoices')->assertOk()
            ->assertJsonPath('status', 'pending')
            ->assertJsonPath('payment_url', null)
            ->assertJsonPath('qr', null)
            ->assertJsonPath('download', null)
            ->assertJsonPath('personal_account', '45771-1-'.Invoice::firstOrFail()->account_no);
    }

    public function test_epos_amount_qr_and_idempotency(): void
    {
        config(['expresspay.token' => 'test-token', 'expresspay.secret' => 'test-secret']);
        Http::preventStrayRequests();
        Http::fake([
            '*/invoices?*' => Http::response(['InvoiceNo' => 123, 'InvoiceUrl' => 'https://express-pay.by/test']),
            '*/qrcode/getqrcode/*' => Http::response(['QrCodeBody' => base64_encode('test')]),
            '*/invoices/123/status*' => Http::response(['Status' => 3]),
        ]);
        $id = $this->postJson('/api/projects', $this->payload())->json('id');
        $invoice = $this->postJson('/api/projects/'.$id.'/invoices')->assertOk()
            ->assertJsonPath('amount', '5.90')->assertJsonPath('currency', 'BYN')->json();
        $this->assertSame('https://express-pay.by/test', $invoice['payment_url']);
        $this->postJson('/api/projects/'.$id.'/invoices')->assertOk()->assertJsonPath('id', $invoice['id'])
            ->assertJsonPath('payment_url', $invoice['payment_url']);
        Http::assertSent(fn ($request) => $request->method() === 'POST' && $request['ReturnInvoiceUrl'] === '1');
        $this->assertDatabaseCount('invoices', 1);
        $this->assertSame('45771-1-'.Invoice::findOrFail($invoice['id'])->account_no, $invoice['personal_account']);
        Http::assertSent(fn ($request) => $request->method() === 'POST'
            && $request['Info'] === 'Книжка желаний: '.Str::afterLast($id, '-'));
        Http::assertSent(fn ($request) => ($request['Amount'] ?? null) === '5,90' && ($request['IsAmountEditable'] ?? null) === '0');
        Http::assertSent(fn ($request) => ($request['PaymentMethodId'] ?? null) === '2');
        $this->getJson('/api/projects/'.$id.'/invoices/'.$invoice['id'])->assertOk()->assertJsonPath('status', 'paid')
            ->assertJsonPath('payment_url', null);
        $paid = Invoice::findOrFail($invoice['id']);
        $url = URL::temporarySignedRoute('invoice.render', now()->addMinute(), ['invoice' => $paid->id], false);
        $this->getJson($url)->assertOk()->assertJsonPath('book.title', 'Тест');
        $this->getJson('/api/render/'.$paid->id)->assertForbidden();
    }
}

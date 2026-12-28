<?php

namespace Tests\Feature;

use App\Models\Invoice;
use App\Models\Project;
use App\Models\PromoCode;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use Tests\TestCase;

class AdminTest extends TestCase
{
    use RefreshDatabase;

    public function test_password_option_creates_an_admin_without_prompting(): void
    {
        $email = 'cli@example.org';
        $password = 'test-password-123';
        $this->artisan('admin:create', ['email' => $email, '--password' => $password, '--no-interaction' => true])
            ->doesntExpectOutputToContain($password)
            ->assertSuccessful();
        $this->postJson('/adminpanel/login', compact('email', 'password'))->assertNoContent();
        $this->artisan('admin:create', ['email' => $email, '--password' => 'another-password'])->assertFailed();
    }

    public function test_short_admin_password_is_only_allowed_locally(): void
    {
        $options = ['email' => 'local@example.org', '--password' => 'demo12'];
        $this->artisan('admin:create', $options)->assertFailed();
        $this->assertDatabaseMissing('users', ['email' => $options['email']]);
        $this->app->detectEnvironment(fn () => 'local');
        $this->artisan('admin:create', $options)->assertSuccessful();
    }

    public function test_only_admins_can_sign_in_and_access_management_routes(): void
    {
        $this->withoutVite()->get('/adminpanel')->assertOk();
        $this->getJson('/adminpanel/projects')->assertUnauthorized();
        $user = User::factory()->create();
        $this->postJson('/adminpanel/login', ['email' => $user->email, 'password' => 'password'])->assertUnauthorized();
        $this->actingAs($user)->postJson('/adminpanel/promos')->assertForbidden();
        $this->getJson('/adminpanel/invoices')->assertForbidden();
        $this->artisan('admin:create', ['email' => 'admin@example.org'])
            ->expectsQuestion('Пароль администратора (минимум 12 символов)', 'test-password')
            ->assertSuccessful();
        $this->postJson('/adminpanel/login', ['email' => 'admin@example.org', 'password' => 'test-password'])->assertNoContent();
        $this->getJson('/adminpanel/projects')->assertOk();
        $this->postJson('/adminpanel/logout')->assertNoContent();
        $this->getJson('/adminpanel/projects')->assertUnauthorized();
    }

    private function draft(): Project
    {
        return Project::create(['id' => (string) Str::uuid(), 'book' => ['title' => 'Winter', 'recipient' => 'Анна', 'count' => 1, 'wishes' => [['text' => 'Кино']], 'rules' => ['Правило']]]);
    }

    public function test_admin_can_find_and_delete_drafts_but_completed_projects_are_locked(): void
    {
        $this->actingAs(User::factory()->create(['is_admin' => true]));
        $draft = $this->draft();
        $completed = $this->draft();
        $this->postJson("/api/projects/$completed->id/promo", ['code' => 'FREE100'])->assertOk();
        $this->getJson('/adminpanel/projects?status=draft&q=winter')->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.title', 'Winter')->assertJsonPath('data.0.id', $draft->id)->assertJsonMissingPath('data.0.book');
        $this->getJson('/adminpanel/projects?status=free')->assertJsonPath('data.0.completion', 'free');
        $this->deleteJson("/adminpanel/projects/$completed->id")->assertConflict();
        $this->deleteJson("/adminpanel/projects/$draft->id")->assertNoContent();
        $this->assertDatabaseMissing('projects', ['id' => $draft->id]);
    }

    public function test_promo_changes_preserve_checkout_and_limits(): void
    {
        $this->actingAs(User::factory()->create(['is_admin' => true]));
        $data = ['code' => ' gift ', 'percent' => 100, 'use_limit' => 1, 'expires_at' => now()->addDay()->toISOString(), 'active' => false];
        $this->postJson('/adminpanel/promos', $data)->assertNoContent();
        $promo = PromoCode::where('code', 'GIFT')->firstOrFail();
        $this->postJson('/adminpanel/promos', $data)->assertInvalid('code');
        $url = '/adminpanel/promos/'.$promo->id;
        $this->putJson($url, ['percent' => 101, 'use_limit' => 0] + $data)->assertInvalid(['percent', 'use_limit']);
        $apply = '/api/projects/'.$this->draft()->id.'/promo';
        $this->postJson($apply, ['code' => 'gift'])->assertUnprocessable();
        $this->putJson($url, ['active' => true] + $data)->assertNoContent();
        $this->postJson($apply, ['code' => 'gift'])->assertOk();
        $this->getJson('/adminpanel/promos?q=gift')->assertJsonPath('data.0.used', 1)->assertJsonPath('data.0.reserved', 1);
        $this->putJson($url, ['percent' => 10] + $data)->assertConflict();
        $this->deleteJson($url)->assertConflict();
        $this->getJson('/adminpanel/invoices?promo='.$promo->id)->assertJsonCount(1, 'data');
        $unused = PromoCode::where('code', 'NEWYEAR2027')->firstOrFail();
        $this->getJson('/adminpanel/invoices?promo='.$unused->id)->assertJsonCount(0, 'data');
        $this->deleteJson('/adminpanel/promos/'.$unused->id)->assertNoContent();
        $this->assertDatabaseMissing('promo_codes', ['id' => $unused->id]);
        $this->assertDatabaseHas('promo_codes', ['code' => 'GIFT', 'percent' => 100]);
    }

    public function test_reconciliation_uses_provider_status_and_preserves_amount(): void
    {
        $this->actingAs(User::factory()->create(['is_admin' => true]));
        config(['expresspay.token' => 'test', 'expresspay.secret' => 'test']);
        Http::fake(['*/invoices/123/status*' => Http::response(['Status' => 3])]);
        $project = $this->draft();
        $invoice = Invoice::create(['id' => (string) Str::uuid(), 'project_id' => $project->id, 'account_no' => '456',
            'revision' => 1, 'provider_id' => '123', 'amount_minor' => 343, 'snapshot' => $project->book, 'status' => 'pending', 'expires_at' => now()->addDay()]);
        $this->getJson('/adminpanel/invoices?status=pending&q=456')->assertJsonPath('data.0.id', $invoice->id)->assertJsonMissingPath('data.0.snapshot');
        $this->postJson("/adminpanel/invoices/$invoice->id/refresh")->assertNoContent();
        $this->assertDatabaseHas('invoices', ['status' => 'paid', 'amount_minor' => 343]);
        $this->postJson("/adminpanel/invoices/$invoice->id/refresh")->assertConflict();
        Http::assertSentCount(1);
    }
}

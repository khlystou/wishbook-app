<?php

namespace App\Services;

use App\Models\Invoice;
use App\Models\PromoCode;
use Illuminate\Support\Str;
use Illuminate\Support\Facades\Http;
use RuntimeException;

class ExpressPay
{
    private function request(string $method, string $path, array $params, array $signatureFields): array
    {
        $token = config('expresspay.token');
        $secret = config('expresspay.secret');
        abort_unless($token && $secret, 503, 'Оплата ещё не настроена.');
        $params = ['Token' => $token] + $params;
        $message = implode('', array_map(fn ($key) => (string) ($params[$key] ?? ''), $signatureFields));
        $params['Signature'] = strtoupper(hash_hmac('sha1', $message, $secret));
        $base = config('expresspay.sandbox')
            ? 'https://sandbox-api.express-pay.by/v1/'
            : 'https://api.express-pay.by/v1/';
        $client = Http::connectTimeout(5)->timeout(20)->acceptJson();
        // Do not retry POST: a timeout may mean the provider already created the invoice.
        $response = $method !== 'GET'
            ? $client->asForm()->send($method, $base.$path.'?token='.urlencode($token), ['form_params' => $params])
            : $client->get($base.$path . '?token=' . urlencode($token), $params);
        if ($method === 'PUT' && $response->successful() && trim($response->body()) === '') return [];
        if (!$response->successful() || !is_array($response->json()) || $response->json('Error')) {
            throw new RuntimeException('Платёжный сервис временно недоступен.');
        }
        return $response->json();
    }

    /** @return array{provider_id: string, payment_url: ?string} */
    public function create(Invoice $invoice): array
    {
        $promoCode = $invoice->promo_code_id ? PromoCode::find($invoice->promo_code_id)?->code : null;
        $params = [
            'AccountNo' => $invoice->account_no,
            'Amount' => number_format($invoice->amount_minor / 100, 2, ',', ''),
            'Currency' => '933',
            'LifeTime' => '86400',
            'Info' => $this->purpose($invoice, $promoCode),
            'IsNameEditable' => '0',
            'IsAddressEditable' => '0',
            'IsAmountEditable' => '0',
            'ReturnInvoiceUrl' => '1',
            'InvoiceType' => '1',
        ];
        $fields = ['Token','AccountNo','Amount','Currency','Expiration','Info','Surname',
            'FirstName','Patronymic','City','Street','House','Building','Apartment',
            'IsNameEditable','IsAddressEditable','IsAmountEditable','EmailNotification','ReturnInvoiceUrl','InvoiceType'];
        $result = $this->request('POST', 'invoices', $params, $fields);
        if (empty($result['InvoiceNo'])) {
            throw new RuntimeException('Платёжный сервис не вернул номер счёта.');
        }
        $url = $result['InvoiceUrl'] ?? null;
        $trusted = is_string($url) && filter_var($url, FILTER_VALIDATE_URL)
            && preg_match('~^https://(?:[a-z0-9-]+\.)*express-pay\.by/~i', $url);

        return [
            'provider_id' => (string) $result['InvoiceNo'],
            'payment_url' => $trusted ? $url : null,
        ];
    }

    public function updateAmount(Invoice $invoice, int $minor, string $promoCode): void
    {
        $params = ['InvoiceId' => $invoice->provider_id, 'Amount' => number_format($minor / 100, 2, ',', ''),
            'Currency' => '933', 'Expiration' => $invoice->expires_at->timezone('Europe/Minsk')->format('YmdHi'),
            'Info' => $this->purpose($invoice, $promoCode), 'IsNameEditable' => '0', 'IsAddressEditable' => '0', 'IsAmountEditable' => '0'];
        $this->request('PUT', 'invoices', $params, ['Token','InvoiceId','Amount','Currency','Expiration','Info',
            'Surname','FirstName','Patronymic','City','Street','House','Building','Apartment','IsNameEditable',
            'IsAddressEditable','IsAmountEditable','EmailNotification']);
    }

    private function purpose(Invoice $invoice, ?string $promoCode): string
    {
        $purpose = 'Книжка желаний: '.Str::afterLast($invoice->project_id, '-');

        return $promoCode ? $purpose."\r\nПромокод: ".$promoCode : $purpose;
    }

    public function find(Invoice $invoice): ?string
    {
        $result = $this->request('GET', 'invoices', [
            'From' => str_replace('-', '', $invoice->account_date ?? $invoice->created_at->timezone('Europe/Minsk')->toDateString()),
            'To' => str_replace('-', '', $invoice->account_date ?? $invoice->created_at->timezone('Europe/Minsk')->toDateString()),
            'AccountNo' => $invoice->account_no, 'Status' => '',
        ], ['Token','From','To','AccountNo','Status']);
        foreach ($result['Items'] ?? [] as $item) {
            if (($item['AccountNo'] ?? '') === $invoice->account_no &&
                (int) ($item['Currency'] ?? 0) === 933 &&
                (int) round((float) ($item['Amount'] ?? 0) * 100) === (int) $invoice->amount_minor) {
                return (string) $item['InvoiceNo'];
            }
        }
        return null;
    }

    public function status(Invoice $invoice): int
    {
        $result = $this->request('GET', 'invoices/'.$invoice->provider_id.'/status',
            ['InvoiceNo' => $invoice->provider_id], ['Token', 'InvoiceNo']);
        return (int) ($result['Status'] ?? 0);
    }

    public function refreshStatus(Invoice $invoice): void
    {
        if (!$invoice->provider_id) {
            $providerId = $this->find($invoice);
            if ($providerId) $invoice->update(['provider_id' => $providerId, 'status' => 'pending']);
        }
        if ($invoice->provider_id && $invoice->status !== 'paid') {
            $status = $this->status($invoice);
            $changes = ['status' => match ($status) {
                3, 6 => 'paid', 2 => 'expired', 5 => 'cancelled',
                4 => 'partial', 7, 8 => 'refunded', 1 => 'pending', default => 'unknown',
            }];
            if ($changes['status'] === 'paid' && $invoice->promo_code_id) $changes['promo_redeemed_at'] = now();
            \Illuminate\Support\Facades\DB::transaction(function () use ($invoice, $changes) {
                \App\Models\Project::withTrashed()->lockForUpdate()->find($invoice->project_id);
                Invoice::whereKey($invoice->id)->where('status', '!=', 'paid')->update($changes);
            });
            $invoice->refresh();
        }
    }

    public function qr(Invoice $invoice): string
    {
        $result = $this->request('GET', 'qrcode/getqrcode/', [
            'InvoiceId' => $invoice->provider_id, 'ViewType' => 'base64',
            'ImageWidth' => '320', 'ImageHeight' => '320', 'PaymentMethodId' => '2',
        ], ['Token', 'InvoiceId', 'ViewType', 'ImageWidth', 'ImageHeight']);
        $body = $result['QrCodeBody'] ?? '';
        if (!is_string($body) || !preg_match('/^[A-Za-z0-9+\/=]+$/', $body)) {
            throw new RuntimeException('Не удалось получить QR-код.');
        }
        return 'data:image/png;base64,'.$body;
    }
}

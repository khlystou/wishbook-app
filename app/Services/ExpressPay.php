<?php

namespace App\Services;

use App\Models\Invoice;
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
        $response = $method === 'POST'
            ? $client->asForm()->post($base.$path.'?token='.urlencode($token), $params)
            : $client->get($base.$path . '?token=' . urlencode($token), $params);
        if (!$response->successful() || !is_array($response->json()) || $response->json('Error')) {
            throw new RuntimeException('Платёжный сервис временно недоступен.');
        }
        return $response->json();
    }

    public function create(Invoice $invoice): string
    {
        $params = [
            'AccountNo' => $invoice->account_no,
            'Amount' => '6,90',
            'Currency' => '933',
            'LifeTime' => '86400',
            'Info' => 'Книжка желаний',
            'IsNameEditable' => '0',
            'IsAddressEditable' => '0',
            'IsAmountEditable' => '0',
            'ReturnInvoiceUrl' => '0',
            'InvoiceType' => '1',
        ];
        $fields = ['Token','AccountNo','Amount','Currency','Expiration','Info','Surname',
            'FirstName','Patronymic','City','Street','House','Building','Apartment',
            'IsNameEditable','IsAddressEditable','IsAmountEditable','EmailNotification','ReturnInvoiceUrl','InvoiceType'];
        $result = $this->request('POST', 'invoices', $params, $fields);
        if (empty($result['InvoiceNo'])) {
            throw new RuntimeException('Платёжный сервис не вернул номер счёта.');
        }
        return (string) $result['InvoiceNo'];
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
                (int) round((float) ($item['Amount'] ?? 0) * 100) === 690) {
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

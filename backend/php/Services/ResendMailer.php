<?php
declare(strict_types=1);

namespace Apicore\Services;

use Apicore\Core\Logger;
use Apicore\Core\ServiceUnavailableError;

final class ResendMailer
{
    private const ENDPOINT = 'https://api.resend.com/emails';
    private const TIMEOUT_SECONDS = 10;

    public function __construct(private string $apiKey, private string $from)
    {
        if ($apiKey === '' || $from === '') {
            throw new ServiceUnavailableError('Email service is not configured');
        }
    }

    public function send(string $to, string $subject, string $html, string $text): void
    {
        $curl = curl_init(self::ENDPOINT);

        if (
            PHP_OS_FAMILY === 'Windows'
            && (string) ini_get('curl.cainfo') === ''
            && defined('CURLSSLOPT_NATIVE_CA')
        ) {
            curl_setopt($curl, CURLOPT_SSL_OPTIONS, CURLSSLOPT_NATIVE_CA);
        }

        curl_setopt_array($curl, [
            CURLOPT_POST => true,
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_TIMEOUT => self::TIMEOUT_SECONDS,
            CURLOPT_HTTPHEADER => [
                'Authorization: Bearer ' . $this->apiKey,
                'Content-Type: application/json',
            ],
            CURLOPT_POSTFIELDS => json_encode([
                'from' => $this->from,
                'to' => [$to],
                'subject' => $subject,
                'html' => $html,
                'text' => $text,
            ], JSON_UNESCAPED_UNICODE),
        ]);

        $body = curl_exec($curl);
        $status = (int) curl_getinfo($curl, CURLINFO_RESPONSE_CODE);
        $curlError = curl_error($curl);
        curl_close($curl);

        if ($body === false || $status < 200 || $status >= 300) {
            $reason = $body === false ? $curlError : (string) $body;
            Logger::exception('Resend rejected the email (HTTP ' . $status . '): ' . $reason);
            throw new ServiceUnavailableError('The email could not be sent');
        }
    }
}

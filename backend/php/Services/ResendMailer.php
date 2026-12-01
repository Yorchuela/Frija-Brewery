<?php
declare(strict_types=1);

namespace Apicore\Services;

use Apicore\Core\Logger;
use Apicore\Core\ServiceUnavailableError;

/**
 * Sends email through the Resend HTTP API (https://resend.com/docs/api-reference/emails/send-email).
 *
 * Uses the curl extension; no Composer package needed. Configured with
 * RESEND_API_KEY and MAIL_FROM in .env.
 *
 * Note: while MAIL_FROM is onboarding@resend.dev (Resend's test sender),
 * Resend only delivers to the email of the Resend account owner. To send to
 * anyone, verify a domain in Resend and use an address of that domain.
 */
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

    /** Throws ServiceUnavailableError (503) if Resend does not accept the email. */
    public function send(string $to, string $subject, string $html, string $text): void
    {
        $curl = curl_init(self::ENDPOINT);

        // PHP on Windows (e.g. installed with WinGet) ships without a CA
        // bundle, so HTTPS fails with "unable to get local issuer
        // certificate". Use the Windows certificate store instead, unless
        // php.ini already points curl.cainfo to a bundle.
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
            // The reason goes to the server log, never to the client
            $reason = $body === false ? $curlError : (string) $body;
            Logger::exception('Resend rejected the email (HTTP ' . $status . '): ' . $reason);
            throw new ServiceUnavailableError('The email could not be sent');
        }
    }
}

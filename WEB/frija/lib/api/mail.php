<?php
// Envío de correos con Resend (sin dependencias, usa cURL).

function enviarCodigo(string $to, string $codigo): bool
{
    $apiKey = getenv('RESEND_API_KEY');
    $from   = getenv('MAIL_FROM') ?: 'onboarding@resend.dev';

    if (!$apiKey) {
        error_log('RESEND_API_KEY no está configurada.');
        return false;
    }

    $payload = [
        'from'    => $from,
        'to'      => [$to],
        'subject' => 'Tu código de recuperación',
        'html'    => "<div style='font-family:Arial,sans-serif'>
                        <p>Tu código de verificación es:</p>
                        <h2 style='letter-spacing:6px'>{$codigo}</h2>
                        <p>Expira en 10 minutos. Si no lo solicitaste, ignora este correo.</p>
                      </div>",
    ];

    $ch = curl_init('https://api.resend.com/emails');
    curl_setopt_array($ch, [
        CURLOPT_POST           => true,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_HTTPHEADER     => [
            'Authorization: Bearer ' . $apiKey,
            'Content-Type: application/json',
        ],
        CURLOPT_POSTFIELDS     => json_encode($payload),
        CURLOPT_TIMEOUT        => 10,
    ]);

    $respuesta = curl_exec($ch);
    $status    = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);

    if ($status !== 200) {
        error_log("Resend error ($status): $respuesta");
        return false;
    }

    return true;
}

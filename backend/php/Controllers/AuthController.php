<?php
declare(strict_types=1);

namespace Apicore\Controllers;

use Apicore\Core\RateLimiter;
use Apicore\Core\Security;
use Apicore\Core\Settings;
use Apicore\Core\UnauthorizedError;
use Apicore\Models\User;
use Apicore\Models\UserToken;
use Apicore\Services\PasswordResetService;
use Apicore\Services\ResendMailer;
use Apicore\Services\TokenService;
use ValueError;

final class AuthController extends BaseController
{
    protected const MODEL_CLASS = User::class;

    private static ?RateLimiter $limiter = null;
    private static ?string $dummyHash = null;

    public function login(array $data): array
    {
        $username = $data['Username'] ?? null;
        $password = $data['Password'] ?? null;

        if (!$username || !$password) {
            throw new ValueError('Username and Password are required');
        }

        if (!is_string($username) || !is_string($password)) {
            throw new ValueError('Username and Password must be strings');
        }

        $persistent = $data['Persistent'] ?? false;

        if (!is_bool($persistent)) {
            throw new ValueError('Persistent must be a boolean');
        }

        // Normalize username for rate limiting.
        $key = strtolower($username);
        $limiter = self::limiter();

        // Atomically checks and registers the login attempt.
        $limiter->attempt($key);

        // FRIJA uses email as the login identifier.
        $user = $this->model->findByUsername($username);

        // Always verify a password to reduce account enumeration
        // through timing differences.
        $passwordHash = $user !== null
            ? (string) $user['password']
            : self::dummyHash();

        $passwordValid = Security::verifyPassword(
            $password,
            $passwordHash
        );

        if (
            $user === null
            || $user['status'] !== 'ACTIVE'
            || !$passwordValid
        ) {
            throw new UnauthorizedError('Invalid credentials');
        }

        // Successful login clears the attempt counter.
        $limiter->reset($key);

        $settings = Settings::instance();
        $tokens = new UserToken();

        try {
            $tokens->deleteExpired();

            [$token, $payload] = TokenService::generateToken(
                (int) $user['user_id'],
                (string) $user['role'],
                $settings->TOKEN_LIFETIME_MINUTES,
                $settings->TOKEN_MIN_REMAINING_MINUTES,
                $persistent,
                $tokens,
            );
        } finally {
            $tokens->close();
        }

        return TokenService::buildTokenResponse($token, $payload);
    }

    public function logout(): void
    {
        TokenService::revokeToken((string) $this->authToken);
    }

    // --- Password recovery: /auth/forgot-password, /verify-code, /reset-password ---

    /** Emails sent per address every 15 minutes. */
    private const RESET_EMAILS = 3;
    /** Code checks per address every 15 minutes (1,000,000 possible codes). */
    private const RESET_CHECKS = 5;
    private const MIN_PASSWORD = 8;

    /**
     * Step 1: email a 6-digit code. Always answers the same, whether the
     * email exists or not, so it cannot be used to find accounts.
     */
    public function forgotPassword(array $data): void
    {
        $email = self::emailFrom($data);
        $settings = Settings::instance();

        // Configuration problems are reported before anything else (503)
        $service = new PasswordResetService($settings->PASSWORD_RESET_SECRET);
        $mailer = new ResendMailer($settings->RESEND_API_KEY, $settings->MAIL_FROM);

        (new RateLimiter(self::RESET_EMAILS))->attempt('reset-send|' . $email);

        $user = $this->model->findByUsername($email);
        if ($user === null || $user['status'] !== 'ACTIVE') {
            return;
        }

        $code = $service->codeFor((int) $user['user_id'], (string) $user['password']);
        $name = htmlspecialchars((string) $user['first_name'], ENT_QUOTES);
        $minutes = intdiv(PasswordResetService::CODE_WINDOW_SECONDS, 60);

        $mailer->send(
            (string) $user['email'],
            "Tu código para restablecer la contraseña: $code",
            '<div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;color:#1f2420">'
            . "<h2 style=\"margin-bottom:4px\">Hola, $name</h2>"
            . '<p>Recibimos una solicitud para restablecer la contraseña de tu cuenta FRIJA.</p>'
            . '<p>Tu código de verificación es:</p>'
            . "<p style=\"font-size:32px;font-weight:bold;letter-spacing:8px;margin:16px 0\">$code</p>"
            . "<p>Vence en $minutes minutos. Si no fuiste tú, ignora este correo: tu contraseña no cambiará.</p>"
            . '</div>',
            "Hola, {$user['first_name']}.\n\nTu código para restablecer la contraseña de FRIJA es: $code\n"
            . "Vence en $minutes minutos. Si no fuiste tú, ignora este correo.",
        );
    }

    /**
     * Step 2: check the code and return a short-lived token for step 3.
     *
     * @return array{reset_token: string}
     */
    public function verifyCode(array $data): array
    {
        $email = self::emailFrom($data);
        $code = $data['Code'] ?? null;
        if (!is_string($code) || $code === '') {
            throw new ValueError('Code is required');
        }

        $service = new PasswordResetService(Settings::instance()->PASSWORD_RESET_SECRET);
        $limiter = new RateLimiter(self::RESET_CHECKS);
        $key = 'reset-check|' . $email;
        $limiter->attempt($key);

        $user = $this->model->findByUsername($email);
        if (
            $user === null
            || $user['status'] !== 'ACTIVE'
            || !$service->checkCode((int) $user['user_id'], (string) $user['password'], trim($code))
        ) {
            throw new UnauthorizedError('Invalid or expired code');
        }

        $limiter->reset($key);

        return ['reset_token' => $service->tokenFor((int) $user['user_id'], (string) $user['password'])];
    }

    /** Step 3: save the new password and close every open session. */
    public function resetPassword(array $data): void
    {
        $email = self::emailFrom($data);
        $token = $data['ResetToken'] ?? null;
        $password = $data['NewPassword'] ?? null;

        if (!is_string($token) || $token === '') {
            throw new ValueError('ResetToken is required');
        }
        if (!is_string($password) || strlen($password) < self::MIN_PASSWORD) {
            throw new ValueError('NewPassword must be at least ' . self::MIN_PASSWORD . ' characters');
        }

        $service = new PasswordResetService(Settings::instance()->PASSWORD_RESET_SECRET);

        $user = $this->model->findByUsername($email);
        if ($user === null || $user['status'] !== 'ACTIVE') {
            throw new UnauthorizedError('Invalid or expired reset token');
        }

        $userId = (int) $user['user_id'];
        $service->checkToken($token, $userId, (string) $user['password']);

        // Changing the hash also invalidates this token and any emailed code
        $this->model->update($userId, ['password' => Security::hashPassword($password)]);

        $tokens = new UserToken();
        try {
            $tokens->deleteByUser($userId);
        } finally {
            $tokens->close();
        }

        // The user can log in right away even after failed attempts
        self::limiter()->reset(strtolower($email));
    }

    /** Lower-cased, validated "Email" field. */
    private static function emailFrom(array $data): string
    {
        $email = $data['Email'] ?? null;
        if (!is_string($email) || trim($email) === '') {
            throw new ValueError('Email is required');
        }

        $email = strtolower(trim($email));
        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
            throw new ValueError('Email must be a valid email address');
        }

        return $email;
    }

    private static function limiter(): RateLimiter
    {
        return self::$limiter ??= new RateLimiter();
    }

    private static function dummyHash(): string
    {
        return self::$dummyHash ??= Security::hashPassword('timing-equalizer');
    }
}

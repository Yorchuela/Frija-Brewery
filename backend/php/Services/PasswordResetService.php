<?php
declare(strict_types=1);

namespace Apicore\Services;

use Apicore\Core\Security;
use Apicore\Core\ServiceUnavailableError;
use Apicore\Core\UnauthorizedError;

/**
 * Password recovery without a database table (frija_api cannot CREATE).
 *
 * - The 6-digit code is an HMAC of the user id, the CURRENT password hash and
 *   a 10-minute time window, signed with PASSWORD_RESET_SECRET. Nothing is
 *   stored: the server recomputes it to check it. Because it depends on the
 *   password hash, every code stops working as soon as the password changes.
 * - The reset token (step 3) is a signed, 10-minute payload bound to the same
 *   password hash, so it can be used only once.
 *
 * Guessing is prevented by the rate limiter in AuthController (few attempts
 * against 1,000,000 possible codes).
 */
final class PasswordResetService
{
    public const CODE_WINDOW_SECONDS = 600;  // a code lasts 10 to 20 minutes
    public const TOKEN_LIFETIME_SECONDS = 600;

    public function __construct(private string $secret)
    {
        if (strlen($secret) < 32) {
            throw new ServiceUnavailableError('Password recovery is not configured');
        }
    }

    /** Code to email right now. */
    public function codeFor(int $userId, string $passwordHash, ?int $now = null): string
    {
        return $this->code($userId, $passwordHash, $this->window($now));
    }

    /** Valid in the current window and the previous one (10 to 20 minutes). */
    public function checkCode(int $userId, string $passwordHash, string $code, ?int $now = null): bool
    {
        if (!preg_match('/^\d{6}$/', $code)) {
            return false;
        }

        $window = $this->window($now);
        foreach ([$window, $window - 1] as $w) {
            if (hash_equals($this->code($userId, $passwordHash, $w), $code)) {
                return true;
            }
        }

        return false;
    }

    /** Signed token that allows ONE password change for 10 minutes. */
    public function tokenFor(int $userId, string $passwordHash, ?int $now = null): string
    {
        $payload = Security::base64UrlEncode((string) json_encode([
            'uid' => $userId,
            'exp' => ($now ?? time()) + self::TOKEN_LIFETIME_SECONDS,
            'ph' => hash('sha256', $passwordHash),
        ]));

        return $payload . '.' . $this->sign('token|' . $payload);
    }

    /**
     * Check a reset token against the user's current password hash.
     * Throws UnauthorizedError (401) when it is invalid, expired or used.
     */
    public function checkToken(string $token, int $userId, string $passwordHash, ?int $now = null): void
    {
        $parts = explode('.', $token);
        if (count($parts) !== 2 || !hash_equals($this->sign('token|' . $parts[0]), $parts[1])) {
            throw new UnauthorizedError('Invalid or expired reset token');
        }

        $data = json_decode(Security::base64UrlDecode($parts[0]), true);
        if (
            !is_array($data)
            || ($data['uid'] ?? null) !== $userId
            || !is_int($data['exp'] ?? null)
            || $data['exp'] <= ($now ?? time())
            // The password already changed: the token was used
            || !hash_equals((string) ($data['ph'] ?? ''), hash('sha256', $passwordHash))
        ) {
            throw new UnauthorizedError('Invalid or expired reset token');
        }
    }

    private function window(?int $now): int
    {
        return intdiv($now ?? time(), self::CODE_WINDOW_SECONDS);
    }

    private function code(int $userId, string $passwordHash, int $window): string
    {
        $mac = hash_hmac('sha256', "code|$userId|$passwordHash|$window", $this->secret, true);
        // First 4 bytes as an unsigned integer, reduced to 6 digits
        $number = unpack('N', substr($mac, 0, 4))[1] % 1000000;

        return str_pad((string) $number, 6, '0', STR_PAD_LEFT);
    }

    private function sign(string $data): string
    {
        return Security::base64UrlEncode(hash_hmac('sha256', $data, $this->secret, true));
    }
}

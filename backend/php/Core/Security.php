<?php
declare(strict_types=1);

namespace Apicore\Core;

use ValueError;

final class Security
{
    public const HASH_ALGORITHM = 'pbkdf2_sha256';
    public const HASH_ITERATIONS = 100000;

    // --- Password hashing ---

    public static function hashPassword(string $password): string
    {
        $salt = bin2hex(random_bytes(16));

        $digest = hash_pbkdf2(
            'sha256',
            $password,
            hex2bin($salt),
            self::HASH_ITERATIONS,
            0,
            false
        );

        return self::HASH_ALGORITHM . '$'
            . self::HASH_ITERATIONS . '$'
            . $salt . '$' . $digest;
    }

    public static function verifyPassword(
        string $password,
        string $storedHash
    ): bool {
        if (
            str_starts_with($storedHash, '$2a$')
            || str_starts_with($storedHash, '$2b$')
            || str_starts_with($storedHash, '$2y$')
        ) {
            return password_verify($password, $storedHash);
        }

        if (str_contains($storedHash, '$')) {
            $parts = explode('$', $storedHash);

            if (
                count($parts) !== 4
                || $parts[0] !== self::HASH_ALGORITHM
            ) {
                return false;
            }

            [, $iterations, $salt, $expected] = $parts;
        } else {
            $parts = explode(':', $storedHash);

            if (count($parts) !== 2) {
                return false;
            }

            [$salt, $expected] = $parts;
            $iterations = (string) self::HASH_ITERATIONS;
        }

        if (
            !ctype_digit($iterations)
            || !ctype_xdigit($salt)
            || strlen($salt) !== 32
            || !ctype_xdigit($expected)
            || strlen($expected) !== 64
        ) {
            return false;
        }

        $iterationCount = (int) $iterations;

        if (
            $iterationCount < 1
            || $iterationCount > 1000000
        ) {
            return false;
        }

        $digest = hash_pbkdf2(
            'sha256',
            $password,
            hex2bin($salt),
            $iterationCount,
            0,
            false
        );

        return hash_equals($expected, $digest);
    }

    // --- Base64 URL encoding (JWT) ---

    public static function base64UrlEncode(string $data): string
    {
        return rtrim(
            strtr(base64_encode($data), '+/', '-_'),
            '='
        );
    }

    public static function base64UrlDecode(string $data): string
    {
        $padded = $data
            . str_repeat('=', (4 - strlen($data) % 4) % 4);

        $decoded = base64_decode(
            strtr($data, '-_', '+/'),
            true
        );

        if ($decoded === false) {
            throw new UnauthorizedError('Invalid token');
        }

        return $decoded;
    }

    // --- Tokens ---

    private static function sign(string $signingInput): string
    {
        $secret = Settings::instance()->JWT_SECRET;

        return self::base64UrlEncode(
            hash_hmac('sha256', $signingInput, $secret, true)
        );
    }

    public static function hashToken(string $token): string
    {
        return hash('sha256', $token);
    }

    public static function generatePayload(
        int $userId,
        string $role,
        int $lifetimeMinutes,
        int $minRemainingMinutes,
        bool $persistent = false,
    ): array {
        $now = time();

        $payload = [
            'sub' => $userId,
            'role' => $role,
            'iat' => $now,
            'jti' => bin2hex(random_bytes(16)),
            'min_remaining_minutes' => $minRemainingMinutes,
        ];

        if (!$persistent) {
            $payload['exp'] = $now + $lifetimeMinutes * 60;
        }

        return $payload;
    }

    public static function encodeToken(array $payload): string
    {
        $header = [
            'alg' => Settings::instance()->JWT_ALGORITHM,
            'typ' => 'JWT',
        ];

        $signingInput = self::base64UrlEncode(self::jsonEncode($header))
            . '.'
            . self::base64UrlEncode(self::jsonEncode($payload));

        return $signingInput . '.' . self::sign($signingInput);
    }

    public static function verifyToken(string $token): array
    {
        $parts = explode('.', $token);

        if (count($parts) !== 3) {
            throw new UnauthorizedError('Invalid token');
        }

        [$headerB64, $payloadB64, $signature] = $parts;

        $header = json_decode(
            self::base64UrlDecode($headerB64),
            true
        );

        $payload = json_decode(
            self::base64UrlDecode($payloadB64),
            true
        );

        if (!is_array($header) || !is_array($payload)) {
            throw new UnauthorizedError('Invalid token');
        }

        if (
            ($header['alg'] ?? null)
            !== Settings::instance()->JWT_ALGORITHM
        ) {
            throw new UnauthorizedError('Invalid token');
        }

        if (
            !hash_equals(
                self::sign($headerB64 . '.' . $payloadB64),
                $signature
            )
        ) {
            throw new UnauthorizedError('Invalid token');
        }

        if (
            !isset($payload['sub'])
            || !is_int($payload['sub'])
            || $payload['sub'] <= 0
            || !isset($payload['role'])
            || !is_string($payload['role'])
            || $payload['role'] === ''
        ) {
            throw new UnauthorizedError('Invalid token');
        }

        if (
            array_key_exists('iat', $payload)
            && !is_int($payload['iat'])
        ) {
            throw new UnauthorizedError('Invalid token');
        }

        if (
            array_key_exists('jti', $payload)
            && !is_string($payload['jti'])
        ) {
            throw new UnauthorizedError('Invalid token');
        }

        if (array_key_exists('exp', $payload)) {
            if (!is_int($payload['exp'])) {
                throw new UnauthorizedError('Invalid token');
            }

            if ($payload['exp'] <= time()) {
                throw new UnauthorizedError('Token expired');
            }
        }

        return $payload;
    }

    private static function jsonEncode(array $value): string
    {
        $encoded = json_encode(
            $value,
            JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE
        );

        if ($encoded === false) {
            throw new ValueError('Unable to encode token payload');
        }

        return $encoded;
    }
}

<?php
declare(strict_types=1);

namespace Apicore\Tests;

use Apicore\Core\ServiceUnavailableError;
use Apicore\Core\UnauthorizedError;
use Apicore\Services\PasswordResetService;
use Apicore\Services\ResendMailer;

/** Password recovery: codes and reset tokens (no database, no email). */
final class PasswordResetTest extends TestCase
{
    private const SECRET = 'secreto-de-prueba-con-al-menos-32-caracteres';
    private const HASH = 'pbkdf2_sha256$100000$abc$def';
    private const NOW = 1_800_000_000;

    private static function service(): PasswordResetService
    {
        return new PasswordResetService(self::SECRET);
    }

    public function testCodeHasSixDigits(): void
    {
        $code = self::service()->codeFor(7, self::HASH, self::NOW);
        $this->assertTrue((bool) preg_match('/^\d{6}$/', $code), "code: $code");
    }

    public function testCodeIsValidNowAndInTheNextWindow(): void
    {
        $service = self::service();
        $code = $service->codeFor(7, self::HASH, self::NOW);

        $this->assertTrue($service->checkCode(7, self::HASH, $code, self::NOW));
        $this->assertTrue($service->checkCode(7, self::HASH, $code, self::NOW + PasswordResetService::CODE_WINDOW_SECONDS));
    }

    public function testCodeExpiresAfterTwoWindows(): void
    {
        $service = self::service();
        $code = $service->codeFor(7, self::HASH, self::NOW);
        $this->assertFalse($service->checkCode(7, self::HASH, $code, self::NOW + 2 * PasswordResetService::CODE_WINDOW_SECONDS));
    }

    public function testCodeDependsOnUserPasswordAndSecret(): void
    {
        $code = self::service()->codeFor(7, self::HASH, self::NOW);

        $this->assertFalse(self::service()->checkCode(8, self::HASH, $code, self::NOW));
        // After the password changes, old codes stop working
        $this->assertFalse(self::service()->checkCode(7, 'otro-hash', $code, self::NOW));
        $other = new PasswordResetService(str_repeat('x', 40));
        $this->assertFalse($other->checkCode(7, self::HASH, $code, self::NOW));
    }

    public function testMalformedCodeIsRejected(): void
    {
        foreach (['', '12345', '1234567', 'abcdef', ' 123456'] as $code) {
            $this->assertFalse(self::service()->checkCode(7, self::HASH, $code, self::NOW));
        }
    }

    public function testTokenIsValidOnceForTheSamePassword(): void
    {
        $service = self::service();
        $token = $service->tokenFor(7, self::HASH, self::NOW);

        $service->checkToken($token, 7, self::HASH, self::NOW + 60);

        // Once the password changed, the same token is rejected
        $this->assertThrows(
            UnauthorizedError::class,
            static fn () => $service->checkToken($token, 7, 'nuevo-hash', self::NOW + 60),
        );
    }

    public function testTokenExpiresAndIsBoundToTheUser(): void
    {
        $service = self::service();
        $token = $service->tokenFor(7, self::HASH, self::NOW);

        $this->assertThrows(
            UnauthorizedError::class,
            static fn () => $service->checkToken($token, 7, self::HASH, self::NOW + PasswordResetService::TOKEN_LIFETIME_SECONDS + 1),
        );
        $this->assertThrows(
            UnauthorizedError::class,
            static fn () => $service->checkToken($token, 8, self::HASH, self::NOW),
        );
    }

    public function testTamperedTokenIsRejected(): void
    {
        $service = self::service();
        [$payload, $signature] = explode('.', $service->tokenFor(7, self::HASH, self::NOW));

        foreach (["$payload.x$signature", "x$payload.$signature", $payload, 'basura'] as $token) {
            $this->assertThrows(
                UnauthorizedError::class,
                static fn () => $service->checkToken($token, 7, self::HASH, self::NOW),
            );
        }
    }

    public function testMissingConfigurationAnswers503(): void
    {
        $this->assertThrows(ServiceUnavailableError::class, static fn () => new PasswordResetService(''));
        $this->assertThrows(ServiceUnavailableError::class, static fn () => new PasswordResetService('corto'));
        $this->assertThrows(ServiceUnavailableError::class, static fn () => new ResendMailer('', 'a@b.com'));
        $this->assertThrows(ServiceUnavailableError::class, static fn () => new ResendMailer('re_x', ''));
    }
}

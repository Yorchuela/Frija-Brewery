<?php
declare(strict_types=1);

namespace Apicore\Core;

use RuntimeException;
use Throwable;
use ValueError;

class AppError extends RuntimeException
{
    public function __construct(string $message, private int $statusCode = 500)
    {
        parent::__construct($message);
    }

    public function statusCode(): int
    {
        return $this->statusCode;
    }

    public static function statusOf(Throwable $error): int
    {
        if ($error instanceof self) {
            return $error->statusCode();
        }
        if ($error instanceof ValueError) {
            return 400;
        }
        return 500;
    }
}

final class UnauthorizedError extends AppError
{
    public function __construct(string $message = 'Unauthorized')
    {
        parent::__construct($message, 401);
    }
}

final class ForbiddenError extends AppError
{
    public function __construct(string $message = 'Forbidden')
    {
        parent::__construct($message, 403);
    }
}

final class PayloadTooLargeError extends AppError
{
    public function __construct(string $message = 'Payload too large')
    {
        parent::__construct($message, 413);
    }
}

final class TooManyRequestsError extends AppError
{
    public function __construct(string $message = 'Too many requests')
    {
        parent::__construct($message, 429);
    }
}

final class ServiceUnavailableError extends AppError
{
    public function __construct(string $message = 'Service unavailable')
    {
        parent::__construct($message, 503);
    }
}

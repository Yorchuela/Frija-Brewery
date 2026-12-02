<?php
declare(strict_types=1);

namespace Apicore\Core;

final class Response
{
    public function __construct(
        public int $status = 200,
        public mixed $payload = null,
        public array $headers = [],
    ) {
    }

    public static function error(int $status, string $message): self
    {
        return new self($status, ['error' => $message]);
    }
}

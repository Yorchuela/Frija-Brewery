<?php
declare(strict_types=1);

namespace Apicore\Controllers;

use Apicore\Core\ForbiddenError;

trait AdminWritesOnly
{
    private function requireAdmin(): void
    {
        if (($this->authUser['role'] ?? null) !== 'ADMIN') {
            throw new ForbiddenError(static::WRITE_FORBIDDEN_MESSAGE);
        }
    }

    public function create(array $data): int
    {
        $this->requireAdmin();
        return parent::create($data);
    }

    public function authorize(
        int|string $recordId,
        string $action,
        ?array $data = null
    ): void {
        $this->requireAdmin();
    }
}

<?php
declare(strict_types=1);

namespace Apicore\Controllers;

use Apicore\Core\ForbiddenError;

/**
 * Catalog rule: any authenticated user can read, only ADMIN can create,
 * update or delete.
 *
 * The controller using it declares WRITE_FORBIDDEN_MESSAGE, the 403 message.
 */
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

    /**
     * Runs before every PUT, PATCH and DELETE.
     */
    public function authorize(
        int|string $recordId,
        string $action,
        ?array $data = null
    ): void {
        $this->requireAdmin();
    }
}

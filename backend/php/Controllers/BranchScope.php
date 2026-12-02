<?php
declare(strict_types=1);

namespace Apicore\Controllers;

use Apicore\Core\ForbiddenError;
use Apicore\Models\User;

trait BranchScope
{
    private ?int $cachedOwnBranch = null;

    private function currentRole(): ?string
    {
        return $this->authUser['role'] ?? null;
    }

    private function ownBranch(): int
    {
        if ($this->cachedOwnBranch !== null) {
            return $this->cachedOwnBranch;
        }

        $users = new User();
        try {
            $user = $users->getById((int) ($this->authUser['sub'] ?? 0));
        } finally {
            $users->close();
        }

        $branchId = $user['branch_id'] ?? null;
        if ($branchId === null) {
            throw new ForbiddenError('Your account has no branch assigned');
        }

        return $this->cachedOwnBranch = (int) $branchId;
    }

    private function branchFilter(array $roles): ?int
    {
        $role = $this->currentRole();

        if ($role === 'ADMIN') {
            return null;
        }
        if (!in_array($role, $roles, true)) {
            throw new ForbiddenError('Your role cannot access this information');
        }

        return $this->ownBranch();
    }

    private function requireBranch(int $branchId, array $roles): void
    {
        $own = $this->branchFilter($roles);

        if ($own !== null && $own !== $branchId) {
            throw new ForbiddenError('You can only access your own branch');
        }
    }
}

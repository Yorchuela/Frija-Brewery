<?php
declare(strict_types=1);

namespace Apicore\Controllers;

use Apicore\Core\ForbiddenError;
use Apicore\Models\User;

/**
 * Branch rule for staff: ADMIN works with every branch; MANAGER, INVENTORY
 * and SALES only with the branch assigned to their user (users.branch_id).
 *
 * The branch is read from the database on every request, not from the token,
 * so reassigning a user takes effect immediately.
 */
trait BranchScope
{
    private ?int $cachedOwnBranch = null;

    private function currentRole(): ?string
    {
        return $this->authUser['role'] ?? null;
    }

    /** Branch of the logged-in user; 403 when it has none. */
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

    /**
     * Branch to filter by: null for ADMIN (all branches), the user's own
     * branch for the listed roles, 403 for anyone else.
     *
     * @param list<string> $roles roles limited to their own branch
     */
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

    /**
     * 403 unless the user is ADMIN or one of $roles working at $branchId.
     *
     * @param list<string> $roles
     */
    private function requireBranch(int $branchId, array $roles): void
    {
        $own = $this->branchFilter($roles);

        if ($own !== null && $own !== $branchId) {
            throw new ForbiddenError('You can only access your own branch');
        }
    }
}

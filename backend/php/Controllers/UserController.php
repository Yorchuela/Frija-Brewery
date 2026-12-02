<?php
declare(strict_types=1);

namespace Apicore\Controllers;

use Apicore\Core\ForbiddenError;
use Apicore\Core\Security;
use Apicore\Models\User;
use Apicore\Models\UserToken;
use Apicore\Schemas\UserSchema;
use ValueError;

class UserController extends BaseController
{
    use BranchScope;

    protected const MODEL_CLASS = User::class;
    protected const SCHEMA = UserSchema::class;

    private const PRIVILEGED_ROLES = ['ADMIN'];

    private function isPrivileged(): bool
    {
        return in_array(
            $this->authUser['role'] ?? null,
            self::PRIVILEGED_ROLES,
            true
        );
    }

    private function ownsRecord(int|string $recordId): bool
    {
        return (string) $recordId ===
            (string) ($this->authUser['sub'] ?? '');
    }

    public function getAll(?int $page = null, ?int $size = null): array
    {
        if (($this->authUser['role'] ?? null) === 'MANAGER') {
            return $this->model->listBranchStaff($this->ownBranch());
        }

        if (!$this->isPrivileged()) {
            throw new ForbiddenError('Only ADMIN can list users');
        }

        return parent::getAll($page, $size);
    }

    public function getById(int|string $recordId): ?array
    {
        if (!$this->isPrivileged() && !$this->ownsRecord($recordId)) {
            throw new ForbiddenError('You can only read your own account');
        }

        return parent::getById($recordId);
    }

    public function update(int|string $recordId, array $data): string
    {
        return $this->runUserTransaction(
            fn (): string => parent::update($recordId, $data)
        );
    }

    public function patch(int|string $recordId, array $data): string
    {
        return $this->runUserTransaction(
            fn (): string => parent::patch($recordId, $data)
        );
    }

    public function delete(int|string $recordId): bool
    {
        return $this->runUserTransaction(
            fn (): bool => parent::delete($recordId)
        );
    }

    private function runUserTransaction(callable $operation): mixed
    {
        if ($this->model === null) {
            throw new \LogicException('User model is not initialized');
        }

        return $this->model->transaction($operation);
    }

    public function authorize(
        int|string $recordId,
        string $action,
        ?array $data = null
    ): void {
        if (!$this->isPrivileged() && !$this->ownsRecord($recordId)) {
            throw new ForbiddenError('You can only modify your own account');
        }

        $activeAdmins = $this->model->lockActiveAdmins();

        $target = $this->model->getByIdForUpdate($recordId);

        if ($target === null) {
            return;
        }

        $targetRole = $target['role'];

        if ($targetRole === 'ADMIN' && !$this->isPrivileged()) {
            throw new ForbiddenError('Only ADMIN can modify an administrator account');
        }

        if (
            $targetRole === 'ADMIN'
            && ($target['status'] ?? null) === 'ACTIVE'
            && count($activeAdmins) <= 1
        ) {
            if ($action === 'delete') {
                throw new ForbiddenError(
                    'The last active ADMIN account cannot be deleted'
                );
            }

            if (($data['role'] ?? 'ADMIN') !== 'ADMIN') {
                throw new ForbiddenError(
                    'The last active ADMIN cannot lose its role'
                );
            }

            if (($data['status'] ?? 'ACTIVE') !== 'ACTIVE') {
                throw new ForbiddenError(
                    'The last active ADMIN cannot be suspended or blocked'
                );
            }
        }
    }

    public function beforeDelete(int|string $recordId): void
    {
        $this->revokeUserTokens($recordId);
    }

    protected function revokeUserTokens(int|string $recordId): void
    {
        $tokens = new UserToken();

        try {
            $tokens->deleteByUser($recordId);
        } finally {
            $tokens->close();
        }
    }

    public function prepare(
        array $data,
        int|string|null $recordId = null,
        bool $partial = false
    ): array {
        if ($recordId === null) {
            if (!$this->isPrivileged()) {
                $data['role'] = 'CUSTOMER';
            } elseif (!array_key_exists('role', $data)) {
                $data['role'] = 'CUSTOMER';
            }
        }

        if (array_key_exists('email', $data)) {
            $existing = $this->model->findByUsername(
                (string) $data['email']
            );

            if (
                $existing !== null
                && (string) $existing['user_id'] !== (string) $recordId
            ) {
                throw new ValueError('Email already exists');
            }
        }

        if (isset($data['branch_id']) && !$this->model->branchIsActive((int) $data['branch_id'])) {
            throw new ValueError('Branch does not exist or is not active');
        }

        $role = $data['role'] ?? null;

        if (
            $role !== null
            && $role !== 'CUSTOMER'
            && !$this->isPrivileged()
        ) {
            throw new ForbiddenError('Only ADMIN can assign privileged roles');
        }

        if (array_key_exists('status', $data) && !$this->isPrivileged()) {
            throw new ForbiddenError('Only ADMIN can change user status');
        }

        if (
            array_key_exists('password', $data)
            && $data['password'] !== null
            && !is_string($data['password'])
        ) {
            throw new ValueError('password must be a string');
        }

        if (!empty($data['password'])) {
            $data['password'] = Security::hashPassword($data['password']);
        } elseif ($recordId !== null) {
            unset($data['password']);
        }

        return $data;
    }
}

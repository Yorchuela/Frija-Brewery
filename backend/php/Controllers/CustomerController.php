<?php
declare(strict_types=1);

namespace Apicore\Controllers;

use Apicore\Core\ForbiddenError;
use Apicore\Core\Security;
use Apicore\Models\Customer;
use Apicore\Models\UserToken;
use Apicore\Schemas\CustomerSchema;
use ValueError;

final class CustomerController extends BaseController
{
    protected const MODEL_CLASS = Customer::class;
    protected const SCHEMA = CustomerSchema::class;

    private const STAFF_ROLES = ['SALES', 'ADMIN'];
    private const READ_ROLES = ['SALES', 'ADMIN', 'MANAGER'];

    private function requireStaff(): void
    {
        if (!in_array($this->authUser['role'] ?? null, self::STAFF_ROLES, true)) {
            throw new ForbiddenError('Only SALES and ADMIN users can manage customers');
        }
    }

    private function requireReader(): void
    {
        if (!in_array($this->authUser['role'] ?? null, self::READ_ROLES, true)) {
            throw new ForbiddenError('Only SALES, MANAGER and ADMIN users can view customers');
        }
    }

    public function getAll(?int $page = null, ?int $size = null): array
    {
        $this->requireReader();
        return parent::getAll($page, $size);
    }

    public function getById(int|string $recordId): ?array
    {
        $this->requireReader();
        return parent::getById($recordId);
    }

    public function create(array $data): int
    {
        $this->requireStaff();
        return parent::create(self::clean($data));
    }

    private static function clean(array $data): array
    {
        foreach ($data as $field => $value) {
            if (is_string($value) && $field !== 'password') {
                $data[$field] = trim($value);
            }
        }
        if (array_key_exists('password', $data) && ($data['password'] === '' || $data['password'] === null)) {
            unset($data['password']);
        }
        if (isset($data['email']) && is_string($data['email'])) {
            $data['email'] = strtolower($data['email']);
        }
        foreach (['maternal_last_name', 'phone'] as $optional) {
            if (($data[$optional] ?? null) === '') {
                $data[$optional] = null;
            }
        }

        return $data;
    }

    public function patch(int|string $recordId, array $data): string
    {
        $this->requireStaff();

        $customer = $this->model->getById($recordId);
        if ($customer === null) {
            return self::NOT_FOUND;
        }

        if (array_key_exists('status', $data)) {
            $this->authorizeStatusChange((string) $customer['status'], $data['status']);
        }

        $data = self::clean($data);
        $result = parent::patch($recordId, $data);

        if (isset($data['password']) && $result === self::UPDATED) {
            $tokens = new UserToken();
            try {
                $tokens->deleteByUser($recordId);
            } finally {
                $tokens->close();
            }
        }

        return $result;
    }

    private function authorizeStatusChange(string $current, mixed $new): void
    {
        if (($this->authUser['role'] ?? null) === 'ADMIN') {
            return;
        }

        if ($current === 'BLOCKED' && $new !== 'BLOCKED') {
            throw new ForbiddenError('Only ADMIN can change the status of a blocked customer');
        }

        if ($new === 'BLOCKED' && $current !== 'BLOCKED') {
            throw new ForbiddenError('Only ADMIN can block a customer');
        }
    }

    public function prepare(
        array $data,
        int|string|null $recordId = null,
        bool $partial = false
    ): array {
        if (isset($data['email'])) {
            $owner = $this->model->emailOwner($data['email']);
            if ($owner !== null && (string) $owner !== (string) $recordId) {
                throw new ValueError('Email already exists');
            }
        }

        if (isset($data['password'])) {
            $data['password'] = Security::hashPassword($data['password']);
        }

        if ($recordId === null) {
            $data['role'] = 'CUSTOMER';
            $data['status'] = 'ACTIVE';
            $data['password'] ??= '';
        }

        return $data;
    }
}

<?php
declare(strict_types=1);

namespace Apicore\Controllers;

use Apicore\Core\ForbiddenError;
use Apicore\Core\Security;
use Apicore\Models\Customer;
use Apicore\Models\UserToken;
use Apicore\Schemas\CustomerSchema;
use ValueError;

/**
 * Customers for the point of sale (SALES) and the administrator (ADMIN):
 * list, read, register, correct contact data, activate/deactivate and set
 * the password. No delete and no role changes (that stays in /users, ADMIN
 * only). New customers always start ACTIVE.
 *
 * The password is optional: without one the customer cannot log in. Setting
 * a new one closes the customer's open sessions.
 */
final class CustomerController extends BaseController
{
    protected const MODEL_CLASS = Customer::class;
    protected const SCHEMA = CustomerSchema::class;

    private const STAFF_ROLES = ['SALES', 'ADMIN'];
    // The manager only consults customers (they are general, not per branch)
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

    /**
     * Trim text fields and lowercase the email before validating, so
     * " Ana@Mail.com " is accepted and stored as "ana@mail.com".
     * Empty optional fields are stored as NULL.
     *
     * @param array<string, mixed> $data
     * @return array<string, mixed>
     */
    private static function clean(array $data): array
    {
        foreach ($data as $field => $value) {
            // The password is kept as typed: spaces can be part of it
            if (is_string($value) && $field !== 'password') {
                $data[$field] = trim($value);
            }
        }
        // Empty password: no password on create, keep the current one on update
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

    /**
     * PATCH only: runs before the write. A user that is not a customer
     * answers 404 (Customer::getById filters by role), so a seller cannot
     * edit staff accounts through this route.
     */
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

        // New password: sessions opened with the old one stop working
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

    /**
     * SALES can activate and deactivate (ACTIVE <-> SUSPENDED). BLOCKED is
     * reserved to ADMIN: a seller can neither block a customer nor change
     * the status of a blocked one.
     */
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

    /** Reject duplicate emails and fix role and status on create. */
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

        // Store only the hash, never the password itself
        if (isset($data['password'])) {
            $data['password'] = Security::hashPassword($data['password']);
        }

        if ($recordId === null) {
            $data['role'] = 'CUSTOMER';
            $data['status'] = 'ACTIVE';
            // users.password is NOT NULL in the database. An empty hash never
            // matches any password, so a customer registered without one
            // cannot log in until a password is set.
            $data['password'] ??= '';
        }

        return $data;
    }
}

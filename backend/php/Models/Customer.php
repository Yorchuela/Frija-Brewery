<?php
declare(strict_types=1);

namespace Apicore\Models;

/**
 * Customers: the users with role CUSTOMER, seen from the point of sale.
 *
 * Same table as User, but every read filters role = 'CUSTOMER' and returns
 * only contact data: never the password, the branch or other roles' accounts.
 */
final class Customer extends BaseModel
{
    protected const TABLE_NAME = 'users';
    protected const ID_COLUMN = 'user_id';

    protected const COLUMNS = [
        'first_name',
        'paternal_last_name',
        'maternal_last_name',
        'email',
        'phone',
        'password', // hash, or "" when the customer has no access (see CustomerController)
        'role',
        'status',
    ];

    private const ROLE = 'CUSTOMER';

    private const SELECT =
        'SELECT user_id, first_name, paternal_last_name, maternal_last_name,
                email, phone, status
         FROM users
         WHERE role = ?';

    /** @return list<array<string, mixed>> */
    public function getAll(?int $page = null, ?int $size = null): array
    {
        $sql = self::SELECT . ' ORDER BY first_name, paternal_last_name, user_id';

        if ($page !== null && $size !== null) {
            $sql .= ' LIMIT ' . $size . ' OFFSET ' . (($page - 1) * $size);
        }

        $statement = $this->pdo->prepare($sql);
        $statement->execute([self::ROLE]);

        return $statement->fetchAll();
    }

    /** @return array<string, mixed>|null null also when the user is not a customer */
    public function getById(int|string $recordId): ?array
    {
        $statement = $this->pdo->prepare(self::SELECT . ' AND user_id = ?');
        $statement->execute([self::ROLE, $recordId]);
        $row = $statement->fetch();

        return $row === false ? null : $row;
    }

    /** Id of the user (any role) that already uses this email, or null. */
    public function emailOwner(string $email): ?int
    {
        $statement = $this->pdo->prepare('SELECT user_id FROM users WHERE email = ?');
        $statement->execute([$email]);
        $id = $statement->fetchColumn();

        return $id === false ? null : (int) $id;
    }

    public function delete(int|string $recordId): bool
    {
        throw new \ValueError('Customers cannot be deleted from the point of sale');
    }
}

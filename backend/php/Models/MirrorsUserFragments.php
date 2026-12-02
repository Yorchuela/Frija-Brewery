<?php
declare(strict_types=1);

namespace Apicore\Models;

use PDOException;

trait MirrorsUserFragments
{
    public function create(array $data): int
    {
        return $this->inUserTransaction(function () use ($data): int {
            $userId = parent::create($data);
            $this->syncUserFragments($userId);

            return $userId;
        });
    }

    public function update(int|string $recordId, array $data): string
    {
        return $this->inUserTransaction(function () use ($recordId, $data): string {
            $result = parent::update($recordId, $data);
            if ($result === BaseModel::UPDATED) {
                $this->syncUserFragments((int) $recordId);
            }

            return $result;
        });
    }

    public function delete(int|string $recordId): bool
    {
        return $this->inUserTransaction(function () use ($recordId): bool {
            $deleted = parent::delete($recordId);
            if ($deleted) {
                $this->pdo->prepare('DELETE FROM users_personal_distributed WHERE user_id = ?')
                    ->execute([$recordId]);
                $this->pdo->prepare('DELETE FROM users_access_distributed WHERE user_id = ?')
                    ->execute([$recordId]);
            }

            return $deleted;
        });
    }

    public function syncUserFragments(int $userId): void
    {
        $read = $this->pdo->prepare(
            'SELECT user_id, first_name, paternal_last_name, maternal_last_name, email,
                    phone, password, role, branch_id, status
             FROM users WHERE user_id = ?'
        );
        $read->execute([$userId]);
        $user = $read->fetch();

        if ($user === false) {
            return;
        }

        $personal = [
            $user['first_name'],
            $user['paternal_last_name'],
            $user['maternal_last_name'] ?? '',
            $user['email'],
            $user['phone'],
        ];
        $access = [
            $user['password'] ?? '',
            $user['role'],
            $user['branch_id'],
            $user['status'],
        ];

        if ($this->fragmentHasUser('users_personal_distributed', $userId)) {
            $this->pdo->prepare(
                'UPDATE users_personal_distributed
                 SET first_name = ?, paternal_last_name = ?, maternal_last_name = ?, email = ?, phone = ?
                 WHERE user_id = ?'
            )->execute([...$personal, $userId]);
        } else {
            $this->pdo->prepare(
                'INSERT INTO users_personal_distributed
                    (first_name, paternal_last_name, maternal_last_name, email, phone, user_id)
                 VALUES (?, ?, ?, ?, ?, ?)'
            )->execute([...$personal, $userId]);
        }

        if ($this->fragmentHasUser('users_access_distributed', $userId)) {
            $this->pdo->prepare(
                'UPDATE users_access_distributed
                 SET password = ?, role = ?, branch_id = ?, status = ?
                 WHERE user_id = ?'
            )->execute([...$access, $userId]);
        } else {
            $this->pdo->prepare(
                'INSERT INTO users_access_distributed
                    (password, role, branch_id, status, user_id)
                 VALUES (?, ?, ?, ?, ?)'
            )->execute([...$access, $userId]);
        }
    }

    public function findLoginAccount(string $email): ?array
    {
        try {
            $statement = $this->pdo->prepare(
                'SELECT p.user_id, p.email, a.password, a.role, a.branch_id, a.status
                 FROM users_personal_distributed p
                 JOIN users_access_distributed a ON a.user_id = p.user_id
                 WHERE p.email = ?'
            );
            $statement->execute([$email]);
            $row = $statement->fetch();

            if ($row !== false) {
                return $row;
            }
        } catch (PDOException $error) {
            error_log('Login: user fragments unavailable, using users (' . $error->getMessage() . ')');
        }

        $statement = $this->pdo->prepare(
            'SELECT user_id, email, password, role, branch_id, status FROM users WHERE email = ?'
        );
        $statement->execute([$email]);
        $row = $statement->fetch();

        return $row === false ? null : $row;
    }

    private function fragmentHasUser(string $table, int $userId): bool
    {
        $statement = $this->pdo->prepare("SELECT 1 FROM $table WHERE user_id = ?");
        $statement->execute([$userId]);

        return $statement->fetchColumn() !== false;
    }

    private function inUserTransaction(callable $operation): mixed
    {
        return $this->pdo->inTransaction() ? $operation() : $this->transaction($operation);
    }
}

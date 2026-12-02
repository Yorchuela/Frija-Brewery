<?php
declare(strict_types=1);

namespace Apicore\Models;

use Apicore\Core\Database;
use PDO;
use PDOException;
use ValueError;

abstract class BaseModel
{
    protected const TABLE_NAME = '';
    protected const ID_COLUMN = 'Id';
    protected const COLUMNS = [];

    protected const HIDDEN_COLUMNS = [];

    public const NOT_FOUND = 'not_found';
    public const UNCHANGED = 'unchanged';
    public const UPDATED = 'updated';

    protected PDO $pdo;

    public function __construct()
    {
        $this->pdo = Database::connection();
    }

    public function close(): void
    {
    }

    public function transaction(callable $operation): mixed
    {
        $this->pdo->beginTransaction();

        try {
            $result = $operation();
            $this->pdo->commit();

            return $result;
        } catch (\Throwable $error) {
            if ($this->pdo->inTransaction()) {
                $this->pdo->rollBack();
            }

            throw $error;
        }
    }

    protected function filter(array $data): array
    {
        unset($data[static::ID_COLUMN]);
        $unknown = array_diff(array_keys($data), static::COLUMNS);
        if ($unknown !== []) {
            throw new ValueError('Unknown field(s): ' . implode(', ', $unknown));
        }
        if ($data === []) {
            throw new ValueError('No data provided');
        }
        return $data;
    }

    public function create(array $data): int
    {
        $data = $this->filter($data);
        $columns = implode(', ', array_keys($data));
        $placeholders = implode(', ', array_fill(0, count($data), '?'));
        try {
            $statement = $this->pdo->prepare(
                'INSERT INTO ' . static::TABLE_NAME . " ($columns) VALUES ($placeholders)"
            );
            $statement->execute(self::bindable(array_values($data)));
            return (int) $this->pdo->lastInsertId();
        } catch (PDOException $error) {
            if (self::isIntegrityViolation($error)) {
                throw new ValueError('Record already exists');
            }
            throw $error;
        }
    }

    protected static function bindable(array $values): array
    {
        return array_map(
            static fn ($value) => is_bool($value) ? (int) $value : $value,
            $values,
        );
    }

    protected function publicRow(?array $row): ?array
    {
        if ($row === null) {
            return null;
        }
        return array_diff_key($row, array_flip(static::HIDDEN_COLUMNS));
    }

    public function getAll(?int $page = null, ?int $size = null): array
    {
        $sql = 'SELECT * FROM ' . static::TABLE_NAME;
        $params = [];
        if ($size) {
            $sql .= ' LIMIT ? OFFSET ?';
            $params = [$size, (max($page ?? 1, 1) - 1) * $size];
        }
        $statement = $this->pdo->prepare($sql);
        foreach ($params as $index => $value) {
            $statement->bindValue($index + 1, $value, PDO::PARAM_INT);
        }
        $statement->execute();
        return array_map([$this, 'publicRow'], $statement->fetchAll());
    }

    public function getById(int|string $recordId): ?array
    {
        $statement = $this->pdo->prepare(
            'SELECT * FROM ' . static::TABLE_NAME . ' WHERE ' . static::ID_COLUMN . ' = ?'
        );
        $statement->execute([$recordId]);
        $row = $statement->fetch();
        return $this->publicRow($row === false ? null : $row);
    }

    public function update(int|string $recordId, array $data): string
    {
        $data = $this->filter($data);
        $columns = array_keys($data);
        try {
            $statement = $this->pdo->prepare(
                'SELECT ' . implode(', ', $columns) . ' FROM ' . static::TABLE_NAME
                . ' WHERE ' . static::ID_COLUMN . ' = ?'
            );
            $statement->execute([$recordId]);
            $current = $statement->fetch();
            if ($current === false) {
                return self::NOT_FOUND;
            }
            if ($current == $data) {
                return self::UNCHANGED;
            }

            $setClause = implode(', ', array_map(static fn (string $key): string => "$key = ?", $columns));
            $statement = $this->pdo->prepare(
                'UPDATE ' . static::TABLE_NAME . ' SET ' . $setClause
                . ' WHERE ' . static::ID_COLUMN . ' = ?'
            );
            $statement->execute([...self::bindable(array_values($data)), $recordId]);
            return self::UPDATED;
        } catch (PDOException $error) {
            if (self::isIntegrityViolation($error)) {
                throw new ValueError('Record already exists');
            }
            throw $error;
        }
    }

    public function delete(int|string $recordId): bool
    {
        $statement = $this->pdo->prepare(
            'DELETE FROM ' . static::TABLE_NAME . ' WHERE ' . static::ID_COLUMN . ' = ?'
        );
        $statement->execute([$recordId]);
        return $statement->rowCount() > 0;
    }

    private static function isIntegrityViolation(PDOException $error): bool
    {
        return $error->getCode() === '23000' || ($error->errorInfo[1] ?? null) === 1062;
    }
}

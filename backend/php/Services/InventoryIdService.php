<?php
declare(strict_types=1);

namespace Apicore\Services;

use Apicore\Core\Database;
use PDO;
use PDOException;
use RuntimeException;

final class InventoryIdService
{
    private PDO $pdo;

    private int $lastIssued = 0;

    public function __construct()
    {
        $this->pdo = Database::newConnection();
    }

    public function next(string $sequenceName = 'inventory'): int
    {
        try {
            $id = $this->fromSequence($sequenceName);
        } catch (PDOException $error) {
            if ((int) ($error->errorInfo[1] ?? 0) !== 1146) {
                throw $error;
            }
            $id = $this->fromHighestId();
        }

        $id = max($id, $this->lastIssued + 1);

        if ($id <= 0) {
            throw new RuntimeException('Invalid inventory ID generated');
        }

        return $this->lastIssued = $id;
    }

    private function fromSequence(string $sequenceName): int
    {
        try {
            $this->pdo->beginTransaction();

            $statement = $this->pdo->prepare(
                'UPDATE inventory_id_sequence
                 SET current_value = current_value + 1
                 WHERE sequence_name = ?'
            );
            $statement->execute([$sequenceName]);

            if ($statement->rowCount() !== 1) {
                throw new RuntimeException('Inventory ID sequence could not be updated');
            }

            $select = $this->pdo->prepare(
                'SELECT current_value FROM inventory_id_sequence WHERE sequence_name = ?'
            );
            $select->execute([$sequenceName]);
            $id = (int) $select->fetchColumn();

            $this->pdo->commit();

            return $id;
        } catch (\Throwable $error) {
            if ($this->pdo->inTransaction()) {
                $this->pdo->rollBack();
            }

            throw $error;
        }
    }

    private function fromHighestId(): int
    {
        $highest = (int) $this->pdo->query(
            'SELECT GREATEST(
                COALESCE((SELECT MAX(inventory_id) FROM inventory_distributed), 0),
                COALESCE((SELECT MAX(inventory_id) FROM inventory), 0)
            )'
        )->fetchColumn();

        return $highest + 1;
    }
}

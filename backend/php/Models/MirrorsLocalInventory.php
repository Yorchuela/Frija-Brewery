<?php
declare(strict_types=1);

namespace Apicore\Models;

trait MirrorsLocalInventory
{
    protected function mirrorLocalInventory(int $branchId, int $productId): void
    {
        $read = $this->pdo->prepare(
            'SELECT inventory_id, stock, minimum_stock
             FROM inventory_distributed
             WHERE branch_id = ? AND product_id = ?'
        );
        $read->execute([$branchId, $productId]);
        $row = $read->fetch();

        if ($row === false) {
            return;
        }

        $local = $this->pdo->prepare(
            'SELECT inventory_id FROM inventory
             WHERE branch_id = ? AND product_id = ? FOR UPDATE'
        );
        $local->execute([$branchId, $productId]);

        if ($local->fetchColumn() !== false) {
            $this->pdo->prepare(
                'UPDATE inventory SET stock = ?, minimum_stock = ?
                 WHERE branch_id = ? AND product_id = ?'
            )->execute([(int) $row['stock'], (int) $row['minimum_stock'], $branchId, $productId]);

            return;
        }

        $taken = $this->pdo->prepare('SELECT 1 FROM inventory WHERE inventory_id = ?');
        $taken->execute([(int) $row['inventory_id']]);
        $inventoryId = $taken->fetchColumn() === false ? (int) $row['inventory_id'] : null;

        $this->pdo->prepare(
            'INSERT INTO inventory (inventory_id, branch_id, product_id, stock, minimum_stock)
             VALUES (?, ?, ?, ?, ?)'
        )->execute([$inventoryId, $branchId, $productId, (int) $row['stock'], (int) $row['minimum_stock']]);
    }
}

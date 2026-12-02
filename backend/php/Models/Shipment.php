<?php
declare(strict_types=1);

namespace Apicore\Models;

use ValueError;

final class Shipment extends BaseModel
{
    protected const TABLE_NAME = 'shipments';
    protected const ID_COLUMN = 'shipment_id';

    protected const COLUMNS = [
        'customer_id',
        'branch_id',
        'shipment_date',
        'delivery_date',
        'delivery_address',
        'status',
    ];

    public const CANCELLABLE = ['PENDING', 'PREPARING'];

    private const SELECT_SHIPMENT =
        "SELECT s.shipment_id, s.customer_id,
                CONCAT_WS(' ', c.first_name, c.paternal_last_name, c.maternal_last_name) AS customer_name,
                s.branch_id, b.name AS branch_name,
                s.delivery_address, s.shipment_date, s.delivery_date, s.status
         FROM shipments s
         JOIN users c ON c.user_id = s.customer_id
         JOIN branches b ON b.branch_id = s.branch_id";

    public function listShipments(?int $branchId, ?int $page = null, ?int $size = null): array
    {
        $sql = self::SELECT_SHIPMENT;
        $params = [];

        if ($branchId !== null) {
            $sql .= ' WHERE s.branch_id = ?';
            $params[] = $branchId;
        }

        $sql .= ' ORDER BY s.shipment_id DESC';

        if ($page !== null && $size !== null) {
            $sql .= ' LIMIT ' . $size . ' OFFSET ' . (($page - 1) * $size);
        }

        $statement = $this->pdo->prepare($sql);
        $statement->execute($params);

        return $statement->fetchAll();
    }

    public function findShipment(int $shipmentId): ?array
    {
        $statement = $this->pdo->prepare(self::SELECT_SHIPMENT . ' WHERE s.shipment_id = ?');
        $statement->execute([$shipmentId]);
        $shipment = $statement->fetch();

        if ($shipment === false) {
            return null;
        }

        $items = $this->pdo->prepare(
            'SELECT d.product_id, p.name AS product_name, d.quantity
             FROM shipment_details d
             JOIN products p ON p.product_id = d.product_id
             WHERE d.shipment_id = ?
             ORDER BY d.shipment_detail_id'
        );
        $items->execute([$shipmentId]);
        $shipment['items'] = $items->fetchAll();

        return $shipment;
    }

    public function sellerBranch(int $userId): ?int
    {
        return $this->staffBranch($userId, 'SALES');
    }

    public function staffBranch(int $userId, string $role): ?int
    {
        $statement = $this->pdo->prepare(
            'SELECT branch_id FROM users WHERE user_id = ? AND role = ? AND status = ?'
        );
        $statement->execute([$userId, $role, 'ACTIVE']);
        $branchId = $statement->fetchColumn();

        return $branchId === false || $branchId === null ? null : (int) $branchId;
    }

    public function cancel(int $shipmentId, ?int $branchId): string
    {
        return $this->transaction(function () use ($shipmentId, $branchId): string {
            $statement = $this->pdo->prepare(
                'SELECT branch_id, status FROM shipments WHERE shipment_id = ? FOR UPDATE'
            );
            $statement->execute([$shipmentId]);
            $shipment = $statement->fetch();

            if ($shipment === false || ($branchId !== null && (int) $shipment['branch_id'] !== $branchId)) {
                return self::NOT_FOUND;
            }

            if ($shipment['status'] === 'CANCELLED') {
                return self::UNCHANGED;
            }

            if (!in_array($shipment['status'], self::CANCELLABLE, true)) {
                throw new ValueError('Only PENDING or PREPARING shipments can be cancelled');
            }

            $update = $this->pdo->prepare(
                'UPDATE shipments SET status = ? WHERE shipment_id = ?'
            );
            $update->execute(['CANCELLED', $shipmentId]);

            return self::UPDATED;
        });
    }

    public function update(int|string $recordId, array $data): string
    {
        throw new ValueError('Shipments can only be cancelled');
    }

    public function delete(int|string $recordId): bool
    {
        throw new ValueError('Shipments cannot be deleted');
    }
}

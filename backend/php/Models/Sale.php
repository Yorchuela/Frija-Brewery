<?php
declare(strict_types=1);

namespace Apicore\Models;

use Apicore\Core\ServiceUnavailableError;
use Apicore\Services\SaleCalculator;
use DateTimeImmutable;
use DateTimeZone;
use PDOException;
use ValueError;

/**
 * Sales: header (sales), lines (sale_details) and payments (payments).
 *
 * A sale is written once, already paid, and never edited: register() saves
 * the three tables and discounts the branch inventory in one transaction.
 */
final class Sale extends BaseModel
{
    protected const TABLE_NAME = 'sales';
    protected const ID_COLUMN = 'sale_id';

    protected const COLUMNS = [
        'branch_id',
        'salesperson_id',
        'customer_id',
        'subtotal',
        'tax',
        'total',
        'status',
    ];

    /**
     * Register a paid sale and discount the stock of the seller's branch.
     *
     * Everything is checked inside the transaction, with the inventory rows
     * locked, so two sellers cannot sell the same last units.
     *
     * @param array<int, int> $items product_id => quantity (sorted by id)
     * @param list<array{method: string, cents: int}> $payments
     */
    public function register(
        int $sellerId,
        ?int $customerId,
        array $items,
        array $payments
    ): int {
        try {
            return $this->transaction(
                fn (): int => $this->registerInTransaction($sellerId, $customerId, $items, $payments)
            );
        } catch (PDOException $error) {
            // 1290: a Spider node (nodo_sur / nodo_norte) runs with --read-only.
            // The transaction was rolled back, so nothing was saved.
            if (($error->errorInfo[1] ?? null) === 1290) {
                throw new ServiceUnavailableError(
                    'The inventory server of this branch is read-only; the sale was not registered'
                );
            }
            throw $error;
        }
    }

    /**
     * @param array<int, int> $items
     * @param list<array{method: string, cents: int}> $payments
     */
    private function registerInTransaction(
        int $sellerId,
        ?int $customerId,
        array $items,
        array $payments
    ): int {
        $branchId = $this->sellerBranch($sellerId);

        if ($customerId !== null) {
            $this->requireCustomer($customerId);
        }

        $products = $this->activeProducts(array_keys($items));
        $inventory = $this->lockInventory($branchId, $items, $products);

        // Prices come from the database, never from the client
        $lines = [];
        foreach ($items as $productId => $quantity) {
            $lines[] = [SaleCalculator::decimalToCents($products[$productId]['sale_price']), $quantity];
        }
        $totals = SaleCalculator::totals($lines);

        $paid = array_sum(array_column($payments, 'cents'));
        if ($paid !== $totals['total']) {
            throw new ValueError(sprintf(
                'Payments add up to %s but the sale total is %s',
                SaleCalculator::centsToDecimal($paid),
                SaleCalculator::centsToDecimal($totals['total']),
            ));
        }

        // 1. Header, already paid
        $insertSale = $this->pdo->prepare(
            'INSERT INTO sales
                (branch_id, salesperson_id, customer_id, date, subtotal, tax, total, status)
             VALUES (?, ?, ?, UTC_TIMESTAMP(), ?, ?, ?, ?)'
        );
        $insertSale->execute([
            $branchId,
            $sellerId,
            $customerId,
            SaleCalculator::centsToDecimal($totals['subtotal']),
            SaleCalculator::centsToDecimal($totals['tax']),
            SaleCalculator::centsToDecimal($totals['total']),
            'PAID',
        ]);
        $saleId = (int) $this->pdo->lastInsertId();

        // 2. Lines, 3. stock and 4. movement history
        $insertLine = $this->pdo->prepare(
            'INSERT INTO sale_details (sale_id, product_id, quantity, unit_price)
             VALUES (?, ?, ?, ?)'
        );
        $updateStock = $this->pdo->prepare(
            'UPDATE inventory_distributed
             SET stock = stock - ?
             WHERE inventory_id = ? AND branch_id = ? AND stock >= ?'
        );
        $insertMovement = $this->pdo->prepare(
            'INSERT INTO inventory_movements (branch_id, product_id, type, quantity, reason)
             VALUES (?, ?, ?, ?, ?)'
        );

        foreach ($items as $productId => $quantity) {
            $insertLine->execute([$saleId, $productId, $quantity, $products[$productId]['sale_price']]);

            $updateStock->execute([$quantity, $inventory[$productId], $branchId, $quantity]);
            if ($updateStock->rowCount() !== 1) {
                throw new \RuntimeException('Distributed inventory could not be updated');
            }

            $insertMovement->execute([$branchId, $productId, 'OUT', $quantity, 'Venta #' . $saleId]);
        }

        // 5. Payments, completed at the moment of the sale
        $insertPayment = $this->pdo->prepare(
            'INSERT INTO payments (sale_id, payment_method, amount, payment_date, status)
             VALUES (?, ?, ?, UTC_TIMESTAMP(), ?)'
        );
        foreach ($payments as $payment) {
            $insertPayment->execute([
                $saleId,
                $payment['method'],
                SaleCalculator::centsToDecimal($payment['cents']),
                'COMPLETED',
            ]);
        }

        return $saleId;
    }

    /**
     * Sales list, newest first. With $sellerId, only that seller's sales.
     *
     * @return list<array<string, mixed>>
     */
    public function listSales(?int $sellerId, ?int $page = null, ?int $size = null): array
    {
        $sql = self::SELECT_SALE;
        $params = [];

        if ($sellerId !== null) {
            $sql .= ' WHERE s.salesperson_id = ?';
            $params[] = $sellerId;
        }

        $sql .= ' ORDER BY s.date DESC, s.sale_id DESC';

        if ($page !== null && $size !== null) {
            $sql .= ' LIMIT ' . $size . ' OFFSET ' . (($page - 1) * $size);
        }

        $statement = $this->pdo->prepare($sql);
        $statement->execute($params);

        return array_map(static fn (array $row): array => self::publicSale($row), $statement->fetchAll());
    }

    /**
     * One sale with its lines and payments, or null if it does not exist.
     *
     * @return array<string, mixed>|null
     */
    public function findSale(int $saleId): ?array
    {
        $statement = $this->pdo->prepare(self::SELECT_SALE . ' WHERE s.sale_id = ?');
        $statement->execute([$saleId]);
        $row = $statement->fetch();

        if ($row === false) {
            return null;
        }

        $sale = self::publicSale($row);

        $lines = $this->pdo->prepare(
            'SELECT d.product_id, p.name AS product_name, d.quantity, d.unit_price,
                    d.quantity * d.unit_price AS line_total
             FROM sale_details d
             JOIN products p ON p.product_id = d.product_id
             WHERE d.sale_id = ?
             ORDER BY d.sale_detail_id'
        );
        $lines->execute([$saleId]);
        $sale['items'] = array_map(
            static fn (array $l): array => [
                'product_id' => $l['product_id'],
                'product_name' => $l['product_name'],
                'quantity' => $l['quantity'],
                'unit_price' => (string) $l['unit_price'],
                'line_total' => (string) $l['line_total'],
            ],
            $lines->fetchAll(),
        );

        $payments = $this->pdo->prepare(
            'SELECT payment_method AS method, amount, status
             FROM payments
             WHERE sale_id = ?
             ORDER BY payment_id'
        );
        $payments->execute([$saleId]);
        $sale['payments'] = array_map(
            static fn (array $p): array => [
                'method' => $p['method'],
                'amount' => (string) $p['amount'],
                'status' => $p['status'],
            ],
            $payments->fetchAll(),
        );

        return $sale;
    }

    public function update(int|string $recordId, array $data): string
    {
        throw new ValueError('Sales cannot be modified');
    }

    public function delete(int|string $recordId): bool
    {
        throw new ValueError('Sales cannot be deleted');
    }

    // --- Private helpers ---

    private const SELECT_SALE =
        "SELECT s.sale_id, s.date, s.branch_id, b.name AS branch_name,
                s.salesperson_id,
                CONCAT_WS(' ', sp.first_name, sp.paternal_last_name) AS salesperson_name,
                s.customer_id,
                CONCAT_WS(' ', c.first_name, c.paternal_last_name) AS customer_name,
                s.subtotal, s.tax, s.total, s.status,
                (SELECT GROUP_CONCAT(DISTINCT pm.payment_method ORDER BY pm.payment_method)
                 FROM payments pm WHERE pm.sale_id = s.sale_id) AS payment_methods
         FROM sales s
         JOIN branches b ON b.branch_id = s.branch_id
         JOIN users sp ON sp.user_id = s.salesperson_id
         LEFT JOIN users c ON c.user_id = s.customer_id";

    /**
     * Shape of a sale in the JSON: decimals as strings (no float rounding)
     * and the date as ISO 8601 in UTC, which is how new sales are stored.
     *
     * @param array<string, mixed> $row
     * @return array<string, mixed>
     */
    private static function publicSale(array $row): array
    {
        $date = new DateTimeImmutable((string) $row['date'], new DateTimeZone('UTC'));

        return [
            'sale_id' => $row['sale_id'],
            'sale_date' => $date->format('Y-m-d\TH:i:s\Z'),
            'branch_id' => $row['branch_id'],
            'branch_name' => $row['branch_name'],
            'salesperson_id' => $row['salesperson_id'],
            'salesperson_name' => $row['salesperson_name'],
            'customer_id' => $row['customer_id'],
            'customer_name' => $row['customer_id'] === null ? null : $row['customer_name'],
            'subtotal' => (string) $row['subtotal'],
            'tax' => (string) $row['tax'],
            'total' => (string) $row['total'],
            'status' => $row['status'],
            'payment_methods' => $row['payment_methods'] === null
                ? []
                : explode(',', (string) $row['payment_methods']),
        ];
    }

    /** Branch of an active seller; the sale always happens there. */
    private function sellerBranch(int $sellerId): int
    {
        $statement = $this->pdo->prepare(
            'SELECT u.branch_id, b.status AS branch_status
             FROM users u
             LEFT JOIN branches b ON b.branch_id = u.branch_id
             WHERE u.user_id = ? AND u.role = ? AND u.status = ?'
        );
        $statement->execute([$sellerId, 'SALES', 'ACTIVE']);
        $seller = $statement->fetch();

        if ($seller === false) {
            throw new ValueError('Seller not found or inactive');
        }
        if ($seller['branch_id'] === null) {
            throw new ValueError('Seller has no branch assigned');
        }
        if ($seller['branch_status'] !== 'ACTIVE') {
            throw new ValueError('Seller branch is not active');
        }

        return (int) $seller['branch_id'];
    }

    private function requireCustomer(int $customerId): void
    {
        $statement = $this->pdo->prepare(
            'SELECT 1 FROM users WHERE user_id = ? AND role = ? AND status = ?'
        );
        $statement->execute([$customerId, 'CUSTOMER', 'ACTIVE']);

        if ($statement->fetchColumn() === false) {
            throw new ValueError('Customer not found or inactive');
        }
    }

    /**
     * Name and price of each product; all of them must exist and be ACTIVE.
     *
     * @param list<int> $productIds
     * @return array<int, array{name: string, sale_price: string}>
     */
    private function activeProducts(array $productIds): array
    {
        $placeholders = implode(', ', array_fill(0, count($productIds), '?'));
        $statement = $this->pdo->prepare(
            "SELECT product_id, name, sale_price, status
             FROM products
             WHERE product_id IN ($placeholders)"
        );
        $statement->execute($productIds);

        $products = [];
        foreach ($statement->fetchAll() as $row) {
            $products[(int) $row['product_id']] = $row;
        }

        foreach ($productIds as $productId) {
            if (!isset($products[$productId])) {
                throw new ValueError("Product $productId does not exist");
            }
            if ($products[$productId]['status'] !== 'ACTIVE') {
                throw new ValueError($products[$productId]['name'] . ' is not available for sale');
            }
            $products[$productId]['sale_price'] = (string) $products[$productId]['sale_price'];
        }

        return $products;
    }

    /**
     * Lock the branch stock of each product and check it is enough.
     *
     * @param array<int, int> $items product_id => quantity, sorted by id
     * @param array<int, array<string, mixed>> $products
     * @return array<int, int> product_id => inventory_id
     */
    private function lockInventory(int $branchId, array $items, array $products): array
    {
        $statement = $this->pdo->prepare(
            'SELECT inventory_id, stock
             FROM inventory_distributed
             WHERE branch_id = ? AND product_id = ?
             FOR UPDATE'
        );

        $inventory = [];
        foreach ($items as $productId => $quantity) {
            $statement->execute([$branchId, $productId]);
            $row = $statement->fetch();
            $stock = $row === false ? 0 : (int) $row['stock'];

            if ($stock < $quantity) {
                throw new ValueError(sprintf(
                    'Insufficient stock for %s: %d available, %d requested',
                    $products[$productId]['name'],
                    $stock,
                    $quantity,
                ));
            }

            $inventory[$productId] = (int) $row['inventory_id'];
        }

        return $inventory;
    }
}

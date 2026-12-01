<?php
declare(strict_types=1);

namespace Apicore\Models;

use ValueError;

/**
 * Read-only sales reports. Only PAID sales count: a PENDING or CANCELLED
 * sale is not income.
 *
 * Revenue is quantity x unit_price of each line (the price at the moment of
 * the sale), before VAT.
 */
final class SalesReport extends BaseModel
{
    protected const TABLE_NAME = 'sales';
    protected const ID_COLUMN = 'sale_id';

    /**
     * Units sold and revenue per product, only products with sales.
     *
     * $fromUtc / $toUtc are 'YYYY-MM-DD HH:MM:SS' in UTC (how sales.date is
     * stored): from inclusive, to exclusive. Null means no bound.
     * $branchId limits the report to one branch.
     *
     * @return list<array{product_id: int, product_name: string, units_sold: int, revenue: string}>
     */
    public function productSales(?string $fromUtc, ?string $toUtc, ?int $branchId = null): array
    {
        [$where, $params] = self::paidSalesFilter($fromUtc, $toUtc, $branchId);

        $statement = $this->pdo->prepare(
            'SELECT d.product_id, p.name AS product_name,
                    SUM(d.quantity) AS units_sold,
                    SUM(d.quantity * d.unit_price) AS revenue
             FROM sale_details d
             JOIN sales s ON s.sale_id = d.sale_id
             JOIN products p ON p.product_id = d.product_id
             WHERE ' . $where . '
             GROUP BY d.product_id, p.name
             ORDER BY revenue DESC, d.product_id'
        );
        $statement->execute($params);

        return array_map(
            static fn (array $row): array => [
                'product_id' => (int) $row['product_id'],
                'product_name' => (string) $row['product_name'],
                'units_sold' => (int) $row['units_sold'],
                'revenue' => number_format((float) $row['revenue'], 2, '.', ''),
            ],
            $statement->fetchAll(),
        );
    }

    /**
     * Date (UTC) and subtotal of every PAID sale in the range, oldest first.
     *
     * Grouping by day happens in the controller, because the day depends on
     * APP_TIMEZONE and MySQL named time zones need extra tables.
     *
     * @return list<array{date: string, subtotal: string}>
     */
    public function paidSales(?string $fromUtc, ?string $toUtc, ?int $branchId = null): array
    {
        [$where, $params] = self::paidSalesFilter($fromUtc, $toUtc, $branchId);

        $statement = $this->pdo->prepare(
            'SELECT s.date, s.subtotal FROM sales s WHERE ' . $where . ' ORDER BY s.date'
        );
        $statement->execute($params);

        return array_map(
            static fn (array $row): array => [
                'date' => (string) $row['date'],
                'subtotal' => (string) $row['subtotal'],
            ],
            $statement->fetchAll(),
        );
    }

    /**
     * WHERE clause (on alias s) shared by every report: PAID sales in range.
     *
     * @return array{0: string, 1: list<mixed>}
     */
    private static function paidSalesFilter(?string $fromUtc, ?string $toUtc, ?int $branchId): array
    {
        $where = ['s.status = ?'];
        $params = ['PAID'];

        if ($fromUtc !== null) {
            $where[] = 's.date >= ?';
            $params[] = $fromUtc;
        }
        if ($toUtc !== null) {
            $where[] = 's.date < ?';
            $params[] = $toUtc;
        }
        if ($branchId !== null) {
            $where[] = 's.branch_id = ?';
            $params[] = $branchId;
        }

        return [implode(' AND ', $where), $params];
    }

    public function create(array $data): int
    {
        throw new ValueError('Reports are read-only');
    }

    public function update(int|string $recordId, array $data): string
    {
        throw new ValueError('Reports are read-only');
    }

    public function delete(int|string $recordId): bool
    {
        throw new ValueError('Reports are read-only');
    }
}

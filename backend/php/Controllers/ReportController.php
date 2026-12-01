<?php
declare(strict_types=1);

namespace Apicore\Controllers;

use Apicore\Core\ForbiddenError;
use Apicore\Core\Router;
use Apicore\Core\Settings;
use Apicore\Models\SalesReport;
use Apicore\Schemas\BaseSchema;
use Apicore\Services\SaleCalculator;
use DateTimeImmutable;
use DateTimeZone;
use ValueError;

/**
 * Administrator reports (read-only, ADMIN only).
 *
 * Every report accepts ?from=YYYY-MM-DD&to=YYYY-MM-DD (calendar days in
 * APP_TIMEZONE, both inclusive) and ?branch_id= to limit it to one branch.
 */
final class ReportController extends BaseController
{
    protected const MODEL_CLASS = SalesReport::class;

    /** Longest range of /reports/daily-sales: one entry per day. */
    public const MAX_DAILY_RANGE_DAYS = 366;

    /**
     * GET /reports/products-sales
     *
     * @return list<array{product_id: int, product_name: string, units_sold: int, revenue: string}>
     */
    public function productSales(): array
    {
        $this->requireAdmin();
        $range = BaseSchema::dateRange($this->query ?? []);
        $branchId = $this->branchFilter();

        return $this->model->productSales(
            self::dayStartUtc($range['from']),
            $range['to'] === null ? null : self::dayStartUtc($range['to'], '+1 day'),
            $branchId,
        );
    }

    /**
     * GET /reports/daily-sales?from=...&to=... (both required)
     *
     * Only days with sales are listed; totals are subtotals (before VAT),
     * like the revenue of /reports/products-sales.
     *
     * @return list<array{date: string, total: string, sales: int}>
     */
    public function dailySales(): array
    {
        $this->requireAdmin();
        $range = BaseSchema::dateRange($this->query ?? []);

        if ($range['from'] === null || $range['to'] === null) {
            throw new ValueError('from and to are required');
        }
        $days = (new DateTimeImmutable($range['from']))->diff(new DateTimeImmutable($range['to']))->days + 1;
        if ($days > self::MAX_DAILY_RANGE_DAYS) {
            throw new ValueError('The range can be at most ' . self::MAX_DAILY_RANGE_DAYS . ' days');
        }

        $branchId = $this->branchFilter();

        $sales = $this->model->paidSales(
            self::dayStartUtc($range['from']),
            self::dayStartUtc($range['to'], '+1 day'),
            $branchId,
        );

        return self::groupByLocalDay($sales, Settings::instance()->APP_TIMEZONE);
    }

    /**
     * Add subtotals per calendar day of $timezone (in cents, no float error).
     *
     * @param list<array{date: string, subtotal: string}> $sales dates in UTC
     * @return list<array{date: string, total: string, sales: int}>
     */
    public static function groupByLocalDay(array $sales, string $timezone): array
    {
        $utc = new DateTimeZone('UTC');
        $local = new DateTimeZone($timezone);

        $byDay = [];
        foreach ($sales as $sale) {
            $day = (new DateTimeImmutable($sale['date'], $utc))->setTimezone($local)->format('Y-m-d');
            $byDay[$day] ??= ['cents' => 0, 'sales' => 0];
            $byDay[$day]['cents'] += SaleCalculator::decimalToCents($sale['subtotal']);
            $byDay[$day]['sales']++;
        }
        ksort($byDay);

        $result = [];
        foreach ($byDay as $day => $totals) {
            $result[] = [
                'date' => $day,
                'total' => SaleCalculator::centsToDecimal($totals['cents']),
                'sales' => $totals['sales'],
            ];
        }

        return $result;
    }

    /**
     * Midnight of a local day (APP_TIMEZONE), as a UTC 'Y-m-d H:i:s'.
     * "to" uses the next midnight as an exclusive bound, so the whole day counts.
     */
    public static function dayStartUtc(?string $date, string $shift = '+0 days'): ?string
    {
        if ($date === null) {
            return null;
        }

        $zone = new DateTimeZone(Settings::instance()->APP_TIMEZONE);

        return (new DateTimeImmutable($date . ' 00:00:00', $zone))
            ->modify($shift)
            ->setTimezone(new DateTimeZone('UTC'))
            ->format('Y-m-d H:i:s');
    }

    /** Role first, before touching the database. */
    private function requireAdmin(): void
    {
        if (($this->authUser['role'] ?? null) !== 'ADMIN') {
            throw new ForbiddenError('Only ADMIN can view reports');
        }
    }

    /** ?branch_id= as a positive integer, or null for every branch. */
    private function branchFilter(): ?int
    {
        $branchId = Router::positiveInt($this->query ?? [], 'branch_id');

        return $branchId === 0 ? null : $branchId;
    }
}

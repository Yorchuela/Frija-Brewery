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

final class ReportController extends BaseController
{
    protected const MODEL_CLASS = SalesReport::class;

    public const MAX_DAILY_RANGE_DAYS = 366;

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

    private function requireAdmin(): void
    {
        if (($this->authUser['role'] ?? null) !== 'ADMIN') {
            throw new ForbiddenError('Only ADMIN can view reports');
        }
    }

    private function branchFilter(): ?int
    {
        $branchId = Router::positiveInt($this->query ?? [], 'branch_id');

        return $branchId === 0 ? null : $branchId;
    }
}

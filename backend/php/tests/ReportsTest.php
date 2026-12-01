<?php
declare(strict_types=1);

namespace Apicore\Tests;

use Apicore\Controllers\ReportController;
use Apicore\Core\ForbiddenError;
use Apicore\Core\Router;
use Apicore\Core\Settings;
use Apicore\Routers\ReportRouter;
use ReflectionClass;
use ValueError;

/** Reports: route, role, date range and timezone rules (no database). */
final class ReportsTest extends TestCase
{
    /** @param array<string, mixed> $query */
    private static function controllerAs(string $role, array $query = []): ReportController
    {
        // Skip the constructor: it would open a database connection
        $controller = (new ReflectionClass(ReportController::class))->newInstanceWithoutConstructor();
        $controller->authUser = ['sub' => 1, 'role' => $role];
        $controller->query = $query;
        return $controller;
    }

    public function testRouteIsRegisteredAndProtected(): void
    {
        $router = new Router();
        ReportRouter::register($router);

        $this->assertSame(false, $router->routePublic('GET', '/reports/products-sales'));
        // The browser's CORS preflight needs the path to exist
        $this->assertSame('GET, HEAD, OPTIONS', $router->allowHeader('/reports/products-sales'));
    }

    public function testOnlyAdminCanViewReports(): void
    {
        foreach (['SALES', 'CUSTOMER', 'MANAGER', 'INVENTORY'] as $role) {
            $error = $this->assertThrows(
                ForbiddenError::class,
                static fn () => self::controllerAs($role)->productSales(),
            );
            $this->assertSame('Only ADMIN can view reports', $error->getMessage());
        }
    }

    public function testInvalidRangeIsRejected(): void
    {
        foreach ([['from' => '2026-13-01'], ['from' => '2026-12-01', 'to' => '2026-11-01']] as $query) {
            $this->assertThrows(
                ValueError::class,
                static fn () => self::controllerAs('ADMIN', $query)->productSales(),
            );
        }
    }

    public function testDailyRouteIsRegisteredAndProtected(): void
    {
        $router = new Router();
        ReportRouter::register($router);

        $this->assertSame(false, $router->routePublic('GET', '/reports/daily-sales'));
    }

    public function testDailySalesRequiresBothDates(): void
    {
        $error = $this->assertThrows(
            ValueError::class,
            static fn () => self::controllerAs('ADMIN', ['from' => '2026-11-30'])->dailySales(),
        );
        $this->assertSame('from and to are required', $error->getMessage());
    }

    public function testDailySalesRangeIsLimited(): void
    {
        $this->assertThrows(
            ValueError::class,
            static fn () => self::controllerAs('ADMIN', ['from' => '2025-01-01', 'to' => '2026-12-31'])->dailySales(),
        );
    }

    public function testInvalidBranchIsRejected(): void
    {
        $this->assertThrows(
            ValueError::class,
            static fn () => self::controllerAs('ADMIN', ['branch_id' => 'abc'])->productSales(),
        );
    }

    public function testSalesAreGroupedByLocalDayInCents(): void
    {
        $days = ReportController::groupByLocalDay([
            // 30 Nov 22:51 in Tijuana, stored as 1 Dec in UTC
            ['date' => '2026-12-01 06:51:39', 'subtotal' => '32.00'],
            ['date' => '2026-11-30 20:00:00', 'subtotal' => '0.10'],
            ['date' => '2026-11-30 21:00:00', 'subtotal' => '0.20'],
            ['date' => '2026-12-01 09:00:00', 'subtotal' => '5.00'],
        ], 'America/Tijuana');

        $this->assertSame([
            ['date' => '2026-11-30', 'total' => '32.30', 'sales' => 3],
            ['date' => '2026-12-01', 'total' => '5.00', 'sales' => 1],
        ], $days);
    }

    public function testLocalDaysBecomeUtcBounds(): void
    {
        if (Settings::instance()->APP_TIMEZONE !== 'America/Tijuana') {
            return; // the expected hours below are for Tijuana
        }

        // 30 Nov 2026 in Tijuana (UTC-8) starts at 08:00 UTC
        $this->assertSame('2026-11-30 08:00:00', ReportController::dayStartUtc('2026-11-30'));
        // "to" = 1 Dec includes the whole day: the bound is 2 Dec 08:00 UTC
        $this->assertSame('2026-12-02 08:00:00', ReportController::dayStartUtc('2026-12-01', '+1 day'));
        $this->assertNull(ReportController::dayStartUtc(null));
    }
}

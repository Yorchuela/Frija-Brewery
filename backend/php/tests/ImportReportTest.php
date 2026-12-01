<?php
declare(strict_types=1);

namespace Apicore\Tests;

use Apicore\Controllers\ImportController;
use Apicore\Core\ForbiddenError;
use ReflectionClass;
use ValueError;

/** GET /imports report: role and date-range rules (no database). */
final class ImportReportTest extends TestCase
{
    /** @param array<string, mixed> $query */
    private static function controllerAs(string $role, array $query = []): ImportController
    {
        // Skip the constructor: it would open a database connection
        $controller = (new ReflectionClass(ImportController::class))->newInstanceWithoutConstructor();
        $controller->authUser = ['sub' => 1, 'role' => $role];
        $controller->query = $query;
        return $controller;
    }

    public function testOnlyAdminCanViewImports(): void
    {
        foreach (['SALES', 'CUSTOMER', 'MANAGER', 'INVENTORY'] as $role) {
            $error = $this->assertThrows(
                ForbiddenError::class,
                static fn () => self::controllerAs($role)->getAll(),
            );
            $this->assertSame('Only ADMIN can view imports', $error->getMessage());
        }
    }

    public function testInvalidDatesAreRejected(): void
    {
        foreach ([['from' => '31/10/2026'], ['to' => '2026-02-30'], ['from' => ['2026-01-01']]] as $query) {
            $this->assertThrows(
                ValueError::class,
                static fn () => self::controllerAs('ADMIN', $query)->getAll(),
            );
        }
    }

    public function testFromAfterToIsRejected(): void
    {
        $error = $this->assertThrows(
            ValueError::class,
            static fn () => self::controllerAs('ADMIN', ['from' => '2026-10-20', 'to' => '2026-10-01'])->getAll(),
        );
        $this->assertSame('from must be on or before to', $error->getMessage());
    }
}

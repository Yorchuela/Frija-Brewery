<?php
declare(strict_types=1);

namespace Apicore\Tests;

use Apicore\Controllers\InventoryController;
use Apicore\Controllers\InventoryMovementController;
use Apicore\Core\ForbiddenError;
use ReflectionClass;

/** Branch rules for inventory and movements (rejections before the database). */
final class BranchScopeTest extends TestCase
{
    /** @param class-string $class */
    private static function as(string $class, string $role): object
    {
        // Skip the constructor: it would open a database connection
        $controller = (new ReflectionClass($class))->newInstanceWithoutConstructor();
        $controller->authUser = ['sub' => 99, 'role' => $role];
        return $controller;
    }

    public function testCustomersCannotSeeInventory(): void
    {
        $controller = self::as(InventoryController::class, 'CUSTOMER');

        foreach ([
            static fn () => $controller->getAll(),
            static fn () => $controller->getByBranch(1),
            static fn () => $controller->getByBranchAndId(1, 1),
        ] as $call) {
            $error = $this->assertThrows(ForbiddenError::class, $call);
            $this->assertSame('Your role cannot access this information', $error->getMessage());
        }
    }

    public function testOnlyAdminAndInventoryRegisterMovements(): void
    {
        $movement = ['branch_id' => 1, 'product_id' => 1, 'type' => 'IN', 'quantity' => 1];

        foreach (['MANAGER', 'SALES', 'CUSTOMER'] as $role) {
            $error = $this->assertThrows(
                ForbiddenError::class,
                static fn () => self::as(InventoryMovementController::class, $role)->registerMovement($movement),
            );
            $this->assertSame(
                'Only ADMIN and INVENTORY can register inventory movements',
                $error->getMessage(),
            );
        }
    }

    public function testSalesAndCustomersCannotReadMovements(): void
    {
        foreach (['SALES', 'CUSTOMER'] as $role) {
            $this->assertThrows(
                ForbiddenError::class,
                static fn () => self::as(InventoryMovementController::class, $role)->getAll(),
            );
        }
    }
}

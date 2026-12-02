<?php
declare(strict_types=1);

namespace Apicore\Tests;

use Apicore\Controllers\ShipmentController;
use Apicore\Core\ForbiddenError;
use Apicore\Core\Router;
use Apicore\Routers\ShipmentRouter;
use ReflectionClass;
use ValueError;

/** Shipments: routes, role rules and PATCH validation (no database). */
final class ShipmentsTest extends TestCase
{
    private static function controllerAs(string $role): ShipmentController
    {
        // Skip the constructor: it would open a database connection
        $controller = (new ReflectionClass(ShipmentController::class))->newInstanceWithoutConstructor();
        $controller->authUser = ['sub' => 99, 'role' => $role];
        return $controller;
    }

    public function testRoutesAreRegisteredAndProtected(): void
    {
        $router = new Router();
        ShipmentRouter::register($router);

        $this->assertSame(false, $router->routePublic('GET', '/shipments'));
        $this->assertSame(false, $router->routePublic('GET', '/shipments/3'));
        $this->assertSame(false, $router->routePublic('PATCH', '/shipments/3'));
        // The browser's CORS preflight needs the path to exist
        $this->assertSame('GET, HEAD, OPTIONS', $router->allowHeader('/shipments'));
        $this->assertSame('GET, HEAD, OPTIONS, PATCH', $router->allowHeader('/shipments/3'));
    }

    public function testOnlySalesManagerAndAdminCanViewShipments(): void
    {
        foreach (['CUSTOMER', 'INVENTORY'] as $role) {
            $error = $this->assertThrows(
                ForbiddenError::class,
                static fn () => self::controllerAs($role)->getAll(),
            );
            $this->assertSame('Only SALES, MANAGER and ADMIN users can view shipments', $error->getMessage());
        }
    }

    public function testManagerCannotCancelShipments(): void
    {
        $error = $this->assertThrows(
            ForbiddenError::class,
            static fn () => self::controllerAs('MANAGER')->patch(1, ['status' => 'CANCELLED']),
        );
        $this->assertSame('MANAGER can only view shipments', $error->getMessage());
    }

    public function testPatchOnlyAcceptsCancellation(): void
    {
        $error = $this->assertThrows(
            ValueError::class,
            static fn () => self::controllerAs('ADMIN')->patch(1, ['status' => 'DELIVERED']),
        );
        $this->assertSame('status must be "CANCELLED"', $error->getMessage());

        $this->assertThrows(
            ValueError::class,
            static fn () => self::controllerAs('ADMIN')->patch(1, []),
        );
    }

    public function testPatchRejectsOtherFields(): void
    {
        $error = $this->assertThrows(
            ValueError::class,
            static fn () => self::controllerAs('ADMIN')->patch(1, [
                'status' => 'CANCELLED',
                'branch_id' => 2,
            ]),
        );
        $this->assertSame('Unknown field(s): branch_id', $error->getMessage());
    }

    public function testCustomerCannotCancel(): void
    {
        $this->assertThrows(
            ForbiddenError::class,
            static fn () => self::controllerAs('CUSTOMER')->patch(1, ['status' => 'CANCELLED']),
        );
    }
}

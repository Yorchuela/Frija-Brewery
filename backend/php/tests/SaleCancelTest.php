<?php
declare(strict_types=1);

namespace Apicore\Tests;

use Apicore\Controllers\SaleController;
use Apicore\Core\ForbiddenError;
use Apicore\Core\Router;
use Apicore\Routers\SaleRouter;
use ReflectionClass;
use ValueError;

/** POST /sales/{id}/cancel: route, role and reason rules (no database). */
final class SaleCancelTest extends TestCase
{
    private static function controllerAs(string $role): SaleController
    {
        // Skip the constructor: it would open a database connection
        $controller = (new ReflectionClass(SaleController::class))->newInstanceWithoutConstructor();
        $controller->authUser = ['sub' => 1, 'role' => $role];
        return $controller;
    }

    public function testRouteIsRegisteredAndProtected(): void
    {
        $router = new Router();
        SaleRouter::register($router);

        $this->assertSame(false, $router->routePublic('POST', '/sales/7/cancel'));
        // The browser's CORS preflight needs the path to exist
        $this->assertSame('HEAD, OPTIONS, POST', $router->allowHeader('/sales/7/cancel'));
    }

    public function testOnlyAdminCanCancel(): void
    {
        foreach (['SALES', 'CUSTOMER', 'MANAGER', 'INVENTORY'] as $role) {
            $error = $this->assertThrows(
                ForbiddenError::class,
                static fn () => self::controllerAs($role)->cancel(1, ['reason' => 'Cliente devolvió la mercancía']),
            );
            $this->assertSame('Only ADMIN can cancel sales', $error->getMessage());
        }
    }

    public function testReasonIsRequired(): void
    {
        foreach ([[], ['reason' => ''], ['reason' => '   abc  '], ['reason' => 123]] as $data) {
            $error = $this->assertThrows(
                ValueError::class,
                static fn () => self::controllerAs('ADMIN')->cancel(1, $data),
            );
            $this->assertSame('reason is required (5 chars min)', $error->getMessage());
        }
    }

    public function testReasonTooLongIsRejected(): void
    {
        $error = $this->assertThrows(
            ValueError::class,
            static fn () => self::controllerAs('ADMIN')->cancel(1, ['reason' => str_repeat('a', 256)]),
        );
        $this->assertSame('reason must be 255 chars max', $error->getMessage());
    }

    public function testOtherFieldsAreRejected(): void
    {
        $error = $this->assertThrows(
            ValueError::class,
            static fn () => self::controllerAs('ADMIN')->cancel(1, [
                'reason' => 'Error de captura',
                'status' => 'PAID',
            ]),
        );
        $this->assertSame('Unknown field(s): status', $error->getMessage());
    }
}

<?php
declare(strict_types=1);

namespace Apicore\Routers;

use Apicore\Controllers\ReportController;
use Apicore\Core\Response;
use Apicore\Core\Router;

/**
 * Report routes (GET only, ADMIN only).
 */
final class ReportRouter
{
    public static function register(Router $router): void
    {
        // Ventas por día (?from y ?to obligatorios; ?branch_id opcional)
        $router->addRoute(
            'GET',
            '/reports/daily-sales',
            ReportController::class,
            static fn (ReportController $controller): Response => new Response(200, [
                'status' => 'ok',
                'data' => $controller->dailySales(),
            ]),
        );

        // Unidades e ingresos por producto (?from, ?to y ?branch_id opcionales)
        $router->addRoute(
            'GET',
            '/reports/products-sales',
            ReportController::class,
            static fn (ReportController $controller): Response => new Response(200, [
                'status' => 'ok',
                'data' => $controller->productSales(),
            ]),
        );
    }
}

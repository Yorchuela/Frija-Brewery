<?php
declare(strict_types=1);

namespace Apicore\Routers;

use Apicore\Controllers\SaleController;
use Apicore\Core\Response;
use Apicore\Core\Router;
use ValueError;

/**
 * Sales routes. No PUT, PATCH or DELETE: a sale is never edited; an
 * administrator can only cancel it (POST /sales/{id}/cancel).
 */
final class SaleRouter
{
    public static function register(Router $router): void
    {
        // Historial: SALES ve sus ventas, ADMIN todas (?page=1&size=20 opcional)
        $router->addRoute(
            'GET',
            '/sales',
            SaleController::class,
            static function ($controller, array $params, string $body): Response {
                $query = $controller->query ?? [];
                $page = Router::positiveInt($query, 'page');
                $size = Router::positiveInt($query, 'size');

                if ($size > Router::MAX_PAGE_SIZE) {
                    throw new ValueError('Invalid page size');
                }

                return new Response(200, [
                    'status' => 'ok',
                    'data' => $controller->getAll($page ?: 1, $size ?: null),
                ]);
            },
        );

        // Detalle de una venta con sus productos y pagos
        $router->addRoute(
            'GET',
            '/sales/{id}',
            SaleController::class,
            static function ($controller, array $params, string $body): Response {
                $id = filter_var($params['id'], FILTER_VALIDATE_INT);

                if ($id === false || $id < 1) {
                    throw new ValueError('Invalid sale ID');
                }

                $sale = $controller->getById($id);

                if ($sale === null) {
                    return Response::error(404, 'Sale not found');
                }

                return new Response(200, ['status' => 'ok', 'data' => $sale]);
            },
        );

        // Cancelar una venta con su motivo (solo ADMIN): {"reason": "..."}
        $router->addRoute(
            'POST',
            '/sales/{id}/cancel',
            SaleController::class,
            static function ($controller, array $params, string $body): Response {
                $id = filter_var($params['id'], FILTER_VALIDATE_INT);

                if ($id === false || $id < 1) {
                    throw new ValueError('Invalid sale ID');
                }

                $result = $controller->cancel($id, Router::jsonObject($body));

                return $result === $controller::NOT_FOUND
                    ? Response::error(404, 'Sale not found')
                    : new Response(200, ['status' => 'ok', 'message' => 'Sale cancelled']);
            },
        );

        // Registrar una venta pagada (solo SALES)
        $router->addRoute(
            'POST',
            '/sales',
            SaleController::class,
            static function ($controller, array $params, string $body): Response {
                $saleId = $controller->create(Router::jsonObject($body));

                return new Response(
                    201,
                    ['status' => 'ok', 'message' => 'Sale registered', 'ID' => $saleId],
                    ['Location' => '/sales/' . $saleId],
                );
            },
        );
    }
}

<?php
declare(strict_types=1);

namespace Apicore\Routers;

use Apicore\Controllers\ShipmentController;
use Apicore\Core\Response;
use Apicore\Core\Router;
use ValueError;

/**
 * Shipment routes. GET and PATCH (cancel) only: no POST, PUT or DELETE yet.
 */
final class ShipmentRouter
{
    public static function register(Router $router): void
    {
        // Lista: SALES ve los de su sucursal, ADMIN todos (?page=1&size=20 opcional)
        $router->addRoute(
            'GET',
            '/shipments',
            ShipmentController::class,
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

        // Detalle con sus productos
        $router->addRoute(
            'GET',
            '/shipments/{id}',
            ShipmentController::class,
            static function ($controller, array $params, string $body): Response {
                $shipment = $controller->getById(self::id($params));

                return $shipment === null
                    ? Response::error(404, 'Shipment not found')
                    : new Response(200, ['status' => 'ok', 'data' => $shipment]);
            },
        );

        // Cancelar: {"status": "CANCELLED"}
        $router->addRoute(
            'PATCH',
            '/shipments/{id}',
            ShipmentController::class,
            static function ($controller, array $params, string $body): Response {
                $result = $controller->patch(self::id($params), Router::jsonObject($body));

                return match ($result) {
                    $controller::NOT_FOUND => Response::error(404, 'Shipment not found'),
                    $controller::UNCHANGED => new Response(200, ['status' => 'ok', 'message' => 'No changes to apply']),
                    default => new Response(200, ['status' => 'ok', 'message' => 'Shipment cancelled']),
                };
            },
        );
    }

    /** @param array<string, string> $params */
    private static function id(array $params): int
    {
        $id = filter_var($params['id'], FILTER_VALIDATE_INT);

        if ($id === false || $id < 1) {
            throw new ValueError('Invalid shipment ID');
        }

        return $id;
    }
}

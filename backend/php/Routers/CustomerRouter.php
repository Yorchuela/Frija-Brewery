<?php
declare(strict_types=1);

namespace Apicore\Routers;

use Apicore\Controllers\CustomerController;
use Apicore\Core\Response;
use Apicore\Core\Router;
use ValueError;

/**
 * Customer routes for the point of sale. GET, POST and PATCH only:
 * no PUT (partial corrections) and no DELETE (customers have sales).
 */
final class CustomerRouter
{
    public static function register(Router $router): void
    {
        // Lista de clientes (?page=1&size=20 opcional)
        $router->addRoute(
            'GET',
            '/customers',
            CustomerController::class,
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

        // Un cliente
        $router->addRoute(
            'GET',
            '/customers/{id}',
            CustomerController::class,
            static function ($controller, array $params, string $body): Response {
                $customer = $controller->getById(self::id($params));

                return $customer === null
                    ? Response::error(404, 'Customer not found')
                    : new Response(200, ['status' => 'ok', 'data' => $customer]);
            },
        );

        // Registrar cliente (queda CUSTOMER, ACTIVE y sin contraseña)
        $router->addRoute(
            'POST',
            '/customers',
            CustomerController::class,
            static function ($controller, array $params, string $body): Response {
                $customerId = $controller->create(Router::jsonObject($body));

                return new Response(
                    201,
                    ['status' => 'ok', 'message' => 'Customer registered', 'ID' => $customerId],
                    ['Location' => '/customers/' . $customerId],
                );
            },
        );

        // Corregir datos de contacto
        $router->addRoute(
            'PATCH',
            '/customers/{id}',
            CustomerController::class,
            static function ($controller, array $params, string $body): Response {
                $result = $controller->patch(self::id($params), Router::jsonObject($body));

                return match ($result) {
                    $controller::NOT_FOUND => Response::error(404, 'Customer not found'),
                    $controller::UNCHANGED => new Response(200, ['status' => 'ok', 'message' => 'No changes to apply']),
                    default => new Response(200, ['status' => 'ok', 'message' => 'Customer updated']),
                };
            },
        );
    }

    /** @param array<string, string> $params */
    private static function id(array $params): int
    {
        $id = filter_var($params['id'], FILTER_VALIDATE_INT);

        if ($id === false || $id < 1) {
            throw new ValueError('Invalid customer ID');
        }

        return $id;
    }
}

<?php
declare(strict_types=1);

namespace Apicore\Routers;

use Apicore\Controllers\AuthController;
use Apicore\Core\Response;
use Apicore\Core\Router;

final class AuthRouter
{
    public static function register(Router $router): void
    {
        $router->addRoute(
            'POST',
            '/auth/login',
            AuthController::class,
            static fn (AuthController $controller, array $params, string $body): Response => new Response(
                200,
                ['status' => 'ok', 'data' => $controller->login(Router::jsonObject($body))],
            ),
            public: true,
        );

        $router->addRoute(
            'POST',
            '/auth/forgot-password',
            AuthController::class,
            static function (AuthController $controller, array $params, string $body): Response {
                $controller->forgotPassword(Router::jsonObject($body));
                return new Response(200, [
                    'status' => 'ok',
                    'message' => 'If the email is registered, a code was sent',
                ]);
            },
            public: true,
        );

        $router->addRoute(
            'POST',
            '/auth/verify-code',
            AuthController::class,
            static fn (AuthController $controller, array $params, string $body): Response => new Response(
                200,
                ['status' => 'ok', 'data' => $controller->verifyCode(Router::jsonObject($body))],
            ),
            public: true,
        );

        $router->addRoute(
            'POST',
            '/auth/reset-password',
            AuthController::class,
            static function (AuthController $controller, array $params, string $body): Response {
                $controller->resetPassword(Router::jsonObject($body));
                return new Response(200, ['status' => 'ok', 'message' => 'Password updated']);
            },
            public: true,
        );

        $router->addRoute(
            'POST',
            '/auth/logout',
            AuthController::class,
            static function (AuthController $controller): Response {
                $controller->logout();
                return new Response(200, ['status' => 'ok', 'message' => 'Token revoked']);
            },
        );
    }
}

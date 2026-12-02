<?php
declare(strict_types=1);

namespace Apicore\Routers;

use Apicore\Controllers\UserController;
use Apicore\Core\Router;

final class UserRouter
{
    public static function register(Router $router): void
    {
        $router->addCrudRoutes('/users', UserController::class, 'User', publicMethods: ['POST']);
    }
}

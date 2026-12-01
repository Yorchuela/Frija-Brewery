<?php
declare(strict_types=1);

namespace Apicore\Routers;

use Apicore\Controllers\CategoryController;
use Apicore\Core\Router;

final class CategoryRouter
{
    public static function register(Router $router): void
    {
        $router->addCrudRoutes('/categories', CategoryController::class, 'Category');
    }
}

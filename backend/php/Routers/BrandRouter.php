<?php
declare(strict_types=1);

namespace Apicore\Routers;

use Apicore\Controllers\BrandController;
use Apicore\Core\Router;

final class BrandRouter
{
    public static function register(Router $router): void
    {
        $router->addCrudRoutes('/brands', BrandController::class, 'Brand');
    }
}

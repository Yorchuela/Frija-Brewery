<?php
declare(strict_types=1);

namespace Apicore\Routers;

use Apicore\Controllers\ExampleController;
use Apicore\Core\Router;

final class ExampleRouter
{
    public static function register(Router $router): void
    {
        $router->addCrudRoutes('/examples', ExampleController::class, 'Example');
    }
}

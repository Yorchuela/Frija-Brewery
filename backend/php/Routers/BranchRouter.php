<?php
declare(strict_types=1);

namespace Apicore\Routers;

use Apicore\Controllers\BranchController;
use Apicore\Core\Router;

final class BranchRouter
{
    public static function register(Router $router): void
    {
        $router->addCrudRoutes('/branches', BranchController::class, 'Branch');
    }
}

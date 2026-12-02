<?php
declare(strict_types=1);

namespace Apicore\Routers;

use Apicore\Controllers\MoodController;
use Apicore\Core\Router;

final class MoodRouter
{
    public static function register(Router $router): void
    {
        $router->addCrudRoutes('/moods', MoodController::class, 'Mood');
    }
}

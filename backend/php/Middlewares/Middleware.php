<?php
declare(strict_types=1);

namespace Apicore\Middlewares;

use Apicore\Core\Request;
use Apicore\Core\Response;
use Closure;

abstract class Middleware
{
    abstract public function handle(Request $request, Closure $next): Response;
}

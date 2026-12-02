<?php
declare(strict_types=1);

namespace Apicore\Middlewares;

use Apicore\Core\Request;
use Apicore\Core\Response;
use Closure;

final class Pipeline
{
    public static function build(array $middlewares, Closure $endpoint): Closure
    {
        $next = $endpoint;
        foreach (array_reverse($middlewares) as $middleware) {
            $inner = $next;
            $next = static fn (Request $request): Response => $middleware->handle($request, $inner);
        }
        return $next;
    }
}

<?php
declare(strict_types=1);

namespace Apicore\Middlewares;

use Apicore\Core\Request;
use Apicore\Core\Response;
use Apicore\Core\Router;
use Apicore\Core\UnauthorizedError;
use Closure;

final class AuthMiddleware extends Middleware
{
    public function __construct(
        private Router $router,
        private Closure $authenticator,
    ) {
    }

    public function handle(Request $request, Closure $next): Response
    {
        $public = $this->router->routePublic(Request::routeMethod($request->method), $request->path);
        if ($public === false) {
            [$request->token, $request->user] = $this->authenticate($request->headers);
        } elseif ($public === true && isset($request->headers['authorization'])) {
            try {
                [$request->token, $request->user] = $this->authenticate($request->headers);
            } catch (UnauthorizedError) {
            }
        }
        return $next($request);
    }

    private function authenticate(array $headers): array
    {
        $header = $headers['authorization'] ?? '';
        $parts = explode(' ', $header, 2);
        $scheme = $parts[0] ?? '';
        $token = $parts[1] ?? '';
        if (strtolower($scheme) !== 'bearer' || $token === '') {
            throw new UnauthorizedError('Missing or malformed Authorization header');
        }
        return [$token, ($this->authenticator)($token)];
    }
}

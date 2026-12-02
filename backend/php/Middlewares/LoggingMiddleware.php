<?php
declare(strict_types=1);

namespace Apicore\Middlewares;

use Apicore\Core\AppError;
use Apicore\Core\Logger;
use Apicore\Core\Request;
use Apicore\Core\Response;
use Closure;
use Throwable;

final class LoggingMiddleware extends Middleware
{
    public function handle(Request $request, Closure $next): Response
    {
        $start = microtime(true);
        try {
            $response = $next($request);
        } catch (Throwable $error) {
            $this->log($request, AppError::statusOf($error), $start);
            throw $error;
        }
        $this->log($request, $response->status, $start);
        return $response;
    }

    private function log(Request $request, int $status, float $start): void
    {
        $milliseconds = (int) round((microtime(true) - $start) * 1000);
        Logger::info(sprintf(
            '%s %s %s %d %dms',
            $request->clientIp,
            $request->method,
            $request->path,
            $status,
            $milliseconds,
        ));
    }
}

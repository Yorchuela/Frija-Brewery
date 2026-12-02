<?php
declare(strict_types=1);

namespace Apicore\Core;

use Apicore\Middlewares\AuthMiddleware;
use Apicore\Middlewares\CorsMiddleware;
use Apicore\Middlewares\ErrorMiddleware;
use Apicore\Middlewares\LoggingMiddleware;
use Apicore\Middlewares\Pipeline;
use Apicore\Routers\RouterRegistry;
use Apicore\Services\TokenService;
use Closure;
use ValueError;

final class Application
{
    private const RESERVED_HEADERS = ['content-type', 'content-length'];

    private Router $router;
    private Closure $pipeline;

    public function __construct(private Settings $settings)
    {
        $this->router = new Router();
        RouterRegistry::registerAll($this->router);

        $authenticator = static fn (string $token): array => TokenService::decodeToken($token);

        $this->pipeline = Pipeline::build(
            [
                new CorsMiddleware($settings->CORS_ALLOW_ORIGIN),
                new ErrorMiddleware(),
                new LoggingMiddleware(),
                new AuthMiddleware($this->router, $authenticator),
            ],
            fn (Request $request): Response => $this->dispatch($request),
        );
    }

    public static function boot(): self
    {
        Logger::configure();
        try {
            $settings = Settings::instance();
            $settings->validate();
        } catch (ValueError $error) {
            http_response_code(500);
            header('Content-Type: application/json');
            echo json_encode(['error' => $error->getMessage()]);
            exit(1);
        }
        return new self($settings);
    }

    public function run(): void
    {
        $request = Request::fromGlobals();
        $this->emit(($this->pipeline)($request), $request->method !== 'HEAD');
    }

    private function dispatch(Request $request): Response
    {
        if ($request->method === 'OPTIONS') {
            $allow = $this->router->allowHeader($request->path);
            if ($allow === null) {
                throw new AppError('Not found', 404);
            }
            return new Response(204, null, ['Allow' => $allow]);
        }

        return $this->router->dispatch(
            Request::routeMethod($request->method),
            $request->path,
            $request->body(),
            $request->query,
            $request->token,
            $request->user,
        );
    }

    private function emit(Response $response, bool $sendBody): void
    {
        http_response_code($response->status);
        header_remove('X-Powered-By');

        $body = '';
        if ($response->status !== 204 && $response->payload !== null) {
            $body = (string) json_encode(
                $response->payload,
                JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE,
            );
        }

        if ($response->status === 204) {
            ini_set('default_mimetype', '');
            header_remove('Content-Type');
        } else {
            header('Content-Type: application/json');
            header('Content-Length: ' . strlen($body));
        }

        foreach ($response->headers as $name => $value) {
            if (in_array(strtolower($name), self::RESERVED_HEADERS, true)) {
                continue;
            }
            header($name . ': ' . $value);
        }

        if ($sendBody && $body !== '') {
            echo $body;
        }
    }
}

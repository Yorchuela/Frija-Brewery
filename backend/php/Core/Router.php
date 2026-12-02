<?php
declare(strict_types=1);

namespace Apicore\Core;

use Closure;
use ValueError;

final class Router
{
    public const MAX_PAGE_SIZE = 100;

    private array $routes = [];

    public function addRoute(
        string $method,
        string $pattern,
        string $controllerClass,
        Closure $handler,
        bool $public = false,
    ): void {
        $regex = preg_replace('/\{(\w+)\}/', '(?P<$1>[^/]+)', $pattern);
        $this->routes[] = [$method, '#^' . $regex . '$#', $handler, $controllerClass, $public];
    }

    public function addCrudRoutes(
        string $path,
        string $controllerClass,
        string $label,
        bool $public = false,
        array $publicMethods = [],
    ): void {
        $item = $path . '/{id}';
        $notFound = static fn (): Response => Response::error(404, $label . ' not found');

        $listAll = static function ($controller, array $params, string $body): Response {
            $query = $controller->query ?? [];
            $page = self::positiveInt($query, 'page');
            $size = self::positiveInt($query, 'size');
            if ($size > self::MAX_PAGE_SIZE) {
                throw new ValueError('size must be ' . self::MAX_PAGE_SIZE . ' or less');
            }
            return new Response(200, [
                'status' => 'ok',
                'data' => $controller->getAll($page ?: null, $size ?: null),
            ]);
        };

        $getOne = static function ($controller, array $params, string $body) use ($notFound): Response {
            $element = $controller->getById($params['id']);
            return $element ? new Response(200, ['status' => 'ok', 'data' => $element]) : $notFound();
        };

        $create = static function ($controller, array $params, string $body) use ($path): Response {
            $recordId = $controller->create(self::jsonObject($body));
            return new Response(
                201,
                ['status' => 'ok', 'ID' => $recordId],
                ['Location' => $path . '/' . $recordId],
            );
        };

        $updateWith = static function (string $action) use ($label, $notFound): Closure {
            return static function ($controller, array $params, string $body) use ($action, $label, $notFound): Response {
                $result = $controller->{$action}($params['id'], self::jsonObject($body));
                if ($result === $controller::NOT_FOUND) {
                    return $notFound();
                }
                if ($result === $controller::UNCHANGED) {
                    return new Response(200, ['status' => 'ok', 'message' => 'No changes to apply']);
                }
                if ($result === $controller::UPDATED) {
                    return new Response(200, ['status' => 'ok', 'message' => $label . ' updated']);
                }
                throw new ValueError('Unexpected update result: ' . var_export($result, true));
            };
        };

        $delete = static function ($controller, array $params, string $body) use ($label, $notFound): Response {
            if ($controller->delete($params['id'])) {
                return new Response(200, ['status' => 'ok', 'message' => $label . ' deleted']);
            }
            return $notFound();
        };

        $this->addRoute('GET', $path, $controllerClass, $listAll, $public || in_array('GET', $publicMethods, true));
        $this->addRoute('GET', $item, $controllerClass, $getOne, $public || in_array('GET', $publicMethods, true));
        $this->addRoute('POST', $path, $controllerClass, $create, $public || in_array('POST', $publicMethods, true));
        $this->addRoute('PUT', $item, $controllerClass, $updateWith('update'), $public || in_array('PUT', $publicMethods, true));
        $this->addRoute('PATCH', $item, $controllerClass, $updateWith('patch'), $public || in_array('PATCH', $publicMethods, true));
        $this->addRoute('DELETE', $item, $controllerClass, $delete, $public || in_array('DELETE', $publicMethods, true));
    }

    public static function jsonObject(string $body): array
    {
        $decoded = json_decode($body, true);
        if (json_last_error() !== JSON_ERROR_NONE) {
            throw new ValueError('Body must be valid JSON');
        }
        if (!is_array($decoded) || !str_starts_with(ltrim($body), '{')) {
            throw new ValueError('Body must be a JSON object');
        }
        return $decoded;
    }

    public static function positiveInt(array $query, string $name): int
    {
        $raw = $query[$name] ?? null;
        if (is_array($raw)) {
            $raw = $raw[0] ?? null;
        }
        if ($raw === null || $raw === '') {
            return 0;
        }
        $trimmed = trim((string) $raw);
        if (!preg_match('/^[+-]?\d+$/', $trimmed)) {
            throw new ValueError($name . ' must be a positive integer');
        }
        $value = (int) $trimmed;
        if ($value < 1) {
            throw new ValueError($name . ' must be a positive integer');
        }
        return $value;
    }

    private function matching(string $path): array
    {
        return array_values(array_filter(
            $this->routes,
            static fn (array $route): bool => preg_match($route[1], $path) === 1,
        ));
    }

    public function routePublic(string $method, string $path): ?bool
    {
        foreach ($this->matching($path) as $route) {
            if ($route[0] === $method) {
                return $route[4];
            }
        }
        return null;
    }

    public function allowedMethods(string $path): array
    {
        return array_map(static fn (array $route): string => $route[0], $this->matching($path));
    }

    public function allowHeader(string $path): ?string
    {
        $allowed = $this->allowedMethods($path);
        if ($allowed === []) {
            return null;
        }
        $methods = array_unique([...$allowed, 'HEAD', 'OPTIONS']);
        sort($methods);
        return implode(', ', $methods);
    }

    public function dispatch(
        string $method,
        string $path,
        string $body,
        array $query = [],
        ?string $token = null,
        ?array $user = null,
    ): Response {
        $pathFound = false;
        foreach ($this->routes as [$routeMethod, $regex, $handler, $controllerClass, $public]) {
            if (preg_match($regex, $path, $matches) !== 1) {
                continue;
            }
            $pathFound = true;
            if ($routeMethod !== $method) {
                continue;
            }
            $controller = new $controllerClass();
            $controller->authToken = $token;
            $controller->authUser = $user;
            $controller->query = $query;
            try {
                $params = array_filter($matches, 'is_string', ARRAY_FILTER_USE_KEY);
                return $handler($controller, $params, $body);
            } finally {
                $controller->close();
            }
        }
        if ($pathFound) {
            return Response::error(405, 'Method not allowed');
        }
        return Response::error(404, 'Not found');
    }
}

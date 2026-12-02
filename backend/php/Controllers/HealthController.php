<?php
declare(strict_types=1);

namespace Apicore\Controllers;

use Apicore\Core\Database;
use Apicore\Core\Response;
use Apicore\Core\ServiceUnavailableError;
use PDOException;

final class HealthController extends BaseController
{
    protected const MODEL_CLASS = null;

    public function check(): Response
    {
        try {
            Database::connection()->query('SELECT 1');
        } catch (ServiceUnavailableError | PDOException) {
            return new Response(503, ['status' => 'error', 'message' => 'Database unavailable']);
        }
        return new Response(200, ['status' => 'ok', 'message' => 'Server is running']);
    }
}

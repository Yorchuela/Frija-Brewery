
<?php
declare(strict_types=1);

require_once __DIR__ . '/Core/Settings.php';

use Apicore\Core\Settings;

try {
    $settings = new Settings();

    $host = $settings->DB_HOST === 'localhost'
        ? '127.0.0.1'
        : $settings->DB_HOST;

    $dsn = sprintf(
        'mysql:host=%s;port=%d;dbname=%s;charset=utf8mb4',
        $host,
        $settings->DB_PORT,
        $settings->DB_NAME
    );

    $pdo = new PDO(
        $dsn,
        $settings->frija_api,
        $settings->admin,
        [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        ]
    );

    echo "CONEXION EXITOSA\n";

    $result = $pdo->query(
        "SELECT DATABASE() AS database_name,
                VERSION() AS server_version"
    )->fetch();

    print_r($result);

} catch (Throwable $e) {
    echo "ERROR DE CONEXION: " . $e->getMessage() . "\n";
}


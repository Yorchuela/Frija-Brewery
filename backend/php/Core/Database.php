<?php
declare(strict_types=1);

namespace Apicore\Core;

use PDO;
use PDOException;

final class Database
{
    private static ?PDO $connection = null;

    public static function connection(): PDO
    {
        if (self::$connection instanceof PDO) {
            return self::$connection;
        }
        $settings = Settings::instance();
        $host = $settings->DB_HOST === 'localhost' ? '127.0.0.1' : $settings->DB_HOST;
        $dsn = sprintf(
            'mysql:host=%s;port=%d;dbname=%s;charset=utf8mb4',
            $host,
            $settings->DB_PORT,
            $settings->DB_NAME,
        );
        try {
            $pdo = new PDO($dsn, $settings->DB_USER, $settings->DB_PASSWORD, [
                PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_EMULATE_PREPARES => false,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            ]);
            $pdo->exec("SET time_zone = '+00:00'");
        } catch (PDOException) {
            throw new ServiceUnavailableError('Database unavailable');
        }
        return self::$connection = $pdo;
    }

    public static function newConnection(): PDO
    {
        $settings = Settings::instance();

        $host = $settings->DB_HOST === 'localhost'
            ? '127.0.0.1'
            : $settings->DB_HOST;

        $dsn = sprintf(
            'mysql:host=%s;port=%d;dbname=%s;charset=utf8mb4',
            $host,
            $settings->DB_PORT,
            $settings->DB_NAME,
        );

        try {
            $pdo = new PDO(
                $dsn,
                $settings->DB_USER,
                $settings->DB_PASSWORD,
                [
                    PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                    PDO::ATTR_EMULATE_PREPARES => false,
                    PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                ]
            );

            $pdo->exec("SET time_zone = '+00:00'");

            return $pdo;
        } catch (PDOException) {
            throw new ServiceUnavailableError('Database unavailable');
        }
    }
}

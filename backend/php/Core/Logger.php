<?php
declare(strict_types=1);

namespace Apicore\Core;

final class Logger
{
    public static function configure(): void
    {
        $settings = Settings::instance();
        date_default_timezone_set($settings->APP_TIMEZONE);
        ini_set('log_errors', '1');
        ini_set('error_log', 'php://stderr');
        ini_set('display_errors', '0');
    }

    public static function info(string $message): void
    {
        error_log(self::timestamp() . ' INFO ' . $message);
    }

    public static function exception(string $message): void
    {
        error_log(self::timestamp() . ' ERROR ' . $message);
    }

    private static function timestamp(): string
    {
        $now = microtime(true);
        return date('Y-m-d H:i:s', (int) $now) . ',' . sprintf('%03d', (int) (($now - (int) $now) * 1000));
    }
}

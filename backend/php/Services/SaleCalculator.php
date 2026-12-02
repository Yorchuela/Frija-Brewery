<?php
declare(strict_types=1);

namespace Apicore\Services;

use ValueError;

final class SaleCalculator
{
    public const TAX_RATE_PERCENT = 16;

    public static function decimalToCents(string $value): int
    {
        if (!preg_match('/^(\d+)(?:\.(\d{1,2}))?$/', $value, $match)) {
            throw new ValueError('Invalid decimal amount: ' . $value);
        }

        $fraction = str_pad($match[2] ?? '', 2, '0');

        return (int) $match[1] * 100 + (int) $fraction;
    }

    public static function amountToCents(int|float $amount): int
    {
        $cents = (int) round($amount * 100);

        if (abs($amount * 100 - $cents) > 0.000001) {
            throw new ValueError('amount must have at most 2 decimals');
        }

        return $cents;
    }

    public static function centsToDecimal(int $cents): string
    {
        return intdiv($cents, 100) . '.' . str_pad((string) ($cents % 100), 2, '0', STR_PAD_LEFT);
    }

    public static function totals(array $lines): array
    {
        $subtotal = 0;
        foreach ($lines as [$unitCents, $quantity]) {
            $subtotal += $unitCents * $quantity;
        }

        $tax = intdiv($subtotal * self::TAX_RATE_PERCENT + 50, 100);

        return [
            'subtotal' => $subtotal,
            'tax' => $tax,
            'total' => $subtotal + $tax,
        ];
    }
}

<?php
declare(strict_types=1);

namespace Apicore\Services;

use ValueError;

/**
 * Money math for sales, always in integer cents.
 *
 * Layer: services (pure functions, no database). Floats cannot represent
 * amounts like 0.10 exactly, and payments must match the total to the cent,
 * so every amount is converted to cents before adding or comparing.
 */
final class SaleCalculator
{
    /** VAT applied to every sale (16 %, the rate of the existing records). */
    public const TAX_RATE_PERCENT = 16;

    /**
     * Cents of a DECIMAL(10,2) value as MySQL returns it ("32.00", "5").
     */
    public static function decimalToCents(string $value): int
    {
        if (!preg_match('/^(\d+)(?:\.(\d{1,2}))?$/', $value, $match)) {
            throw new ValueError('Invalid decimal amount: ' . $value);
        }

        $fraction = str_pad($match[2] ?? '', 2, '0');

        return (int) $match[1] * 100 + (int) $fraction;
    }

    /**
     * Cents of an amount sent in JSON (number with at most 2 decimals).
     */
    public static function amountToCents(int|float $amount): int
    {
        $cents = (int) round($amount * 100);

        // 10.005 would round silently: reject anything with more decimals
        if (abs($amount * 100 - $cents) > 0.000001) {
            throw new ValueError('amount must have at most 2 decimals');
        }

        return $cents;
    }

    /** "371.20" from 37120: the format DECIMAL(12,2) columns expect. */
    public static function centsToDecimal(int $cents): string
    {
        return intdiv($cents, 100) . '.' . str_pad((string) ($cents % 100), 2, '0', STR_PAD_LEFT);
    }

    /**
     * Subtotal, tax and total of a sale.
     *
     * @param list<array{0: int, 1: int}> $lines [unit price in cents, quantity]
     * @return array{subtotal: int, tax: int, total: int}
     */
    public static function totals(array $lines): array
    {
        $subtotal = 0;
        foreach ($lines as [$unitCents, $quantity]) {
            $subtotal += $unitCents * $quantity;
        }

        // Round half up to the cent: 0.5 cents or more counts as one cent
        $tax = intdiv($subtotal * self::TAX_RATE_PERCENT + 50, 100);

        return [
            'subtotal' => $subtotal,
            'tax' => $tax,
            'total' => $subtotal + $tax,
        ];
    }
}

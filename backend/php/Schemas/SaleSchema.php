<?php
declare(strict_types=1);

namespace Apicore\Schemas;

use Apicore\Services\SaleCalculator;
use ValueError;

final class SaleSchema
{
    public const PAYMENT_METHODS = ['CASH', 'CARD', 'TRANSFER'];

    private const MAX_ITEMS = 100;
    private const MAX_PAYMENTS = 10;
    private const MAX_QUANTITY = 65535;

    public static function normalize(array $data): array
    {
        $unknown = array_diff(array_keys($data), ['customer_id', 'items', 'payments']);
        if ($unknown !== []) {
            throw new ValueError('Unknown field(s): ' . implode(', ', $unknown));
        }

        BaseSchema::validateInteger($data, 'customer_id', minimum: 1);

        return [
            'customer_id' => $data['customer_id'] ?? null,
            'items' => self::items($data['items'] ?? null),
            'payments' => self::payments($data['payments'] ?? null),
        ];
    }

    private static function isList(array $value): bool
    {
        return array_keys($value) === range(0, count($value) - 1);
    }

    private static function items(mixed $items): array
    {
        if (!is_array($items) || !self::isList($items) || $items === []) {
            throw new ValueError('items must be a non-empty list');
        }
        if (count($items) > self::MAX_ITEMS) {
            throw new ValueError('items can have at most ' . self::MAX_ITEMS . ' lines');
        }

        $merged = [];
        foreach ($items as $index => $item) {
            if (!is_array($item)) {
                throw new ValueError("items[$index] must be an object");
            }
            try {
                BaseSchema::validateInteger($item, 'product_id', minimum: 1, required: true);
                BaseSchema::validateInteger(
                    $item,
                    'quantity',
                    minimum: 1,
                    maximum: self::MAX_QUANTITY,
                    required: true,
                );
            } catch (ValueError $error) {
                throw new ValueError("items[$index]." . $error->getMessage());
            }

            $productId = $item['product_id'];
            $merged[$productId] = ($merged[$productId] ?? 0) + $item['quantity'];

            if ($merged[$productId] > self::MAX_QUANTITY) {
                throw new ValueError(
                    "Quantity of product $productId must be " . self::MAX_QUANTITY . ' or less'
                );
            }
        }

        ksort($merged);

        return $merged;
    }

    private static function payments(mixed $payments): array
    {
        if (!is_array($payments) || !self::isList($payments) || $payments === []) {
            throw new ValueError('payments must be a non-empty list');
        }
        if (count($payments) > self::MAX_PAYMENTS) {
            throw new ValueError('payments can have at most ' . self::MAX_PAYMENTS . ' entries');
        }

        $normalized = [];
        foreach ($payments as $index => $payment) {
            if (!is_array($payment)) {
                throw new ValueError("payments[$index] must be an object");
            }
            try {
                BaseSchema::validateEnum($payment, 'method', self::PAYMENT_METHODS);
                BaseSchema::validateNumber($payment, 'amount', required: true);

                $cents = SaleCalculator::amountToCents($payment['amount']);
                if ($cents <= 0) {
                    throw new ValueError('amount must be greater than 0');
                }
            } catch (ValueError $error) {
                throw new ValueError("payments[$index]." . $error->getMessage());
            }

            $normalized[] = ['method' => $payment['method'], 'cents' => $cents];
        }

        return $normalized;
    }
}

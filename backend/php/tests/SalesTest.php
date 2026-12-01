<?php
declare(strict_types=1);

namespace Apicore\Tests;

use Apicore\Controllers\SaleController;
use Apicore\Core\ForbiddenError;
use Apicore\Schemas\SaleSchema;
use Apicore\Services\SaleCalculator;
use ReflectionClass;
use ValueError;

/** Sales: money math in cents, payload validation and role rules (no database). */
final class SalesTest extends TestCase
{
    // --- SaleCalculator ---

    public function testDecimalToCents(): void
    {
        $this->assertSame(3200, SaleCalculator::decimalToCents('32.00'));
        $this->assertSame(3750, SaleCalculator::decimalToCents('37.5'));
        $this->assertSame(500, SaleCalculator::decimalToCents('5'));
    }

    public function testAmountToCentsAvoidsFloatErrors(): void
    {
        $this->assertSame(37120, SaleCalculator::amountToCents(371.2));
        $this->assertSame(30, SaleCalculator::amountToCents(0.1 + 0.2));
    }

    public function testAmountWithThreeDecimalsIsRejected(): void
    {
        $this->assertThrows(ValueError::class, static fn () => SaleCalculator::amountToCents(10.005));
    }

    public function testCentsToDecimal(): void
    {
        $this->assertSame('371.20', SaleCalculator::centsToDecimal(37120));
        $this->assertSame('0.05', SaleCalculator::centsToDecimal(5));
    }

    public function testTotalsMatchExistingSales(): void
    {
        // Sale #1 of the seed: 10 x 32.00 -> 320.00 + 51.20 VAT = 371.20
        $this->assertSame(
            ['subtotal' => 32000, 'tax' => 5120, 'total' => 37120],
            SaleCalculator::totals([[3200, 10]]),
        );
    }

    public function testTaxRoundsHalfUp(): void
    {
        // 0.03 x 16 % = 0.0048 -> 0 cents; 0.04 x 16 % = 0.0064 -> 1 cent
        $this->assertSame(0, SaleCalculator::totals([[3, 1]])['tax']);
        $this->assertSame(1, SaleCalculator::totals([[4, 1]])['tax']);
    }

    // --- SaleSchema ---

    private static function payload(array $override = []): array
    {
        return array_merge([
            'customer_id' => 5,
            'items' => [['product_id' => 3, 'quantity' => 2]],
            'payments' => [['method' => 'CASH', 'amount' => 74.24]],
        ], $override);
    }

    public function testValidPayloadIsNormalized(): void
    {
        $sale = SaleSchema::normalize(self::payload([
            'items' => [
                ['product_id' => 4, 'quantity' => 1],
                ['product_id' => 3, 'quantity' => 2],
                ['product_id' => 4, 'quantity' => 3],
            ],
            'payments' => [
                ['method' => 'CASH', 'amount' => 50],
                ['method' => 'CARD', 'amount' => 24.24],
            ],
        ]));

        // Repeated product merged and sorted by id
        $this->assertSame([3 => 2, 4 => 4], $sale['items']);
        $this->assertSame(
            [['method' => 'CASH', 'cents' => 5000], ['method' => 'CARD', 'cents' => 2424]],
            $sale['payments'],
        );
        $this->assertSame(5, $sale['customer_id']);
    }

    public function testCustomerIsOptional(): void
    {
        $data = self::payload();
        unset($data['customer_id']);
        $this->assertNull(SaleSchema::normalize($data)['customer_id']);
    }

    public function testClientCannotSendPricesOrBranch(): void
    {
        $error = $this->assertThrows(
            ValueError::class,
            static fn () => SaleSchema::normalize(self::payload(['total' => 1, 'branch_id' => 9])),
        );
        $this->assertSame('Unknown field(s): total, branch_id', $error->getMessage());
    }

    public function testEmptyItemsAreRejected(): void
    {
        $error = $this->assertThrows(
            ValueError::class,
            static fn () => SaleSchema::normalize(self::payload(['items' => []])),
        );
        $this->assertSame('items must be a non-empty list', $error->getMessage());
    }

    public function testZeroQuantityIsRejected(): void
    {
        $error = $this->assertThrows(
            ValueError::class,
            static fn () => SaleSchema::normalize(self::payload([
                'items' => [['product_id' => 3, 'quantity' => 0]],
            ])),
        );
        $this->assertSame('items[0].quantity must be 1 or more', $error->getMessage());
    }

    public function testUnknownPaymentMethodIsRejected(): void
    {
        $error = $this->assertThrows(
            ValueError::class,
            static fn () => SaleSchema::normalize(self::payload([
                'payments' => [['method' => 'CHECK', 'amount' => 10]],
            ])),
        );
        $this->assertSame(
            'payments[0].method must be "CASH" or "CARD" or "TRANSFER"',
            $error->getMessage(),
        );
    }

    public function testNegativePaymentIsRejected(): void
    {
        $error = $this->assertThrows(
            ValueError::class,
            static fn () => SaleSchema::normalize(self::payload([
                'payments' => [['method' => 'CASH', 'amount' => -5]],
            ])),
        );
        $this->assertSame('payments[0].amount must be greater than 0', $error->getMessage());
    }

    // --- SaleController roles (rejected before touching the database) ---

    private static function controllerAs(string $role): SaleController
    {
        // Skip the constructor: it would open a database connection
        $controller = (new ReflectionClass(SaleController::class))->newInstanceWithoutConstructor();
        $controller->authUser = ['sub' => 99, 'role' => $role];
        return $controller;
    }

    public function testOnlySalesCanRegister(): void
    {
        foreach (['ADMIN', 'CUSTOMER', 'MANAGER', 'INVENTORY'] as $role) {
            $error = $this->assertThrows(
                ForbiddenError::class,
                static fn () => self::controllerAs($role)->create(self::payload()),
            );
            $this->assertSame('Only SALES users can register sales', $error->getMessage());
        }
    }

    public function testCustomersCannotViewSales(): void
    {
        $this->assertThrows(ForbiddenError::class, static fn () => self::controllerAs('CUSTOMER')->getAll());
    }
}

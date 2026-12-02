<?php
declare(strict_types=1);

namespace Apicore\Tests;

use Apicore\Controllers\CustomerController;
use Apicore\Core\ForbiddenError;
use Apicore\Schemas\CustomerSchema;
use ReflectionClass;
use ValueError;

/** Customers: payload validation and role rules (no database). */
final class CustomersTest extends TestCase
{
    private static function valid(array $override = []): array
    {
        return array_merge([
            'first_name' => 'Laura',
            'paternal_last_name' => 'Pérez',
            'email' => 'laura@example.com',
        ], $override);
    }

    public function testValidCustomerPasses(): void
    {
        CustomerSchema::validate(self::valid(['phone' => '6641234567']));
        $this->assertTrue(true);
    }

    public function testSellerCannotSetRoleOrBranch(): void
    {
        $error = $this->assertThrows(
            ValueError::class,
            static fn () => CustomerSchema::validate(self::valid([
                'role' => 'ADMIN',
                'branch_id' => 1,
            ])),
        );
        $this->assertSame('Unknown field(s): role, branch_id', $error->getMessage());
    }

    public function testPasswordIsOptional(): void
    {
        CustomerSchema::validate(self::valid());
        CustomerSchema::validate(self::valid(['password' => '']));
        CustomerSchema::validate(self::valid(['password' => 'Cerveza2026']));
        $this->assertTrue(true);
    }

    public function testShortPasswordIsRejected(): void
    {
        $error = $this->assertThrows(
            ValueError::class,
            static fn () => CustomerSchema::validate(['password' => 'abc123'], true),
        );
        $this->assertSame('password must be at least 8 characters', $error->getMessage());
    }

    /** Calls the private CustomerController::clean. */
    private static function clean(array $data): array
    {
        $method = new \ReflectionMethod(CustomerController::class, 'clean');
        $method->setAccessible(true);
        return $method->invoke(null, $data);
    }

    public function testPasswordKeepsSpacesAndEmptyMeansNoChange(): void
    {
        $this->assertSame(' con espacios ', self::clean(['password' => ' con espacios '])['password']);
        $this->assertSame([], self::clean(['password' => '']));
        $this->assertSame('ana@mail.com', self::clean(['email' => ' Ana@Mail.com '])['email']);
    }

    public function testInvalidStatusIsRejected(): void
    {
        $error = $this->assertThrows(
            ValueError::class,
            static fn () => CustomerSchema::validate(['status' => 'DELETED'], true),
        );
        $this->assertSame('status must be "ACTIVE" or "SUSPENDED" or "BLOCKED"', $error->getMessage());
    }

    /** Calls the private rule CustomerController::authorizeStatusChange. */
    private static function changeStatus(string $role, string $current, string $new): void
    {
        $method = new \ReflectionMethod(CustomerController::class, 'authorizeStatusChange');
        $method->setAccessible(true);
        $method->invoke(self::controllerAs($role), $current, $new);
    }

    public function testSellerCanActivateAndDeactivate(): void
    {
        self::changeStatus('SALES', 'ACTIVE', 'SUSPENDED');
        self::changeStatus('SALES', 'SUSPENDED', 'ACTIVE');
        $this->assertTrue(true);
    }

    public function testSellerCannotBlockOrUnblock(): void
    {
        $error = $this->assertThrows(
            ForbiddenError::class,
            static fn () => self::changeStatus('SALES', 'ACTIVE', 'BLOCKED'),
        );
        $this->assertSame('Only ADMIN can block a customer', $error->getMessage());

        foreach (['ACTIVE', 'SUSPENDED'] as $new) {
            $error = $this->assertThrows(
                ForbiddenError::class,
                static fn () => self::changeStatus('SALES', 'BLOCKED', $new),
            );
            $this->assertSame('Only ADMIN can change the status of a blocked customer', $error->getMessage());
        }
    }

    public function testAdminCanSetAnyStatus(): void
    {
        self::changeStatus('ADMIN', 'ACTIVE', 'BLOCKED');
        self::changeStatus('ADMIN', 'BLOCKED', 'ACTIVE');
        $this->assertTrue(true);
    }

    public function testEmailIsRequiredOnCreate(): void
    {
        $data = self::valid();
        unset($data['email']);
        $error = $this->assertThrows(ValueError::class, static fn () => CustomerSchema::validate($data));
        $this->assertSame('email is required', $error->getMessage());
    }

    public function testInvalidEmailIsRejected(): void
    {
        $error = $this->assertThrows(
            ValueError::class,
            static fn () => CustomerSchema::validate(self::valid(['email' => 'no-es-correo'])),
        );
        $this->assertSame('email must be a valid email address', $error->getMessage());
    }

    public function testPatchAcceptsSingleField(): void
    {
        CustomerSchema::validate(['phone' => '6640000000'], true);
        $this->assertTrue(true);
    }

    public function testPatchCannotEmptyRequiredField(): void
    {
        $error = $this->assertThrows(
            ValueError::class,
            static fn () => CustomerSchema::validate(['first_name' => ''], true),
        );
        $this->assertSame('first_name is required', $error->getMessage());
    }

    public function testEmptyPatchIsRejected(): void
    {
        $this->assertThrows(ValueError::class, static fn () => CustomerSchema::validate([], true));
    }

    public function testEmptyPasswordHashNeverAuthenticates(): void
    {
        foreach (["", "x", "cualquiera1", "Frija2026"] as $intento) {
            $this->assertFalse(\Apicore\Core\Security::verifyPassword($intento, ""));
        }
    }

    private static function controllerAs(string $role): CustomerController
    {
        // Skip the constructor: it would open a database connection
        $controller = (new ReflectionClass(CustomerController::class))->newInstanceWithoutConstructor();
        $controller->authUser = ['sub' => 99, 'role' => $role];
        return $controller;
    }

    public function testOnlySalesAndAdminCanManageCustomers(): void
    {
        foreach (['CUSTOMER', 'MANAGER', 'INVENTORY'] as $role) {
            $controller = self::controllerAs($role);
            foreach ([
                static fn () => $controller->create(self::valid()),
                static fn () => $controller->patch(5, ['phone' => '1']),
            ] as $call) {
                $error = $this->assertThrows(ForbiddenError::class, $call);
                $this->assertSame('Only SALES and ADMIN users can manage customers', $error->getMessage());
            }
        }
    }

    public function testManagerCanReadButOthersCannot(): void
    {
        foreach (['CUSTOMER', 'INVENTORY'] as $role) {
            $controller = self::controllerAs($role);
            foreach ([static fn () => $controller->getAll(), static fn () => $controller->getById(5)] as $call) {
                $error = $this->assertThrows(ForbiddenError::class, $call);
                $this->assertSame('Only SALES, MANAGER and ADMIN users can view customers', $error->getMessage());
            }
        }
    }
}

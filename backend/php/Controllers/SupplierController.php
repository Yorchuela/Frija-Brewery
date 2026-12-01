<?php
declare(strict_types=1);

namespace Apicore\Controllers;

use Apicore\Models\Supplier;
use Apicore\Schemas\SupplierSchema;

/**
 * Suppliers: any authenticated user can read them, only ADMIN can write.
 *
 * DELETE does not remove the row (imports reference it): Supplier::delete()
 * marks it INACTIVE.
 */
final class SupplierController extends BaseController
{
    use AdminWritesOnly;

    protected const MODEL_CLASS = Supplier::class;
    protected const SCHEMA = SupplierSchema::class;
    protected const WRITE_FORBIDDEN_MESSAGE = 'Only ADMIN can modify suppliers';
}

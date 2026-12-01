<?php
declare(strict_types=1);

namespace Apicore\Controllers;

use Apicore\Models\Brand;
use Apicore\Schemas\BrandSchema;

/**
 * Brands: any authenticated user can read them, only ADMIN can write.
 *
 * DELETE does not remove the row (products reference it): Brand::delete()
 * marks it INACTIVE.
 */
final class BrandController extends BaseController
{
    use AdminWritesOnly;

    protected const MODEL_CLASS = Brand::class;
    protected const SCHEMA = BrandSchema::class;
    protected const WRITE_FORBIDDEN_MESSAGE = 'Only ADMIN can modify brands';
}

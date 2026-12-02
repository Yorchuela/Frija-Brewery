<?php
declare(strict_types=1);

namespace Apicore\Controllers;

use Apicore\Models\Brand;
use Apicore\Schemas\BrandSchema;

final class BrandController extends BaseController
{
    use AdminWritesOnly;

    protected const MODEL_CLASS = Brand::class;
    protected const SCHEMA = BrandSchema::class;
    protected const WRITE_FORBIDDEN_MESSAGE = 'Only ADMIN can modify brands';
}

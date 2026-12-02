<?php
declare(strict_types=1);

namespace Apicore\Controllers;

use Apicore\Models\Category;
use Apicore\Schemas\CategorySchema;

final class CategoryController extends BaseController
{
    use AdminWritesOnly;

    protected const MODEL_CLASS = Category::class;
    protected const SCHEMA = CategorySchema::class;
    protected const WRITE_FORBIDDEN_MESSAGE = 'Only ADMIN can modify categories';
}

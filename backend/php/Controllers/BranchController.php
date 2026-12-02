<?php
declare(strict_types=1);

namespace Apicore\Controllers;

use Apicore\Models\Branch;
use Apicore\Schemas\BranchSchema;

final class BranchController extends BaseController
{
    use AdminWritesOnly;

    protected const MODEL_CLASS = Branch::class;
    protected const SCHEMA = BranchSchema::class;
    protected const WRITE_FORBIDDEN_MESSAGE = 'Only ADMIN can modify branches';
}

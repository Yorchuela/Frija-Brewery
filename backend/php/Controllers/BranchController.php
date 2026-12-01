<?php
declare(strict_types=1);

namespace Apicore\Controllers;

use Apicore\Models\Branch;
use Apicore\Schemas\BranchSchema;

/**
 * Branches: any authenticated user can read them, only ADMIN can write.
 *
 * DELETE does not remove the row: Branch::delete() marks it INACTIVE.
 */
final class BranchController extends BaseController
{
    use AdminWritesOnly;

    protected const MODEL_CLASS = Branch::class;
    protected const SCHEMA = BranchSchema::class;
    protected const WRITE_FORBIDDEN_MESSAGE = 'Only ADMIN can modify branches';
}

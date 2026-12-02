<?php
declare(strict_types=1);

namespace Apicore\Controllers;

use Apicore\Models\Inventory;
use Apicore\Schemas\InventorySchema;

final class InventoryController extends BaseController
{
    use BranchScope;

    protected const MODEL_CLASS = Inventory::class;
    protected const SCHEMA = InventorySchema::class;

    private const BRANCH_ROLES = ['MANAGER', 'INVENTORY', 'SALES'];

    public function getAll(?int $page = null, ?int $size = null): array
    {
        $branchId = $this->branchFilter(self::BRANCH_ROLES);

        return $branchId === null
            ? parent::getAll($page, $size)
            : $this->model->getByBranch($branchId);
    }

    public function getByBranch(int $branchId): array
    {
        $this->requireBranch($branchId, self::BRANCH_ROLES);

        return $this->model->getByBranch($branchId);
    }

    public function getByBranchAndId(int $branchId, int $inventoryId): ?array
    {
        $this->requireBranch($branchId, self::BRANCH_ROLES);

        return $this->model->getByBranchAndId($branchId, $inventoryId);
    }
}

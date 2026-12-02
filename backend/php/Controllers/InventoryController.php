<?php
declare(strict_types=1);

namespace Apicore\Controllers;

use Apicore\Models\Inventory;
use Apicore\Schemas\InventorySchema;

/**
 * Stock per branch (read only; stock changes through /inventory-movements,
 * sales and imports).
 *
 * ADMIN sees every branch. MANAGER, INVENTORY and SALES see only the branch
 * assigned to their user. Customers get 403.
 */
final class InventoryController extends BaseController
{
    use BranchScope;

    protected const MODEL_CLASS = Inventory::class;
    protected const SCHEMA = InventorySchema::class;

    private const BRANCH_ROLES = ['MANAGER', 'INVENTORY', 'SALES'];

    /** GET /inventory: everything for ADMIN, the own branch for the rest. */
    public function getAll(?int $page = null, ?int $size = null): array
    {
        $branchId = $this->branchFilter(self::BRANCH_ROLES);

        return $branchId === null
            ? parent::getAll($page, $size)
            : $this->model->getByBranch($branchId);
    }

    /** GET /inventory/branch/{id} */
    public function getByBranch(int $branchId): array
    {
        $this->requireBranch($branchId, self::BRANCH_ROLES);

        return $this->model->getByBranch($branchId);
    }

    /** GET /inventory/branch/{branchId}/item/{inventoryId} */
    public function getByBranchAndId(int $branchId, int $inventoryId): ?array
    {
        $this->requireBranch($branchId, self::BRANCH_ROLES);

        return $this->model->getByBranchAndId($branchId, $inventoryId);
    }
}

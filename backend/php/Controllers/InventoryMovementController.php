<?php
declare(strict_types=1);

namespace Apicore\Controllers;

use Apicore\Core\ForbiddenError;
use Apicore\Core\ServiceUnavailableError;
use PDOException;
use Apicore\Models\InventoryMovement;
use Apicore\Schemas\InventoryMovementSchema;

/**
 * Inventory movements (entries, exits and adjustments).
 *
 * - Read: ADMIN every branch; MANAGER and INVENTORY only their own branch.
 * - Register: ADMIN any branch; INVENTORY only its own branch. MANAGER only
 *   watches, and SALES moves stock through sales, not here.
 */
final class InventoryMovementController extends BaseController
{
    use BranchScope;

    protected const MODEL_CLASS = InventoryMovement::class;
    protected const SCHEMA = InventoryMovementSchema::class;

    private const READ_ROLES = ['MANAGER', 'INVENTORY'];
    private const WRITE_ROLES = ['INVENTORY'];

    public function getAll(?int $page = null, ?int $size = null): array
    {
        $branchId = $this->branchFilter(self::READ_ROLES);

        return $this->model->listMovements($branchId, $page, $size);
    }

    /** Another branch's movement answers 404, so it is not revealed. */
    public function getById(int|string $recordId): ?array
    {
        $branchId = $this->branchFilter(self::READ_ROLES);
        $movement = parent::getById($recordId);

        if ($movement !== null && $branchId !== null && (int) $movement['branch_id'] !== $branchId) {
            return null;
        }

        return $movement;
    }

    public function registerMovement(array $data): int
    {
        if (!in_array($this->currentRole(), ['ADMIN', ...self::WRITE_ROLES], true)) {
            throw new ForbiddenError('Only ADMIN and INVENTORY can register inventory movements');
        }

        $this->validate($data);
        $this->requireBranch((int) $data['branch_id'], self::WRITE_ROLES);

        try {
            return $this->model->register($data);
        } catch (PDOException $error) {
            // 1290: the Spider node of this branch (nodo_sur / nodo_norte) is
            // read-only. The transaction was rolled back: nothing changed.
            if (($error->errorInfo[1] ?? null) === 1290) {
                throw new ServiceUnavailableError('The inventory server of this branch is read-only');
            }
            throw $error;
        }
    }
}

<?php
declare(strict_types=1);

namespace Apicore\Controllers;

use Apicore\Core\ForbiddenError;
use Apicore\Models\Shipment;
use ValueError;

/**
 * Shipments:
 * - GET: SALES sees the shipments of their branch; ADMIN sees all of them.
 * - PATCH: only {"status": "CANCELLED"}, for a shipment still PENDING or
 *   PREPARING. Same visibility: a seller cannot cancel another branch's.
 */
final class ShipmentController extends BaseController
{
    protected const MODEL_CLASS = Shipment::class;

    private function role(): ?string
    {
        return $this->authUser['role'] ?? null;
    }

    /**
     * Branch to filter by, or null for ADMIN (all shipments).
     *
     * The role is checked before touching the database.
     */
    private function branchScope(): ?int
    {
        return match ($this->role()) {
            'ADMIN' => null,
            'SALES' => $this->model->sellerBranch((int) ($this->authUser['sub'] ?? 0))
                ?? throw new ValueError('Seller has no branch assigned'),
            default => throw new ForbiddenError('Only SALES and ADMIN users can view shipments'),
        };
    }

    /** @return list<array<string, mixed>> */
    public function getAll(?int $page = null, ?int $size = null): array
    {
        $branchId = $this->branchScope();

        return $this->model->listShipments($branchId, $page, $size);
    }

    /** @return array<string, mixed>|null */
    public function getById(int|string $recordId): ?array
    {
        $branchId = $this->branchScope();
        $shipment = $this->model->findShipment((int) $recordId);

        // Another branch's shipment answers 404, so its existence is not revealed
        if ($shipment !== null && $branchId !== null && (int) $shipment['branch_id'] !== $branchId) {
            return null;
        }

        return $shipment;
    }

    /**
     * PATCH body: exactly {"status": "CANCELLED"}.
     *
     * @param array<string, mixed> $data
     */
    public function patch(int|string $recordId, array $data): string
    {
        // Role first: a CUSTOMER gets 403 before anything else is checked
        $branchId = $this->branchScope();

        $unknown = array_diff(array_keys($data), ['status']);
        if ($unknown !== []) {
            throw new ValueError('Unknown field(s): ' . implode(', ', $unknown));
        }
        if (($data['status'] ?? null) !== 'CANCELLED') {
            throw new ValueError('status must be "CANCELLED"');
        }

        return $this->model->cancel((int) $recordId, $branchId);
    }
}

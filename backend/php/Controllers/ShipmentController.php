<?php
declare(strict_types=1);

namespace Apicore\Controllers;

use Apicore\Core\ForbiddenError;
use Apicore\Models\Shipment;
use ValueError;

final class ShipmentController extends BaseController
{
    protected const MODEL_CLASS = Shipment::class;

    private function role(): ?string
    {
        return $this->authUser['role'] ?? null;
    }

    private function branchScope(bool $write = false): ?int
    {
        if ($write && $this->role() === 'MANAGER') {
            throw new ForbiddenError('MANAGER can only view shipments');
        }

        return match ($this->role()) {
            'ADMIN' => null,
            'SALES' => $this->model->sellerBranch((int) ($this->authUser['sub'] ?? 0))
                ?? throw new ValueError('Seller has no branch assigned'),
            'MANAGER' => $this->model->staffBranch((int) ($this->authUser['sub'] ?? 0), 'MANAGER')
                ?? throw new ForbiddenError('Your account has no branch assigned'),
            default => throw new ForbiddenError('Only SALES, MANAGER and ADMIN users can view shipments'),
        };
    }

    public function getAll(?int $page = null, ?int $size = null): array
    {
        $branchId = $this->branchScope();

        return $this->model->listShipments($branchId, $page, $size);
    }

    public function getById(int|string $recordId): ?array
    {
        $branchId = $this->branchScope();
        $shipment = $this->model->findShipment((int) $recordId);

        if ($shipment !== null && $branchId !== null && (int) $shipment['branch_id'] !== $branchId) {
            return null;
        }

        return $shipment;
    }

    public function patch(int|string $recordId, array $data): string
    {
        $branchId = $this->branchScope(write: true);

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

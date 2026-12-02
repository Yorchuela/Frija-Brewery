<?php
declare(strict_types=1);

namespace Apicore\Controllers;

use Apicore\Core\ForbiddenError;
use Apicore\Models\Sale;
use Apicore\Schemas\SaleSchema;
use ValueError;

final class SaleController extends BaseController
{
    use BranchScope;

    protected const MODEL_CLASS = Sale::class;

    private function role(): ?string
    {
        return $this->authUser['role'] ?? null;
    }

    private function userId(): int
    {
        return (int) ($this->authUser['sub'] ?? 0);
    }

    public function create(array $data): int
    {
        if ($this->role() !== 'SALES') {
            throw new ForbiddenError('Only SALES users can register sales');
        }

        $sale = SaleSchema::normalize($data);

        return $this->model->register(
            $this->userId(),
            $sale['customer_id'],
            $sale['items'],
            $sale['payments'],
        );
    }

    public const REASON_MIN_LENGTH = 5;
    public const REASON_MAX_LENGTH = 255;

    public function cancel(int $saleId, array $data): string
    {
        if ($this->role() !== 'ADMIN') {
            throw new ForbiddenError('Only ADMIN can cancel sales');
        }

        $unknown = array_diff(array_keys($data), ['reason']);
        if ($unknown !== []) {
            throw new ValueError('Unknown field(s): ' . implode(', ', $unknown));
        }

        $reason = $data['reason'] ?? null;
        if (!is_string($reason) || mb_strlen(trim($reason)) < self::REASON_MIN_LENGTH) {
            throw new ValueError('reason is required (' . self::REASON_MIN_LENGTH . ' chars min)');
        }
        $reason = trim($reason);
        if (mb_strlen($reason) > self::REASON_MAX_LENGTH) {
            throw new ValueError('reason must be ' . self::REASON_MAX_LENGTH . ' chars max');
        }

        return $this->model->cancel($saleId, $this->userId(), $reason);
    }

    public function getAll(?int $page = null, ?int $size = null): array
    {
        [$sellerId, $branchId] = $this->salesFilter();

        return $this->model->listSales($sellerId, $page, $size, $branchId);
    }

    public function getById(int|string $recordId): ?array
    {
        [$sellerId, $branchId] = $this->salesFilter();
        $sale = $this->model->findSale((int) $recordId);

        if ($sale !== null && $sellerId !== null && $sale['salesperson_id'] !== $sellerId) {
            return null;
        }
        if ($sale !== null && $branchId !== null && (int) $sale['branch_id'] !== $branchId) {
            return null;
        }

        return $sale;
    }

    private function salesFilter(): array
    {
        return match ($this->role()) {
            'ADMIN' => [null, null],
            'SALES' => [$this->userId(), null],
            'MANAGER' => [null, $this->ownBranch()],
            default => throw new ForbiddenError('Only SALES, MANAGER and ADMIN users can view sales'),
        };
    }
}

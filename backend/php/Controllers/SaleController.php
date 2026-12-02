<?php
declare(strict_types=1);

namespace Apicore\Controllers;

use Apicore\Core\ForbiddenError;
use Apicore\Models\Sale;
use Apicore\Schemas\SaleSchema;
use ValueError;

/**
 * Sales:
 * - POST: only SALES. Seller and branch come from the token, never from the body.
 * - POST /sales/{id}/cancel: only ADMIN, with a reason; stock goes back.
 * - GET:  SALES sees only their own sales; MANAGER only their branch's sales
 *         (read only); ADMIN sees all of them.
 * - Sales are never edited or deleted (no PUT, PATCH or DELETE routes).
 */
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

    /** @param array<string, mixed> $data */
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

    /** Shortest and longest cancellation reason (sales.cancellation_reason is VARCHAR(255)). */
    public const REASON_MIN_LENGTH = 5;
    public const REASON_MAX_LENGTH = 255;

    /**
     * POST /sales/{id}/cancel with {"reason": "..."}: ADMIN only.
     *
     * The stock returns to the branch and the payments are cancelled
     * (see Sale::cancel). Returns NOT_FOUND or UPDATED.
     *
     * @param array<string, mixed> $data
     */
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

    /** @return list<array<string, mixed>> */
    public function getAll(?int $page = null, ?int $size = null): array
    {
        // Check the role before touching the database
        [$sellerId, $branchId] = $this->salesFilter();

        return $this->model->listSales($sellerId, $page, $size, $branchId);
    }

    /** @return array<string, mixed>|null */
    public function getById(int|string $recordId): ?array
    {
        // Check the role before touching the database
        [$sellerId, $branchId] = $this->salesFilter();
        $sale = $this->model->findSale((int) $recordId);

        // Another seller's or another branch's sale answers 404, so its
        // existence is not revealed
        if ($sale !== null && $sellerId !== null && $sale['salesperson_id'] !== $sellerId) {
            return null;
        }
        if ($sale !== null && $branchId !== null && (int) $sale['branch_id'] !== $branchId) {
            return null;
        }

        return $sale;
    }

    /**
     * [seller id, branch id] to filter by: ADMIN none (all sales), SALES
     * their own sales, MANAGER the sales of their branch.
     *
     * @return array{0: int|null, 1: int|null}
     */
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

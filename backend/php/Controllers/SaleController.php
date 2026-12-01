<?php
declare(strict_types=1);

namespace Apicore\Controllers;

use Apicore\Core\ForbiddenError;
use Apicore\Models\Sale;
use Apicore\Schemas\SaleSchema;

/**
 * Sales:
 * - POST: only SALES. Seller and branch come from the token, never from the body.
 * - GET:  SALES sees only their own sales; ADMIN sees all of them.
 * - Sales are never edited or deleted (no PUT, PATCH or DELETE routes).
 */
final class SaleController extends BaseController
{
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

    /** @return list<array<string, mixed>> */
    public function getAll(?int $page = null, ?int $size = null): array
    {
        // Check the role before touching the database
        $sellerId = $this->ownSalesFilter();

        return $this->model->listSales($sellerId, $page, $size);
    }

    /** @return array<string, mixed>|null */
    public function getById(int|string $recordId): ?array
    {
        // Check the role before touching the database
        $own = $this->ownSalesFilter();
        $sale = $this->model->findSale((int) $recordId);

        // Another seller's sale answers 404, so its existence is not revealed
        if ($sale !== null && $own !== null && $sale['salesperson_id'] !== $own) {
            return null;
        }

        return $sale;
    }

    /**
     * Seller id to filter by, or null for ADMIN (all sales).
     */
    private function ownSalesFilter(): ?int
    {
        return match ($this->role()) {
            'ADMIN' => null,
            'SALES' => $this->userId(),
            default => throw new ForbiddenError('Only SALES and ADMIN users can view sales'),
        };
    }
}

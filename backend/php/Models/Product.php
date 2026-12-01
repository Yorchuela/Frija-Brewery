<?php
declare(strict_types=1);

namespace Apicore\Models;

final class Product extends BaseModel
{
    protected const TABLE_NAME = 'products';
    protected const ID_COLUMN = 'product_id';

    protected const COLUMNS = [
        'name',
        'brand_id',
        'category_id',
        'presentation',
        'content_ml',
        'alcohol_content',
        'sale_price',
        'image_url', // URL externa de la imagen, o NULL
        'status',
    ];

    private const DECIMAL_COLUMNS = [
        'alcohol_content',
        'sale_price',
    ];

    /**
     * Preserve decimal precision when returning product records.
     *
     * @param array<string, mixed>|null $row
     * @return array<string, mixed>|null
     */
    protected function publicRow(?array $row): ?array
    {
        $row = parent::publicRow($row);

        if ($row === null) {
            return null;
        }

        foreach (self::DECIMAL_COLUMNS as $column) {
            if (isset($row[$column])) {
                $row[$column] = (string) $row[$column];
            }
        }

        return $row;
    }

    // Foreign keys of products: column => [table, id column]
    private const REFERENCES = [
        'brand_id' => ['brands', 'brand_id'],
        'category_id' => ['categories', 'category_id'],
    ];

    /**
     * Whether the brand or category a product points to exists.
     *
     * $column is 'brand_id' or 'category_id'; table names come from the
     * fixed REFERENCES list, never from the request.
     */
    public function referenceExists(string $column, int $id): bool
    {
        [$table, $idColumn] = self::REFERENCES[$column];

        $statement = $this->pdo->prepare(
            "SELECT 1 FROM $table WHERE $idColumn = ?"
        );
        $statement->execute([$id]);

        return $statement->fetchColumn() !== false;
    }

    /**
     * Perform a logical deletion instead of physically deleting the product.
     */
    public function delete(int|string $recordId): bool
    {
        return $this->update($recordId, [
            'status' => 'INACTIVE',
        ]) !== self::NOT_FOUND;
    }
}

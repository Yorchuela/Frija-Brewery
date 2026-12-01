<?php
declare(strict_types=1);

namespace Apicore\Controllers;

use Apicore\Models\Product;
use Apicore\Schemas\ProductSchema;
use ValueError;

/**
 * Products: any authenticated user can read them, only ADMIN can write.
 *
 * DELETE does not remove the row (sales and inventory reference it):
 * Product::delete() marks it INACTIVE.
 */
final class ProductController extends BaseController
{
    use AdminWritesOnly;

    protected const MODEL_CLASS = Product::class;
    protected const SCHEMA = ProductSchema::class;
    protected const WRITE_FORBIDDEN_MESSAGE = 'Only ADMIN can modify products';

    /**
     * Reject a brand or category that does not exist before writing, so the
     * client gets a clear 400 instead of a foreign key error.
     */
    public function prepare(
        array $data,
        int|string|null $recordId = null,
        bool $partial = false
    ): array {
        foreach (['brand_id' => 'Brand', 'category_id' => 'Category'] as $column => $label) {
            if (
                isset($data[$column])
                && !$this->model->referenceExists($column, $data[$column])
            ) {
                throw new ValueError($label . ' does not exist');
            }
        }

        // Sin imagen se guarda NULL; con imagen, sin espacios alrededor
        if (array_key_exists('image_url', $data)) {
            $url = trim((string) ($data['image_url'] ?? ''));
            $data['image_url'] = $url === '' ? null : $url;
        }

        return $data;
    }
}

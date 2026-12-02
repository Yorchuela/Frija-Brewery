<?php
declare(strict_types=1);

namespace Apicore\Controllers;

use Apicore\Models\Product;
use Apicore\Schemas\ProductSchema;
use ValueError;

final class ProductController extends BaseController
{
    use AdminWritesOnly;

    protected const MODEL_CLASS = Product::class;
    protected const SCHEMA = ProductSchema::class;
    protected const WRITE_FORBIDDEN_MESSAGE = 'Only ADMIN can modify products';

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

        if (array_key_exists('image_url', $data)) {
            $url = trim((string) ($data['image_url'] ?? ''));
            $data['image_url'] = $url === '' ? null : $url;
        }

        return $data;
    }
}

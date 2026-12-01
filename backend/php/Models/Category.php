<?php
declare(strict_types=1);

namespace Apicore\Models;

final class Category extends BaseModel
{
    protected const TABLE_NAME = 'categories';
    protected const ID_COLUMN = 'category_id';

    protected const COLUMNS = [
        'name',
        'description',
        'status',
    ];

    /**
     * Products reference categories, so a category is never removed:
     * DELETE marks it INACTIVE.
     */
    public function delete(int|string $recordId): bool
    {
        return $this->update($recordId, [
            'status' => 'INACTIVE',
        ]) !== self::NOT_FOUND;
    }
}

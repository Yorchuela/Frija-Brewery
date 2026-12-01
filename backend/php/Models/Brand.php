<?php
declare(strict_types=1);

namespace Apicore\Models;

final class Brand extends BaseModel
{
    protected const TABLE_NAME = 'brands';
    protected const ID_COLUMN = 'brand_id';

    protected const COLUMNS = [
        'name',
        'country_of_origin',
        'status',
    ];

    /**
     * Products reference brands, so a brand is never removed:
     * DELETE marks it INACTIVE.
     */
    public function delete(int|string $recordId): bool
    {
        return $this->update($recordId, [
            'status' => 'INACTIVE',
        ]) !== self::NOT_FOUND;
    }
}

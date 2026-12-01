<?php
declare(strict_types=1);

namespace Apicore\Models;

final class Branch extends BaseModel
{
    protected const TABLE_NAME = 'branches';
    protected const ID_COLUMN = 'branch_id';

    protected const COLUMNS = [
        'name',
        'city',
        'address',
        'phone',
        'status',
    ];

    /**
     * Users, inventory, sales and shipments reference branches, so a branch
     * is never removed: DELETE marks it INACTIVE.
     */
    public function delete(int|string $recordId): bool
    {
        return $this->update($recordId, [
            'status' => 'INACTIVE',
        ]) !== self::NOT_FOUND;
    }
}

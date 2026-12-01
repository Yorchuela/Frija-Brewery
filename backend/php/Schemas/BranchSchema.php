<?php
declare(strict_types=1);

namespace Apicore\Schemas;

final class BranchSchema
{
    public const STATUSES = [
        'ACTIVE',
        'INACTIVE',
        'CLOSED',
    ];

    public static function validate(array $data, bool $partial = false): void
    {
        BaseSchema::validateString(
            $data,
            'name',
            50,
            required: true,
            partial: $partial,
        );

        BaseSchema::validateString(
            $data,
            'city',
            50,
            required: true,
            partial: $partial,
        );

        BaseSchema::validateString(
            $data,
            'address',
            150,
            required: true,
            partial: $partial,
        );

        BaseSchema::validateString(
            $data,
            'phone',
            15,
            partial: $partial,
        );

        if (array_key_exists('status', $data)) {
            BaseSchema::validateEnum(
                $data,
                'status',
                self::STATUSES,
                $partial,
            );
        }
    }
}

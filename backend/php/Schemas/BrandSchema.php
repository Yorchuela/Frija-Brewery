<?php
declare(strict_types=1);

namespace Apicore\Schemas;

final class BrandSchema
{
    public const STATUSES = [
        'ACTIVE',
        'INACTIVE',
    ];

    public static function validate(array $data, bool $partial = false): void
    {
        // required: true rejects an empty value; partial skips absent fields
        BaseSchema::validateString(
            $data,
            'name',
            60,
            required: true,
            partial: $partial,
        );

        BaseSchema::validateString(
            $data,
            'country_of_origin',
            50,
            required: true,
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

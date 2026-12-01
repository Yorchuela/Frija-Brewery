<?php
declare(strict_types=1);

namespace Apicore\Schemas;

use ValueError;

final class SupplierSchema
{
    public const STATUSES = [
        'ACTIVE',
        'INACTIVE',
        'SUSPENDED',
    ];

    public static function validate(array $data, bool $partial = false): void
    {
        BaseSchema::validateString(
            $data,
            'company_name',
            100,
            required: true,
            partial: $partial,
        );

        BaseSchema::validateString(
            $data,
            'contact',
            100,
            partial: $partial,
        );

        BaseSchema::validateString(
            $data,
            'phone',
            15,
            partial: $partial,
        );

        BaseSchema::validateString(
            $data,
            'email',
            100,
            partial: $partial,
        );

        if (
            isset($data['email'])
            && $data['email'] !== ''
            && !filter_var($data['email'], FILTER_VALIDATE_EMAIL)
        ) {
            throw new ValueError('email must be a valid email address');
        }

        BaseSchema::validateString(
            $data,
            'country',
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

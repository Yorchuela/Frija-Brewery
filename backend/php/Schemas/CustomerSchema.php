<?php
declare(strict_types=1);

namespace Apicore\Schemas;

use ValueError;

final class CustomerSchema
{
    public const FIELDS = [
        'first_name',
        'paternal_last_name',
        'maternal_last_name',
        'email',
        'phone',
        'status',
        'password',
    ];

    private const MIN_PASSWORD = 8;

    public const STATUSES = ['ACTIVE', 'SUSPENDED', 'BLOCKED'];

    public static function validate(array $data, bool $partial = false): void
    {
        $unknown = array_diff(array_keys($data), self::FIELDS);
        if ($unknown !== []) {
            throw new ValueError('Unknown field(s): ' . implode(', ', $unknown));
        }

        if ($partial && $data === []) {
            throw new ValueError('Nothing to update');
        }

        BaseSchema::validateString($data, 'first_name', 50, required: true, partial: $partial);
        BaseSchema::validateString($data, 'paternal_last_name', 50, required: true, partial: $partial);
        BaseSchema::validateString($data, 'maternal_last_name', 50, partial: $partial);
        BaseSchema::validateString($data, 'email', 100, required: true, partial: $partial);
        BaseSchema::validateString($data, 'phone', 15, partial: $partial);

        BaseSchema::validateEnum($data, 'status', self::STATUSES, partial: true);

        BaseSchema::validateString($data, 'password', 255, partial: true);
        if (
            isset($data['password'])
            && $data['password'] !== ''
            && strlen($data['password']) < self::MIN_PASSWORD
        ) {
            throw new ValueError('password must be at least ' . self::MIN_PASSWORD . ' characters');
        }

        if (isset($data['email']) && !filter_var($data['email'], FILTER_VALIDATE_EMAIL)) {
            throw new ValueError('email must be a valid email address');
        }
    }
}

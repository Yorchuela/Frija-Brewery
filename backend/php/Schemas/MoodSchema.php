<?php
declare(strict_types=1);

namespace Apicore\Schemas;

final class MoodSchema
{
    public const STATUSES = ['Active', 'Inactive'];

    public static function validate(array $data, bool $partial = false): void
    {
        BaseSchema::validateString($data, 'MoodName', 16, required: true, partial: $partial);
        BaseSchema::validateEnum($data, 'MoodStatus', self::STATUSES, $partial);
    }
}

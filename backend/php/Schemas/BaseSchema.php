<?php
declare(strict_types=1);

namespace Apicore\Schemas;

use DateTimeImmutable;
use ValueError;

final class BaseSchema
{
    public static function validateEnum(array $data, string $field, array $options, bool $partial = false): void
    {
        if ($partial && !array_key_exists($field, $data)) {
            return;
        }
        if (!in_array($data[$field] ?? null, $options, true)) {
            $quoted = array_map(static fn (string $option): string => '"' . $option . '"', $options);
            throw new ValueError($field . ' must be ' . implode(' or ', $quoted));
        }
    }

    public static function validateString(
        array $data,
        string $field,
        ?int $maxLength = null,
        bool $required = false,
        bool $partial = false,
    ): void {
        if ($partial && !array_key_exists($field, $data)) {
            return;
        }
        $value = $data[$field] ?? null;
        if ($value !== null && !is_string($value)) {
            throw new ValueError($field . ' must be a string');
        }
        if ($required && ($value === null || $value === '')) {
            throw new ValueError($field . ' is required');
        }
        if ($value !== null && $value !== '' && $maxLength !== null && mb_strlen($value) > $maxLength) {
            throw new ValueError($field . ' must be ' . $maxLength . ' chars max');
        }
    }

    public static function validatePhone(array $data, string $field = 'phone', bool $partial = false): void
    {
        self::validateString($data, $field, partial: $partial);
        $value = $data[$field] ?? null;
        if ($value !== null && $value !== '' && !preg_match('/^\d{10}$/', $value)) {
            throw new ValueError($field . ' must be exactly 10 digits');
        }
    }

    public static function validateText(
        array $data,
        string $field,
        bool $required = false,
        bool $partial = false,
    ): void {
        if ($partial && !array_key_exists($field, $data)) {
            return;
        }
        $value = $data[$field] ?? null;
        if ($value !== null && !is_string($value)) {
            throw new ValueError($field . ' must be a string');
        }
        if ($required && ($value === null || $value === '')) {
            throw new ValueError($field . ' is required');
        }
    }

    public static function validateInteger(
        array $data,
        string $field,
        ?int $minimum = null,
        ?int $maximum = null,
        bool $required = false,
        bool $partial = false,
    ): void {
        if ($partial && !array_key_exists($field, $data)) {
            return;
        }
        $value = $data[$field] ?? null;
        if ($value === null) {
            if ($required) {
                throw new ValueError($field . ' is required');
            }
            return;
        }
        if (is_bool($value) || !is_int($value)) {
            throw new ValueError($field . ' must be an integer');
        }
        if ($minimum !== null && $value < $minimum) {
            throw new ValueError($field . ' must be ' . $minimum . ' or more');
        }
        if ($maximum !== null && $value > $maximum) {
            throw new ValueError($field . ' must be ' . $maximum . ' or less');
        }
    }

    public static function validateNumber(
        array $data,
        string $field,
        int|float|null $minimum = null,
        int|float|null $maximum = null,
        bool $required = false,
        bool $partial = false,
    ): void {
        if ($partial && !array_key_exists($field, $data)) {
            return;
        }
        $value = $data[$field] ?? null;
        if ($value === null) {
            if ($required) {
                throw new ValueError($field . ' is required');
            }
            return;
        }
        if (is_bool($value) || (!is_int($value) && !is_float($value))) {
            throw new ValueError($field . ' must be a number');
        }
        if ($minimum !== null && $value < $minimum) {
            throw new ValueError($field . ' must be ' . $minimum . ' or more');
        }
        if ($maximum !== null && $value > $maximum) {
            throw new ValueError($field . ' must be ' . $maximum . ' or less');
        }
    }

    public static function validateBoolean(
        array $data,
        string $field,
        bool $required = false,
        bool $partial = false,
    ): void {
        if ($partial && !array_key_exists($field, $data)) {
            return;
        }
        $value = $data[$field] ?? null;
        if ($value === null) {
            if ($required) {
                throw new ValueError($field . ' is required');
            }
            return;
        }
        if (!is_bool($value)) {
            throw new ValueError($field . ' must be true or false');
        }
    }

    private static function validateIso(
        array $data,
        string $field,
        string $format,
        string $label,
        string $example,
        bool $required,
        bool $partial,
    ): void {
        if ($partial && !array_key_exists($field, $data)) {
            return;
        }
        $value = $data[$field] ?? null;
        if ($value === null) {
            if ($required) {
                throw new ValueError($field . ' is required');
            }
            return;
        }
        if (!is_string($value)) {
            throw new ValueError($field . ' must be a string');
        }
        $parsed = DateTimeImmutable::createFromFormat('!' . $format, $value);
        $errors = DateTimeImmutable::getLastErrors();
        $valid = $parsed !== false
            && ($errors === false || ($errors['warning_count'] === 0 && $errors['error_count'] === 0))
            && $parsed->format($format) === $value;
        if (!$valid) {
            throw new ValueError($field . ' must be a ' . $label . ' like ' . $example);
        }
    }

    public static function validateDate(
        array $data,
        string $field,
        bool $required = false,
        bool $partial = false,
    ): void {
        self::validateIso($data, $field, 'Y-m-d', 'date', '2026-01-31', $required, $partial);
    }

    public static function validateDatetime(
        array $data,
        string $field,
        bool $required = false,
        bool $partial = false,
    ): void {
        self::validateIso(
            $data,
            $field,
            'Y-m-d H:i:s',
            'datetime',
            '2026-01-31 08:30:00',
            $required,
            $partial,
        );
    }

    public static function validateTime(
        array $data,
        string $field,
        bool $required = false,
        bool $partial = false,
    ): void {
        self::validateIso($data, $field, 'H:i:s', 'time', '08:30:00', $required, $partial);
    }

    public static function validateYear(
        array $data,
        string $field,
        int $minimum = 1901,
        int $maximum = 2155,
        bool $required = false,
        bool $partial = false,
    ): void {
        if ($partial && !array_key_exists($field, $data)) {
            return;
        }
        $value = $data[$field] ?? null;
        if ($value === null) {
            if ($required) {
                throw new ValueError($field . ' is required');
            }
            return;
        }
        if (is_bool($value) || !is_int($value)) {
            throw new ValueError($field . ' must be an integer');
        }
        if ($value < $minimum || $value > $maximum) {
            throw new ValueError(
                $field . ' must be a four-digit year between ' . $minimum . ' and ' . $maximum
            );
        }
    }

    public static function validateJson(
        array $data,
        string $field,
        bool $required = false,
        bool $partial = false,
    ): void {
        if ($partial && !array_key_exists($field, $data)) {
            return;
        }
        $value = $data[$field] ?? null;
        if ($value === null) {
            if ($required) {
                throw new ValueError($field . ' is required');
            }
            return;
        }
        if (!is_array($value)) {
            throw new ValueError($field . ' must be a JSON object or array');
        }
    }

    public static function dateRange(array $query): array
    {
        $range = [];
        foreach (['from', 'to'] as $name) {
            $value = $query[$name] ?? null;
            if (is_array($value)) {
                throw new ValueError($name . ' must be a date like 2026-01-31');
            }
            $range[$name] = $value === null || $value === '' ? null : (string) $value;
        }

        self::validateDate($range, 'from');
        self::validateDate($range, 'to');

        if ($range['from'] !== null && $range['to'] !== null && $range['from'] > $range['to']) {
            throw new ValueError('from must be on or before to');
        }

        return $range;
    }
}

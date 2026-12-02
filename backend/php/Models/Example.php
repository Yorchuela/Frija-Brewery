<?php
declare(strict_types=1);

namespace Apicore\Models;

use ValueError;

final class Example extends BaseModel
{
    protected const TABLE_NAME = 'example';
    protected const ID_COLUMN = 'ExampleId';
    protected const COLUMNS = [
        'ExampleName', 'ExampleCode', 'ExampleDescription', 'ExamplePrice',
        'ExampleQuantity', 'ExampleBigNumber', 'ExampleRatio', 'ExampleActive',
        'ExampleStatus', 'ExampleBirthDate', 'ExampleCreatedAt', 'ExampleStartTime',
        'ExampleYear', 'ExampleMetadata', 'ExamplePicture',
    ];

    private const JSON_COLUMNS = ['ExampleMetadata'];
    private const BINARY_COLUMNS = ['ExamplePicture'];
    private const DECIMAL_COLUMNS = ['ExamplePrice'];
    private const BOOLEAN_COLUMNS = ['ExampleActive'];
    private const DATE_COLUMNS = ['ExampleBirthDate'];
    private const DATETIME_COLUMNS = ['ExampleCreatedAt'];
    private const TIME_COLUMNS = ['ExampleStartTime'];
    private const INTEGER_COLUMNS = ['ExampleYear'];

    protected function filter(array $data): array
    {
        foreach (self::JSON_COLUMNS as $column) {
            if (array_key_exists($column, $data) && $data[$column] !== null) {
                $data[$column] = json_encode(
                    $data[$column],
                    JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES,
                );
            }
        }
        foreach (self::BINARY_COLUMNS as $column) {
            if (array_key_exists($column, $data) && $data[$column] !== null) {
                $decoded = base64_decode((string) $data[$column], true);
                if ($decoded === false) {
                    throw new ValueError($column . ' must be a base64 string');
                }
                $data[$column] = $decoded;
            }
        }
        return parent::filter($data);
    }

    protected function publicRow(?array $row): ?array
    {
        $row = parent::publicRow($row);
        if ($row === null) {
            return null;
        }
        foreach (self::JSON_COLUMNS as $column) {
            if (isset($row[$column]) && is_string($row[$column])) {
                $row[$column] = json_decode($row[$column], true);
            }
        }
        foreach (self::BINARY_COLUMNS as $column) {
            if (isset($row[$column]) && is_resource($row[$column])) {
                $row[$column] = (string) stream_get_contents($row[$column]);
            }
            if (isset($row[$column]) && is_string($row[$column])) {
                $row[$column] = base64_encode($row[$column]);
            }
        }
        foreach (self::DECIMAL_COLUMNS as $column) {
            if (isset($row[$column])) {
                $row[$column] = (string) $row[$column];
            }
        }
        foreach (self::BOOLEAN_COLUMNS as $column) {
            if (isset($row[$column])) {
                $row[$column] = (bool) (int) $row[$column];
            }
        }
        foreach (self::DATE_COLUMNS as $column) {
            if (isset($row[$column])) {
                $row[$column] = (string) $row[$column];
            }
        }
        foreach (self::DATETIME_COLUMNS as $column) {
            if (isset($row[$column])) {
                $row[$column] = (string) $row[$column];
            }
        }
        foreach (self::TIME_COLUMNS as $column) {
            if (isset($row[$column])) {
                $row[$column] = (string) $row[$column];
            }
        }
        foreach (self::INTEGER_COLUMNS as $column) {
            if (isset($row[$column])) {
                $row[$column] = (int) $row[$column];
            }
        }
        return $row;
    }
}

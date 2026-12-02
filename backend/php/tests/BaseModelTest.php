<?php
declare(strict_types=1);

namespace Apicore\Tests;

use Apicore\Models\BaseModel;
use ValueError;

final class BaseModelTest extends TestCase
{
    public function testBindableCastsBooleansToInts(): void
    {
        $this->assertSame([1, 0, 'x', 5, null], BaseModelDouble::exposeBindable([true, false, 'x', 5, null]));
    }

    public function testFilterKeepsWritableColumns(): void
    {
        $this->assertSame(
            ['Name' => 'a', 'Status' => 'Active'],
            BaseModelDouble::exposeFilter(['Name' => 'a', 'Status' => 'Active']),
        );
    }

    public function testFilterDropsPrimaryKey(): void
    {
        $this->assertSame(['Name' => 'a'], BaseModelDouble::exposeFilter(['Id' => 9, 'Name' => 'a']));
    }

    public function testFilterRejectsUnknownColumn(): void
    {
        $error = $this->assertThrows(
            ValueError::class,
            static fn () => BaseModelDouble::exposeFilter(['Name' => 'a', 'Evil' => 'x']),
        );
        $this->assertSame('Unknown field(s): Evil', $error->getMessage());
    }

    public function testFilterRejectsEmptyPayload(): void
    {
        $this->assertThrows(ValueError::class, static fn () => BaseModelDouble::exposeFilter([]));
    }
}

final class BaseModelDouble extends BaseModel
{
    protected const TABLE_NAME = 'double';
    protected const ID_COLUMN = 'Id';
    protected const COLUMNS = ['Name', 'Status'];

    public function __construct()
    {
    }

    public static function exposeBindable(array $values): array
    {
        return self::bindable($values);
    }

    public static function exposeFilter(array $data): array
    {
        return (new self())->filter($data);
    }
}

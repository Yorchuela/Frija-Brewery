<?php
declare(strict_types=1);

namespace Apicore\Controllers;

use Apicore\Models\Example;
use Apicore\Schemas\ExampleSchema;

final class ExampleController extends BaseController
{
    protected const MODEL_CLASS = Example::class;
    protected const SCHEMA = ExampleSchema::class;
}

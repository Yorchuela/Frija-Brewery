<?php
declare(strict_types=1);

namespace Apicore\Controllers;

use Apicore\Models\Mood;
use Apicore\Schemas\MoodSchema;

final class MoodController extends BaseController
{
    protected const MODEL_CLASS = Mood::class;
    protected const SCHEMA = MoodSchema::class;
}

<?php
declare(strict_types=1);

namespace Apicore\Models;

final class Mood extends BaseModel
{
    protected const TABLE_NAME = 'moods';
    protected const ID_COLUMN = 'MoodId';
    protected const COLUMNS = ['MoodName', 'MoodStatus'];
}

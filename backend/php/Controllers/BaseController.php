<?php
declare(strict_types=1);

namespace Apicore\Controllers;

use Apicore\Models\BaseModel;

abstract class BaseController
{
    protected const MODEL_CLASS = null;
    protected const SCHEMA = null;

    public const NOT_FOUND = BaseModel::NOT_FOUND;
    public const UNCHANGED = BaseModel::UNCHANGED;
    public const UPDATED = BaseModel::UPDATED;

    public ?string $authToken = null;
    public ?array $authUser = null;
    public ?array $query = null;

    protected ?BaseModel $model = null;

    public function __construct()
    {
        $this->model = static::MODEL_CLASS === null ? null : new (static::MODEL_CLASS)();
    }

    public function close(): void
    {
        $this->model?->close();
    }

    public function validate(array $data, bool $partial = false): void
    {
        if (static::SCHEMA !== null) {
            (static::SCHEMA)::validate($data, $partial);
        }
    }

    public function prepare(array $data, int|string|null $recordId = null, bool $partial = false): array
    {
        return $data;
    }

    public function authorize(int|string $recordId, string $action, ?array $data = null): void
    {
    }

    public function beforeDelete(int|string $recordId): void
    {
    }

    public function create(array $data): int
    {
        $this->validate($data);
        return $this->model->create($this->prepare($data));
    }

    public function getAll(?int $page = null, ?int $size = null): array
    {
        return $this->model->getAll($page, $size);
    }

    public function getById(int|string $recordId): ?array
    {
        return $this->model->getById($recordId);
    }

    public function update(int|string $recordId, array $data): string
    {
        return $this->write($recordId, $data, false);
    }

    public function patch(int|string $recordId, array $data): string
    {
        return $this->write($recordId, $data, true);
    }

    private function write(int|string $recordId, array $data, bool $partial): string
    {
        $this->authorize($recordId, 'update', $data);
        $this->validate($data, $partial);
        return $this->model->update($recordId, $this->prepare($data, $recordId, $partial));
    }

    public function delete(int|string $recordId): bool
    {
        $this->authorize($recordId, 'delete');
        $this->beforeDelete($recordId);
        return $this->model->delete($recordId);
    }
}

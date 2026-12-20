<?php

namespace App\Services\Catalog;

use App\Models\Product;
use App\Models\ProductImage;
use App\Repositories\Catalog\ProductImageRepository;
use App\Services\Seo\SitemapService;
use App\Utils\ImageManager;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Throwable;

class ProductImageService
{
    public const MAX_IMAGES = 8;

    public function __construct(private readonly ProductImageRepository $gallery, private readonly ImageManager $images) {}

    /**
     * @param  array<int, UploadedFile>  $files
     * @return Collection<int, ProductImage>
     *
     * @throws ValidationException
     */
    public function upload(int $productId, array $files): Collection
    {
        $uploaded = [];

        try {
            $created = DB::transaction(function () use ($productId, $files, &$uploaded): array {
                $product = $this->lockProduct($productId);

                if ($this->gallery->countFor($productId) + count($files) > self::MAX_IMAGES) {
                    throw ValidationException::withMessages(['images' => [__('catalog.gallery_limit')]]);
                }

                $order = $this->gallery->maxSortOrder($productId);
                $rows = [];

                foreach (array_values($files) as $file) {
                    $path = $this->images->upload(ProductService::IMAGE_DIRECTORY, $file);
                    $uploaded[] = $path;
                    $rows[] = $this->gallery->create($productId, $path, ++$order);
                }

                $product->recordAuditEvent('gallery_uploaded', ['paths' => $uploaded]);
                $product->touch();

                return $rows;
            });
        } catch (Throwable $e) {
            foreach ($uploaded as $path) {
                $this->images->delete($path);
            }

            throw $e;
        }

        SitemapService::clearCache();

        return new Collection($created);
    }

    public function delete(int $productId, int $imageId): void
    {
        $path = null;

        DB::transaction(function () use ($productId, $imageId, &$path): void {
            $product = $this->lockProduct($productId);
            $image = $this->gallery->findOfProduct($productId, $imageId) ?? throw new ModelNotFoundException;

            $path = $image->path;
            $image->delete();
            $product->recordAuditEvent('gallery_deleted', ['path' => $path]);
            $product->touch();
        });

        SitemapService::clearCache();

        // After the commit, so a rollback never leaves a row pointing at a deleted file.
        $this->images->delete($path);
    }

    /**
     * @param  list<int>  $ids
     * @return Collection<int, ProductImage>
     *
     * @throws ValidationException
     */
    public function reorder(int $productId, array $ids): Collection
    {
        $ids = array_map('intval', $ids);

        DB::transaction(function () use ($productId, $ids): void {
            $product = $this->lockProduct($productId);
            $existing = $this->gallery->idsFor($productId);

            $given = $ids;
            sort($given);
            sort($existing);

            if ($given !== $existing) {
                throw ValidationException::withMessages(['ids' => [__('catalog.gallery_reorder_invalid')]]);
            }

            $this->gallery->reorder($productId, $ids);
            $product->recordAuditEvent('gallery_reordered', ['ids' => $ids]);
            $product->touch();
        });

        SitemapService::clearCache();

        return $this->gallery->allFor($productId);
    }

    /** The product must exist and not be trashed; the row stays locked for the rest of the transaction. */
    private function lockProduct(int $productId): Product
    {
        return $this->gallery->lockActiveProduct($productId) ?? throw new ModelNotFoundException;
    }
}

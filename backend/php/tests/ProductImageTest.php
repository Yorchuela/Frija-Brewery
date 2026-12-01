<?php
declare(strict_types=1);

namespace Apicore\Tests;

use Apicore\Schemas\ProductSchema;
use ValueError;

/** products.image_url: optional external http(s) URL (no database). */
final class ProductImageTest extends TestCase
{
    public function testImageIsOptional(): void
    {
        ProductSchema::validate([], partial: true);
        ProductSchema::validate(['image_url' => null], partial: true);
        ProductSchema::validate(['image_url' => ''], partial: true);
        $this->assertTrue(true);
    }

    public function testHttpAndHttpsUrlsAreAccepted(): void
    {
        ProductSchema::validate(['image_url' => 'https://example.com/corona.png'], partial: true);
        ProductSchema::validate(['image_url' => 'http://cdn.example.com/a/b.jpg?v=2'], partial: true);
        $this->assertTrue(true);
    }

    public function testOtherValuesAreRejected(): void
    {
        foreach (['corona.png', 'ftp://example.com/a.png', 'javascript:alert(1)', 'data:image/png;base64,AAAA'] as $url) {
            $error = $this->assertThrows(
                ValueError::class,
                static fn () => ProductSchema::validate(['image_url' => $url], partial: true),
                $url,
            );
            $this->assertSame('image_url must be an http or https URL', $error->getMessage());
        }
    }

    public function testNonStringAndTooLongAreRejected(): void
    {
        $this->assertThrows(
            ValueError::class,
            static fn () => ProductSchema::validate(['image_url' => 123], partial: true),
        );
        $this->assertThrows(
            ValueError::class,
            static fn () => ProductSchema::validate(
                ['image_url' => 'https://example.com/' . str_repeat('a', 500)],
                partial: true,
            ),
        );
    }
}

<?php

namespace Database\Seeders;

use App\Models\Category;
use Illuminate\Database\Seeder;

/**
 * Storefront categories plus edge cases (one inactive, one trashed).
 * Idempotent by slug: re-seeding never overwrites admin edits.
 */
class CategorySeeder extends Seeder
{
    public function run(): void
    {
        foreach ($this->categories() as $index => $row) {
            $category = Category::withTrashed()->firstOrCreate(['slug' => $row['slug']], [
                'name' => $row['name'],
                'description' => $row['description'],
                'image' => $row['image'] ?? null,
                'sort_order' => $index + 1,
                'is_active' => $row['is_active'] ?? true,
            ]);

            if (($row['trashed'] ?? false) && ! $category->trashed()) {
                $category->delete();
            }
        }
    }

    /** @return list<array<string, mixed>> */
    private function categories(): array
    {
        $img = fn (string $id): string => "https://images.unsplash.com/{$id}?auto=format&fit=crop&w=400&q=80";

        return [
            ['slug' => 'skincare', 'name' => ['ar' => 'العناية بالبشرة', 'en' => 'Skin Care'], 'description' => ['ar' => 'مرطبات، غسول، واقيات شمس وسيروم', 'en' => 'Moisturizers, cleansers, sunscreens and serums'], 'image' => $img('photo-1556228720-195a672e8a03')],
            ['slug' => 'haircare', 'name' => ['ar' => 'العناية بالشعر', 'en' => 'Hair Care'], 'description' => ['ar' => 'شامبو، زيوت، بلسم وعلاجات تساقط الشعر', 'en' => 'Shampoo, oils, conditioner and hair loss treatments'], 'image' => $img('photo-1527799820374-dcf8d9d4a388')],
            ['slug' => 'vitamins', 'name' => ['ar' => 'الفيتامينات والمكملات', 'en' => 'Vitamins & Supplements'], 'description' => ['ar' => 'فيتامين سي، أوميجا 3، كالسيوم وزنك', 'en' => 'Vitamin C, omega 3, calcium and zinc'], 'image' => $img('photo-1584308666744-24d5c474f2ae')],
            ['slug' => 'medicines', 'name' => ['ar' => 'الأدوية والعلاجات', 'en' => 'Medicines'], 'description' => ['ar' => 'مسكنات، أدوية البرد، الجهاز الهضمي والقلب', 'en' => 'Pain relief, cold remedies, digestive and heart care'], 'image' => $img('photo-1471864190281-a93a3070b6de')],
            ['slug' => 'baby-care', 'name' => ['ar' => 'العناية بالطفل والأم', 'en' => 'Baby & Mom Care'], 'description' => ['ar' => 'حليب أطفال، حفاضات، عناية ببشرة الرضع', 'en' => 'Infant formula, diapers and baby skin care'], 'image' => $img('photo-1515488042361-ee00e0ddd4e4')],
            ['slug' => 'medical-devices', 'name' => ['ar' => 'الأجهزة والمستلزمات الطبية', 'en' => 'Medical Devices'], 'description' => ['ar' => 'أجهزة قياس الضغط والسكر، موازين حرارة وكمامات', 'en' => 'Blood pressure and glucose monitors, thermometers and masks'], 'image' => $img('photo-1576091160399-112ba8d25d1d')],
            ['slug' => 'oral-care', 'name' => ['ar' => 'العناية بالفم والأسنان', 'en' => 'Oral Care'], 'description' => ['ar' => 'معجون أسنان، فرش كهربائية وغسول فم', 'en' => 'Toothpaste, electric brushes and mouthwash'], 'image' => $img('photo-1584308666744-24d5c474f2ae')],
            ['slug' => 'first-aid', 'name' => ['ar' => 'الإسعافات الأولية', 'en' => 'First Aid'], 'description' => ['ar' => 'شاش، مطهرات، ضمادات، ولوازم الطوارئ', 'en' => 'Gauze, antiseptics, bandages and emergency supplies'], 'image' => $img('photo-1603398938378-e54eab446dde')],
            // Edge cases: hidden from the storefront.
            ['slug' => 'seasonal-draft', 'name' => ['ar' => 'منتجات موسمية', 'en' => 'Seasonal'], 'description' => ['ar' => 'تصنيف غير مفعّل مؤقتًا', 'en' => 'Temporarily inactive category'], 'is_active' => false],
            ['slug' => 'retired-line', 'name' => ['ar' => 'تشكيلة قديمة', 'en' => 'Retired line'], 'description' => ['ar' => 'تصنيف محذوف', 'en' => 'A deleted category'], 'trashed' => true],
        ];
    }
}

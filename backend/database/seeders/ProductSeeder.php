<?php

namespace Database\Seeders;

use App\Enums\DosageForm;
use App\Enums\TargetGroup;
use App\Models\Category;
use App\Models\Product;
use App\Models\ProductImage;
use App\Services\Seo\SitemapService;
use App\Services\System\NumberSequenceService;
use Illuminate\Database\Seeder;

/**
 * Storefront products mapped from the former frontend mock data, plus edge cases
 * (out of stock, inactive, trashed, inside an inactive category) and gallery images.
 * Idempotent by slug: an existing product keeps its SKU and any admin edits, and burns no new number.
 */
class ProductSeeder extends Seeder
{
    public function __construct(private readonly NumberSequenceService $sequences) {}

    public function run(): void
    {
        $categories = Category::withTrashed()->pluck('id', 'slug');

        foreach ($this->products() as $row) {
            $categoryId = $categories[$row['category']] ?? null;

            if ($categoryId === null || Product::withTrashed()->where('slug', $row['slug'])->exists()) {
                continue;
            }

            $brand = $row['brand'];
            $brand = is_string($brand) ? ['ar' => $brand, 'en' => $brand] : $brand;
            $trashed = $row['trashed'] ?? false;
            unset($row['category'], $row['trashed']);

            $product = Product::query()->create([
                ...$row,
                'brand' => $brand,
                'category_id' => $categoryId,
                'sku' => $this->sequences->next('product_sku'),
            ]);

            if ($trashed) {
                $product->delete();
            }
        }

        $this->replaceDeadImages();
        $this->seedGallery();
        SitemapService::clearCache();
    }

    /**
     * Demo images whose Unsplash photo no longer exists, mapped to a working replacement.
     * Only rows still holding the dead URL are touched, so admin-chosen images are never overwritten.
     *
     * @return array<string, string>
     */
    public static function deadImageReplacements(): array
    {
        $url = fn (string $id, int $width): string => "https://images.unsplash.com/photo-{$id}?auto=format&fit=crop&w={$width}&q=80";

        return [
            $url('1608248597358-75c179c3f191', 600) => $url('1556228720-195a672e8a03', 600),
            $url('1556228722-d0b5d921e4ea', 600) => $url('1535585209827-a15fcdbc4c2d', 600),
            $url('1559591937-e102234c11b6', 400) => $url('1584308666744-24d5c474f2ae', 400),
        ];
    }

    private function replaceDeadImages(): void
    {
        foreach (self::deadImageReplacements() as $dead => $working) {
            Product::withTrashed()->where('image', $dead)->update(['image' => $working]);
            Category::withTrashed()->where('image', $dead)->update(['image' => $working]);
        }

        // The toothbrush and mouthwash products shared the dead 600px URL: they get distinct working ones.
        $dead = 'https://images.unsplash.com/photo-1559591937-e102234c11b6?auto=format&fit=crop&w=600&q=80';
        Product::withTrashed()->where('slug', 'smart-rechargeable-sonic-toothbrush-3-heads')->where('image', $dead)
            ->update(['image' => 'https://images.unsplash.com/photo-1576091160550-2173dba999ef?auto=format&fit=crop&w=600&q=80']);
        Product::withTrashed()->where('image', $dead)
            ->update(['image' => 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?auto=format&fit=crop&w=600&q=80']);
    }

    private function seedGallery(): void
    {
        $galleries = [
            'vitamin-c-serum-for-radiance-even-skin-tone-30ml' => ['photo-1608248543803-ba4f8c70ae0b', 'photo-1570172619644-dfd03ed5d881', 'photo-1556228720-195a672e8a03'],
            'automatic-digital-upper-arm-blood-pressure-monitor' => ['photo-1559757148-5c350d0d3c56', 'photo-1584515933487-779824d29309'],
            'concentrated-omega-3-with-vitamin-d3-60-softgels' => ['photo-1584308666744-24d5c474f2ae', 'photo-1550572017-edd951b55104', 'photo-1471864190281-a93a3070b6de'],
        ];

        foreach ($galleries as $slug => $photos) {
            $product = Product::query()->where('slug', $slug)->first();

            if ($product === null || ProductImage::query()->where('product_id', $product->id)->exists()) {
                continue;
            }

            foreach ($photos as $index => $photo) {
                ProductImage::query()->create([
                    'product_id' => $product->id,
                    'path' => "https://images.unsplash.com/{$photo}?auto=format&fit=crop&w=800&q=80",
                    'sort_order' => $index + 1,
                ]);
            }
        }
    }

    /** @return list<array<string, mixed>> */
    private function products(): array
    {
        return [
            ['slug' => 'vitamin-c-serum-for-radiance-even-skin-tone-30ml', 'category' => 'skincare', 'name' => ['ar' => 'سيروم فيتامين سي لإنارة وتوحيد لون البشرة 30مل', 'en' => 'Vitamin C Serum for Radiance & Even Skin Tone 30ml'], 'description' => ['ar' => 'سيروم نقي وغني بمضادات الأكسدة لنضارة وحيوية البشرة وحمايتها من التصبغات.', 'en' => 'Pure serum enriched with antioxidants for radiant, supple skin with anti-dark spot protection.'], 'active_ingredient' => ['ar' => 'فيتامين سي نقي 10% + حمض الهيالورونيك', 'en' => 'Pure vitamin C 10% + hyaluronic acid'], 'brand' => 'La Roche-Posay', 'price' => '340.00', 'compare_at_price' => '480.00', 'dosage_form' => DosageForm::CreamOintment, 'target_group' => TargetGroup::Everyone, 'image' => 'https://images.unsplash.com/photo-1620916566398-39f1143ab7be?auto=format&fit=crop&w=600&q=80'],
            ['slug' => 'automatic-digital-upper-arm-blood-pressure-monitor', 'category' => 'medical-devices', 'name' => ['ar' => 'جهاز قياس ضغط الدم الديجيتال التلقائي للذراع', 'en' => 'Automatic Digital Upper Arm Blood Pressure Monitor'], 'description' => ['ar' => 'قياس دقيق وسريع مع شاشة عرض واضحة وذاكرة تسع 60 قراءة لشخصين.', 'en' => 'Accurate and fast readings with clear display and 60-reading memory for 2 users.'], 'brand' => 'Omron', 'price' => '950.00', 'compare_at_price' => '1250.00', 'dosage_form' => DosageForm::DevicesSupplies, 'target_group' => TargetGroup::Adults, 'image' => 'https://images.unsplash.com/photo-1576091160550-2173dba999ef?auto=format&fit=crop&w=600&q=80'],
            ['slug' => 'concentrated-omega-3-with-vitamin-d3-60-softgels', 'category' => 'vitamins', 'name' => ['ar' => 'كبسولات أوميجا 3 المركزة مع فيتامين د3 (60 كبسولة)', 'en' => 'Concentrated Omega-3 with Vitamin D3 (60 Softgels)'], 'description' => ['ar' => 'لدعم صحة القلب والدماغ والمناعة خالية من الطعم السمكي وسهلة البلع.', 'en' => 'Supports heart, brain, and immune health. Odorless and easy to swallow.'], 'active_ingredient' => ['ar' => 'زيت السمك النقي 1200 مجم + أوميجا 3', 'en' => 'Pure fish oil 1200 mg + omega 3'], 'brand' => 'Nature Made', 'price' => '260.00', 'compare_at_price' => '390.00', 'dosage_form' => DosageForm::Supplements, 'target_group' => TargetGroup::Adults, 'image' => 'https://images.unsplash.com/photo-1584017911766-d451b3d0e843?auto=format&fit=crop&w=600&q=80'],
            ['slug' => 'baby-complete-hair-care-set-shampoo-nourishing-oil', 'category' => 'baby-care', 'name' => ['ar' => 'مجموعة العناية الفائقة بشعر الأطفال شامبو وزيت ترطيب', 'en' => 'Baby Complete Hair Care Set: Shampoo & Nourishing Oil'], 'description' => ['ar' => 'تركيبة طبيعية 98% لطيفة جداً لا تسبب الدموع ومناسبة لحديثي الولادة.', 'en' => '98% natural tear-free gentle formula, completely safe for newborns.'], 'active_ingredient' => ['ar' => 'مستخلص الأفوكادو الطبيعي', 'en' => 'Natural avocado extract'], 'brand' => 'Mustela', 'price' => '410.00', 'compare_at_price' => '550.00', 'dosage_form' => DosageForm::SyrupLiquid, 'target_group' => TargetGroup::Infants, 'image' => 'https://images.unsplash.com/photo-1535585209827-a15fcdbc4c2d?auto=format&fit=crop&w=600&q=80'],
            ['slug' => 'dry-touch-spf-50-sunscreen-for-oily-combination-skin', 'category' => 'skincare', 'name' => ['ar' => 'واقي شمس دراي تاتش SPF 50+ للبشرة الدهنية والمختلطة', 'en' => 'Dry Touch SPF 50+ Sunscreen for Oily & Combination Skin'], 'description' => ['ar' => 'حماية فائقة من أشعة الشمس بلمسة مطفية تدوم طوال اليوم بدون لمعان.', 'en' => 'High sun protection with a matte finish that lasts all day without shine.'], 'brand' => 'Vichy', 'price' => '395.00', 'compare_at_price' => '520.00', 'dosage_form' => DosageForm::CreamOintment, 'target_group' => TargetGroup::Everyone, 'image' => 'https://images.unsplash.com/photo-1598440947619-2c35fc9aa908?auto=format&fit=crop&w=600&q=80'],
            ['slug' => 'smart-rechargeable-sonic-toothbrush-3-heads', 'category' => 'oral-care', 'name' => ['ar' => 'فرشاة أسنان صوتية ذكية قابلة لإعادة الشحن + 3 رؤوس', 'en' => 'Smart Rechargeable Sonic Toothbrush + 3 Heads'], 'description' => ['ar' => 'تنظيف عميق يزيل البلاك بنسبة 100% أكثر مقارنة بالفرشاة اليدوية.', 'en' => 'Deep cleaning that removes up to 100% more plaque than a manual brush.'], 'brand' => 'Oral-B', 'price' => '680.00', 'compare_at_price' => '990.00', 'dosage_form' => DosageForm::DevicesSupplies, 'target_group' => TargetGroup::Everyone, 'image' => 'https://images.unsplash.com/photo-1576091160550-2173dba999ef?auto=format&fit=crop&w=600&q=80'],
            ['slug' => 'moisturizing-soothing-cream-for-dry-skin-200ml', 'category' => 'skincare', 'name' => ['ar' => 'كريم مرطب ومهدئ للبشرة الجافة والحساسة 200مل', 'en' => 'Moisturizing & Soothing Cream for Dry Skin 200ml'], 'description' => ['ar' => 'يحتوي على 3 سيراميدات أساسية وحمض الهيالورونيك لحماية حاجز البشرة.', 'en' => 'Formulated with 3 essential ceramides and hyaluronic acid to restore skin barrier.'], 'active_ingredient' => ['ar' => 'سيراميد 1, 3, 6-II + هيالورونيك', 'en' => 'Ceramide 1, 3, 6-II + hyaluronic acid'], 'brand' => 'CeraVe', 'price' => '310.00', 'dosage_form' => DosageForm::CreamOintment, 'target_group' => TargetGroup::Everyone, 'is_best_seller' => true, 'image' => 'https://images.unsplash.com/photo-1556228720-195a672e8a03?auto=format&fit=crop&w=600&q=80'],
            ['slug' => 'zinc-50mg-tablets-for-immune-skin-support-100-tablets', 'category' => 'vitamins', 'name' => ['ar' => 'أقراص زنك 50 مجم لتعزيز صحة الجهاز المناعي والبشرة', 'en' => 'Zinc 50mg Tablets for Immune & Skin Support (100 Tablets)'], 'description' => ['ar' => 'مضاد أكسدة قوي يدعم مناعة الجسم ويساعد في تجديد خلايا البشرة والشعر.', 'en' => 'High-potency antioxidant supporting daily immunity and healthy cell renewal.'], 'active_ingredient' => ['ar' => 'زنك جلوكونات 50 مجم', 'en' => 'Zinc gluconate 50 mg'], 'brand' => 'Solgar', 'price' => '185.00', 'dosage_form' => DosageForm::TabletsCapsules, 'target_group' => TargetGroup::Adults, 'image' => 'https://images.unsplash.com/photo-1584017911766-d451b3d0e843?auto=format&fit=crop&w=600&q=80'],
            ['slug' => 'fortifying-thickening-shampoo-for-thinning-hair-400ml', 'category' => 'haircare', 'name' => ['ar' => 'شامبو مكثف ومقوي للشعر الخفيف والمتساقط 400مل', 'en' => 'Fortifying & Thickening Shampoo for Thinning Hair 400ml'], 'description' => ['ar' => 'يقوي بصيلات الشعر من الجذور ويمنح كثافة ولمعاناً طبيعياً.', 'en' => 'Strengthens hair from the root, providing natural volume and healthy shine.'], 'active_ingredient' => ['ar' => 'مونولورين + فيتامين B6', 'en' => 'Monolaurin + vitamin B6'], 'brand' => 'Ducray', 'price' => '290.00', 'dosage_form' => DosageForm::SyrupLiquid, 'target_group' => TargetGroup::Everyone, 'is_best_seller' => true, 'image' => 'https://images.unsplash.com/photo-1535585209827-a15fcdbc4c2d?auto=format&fit=crop&w=600&q=80'],
            ['slug' => 'non-contact-infrared-forehead-ear-digital-thermometer', 'category' => 'medical-devices', 'name' => ['ar' => 'مقياس حرارة رقمي عن طريق الجبهة والأذن بدون تلامس', 'en' => 'Non-Contact Infrared Forehead & Ear Digital Thermometer'], 'description' => ['ar' => 'قراءة دقيقة في ثانية واحدة مع إضاءة إنذار بالألوان حسب درجة الحرارة.', 'en' => 'Ultra-fast 1-second accurate readings with color-coded fever alert backlight.'], 'brand' => 'Braun', 'price' => '490.00', 'dosage_form' => DosageForm::DevicesSupplies, 'target_group' => TargetGroup::Everyone, 'image' => 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?auto=format&fit=crop&w=600&q=80'],
            ['slug' => 'premium-sensitive-baby-diapers-pack-of-64', 'category' => 'baby-care', 'name' => ['ar' => 'حفاضات أطفال بريميوم حماية فائقة للبشرة الحساسة (عبوة 64)', 'en' => 'Premium Sensitive Baby Diapers (Pack of 64)'], 'description' => ['ar' => 'نعومة فائقة مثل القطن مع حماية من التسرب تدوم حتى 12 ساعة.', 'en' => 'Feather-soft cotton feel with up to 12 hours of total leak protection.'], 'brand' => 'Pampers', 'price' => '360.00', 'dosage_form' => DosageForm::DevicesSupplies, 'target_group' => TargetGroup::Infants, 'is_best_seller' => true, 'image' => 'https://images.unsplash.com/photo-1515488042361-ee00e0ddd4e4?auto=format&fit=crop&w=600&q=80'],
            ['slug' => 'antiseptic-mouthwash-fresh-mint-flavor-500ml', 'category' => 'oral-care', 'name' => ['ar' => 'غسول مطهر ومعقم للفم برائحة النعناع المنعش 500مل', 'en' => 'Antiseptic Mouthwash Fresh Mint Flavor 500ml'], 'description' => ['ar' => 'يقضي على 99% من البكتيريا المسببة لرائحة الفم الكريهة ويحمي اللثة.', 'en' => 'Eliminates 99% of bacteria causing bad breath while protecting gum health.'], 'active_ingredient' => ['ar' => 'زيوت عطرية مطهرة + فلورايد', 'en' => 'Antiseptic essential oils + fluoride'], 'brand' => 'Listerine', 'price' => '95.00', 'dosage_form' => DosageForm::SyrupLiquid, 'target_group' => TargetGroup::Everyone, 'image' => 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?auto=format&fit=crop&w=600&q=80'],
            ['slug' => 'vitamin-d3-oral-drops-for-infants-children-400-iu-15ml', 'category' => 'vitamins', 'name' => ['ar' => 'فيتامين د3 نقط للأطفال 400 وحدة دولية 15مل', 'en' => 'Vitamin D3 Oral Drops for Infants & Children 400 IU 15ml'], 'description' => ['ar' => 'الجرعة اليومية الموصى بها للأطفال والرضع لدعم نمو العظام والأسنان.', 'en' => 'Pediatrician recommended daily dose for healthy bones and dental development.'], 'active_ingredient' => ['ar' => 'كوليكالسيفيرول (فيتامين د3)', 'en' => 'Cholecalciferol (vitamin D3)'], 'brand' => 'Vi-Drop', 'price' => '45.00', 'dosage_form' => DosageForm::DropsSpray, 'target_group' => TargetGroup::Infants, 'is_best_seller' => true, 'image' => 'https://images.unsplash.com/photo-1471864190281-a93a3070b6de?auto=format&fit=crop&w=600&q=80'],
            ['slug' => 'comprehensive-home-travel-first-aid-kit-42-pieces', 'category' => 'first-aid', 'name' => ['ar' => 'حقيبة إسعافات أولية متكاملة للمنزل والسيارة (42 قطعة)', 'en' => 'Comprehensive Home & Travel First Aid Kit (42 Pieces)'], 'description' => ['ar' => 'تحتوي على شاش، مطهر، مقص طبي، ضمادات ولاصقات جروح للطوارئ.', 'en' => 'Includes sterile gauze, antiseptic spray, trauma shears, bandages and adhesive tapes.'], 'brand' => 'First Care', 'price' => '220.00', 'dosage_form' => DosageForm::DevicesSupplies, 'target_group' => TargetGroup::Everyone, 'image' => 'https://images.unsplash.com/photo-1603398938378-e54eab446dde?auto=format&fit=crop&w=600&q=80'],
            ['slug' => 'fast-acting-pain-relief-antipyretic-tablets-500mg-24s', 'category' => 'medicines', 'name' => ['ar' => 'أقراص مسكن وخافض للحرارة سريع المفعول 500 مجم (24 قرص)', 'en' => 'Fast-Acting Pain Relief & Antipyretic Tablets 500mg (24s)'], 'description' => ['ar' => 'تسكين فعال للصداع وآلام الجسم والأسنان وخافض للحرارة لطيف على المعدة.', 'en' => 'Rapid relief from headaches, dental pain, body aches and fever; stomach gentle.'], 'active_ingredient' => ['ar' => 'باراسيتامول 500 مجم + كافيين 65 مجم', 'en' => 'Paracetamol 500 mg + caffeine 65 mg'], 'brand' => 'Panadol Extra', 'price' => '52.00', 'dosage_form' => DosageForm::TabletsCapsules, 'target_group' => TargetGroup::Adults, 'is_best_seller' => true, 'image' => 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?auto=format&fit=crop&w=600&q=80'],
            ['slug' => 'sterile-sea-water-decongestant-nasal-spray-100ml', 'category' => 'medicines', 'name' => ['ar' => 'بخاخ محلول ملحي معقم للأنف وإزالة الاحتقان للأطفال والكبار', 'en' => 'Sterile Sea Water Decongestant Nasal Spray 100ml'], 'description' => ['ar' => 'مياه بحر طبيعية 100% لتنظيف الجيوب الأنفية وتسهيل التنفس طبيعياً.', 'en' => '100% natural isotonic seawater to cleanse sinuses and ease breathing.'], 'active_ingredient' => ['ar' => 'محلول ماء بحر نقي متساوي التوتر', 'en' => 'Pure isotonic sea water solution'], 'brand' => 'Physiomer', 'price' => '135.00', 'dosage_form' => DosageForm::DropsSpray, 'target_group' => TargetGroup::Everyone, 'is_best_seller' => true, 'image' => 'https://images.unsplash.com/photo-1556228720-195a672e8a03?auto=format&fit=crop&w=600&q=80'],
            ['slug' => 'ivy-leaf-extract-soothing-cough-mucus-relief-syrup-100ml', 'category' => 'medicines', 'name' => ['ar' => 'شراب مهدئ للسعال وطارد للبلغم بخلاصة أوراق اللبلاب 100مل', 'en' => 'Ivy Leaf Extract Soothing Cough & Mucus Relief Syrup 100ml'], 'description' => ['ar' => 'مستخلص طبيعي بدون سكر وبدون كحول لتهدئة الشعب الهوائية وتوسيع التنفس.', 'en' => 'Natural herbal formula, alcohol and sugar-free, to relieve chest congestion.'], 'active_ingredient' => ['ar' => 'خلاصة أوراق اللبلاب المجففة', 'en' => 'Dried ivy leaf extract'], 'brand' => 'Prospan', 'price' => '78.00', 'dosage_form' => DosageForm::SyrupLiquid, 'target_group' => TargetGroup::Children, 'image' => 'https://images.unsplash.com/photo-1471864190281-a93a3070b6de?auto=format&fit=crop&w=600&q=80'],
            ['slug' => 'broad-spectrum-antibiotic-ointment-for-wounds-burns-30g', 'category' => 'medicines', 'name' => ['ar' => 'مرهم مضاد حيوي واسع المجال وسريع الالتئام للجروح والحروق 30جم', 'en' => 'Broad-Spectrum Antibiotic Ointment for Wounds & Burns 30g'], 'description' => ['ar' => 'يعالج الالتهابات الجلدية البكتيرية ويمنع العدوى ويسرع التئام الجلد.', 'en' => 'Treats bacterial skin infections, prevents contamination, and promotes healing.'], 'active_ingredient' => ['ar' => 'حمض الفوسيديك 2%', 'en' => 'Fusidic acid 2%'], 'brand' => 'Fucidin', 'price' => '48.00', 'dosage_form' => DosageForm::CreamOintment, 'target_group' => TargetGroup::Everyone, 'requires_prescription' => true, 'is_best_seller' => true, 'image' => 'https://images.unsplash.com/photo-1556228720-195a672e8a03?auto=format&fit=crop&w=600&q=80'],
            // Edge cases: each one is hidden from, or special on, the storefront.
            ['slug' => 'out-of-stock-cough-syrup', 'category' => 'medicines', 'name' => ['ar' => 'شراب كحة (غير متوفر)', 'en' => 'Cough Syrup (Out of Stock)'], 'description' => ['ar' => 'منتج غير متوفر حاليًا في المخزون.', 'en' => 'Currently out of stock.'], 'brand' => 'Prospan', 'price' => '85.00', 'dosage_form' => DosageForm::SyrupLiquid, 'target_group' => TargetGroup::Children, 'in_stock' => false, 'image' => 'https://images.unsplash.com/photo-1471864190281-a93a3070b6de?auto=format&fit=crop&w=600&q=80'],
            ['slug' => 'inactive-herbal-tea', 'category' => 'vitamins', 'name' => ['ar' => 'شاي أعشاب (غير مفعّل)', 'en' => 'Herbal Tea (Inactive)'], 'description' => ['ar' => 'منتج متوقف عن العرض.', 'en' => 'A product that is switched off.'], 'brand' => 'Herbalia', 'price' => '40.00', 'dosage_form' => DosageForm::Supplements, 'target_group' => TargetGroup::Adults, 'is_active' => false],
            ['slug' => 'discontinued-heat-pack', 'category' => 'first-aid', 'name' => ['ar' => 'كمادة حرارية (محذوف)', 'en' => 'Heat Pack (Deleted)'], 'description' => ['ar' => 'منتج محذوف.', 'en' => 'A deleted product.'], 'brand' => 'First Care', 'price' => '60.00', 'dosage_form' => DosageForm::DevicesSupplies, 'target_group' => TargetGroup::Everyone, 'trashed' => true],
            ['slug' => 'seasonal-sun-hat-cream', 'category' => 'seasonal-draft', 'name' => ['ar' => 'كريم موسمي (تصنيف غير مفعّل)', 'en' => 'Seasonal Cream (Inactive Category)'], 'description' => ['ar' => 'منتج داخل تصنيف غير مفعّل.', 'en' => 'A product inside an inactive category.'], 'brand' => 'Vichy', 'price' => '150.00', 'dosage_form' => DosageForm::CreamOintment, 'target_group' => TargetGroup::Everyone],
            ['slug' => 'prescription-eye-drops', 'category' => 'medicines', 'name' => ['ar' => 'قطرة عين بوصفة طبية', 'en' => 'Prescription Eye Drops'], 'description' => ['ar' => 'تُصرف بوصفة طبية فقط.', 'en' => 'Dispensed with a prescription only.'], 'active_ingredient' => ['ar' => 'تيمولول 0.5%', 'en' => 'Timolol 0.5%'], 'brand' => 'Novartis', 'price' => '120.00', 'compare_at_price' => '150.00', 'dosage_form' => DosageForm::DropsSpray, 'target_group' => TargetGroup::Adults, 'requires_prescription' => true, 'is_new' => true],
        ];
    }
}

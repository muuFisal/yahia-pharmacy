<?php

namespace Database\Seeders;

use App\Models\Page;
use Illuminate\Database\Seeder;

/** System pages plus edge-case rows (unpublished, trashed). Only missing pages are created: re-seeding never overwrites admin edits. */
class PageSeeder extends Seeder
{
    public function run(): void
    {
        foreach ($this->pages() as $slug => $page) {
            $model = Page::withTrashed()->firstOrCreate(['slug' => $slug], $page['attributes']);

            if ($page['trashed'] ?? false) {
                if (! $model->trashed()) {
                    $model->delete();
                }
            }
        }
    }

    /** @return array<string, array{attributes: array<string, mixed>, trashed?: bool}> */
    private function pages(): array
    {
        return [
            'about' => ['attributes' => [
                'title' => ['ar' => 'من نحن', 'en' => 'About us'],
                'content' => [
                    'ar' => '<h2>قصتنا</h2><p>تأسست صيدلية يحيى لتكون وجهتكم الأولى لكل ما يخص الصحة والجمال. نحرص على توفير كافة الأدوية والمستلزمات الطبية الأصلية 100% ومنتجات العناية بالبشرة والشعر من أفضل الماركات العالمية، مع فريق صيدلي متخصص مستعد للإجابة على جميع استفساراتكم الطبية على مدار الساعة.</p><p>نؤمن أن الدواء أمانة، ولذلك نشتري من الموزعين المعتمدين فقط ونحفظ كل صنف بالطريقة المناسبة له.</p>',
                    'en' => '<h2>Our story</h2><p>Yahia Pharmacy is your premier destination for healthcare and wellness. We provide 100% authentic medications, medical supplies, and international personal care products, accompanied by 24/7 licensed pharmacist consultations.</p><p>We believe medicine is a trust, so we buy only from licensed distributors and store every item the way it should be kept.</p>',
                ],
                'meta_title' => ['ar' => 'من نحن | صيدلية يحيى', 'en' => 'About us | Yahia Pharmacy'],
                'meta_description' => ['ar' => 'تعرف على قصة صيدلية يحيى وفريقها الصيدلي ومعايير الجودة التي نلتزم بها.', 'en' => 'Learn the story of Yahia Pharmacy, its pharmacist team and the quality standards we follow.'],
                'is_published' => true, 'is_system' => true, 'sort_order' => 1,
            ]],
            'privacy-policy' => ['attributes' => [
                'title' => ['ar' => 'سياسة الخصوصية', 'en' => 'Privacy policy'],
                'content' => [
                    'ar' => '<h2>البيانات التي نجمعها</h2><p>نجمع الاسم ورقم الهاتف وعنوان التوصيل فقط عند إتمام طلبك، لنتمكن من تجهيز الطلب والتواصل معك بشأنه.</p><h2>كيف نستخدمها</h2><ul><li>تجهيز الطلبات وتوصيلها.</li><li>التواصل معك عبر واتساب أو الهاتف بخصوص طلبك.</li><li>تحسين خدماتنا دون مشاركة بياناتك مع أي جهة إعلانية.</li></ul><h2>حماية البيانات</h2><p>لا نبيع بياناتك ولا نشاركها مع أطراف ثالثة إلا لشركات التوصيل بالقدر اللازم لتسليم طلبك. يمكنك طلب حذف بياناتك في أي وقت عبر التواصل معنا.</p>',
                    'en' => '<h2>Data we collect</h2><p>We collect your name, phone number and delivery address only when you place an order, so we can prepare it and contact you about it.</p><h2>How we use it</h2><ul><li>Preparing and delivering orders.</li><li>Contacting you by WhatsApp or phone about your order.</li><li>Improving our service without sharing your data with advertisers.</li></ul><h2>Data protection</h2><p>We never sell your data and share it with third parties only as needed for delivery. You can ask us to delete your data at any time.</p>',
                ],
                'meta_title' => ['ar' => 'سياسة الخصوصية | صيدلية يحيى', 'en' => 'Privacy policy | Yahia Pharmacy'],
                'meta_description' => ['ar' => 'كيف تجمع صيدلية يحيى بياناتك وتستخدمها وتحميها.', 'en' => 'How Yahia Pharmacy collects, uses and protects your data.'],
                'is_published' => true, 'is_system' => true, 'sort_order' => 2,
            ]],
            'return-policy' => ['attributes' => [
                'title' => ['ar' => 'سياسة الاستبدال والاسترجاع', 'en' => 'Returns policy'],
                'content' => [
                    'ar' => '<h2>الأدوية</h2><p>حفاظًا على سلامتك، لا يمكن استرجاع الأدوية بعد تسليمها، إلا في حالة وصول صنف تالف أو مختلف عما طلبته.</p><h2>الاستثناءات</h2><ul><li>يجب إبلاغنا خلال 48 ساعة من الاستلام.</li><li>يجب أن يكون الصنف في عبوته الأصلية غير مفتوحة.</li><li>نستبدل الصنف أو نرد قيمته حسب رغبتك.</li></ul><h2>منتجات العناية</h2><p>يمكن استبدال منتجات العناية غير المفتوحة خلال 7 أيام مع إحضار الفاتورة.</p>',
                    'en' => '<h2>Medicines</h2><p>For your safety, medicines cannot be returned once delivered, except when an item arrives damaged or differs from what you ordered.</p><h2>Exceptions</h2><ul><li>Tell us within 48 hours of receiving the order.</li><li>The item must be in its original, unopened package.</li><li>We replace the item or refund its price, as you prefer.</li></ul><h2>Personal care products</h2><p>Unopened personal care products can be exchanged within 7 days with the invoice.</p>',
                ],
                'meta_title' => ['ar' => 'سياسة الاستبدال والاسترجاع | صيدلية يحيى', 'en' => 'Returns policy | Yahia Pharmacy'],
                'meta_description' => ['ar' => 'شروط استبدال واسترجاع الأدوية ومنتجات العناية من صيدلية يحيى.', 'en' => 'Conditions for returning or exchanging medicines and care products at Yahia Pharmacy.'],
                'is_published' => true, 'is_system' => true, 'sort_order' => 3,
            ]],
            'terms-of-use' => ['attributes' => [
                'title' => ['ar' => 'شروط الاستخدام', 'en' => 'Terms of use'],
                'content' => [
                    'ar' => '<p>مسودة شروط الاستخدام، لم تُنشر بعد.</p>',
                    'en' => '<p>Draft terms of use, not published yet.</p>',
                ],
                'is_published' => false, 'is_system' => false, 'sort_order' => 4,
            ]],
            'old-offers' => ['trashed' => true, 'attributes' => [
                'title' => ['ar' => 'عروض قديمة', 'en' => 'Old offers'],
                'content' => ['ar' => '<p>عروض منتهية.</p>', 'en' => '<p>Expired offers.</p>'],
                'is_published' => false, 'is_system' => false, 'sort_order' => 5,
            ]],
        ];
    }
}

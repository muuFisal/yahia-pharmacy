<?php

namespace Database\Seeders;

use App\Models\Setting;
use App\Services\Settings\SettingService;
use App\Settings\SettingDefinitions;
use App\Settings\StructuredSchema;
use Illuminate\Database\Seeder;

/** Current Yahia values. Only missing keys are created: re-seeding never overwrites admin edits. */
class SettingSeeder extends Seeder
{
    public function run(): void
    {
        $phone = (string) config('seeding.orders_whatsapp_phone');
        if ($phone !== '' && preg_match(SettingDefinitions::MOBILE_REGEX, $phone) !== 1) {
            $this->command?->warn('SEED_ORDERS_WHATSAPP_PHONE is not a valid Egyptian mobile number; skipping it.');
            $phone = '';
        }

        $values = [
            'identity' => [
                'brand_name' => ['ar' => 'صيدلية يحيى', 'en' => 'Yahia Pharmacy'],
                'short_description' => ['ar' => 'صيدلية متكاملة في خدمتكم', 'en' => 'Your complete neighbourhood pharmacy'],
                'tagline' => ['ar' => 'د/ يوسف يحيى', 'en' => 'Dr. Youssef Yahia'],
                'colors' => SettingDefinitions::defaultColors(),
                'font' => 'cairo',
                'roundness' => '0.75rem',
            ],
            'contact' => [
                'email' => 'dr.youssif.yahia@gmail.com',
                'phones' => [],
                'social' => [],
            ],
            'platform' => [
                'orders_whatsapp_phone' => $phone !== '' ? $phone : null,
                'default_delivery_fee' => '0.00',
                'min_order_amount' => '0.00',
                'currency_label' => ['ar' => 'ج.م', 'en' => 'EGP'],
                'orders_enabled' => $phone !== '',
            ],
            'announcement' => [
                'enabled' => true,
                'items' => [
                    ['ar' => '💊 صيدلية يحيى .. في خدمتكم 24 ساعة يومياً على مدار الأسبوع', 'en' => '💊 Yahia Pharmacy .. At your service 24/7 all week long'],
                    ['ar' => '🚚 توصيل سريع وآمن لكافة الأدوية والمستلزمات حتى باب المنزل', 'en' => '🚚 Fast and safe delivery for all medicines to your doorstep'],
                    ['ar' => '📋 أرسل صورة الروشتة عبر الواتساب لتحضيرها وتوصيلها فوراً', 'en' => '📋 Send your prescription photo via WhatsApp for instant preparation'],
                    ['ar' => '✨ أدوية ومستحضرات تجميل أصلية 100% ومضمونة ومصرحة', 'en' => '✨ 100% Guaranteed Authentic Medicines & Cosmetics'],
                ],
            ],
        ];

        $values['home'] = $this->homeValues();
        $values['seo'] = $this->seoValues();

        foreach ($values as $group => $keys) {
            foreach ($keys as $key => $value) {
                $row = Setting::query()->firstOrCreate(['group' => $group, 'key' => $key], ['value' => $value]);

                // SEO defaults and the tagline also fill rows that exist but are still empty (never an admin-entered value).
                if (($group === 'seo' || ($group === 'identity' && $key === 'tagline')) && $this->isEmpty($row->value)) {
                    $row->update(['value' => $value]);
                }
            }
        }

        app(SettingService::class)->clearCache();
    }

    /** Null, '', [] and a translation map whose values are all blank count as empty. */
    private function isEmpty(mixed $value): bool
    {
        if ($value === null || $value === '' || $value === []) {
            return true;
        }

        return is_array($value) && array_filter($value, fn (mixed $v): bool => ! is_string($v) || trim($v) !== '') === [];
    }

    /** @return array<string, mixed> */
    private function seoValues(): array
    {
        return [
            'title_template' => ['ar' => '%s | صيدلية يحيى', 'en' => '%s | Yahia Pharmacy'],
            'default_title' => ['ar' => 'صيدلية يحيى', 'en' => 'Yahia Pharmacy'],
            'default_description' => [
                'ar' => 'صيدلية يحيى - د/ يوسف يحيى | رعاية صيدلانية متكاملة، توصيل سريع لجميع الأدوية والمستلزمات الطبية ومستحضرات التجميل 24 ساعة',
                'en' => 'Yahia Pharmacy - Dr. Youssef Yahia | Complete pharmaceutical care, fast delivery of all medicines, medical supplies and cosmetics, 24 hours a day',
            ],
            'pages' => [
                'home' => [
                    'title' => ['ar' => 'صيدلية يحيى | أدوية وتوصيل سريع 24 ساعة', 'en' => 'Yahia Pharmacy | Medicines & 24/7 Fast Delivery'],
                    'description' => ['ar' => 'اطلب أدويتك ومستحضرات التجميل الأصلية عبر الواتساب ويصلك الطلب حتى باب بيتك في أسرع وقت.', 'en' => 'Order authentic medicines and cosmetics via WhatsApp and get them delivered to your door fast.'],
                ],
                'products' => [
                    'title' => ['ar' => 'المنتجات', 'en' => 'Products'],
                    'description' => ['ar' => 'تصفح الأدوية والفيتامينات ومستحضرات العناية بالبشرة والشعر الأصلية 100%.', 'en' => 'Browse 100% authentic medicines, vitamins, and skin and hair care products.'],
                ],
                'about' => [
                    'title' => ['ar' => 'من نحن', 'en' => 'About Us'],
                    'description' => ['ar' => 'تعرف على صيدلية يحيى ورعايتها الصيدلانية الموثوقة لك ولعائلتك.', 'en' => 'Get to know Yahia Pharmacy and its trusted pharmaceutical care for you and your family.'],
                ],
                'contact' => [
                    'title' => ['ar' => 'تواصل معنا', 'en' => 'Contact Us'],
                    'description' => ['ar' => 'تواصل مع صيادلتنا للاستفسار أو الاستشارة أو طلب الأدوية على مدار الساعة.', 'en' => 'Reach our pharmacists for enquiries, consultations, or medicine orders around the clock.'],
                ],
                'faq' => [
                    'title' => ['ar' => 'الأسئلة الشائعة', 'en' => 'FAQ'],
                    'description' => ['ar' => 'إجابات عن أكثر الأسئلة شيوعاً حول الطلب والتوصيل والدفع.', 'en' => 'Answers to the most common questions about ordering, delivery, and payment.'],
                ],
            ],
        ];
    }

    /**
     * Home-page sections: the marketing copy that used to live in the frontend bundle. Images start empty.
     *
     * @return array<string, array<string, mixed>>
     */
    private function homeValues(): array
    {
        $hero = [
            'badge' => ['ar' => 'صيدلية يحيى .. في خدمتكم 24 ساعة يومياً', 'en' => 'Yahia Pharmacy .. 24/7 At Your Service'],
            'title_line1' => ['ar' => 'صحتك وسلامة عائلتك', 'en' => 'Your Health & Family Well-being'],
            'title_line2' => ['ar' => 'في أيدٍ أمينة مع صيدلية يحيى', 'en' => 'In Safe Hands with Yahia Pharmacy'],
            'subtitle' => [
                'ar' => 'نوفر لك كافة الأدوية، مستحضرات العناية بالبشرة والشعر، والفيتامينات الأصلية 100%. اطلب كل احتياجاتك الطبية مباشرة عبر الواتساب لتصلك حتى باب بيتك فوراً.',
                'en' => 'We provide all medications, skin & hair care products, and 100% authentic vitamins. Order directly via WhatsApp for instant delivery to your doorstep.',
            ],
            'cta_primary_label' => ['ar' => 'أرسل الروشتة واتساب', 'en' => 'Send Prescription via WhatsApp'],
            'cta_secondary_label' => ['ar' => 'استشارة صيدلي', 'en' => 'Consult a Pharmacist'],
            'highlights' => [
                ['icon' => 'electric_moped', 'title' => ['ar' => 'توصيل سريع', 'en' => 'Fast Delivery'], 'subtitle' => ['ar' => 'لباب المنزل', 'en' => 'To Your Door']],
                ['icon' => 'verified', 'title' => ['ar' => 'أدوية أصلية', 'en' => 'Authentic Medicines'], 'subtitle' => ['ar' => 'مرخصة 100%', 'en' => '100% Certified']],
                ['icon' => 'schedule', 'title' => ['ar' => 'خدمة 24/7', 'en' => '24/7 Service'], 'subtitle' => ['ar' => 'طوال الأسبوع', 'en' => 'All Week Long']],
            ],
            'card_title' => ['ar' => 'طلب الروشتة السريع', 'en' => 'Quick Prescription Refill'],
            'card_description' => ['ar' => 'صور الروشتة وهتوصلك أينما كنت', 'en' => 'Snap your prescription & get it delivered'],
            'trusted_value' => '+25,000',
            'trusted_label' => ['ar' => 'عميل يثقون بنا', 'en' => 'Satisfied Customers'],
        ];

        $prescription = [
            'pill' => ['ar' => 'خدمة الروشتة السريعة', 'en' => 'Instant Prescription Service'],
            'title' => ['ar' => 'عندك روشتة طبية أو علاج شهري؟ 📋', 'en' => 'Have a Prescription or Monthly Refill? 📋'],
            'subtitle' => [
                'ar' => 'صور الروشتة أو قائمة الأدوية وابعتها مباشرة على الواتساب لصيدلية يحيى، والصيدلي هيراجع الجرعات ويجهزلك الطلب ويوصله لحد باب بيتك في دقائق!',
                'en' => 'Take a photo of your prescription and send it directly on WhatsApp to Yahia Pharmacy. Our licensed pharmacist will review dosages and deliver your order in minutes!',
            ],
            'checks' => [
                ['text' => ['ar' => 'مراجعة صيدلانية دقيقة', 'en' => 'Accurate Pharmacist Review']],
                ['text' => ['ar' => 'بدائل آمنة عند الطلب', 'en' => 'Safe Alternatives Available']],
                ['text' => ['ar' => 'توصيل سريع ومبرد', 'en' => 'Temperature-Controlled Fast Delivery']],
            ],
            'cta_label' => ['ar' => 'صور وابعت الروشتة واتساب', 'en' => 'Snap & Send via WhatsApp'],
        ];

        $trust = ['items' => [
            ['icon' => 'local_shipping', 'title' => ['ar' => 'توصيل سريع وآمن', 'en' => 'Fast & Safe Delivery'], 'description' => ['ar' => 'نوصل طلباتك وأدويتك في أسرع وقت مع الحفاظ التام على شروط التبريد والسلامة.', 'en' => 'Quick delivery to your doorstep maintaining complete cold-chain and safety standards.']],
            ['icon' => 'verified_user', 'title' => ['ar' => 'أدوية ومستحضرات أصلية 100%', 'en' => '100% Authentic Products'], 'description' => ['ar' => 'جميع المنتجات الطبية ومستحضرات التجميل مضمونة ومصدرها وكلاء معتمدون.', 'en' => 'All medicines, vitamins, and cosmetics are sourced directly from certified authorized agents.']],
            ['icon' => 'support_agent', 'title' => ['ar' => 'صيادلة متخصصون في خدمتك', 'en' => 'Expert Pharmacists at Your Service'], 'description' => ['ar' => 'استشارات مجانية وإرشادات دقيقة حول مواعيد تناول الدواء والجرعات والبدائل.', 'en' => 'Free clinical consultations, accurate dosage instructions, and safe medical alternatives.']],
            ['icon' => 'chat', 'title' => ['ar' => 'طلب فوري ومباشر عبر واتساب', 'en' => 'Direct WhatsApp Ordering'], 'description' => ['ar' => 'تجربة طلب سهلة وسريعة بدون تعقيد، بضغطة زر واحدة فقط لطلبك.', 'en' => 'Frictionless ordering experience in a single click with instant pharmacist response.']],
        ]];

        $about = [
            'pill' => ['ar' => 'من نحن', 'en' => 'About Us'],
            'title' => ['ar' => 'صيدلية يحيى .. رعاية صحية موثوقة في خدمتك دائماً', 'en' => 'Yahia Pharmacy .. Trusted Healthcare Always at Your Service'],
            'subtitle' => ['ar' => 'نحن هنا لنقدم لك ولعائلتك أفضل خدمات الرعاية الصحية والصيدلانية بأعلى معايير الجودة والسرعة.', 'en' => 'We provide you and your family with premier pharmaceutical care meeting the highest safety standards.'],
            'description' => [
                'ar' => 'تأسست صيدلية يحيى لتكون وجهتكم الأولى لكل ما يخص الصحة والجمال. نحرص على توفير كافة الأدوية والمستلزمات الطبية الأصلية 100% ومنتجات العناية بالبشرة والشعر من أفضل الماركات العالمية، مع فريق صيدلي متخصص مستعد للإجابة على جميع استفساراتكم الطبية على مدار الساعة.',
                'en' => 'Yahia Pharmacy is your premier destination for healthcare and wellness. We provide 100% authentic medications, medical supplies, and international personal care products, accompanied by 24/7 licensed pharmacist consultations.',
            ],
            'years_value' => '12+',
            'years_title' => ['ar' => 'سنوات من التميز', 'en' => 'Years of Excellence'],
            'years_subtitle' => ['ar' => 'رعاية صيدلانية معتمدة', 'en' => 'Certified Healthcare'],
            'badge' => ['ar' => 'منتجات أصلية 100%', 'en' => '100% Authentic Products'],
            'cta_label' => ['ar' => 'طلب استشارة صيدلانية مجانية', 'en' => 'Request Free Pharmacist Consultation'],
            'stats' => [
                ['value' => '+10,000', 'label' => ['ar' => 'منتج طبي وتجميلي أصلي', 'en' => 'Authentic Products']],
                ['value' => '+25,000', 'label' => ['ar' => 'عميل سعيد وموثوق', 'en' => 'Satisfied Clients']],
                ['value' => '+12', 'label' => ['ar' => 'سنة خبرة وتميز صيدلاني', 'en' => 'Years Experience']],
                ['value' => '24/7', 'label' => ['ar' => 'خدمة توصيل فورية', 'en' => 'Instant Delivery']],
            ],
            'features' => [
                ['icon' => 'verified', 'title' => ['ar' => 'أدوية ومستحضرات أصلية 100%', 'en' => '100% Authentic Products'], 'description' => ['ar' => 'جميع منتجاتنا مرخصة ومخزنة وفق أحدث معايير السلامة والجودة العالمية.', 'en' => 'All products are certified and stored under strict international cold-chain standards.']],
                ['icon' => 'electric_moped', 'title' => ['ar' => 'توصيل سريع حتى باب المنزل', 'en' => 'Fast Doorstep Delivery'], 'description' => ['ar' => 'فريق توصيل مجهز لحفظ الأدوية ونقلها إليك في أسرع وقت وبأعلى درجات الأمان.', 'en' => 'Specialized delivery team ensuring temperature-safe delivery directly to your door.']],
                ['icon' => 'health_and_safety', 'title' => ['ar' => 'استشارة صيدلانية مجانية', 'en' => 'Free Clinical Consultation'], 'description' => ['ar' => 'صيادلة معتمدون جاهزون لتقديم النصح والإرشادات الطبية عبر الواتساب مباشرة.', 'en' => 'Licensed pharmacists available 24/7 to provide expert medical advice via WhatsApp.']],
                ['icon' => 'document_scanner', 'title' => ['ar' => 'طلب الروشتة بضغطة زر', 'en' => 'One-Click Prescription Order'], 'description' => ['ar' => 'صور روشتتك وأرسلها فوراً عبر الواتساب وسنقوم بتجهيزها وإرسالها فوراً.', 'en' => 'Snap your prescription and send it on WhatsApp for instant preparation and delivery.']],
            ],
        ];

        $categories = [
            'pill' => ['ar' => 'تصفح الأقسام', 'en' => 'Browse categories'],
            'title' => ['ar' => 'أقسام وتصنيفات الصيدلية', 'en' => 'Pharmacy Categories & Departments'],
            'subtitle' => ['ar' => 'تصفح كافة الأقسام الطبية ومستحضرات العناية المصنفة لتسهيل وصولك لما تحتاجه', 'en' => 'Browse all categorized medical and personal care departments to easily find what you need'],
        ];

        $offers = [
            'pill' => ['ar' => 'عروض الأسبوع', 'en' => 'Weekly offers'],
            'title' => ['ar' => 'عروض حصرية', 'en' => 'Exclusive offers'],
            'subtitle' => ['ar' => 'عروض حصرية وتخفيضات أسبوعية لا تفوت على منتجات العناية بالبشرة، المكملات، والأجهزة الطبية', 'en' => 'Weekly exclusive discounts on skincare, vitamins, supplements, and medical devices'],
            'badge' => ['ar' => 'خصومات تصل إلى 35%', 'en' => 'Up to 35% OFF'],
        ];

        $products = [
            'pill' => ['ar' => 'منتجاتنا', 'en' => 'Our products'],
            'title' => ['ar' => 'المنتجات الطبية والعناية اليومية', 'en' => 'Healthcare & Daily Essentials'],
            'subtitle' => ['ar' => 'تشكيلة مختارة بعناية من أفضل المنتجات الطبية ومستحضرات العناية الشخصية الموثوقة', 'en' => 'Handpicked selection of the most trusted medical treatments and personal care essentials'],
            'cta_label' => ['ar' => 'عرض كل المنتجات', 'en' => 'View All Products'],
        ];

        return [
            'categories_section' => StructuredSchema::normalize(SettingDefinitions::catalogSectionSchema(), $categories),
            'offers_section' => StructuredSchema::normalize(SettingDefinitions::catalogSectionSchema(['badge' => ['t', 40]]), $offers),
            'products_section' => StructuredSchema::normalize(SettingDefinitions::catalogSectionSchema(['cta_label' => ['t', 40]]), $products),
            'hero' => StructuredSchema::normalize(SettingDefinitions::heroSchema(), $hero),
            'prescription_banner' => StructuredSchema::normalize(SettingDefinitions::prescriptionSchema(), $prescription),
            'trust_features' => StructuredSchema::normalize(SettingDefinitions::trustSchema(), $trust),
            'about' => StructuredSchema::normalize(SettingDefinitions::aboutSchema(), $about),
        ];
    }
}

<?php

namespace Database\Seeders;

use App\Models\Faq;
use App\Models\FaqCategory;
use Illuminate\Database\Seeder;

/**
 * Realistic FAQ content plus edge-case rows (inactive category, inactive FAQ, trashed FAQ, uncategorized).
 * Rows are matched by their English text and only created when missing: re-seeding never overwrites admin edits.
 */
class FaqSeeder extends Seeder
{
    public function run(): void
    {
        foreach ($this->categories() as $order => $category) {
            $model = FaqCategory::withTrashed()->where('name->en', $category['name']['en'])->first()
                ?? FaqCategory::create([
                    'name' => $category['name'],
                    'is_active' => $category['is_active'] ?? true,
                    'sort_order' => $order + 1,
                ]);

            $this->seedFaqs($category['faqs'], $model->id);
        }

        $this->seedFaqs($this->uncategorized(), null);
    }

    /** @param  list<array{q: array<string, string>, a: array<string, string>, is_active?: bool, trashed?: bool}>  $items */
    private function seedFaqs(array $items, ?int $categoryId): void
    {
        foreach ($items as $order => $item) {
            $faq = Faq::withTrashed()->where('question->en', $item['q']['en'])->first()
                ?? Faq::create([
                    'faq_category_id' => $categoryId,
                    'question' => $item['q'],
                    'answer' => $item['a'],
                    'is_active' => $item['is_active'] ?? true,
                    'sort_order' => $order + 1,
                ]);

            if (($item['trashed'] ?? false) && ! $faq->trashed()) {
                $faq->delete();
            }
        }
    }

    /** @return list<array{name: array<string, string>, is_active?: bool, faqs: list<array<string, mixed>>}> */
    private function categories(): array
    {
        return [
            [
                'name' => ['ar' => 'الطلب والتوصيل', 'en' => 'Ordering & delivery'],
                'faqs' => [
                    ['q' => ['ar' => 'كيف أطلب من الصيدلية؟', 'en' => 'How do I place an order?'], 'a' => ['ar' => 'أضف المنتجات إلى السلة ثم أرسل الطلب عبر واتساب، وسيتواصل معك فريقنا لتأكيده.', 'en' => 'Add products to your cart and send the order through WhatsApp. Our team will contact you to confirm it.']],
                    ['q' => ['ar' => 'كم يستغرق التوصيل؟', 'en' => 'How long does delivery take?'], 'a' => ['ar' => 'عادةً خلال ساعتين داخل المدينة، وخلال يوم إلى يومين للمناطق الأخرى.', 'en' => 'Usually within two hours inside the city, and one to two days for other areas.']],
                    ['q' => ['ar' => 'هل يوجد حد أدنى للطلب؟', 'en' => 'Is there a minimum order?'], 'a' => ['ar' => 'لا يوجد حد أدنى، لكن قد تُضاف رسوم توصيل للطلبات الصغيرة.', 'en' => 'There is no minimum, but small orders may carry a delivery fee.']],
                    ['q' => ['ar' => 'هل يمكنني تعديل الطلب بعد إرساله؟', 'en' => 'Can I change my order after sending it?'], 'a' => ['ar' => 'نعم، قبل خروج الطلب للتوصيل. تواصل معنا على واتساب بأسرع وقت.', 'en' => 'Yes, before it leaves for delivery. Message us on WhatsApp as soon as possible.']],
                ],
            ],
            [
                'name' => ['ar' => 'الأدوية والروشتات', 'en' => 'Medicines & prescriptions'],
                'faqs' => [
                    ['q' => ['ar' => 'هل أحتاج إلى روشتة؟', 'en' => 'Do I need a prescription?'], 'a' => ['ar' => 'الأدوية التي تُصرف بروشتة فقط تتطلب صورة واضحة منها قبل تجهيز الطلب.', 'en' => 'Prescription-only medicines require a clear photo of the prescription before we prepare your order.']],
                    ['q' => ['ar' => 'هل الأدوية أصلية؟', 'en' => 'Are the medicines genuine?'], 'a' => ['ar' => 'نعم، نشتري من الموزعين المعتمدين فقط ونحفظ كل صنف بالطريقة المناسبة له.', 'en' => 'Yes. We buy only from licensed distributors and store every item properly.']],
                    ['q' => ['ar' => 'هل يمكنني سؤال الصيدلي؟', 'en' => 'Can I ask the pharmacist a question?'], 'a' => ['ar' => 'بالطبع، فريقنا الصيدلي متاح للرد على استفساراتك عبر واتساب.', 'en' => 'Of course. Our pharmacist team answers your questions on WhatsApp.']],
                    ['q' => ['ar' => 'ماذا لو كان الدواء غير متوفر؟', 'en' => 'What if a medicine is out of stock?'], 'a' => ['ar' => 'سنقترح عليك بديلًا بنفس المادة الفعالة بعد موافقتك.', 'en' => 'We will suggest an alternative with the same active ingredient, with your approval.']],
                    ['q' => ['ar' => 'هل تبيعون أدوية منتهية الصلاحية؟', 'en' => 'Do you sell expired medicines?'], 'a' => ['ar' => 'أبدًا، نراجع تواريخ الصلاحية بشكل دوري قبل التجهيز.', 'en' => 'Never. We check expiry dates regularly and before every order.']],
                ],
            ],
            [
                'name' => ['ar' => 'الدفع', 'en' => 'Payment'],
                'faqs' => [
                    ['q' => ['ar' => 'ما طرق الدفع المتاحة؟', 'en' => 'Which payment methods are available?'], 'a' => ['ar' => 'الدفع نقدًا عند الاستلام، ويمكن الاتفاق على وسائل أخرى عبر واتساب.', 'en' => 'Cash on delivery, and other methods can be arranged through WhatsApp.']],
                    ['q' => ['ar' => 'هل أدفع قبل التوصيل؟', 'en' => 'Do I pay before delivery?'], 'a' => ['ar' => 'لا، تدفع عند استلام الطلب بعد مراجعته.', 'en' => 'No, you pay when you receive and check your order.']],
                    ['q' => ['ar' => 'هل الأسعار شاملة الضريبة؟', 'en' => 'Are prices tax inclusive?'], 'a' => ['ar' => 'نعم، الأسعار المعروضة نهائية.', 'en' => 'Yes, the prices shown are final.']],
                ],
            ],
            [
                'name' => ['ar' => 'الاستبدال والاسترجاع', 'en' => 'Returns'],
                'faqs' => [
                    ['q' => ['ar' => 'هل يمكنني إرجاع منتج؟', 'en' => 'Can I return a product?'], 'a' => ['ar' => 'يمكن إرجاع المنتجات غير المفتوحة خلال 14 يومًا، باستثناء الأدوية المبردة.', 'en' => 'Unopened products can be returned within 14 days, except refrigerated medicines.']],
                    ['q' => ['ar' => 'استلمت منتجًا تالفًا، ماذا أفعل؟', 'en' => 'I received a damaged product. What now?'], 'a' => ['ar' => 'تواصل معنا فورًا مع صورة للمنتج وسنستبدله دون تكلفة.', 'en' => 'Contact us right away with a photo and we will replace it at no cost.']],
                    ['q' => ['ar' => 'متى أستلم مبلغ الاسترجاع؟', 'en' => 'When do I get my refund?'], 'a' => ['ar' => 'خلال 3 إلى 5 أيام عمل من استلامنا للمنتج.', 'en' => 'Within 3 to 5 business days of us receiving the product.']],
                ],
            ],
            [
                'name' => ['ar' => 'تصنيف قديم', 'en' => 'Legacy topics'],
                'is_active' => false,
                'faqs' => [
                    ['q' => ['ar' => 'سؤال داخل تصنيف غير مفعل', 'en' => 'A question inside an inactive category'], 'a' => ['ar' => 'لا يظهر هذا السؤال للزوار.', 'en' => 'Visitors never see this question.']],
                ],
            ],
        ];
    }

    /** @return list<array<string, mixed>> */
    private function uncategorized(): array
    {
        return [
            ['q' => ['ar' => 'ما ساعات العمل؟', 'en' => 'What are your working hours?'], 'a' => ['ar' => 'نستقبل الطلبات يوميًا على مدار الساعة.', 'en' => 'We take orders every day, around the clock.']],
            ['q' => ['ar' => 'كيف أتواصل معكم؟', 'en' => 'How can I reach you?'], 'a' => ['ar' => 'عبر واتساب أو الهاتف المعروض في صفحة التواصل.', 'en' => 'Through WhatsApp or the phone number on the contact page.']],
            ['q' => ['ar' => 'سؤال غير مفعل', 'en' => 'An inactive question'], 'a' => ['ar' => 'إجابة مخفية.', 'en' => 'A hidden answer.'], 'is_active' => false],
            ['q' => ['ar' => 'سؤال محذوف', 'en' => 'A trashed question'], 'a' => ['ar' => 'إجابة محذوفة.', 'en' => 'A trashed answer.'], 'trashed' => true],
        ];
    }
}

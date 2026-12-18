import { translationPayload } from '@/features/dashboard/settings/api/settings.payload';
import type { TranslationMap } from '@/features/dashboard/settings/api/settings.types';
import type { Faq, FaqBody, FaqCategory, FaqCategoryBody } from '../api/faqs.types';

export interface FaqFormValues {
  /** Select value: a category id, or '' for uncategorized. */
  faq_category_id: string;
  question: TranslationMap;
  answer: TranslationMap;
  is_active: boolean;
}

export const EMPTY_FAQ: FaqFormValues = { faq_category_id: '', question: {}, answer: {}, is_active: true };

export const toFaqValues = (faq: Faq): FaqFormValues => ({
  faq_category_id: faq.faq_category_id === null ? '' : String(faq.faq_category_id),
  question: faq.translations.question,
  answer: faq.translations.answer,
  is_active: faq.is_active,
});

/** Full locale maps always (blank locales included so clearing works). */
export const toFaqPayload = (values: FaqFormValues, codes: readonly string[]): FaqBody => ({
  faq_category_id: values.faq_category_id === '' ? null : Number(values.faq_category_id),
  question: translationPayload(values.question, codes),
  answer: translationPayload(values.answer, codes),
  is_active: values.is_active,
});

/** The record as the update endpoint wants it (question and answer are required), with one flag changed. */
export const faqWithActive = (faq: Faq, isActive: boolean): FaqBody => ({
  faq_category_id: faq.faq_category_id,
  question: faq.translations.question,
  answer: faq.translations.answer,
  is_active: isActive,
});

export interface FaqCategoryFormValues {
  name: TranslationMap;
  is_active: boolean;
}

export const EMPTY_FAQ_CATEGORY: FaqCategoryFormValues = { name: {}, is_active: true };

export const toCategoryValues = (category: FaqCategory): FaqCategoryFormValues => ({
  name: category.translations.name,
  is_active: category.is_active,
});

export const toCategoryPayload = (values: FaqCategoryFormValues, codes: readonly string[]): FaqCategoryBody => ({
  name: translationPayload(values.name, codes),
  is_active: values.is_active,
});

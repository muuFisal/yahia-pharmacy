import React from 'react';
import { useTranslation } from 'react-i18next';
import type { ApiError } from '@/lib/api/errors';
import { Input } from '@/components/ui/Input/Input';
import { LocaleTabs } from '@/features/dashboard/components/LocaleTabs';
import { useLocaleTabs } from '@/features/dashboard/components/useLocaleTabs';
import type { LocaleInfo } from '@/hooks/useActiveLocales';
import type { FaqFormValues } from '../lib/faqForm';

export const ANSWER_MAX = 5000;
export const QUESTION_MAX = 300;
type TextKey = 'question' | 'answer';

interface Props {
  values: FaqFormValues;
  onChange: (key: TextKey, locale: string, value: string) => void;
  locales: readonly LocaleInfo[];
  fieldError: (name: string) => string | undefined;
  /** The failed-submit error object; a new identity means a new failed submit. */
  /** The last failed submit: a new error object makes the tabs jump to the first locale with an error. */
  submitError: ApiError | null;
}

/** One tab per active locale with that locale's question (single line) and answer (plain text, counted). */
export const FaqLocaleFields: React.FC<Props> = ({ values, onChange, locales, fieldError, submitError }) => {
  const { t } = useTranslation('dashboard');
  const errorOf = (key: TextKey, l: LocaleInfo) => fieldError(`${key}.${l.code}`) ?? (l.isDefault ? fieldError(key) : undefined);
  const hasError = (l: LocaleInfo) => errorOf('question', l) !== undefined || errorOf('answer', l) !== undefined;
  const { locale, setActive } = useLocaleTabs(locales, submitError, hasError);
  const question = values.question[locale.code] ?? '';
  const answer = values.answer[locale.code] ?? '';

  return (
    <div className="flex flex-col gap-4">
      <LocaleTabs locales={locales} active={locale.code} onChange={setActive} hasError={hasError} label={t('content.faqs.localeTabs')}>
      <Input
        key={`question-${locale.code}`}
        label={`${t('content.faqs.form.question')} (${locale.nativeName})`}
        dir={locale.direction}
        maxLength={QUESTION_MAX}
        value={question}
        onChange={(e) => onChange('question', locale.code, e.target.value)}
        error={errorOf('question', locale)}
        required={locale.isDefault}
      />
      <div className="flex flex-col gap-1.5">
        <Input
          key={`answer-${locale.code}`}
          label={`${t('content.faqs.form.answer')} (${locale.nativeName})`}
          dir={locale.direction}
          value={answer}
          maxLength={ANSWER_MAX}
          onChange={(e) => onChange('answer', locale.code, e.target.value)}
          error={errorOf('answer', locale)}
          required={locale.isDefault}
          textarea
          rows={7}
        />
        <p className="text-xs text-on-surface-variant" dir="ltr">
          <span aria-live="polite">{t('content.faqs.form.counter', { count: answer.length, max: ANSWER_MAX })}</span>
          {' · '}
          {t('content.faqs.form.plainTextHint')}
        </p>
      </div>
      </LocaleTabs>
    </div>
  );
};

export default FaqLocaleFields;

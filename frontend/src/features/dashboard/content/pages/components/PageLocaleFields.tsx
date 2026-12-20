import type { ApiError } from '@/lib/api/errors';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Input } from '@/components/ui/Input/Input';
import { RichTextEditor } from '@/components/ui/RichTextEditor/RichTextEditor';
import type { LocaleInfo } from '@/hooks/useActiveLocales';
import type { PageFormValues } from '../lib/pageForm';
import { PageSeoPreview } from './PageSeoPreview';

type TextKey = 'title' | 'content' | 'meta_title' | 'meta_description';

interface Props {
  values: PageFormValues;
  onChange: (key: TextKey, locale: string, value: string) => void;
  locales: readonly LocaleInfo[];
  fieldError: (name: string) => string | undefined;
  previewPath: string;
  /** The failed-submit error object; a new identity means a new failed submit. */
  /** The last failed submit: a new error object makes the tabs jump to the first locale with an error. */
  submitError: ApiError | null;
  /** Admin SEO `title_template` per locale (null when the viewer cannot read it). */
  titleTemplates: Record<string, string> | null;
}

const KEYS: TextKey[] = ['title', 'content', 'meta_title', 'meta_description'];

/** One tab per active locale holding that locale's title, body and SEO fields, plus the live snippet. */
export const PageLocaleFields: React.FC<Props> = ({ values, onChange, locales, fieldError, previewPath, submitError, titleTemplates }) => {
  const { t } = useTranslation('dashboard');
  const defaultCode = (locales.find((l) => l.isDefault) ?? locales[0]).code;
  const [active, setActive] = useState(defaultCode);
  const errorOf = (key: TextKey, locale: LocaleInfo) =>
    fieldError(`${key}.${locale.code}`) ?? (locale.isDefault ? fieldError(key) : undefined);
  const hasError = (locale: LocaleInfo) => KEYS.some((key) => errorOf(key, locale) !== undefined);
  const firstFailing = locales.find(hasError)?.code;

  // Every failed submit (a new error object) jumps to the first locale tab holding an error.
  const [seenError, setSeenError] = useState(submitError);
  if (seenError !== submitError) {
    setSeenError(submitError);
    if (submitError && firstFailing) setActive(firstFailing);
  }

  const locale = locales.find((l) => l.code === active) ?? locales[0];
  const code = locale.code;
  const text = (key: TextKey) => values[key][code] ?? '';

  return (
    <div className="flex flex-col gap-4">
      <div role="tablist" aria-label={t('content.pages.localeTabs')} className="flex flex-wrap gap-2">
        {locales.map((l) => (
          <button
            key={l.code}
            type="button"
            role="tab"
            aria-selected={l.code === code}
            onClick={() => setActive(l.code)}
            className={`rounded-full border px-4 py-1.5 text-sm font-semibold transition-colors ${
              l.code === code ? 'border-primary bg-primary/10 text-primary' : 'border-outline-variant/30 text-on-surface-variant'
            } ${hasError(l) ? 'border-error text-error' : ''}`}
          >
            {l.nativeName}
          </button>
        ))}
      </div>
      <Input
        key={`title-${code}`}
        label={`${t('content.pages.form.title')} (${locale.nativeName})`}
        dir={locale.direction}
        value={text('title')}
        onChange={(e) => onChange('title', code, e.target.value)}
        error={errorOf('title', locale)}
        required={locale.isDefault}
      />
      <RichTextEditor
        key={`content-${code}`}
        label={`${t('content.pages.form.content')} (${locale.nativeName})`}
        dir={locale.direction}
        value={text('content')}
        onChange={(v) => onChange('content', code, v)}
        error={errorOf('content', locale)}
      />
      <div className="flex flex-col gap-1.5">
        <Input
          key={`meta-title-${code}`}
          label={`${t('content.pages.form.metaTitle')} (${locale.nativeName})`}
          dir={locale.direction}
          value={text('meta_title')}
          onChange={(e) => onChange('meta_title', code, e.target.value)}
          error={errorOf('meta_title', locale)}
        />
        <p className="text-xs text-on-surface-variant">{t('content.pages.form.metaTitleHint')}</p>
      </div>
      <Input
        key={`meta-description-${code}`}
        label={`${t('content.pages.form.metaDescription')} (${locale.nativeName})`}
        dir={locale.direction}
        value={text('meta_description')}
        onChange={(e) => onChange('meta_description', code, e.target.value)}
        error={errorOf('meta_description', locale)}
        textarea
        rows={3}
      />
      <PageSeoPreview
        pageTitle={text('title')}
        localeTemplate={titleTemplates?.[code]}
        metaTitle={text('meta_title')}
        metaDescription={text('meta_description')}
        contentHtml={text('content')}
        path={previewPath}
        dir={locale.direction}
      />
    </div>
  );
};

export default PageLocaleFields;

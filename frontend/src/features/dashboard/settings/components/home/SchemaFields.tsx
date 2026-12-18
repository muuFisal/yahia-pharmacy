import React from 'react';
import { useTranslation } from 'react-i18next';
import { Input } from '@/components/ui/Input/Input';
import type { LocaleInfo } from '@/hooks/useActiveLocales';
import { isMap, isRecord, normalizeFields, type SectionSchema } from '../../api/home.schema';
import { IconField } from '../IconField';
import { RepeaterField } from '../RepeaterField';
import { TranslatableField } from '../TranslatableField';

type Values = Record<string, unknown>;

/** Translatable fields allowing at least this many characters get a multi-line input. */
const TEXTAREA_MIN_MAX = 120;

interface SchemaFieldsProps {
  schema: SectionSchema;
  value: Values;
  onChange: (value: Values) => void;
  /** API path of this object (`hero`, `hero.highlights.0`); 422 keys are `{path}.{field}[.{locale}]`. */
  path: string;
  /** Translation key of a field's label. */
  labelKey: (field: string) => string;
  locales: readonly LocaleInfo[];
  fieldError: (name: string) => string | undefined;
}

/** Renders a structured section from its schema: one control per field, repeaters for lists (recursive). */
export const SchemaFields: React.FC<SchemaFieldsProps> = ({ schema, value, onChange, path, labelKey, locales, fieldError }) => {
  const { t } = useTranslation('dashboard');
  const set = (field: string, next: unknown) => onChange({ ...value, [field]: next });

  return (
    <>
      {Object.entries(schema).map(([field, spec]) => {
        const name = `${path}.${field}`;
        const label = t(labelKey(field));
        const current = value[field];
        if (spec.kind === 't') {
          return (
            <TranslatableField key={field} label={label} name={name} value={isMap(current) ? current : {}} locales={locales}
              fieldError={fieldError} textarea={spec.max >= TEXTAREA_MIN_MAX} maxLength={spec.max} onChange={(next) => set(field, next)} />
          );
        }
        if (spec.kind === 's') {
          return (
            <Input key={field} label={label} dir="ltr" maxLength={spec.max} value={typeof current === 'string' ? current : ''}
              error={fieldError(name)} onChange={(e) => set(field, e.target.value)} />
          );
        }
        if (spec.kind === 'icon') {
          return <IconField key={field} label={label} value={typeof current === 'string' ? current : ''} error={fieldError(name)}
            onChange={(next) => set(field, next)} />;
        }
        const items = Array.isArray(current) ? current.filter(isRecord) : [];
        return (
          <RepeaterField<Values> key={field} label={label} items={items} maxItems={spec.max} error={fieldError(name)}
            newItem={() => normalizeFields(spec.fields, {})} onChange={(next) => set(field, next)}
            renderItem={(item, index, update) => (
              <div className="flex flex-col gap-3">
                <SchemaFields schema={spec.fields} value={item} onChange={update} path={`${name}.${index}`}
                  labelKey={(sub) => `settings.home.item.${sub}`} locales={locales} fieldError={fieldError} />
              </div>
            )} />
        );
      })}
    </>
  );
};

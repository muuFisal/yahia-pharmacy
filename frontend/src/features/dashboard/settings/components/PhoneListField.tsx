import React from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button/Button';
import { Input } from '@/components/ui/Input/Input';

interface PhoneListFieldProps {
  label: string;
  /** API field name (`phones`); item errors arrive as `phones.{index}`. */
  name: string;
  value: string[];
  onChange: (value: string[]) => void;
  max: number;
  fieldError: (name: string) => string | undefined;
}

/** A small editable list of phone numbers (add / remove / edit). */
export const PhoneListField: React.FC<PhoneListFieldProps> = ({ label, name, value, onChange, max, fieldError }) => {
  const { t } = useTranslation('dashboard');
  const update = (index: number, next: string) => onChange(value.map((item, i) => (i === index ? next : item)));
  return (
    <div className="flex flex-col gap-3">
      {value.map((phone, index) => {
        const removeLabel = `${t('settings.contact.removePhone')} ${index + 1}`;
        return (
        <div key={index} className="flex items-start gap-2">
          <Input
            label={`${label} ${index + 1}`}
            dir="ltr"
            inputMode="tel"
            value={phone}
            onChange={(e) => update(index, e.target.value)}
            error={fieldError(`${name}.${index}`)}
          />
          <Button
            type="button"
            variant="outline"
            className="mt-7 shrink-0"
            aria-label={removeLabel}
            onClick={() => onChange(value.filter((_, i) => i !== index))}
          >
            <span aria-hidden="true" className="material-symbols-outlined">delete</span>
          </Button>
        </div>
        );
      })}
      {fieldError(name) && <span role="alert" className="text-caption font-caption text-error">{fieldError(name)}</span>}
      {value.length < max && (
        <div>
          <Button type="button" variant="outline" onClick={() => onChange([...value, ''])}>
            {t('settings.contact.addPhone')}
          </Button>
        </div>
      )}
    </div>
  );
};

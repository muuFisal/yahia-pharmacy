import React from 'react'
import { useTranslation } from 'react-i18next'
import { Input } from '@/components/ui/Input/Input'
import type { CustomerDetails } from '../api/orders.types'
import type { CheckoutField } from '@/lib/orders/customerValidation'

export interface CheckoutFormProps {
  values: CustomerDetails
  /** Already translated, per field. */
  errors: Partial<Record<CheckoutField, string>>
  onChange: (field: CheckoutField, value: string) => void
  disabled?: boolean
}

/** The customer's details. Validation lives in the page; this renders the controlled fields and their messages. */
export const CheckoutForm: React.FC<CheckoutFormProps> = ({ values, errors, onChange, disabled }) => {
  const { t } = useTranslation('cart')
  return (
    <fieldset disabled={disabled} className="flex flex-col gap-4 min-w-0">
      <Input
        label={t('form.name')}
        value={values.name}
        onChange={(e) => onChange('name', e.target.value)}
        placeholder={t('form.namePlaceholder')}
        autoComplete="name"
        maxLength={120}
        error={errors.name}
        aria-invalid={Boolean(errors.name)}
      />
      <Input
        label={t('form.phone')}
        type="tel"
        inputMode="tel"
        dir="ltr"
        className="text-start"
        value={values.phone}
        onChange={(e) => onChange('phone', e.target.value)}
        placeholder={t('form.phonePlaceholder')}
        autoComplete="tel"
        maxLength={30}
        error={errors.phone}
        aria-invalid={Boolean(errors.phone)}
      />
      <Input
        label={t('form.address')}
        textarea
        rows={3}
        value={values.address}
        onChange={(e) => onChange('address', e.target.value)}
        placeholder={t('form.addressPlaceholder')}
        autoComplete="street-address"
        maxLength={500}
        error={errors.address}
        aria-invalid={Boolean(errors.address)}
      />
      <Input
        label={t('form.notes')}
        textarea
        rows={2}
        value={values.notes}
        onChange={(e) => onChange('notes', e.target.value)}
        placeholder={t('form.notesPlaceholder')}
        maxLength={1000}
        error={errors.notes}
        aria-invalid={Boolean(errors.notes)}
      />
    </fieldset>
  )
}

export default CheckoutForm

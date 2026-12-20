import { isEgyptianMobile } from '@/lib/egyptPhone'

/** The backend rejects anything that looks like markup in these fields. */
const HAS_MARKUP = /<[^>]*>/

export interface CustomerDetails {
  name: string
  phone: string
  address: string
  notes: string
}

export type CheckoutField = keyof CustomerDetails
export type CheckoutErrorKey =
  | 'nameRequired' | 'nameLength' | 'phoneInvalid' | 'addressRequired' | 'addressLength' | 'notesLength' | 'plainText'
export type CheckoutErrors = Partial<Record<CheckoutField, CheckoutErrorKey>>

export function validateCheckout(values: CustomerDetails): CheckoutErrors {
  const errors: CheckoutErrors = {}
  const name = values.name.trim()
  const address = values.address.trim()
  const notes = values.notes.trim()

  if (name === '') errors.name = 'nameRequired'
  else if (name.length < 2 || name.length > 120) errors.name = 'nameLength'
  else if (HAS_MARKUP.test(name)) errors.name = 'plainText'

  if (!isEgyptianMobile(values.phone)) errors.phone = 'phoneInvalid'

  if (address === '') errors.address = 'addressRequired'
  else if (address.length < 5 || address.length > 500) errors.address = 'addressLength'
  else if (HAS_MARKUP.test(address)) errors.address = 'plainText'

  if (notes.length > 1000) errors.notes = 'notesLength'
  else if (HAS_MARKUP.test(notes)) errors.notes = 'plainText'

  return errors
}

import React from 'react'

export interface OrdersDisabledNoticeProps {
  message: string
}

/** Ordering is switched off (by the pharmacy's setting or by the server's answer). The cart itself stays usable. */
export const OrdersDisabledNotice: React.FC<OrdersDisabledNoticeProps> = ({ message }) => (
  <div data-testid="orders-disabled-notice" role="alert" className="rounded-2xl border border-error bg-error/10 p-4">
    <p className="text-sm font-semibold text-error">{message}</p>
  </div>
)

export default OrdersDisabledNotice

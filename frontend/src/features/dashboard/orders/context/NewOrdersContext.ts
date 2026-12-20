import { createContext, useContext } from 'react';

export interface NewOrdersContextValue {
  /** Orders still in `new`; 0 until the first poll answers or when the admin may not list orders. */
  count: number;
  /** Increments each time the count goes up (never on the first load); lists use it to reload. */
  arrivals: number;
}

export const NewOrdersContext = createContext<NewOrdersContextValue>({ count: 0, arrivals: 0 });

export const useNewOrders = (): NewOrdersContextValue => useContext(NewOrdersContext);

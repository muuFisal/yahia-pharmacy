import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useToast } from '@/hooks/useToast';
import { ordersApi } from '../api/orders.api';
import { armChimeOnGesture, chime, isChimeMuted } from '../lib/chime';

export const NEW_ORDERS_POLL_MS = 30_000;
const ORDERS_PATH = '/admin/dashboard/orders';

/**
 * Polls `GET /admin/orders/new-count` every 30 s while the tab is visible, and once more as soon
 * as it becomes visible again. When the count goes UP (never on the first load) it shows a toast
 * with a link to the list and plays the chime unless the admin muted it.
 *
 * Mount it once (dashboard layout) and pass `enabled = hasPermission(orders.orders.list)`.
 */
export function useNewOrdersPoller(enabled: boolean): { count: number; arrivals: number } {
  const { t } = useTranslation('dashboard');
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [count, setCount] = useState(0);
  const [arrivals, setArrivals] = useState(0);
  const previous = useRef<number | null>(null);
  const announce = useRef<() => void>(() => {});

  useEffect(() => {
    announce.current = () => {
      showToast(t('orders.alert.title'), 'info', { label: t('orders.alert.view'), onClick: () => navigate(ORDERS_PATH) });
      if (!isChimeMuted()) chime();
    };
  });

  useEffect(() => {
    if (!enabled) return;
    armChimeOnGesture();
    let alive = true;
    let controller: AbortController | null = null;

    const poll = async () => {
      if (document.visibilityState !== 'visible') return;
      controller?.abort();
      const current = new AbortController();
      controller = current;
      try {
        const next = await ordersApi.newCount(current.signal);
        if (!alive || current.signal.aborted) return;
        const before = previous.current;
        previous.current = next;
        setCount(next);
        if (before !== null && next > before) {
          setArrivals((n) => n + 1);
          announce.current();
        }
      } catch {
        /* offline or a 5xx: keep the last count and try again on the next tick */
      }
    };

    // The interval only exists while the tab is visible: a hidden tab keeps no timer ticking.
    let timer: ReturnType<typeof setInterval> | null = null;
    const start = () => {
      if (timer === null) timer = setInterval(() => void poll(), NEW_ORDERS_POLL_MS);
    };
    const stop = () => {
      if (timer !== null) clearInterval(timer);
      timer = null;
    };

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        void poll();
        start();
      } else {
        stop();
      }
    };

    void poll();
    if (document.visibilityState === 'visible') start();
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      alive = false;
      stop();
      document.removeEventListener('visibilitychange', onVisibility);
      controller?.abort();
    };
  }, [enabled]);

  return { count: enabled ? count : 0, arrivals };
}

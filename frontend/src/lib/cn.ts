import { clsx, type ClassValue } from 'clsx';
import { extendTailwindMerge } from 'tailwind-merge';

/**
 * Custom `--text-*` keys from the `@theme` block in globals.css. Without them tailwind-merge
 * would read `text-icon-md` as a text color and drop it next to `text-primary`.
 */
const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      text: [
        '2xs',
        '3xs',
        'icon-2xs',
        'icon-xs',
        'icon-sm',
        'icon-md',
        'icon-lg',
        'icon-xl',
        'icon-2xl',
        'icon-3xl',
        'icon-4xl',
        'display-code',
      ],
    },
  },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

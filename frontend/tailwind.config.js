import {
  ALPHA_CAPABLE_COLORS,
  DESIGN_TOKENS,
  SOCIAL_COLORS,
  colorKebab,
} from './src/theme/tokens.ts';

/**
 * Every color token becomes `var(--color-<kebab>)` (values in the generated
 * src/theme/tokens.css). Pre-existing tokens stay plain `var()` so their current
 * rendering is unchanged; the new status/accent/social keys are alpha-capable
 * (`bg-success-accent/10`).
 */
const colors = Object.fromEntries(
  Object.keys(DESIGN_TOKENS.colors.light).map((key) => {
    const kebab = colorKebab(key);
    const name = SOCIAL_COLORS.includes(key) ? `social-${kebab}` : kebab;
    const value = ALPHA_CAPABLE_COLORS.includes(key)
      ? `color-mix(in srgb, var(--color-${kebab}) calc(<alpha-value> * 100%), transparent)`
      : `var(--color-${kebab})`;
    return [name, value];
  }),
);

/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors,
      fontSize: {
        // Font-size only (no line-height), same output as the former text-[Npx] arbitrary values.
        '2xs': '0.6875rem',
        '3xs': '0.625rem',
        'icon-2xs': '0.875rem',
        'icon-xs': '0.9375rem',
        'icon-sm': '1rem',
        'icon-md': '1.125rem',
        'icon-lg': '1.25rem',
        'icon-xl': '1.375rem',
        'icon-2xl': '1.5rem',
        'icon-3xl': '1.625rem',
        'icon-4xl': '2rem',
        'display-code': '7.5rem',
      },
      borderRadius: {
        DEFAULT: 'var(--radius-default)',
        lg: 'var(--radius-lg)',
        xl: 'var(--radius-xl)',
        '2xl': 'var(--radius-2xl)',
        full: '9999px',
      },
      spacing: {
        'margin-mobile': 'var(--spacing-margin-mobile)',
        'margin-desktop': 'var(--spacing-margin-desktop)',
        'sidebar-width': 'var(--spacing-sidebar-width)',
        gutter: 'var(--spacing-gutter)',
        unit: 'var(--spacing-unit)',
        'container-max': 'var(--spacing-container-max)',
      },
      fontFamily: {
        primary: 'var(--font-primary)',
        secondary: 'var(--font-secondary)',
      },
    },
  },
  plugins: [],
}

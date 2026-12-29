// Copyright (c) 2025-2026 Krushna Parmar. All rights reserved. Not open source: see LICENSE.md.
// No copying, no reuse and no AI training without written permission. SPDX-License-Identifier: LicenseRef-Neura
/** @type {import('tailwindcss').Config} */

/** A theme variable that still accepts Tailwind's /opacity modifier. */
const token = (value) => ({ opacityValue }) =>
  opacityValue === undefined
    ? value
    : `color-mix(in srgb, ${value} calc(${opacityValue} * 100%), transparent)`;

const tokens = (names) =>
  Object.fromEntries(
    Object.entries(names).map(([name, value]) => [name, token(`var(--${value})`)])
  );

export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        ...tokens({
          paper: 'color-paper',
          chrome: 'color-chrome',
          raised: 'color-raised',
          sunken: 'color-sunken',
          'paper-raised': 'color-raised',
          'paper-sunken': 'color-sunken',
          ink: 'color-ink',
          'ink-2': 'color-ink-2',
          'ink-muted': 'color-ink-muted',
          'ink-faint': 'color-ink-faint',
          rule: 'color-rule',
          'rule-soft': 'color-rule-soft',
          brand: 'color-accent',
          'brand-hover': 'color-accent-hover',
          'brand-wash': 'color-accent-wash',
          'brand-edge': 'color-accent-edge',
          'on-brand': 'color-on-accent',
          'on-poster': 'color-on-poster',
          danger: 'color-danger',
          'on-danger': 'color-on-danger',
          warn: 'color-warn',
          success: 'color-success',

          background: 'background',
          foreground: 'foreground',
          card: 'card',
          'card-foreground': 'card-foreground',
          popover: 'popover',
          'popover-foreground': 'popover-foreground',
          primary: 'primary',
          'primary-foreground': 'primary-foreground',
          secondary: 'secondary',
          'secondary-foreground': 'secondary-foreground',
          muted: 'muted',
          'muted-foreground': 'muted-foreground',
          accent: 'accent',
          'accent-foreground': 'accent-foreground',
          destructive: 'destructive',
          'destructive-foreground': 'destructive-foreground',
          border: 'border',
          input: 'input',
          ring: 'ring',
        }),
      },
      fontFamily: {
        sans: 'var(--font-body)',
        display: 'var(--font-body)',
        mono: 'var(--font-mono)',
      },
      borderRadius: {
        pill: 'var(--radius-pill)',
        sm: 'var(--radius-sm)',
        md: 'var(--radius-md)',
        lg: 'var(--radius-lg)',
      },
      boxShadow: {
        sm: 'var(--shadow-sm)',
        md: 'var(--shadow-md)',
        lg: 'var(--shadow-lg)',
      },
      transitionTimingFunction: {
        'out-soft': 'var(--ease-out)',
      },
    },
  },
  plugins: [],
}

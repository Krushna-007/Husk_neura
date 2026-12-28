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

/* Older components follow one convention: low zinc numbers are text, high
 * numbers are surfaces. Mapping the ramp to tokens themes them all at once. */
const neutral = tokens({
  50: 'color-raised',
  100: 'color-ink',
  200: 'color-ink',
  300: 'color-ink-2',
  400: 'color-ink-muted',
  500: 'color-ink-faint',
  600: 'color-ink-faint',
  700: 'color-rule',
  800: 'color-rule-soft',
  900: 'color-chrome',
  950: 'color-raised',
});

/* The same for hues: 50 to 400 are tints of the panel, 500 up are readable text. */
const hue = (color) => {
  const tint = (share) => token(`color-mix(in oklab, ${color} ${share}%, var(--color-chrome))`);
  const text = token(`color-mix(in oklab, ${color} 82%, var(--color-ink))`);
  return {
    50: tint(14), 100: tint(20), 200: tint(32), 300: tint(42), 400: tint(65),
    500: text, 600: text, 700: text, 800: text, 900: text,
  };
};

export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        zinc: neutral,
        gray: neutral,
        neutral,
        red: hue('var(--color-danger)'),
        orange: hue('var(--heat-3)'),
        amber: hue('var(--color-warn)'),
        yellow: hue('var(--color-warn)'),
        green: hue('var(--color-success)'),
        emerald: hue('var(--color-success)'),
        teal: hue('var(--color-success)'),
        cyan: hue('var(--heat-4)'),
        blue: hue('var(--code-keyword)'),
        indigo: hue('var(--code-keyword)'),
        purple: hue('var(--heat-2)'),
        rose: hue('var(--heat-2)'),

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
          danger: 'color-danger',
          'on-danger': 'color-on-danger',
          warn: 'color-warn',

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

/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#fdf8ec',
          100: '#faedcd',
          200: '#f4d99b',
          300: '#edc163',
          400: '#e8ad35',
          500: '#e7a008',
          600: '#b87b05',
          700: '#8f5e03',
          800: '#6f4902',
          900: '#4d3201',
          950: '#2e1e02',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'Segoe UI', 'Roboto', 'sans-serif'],
        mono: ['ui-monospace', 'SFMono-Regular', 'Consolas', 'monospace'],
      },
      minHeight: { touch: '44px' },
      minWidth: { touch: '44px' },
    },
  },
  plugins: [],
};

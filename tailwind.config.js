/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  content: [
    './app/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        obsidian: {
          950: '#090B0E',
          900: '#101318',
          850: '#141820',
          800: '#191E28',
          700: '#242B38',
        },
        gold: {
          DEFAULT: '#FFD700',
          50: '#FFFBEB',
          100: '#FEF3C7',
          300: '#FDE047',
          400: '#FFD700',
          500: '#F5B800',
          600: '#FFA500',
          700: '#D97706',
          800: '#92400E',
        },
        profit: {
          DEFAULT: '#10B981',
          bright: '#22C55E',
          muted: '#064E3B',
        },
        loss: {
          DEFAULT: '#EF4444',
          bright: '#F43F5E',
          muted: '#7F1D1D',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      borderColor: {
        hairline: 'rgba(255, 255, 255, 0.08)',
      },
    },
  },
  plugins: [],
};

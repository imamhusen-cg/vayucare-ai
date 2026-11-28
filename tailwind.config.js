/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    screens: {
      xs: '360px',
      sm: '640px',
      md: '768px',
      lg: '1024px',
      xl: '1280px',
    },
    extend: {
      colors: {
        ink: {
          950: '#0B0D10', // Canvas background
          900: '#14171C', // Surface level 1
          850: '#1C2027', // Surface level 2
          800: '#1C2027', // Alias for level 2 inputs/buttons
          750: '#242933',
          700: '#2A303C', // Thin hairline border
          600: '#374151',
          500: '#9CA3AF', // ≥ 4.5:1 muted/caption gray
          400: '#9CA3AF', // Secondary caption text (6.5:1 on #14171C)
          300: '#D1D5DB',
          200: '#E5E7EB',
          100: '#F9FAFB', // Primary crisp text
        },
        accent: {
          DEFAULT: '#0369a1', // Primary blue accent (buttons/fills with white text: 5.94:1)
          hover: '#0284c7',
          ink: '#38bdf8', // High-contrast blue text/icons on dark surfaces (9.5:1)
          muted: '#075985',
        },
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'system-ui', '-apple-system', 'sans-serif'],
      },
      fontSize: {
        display: ['3.25rem', { lineHeight: '1', letterSpacing: '-0.03em' }],
        body: ['0.9375rem', { lineHeight: '1.5' }],
        caption: ['0.75rem', { lineHeight: '1.4' }],
      },
    },
  },
  plugins: [],
};

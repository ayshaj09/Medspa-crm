/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        champagne: {
          50: '#FEFDFB',
          100: '#F9F6F0',
          200: '#F3EEE3',
          300: '#EAE1CF',
          400: '#DED0B3',
        },
        ink: {
          DEFAULT: '#1A1A1A',
          600: '#3F3F3F',
          400: '#6B6B6B',
          300: '#94908A',
        },
        rosegold: {
          50: '#FBF1EE',
          100: '#F5DED8',
          300: '#E3B3A8',
          500: '#C98A79',
          600: '#B76E79',
          700: '#9C5A63',
        },
        sage: {
          50: '#EEF5EF',
          100: '#D9EBDD',
          500: '#3F8F5F',
          600: '#2F6F52',
        },
      },
      fontFamily: {
        serif: ['"Cormorant Garamond"', 'ui-serif', 'Georgia', 'serif'],
        sans: ['"Plus Jakarta Sans"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        glass: '0 8px 32px 0 rgba(26,26,26,0.06)',
        soft: '0 2px 12px 0 rgba(26,26,26,0.05)',
      },
      keyframes: {
        'fade-in': {
          '0%': { opacity: '0', transform: 'translateY(4px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        'slide-in-right': {
          '0%': { transform: 'translateX(24px)', opacity: '0' },
          '100%': { transform: 'translateX(0)', opacity: '1' },
        },
      },
      animation: {
        'fade-in': 'fade-in 0.2s ease-out',
        'slide-in-right': 'slide-in-right 0.25s ease-out',
      },
    },
  },
  plugins: [],
};

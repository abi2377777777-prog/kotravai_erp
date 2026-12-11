/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Inter"', '"Noto Sans Tamil"', 'system-ui', 'sans-serif'],
      },
      colors: {
        earth: {
          cream: '#FAF7F2',
          sand: '#F3ECE1',
          charcoal: '#151210',
          clayDark: '#1F1A17',
          terracotta: '#C85A32',
          terracottaDark: '#A84420',
          indigo: '#37498A',
          turmeric: '#D99B16',
          forest: '#2E6F40',
          wood: '#7A4E2D',
        },
      },
      boxShadow: {
        soft: '0 10px 30px -10px rgba(45, 30, 18, 0.10)',
        glow: '0 12px 32px -8px rgba(200, 90, 50, 0.28)',
      },
    },
  },
  plugins: [],
};

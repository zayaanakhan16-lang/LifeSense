/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        cream: '#FAF7F0',
        surface: '#FFFFFF',
        hairline: '#EDE7DA',
        navy: { DEFAULT: '#0B2C59', 700: '#123a6f' },
        med: { DEFAULT: '#1478E8', hover: '#0F62C4', tint: '#EAF3FF' },
        gold: '#F7C233',
        muted: '#5B6B82',
        success: '#0E8F4D',
        warn: '#B45309',
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'Helvetica Neue', 'Arial', 'sans-serif'],
      },
      boxShadow: {
        float: '0 8px 30px rgba(11,44,89,0.10), 0 2px 8px rgba(11,44,89,0.06)',
        pill: '0 2px 10px rgba(11,44,89,0.08)',
      },
      borderRadius: { '4xl': '2rem' },
    },
  },
  plugins: [],
};

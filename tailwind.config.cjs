/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./index.html', './js/**/*.js', './data/**/*.js'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        creme: { DEFAULT: '#FAF7F2', 100: '#F8F6F0', 200: '#F1EDE4' },
        navy: { DEFAULT: '#131B3A', 900: '#0F172A', 950: '#0A0F24', 800: '#1B2550', 700: '#26336B' },
        sol: { DEFAULT: '#FFC633', soft: '#FFF4CC' },
        menta: { DEFAULT: '#5EEAD4', soft: '#DDFBF4' },
        salmao: { DEFAULT: '#FBB3A3', soft: '#FFE9E3' },
        lavanda: { DEFAULT: '#C4B5FD', soft: '#EEE9FF' },
        coral: { DEFAULT: '#FF6B57', soft: '#FFE3DE' },
        ceu: { DEFAULT: '#93C5FD', soft: '#E3EFFF' },
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', 'sans-serif'],
        display: ['Poppins', '"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', '"Fira Code"', 'ui-monospace', 'monospace'],
      },
      boxShadow: {
        soft: '0 1px 2px rgba(19,27,58,.04), 0 8px 24px -12px rgba(19,27,58,.18)',
        lift: '0 2px 4px rgba(19,27,58,.06), 0 18px 40px -18px rgba(19,27,58,.35)',
      },
    },
  },
  plugins: [],
};

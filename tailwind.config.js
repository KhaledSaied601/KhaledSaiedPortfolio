/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#0b1030',
        paper: '#eef0f8',
        steel: '#ff8a3d',
        mep: '#4cc3ff',
        clash: '#ff4d5e',
        violet: '#a78bfa',
      },
      fontFamily: {
        display: ['"Big Shoulders Display"', '"Barlow Condensed"', '"Arial Narrow"', 'sans-serif'],
        sans: ['"Instrument Sans"', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
      },
    },
  },
  plugins: [],
}

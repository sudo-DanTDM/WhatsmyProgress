/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        display: ['Manrope', 'system-ui', 'sans-serif'],
        sans: ['DM Sans', 'system-ui', 'sans-serif'],
      },
      colors: {
        ink: '#182721',
        muted: '#52645c',
        canvas: '#f5f7f4',
        line: '#dce5de',
        accent: '#1b563f',
        'accent-soft': '#e8f1ea',
      },
    },
  },
  plugins: [],
};

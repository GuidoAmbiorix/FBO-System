/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './src/renderer/src/**/*.{js,ts,jsx,tsx}',
    './src/renderer/index.html',
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'IBM Plex Mono', 'monospace'],
      },
      colors: {
        bg: '#070C18',
        surface: {
          DEFAULT: '#0D1525',
          2: '#111C30',
          hover: '#162035',
        },
      },
    },
  },
  plugins: [],
}

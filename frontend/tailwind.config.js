/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: '#0a0a0c',
        surface: '#111114',
        border: '#1f1f24',
        muted: '#7a7a85',
        text: '#e7e7ea',
        accent: '#7c5cff',
        accent2: '#22d3ee',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'PingFang SC', 'Microsoft YaHei', 'sans-serif'],
      },
    },
  },
  plugins: [],
};

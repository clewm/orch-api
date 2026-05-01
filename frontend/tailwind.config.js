/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        bg: '#0a0a0c',
        'bg-light': '#f5f5f7',
        surface: '#111114',
        'surface-light': '#ffffff',
        border: '#1f1f24',
        'border-light': '#e5e5ea',
        muted: '#7a7a85',
        'muted-light': '#6b6b75',
        text: '#e7e7ea',
        'text-light': '#1a1a1f',
        accent: '#7c5cff',
        'accent-light': '#6b4ce0',
        accent2: '#22d3ee',
        'accent2-light': '#06b6d4',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'PingFang SC', 'Microsoft YaHei', 'sans-serif'],
      },
    },
  },
  plugins: [],
};

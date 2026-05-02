/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        // Background colors
        bg: '#0a0a0c',
        'bg-light': '#f5f5f7',
        surface: '#111114',
        'surface-light': '#ffffff',

        // Border colors
        border: '#1f1f24',
        'border-light': '#e5e5ea',

        // Text colors
        muted: '#7a7a85',
        'muted-light': '#6b6b75',
        text: '#e7e7ea',
        'text-light': '#1a1a1f',

        // Accent - Primary white emphasis
        accent: '#ffffff',
        'accent-light': '#e5e5ea',

        // Status colors - Red for danger/warning only
        danger: '#f87171',
        'danger-light': '#ef4444',

        // Neutral for various purposes
        neutral: {
          100: '#f5f5f5',
          200: '#e5e5ea',
          300: '#d1d1d6',
          400: '#b1b1b6',
          500: '#7a7a85',
          600: '#5a5a65',
          700: '#3a3a45',
          800: '#2a2a30',
          900: '#1f1f24',
          950: '#131318',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'PingFang SC', 'Microsoft YaHei', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
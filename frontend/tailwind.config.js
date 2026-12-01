/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        polar: {
          bg: '#060c18',
          surface: '#0b1426',
          panel: '#101d33',
          elevated: '#162642',
          border: '#1f3354',
          ice: '#e6f2ff',
          frost: '#94b8db',
          arctic: '#38bdf8',
          cyan: '#22d3ee',
          teal: '#14b8a6',
          amber: '#f59e0b',
          crimson: '#ef4444',
          emerald: '#10b981'
        }
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'monospace']
      }
    }
  },
  plugins: []
};

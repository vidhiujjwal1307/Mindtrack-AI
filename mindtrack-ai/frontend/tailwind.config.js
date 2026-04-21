/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: {
          primary: '#04080f',
          secondary: '#0a1628',
          tertiary: '#111d33',
          card: '#0d1a2d',
          hover: '#162540',
        },
        accent: {
          green: '#00e5a0',
          cyan: '#00d4ff',
          amber: '#ffb020',
          red: '#ff4f7b',
          violet: '#9d6fff',
          orange: '#ff7a45',
        },
        text: {
          primary: '#e8edf5',
          secondary: '#8a94a6',
          muted: '#5a6478',
        },
        border: {
          DEFAULT: '#1e2d45',
          active: '#2a3f5f',
        },
      },
      fontFamily: {
        sans: ['Plus Jakarta Sans', 'Inter', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'Fira Code', 'monospace'],
      },
      animation: {
        'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'scan': 'scan 3s linear infinite',
        'glow': 'glow 2s ease-in-out infinite alternate',
        'float': 'float 6s ease-in-out infinite',
      },
      keyframes: {
        scan: {
          '0%': { transform: 'translateY(0%)' },
          '100%': { transform: 'translateY(100%)' },
        },
        glow: {
          '0%': { boxShadow: '0 0 5px rgba(0, 229, 160, 0.2)' },
          '100%': { boxShadow: '0 0 20px rgba(0, 229, 160, 0.4)' },
        },
        float: {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-10px)' },
        },
      },
      backgroundImage: {
        'gradient-radial': 'radial-gradient(var(--tw-gradient-stops))',
        'grid-pattern': 'linear-gradient(rgba(30, 45, 69, 0.3) 1px, transparent 1px), linear-gradient(90deg, rgba(30, 45, 69, 0.3) 1px, transparent 1px)',
      },
    },
  },
  plugins: [],
};

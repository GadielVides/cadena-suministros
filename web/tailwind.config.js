export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        aurora: {
          bg:      '#0F0C29',
          bgLight: '#F0EFFF',
          primary: '#6A11CB',
          secondary: '#2575FC',
          lavender: '#A29BFE',
          blob1:   '#4A00E0',
          blob2:   '#8E2DE2',
          blob3:   '#12C2E9',
        }
      },
      fontFamily: {
        titles: ['"Exo 2"', 'sans-serif'], 
        sans: ['Inter', 'sans-serif'],
      },
      borderRadius: {
        glass: '24px',
        'glass-lg': '32px',
      },
      backdropBlur: {
        glass: '25px',
      }
    },
  },
  plugins: [],
}

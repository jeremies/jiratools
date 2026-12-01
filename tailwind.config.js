/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        jira: {
          blue: '#0C66E4',
          blueHover: '#0055CC',
          blueSoft: '#E9F2FF',
          ink: '#172B4D',
          subtle: '#44546F',
          border: '#DFE1E6',
          canvas: '#F7F8F9',
          darkCanvas: '#1D2125',
          darkSurface: '#22272B',
          darkElevated: '#282E33',
          darkBorder: '#38414A',
          darkInk: '#DEE4EA',
          darkSubtle: '#9FADBC',
          darkBlue: '#579DFF',
        },
      },
      boxShadow: {
        card: '0 1px 2px rgba(9, 30, 66, 0.08), 0 0 1px rgba(9, 30, 66, 0.14)',
        cardHover: '0 6px 16px rgba(9, 30, 66, 0.12), 0 0 1px rgba(9, 30, 66, 0.18)',
        modal: '0 16px 40px rgba(9, 30, 66, 0.24), 0 0 1px rgba(9, 30, 66, 0.2)',
      },
    },
  },
  plugins: [],
};

/** Design tokens: "office stationery" – navy ink, cool paper, stamp-ink blue, highlighter yellow. */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: { display: ['"Bricolage Grotesque"', 'system-ui', 'sans-serif'], sans: ['"IBM Plex Sans"', 'system-ui', 'sans-serif'] },
      colors: {
        navy: { DEFAULT: '#0e1b2c', 800: '#16273d', 700: '#20344f', 600: '#2d4566' },
        paper: '#f2f4f7',
        line: '#dde2e9',
        muted: '#5d6b7e',
        brand: { DEFAULT: '#2540c9', dark: '#1b31a0', soft: '#e8ecfc' },
        hi: '#ffe14d',
        stamp: { green: '#1d7a4a', red: '#c2312d', amber: '#a96a0c', grey: '#5d6b7e' },
      },
      boxShadow: { card: '0 1px 0 rgba(14,27,44,.04), 0 1px 3px rgba(14,27,44,.06)' },
    },
  },
  plugins: [],
};

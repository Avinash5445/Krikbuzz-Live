export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: { pitch: '#0f3d2e', chalk: '#f5f9f7', willow: '#e8c26a', cherry: '#a8202b', ink: '#10231c' },
      fontFamily: { sans: ['Barlow', 'sans-serif'], display: ['"Barlow Condensed"', 'sans-serif'] },
    },
  },
  plugins: [],
};

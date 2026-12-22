module.exports = {
  content: [
    "./src/**/*.{js,jsx,ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        card: {
          DEFAULT: '#1A1A2E',
          60: 'rgba(26, 26, 46, 0.6)',
          90: 'rgba(26, 26, 46, 0.9)',
        },
        foreground: '#EAEAEA',
        muted: {
          foreground: '#B0B0B0',
        },
      },
      boxShadow: {
        'lg': '0 10px 30px rgba(0, 0, 0, 0.1)',
      },
      borderColor: {
        border: 'rgba(148, 163, 184, 0.08)',
      },
    },
  },
  plugins: [],
};
/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './src/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        cream: '#EDE7D6',
        'cream-dark': '#E0D9C8',
        yellow: '#E9FF52',
        pink: '#FF6B8A',
        'green-pop': '#ABFF57',
        ink: '#1C1A17',
        'ink-muted': '#6B6560',
        sidebar: '#1B3530',
        'sidebar-hover': '#243F3A',
        'sidebar-active': '#2F524C',
        surface: '#F5F2EC',
        teal: '#2EB8A0',
        coral: '#E85546',
        'border-soft': '#E8E4DC',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
      borderRadius: {
        '2xl': '1rem',
        '3xl': '1.5rem',
      },
    },
  },
  plugins: [],
}

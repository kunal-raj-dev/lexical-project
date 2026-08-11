/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        'bg-dark': 'var(--bg-dark)',
        'bg-darker': 'var(--bg-darker)',
        'bg-card': 'var(--bg-card)',
        'bg-card-hover': 'var(--bg-card-hover)',
        'bg-card-solid': 'var(--bg-card-solid)',
        'border-subtle': 'var(--border-subtle)',
        'border-glow-blue': 'var(--border-glow-blue)',
        'border-glow-teal': 'var(--border-glow-teal)',
        'accent-blue': 'var(--accent-blue)',
        'accent-blue-glow': 'var(--accent-blue-glow)',
        'accent-teal': 'var(--accent-teal)',
        'accent-teal-glow': 'var(--accent-teal-glow)',
        'accent-cyan': 'var(--accent-cyan)',
        'accent-green': 'var(--accent-green)',
        'accent-red': 'var(--accent-red)',
        'text-main': 'var(--text-main)',
        'text-muted': 'var(--text-muted)',
        'text-dim': 'var(--text-dim)',
      },
      fontFamily: {
        sans: ['var(--font-sans)'],
        mono: ['var(--font-mono)'],
        heading: ['var(--font-heading)'],
      }
    },
  },
  plugins: [],
}

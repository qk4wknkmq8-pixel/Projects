/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: { DEFAULT: "#1b1f3b", soft: "#3a3f63" },
        cream: { DEFAULT: "#faf6ee", deep: "#f1e9d8" },
        carpet: { DEFAULT: "#7a1f3d", dark: "#5a1530", light: "#a8385c" },
        amber: { beer: "#e8a33d", foam: "#fff4dc" },
        pint: { green: "#2f7d4f" },
      },
      fontFamily: {
        display: ["Fraunces", "Georgia", "serif"],
        sans: ["Inter", "system-ui", "sans-serif"],
      },
      boxShadow: { card: "0 1px 2px rgba(27,31,59,.06), 0 4px 16px rgba(27,31,59,.06)" },
    },
  },
  plugins: [],
};

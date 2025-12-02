import type { Config } from "tailwindcss";

export default {
  darkMode: ["class"],
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        terminal: {
          green: "#00FF00",
          cyan: "#00FFFF",
          yellow: "#FFFF00",
          red: "#FF0000",
          black: "#000000",
          darkGray: "#1a1a1a",
        },
      },
      fontFamily: {
        mono: ['Monaco', 'Courier New', 'Consolas', 'monospace'],
      },
    },
  },
  plugins: [],
} satisfies Config;


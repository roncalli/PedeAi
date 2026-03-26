import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        background: "#f7f1e8",
        foreground: "#1d1308",
        card: "#fffaf3",
        primary: "#c2410c",
        secondary: "#0f766e",
        muted: "#eadfce",
        border: "#d8c9b3",
      },
      fontFamily: {
        sans: ["var(--font-sans)", "sans-serif"],
      },
      boxShadow: {
        soft: "0 12px 35px rgba(74, 39, 0, 0.12)",
      },
      backgroundImage: {
        grain:
          "radial-gradient(circle at 15% 20%, rgba(194,65,12,0.16), transparent 25%), radial-gradient(circle at 80% 10%, rgba(15,118,110,0.14), transparent 22%), linear-gradient(180deg, rgba(255,250,243,1) 0%, rgba(247,241,232,1) 100%)",
      },
    },
  },
  plugins: [],
};

export default config;


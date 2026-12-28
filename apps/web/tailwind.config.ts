import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        bg: "#f8f4ec",
        bgalt: "#ece9df",
        ink: "#242c24",
        ink2: "#5b6258",
        line: "#d6d3c8",
        dark: "#26372c",
        accent: "#9a4239",
        accenthover: "#783129",
        success: "#315f42"
      },
      fontFamily: { sans: ['"Inter Variable"', "Inter", "system-ui", "sans-serif"] },
      maxWidth: { container: "1200px" },
      borderRadius: { card: "12px" }
    }
  },
  plugins: []
};

export default config;

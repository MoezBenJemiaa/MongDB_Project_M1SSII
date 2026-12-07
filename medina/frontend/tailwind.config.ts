import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}"
  ],
  theme: {
    extend: {
      colors: {
        ivory: "#FAF6EF",
        sand: "#F1E8D9",
        linen: "#E7DAC6",
        terracotta: {
          50: "#FBF1EC",
          100: "#F5DED2",
          200: "#E9BCA6",
          300: "#DB9676",
          400: "#C97450",
          500: "#B45B38",
          600: "#98472B",
          700: "#7A3824",
          800: "#5D2C1E",
          900: "#432117"
        },
        navy: {
          50: "#F1F4F6",
          100: "#DDE4E9",
          200: "#BCCBD5",
          300: "#91A9B9",
          400: "#638296",
          500: "#48677C",
          600: "#3B5466",
          700: "#324555",
          800: "#2A3844",
          900: "#111C24",
          950: "#0B1318"
        },
        gold: {
          50: "#FBF7EC",
          100: "#F5EBCF",
          200: "#EAD59E",
          300: "#DDBB68",
          400: "#CFA443",
          500: "#BC8C31",
          600: "#A27329",
          700: "#825926",
          800: "#6B4824",
          900: "#5A3C23"
        }
      },
      fontFamily: {
        display: ["var(--font-display)", "Cormorant Garamond", "Georgia", "serif"],
        sans: ["var(--font-sans)", "Inter", "Segoe UI", "sans-serif"]
      },
      boxShadow: {
        soft: "0 18px 50px -24px rgba(17, 28, 36, 0.28)",
        card: "0 10px 30px -18px rgba(17, 28, 36, 0.35)"
      },
      backgroundImage: {
        "medina-pattern":
          "radial-gradient(circle at 25% 25%, rgba(188,140,49,0.08) 0 1px, transparent 1.5px), radial-gradient(circle at 75% 75%, rgba(180,91,56,0.06) 0 1px, transparent 1.5px)"
      },
      keyframes: {
        fadeUp: {
          "0%": { opacity: "0", transform: "translateY(14px)" },
          "100%": { opacity: "1", transform: "translateY(0)" }
        },
        shimmer: {
          "0%": { backgroundPosition: "200% 0" },
          "100%": { backgroundPosition: "-200% 0" }
        }
      },
      animation: {
        "fade-up": "fadeUp .55s ease-out both",
        shimmer: "shimmer 1.8s linear infinite"
      }
    }
  },
  plugins: []
};

export default config;

import type { Config } from "tailwindcss";
import tailwindcssAnimate from "tailwindcss-animate";

const config: Config = {
  darkMode: ["class"],
  content: [
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
        popover: {
          DEFAULT: "hsl(var(--popover))",
          foreground: "hsl(var(--popover-foreground))",
        },
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))",
        },
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        status: {
          draft: { fg: "hsl(var(--status-draft-fg))", border: "hsl(var(--status-draft-border))" },
          pending: { fg: "hsl(var(--status-pending-fg))", border: "hsl(var(--status-pending-border))" },
          approved: {
            fg: "hsl(var(--status-approved-fg))",
            border: "hsl(var(--status-approved-border))",
            bg: "hsl(var(--status-approved-bg))",
          },
          rejected: {
            fg: "hsl(var(--status-rejected-fg))",
            border: "hsl(var(--status-rejected-border))",
            bg: "hsl(var(--status-rejected-bg))",
          },
          waitlisted: {
            fg: "hsl(var(--status-waitlisted-fg))",
            border: "hsl(var(--status-waitlisted-border))",
            bg: "hsl(var(--status-waitlisted-bg))",
          },
        },
        // Palet e-Learning (palet B disejajarkan dengan Kit Reka Bentuk BLPP v2, keputusan Bos).
        // Tiga warna sahaja: navy, merah, putih hangat. Tiada hijau (PRD v3.1: "palet navy/merah/putih tanpa hijau").
        // Merah kekal #D7263D (kit v2 #FF5D45 gagal AA untuk teks putih: 3.0:1).
        // navy-700 ialah navy lebih cerah untuk hover dan pautan (anggaran dari navy, bukan dari color-mix kit).
        el: {
          navy: "#16233F",
          "navy-700": "#2A3B5E",
          red: "#D7263D",
          ink: "#131E36",
          muted: "#5A6985",
          line: "#DFE5EF",
          bg: "#F7F5EF",
          "navy-tint": "#E5E4E1",
          "red-tint": "#FDECEF",
        },
      },
      fontFamily: {
        sans: ["var(--font-sans)", "-apple-system", "Segoe UI", "sans-serif"],
        display: ["var(--font-display)", "-apple-system", "Segoe UI", "sans-serif"],
      },
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
      },
    },
  },
  plugins: [tailwindcssAnimate],
};
export default config;

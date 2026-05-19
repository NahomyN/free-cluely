export const content = ["./src/**/*.{js,jsx,ts,tsx}", "./public/index.html"]

module.exports = {
  content: ["./src/**/*.{js,jsx,ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: [
          "Cascadia Mono",
          "Cascadia Code",
          "ui-monospace",
          "SFMono-Regular",
          "Segoe UI Mono",
          "Consolas",
          "monospace"
        ],
        mono: [
          "Cascadia Mono",
          "Cascadia Code",
          "ui-monospace",
          "SFMono-Regular",
          "Consolas",
          "monospace"
        ]
      },
      colors: {
        accent: {
          DEFAULT: "rgb(122 230 197)",
          soft: "rgba(122, 230, 197, 0.12)"
        },
        danger: "rgb(240 148 148)"
      },
      animation: {
        in: "in 0.2s ease-out",
        out: "out 0.2s ease-in",
        pulse: "pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite"
      },
      keyframes: {
        in: {
          "0%": { transform: "translateY(8px)", opacity: 0 },
          "100%": { transform: "translateY(0)", opacity: 1 }
        },
        out: {
          "0%": { transform: "translateY(0)", opacity: 1 },
          "100%": { transform: "translateY(8px)", opacity: 0 }
        },
        pulse: {
          "0%, 100%": { opacity: 1 },
          "50%": { opacity: 0.5 }
        }
      }
    }
  },
  plugins: []
}

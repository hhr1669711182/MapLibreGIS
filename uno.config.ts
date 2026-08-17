import { defineConfig, presetUno, presetIcons, presetAttributify } from "unocss";

export default defineConfig({
  presets: [
    presetUno(),
    presetAttributify(),
    presetIcons({ scale: 1.2, warn: true })
  ],
  theme: {
    colors: {
      brand: {
        DEFAULT: "#1a73e8",
        dark: "#1557b0",
        light: "#4f8de8"
      }
    }
  },
  shortcuts: {
    "flex-center": "flex items-center justify-center",
    "panel": "bg-white/95 rounded-md shadow-md p-3"
  }
});
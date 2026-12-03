import { CONFIG } from './src/config.js';

export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: { accent: CONFIG.theme.accent, ink: CONFIG.theme.darkBg, paper: CONFIG.theme.lightBg },
      fontFamily: { sans: ['"Bricolage Grotesque"', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'] },
    },
  },
};

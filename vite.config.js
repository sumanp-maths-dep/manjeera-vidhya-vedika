import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base './' lets the built site work from any sub-folder (GitHub Pages, pen drive, etc.)
export default defineConfig({
  plugins: [react()],
  base: '/zphs_ppt_quiz/',
});

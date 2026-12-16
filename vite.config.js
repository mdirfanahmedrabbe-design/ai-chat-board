import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
// Superfast: vendor chunk cached separately; Tools/Training/knowledge are
// lazy chunks loaded only when opened. Main bundle stays small for 3GB phones.
export default defineConfig({ plugins:[react()], base:'./',
  build:{chunkSizeWarningLimit:600,
    rollupOptions:{output:{manualChunks:{vendor:['react','react-dom']}}}} });

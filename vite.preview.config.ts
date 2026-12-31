import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';
import { defineConfig } from 'vite';

// This build is deliberately separate from the institutional site and production ERP.
export default defineConfig({
  plugins: [{
    name: 'ra-erp-preview-readonly',
    enforce: 'pre',
    resolveId(id, importer) {
      if (!importer || !importer.startsWith(path.resolve('src') + path.sep)) return null;
      if (id === 'firebase/firestore') return path.resolve('preview/firestore-readonly.ts');
      if (id === 'firebase/storage') return path.resolve('preview/storage-readonly.ts');
      return null;
    },
  }, react(), tailwindcss()],
  resolve: { alias: { '@': path.resolve('.') } },
  define: {
    'process.env.GEMINI_API_KEY': JSON.stringify(''),
    'import.meta.env.VITE_SUPABASE_URL': JSON.stringify(''),
    'import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY': JSON.stringify(''),
    'import.meta.env.VITE_SUPABASE_OS_UPLOADS': JSON.stringify('false'),
    'import.meta.env.VITE_SUPABASE_PORTFOLIO_UPLOADS': JSON.stringify('false'),
  },
  build: { outDir: 'dist-preview', sourcemap: false },
});

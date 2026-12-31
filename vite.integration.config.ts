import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'node:path';
import { defineConfig } from 'vite';

// Full ERP UI, isolated synthetic data adapter. Never deploy this build.
const fixture=path.resolve('integration/firebase-fixture.ts');
export default defineConfig({
  plugins:[{
    name:'ra-integration-only',enforce:'pre',
    resolveId(id,importer){
      if(!importer?.startsWith(path.resolve('src')+path.sep))return null;
      if(['firebase/firestore','firebase/auth','firebase/storage'].includes(id))return fixture;
      if(id.startsWith('.')&&path.resolve(path.dirname(importer),id).replace(/\.tsx?$/,'')===path.resolve('src/lib/firebase'))return fixture;
      return null;
    }
  },react(),tailwindcss()],
  resolve:{alias:{'@':path.resolve('.')}},
  define:{
    'process.env.GEMINI_API_KEY':JSON.stringify(''),
    'import.meta.env.VITE_RA_ERP_INTEGRATION':JSON.stringify('local-fixture'),
    'import.meta.env.VITE_SUPABASE_URL':JSON.stringify('https://synthetic.supabase.co'),
    'import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY':JSON.stringify('sb_publishable_fixture'),
    'import.meta.env.VITE_SUPABASE_OS_UPLOADS':JSON.stringify('true'),
    'import.meta.env.VITE_SUPABASE_PORTFOLIO_UPLOADS':JSON.stringify('true')
  },
  build:{outDir:'dist-integration',sourcemap:false}
});

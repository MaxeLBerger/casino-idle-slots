import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react-swc";
import { defineConfig } from "vite";
import path from 'path'

// https://vite.dev/config/
export default defineConfig({
  // Base URL für Deployment auf https://maximilianhaak.de/casino-idle-slots/
  base: process.env.NODE_ENV === 'production' ? '/casino-idle-slots/' : '/',
  
  plugins: [
    react(),
    tailwindcss(),
  ],
  
  resolve: {
    alias: {
      '@': path.resolve(process.cwd(), 'src')
    },
    // Preserve symlinks to prevent junction resolution issues
    preserveSymlinks: true
  },
  
  server: {
    fs: {
      // Allow serving files from the project root and its parents
      strict: false
    }
  },
  
  build: {
    // Optimierungen für Production
    outDir: 'dist',
    sourcemap: false,
    minify: 'esbuild', // esbuild ist schneller und default in Vite
    rollupOptions: {
      output: {
        // Funktionsform: Mit der Objektform wanderte react in ui-vendor, react-vendor blieb leer (vite 6.4.6).
        manualChunks(id: string) {
          if (!id.includes('node_modules')) return undefined;
          if (/node_modules[\\/]react[\\/]/.test(id)) return 'react-vendor';
          if (/node_modules[\\/](framer-motion|motion-dom|motion-utils|@radix-ui[\\/]react-(dialog|tabs))[\\/]/.test(id)) return 'ui-vendor';
          if (/node_modules[\\/]@phosphor-icons[\\/]/.test(id)) return 'phosphor-icons';
          return undefined;
        }
      }
    }
  },
});

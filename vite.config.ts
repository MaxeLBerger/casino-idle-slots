import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react-swc";
import { defineConfig } from "vite";
import path from 'path'

// https://vite.dev/config/
export default defineConfig({
  // Basispfad: GitHub Pages liefert unter /casino-idle-slots/ aus. Eine eigene
  // Adresse (z. B. Cloudflare Pages) baut mit VITE_BASE=/ an der Wurzel.
  base: process.env.VITE_BASE ?? (process.env.NODE_ENV === 'production' ? '/casino-idle-slots/' : '/'),
  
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
        manualChunks: {
          'react-vendor': ['react', 'react-dom'],
          'ui-vendor': ['framer-motion', '@radix-ui/react-dialog', '@radix-ui/react-tabs'],
          'phosphor-icons': ['@phosphor-icons/react'],
        }
      }
    }
  },
});

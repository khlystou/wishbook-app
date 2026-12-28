import { defineConfig } from 'vite';
import laravel from 'laravel-vite-plugin';

export default defineConfig({
  plugins: [laravel({ input: ['resources/ui/main.tsx', 'resources/ui/admin.tsx'] })],
  esbuild: { jsx: 'automatic' },
});

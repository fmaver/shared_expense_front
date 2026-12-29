import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { execSync } from 'child_process';
import { createRequire } from 'module';

// La versión del perfil sale de package.json y se congela en el build: sin esto habría que
// mantenerla a mano en dos lugares y se desincronizan el día que alguien se olvida.
const { version } = createRequire(import.meta.url)('./package.json');

// El commit desplegado queda en el HTML: es la única forma de saber desde afuera qué está
// corriendo (Render define RENDER_GIT_COMMIT en el build).
const commit = (() => {
  if (process.env.RENDER_GIT_COMMIT) return process.env.RENDER_GIT_COMMIT;
  try {
    return execSync('git rev-parse HEAD').toString().trim();
  } catch {
    return 'dev';
  }
})();

export default defineConfig({
  plugins: [
    react(),
    {
      name: 'app-commit',
      transformIndexHtml: () => [
        { tag: 'meta', attrs: { name: 'app-commit', content: commit }, injectTo: 'head' },
      ],
    },
  ],
  define: { __APP_VERSION__: JSON.stringify(version) },
  optimizeDeps: { exclude: ['lucide-react'] },
  resolve: {
    alias: { '@': path.resolve(__dirname, './src') },
  },
});

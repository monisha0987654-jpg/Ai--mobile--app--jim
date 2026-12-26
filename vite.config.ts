import path from 'path';
import { fileURLToPath } from 'url';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function disableHmrWebSocketPlugin(): Plugin {
  let hmrDisabled = false;
  return {
    name: 'disable-hmr-websocket-client',
    apply: 'serve',
    enforce: 'post',
    configResolved(resolved) {
      hmrDisabled =
        resolved.server.hmr === false ||
        (resolved.server as { ws?: boolean }).ws === false;
    },
    transform(code, id) {
      if (!hmrDisabled) return null;
      const normalizedId = id.replace(/\\/g, '/');
      if (!normalizedId.endsWith('/vite/dist/client/client.mjs')) return null;

      let next = code
        .replace(/console\.debug\("\[vite\] connecting\.\.\."\);/, 'console.debug("[vite] HMR disabled.");')
        .replace(/const hmrPort = [^;]+;/, 'const hmrPort = null;')
        .replace(
          /const transport = normalizeModuleRunnerTransport\([\s\S]*?\n\);\n/,
          `const transport = normalizeModuleRunnerTransport({
  async connect() {},
  async disconnect() {},
  send() {},
});
`,
        );

      return next === code ? null : { code: next, map: null };
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), disableHmrWebSocketPlugin()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
    },
  },
  server: {
    host: '0.0.0.0',
    port: 3000,
    allowedHosts: true,
    hmr: false,
    ws: false,
  },
  preview: {
    host: '0.0.0.0',
    port: 3000,
  },
});

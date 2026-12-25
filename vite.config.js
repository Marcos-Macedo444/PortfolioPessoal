import { defineConfig } from 'vite';

// Adianta o que o primeiro quadro precisa: sem isto as imagens e a fonte só começam a baixar depois de o JS rodar.
const preloadHero = {
  name: 'preload-hero',
  apply: 'build',
  transformIndexHtml: {
    order: 'post',
    handler(_html, { bundle }) {
      const font = Object.keys(bundle || {}).find((f) => /familjen-grotesk-latin-wght.*\.woff2$/.test(f));
      const tag = (attrs) => ({ tag: 'link', attrs: { rel: 'preload', ...attrs }, injectTo: 'head' });
      return [
        ...(font ? [tag({ as: 'font', type: 'font/woff2', href: `./${font}`, crossorigin: '' })] : []),
        ...['person.webp', 'depth.png', 'bg.webp'].map((f) => tag({ as: 'image', href: `./scene/${f}`, fetchpriority: 'low' })),
      ];
    },
  },
};

export default defineConfig({
  base: './',
  plugins: [preloadHero],
  worker: { format: 'es' },
  server: { port: 5191, strictPort: true },
  build: {
    target: 'es2022',
    assetsInlineLimit: 0,
    rolldownOptions: { output: { codeSplitting: { groups: [{ name: 'three', test: /node_modules[\\/]three/ }] } } },
  },
});


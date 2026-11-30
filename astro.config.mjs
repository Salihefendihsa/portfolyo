import { defineConfig } from 'astro/config';

// GitHub Pages proje sitesi: https://salihefendihsa.github.io/portfolyo/
export default defineConfig({
  site: 'https://salihefendihsa.github.io',
  base: '/portfolyo',
  trailingSlash: 'always',
  build: { format: 'directory', assets: 'assets' },
  devToolbar: { enabled: false },
});

// @ts-check
import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://kushagratewari.cv',
  build: { format: 'directory' },
  prefetch: { prefetchAll: false, defaultStrategy: 'hover' },
  devToolbar: { enabled: false },
});

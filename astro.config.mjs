import { defineConfig } from 'astro/config';
import { unified } from '@astrojs/markdown-remark';
import remarkBreaks from 'remark-breaks';
import sitemap from '@astrojs/sitemap';
import site from './src/data/site.json' with { type: 'json' };

export default defineConfig({
  site: site.url,
  trailingSlash: 'always',
  integrations: [sitemap({
    filter: page => !new URL(page).pathname.startsWith('/page/'),
  })],
  markdown: {
    shikiConfig: {
      themes: { light: 'github-light', dark: 'github-dark' },
    },
    processor: unified({ remarkPlugins: [remarkBreaks], remarkRehype: { footnoteLabel: '注释', footnoteBackLabel: '返回引用位置' } }),
  },
  devToolbar: { enabled: false },
});

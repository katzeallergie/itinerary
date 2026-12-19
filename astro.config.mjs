import { defineConfig, fontProviders } from 'astro/config';

export default defineConfig({
  site: 'https://itinerary.kotcore.dev',
  trailingSlash: 'always',
  build: { format: 'directory' },
  devToolbar: { enabled: false },
  fonts: [
    {
      name: 'Zen Kaku Gothic New',
      cssVariable: '--font-sans',
      provider: fontProviders.google(),
      weights: [400, 500, 700],
      styles: ['normal'],
      subsets: ['japanese', 'latin'],
      fallbacks: ['sans-serif'],
    },
    {
      name: 'Inter Tight',
      cssVariable: '--font-display',
      provider: fontProviders.google(),
      weights: [500, 600, 700],
      styles: ['normal'],
      subsets: ['latin'],
      fallbacks: ['sans-serif'],
    },
  ],
});

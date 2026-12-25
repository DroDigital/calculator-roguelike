import { readFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

/** The typefaces are inside the game, so every copy of it says whose they are. */
const credits = (): Plugin => ({
  name: 'credits',
  apply: 'build',
  transformIndexHtml: { order: 'post', handler: (html) => `${html.trimEnd()}\n<!--\n${readFileSync('src/ui/fonts/LICENSES.md', 'utf8')}-->\n` },
});

// The build is one self-contained HTML file: no server, no network, just open it.
export default defineConfig({
  base: './',
  plugins: [credits(), viteSingleFile()],
  build: { target: 'es2022', assetsInlineLimit: 1 << 24, cssCodeSplit: false },
});

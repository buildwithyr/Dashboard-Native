import { createHash } from 'node:crypto';
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const dist = new URL('../dist/', import.meta.url);
const index = new URL('index.html', dist);
const marker = '<!-- Service worker registration is added to production builds. -->';
const registration = `<script>
  window.addEventListener('load', () => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }
  });
</script>`;

const html = await readFile(index, 'utf8');
if (!html.includes(marker)) {
  throw new Error('Expo export did not include the PWA HTML template.');
}

const appShell = html.replace(marker, registration);
await writeFile(index, appShell);

const files = (await readdir(dist, { recursive: true, withFileTypes: true }))
  .filter((entry) => entry.isFile() && entry.name !== 'sw.js')
  .map((entry) => pathToFileURL(join(entry.parentPath, entry.name)))
  .sort((a, b) => a.href.localeCompare(b.href));
const worker = await readFile(new URL('./service-worker.js', import.meta.url), 'utf8');
const hash = createHash('sha256').update(worker);
const assets = [];

for (const file of files) {
  const relativePath = file.href.slice(dist.href.length);
  assets.push(relativePath);
  hash.update(relativePath).update(await readFile(file));
}

const version = hash.digest('hex').slice(0, 16);
await writeFile(new URL('sw.js', dist),
  `const version = ${JSON.stringify(version)};\nconst assets = ${JSON.stringify(assets)};\n\n${worker}`);

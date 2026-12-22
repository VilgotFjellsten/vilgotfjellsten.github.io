import { createWriteStream } from 'node:fs';
import { readdir, stat } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { ZipArchive } from 'archiver';

async function walk(dir) {
  const entries = [];
  for (const name of await readdir(dir)) {
    const path = join(dir, name);
    const info = await stat(path);
    if (info.isDirectory()) entries.push(...(await walk(path)));
    else entries.push(path);
  }
  return entries;
}

const dist = 'dist';
const files = await walk(dist);
if (!files.some((file) => relative(dist, file) === 'index.html')) {
  throw new Error('dist/index.html is missing; run npm run build first');
}

const output = createWriteStream('bitmoji-taxi-v1.zip');
const zip = new ZipArchive({ zlib: { level: 9 } });
zip.pipe(output);
for (const file of files) {
  zip.file(file, { name: relative(dist, file).replaceAll('\\', '/') });
}
await zip.finalize();
await new Promise((resolve, reject) => {
  output.on('close', resolve);
  output.on('error', reject);
});
console.log('wrote bitmoji-taxi-v1.zip');

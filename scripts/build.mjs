import { copyFile, mkdir, readFile } from 'node:fs/promises';
import { Script } from 'node:vm';

const output = 'dist';
const assets = [
  'index.html', 'live.html', 'game-formats.js', 'training-planner.js', 'training-pitch.js', 'training-ui.js', 'supabase-config.js', 'service-worker.js',
  'manifest.webmanifest', 'live.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png',
  'deployment-check.txt', 'deployment-test.txt'
];
await mkdir(output + '/vendor', { recursive: true });
for (const path of assets) {
  if (path.endsWith('.js')) new Script(await readFile(path, 'utf8'), { filename: path });
  if (path.endsWith('.html')) {
    const html = await readFile(path, 'utf8');
    for (const script of html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/gi)) {
      new Script(script[1], { filename: path });
    }
  }
  await copyFile(path, output + '/' + path);
}
await copyFile('node_modules/@supabase/supabase-js/dist/umd/supabase.js', output + '/vendor/supabase.js');

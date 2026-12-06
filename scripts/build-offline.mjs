// Builds a folder "offline/" that works by double-clicking offline/index.html
// (no server, no internet). Copy that folder to a pen drive for the event.
import { build } from 'esbuild';
import fs from 'node:fs';

fs.rmSync('offline', { recursive: true, force: true });
fs.mkdirSync('offline', { recursive: true });

await build({
  entryPoints: ['src/main.jsx'],
  bundle: true,
  minify: true,
  format: 'iife',
  outfile: 'offline/app.js',
  jsx: 'automatic',
  loader: { '.js': 'jsx' },
  define: { 'process.env.NODE_ENV': '"production"', 'import.meta.env': '{}' },
  logLevel: 'info',
});

fs.cpSync('public', 'offline', { recursive: true });
fs.writeFileSync(
  'offline/index.html',
  `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Quiz Competition</title>
    <link rel="stylesheet" href="app.css" />
  </head>
  <body>
    <div id="root"></div>
    <script src="app.js"></script>
  </body>
</html>
`
);
console.log('Offline build ready in ./offline  (open offline/index.html)');

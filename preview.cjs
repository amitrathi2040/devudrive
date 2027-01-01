// Run with `node preview.cjs` from the repository. Only serves the game, on this computer.
const http = require('node:http');
const fs = require('node:fs');
const file = require('node:path').join(__dirname, 'public', 'index.html');
const extract = require('node:path').join(__dirname, 'public', 'kachiguda.json');
const previewAssets = {
  '/manifest.webmanifest': 'application/manifest+json',
  '/pwa.js': 'text/javascript; charset=utf-8',
  '/icons/drive.svg': 'image/svg+xml',
  '/icons/drive-180.png': 'image/png',
  '/icons/drive-192.png': 'image/png',
  '/icons/drive-512.png': 'image/png',
  '/vendor/gltf-loader.js': 'text/javascript; charset=utf-8',
  '/models/swift-gen4.glb': 'model/gltf-binary',
  '/models/jupiter-grande.glb': 'model/gltf-binary'
};
http.createServer((req, res) => {
  if (Object.hasOwn(previewAssets, req.url)) {
    res.setHeader('Content-Type', previewAssets[req.url]);
    return fs.createReadStream(require('node:path').join(__dirname, 'public', req.url))
      .on('error', () => {res.statusCode=404;res.end()}).pipe(res);
  }
  if (/^\/recognition\/(?:index\.html|benchmark\.js|(?:\d{1,3}m-(?:out|back)|way-\d+(?:-back)?|ward-\d+)\.jpg)?$/.test(req.url)) {
    const asset = req.url === '/recognition/' ? '/recognition/index.html' : req.url;
    res.setHeader('Content-Type', asset.endsWith('.jpg') ? 'image/jpeg' :
      asset.endsWith('.js') ? 'text/javascript; charset=utf-8' : 'text/html; charset=utf-8');
    return fs.createReadStream(require('node:path').join(__dirname,'public',asset))
      .on('error', () => {res.statusCode=404;res.end()}).pipe(res);
  }
  if (/^\/facades\/\d+-\d+\/(manifest\.json|wall\.jpg)$/.test(req.url)) {
    res.setHeader('Content-Type', req.url.endsWith('.jpg') ? 'image/jpeg' : 'application/json');
    return fs.createReadStream(require('node:path').join(__dirname, 'public', req.url))
      .on('error', () => {res.statusCode=404;res.end()}).pipe(res);
  }
  if (req.url === '/kachiguda.json') {
    res.setHeader('Content-Type', 'application/json');
    return fs.createReadStream(extract).on('error', () => {res.statusCode=404;res.end()}).pipe(res);
  }
  if (!['/', '/version'].includes(req.url)) {
    res.writeHead(404);
    return res.end();
  }
  res.setHeader('Cache-Control', 'no-store');
  try {
    const version = Math.max(fs.statSync(file).mtimeMs, fs.statSync(extract).mtimeMs);
    if (req.url === '/version') return res.end(String(version));
    const html = fs.readFileSync(file, 'utf8').replace('src="/pwa.js"', 'src="/pwa.js" data-dev-preview');
    res.setHeader('Content-Type', 'text/html;charset=utf-8');
    res.end(html.replace('</body>', `<script>
      setInterval(async () => {
        try {
          const response = await fetch('/version');
          if (response.ok && await response.text() !== '${version}') location.reload();
        } catch {}
      }, 1100);
    </script></body>`));
  } catch {
    res.writeHead(503);
    res.end('Game file unavailable.');
  }
}).listen(4387, '127.0.0.1', () => console.log('Devu Drive: http://127.0.0.1:4387/'));

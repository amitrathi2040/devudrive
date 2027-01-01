const {readFileSync, statSync} = require('node:fs');
const {createServer} = require('node:http');
const {extname, join} = require('node:path');

const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml',
  '.css': 'text/css; charset=utf-8', '.glb': 'model/gltf-binary'
};

function gameAsset(url, pages = {}) {
  const {pathname} = new URL(url, 'http://localhost');
  const page = Object.hasOwn(pages, pathname) ? pages[pathname] : undefined;
  if (page) return {status: 200, contentType: types['.html'], body: typeof page === 'function' ? page() : page};
  const name = pathname === '/' ? '/index.html' : pathname;
  const contentType = types[extname(name)];
  // Gameplay fixtures must not install a worker or warm caches; tools/pwa.cjs tests that separately.
  if (name === '/sw.js' || !contentType || !/^\/(?:[\w.-]+\/)*[\w.-]+$/.test(name)) return {status: 404};
  try {
    const file = join(__dirname, '../public', name);
    if (statSync(file).isFile()) return {status: 200, contentType, body: readFileSync(file)};
  } catch (error) {
    if (error.code !== 'ENOENT' && error.code !== 'ENOTDIR') throw error;
  }
  return {status: 404};
}

function gameServer(pages) {
  return createServer((request, response) => {
    const {status, contentType, body} = gameAsset(request.url, pages);
    response.writeHead(status, contentType ? {'Content-Type': contentType} : {}).end(body);
  });
}

const gameRoute = pages => route => route.fulfill(gameAsset(route.request().url(), pages));
module.exports = {gameAsset, gameServer, gameRoute};

const http = require('node:http');
const path = require('node:path');
const fs = require('node:fs');

const root = path.join(__dirname, 'dist');
const index = path.join(root, 'index.html');
fs.accessSync(index, fs.constants.R_OK);
const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.json': 'application/json',
  '.png': 'image/png', '.wasm': 'application/wasm'
};

http.createServer((req, res) => {
  if (!['GET', 'HEAD'].includes(req.method)) {
    return res.writeHead(405, { Allow: 'GET, HEAD' }).end();
  }
  let route;
  try {
    route = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  } catch {
    return res.writeHead(400).end();
  }
  if (route.includes('\0')) return res.writeHead(400).end();
  const file = path.resolve(root, '.' + route);
  if (file !== root && !file.startsWith(root + path.sep)) return res.writeHead(404).end();
  const asset = route.startsWith('/assets/');
  const target = asset || path.extname(file) ? file : index;
  fs.stat(target, (err, stat) => {
    if (err || !stat.isFile()) return res.writeHead(404).end();
    res.writeHead(200, {
      'Content-Type': types[path.extname(target)] || 'application/octet-stream',
      'Content-Length': stat.size,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': asset ? 'public,max-age=31536000,immutable' : 'no-cache'
    });
    if (req.method === 'HEAD') return res.end();
    fs.createReadStream(target).on('error', () => res.destroy()).pipe(res);
  });
}).listen(Number(process.env.PORT || 10000), '0.0.0.0', () => console.log('C·FLOW frontend ready'));

// Local web server for the quiz. No dependencies: `node server.js` (Node 18+).
// Serves the app, lists folders (the app reads quizzes/ this way) and supports
// range requests, so audio and video can start in the middle of a file.

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { exec } = require('node:child_process');

const ROOT = __dirname;
const HOST = '127.0.0.1';
const FIRST_PORT = Number(process.env.PORT) || 8000;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.toml': 'text/plain; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.mp3': 'audio/mpeg',
  '.m4a': 'audio/mp4',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mov': 'video/quicktime',
  '.woff2': 'font/woff2'
};

function resolvePath(urlPath) {
  const decoded = decodeURIComponent(urlPath.split('?')[0]);
  const fullPath = path.normalize(path.join(ROOT, decoded));
  if (fullPath !== ROOT && !fullPath.startsWith(ROOT + path.sep)) return null;
  return fullPath;
}

function sendError(response, status, message) {
  response.writeHead(status, { 'Content-Type': 'text/plain; charset=utf-8' });
  response.end(message);
}

function sendFolderListing(response, folderPath, urlPath) {
  const base = urlPath.endsWith('/') ? urlPath : urlPath + '/';
  const links = fs.readdirSync(folderPath, { withFileTypes: true })
    .filter((entry) => !entry.name.startsWith('.'))
    .map((entry) => {
      const name = entry.isDirectory() ? entry.name + '/' : entry.name;
      return `<li><a href="${base}${encodeURIComponent(entry.name)}${entry.isDirectory() ? '/' : ''}">${name}</a></li>`;
    });
  response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
  response.end(`<!DOCTYPE html><meta charset="utf-8"><ul>${links.join('')}</ul>`);
}

function sendFile(request, response, filePath, size) {
  const type = MIME_TYPES[path.extname(filePath).toLowerCase()] || 'application/octet-stream';
  const headers = { 'Content-Type': type, 'Accept-Ranges': 'bytes', 'Cache-Control': 'no-store' };
  const range = /^bytes=(\d*)-(\d*)$/.exec(request.headers.range || '');

  if (!range) {
    response.writeHead(200, { ...headers, 'Content-Length': size });
    fs.createReadStream(filePath).pipe(response);
    return;
  }

  let start = range[1] === '' ? size - Number(range[2]) : Number(range[1]);
  let end = range[1] !== '' && range[2] !== '' ? Number(range[2]) : size - 1;
  start = Math.max(0, start);
  end = Math.min(end, size - 1);
  if (start > end) {
    response.writeHead(416, { 'Content-Range': `bytes */${size}` });
    response.end();
    return;
  }

  response.writeHead(206, { ...headers, 'Content-Range': `bytes ${start}-${end}/${size}`, 'Content-Length': end - start + 1 });
  fs.createReadStream(filePath, { start, end }).pipe(response);
}

function handleRequest(request, response) {
  const urlPath = request.url.split('?')[0];
  const filePath = resolvePath(urlPath);
  if (!filePath) return sendError(response, 403, 'Zakázáno');

  fs.stat(filePath, (error, stats) => {
    if (error) return sendError(response, 404, 'Nenalezeno');

    if (stats.isDirectory()) {
      const indexPath = path.join(filePath, 'index.html');
      if (fs.existsSync(indexPath)) return sendFile(request, response, indexPath, fs.statSync(indexPath).size);
      return sendFolderListing(response, filePath, urlPath);
    }
    sendFile(request, response, filePath, stats.size);
  });
}

function openBrowser(url) {
  const command = process.platform === 'darwin' ? 'open' : process.platform === 'win32' ? 'start ""' : 'xdg-open';
  exec(`${command} "${url}"`);
}

function listen(port) {
  const server = http.createServer(handleRequest);
  server.on('error', (error) => {
    if (error.code === 'EADDRINUSE') {
      listen(port + 1);
    } else {
      throw error;
    }
  });
  server.listen(port, HOST, () => {
    const url = `http://localhost:${port}/`;
    console.log(`Pub kvíz běží na ${url}`);
    console.log('Ukončíš ho klávesami Ctrl+C.');
    if (process.argv.includes('--open')) openBrowser(url);
  });
}

listen(FIRST_PORT);

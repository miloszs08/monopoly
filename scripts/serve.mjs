// Prosty serwer plików statycznych do lokalnego uruchomienia i testów.
// Nie wymaga żadnych pakietów: `npm start` albo `node scripts/serve.mjs`.

import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, normalize, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const PORT = Number(process.env.PORT) || 4173;
// Hosting (np. Bonto) ustawia PORT i wymaga nasłuchu na wszystkich interfejsach.
const HOST = process.env.HOST || (process.env.PORT ? '0.0.0.0' : '127.0.0.1');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml; charset=utf-8',
  '.woff2': 'font/woff2',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
};

const server = createServer(async (request, response) => {
  try {
    const url = new URL(request.url, `http://${request.headers.host ?? 'localhost'}`);
    let pathname = decodeURIComponent(url.pathname);
    if (pathname === '/') pathname = '/index.html';
    const filePath = normalize(join(ROOT, pathname));
    const relativePath = relative(ROOT, filePath);
    if (relativePath.startsWith('..') || relativePath.includes(`..${sep}`) || resolve(filePath) === ROOT && pathname !== '/index.html') {
      response.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
      response.end('Brak dostępu.');
      return;
    }

    const info = await stat(filePath);
    if (info.isDirectory()) {
      response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      response.end('Nie znaleziono pliku.');
      return;
    }

    response.writeHead(200, {
      'Content-Type': MIME[extname(filePath).toLowerCase()] ?? 'application/octet-stream',
      'Content-Length': info.size,
      'Cache-Control': 'no-store',
    });
    if (request.method === 'HEAD') {
      response.end();
      return;
    }
    createReadStream(filePath).pipe(response);
  } catch (error) {
    const code = error?.code === 'ENOENT' ? 404 : 500;
    response.writeHead(code, { 'Content-Type': 'text/plain; charset=utf-8' });
    response.end(code === 404 ? 'Nie znaleziono pliku.' : 'Błąd serwera.');
  }
});

server.on('error', (error) => {
  if (error.code === 'EADDRINUSE') {
    console.error(`Port ${PORT} jest już zajęty. Zamknij poprzedni serwer albo uruchom na innym porcie: PORT=4174 npm start`);
  } else if (error.code === 'EACCES') {
    console.error(`Brak dostępu do portu ${PORT}. Uruchom na innym porcie: PORT=4174 npm start`);
  } else {
    console.error(`Nie udało się uruchomić serwera: ${error.message}`);
  }
  process.exitCode = 1;
});

server.listen(PORT, HOST, () => {
  console.log(`Mono Hybryda działa pod adresem http://${HOST === '0.0.0.0' ? 'localhost' : HOST}:${PORT}`);
  if (HOST === '0.0.0.0' && !process.env.PORT) {
    console.log('Uwaga: kamera w telefonie wymaga HTTPS. Na komputerze localhost działa zawsze.');
  }
});

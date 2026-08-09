import { createServer } from 'node:http';
import { createReadStream, statSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('.', import.meta.url));
const port = Number(process.env.PORT || 5173);
const host = process.env.HOST || '127.0.0.1';
const backendUrl = (process.env.BACKEND_URL || 'http://localhost:8080').replace(/\/$/, '');

const contentTypes = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml'
};

function sendFile(response, filePath) {
  try {
    const stats = statSync(filePath);
    if (!stats.isFile()) {
      response.writeHead(404);
      response.end('Not found');
      return;
    }
    response.writeHead(200, {
      'Content-Type': contentTypes[extname(filePath)] || 'application/octet-stream'
    });
    createReadStream(filePath).pipe(response);
  } catch {
    response.writeHead(404);
    response.end('Not found');
  }
}

async function proxy(request, response) {
  const target = `${backendUrl}${request.url}`;
  const chunks = [];

  for await (const chunk of request) {
    chunks.push(chunk);
  }

  try {
    const backendResponse = await fetch(target, {
      method: request.method,
      headers: {
        ...request.headers,
        host: new URL(backendUrl).host
      },
      body: chunks.length ? Buffer.concat(chunks) : undefined
    });
    const body = Buffer.from(await backendResponse.arrayBuffer());
    response.writeHead(backendResponse.status, Object.fromEntries(backendResponse.headers.entries()));
    response.end(body);
  } catch (error) {
    response.writeHead(502, { 'Content-Type': 'text/plain; charset=utf-8' });
    response.end(`Backend proxy error: ${error.message}`);
  }
}

createServer((request, response) => {
  if (request.url.startsWith('/api/') || request.url.startsWith('/actuator/')) {
    proxy(request, response);
    return;
  }

  const requestedPath = request.url === '/' ? '/index.html' : request.url.split('?')[0];
  const safePath = normalize(requestedPath).replace(/^(\.\.[/\\])+/, '');
  sendFile(response, join(root, safePath));
}).listen(port, host, () => {
  console.log(`Frontend: http://${host}:${port}`);
  console.log(`Proxy: ${backendUrl}`);
});

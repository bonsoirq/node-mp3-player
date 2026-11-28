const http = require('http');
const { safePath, send } = require('./lib/http');
const { serveStatic } = require('./lib/static');
const { scan, update } = require('./lib/albums');

const postRoutes = { '/scan': scan, '/update': update };

const listener = (request, response) => {
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
  } catch {
    return send(response, 400, 'Bad request');
  }
  console.log(request.method, JSON.stringify(pathname));

  if (request.method === 'GET') {
    return serveStatic(pathname === '/' ? '/index.html' : pathname, request, response);
  }
  if (request.method === 'POST') {
    const route = Object.hasOwn(postRoutes, pathname) && postRoutes[pathname];
    return route ? route(request, response) : send(response, 404, 'Not found');
  }
  send(response, 405, 'Method not allowed');
};

const createApp = () => http.createServer(listener);

module.exports = { createApp, safePath };

if (require.main === module) {
  const port = Number(process.env.PORT) || 3000;
  const host = process.env.HOST || '127.0.0.1';
  createApp().listen(port, host, () => {
    console.log(`Server listening on ${host}:${port}`);
  });
}

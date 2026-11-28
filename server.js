const fs = require('fs');
const qs = require('querystring');
const http = require('http');
const path = require('path');

const STATIC = path.join(__dirname, 'static');
const MP3 = path.join(STATIC, 'mp3');
const BODY_LIMIT = 1024;

const MIME = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.png': 'image/png',
  '.mp3': 'audio/mpeg',
};

// Resolve a URL path under `base`; null if it escapes (or equals) base.
const safePath = (base, p) => {
  const full = path.resolve(base, '.' + p);
  return full.startsWith(base + path.sep) ? full : null;
};

const send = (response, status, body = '', type = 'text/plain') => {
  response.writeHead(status, {
    'Content-Type': type,
    'X-Content-Type-Options': 'nosniff',
  });
  response.end(body);
};

const serveStatic = (pathname, response) => {
  const file = safePath(STATIC, pathname);
  const type = MIME[path.extname(pathname)];
  if (!file || !type) {
    return send(response, 404, 'Not found');
  }
  fs.stat(file, (error, stats) => {
    if (error || !stats.isFile()) {
      return send(response, 404, 'Not found');
    }
    response.writeHead(200, {
      'Content-Type': type,
      'Content-Length': stats.size,
      'X-Content-Type-Options': 'nosniff',
    });
    fs.createReadStream(file)
      .on('error', () => response.destroy())
      .pipe(response);
  });
};

const readBody = (request, response, callback) => {
  let body = '';
  request.on('data', (chunk) => {
    body += chunk;
    if (body.length > BODY_LIMIT) {
      send(response, 413, 'Payload too large');
      request.destroy();
    }
  });
  request.on('end', () => {
    if (!response.headersSent) {
      callback(body);
    }
  });
};

// Lists album files; `album` must be a direct child of static/mp3.
const listAlbum = (album, response, result = {}) => {
  const dir = safePath(MP3, '/' + album);
  if (!dir || path.dirname(dir) !== MP3) {
    return send(response, 400, 'Bad album');
  }
  fs.readdir(dir, (error, files) => {
    if (error) {
      return send(response, 404, 'Album not found');
    }
    result.files = files.map((file) => ({ file }));
    send(response, 200, JSON.stringify(result));
  });
};

const actions = {
  scan: (request, response) => {
    fs.readdir(MP3, (error, directories) => {
      if (error) {
        console.log(error);
        return send(response, 500, 'Internal error');
      }
      if (!directories.length) {
        return send(response, 200, JSON.stringify({ directories, files: [] }));
      }
      listAlbum(directories[0], response, { directories });
    });
  },
  update: (request, response) => {
    readBody(request, response, (body) => {
      const { album } = qs.parse(body);
      if (typeof album !== 'string') {
        return send(response, 400, 'Bad album');
      }
      listAlbum(album, response);
    });
  },
};

const listener = (request, response) => {
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
  } catch {
    return send(response, 400, 'Bad request');
  }
  console.log(request.method, JSON.stringify(pathname));

  if (request.method === 'GET') {
    return serveStatic(pathname === '/' ? '/index.html' : pathname, response);
  }
  if (request.method === 'POST') {
    if (pathname === '/scan') return actions.scan(request, response);
    if (pathname === '/update') return actions.update(request, response);
    return send(response, 404, 'Not found');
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

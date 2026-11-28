const path = require('path');
const { BODY_LIMIT } = require('./config');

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

module.exports = { safePath, send, readBody };

const fs = require('fs');
const path = require('path');
const { STATIC, CSP, MIME } = require('./config');
const { safePath, send } = require('./http');

// Parse a single byte range ("bytes=a-b", "bytes=a-", "bytes=-n"), needed for audio seeking.
// Returns { start, end }, null when absent/unparseable (serve whole file), or 'unsatisfiable'.
const parseRange = (header, size) => {
  const match = /^bytes=(\d*)-(\d*)$/.exec(header || '');
  if (!match || !(match[1] || match[2])) return null;
  const [, from, to] = match;
  let start;
  let end = size - 1;
  if (from) {
    start = Number(from);
    if (to) end = Math.min(Number(to), end);
  } else {
    start = Math.max(0, size - Number(to));
  }
  return start > end ? 'unsatisfiable' : { start, end };
};

const serveStatic = (pathname, request, response) => {
  const file = safePath(STATIC, pathname);
  const type = MIME[path.extname(pathname)];
  if (!file || !type) {
    return send(response, 404, 'Not found');
  }
  fs.stat(file, (error, stats) => {
    if (error || !stats.isFile()) {
      return send(response, 404, 'Not found');
    }
    const range = parseRange(request.headers.range, stats.size);
    if (range === 'unsatisfiable') {
      response.writeHead(416, { 'Content-Range': `bytes */${stats.size}` });
      return response.end();
    }
    const { start, end } = range || { start: 0, end: stats.size - 1 };
    const headers = {
      'Content-Type': type,
      'X-Content-Type-Options': 'nosniff',
      'Accept-Ranges': 'bytes',
      'Content-Length': end - start + 1,
    };
    if (type === 'text/html') {
      headers['Content-Security-Policy'] = CSP;
    }
    if (range) {
      headers['Content-Range'] = `bytes ${start}-${end}/${stats.size}`;
    }
    response.writeHead(range ? 206 : 200, headers);
    fs.createReadStream(file, { start, end: Math.max(start, end) })
      .on('error', () => response.destroy())
      .pipe(response);
  });
};

module.exports = { serveStatic, parseRange };

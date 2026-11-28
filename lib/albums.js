const fs = require('fs');
const qs = require('querystring');
const path = require('path');
const { MP3, JSON_TYPE } = require('./config');
const { safePath, send, readBody } = require('./http');

const byName = new Intl.Collator(undefined, { numeric: true }).compare;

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
    result.files = files
      .filter((f) => path.extname(f).toLowerCase() === '.mp3')
      .sort(byName)
      .map((file) => ({ file }));
    send(response, 200, JSON.stringify(result), JSON_TYPE);
  });
};

// POST /scan: list albums plus the first album's files.
const scan = (request, response) => {
  fs.readdir(MP3, { withFileTypes: true }, (error, entries) => {
    if (error) {
      console.log(error);
      return send(response, 500, 'Internal error');
    }
    const directories = entries
      .filter((e) => e.isDirectory() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort(byName);
    if (!directories.length) {
      return send(response, 200, JSON.stringify({ directories, files: [] }), JSON_TYPE);
    }
    listAlbum(directories[0], response, { directories });
  });
};

// POST /update (body: album=<name>): list one album's files.
const update = (request, response) => {
  readBody(request, response, (body) => {
    const { album } = qs.parse(body);
    if (typeof album !== 'string') {
      return send(response, 400, 'Bad album');
    }
    listAlbum(album, response);
  });
};

module.exports = { scan, update };

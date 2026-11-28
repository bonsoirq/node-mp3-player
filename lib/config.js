const path = require('path');

const STATIC = path.join(__dirname, '..', 'static');
const MP3 = path.join(STATIC, 'mp3');
const BODY_LIMIT = 1024;
const CSP = "default-src 'self'; style-src 'self' https://fonts.googleapis.com; font-src https://fonts.gstatic.com";
const JSON_TYPE = 'application/json';

const MIME = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.png': 'image/png',
  '.mp3': 'audio/mpeg',
};

module.exports = { STATIC, MP3, BODY_LIMIT, CSP, JSON_TYPE, MIME };

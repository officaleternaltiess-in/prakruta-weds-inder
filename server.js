const http = require('http');
const fs = require('fs');
const path = require('path');

const baseDir = __dirname;
const targetPort = process.env.PORT ? parseInt(process.env.PORT, 10) : 8888;
const PORTS = Array.from(new Set([targetPort, 8888, 3355, 5500]));

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.svg': 'image/svg+xml',
  '.m4a': 'audio/mp4',
  '.mp4': 'video/mp4',
  '.mp3': 'audio/mpeg'
};

function requestHandler(req, res) {
  let reqPath = decodeURI(req.url.split('?')[0]);
  if (reqPath === '/' || reqPath === '' || reqPath === '/2' || reqPath === '/2/') {
    reqPath = '/index.html';
  }
  if (reqPath.startsWith('/2/')) {
    reqPath = reqPath.slice(2);
  }
  const filePath = path.join(baseDir, reqPath);

  fs.stat(filePath, (err, stats) => {
    if (err || !stats.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('404 Not Found: ' + reqPath);
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    const total = stats.size;
    const range = req.headers.range;

    // Support HTTP Range requests for audio streaming
    if (range) {
      const parts = range.replace(/bytes=/, '').split('-');
      const start = parseInt(parts[0], 10);
      const end = parts[1] ? parseInt(parts[1], 10) : total - 1;
      const chunksize = end - start + 1;
      const file = fs.createReadStream(filePath, { start, end });

      res.writeHead(206, {
        'Content-Range': `bytes ${start}-${end}/${total}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': chunksize,
        'Content-Type': contentType,
        'Access-Control-Allow-Origin': '*'
      });
      file.pipe(res);
    } else {
      res.writeHead(200, {
        'Content-Length': total,
        'Content-Type': contentType,
        'Accept-Ranges': 'bytes',
        'Access-Control-Allow-Origin': '*'
      });
      fs.createReadStream(filePath).pipe(res);
    }
  });
}

console.log('\n======================================================');
console.log('  Prakruta & Inder — Wedding Invitation Local Server');
console.log('======================================================');

PORTS.forEach((port) => {
  const s = http.createServer(requestHandler);
  s.listen(port, '0.0.0.0', () => {
    console.log(`  Live URL: http://localhost:${port}/ (and http://127.0.0.1:${port}/)`);
  }).on('error', (err) => {
    // Only log if not harmless EADDRINUSE on secondary port
    if (err.code !== 'EADDRINUSE') {
      console.log(`  Note on port ${port}: ${err.message}`);
    }
  });
});

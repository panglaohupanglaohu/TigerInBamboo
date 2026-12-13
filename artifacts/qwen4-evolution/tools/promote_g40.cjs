// Supervisor: promote g40 to live (user decision 2026-12-12: go straight to production).
const http = require('http');
const body = JSON.stringify({ genId: 'tiger-skin-g40-mxk2gpx1' });
const req = http.request({
  host: '127.0.0.1', port: 8931, path: '/api/evolution/promote', method: 'POST',
  headers: { 'content-type': 'application/json', 'content-length': Buffer.byteLength(body) },
}, (res) => {
  let d = '';
  res.on('data', (c) => { d += c; });
  res.on('end', () => console.log(res.statusCode, d));
});
req.on('error', (e) => { console.error('promote failed:', e.message); process.exit(1); });
req.end(body);

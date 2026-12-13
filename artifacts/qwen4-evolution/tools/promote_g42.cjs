// Supervisor: promote g42 (gait fix) to live, per user decision to go straight to production.
const http = require('http');
const body = JSON.stringify({ genId: 'tiger-skin-g42-mxk51stb' });
const req = http.request({
  host: '127.0.0.1', port: 8931, path: '/api/evolution/promote', method: 'POST',
  headers: { 'content-type': 'application/json', 'content-length': Buffer.byteLength(body) },
}, (res) => { let d = ''; res.on('data', c => { d += c; }); res.on('end', () => console.log(res.statusCode, d)); });
req.on('error', e => { console.error('promote failed:', e.message); process.exit(1); });
req.end(body);

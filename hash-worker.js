'use strict';
/* Воркер для fast-io: считает хэш файла потоком, не нагружая главный процесс лаунчера */
const { parentPort } = require('worker_threads');
const fs = require('fs'), crypto = require('crypto');
parentPort.on('message', ({ file, algo }) => {
  const h = crypto.createHash(algo || 'sha1'), s = fs.createReadStream(file, { highWaterMark: 1 << 20 });
  s.on('error', e => parentPort.postMessage({ error: String((e && e.code) || (e && e.message) || e) }));
  s.on('data', c => h.update(c));
  s.on('end', () => parentPort.postMessage({ hash: h.digest('hex') }));
});

const fs = require('fs');
const path = require('path');
const { pipeline } = require('stream/promises');
const { safeJoin } = require('./safePath');

const MEDIA_DIR = path.join(__dirname, '..', 'media');
const CHUNK_SIZE = 1024 * 1024;

const MIME = {
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.m4a': 'audio/mp4'
};

async function streamMedia(req, res) {
  const { filename } = req.params;

  let fullPath;
  try {
    fullPath = safeJoin(MEDIA_DIR, filename);
  } catch {
    return res.status(400).json({ error: 'Invalid filename' });
  }

  let stat;
  try {
    stat = await fs.promises.stat(fullPath);
  } catch {
    return res.status(404).json({ error: 'File not found' });
  }

  const mimeType = MIME[path.extname(fullPath).toLowerCase()] || 'application/octet-stream';
  const fileSize = stat.size;
  const rangeHeader = req.headers.range;

  if (!rangeHeader) {
    res.writeHead(200, {
      'Content-Type': mimeType,
      'Content-Length': fileSize,
      'Accept-Ranges': 'bytes'
    });
    try {
      await pipeline(fs.createReadStream(fullPath), res);
    } catch (err) {
      if (err.code !== 'ERR_STREAM_PREMATURE_CLOSE') console.error(err);
    }
    return;
  }

  const match = /^bytes=(\d+)-(\d*)$/.exec(rangeHeader);
  if (!match) {
    return res.status(416).set('Content-Range', `bytes */${fileSize}`).end();
  }

  const start = Number(match[1]);
  const requestedEnd = match[2] ? Number(match[2]) : start + CHUNK_SIZE - 1;
  const end = Math.min(requestedEnd, fileSize - 1);

  if (start >= fileSize || start > end) {
    return res.status(416).set('Content-Range', `bytes */${fileSize}`).end();
  }

  const contentLength = end - start + 1;

  res.writeHead(206, {
    'Content-Range': `bytes ${start}-${end}/${fileSize}`,
    'Accept-Ranges': 'bytes',
    'Content-Length': contentLength,
    'Content-Type': mimeType
  });

  try {
    await pipeline(fs.createReadStream(fullPath, { start, end }), res);
  } catch (err) {
    if (err.code !== 'ERR_STREAM_PREMATURE_CLOSE') console.error(err);
  }
}

module.exports = { streamMedia, MEDIA_DIR };
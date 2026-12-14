const fs = require('fs');
const path = require('path');
const archiver = require('archiver');
const { safeJoin } = require('./safePath');

const FILES_DIR = path.join(__dirname, '..', 'files');

async function listFiles() {
  const entries = await fs.promises.readdir(FILES_DIR, { withFileTypes: true });
  const result = [];
  for (const e of entries) {
    if (!e.isFile()) continue;
    const st = await fs.promises.stat(path.join(FILES_DIR, e.name));
    result.push({ name: e.name, size: st.size });
  }
  return result;
}

async function buildArchive(req, res) {
  let files = req.query.files;
  if (!files) files = [];
  if (!Array.isArray(files)) files = [files];
  if (files.length === 0) {
    return res.status(400).json({ error: 'No files selected' });
  }

  const resolved = [];
  for (const name of files) {
    let fullPath;
    try {
      fullPath = safeJoin(FILES_DIR, name);
    } catch {
      return res.status(400).json({ error: `Invalid filename: ${name}` });
    }
    try {
      const st = await fs.promises.stat(fullPath);
      if (!st.isFile()) throw new Error('not file');
      resolved.push({ name, fullPath });
    } catch {
      return res.status(404).json({ error: `File not found: ${name}` });
    }
  }

  res.setHeader('Content-Type', 'application/zip');
  res.setHeader('Content-Disposition', 'attachment; filename="bundle.zip"');

  const archive = archiver('zip', { zlib: { level: 9 } });

  archive.on('error', (err) => {
    console.error('Archive error:', err);
    if (!res.headersSent) res.status(500).json({ error: 'Archive build failed' });
    else res.end();
  });

  res.on('close', () => {
    if (!res.writableEnded) {
      console.log('Client aborted, cancel archive');
      archive.abort();
    }
  });

  archive.pipe(res);

  for (const f of resolved) {
    archive.file(f.fullPath, { name: f.name });
  }

  const manifest = [
    `Bundle generated: ${new Date().toISOString()}`,
    `Files (${resolved.length}):`,
    ...resolved.map(f => `  - ${f.name}`)
  ].join('\n');
  archive.append(manifest, { name: 'manifest.txt' });

  try {
    await archive.finalize();
  } catch (err) {
    console.error('Finalize error:', err);
  }
}

module.exports = { listFiles, buildArchive, FILES_DIR };
const express = require('express');
const path = require('path');
const fs = require('fs');
const { streamMedia, MEDIA_DIR } = require('./services/streamMedia');
const { listFiles, buildArchive } = require('./services/archive');

const app = express();
const PORT = 3000;

app.use(express.static(path.join(__dirname, 'public')));

app.get('/api/media', async (req, res) => {
  try {
    const entries = await fs.promises.readdir(MEDIA_DIR, { withFileTypes: true });
    const files = entries.filter(e => e.isFile()).map(e => ({ name: e.name }));
    res.json(files);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.get('/api/stream/:filename', streamMedia);

app.get('/api/files', async (req, res) => {
  try {
    res.json(await listFiles());
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.get('/api/archive', buildArchive);

app.listen(PORT, () => console.log(`http://localhost:${PORT}`));
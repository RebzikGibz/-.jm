const fs = require('fs');
const fsp = require('fs/promises');
const zlib = require('zlib');
const { pipeline } = require('stream/promises');
const path = require('path');

const getMemoryMb = () => (process.memoryUsage().rss / 1024 / 1024).toFixed(2);
const TMP = path.join(__dirname, 'tmp');
const BIG = path.join(TMP, 'big.log');
const TARGET_SIZE = 50 * 1024 * 1024;

async function generateBigFile() {
  await fsp.mkdir(TMP, { recursive: true });
  if (fs.existsSync(BIG) && (await fsp.stat(BIG)).size >= TARGET_SIZE) {
    console.log('big.log уже есть, генерация пропущена');
    return;
  }
  console.log('Генерация big.log (~50 МБ)...');
  const ws = fs.createWriteStream(BIG);
  let written = 0;
  const line = 'Lorem ipsum dolor sit amet, consectetur adipiscing elit. '.repeat(20) + '\n';

  return new Promise((resolve, reject) => {
    ws.on('error', reject);
    ws.on('finish', () => { console.log('Готово'); resolve(); });
    function writeMore() {
      while (written < TARGET_SIZE) {
        written += Buffer.byteLength(line);
        if (!ws.write(line)) {
          ws.once('drain', writeMore);
          return;
        }
      }
      ws.end();
    }
    writeMore();
  });
}

async function compressBuffered() {
  const memBefore = getMemoryMb();
  const t0 = Date.now();
  const buf = await fsp.readFile(BIG);
  const gz = zlib.gzipSync(buf);
  await fsp.writeFile(path.join(TMP, 'big-buffer.gz'), gz);
  const memAfter = getMemoryMb();
  console.log(`[BUFFER] Время: ${Date.now() - t0} мс | RAM до: ${memBefore} МБ | RAM после: ${memAfter} МБ | Размер: ${gz.length} байт`);
}

async function compressStream() {
  const memBefore = getMemoryMb();
  const t0 = Date.now();
  await pipeline(
    fs.createReadStream(BIG),
    zlib.createGzip(),
    fs.createWriteStream(path.join(TMP, 'big-stream.gz'))
  );
  const memAfter = getMemoryMb();
  const size = (await fsp.stat(path.join(TMP, 'big-stream.gz'))).size;
  console.log(`[STREAM] Время: ${Date.now() - t0} мс | RAM до: ${memBefore} МБ | RAM после: ${memAfter} МБ | Размер: ${size} байт`);
}

(async () => {
  await generateBigFile();
  await compressBuffered();
  await compressStream();
})();
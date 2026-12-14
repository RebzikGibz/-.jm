const path = require('path');

function safeJoin(baseDir, userFilename) {
  if (userFilename !== path.basename(userFilename)) {
    throw new Error('PATH_TRAVERSAL');
  }
  const base = path.resolve(baseDir);
  const target = path.resolve(base, userFilename);
  if (!target.startsWith(base + path.sep)) {
    throw new Error('PATH_TRAVERSAL');
  }
  return target;
}

module.exports = { safeJoin };
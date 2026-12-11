const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = Number(process.env.PORT) || 8787;
const HOST = process.env.HOST || '127.0.0.1';

const ROOT = __dirname;
const PUBLIC_DIR = process.env.PUBLIC_DIR
  ? path.resolve(ROOT, process.env.PUBLIC_DIR)
  : path.join(ROOT, 'public');
const DATA_DIR = path.join(ROOT, 'data');
const DATA_FILE = path.join(DATA_DIR, 'notes.json');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
};

function ensureDataFile() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DATA_FILE)) {
    fs.writeFileSync(DATA_FILE, JSON.stringify([], null, 2), 'utf8');
  }
}

function readNotes() {
  ensureDataFile();
  try {
    const raw = fs.readFileSync(DATA_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeNotes(notes) {
  ensureDataFile();
  const tmp = `${DATA_FILE}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(notes, null, 2), 'utf8');
  fs.renameSync(tmp, DATA_FILE);
}

function makeId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

function sendJson(res, status, payload) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(JSON.stringify(payload));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
      if (body.length > 1_000_000) {
        reject(new Error('Body too large'));
        req.destroy();
      }
    });
    req.on('end', () => resolve(body));
    req.on('error', reject);
  });
}

function parseJson(body) {
  try {
    return JSON.parse(body || '{}');
  } catch {
    return null;
  }
}

function sanitizeNote(input) {
  const title = typeof input.title === 'string' ? input.title.trim().slice(0, 200) : '';
  const content = typeof input.content === 'string' ? input.content.trim().slice(0, 20000) : '';
  let lecture = typeof input.lecture === 'string' ? input.lecture.trim() : '';
  const allowedLectures = new Set(['', '1', '2', '3']);
  if (!allowedLectures.has(lecture)) {
    lecture = '';
  }
  if (!title && !content) {
    return null;
  }
  return {
    title: title || '未命名笔记',
    content,
    lecture,
  };
}

function handleApi(req, res, pathname) {
  const method = req.method || 'GET';

  if (pathname === '/api/notes' && method === 'GET') {
    const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    const lecture = url.searchParams.get('lecture') || '';
    const notes = readNotes();
    const filtered = lecture
      ? notes.filter((n) => n.lecture === lecture)
      : notes;
    filtered.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    sendJson(res, 200, filtered);
    return true;
  }

  if (pathname === '/api/notes' && method === 'POST') {
    readBody(req)
      .then((body) => {
        const input = parseJson(body);
        const clean = input === null ? null : sanitizeNote(input);
        if (!clean) {
          sendJson(res, 400, { error: '标题和内容至少填写一项。' });
          return;
        }
        const notes = readNotes();
        const now = Date.now();
        const note = {
          id: makeId(),
          title: clean.title,
          content: clean.content,
          lecture: clean.lecture,
          createdAt: now,
          updatedAt: now,
        };
        notes.push(note);
        writeNotes(notes);
        sendJson(res, 201, note);
      })
      .catch(() => sendJson(res, 400, { error: '请求内容无效。' }));
    return true;
  }

  const match = pathname.match(/^\/api\/notes\/([A-Za-z0-9]+)$/);
  if (match && (method === 'PUT' || method === 'DELETE')) {
    const id = match[1];
    const notes = readNotes();
    const index = notes.findIndex((n) => n.id === id);
    if (index === -1) {
      sendJson(res, 404, { error: '没有找到这条笔记。' });
      return true;
    }

    if (method === 'DELETE') {
      const [removed] = notes.splice(index, 1);
      writeNotes(notes);
      sendJson(res, 200, removed);
      return true;
    }

    readBody(req)
      .then((body) => {
        const input = parseJson(body);
        const clean = input === null ? null : sanitizeNote(input);
        if (!clean) {
          sendJson(res, 400, { error: '标题和内容至少填写一项。' });
          return;
        }
        notes[index] = {
          ...notes[index],
          title: clean.title,
          content: clean.content,
          lecture: clean.lecture,
          updatedAt: Date.now(),
        };
        writeNotes(notes);
        sendJson(res, 200, notes[index]);
      })
      .catch(() => sendJson(res, 400, { error: '请求内容无效。' }));
    return true;
  }

  return false;
}

function serveStatic(req, res, pathname) {
  let decoded;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    res.writeHead(400);
    res.end('Bad Request');
    return;
  }

  let relative = decoded.replace(/^\/+/, '');
  if (!relative || relative === '') {
    relative = 'index.html';
  }

  const filePath = path.normalize(path.join(PUBLIC_DIR, relative));
  if (!filePath.startsWith(PUBLIC_DIR + path.sep) && filePath !== PUBLIC_DIR) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  fs.stat(filePath, (err, stat) => {
    if (err || !stat.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end('<h1>404</h1><p>页面不存在。</p>');
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
      'Cache-Control': 'no-cache',
    });
    fs.createReadStream(filePath).pipe(res);
  });
}

const server = http.createServer((req, res) => {
  const pathname = new URL(req.url, `http://${req.headers.host || 'localhost'}`).pathname;

  if (pathname.startsWith('/api/')) {
    const handled = handleApi(req, res, pathname);
    if (!handled) {
      sendJson(res, 404, { error: '接口不存在。' });
    }
    return;
  }

  serveStatic(req, res, pathname);
});

server.listen(PORT, HOST, () => {
  console.log(`AI course notes running at http://${HOST}:${PORT}`);
});

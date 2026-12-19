const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');

const PORT = Number(process.env.PORT) || 80;
const LOCKS_FILE = process.env.LOCKS_FILE || path.join('/tmp', 'intercambio_2026_locks.json');
const INDEX_HTML_PATH = path.join(__dirname, 'index.html');

const ASIGNACIONES = {
  'Carlos Salguero': 'Carol (Evelyn)',
  'Juana Salvador': 'Carlos Sut',
  'Harry Salguero': 'Yair Pablo Sut',
  'María Salvador': 'Himelita Sut',
  'Himelita Sut': 'Juana Salvador',
  'Mario Calel Tol': 'Tito',
  'Antony Calel (Marito)': 'Zulma Guillén',
  'Erika Calel': 'Luis Pablo Guillén',
  'Oscarito Calel': 'Melissa',
  'Jessica Calel': 'Tío Chente',
  'Carol (Evelyn)': 'Harry Salguero',
  'Juan Diego': 'Carlitos Sut Guillén',
  Julio: 'Zaidé Sut',
  Melissa: 'Mario Calel Tol',
  Samuel: 'Carlos Salguero',
  'Tío Chente': 'Jessica Calel',
  'Yair Pablo Sut': 'Oscarito Calel',
  'Zaidé Sut': 'María Salvador',
  Tito: 'Juan Diego',
  'Carlos Sut': 'Erika Calel',
  'Zulma Guillén': 'Samuel',
  'Carlitos Sut Guillén': 'Antony Calel (Marito)',
  'Luis Pablo Guillén': 'Julio',
};

const PARTICIPANTES = Object.keys(ASIGNACIONES);

function loadLocks() {
  try {
    if (fs.existsSync(LOCKS_FILE)) {
      const raw = fs.readFileSync(LOCKS_FILE, 'utf8');
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return new Set(parsed.filter((n) => PARTICIPANTES.includes(n)));
      }
    }
  } catch (err) {
    console.warn('No se pudo leer el archivo de bloqueos:', err.message);
  }
  return new Set();
}

function saveLocks(lockSet) {
  try {
    fs.mkdirSync(path.dirname(LOCKS_FILE), { recursive: true });
    fs.writeFileSync(LOCKS_FILE, JSON.stringify([...lockSet], null, 2), 'utf8');
  } catch (err) {
    console.warn('No se pudo guardar el archivo de bloqueos:', err.message);
  }
}

const lockedParticipants = loadLocks();
const indexHtml = fs.readFileSync(INDEX_HTML_PATH, 'utf8');

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);

  if (req.method === 'GET' && url.pathname === '/api/state') {
    return sendJson(res, 200, {
      participants: PARTICIPANTES,
      locked: [...lockedParticipants],
    });
  }

  if (req.method === 'POST' && url.pathname === '/api/draw') {
    let rawBody = '';
    req.on('data', (chunk) => {
      rawBody += chunk;
      if (rawBody.length > 4096) req.destroy();
    });
    req.on('end', () => {
      let parsed;
      try {
        parsed = JSON.parse(rawBody || '{}');
      } catch {
        return sendJson(res, 400, { error: 'Solicitud inválida.' });
      }

      const name = typeof parsed.name === 'string' ? parsed.name.trim() : '';
      const canonical = PARTICIPANTES.find((p) => p.toLowerCase() === name.toLowerCase());

      if (!canonical) {
        return sendJson(res, 404, { error: 'Participante no encontrado.' });
      }

      if (lockedParticipants.has(canonical)) {
        return sendJson(res, 409, {
          error: 'Este nombre ya realizó su sorteo y quedó bloqueado.',
          locked: [...lockedParticipants],
        });
      }

      lockedParticipants.add(canonical);
      saveLocks(lockedParticipants);

      return sendJson(res, 200, {
        participant: canonical,
        assignedTo: ASIGNACIONES[canonical],
        locked: [...lockedParticipants],
      });
    });
    return;
  }

  if (req.method === 'GET') {
    res.writeHead(200, {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
    });
    res.end(indexHtml);
    return;
  }

  sendJson(res, 404, { error: 'No encontrado' });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Intercambio Familiar 2026 escuchando en puerto ${PORT}`);
});

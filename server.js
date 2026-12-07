const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const HOST = process.env.CLINIPHARM_HOST || '0.0.0.0';
const PORT = Number(process.env.CLINIPHARM_PORT || 8080);
const ROOT = __dirname;
const DATA_DIR = path.join(ROOT, 'data');
const DATA_FILE = path.join(DATA_DIR, 'clinipharm-state.json');
const HTML_FILE = path.join(ROOT, 'Clinipharm.html');
const MAX_BODY = 25 * 1024 * 1024;

let db = { revision: 0, updatedAt: null, state: null };
const clients = new Set();
const sessions = new Map();
const loginFailures = new Map();
const loginLocks = new Map();
function hashPassword(password, salt) { return crypto.createHash('sha256').update(`${salt}:${password}`).digest('hex'); }
function getToken(req, url) { const h=String(req.headers.authorization||''); return h.startsWith('Bearer ') ? h.slice(7) : (url.searchParams.get('token')||''); }
function getSession(req, url) { const token=getToken(req,url); const sess=sessions.get(token); if(!sess) return null; const user=(db.state?.users||[]).find(u=>u.id===sess.userId); if(!user || user.active===false) { sessions.delete(token); return null; } return {token,user}; }

function clone(x) { return JSON.parse(JSON.stringify(x)); }
function loadDb() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(DATA_FILE)) return;
  try {
    const raw = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
    if (raw && typeof raw === 'object' && raw.state) db = raw;
  } catch (e) {
    console.error('Impossible de charger la base centrale :', e.message);
  }
}
function saveDb() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = DATA_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(db), 'utf8');
  fs.renameSync(tmp, DATA_FILE);
}
function json(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Allow-Methods': 'GET,PUT,OPTIONS'
  });
  res.end(body);
}
function broadcast() {
  const message = `data: ${JSON.stringify({ revision: db.revision, updatedAt: db.updatedAt })}\n\n`;
  for (const res of clients) {
    try { res.write(message); } catch (_) { clients.delete(res); }
  }
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0, chunks = [];
    req.on('data', c => {
      size += c.length;
      if (size > MAX_BODY) { reject(new Error('Payload trop volumineux')); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => {
      try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}')); }
      catch (_) { reject(new Error('JSON invalide')); }
    });
    req.on('error', reject);
  });
}
function safeFile(filePath) {
  const normalized = path.normalize(filePath);
  return normalized === HTML_FILE || normalized === path.join(ROOT, 'Clinipharm.html');
}

loadDb();
const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    if (req.method === 'OPTIONS') return json(res, 204, {});

    if (url.pathname === '/api/auth/status' && req.method === 'GET') {
      return json(res, 200, { ok:true, setupNeeded: !(db.state && Array.isArray(db.state.users) && db.state.users.length) });
    }
    if (url.pathname === '/api/auth/setup' && req.method === 'POST') {
      if (db.state && Array.isArray(db.state.users) && db.state.users.length) return json(res, 409, {error:'SETUP_ALREADY_DONE'});
      const body=await readBody(req); const name=String(body.name||'').trim(), username=String(body.username||'').trim(); const password=String(body.password||'');
      if(!name||!username||password.length<8) return json(res,400,{error:'INVALID_SETUP'});
      const salt=crypto.randomBytes(16).toString('hex'); const user={id:crypto.randomUUID(),name,username,role:'Administrateur',active:true,salt,passwordHash:hashPassword(password,salt),createdAt:new Date().toISOString()};
      db.state=db.state||{}; db.state.users=[user]; db.state.session=null; db.state.security=db.state.security||{failedLogins:{},lockedUntil:{},lastLogin:null,auditAnchorHash:'GENESIS'}; db.revision+=1; db.updatedAt=new Date().toISOString(); saveDb();
      const token=crypto.randomBytes(32).toString('hex'); sessions.set(token,{userId:user.id,createdAt:Date.now()});
      return json(res,201,{ok:true,token,session:{id:user.id,username:user.username,name:user.name,role:user.role},user,users:[user],state:db.state,revision:db.revision});
    }
    if (url.pathname === '/api/auth/login' && req.method === 'POST') {
      const body=await readBody(req); const username=String(body.username||'').trim().toLowerCase(); const now=Date.now();
      if((loginLocks.get(username)||0)>now) return json(res,423,{error:'LOCKED'});
      const user=(db.state?.users||[]).find(u=>String(u.username||'').toLowerCase()===username && u.active!==false);
      const supplied=String(body.password||'');
      if(!user || hashPassword(supplied,user.salt)!==user.passwordHash) { const n=(loginFailures.get(username)||0)+1; loginFailures.set(username,n); if(n>=5){loginLocks.set(username,now+5*60*1000);loginFailures.set(username,0);} return json(res,401,{error:(loginLocks.get(username)||0)>now?'LOCKED':'INVALID_CREDENTIALS'}); }
      loginFailures.delete(username); loginLocks.delete(username); const token=crypto.randomBytes(32).toString('hex'); sessions.set(token,{userId:user.id,createdAt:now});
      const session={id:user.id,username:user.username,name:user.name,role:user.role}; return json(res,200,{ok:true,token,session,users:db.state.users||[],security:db.state.security||{},state:db.state,revision:db.revision});
    }
    if (url.pathname === '/api/auth/logout' && req.method === 'POST') { const token=getToken(req,url); sessions.delete(token); return json(res,200,{ok:true}); }

    if (url.pathname === '/api/health' && req.method === 'GET') {
      return json(res, 200, { ok: true, service: 'Clinipharm local server', revision: db.revision, updatedAt: db.updatedAt, clients: clients.size });
    }
    if (url.pathname === '/api/state' && req.method === 'GET') {
      if (!getSession(req,url)) return json(res,401,{error:'AUTH_REQUIRED'});
      return json(res, 200, { revision: db.revision, updatedAt: db.updatedAt, state: db.state });
    }
    if (url.pathname === '/api/state' && req.method === 'PUT') {
      if (!getSession(req,url)) return json(res,401,{error:'AUTH_REQUIRED'});
      const payload = await readBody(req);
      const expected = Number(payload.revision || 0);
      if (expected !== db.revision) {
        return json(res, 409, { ok: false, error: 'CONFLICT', revision: db.revision, updatedAt: db.updatedAt });
      }
      if (!payload.state || typeof payload.state !== 'object') return json(res, 400, { ok:false, error:'STATE_REQUIRED' });
      db.revision += 1;
      db.updatedAt = new Date().toISOString();
      db.state = payload.state;
      db.state.session = null;
      saveDb();
      broadcast();
      return json(res, 200, { ok: true, revision: db.revision, updatedAt: db.updatedAt });
    }
    if (url.pathname === '/api/events' && req.method === 'GET') {
      if (!getSession(req,url)) return json(res,401,{error:'AUTH_REQUIRED'});
      res.writeHead(200, { 'Content-Type':'text/event-stream; charset=utf-8', 'Cache-Control':'no-cache', 'Connection':'keep-alive', 'Access-Control-Allow-Origin':'*' });
      res.write(`retry: 3000\n\n`);
      clients.add(res);
      req.on('close', () => clients.delete(res));
      return;
    }
    if (req.method === 'GET' && (req.url === '/' || req.url === '/Clinipharm.html')) {
      if (!fs.existsSync(HTML_FILE)) return json(res, 404, { error:'Clinipharm.html introuvable' });
      const stat = fs.statSync(HTML_FILE);
      res.writeHead(200, { 'Content-Type':'text/html; charset=utf-8', 'Content-Length':stat.size, 'Cache-Control':'no-store' });
      return fs.createReadStream(HTML_FILE).pipe(res);
    }
    return json(res, 404, { error:'NOT_FOUND' });
  } catch (e) {
    console.error(e);
    return json(res, 500, { ok:false, error:e.message || 'SERVER_ERROR' });
  }
});

server.listen(PORT, HOST, () => {
  console.log(`Clinipharm serveur local : http://localhost:${PORT}`);
  console.log(`Réseau LAN : http://IP-DU-SERVEUR:${PORT}`);
  console.log(`Base centrale : ${DATA_FILE}`);
});

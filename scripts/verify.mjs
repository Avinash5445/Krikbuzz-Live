// Contract check. Needs Node 22+.  BASE=<api url> [WS_BASE=<ws url ending /ws>] node scripts/verify.mjs
const BASE = process.env.BASE ?? 'http://localhost:8080';
const WS = process.env.WS_BASE ?? `${BASE.replace(/^http/, 'ws')}/ws`;
let failures = 0;
const check = (name, ok, detail = '') => {
  if (!ok) failures++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name} ${ok ? '' : detail}`);
};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function call(path, { token, body, method = body ? 'POST' : 'GET' } = {}) {
  const res = await fetch(BASE + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: body && JSON.stringify(body),
  });
  return { status: res.status, body: await res.json().catch(() => null) };
}

const health = await call('/api/health');
check('health', health.status === 200 && JSON.stringify(health.body) === '{"status":"ok"}');

const email = `verify${Date.now()}@test.com`;
const signup = await call('/api/auth/signup', { body: { email, password: 'password123', name: 'Verifier' } });
check('signup gives a fan', !!signup.body?.token && signup.body.user?.role === 'fan', signup.status);
const login = await call('/api/auth/login', { body: { email, password: 'password123' } });
check('login', login.status === 200 && !!login.body?.token, login.status);
check('wrong password 401', (await call('/api/auth/login', { body: { email, password: 'nope' } })).status === 401);
const fan = login.body?.token;

const list = await call('/api/matches');
const demo = list.body?.find?.((m) => m.id === 'demo');
check('demo match listed', !!demo);
const since = Math.max(0, (demo?.lastSeq ?? 0) - 10);
const balls = (await call(`/api/matches/demo/balls?since=${since}`)).body?.balls ?? [];
check('balls ordered, gap free', balls.length > 0 && balls.every((b, i) => b.seq === since + 1 + i));
check('overs are X.Y', balls.every((b) => /^\d+\.[0-5]$/.test(b.overs)));
check('fan cannot simulate', (await call('/api/matches/demo/simulate', { token: fan, method: 'POST' })).status === 403);

const got = [];
const socket = new WebSocket(`${WS}?matchId=demo&since=${since}`);
socket.onmessage = (e) => got.push({ ...JSON.parse(e.data), at: Date.now() });
socket.onerror = () => check('websocket connects', false, WS);
await wait(8000);
const live = got.filter((m) => m.type === 'ball');
check('replay then live, no gaps or duplicates', live.length > balls.length && live.every((b, i) => b.seq === since + 1 + i));
check('a ball at least every 3s', live.slice(-3).every((b, i, a) => i === 0 || b.at - a[i - 1].at <= 3200));

const admin = await call('/api/auth/login', { body: {
  email: process.env.ADMIN_EMAIL ?? 'admin@krikbuzz.local', password: process.env.ADMIN_PASSWORD ?? 'admin12345' } });
const sim = await call('/api/matches/demo/simulate', { token: admin.body?.token, method: 'POST' });
await wait(1000);
check('admin simulate, delivered within 1s', sim.status === 200 && got.some((m) => m.type === 'ball' && m.seq === sim.body.seq), sim.status);

const predict = (body, token = fan) => call('/api/matches/demo/predictions', { token, body });
const pick = { innings: 2, over: 20, bucket: '6-10' };
check('prediction needs login', (await predict(pick, null)).status === 401);
check('bad bucket 400', (await predict({ ...pick, bucket: '7' })).status === 400);
const first = (await predict(pick)).status;
check('prediction accepted or locked', first === 201 || first === 409, first);
check('second prediction 409', (await predict(pick)).status === 409);
check('leaderboard', Array.isArray((await call('/api/matches/demo/leaderboard')).body?.leaderboard));

const chat = (text) => call('/api/matches/demo/chat', { token: fan, body: { text } });
const sent = await chat('What a match');
await wait(1000);
check('chat broadcast', sent.status === 201 && got.some((m) => m.type === 'chat' && m.id === sent.body.id), sent.status);
check('abuse 422', (await chat('you idiot')).status === 422);
const codes = [];
for (let i = 0; i < 4; i++) codes.push((await chat(`Great over ${i}`)).status);
check('rate limit 429', codes.includes(429), codes.join(','));

const ask = (question) => call('/api/matches/demo/ask', { token: fan, body: { question } });
check('ask answers', typeof (await ask('score')).body?.answer === 'string');
check('ask refuses player stats', /can't/.test((await ask('How many runs did Kohli score?')).body?.answer ?? ''));

socket.close();
console.log(failures ? `${failures} check(s) failed` : 'All checks passed');
process.exit(failures ? 1 : 0);
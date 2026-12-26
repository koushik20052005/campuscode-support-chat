// CampusCode Support Chat transport — same-origin polling API (Vercel serverless).
// Why: public MQTT brokers use wss on non-443 ports (8084/8884/8081) which are
// blocked/unreliable on many networks (admin stuck on "connecting").
// This API rides HTTPS 443 on the same domain as the site, so wherever the
// page loads, chat connects. No database: events live in function memory only,
// expire within minutes, closed-chat data is purged — matching the product rule.
const g = globalThis;
if (!g.__ccChat) g.__ccChat = { seq: 0, events: [], retained: new Map(), bytes: 0 };
const store = g.__ccChat;
const NS = 'campuscode-ov26-support-v1';
const EVENT_TTL = 15 * 60 * 1000;      // chat/join/meta events
const MEDIA_TTL = 6 * 60 * 1000;       // media chunks
const RETAINED_TTL = 20 * 60 * 1000;   // join/control/meta/broadcast retained
const MAX_EVENTS = 3000;
const MAX_BYTES = 10 * 1024 * 1024;

function prune(now) {
  let removedBytes = 0;
  store.events = store.events.filter(e => {
    const ttl = e.topic.includes('/media/') ? MEDIA_TTL : EVENT_TTL;
    const keep = now - e.ts < ttl;
    if (!keep) removedBytes += e.size;
    return keep;
  });
  store.bytes -= removedBytes;
  while (store.events.length > MAX_EVENTS || store.bytes > MAX_BYTES) {
    const e = store.events.shift();
    if (!e) break;
    store.bytes -= e.size;
  }
  for (const [topic, e] of store.retained) {
    if (now - e.ts > RETAINED_TTL) store.retained.delete(topic);
  }
}
function match(pattern, topic) {
  const p = pattern.split('/'), t = topic.split('/');
  if (p.length !== t.length) return false;
  return p.every((seg, i) => seg === '+' || seg === t[i]);
}
function validTopic(topic) {
  return typeof topic === 'string' && topic.startsWith(NS + '/') &&
    topic.length < 200 && !topic.includes('..');
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') { res.status(204).end(''); return; }
  const now = Date.now();
  prune(now);
  try {
    if (req.method === 'POST') {
      let body = req.body;
      if (typeof body === 'string') body = JSON.parse(body || '{}');
      const { topic, payload, retain, eid } = body || {};
      if (!validTopic(topic) || payload === undefined) {
        res.status(400).end(JSON.stringify({ ok: false, error: 'bad topic/payload' }));
        return;
      }
      const size = JSON.stringify(payload).length;
      if (size > 200000) { res.status(413).end(JSON.stringify({ ok: false, error: 'too large' })); return; }
      const ev = { seq: ++store.seq, eid: String(eid || store.seq), topic, payload, ts: now, size };
      const isEmpty = payload && typeof payload === 'object' && Object.keys(payload).length === 0;
      if (retain) {
        if (isEmpty) store.retained.delete(topic);
        else store.retained.set(topic, ev);
      }
      store.events.push(ev);
      store.bytes += size;
      prune(now);
      res.status(200).end(JSON.stringify({ ok: true, seq: ev.seq }));
      return;
    }
    if (req.method === 'GET') {
      const url = new URL(req.url, 'http://x');
      const since = parseInt(url.searchParams.get('since') || '0', 10) || 0;
      const topics = (url.searchParams.get('topics') || '').split(',').map(s => decodeURIComponent(s)).filter(Boolean);
      const retainedFor = (url.searchParams.get('retained') || '').split(',').map(s => decodeURIComponent(s)).filter(Boolean);
      const out = [];
      const seen = new Set();
      for (const pat of retainedFor) {
        for (const ev of store.retained.values()) {
          if (match(pat, ev.topic) && !seen.has(ev.eid)) { seen.add(ev.eid); out.push(ev); }
        }
      }
      for (const ev of store.events) {
        if (ev.seq > since && topics.some(p => match(p, ev.topic)) && !seen.has(ev.eid)) {
          seen.add(ev.eid); out.push(ev);
        }
      }
      out.sort((a, b) => a.seq - b.seq);
      res.status(200).end(JSON.stringify({
        ok: true, seq: store.seq, now,
        events: out.slice(-500).map(e => ({ seq: e.seq, eid: e.eid, topic: e.topic, payload: e.payload, ts: e.ts }))
      }));
      return;
    }
    res.status(405).end(JSON.stringify({ ok: false }));
  } catch (e) {
    res.status(500).end(JSON.stringify({ ok: false, error: String(e && e.message || e) }));
  }
};

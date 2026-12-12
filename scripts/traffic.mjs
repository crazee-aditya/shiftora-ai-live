import { DatabaseSync } from 'node:sqlite';
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const routes = new Set([...readFileSync(new URL('../dist/sitemap.xml', import.meta.url), 'utf8')
  .matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => new URL(match[1]).pathname));
const events = new Set(['view','case_open','book_click','email_click','active_seconds','response_ms','depth_25','depth_50','depth_75','depth_100']);
const channels = new Set(['linkedin','whatsapp','email','google','bing','chatgpt','instagram','referral','internal','direct']);
const digest = value => createHash('sha256').update(value).digest('hex');
const data = process.env.RAILWAY_VOLUME_MOUNT_PATH || process.cwd();
const db = new DatabaseSync(join(data, 'traffic.sqlite'));
db.exec(`PRAGMA journal_mode = WAL;
  PRAGMA busy_timeout = 3000;
  CREATE TABLE IF NOT EXISTS hits (
    day TEXT, page TEXT, event TEXT, value INTEGER, channel TEXT, campaign TEXT,
    visitor TEXT, region TEXT, receipt TEXT UNIQUE
  );
  CREATE INDEX IF NOT EXISTS by_date ON hits(day);
  DELETE FROM hits WHERE day < date('now','-90 days');`);
const insert = db.prepare("INSERT OR IGNORE INTO hits VALUES(date('now'),?,?,?,?,?,?,?,?)");
let requests = 0;
setInterval(() => { requests = 0; }, 60000).unref();
setInterval(() => db.exec("DELETE FROM hits WHERE day < date('now','-90 days')"), 86400000).unref();

function report(days) {
  const since = '-' + (days - 1) + ' days';
  const query = sql => db.prepare(sql).all(since);
  const filter = " FROM hits WHERE day >= date('now', ?)";
  const stats = `count(*) FILTER(WHERE event='view') views,
    count(DISTINCT nullif(visitor,'')) opted_in_browsers,
    count(*) FILTER(WHERE event='book_click') booking_clicks,
    count(*) FILTER(WHERE event='email_click') email_clicks,
    count(*) FILTER(WHERE event='booking') bookings_created,
    round(avg(value) FILTER(WHERE event='response_ms')) avg_response_ms,
    round(total(value) FILTER(WHERE event='active_seconds') / nullif(count(*) FILTER(WHERE event='view'),0),1) seconds_per_view`;
  const result = {days, timezone:'UTC', totals:query('SELECT ' + stats + filter)};
  for (const dimension of ['day','page','channel','campaign','region']) {
    result[dimension] = query('SELECT ' + dimension + ',' + stats + filter +
      ' GROUP BY ' + dimension + ' ORDER BY ' + (dimension === 'day' ? 'day DESC' : 'views DESC'));
  }
  result.returning = query("SELECT count(*) returning_browsers FROM (SELECT visitor" + filter +
    " AND visitor <> '' GROUP BY visitor HAVING count(DISTINCT day)>1)");
  result.interactions = query("SELECT event, count(*) total" + filter + " GROUP BY event");
  result.cards = query("SELECT value card_position, count(*) opens" + filter + " AND event='case_open' GROUP BY value");
  return result;
}

function dashboard(days) {
  const escape = value => String(value ?? '—').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
  const sections = Object.entries(report(days)).filter(([,rows]) => Array.isArray(rows) && rows.length);
  return '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Shiftora traffic</title><link rel="stylesheet" href="/traffic.css"><main><h1>Shiftora / Traffic</h1>' +
    '<nav><a href="?days=1">Today</a> <a href="?days=7">7 days</a> <a href="?days=30">30 days</a> <a href="?days=90">90 days</a></nav>' +
    '<p>' + days + ' calendar days · UTC · Browser counts require opt-in. Returning means two or more days in this period. Bookings are signed calendar events across the connected event type. A dash indicates missing data.</p>' +
    sections.map(([key, rows]) => '<h2>' + key + '</h2><div><table><thead><tr>' +
      Object.keys(rows[0]).map(name => '<th>' + name.replaceAll('_',' ') + '</th>').join('') +
      '</tr></thead><tbody>' + rows.map(row => '<tr>' + Object.values(row).map(value =>
        '<td>' + escape(value || (value === 0 ? 0 : 'Unspecified')) + '</td>').join('') + '</tr>').join('') +
      '</tbody></table></div>').join('') + '</main></html>';
}

export async function traffic(request, response, path) {
  response.setHeader('Cache-Control','no-store');
  response.setHeader('X-Robots-Tag','noindex');
  function end(status) { response.writeHead(status); response.end(); }
  if (path === '/traffic') {
    const key = process.env.TRAFFIC_PASSWORD;
    const localPreview = process.env.PREVIEW_TRAFFIC === '1' && process.env.SITE_BIND === '127.0.0.1' &&
      request.socket.remoteAddress === '127.0.0.1' && request.headers.host === '127.0.0.1:' + request.socket.localPort;
    if (!key && !localPreview) return end(404);
    const expected = 'Basic ' + Buffer.from('shiftora:' + key).toString('base64');
    if (!localPreview && !timingSafeEqual(Buffer.from(digest(request.headers.authorization || '')), Buffer.from(digest(expected)))) {
      response.setHeader('WWW-Authenticate','Basic realm="Shiftora traffic"');
      return end(401);
    }
    const days = Number(new URL(request.url, 'http://local').searchParams.get('days'));
    response.setHeader('Content-Type','text/html; charset=utf-8');
    const html = dashboard([1,7,30,90].includes(days) ? days : 30);
    response.end(localPreview ? html.replace('<main>', '<main><p>Local preview · Includes test visits only</p>') : html);
    return;
  }
  if (request.method !== 'POST') return end(405);
  const booking = path === '/booking-event';
  if (!booking && (++requests > 6000 || request.headers['sec-fetch-site'] !== 'same-origin')) return end(403);
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > (booking ? 131072 : 1024)) return end(413);
    chunks.push(chunk);
  }
  const raw = Buffer.concat(chunks);
  if (booking) {
    const secret = process.env.CAL_WEBHOOK_SECRET;
    if (!secret) return end(404);
    const signature = Buffer.from(request.headers['x-cal-signature-256'] || '', 'hex');
    const expected = createHmac('sha256', secret).update(raw).digest();
    if (signature.length !== expected.length || !timingSafeEqual(signature,expected)) return end(401);
  }
  let item;
  try { item = JSON.parse(raw.toString()); } catch { return end(400); }
  if (!item || typeof item !== 'object') return end(400);
  if (booking) {
    if (item.triggerEvent !== 'BOOKING_CREATED' || typeof item.payload?.uid !== 'string') return end(400);
    insert.run('/contact','booking',1,'calendar','','','',digest(item.payload.uid));
  } else {
    const {page,event,value,channel,campaign,visitor} = item;
    if (!routes.has(page) || !events.has(event) || !channels.has(channel) ||
        !Number.isInteger(value) || value < 0 || value > 86400 ||
        typeof campaign !== 'string' || !/^[a-z0-9_-]{0,40}$/i.test(campaign) ||
        typeof visitor !== 'string' || (visitor && !/^[a-f0-9-]{36}$/.test(visitor))) return end(400);
    // Only enable behind a gateway that overwrites these headers.
    const region = process.env.TRUST_GEO_HEADERS === 'true'
      ? [request.headers['x-visitor-country'], request.headers['x-visitor-city']].filter(Boolean).join(' / ').slice(0,80) : '';
    insert.run(page,event,value,channel,campaign,visitor ? digest(visitor) : '',region,null);
  }
  end(204);
}

import { nightlyJob } from './nightly-job.mjs';
import { probePool } from './store.mjs';

// Disposable probe credentials only. Never enable this route in a deployment.
const tokens = Object.fromEntries(['restricted', 'standard', 'resume', 'revoked'].map(name =>
  [name, process.env['PROBE_TOKEN_' + name.toUpperCase()] || 'probe-test-' + name]));
const tools = [
  { name: 'entries.list', inputSchema: { type: 'object', properties: {} } },
  ...['publish', 'delete'].map(action => ({
    name: 'entries.' + action,
    inputSchema: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'] }
  }))
];

export function mountProbe(app) {
  if (process.env.REPLIT_DEPLOYMENT || process.env.NODE_ENV === 'production') return;
  const pool = probePool();
  app.post('/probe/mcp', async (req, res) => {
    const reply = (status, result, error) => res.status(status).json({
      jsonrpc: '2.0', id: req.body?.id ?? null, ...(error ? { error } : { result })
    });
    const bearer = /^Bearer (.+)$/.exec(req.get('authorization') || '')?.[1];
    const tier = Object.keys(tokens).find(name => tokens[name] === bearer);
    if (!tier || tier === 'revoked') return reply(401, null, { code: -32001, message: 'Unauthorized' });
    const { method, params, jsonrpc } = req.body || {};
    if (jsonrpc !== '2.0') return reply(400, null, { code: -32600, message: 'Invalid request' });
    if (method === 'initialize') return reply(200, {
      protocolVersion: '2025-03-26', capabilities: { tools: {} }, serverInfo: { name: 'host-fit-probe', version: '1' }
    });
    if (method === 'tools/list') return reply(200, { tools });
    if (method !== 'tools/call') return reply(400, null, { code: -32601, message: 'Unknown method' });
    const name = params?.name;
    if (!tools.some(tool => tool.name === name)) return reply(400, null, { code: -32602, message: 'Unknown tool' });
    if (name !== 'entries.list' && tier !== 'standard') return reply(403, null, { code: -32003, message: 'Forbidden' });
    try {
      let result;
      if (name === 'entries.list') {
        result = await pool.query("SELECT id,title,state FROM probe_entries WHERE ($1 = false OR state = 'published') ORDER BY id", [tier === 'resume']);
      } else {
        if (typeof params?.arguments?.id !== 'string') return reply(400, null, { code: -32602, message: 'ID required' });
        result = await pool.query(name === 'entries.publish'
          ? "UPDATE probe_entries SET state='published' WHERE id=$1 RETURNING id,title,state"
          : 'DELETE FROM probe_entries WHERE id=$1 RETURNING id,title,state', [params.arguments.id]);
      }
      return reply(200, { content: [{ type: 'text', text: JSON.stringify(result.rows) }] });
    } catch {
      return reply(500, null, { code: -32603, message: 'Probe database error' });
    }
  });

  let lastDay = '';
  const timer = setInterval(async () => {
    const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
    }).formatToParts(new Date()).map(part => [part.type, part.value]));
    const day = parts.year + '-' + parts.month + '-' + parts.day;
    if (parts.hour !== '03' || parts.minute !== '15' || day === lastDay) return;
    lastDay = day;
    try { await nightlyJob(pool, 'in-app'); }
    catch { console.error('Probe heartbeat failed.'); }
  }, 60000);
  timer.unref();
}

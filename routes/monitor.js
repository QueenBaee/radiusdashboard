const router = require('express').Router();
const pool = require('../config/db');

function sseSetup(res) {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();
}

function sseSend(res, data) {
  res.write(`data: ${JSON.stringify(data)}\n\n`);
}

// ── Radius Auth Live (polling radpostauth) ───────────────
router.get('/radius-log', async (req, res) => {
  sseSetup(res);

  let lastId = null;

  // ambil lastId awal
  try {
    const r = await pool.query(`SELECT MAX(id) AS id FROM radpostauth`);
    lastId = r.rows[0].id || 0;
  } catch (e) {
    sseSend(res, { line: `[ERR] ${e.message}` });
    return;
  }

  sseSend(res, { line: `[INFO] Live monitoring radpostauth dimulai (polling 2s)...` });

  async function poll() {
    try {
      const result = await pool.query(
        `SELECT id, username, reply, authdate, calledstationid, callingstationid
         FROM radpostauth
         WHERE id > $1
         ORDER BY id ASC
         LIMIT 50`,
        [lastId]
      );
      for (const r of result.rows) {
        lastId = r.id;
        const status = r.reply === 'Access-Accept' ? '✓ ACCEPT' : '✗ REJECT';
        const time   = new Date(r.authdate).toLocaleTimeString('id-ID');
        const mac    = r.callingstationid || '-';
        const ap     = r.calledstationid  || '-';
        const line   = `[${time}] ${status} | ${r.username} | AP: ${ap} | MAC: ${mac}`;
        sseSend(res, { line, reply: r.reply });
      }
    } catch (e) {
      sseSend(res, { line: `[ERR] ${e.message}` });
    }
  }

  const interval = setInterval(poll, 2000);
  req.on('close', () => clearInterval(interval));
});

// ── PostgreSQL Active Queries ─────────────────────────────
router.get('/pg-queries', async (req, res) => {
  sseSetup(res);

  async function sendQueries() {
    try {
      const result = await pool.query(`
        SELECT
          pid,
          state,
          EXTRACT(EPOCH FROM (now() - query_start))::int AS durasi_detik,
          LEFT(query, 200) AS query,
          application_name,
          client_addr
        FROM pg_stat_activity
        WHERE state != 'idle'
          AND query NOT ILIKE '%pg_stat_activity%'
        ORDER BY durasi_detik DESC
      `);
      sseSend(res, { rows: result.rows, ts: new Date().toISOString() });
    } catch (e) {
      sseSend(res, { error: e.message });
    }
  }

  await sendQueries();
  const interval = setInterval(sendQueries, 1000);
  req.on('close', () => clearInterval(interval));
});

module.exports = router;

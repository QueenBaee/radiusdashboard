const router = require('express').Router();
const pool = require('../config/db');

router.get('/', async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        radacctid, username, nasipaddress, nasportid,
        callingstationid, framedipaddress, acctstarttime,
        EXTRACT(EPOCH FROM (NOW() - acctstarttime))::int AS duration_seconds,
        acctinputoctets, acctoutputoctets
      FROM radacct
      WHERE acctstoptime IS NULL
      ORDER BY acctstarttime DESC
      LIMIT 100
    `);
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/:id', async (req, res) => {
  try {
    const result = await pool.query(`
      UPDATE radacct
      SET acctstoptime = NOW(), acctterminatecause = 'Admin-Reset'
      WHERE radacctid = $1 AND acctstoptime IS NULL
    `, [req.params.id]);
    if (result.rowCount === 0) return res.status(404).json({ error: 'Session not found or already stopped' });
    res.json({ success: true, message: `Session ${req.params.id} disconnected` });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;

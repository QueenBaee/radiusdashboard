const router = require('express').Router();
const pool = require('../config/db');

router.get('/', async (req, res) => {
  try {
    const [sessions, authToday, rejectToday, totalUsers] = await Promise.all([
      pool.query(`SELECT COUNT(*) AS count FROM radacct WHERE acctstoptime IS NULL`),
      pool.query(`SELECT COUNT(*) AS count FROM radpostauth WHERE authdate >= CURRENT_DATE AND reply = 'Access-Accept'`),
      pool.query(`SELECT COUNT(*) AS count FROM radpostauth WHERE authdate >= CURRENT_DATE AND reply = 'Access-Reject'`),
      pool.query(`SELECT COUNT(*) AS count FROM radcheck`),
    ]);
    res.json({
      activeSessions: parseInt(sessions.rows[0].count),
      authToday:      parseInt(authToday.rows[0].count),
      rejectToday:    parseInt(rejectToday.rows[0].count),
      totalUsers:     parseInt(totalUsers.rows[0].count),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/auth-hourly', async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        EXTRACT(HOUR FROM authdate) AS hour,
        COUNT(*) FILTER (WHERE reply = 'Access-Accept') AS accept,
        COUNT(*) FILTER (WHERE reply = 'Access-Reject') AS reject
      FROM radpostauth
      WHERE authdate >= CURRENT_DATE
      GROUP BY hour
      ORDER BY hour
    `);
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/auth-methods', async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        CASE
          WHEN authinfo ILIKE '%PEAP%'    THEN 'PEAP/MSCHAPv2'
          WHEN authinfo ILIKE '%EAP-TLS%' THEN 'EAP-TLS'
          WHEN authinfo ILIKE '%EAP-TTLS%'THEN 'EAP-TTLS'
          ELSE 'PAP/CHAP'
        END AS method,
        COUNT(*) AS count
      FROM radpostauth
      WHERE authdate >= CURRENT_DATE
      GROUP BY method
      ORDER BY count DESC
    `);
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;

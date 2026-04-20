const router = require('express').Router();
const pool = require('../config/db');

router.get('/top-users', async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        username,
        SUM(acctinputoctets)  AS total_download,
        SUM(acctoutputoctets) AS total_upload,
        COUNT(*)              AS session_count
      FROM radacct
      WHERE acctstarttime >= CURRENT_DATE
      GROUP BY username
      ORDER BY total_download DESC
      LIMIT 10
    `);
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/', async (req, res) => {
  const limit    = Math.min(parseInt(req.query.limit) || 50, 500);
  const username = req.query.username;
  try {
    let query, params;
    if (username) {
      query  = `
        SELECT radacctid, username, nasipaddress, acctstarttime, acctstoptime,
               acctsessiontime, acctinputoctets, acctoutputoctets,
               acctterminatecause, framedipaddress, callingstationid
        FROM radacct WHERE username = $1 ORDER BY acctstarttime DESC LIMIT $2`;
      params = [username, limit];
    } else {
      query  = `
        SELECT radacctid, username, nasipaddress, acctstarttime, acctstoptime,
               acctsessiontime, acctinputoctets, acctoutputoctets,
               acctterminatecause, framedipaddress, callingstationid
        FROM radacct ORDER BY acctstarttime DESC LIMIT $1`;
      params = [limit];
    }
    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;

const router = require('express').Router();
const pool = require('../config/db');

router.get('/', async (req, res) => {
  const limit  = Math.min(parseInt(req.query.limit)  || 100, 500);
  const offset = parseInt(req.query.offset) || 0;
  const reply  = req.query.reply;
  try {
    let query, params;
    if (reply) {
      query  = `SELECT id, username, pass, reply, authdate, calledstationid, callingstationid FROM radpostauth WHERE reply = $1 ORDER BY authdate DESC LIMIT $2 OFFSET $3`;
      params = [reply, limit, offset];
    } else {
      query  = `SELECT id, username, pass, reply, authdate, calledstationid, callingstationid FROM radpostauth ORDER BY authdate DESC LIMIT $1 OFFSET $2`;
      params = [limit, offset];
    }
    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;

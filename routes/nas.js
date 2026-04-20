const router = require('express').Router();
const pool = require('../config/db');

router.get('/', async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        n.id, n.nasname, n.shortname, n.type,
        n.ports, n.secret, n.description,
        COUNT(a.radacctid) FILTER (WHERE a.acctstoptime IS NULL) AS active_sessions
      FROM nas n
      LEFT JOIN radacct a ON a.nasipaddress = n.nasname
      GROUP BY n.id
      ORDER BY n.shortname
    `);
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/', async (req, res) => {
  const { nasname, shortname, type, secret, description } = req.body;
  if (!nasname || !secret) return res.status(400).json({ error: 'nasname and secret required' });
  try {
    await pool.query(
      `INSERT INTO nas (nasname, shortname, type, secret, description) VALUES ($1, $2, $3, $4, $5)`,
      [nasname, shortname || null, type || 'other', secret, description || null]
    );
    res.status(201).json({ success: true, message: `NAS ${nasname} added` });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/:id', async (req, res) => {
  try {
    const result = await pool.query(`DELETE FROM nas WHERE id = $1`, [req.params.id]);
    if (result.rowCount === 0) return res.status(404).json({ error: 'NAS not found' });
    res.json({ success: true, message: `NAS ${req.params.id} deleted` });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;

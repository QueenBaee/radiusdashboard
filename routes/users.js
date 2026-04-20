const router = require('express').Router();
const pool = require('../config/db');

router.get('/groups', async (req, res) => {
  try {
    const result = await pool.query(`SELECT DISTINCT groupname FROM radusergroup ORDER BY groupname`);
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/', async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        rc.id, rc.username, rc.attribute, rc.op, rc.value,
        ug.groupname,
        (
          SELECT authdate FROM radpostauth rp
          WHERE rp.username = rc.username
          ORDER BY authdate DESC LIMIT 1
        ) AS last_login
      FROM radcheck rc
      LEFT JOIN radusergroup ug ON ug.username = rc.username
      WHERE rc.attribute = 'Cleartext-Password'
      ORDER BY rc.username
      LIMIT 200
    `);
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/', async (req, res) => {
  const { username, password, groupname } = req.body;
  if (!username || !password) return res.status(400).json({ error: 'username and password required' });
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(
      `INSERT INTO radcheck (username, attribute, op, value) VALUES ($1, 'Cleartext-Password', ':=', $2)`,
      [username, password]
    );
    if (groupname) {
      await client.query(
        `INSERT INTO radusergroup (username, groupname, priority) VALUES ($1, $2, 1)`,
        [username, groupname]
      );
    }
    await client.query('COMMIT');
    res.status(201).json({ success: true, message: `User ${username} created` });
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(500).json({ error: err.message });
  } finally {
    client.release();
  }
});

router.delete('/:username', async (req, res) => {
  const { username } = req.params;
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(`DELETE FROM radcheck     WHERE username = $1`, [username]);
    await client.query(`DELETE FROM radreply     WHERE username = $1`, [username]);
    await client.query(`DELETE FROM radusergroup WHERE username = $1`, [username]);
    await client.query('COMMIT');
    res.json({ success: true, message: `User ${username} deleted` });
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(500).json({ error: err.message });
  } finally {
    client.release();
  }
});

module.exports = router;

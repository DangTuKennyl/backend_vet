const express = require('express');
const router = express.Router();
const pool = require('../db');
const auth = require('../middleware/auth');
const bcrypt = require('bcrypt');
const multer = require('multer');

// Cấu hình multer để xử lý FormData nhưng không lưu file
const upload = multer();

router.get('/', auth(['admin']), async (req, res, next) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const offset = (page - 1) * limit;

    const { rows } = await pool.query(
      'SELECT employee_id, name, username, role, avatar FROM employees ORDER BY employee_id LIMIT $1 OFFSET $2',
      [limit, offset]
    );
    const { rows: countRows } = await pool.query('SELECT COUNT(*) FROM employees');
    const total = parseInt(countRows[0].count);

    res.json({ success: true, data: rows, pagination: { page, limit, total } });
  } catch (err) {
    console.error('Error fetching employees:', err);
    next(err);
  }
});

router.get('/:id', auth(['admin']), async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT e.*, o.order_number, pur.purchase_number, ft.amount
       FROM employees e 
       LEFT JOIN orders o ON e.employee_id = o.employee_id 
       LEFT JOIN purchases pur ON e.employee_id = pur.employee_id 
       LEFT JOIN financial_transactions ft ON e.employee_id = ft.employee_id 
       WHERE e.employee_id = $1`,
      [req.params.id]
    );
    if (!rows.length) return res.status(404).json({ success: false, error: 'Not found' });
    const employee = rows[0];
    employee.orders = rows.map(row => ({ order_number: row.order_number }));
    employee.purchases = rows.map(row => ({ purchase_number: row.purchase_number }));
    employee.transactions = rows.map(row => ({ amount: row.amount }));
    res.json({ success: true, data: employee });
  } catch (err) {
    console.error('Error fetching employee details:', err);
    next(err);
  }
});

router.post('/', auth(['admin']), upload.none(), async (req, res, next) => {
  const { name, username, password, role, avatar } = req.body;
  console.log('POST /employees received:', req.body); // Log để debug

  if (!name || !username || !password || !role) {
    return res.status(400).json({ success: false, error: 'Missing required fields' });
  }

  try {
    const password_hash = await bcrypt.hash(password, 10);
    const { rows } = await pool.query(
      'INSERT INTO employees (name, username, password_hash, role, avatar) VALUES ($1, $2, $3, $4, $5) RETURNING *',
      [name, username, password_hash, role, avatar || null]
    );
    res.status(201).json({ success: true, data: rows[0] });
  } catch (err) {
    console.error('Error creating employee:', err);
    next(err);
  }
});

router.put('/:id', auth(['admin']), upload.none(), async (req, res, next) => {
  const { name, username, password, role, avatar } = req.body;
  console.log('PUT /employees/:id received:', req.body); // Log để debug

  try {
    const fields = [];
    const values = [];
    let index = 1;

    if (name) { fields.push(`name = $${index++}`); values.push(name); }
    if (username) { fields.push(`username = $${index++}`); values.push(username); }
    if (password) {
      const password_hash = await bcrypt.hash(password, 10);
      fields.push(`password_hash = $${index++}`);
      values.push(password_hash);
    }
    if (role) { fields.push(`role = $${index++}`); values.push(role); }
    if (avatar) { fields.push(`avatar = $${index++}`); values.push(avatar); }

    if (fields.length === 0) {
      return res.status(400).json({ success: false, error: 'No fields to update' });
    }

    values.push(req.params.id);
    const query = `UPDATE employees SET ${fields.join(', ')} WHERE employee_id = $${index} RETURNING *`;
    const { rows } = await pool.query(query, values);
    if (!rows.length) return res.status(404).json({ success: false, error: 'Not found' });
    res.json({ success: true, data: rows[0] });
  } catch (err) {
    console.error('Error updating employee:', err);
    next(err);
  }
});

router.delete('/:id', auth(['admin']), async (req, res, next) => {
  try {
    await pool.query('DELETE FROM employees WHERE employee_id = $1', [req.params.id]);
    res.json({ success: true, message: 'Deleted' });
  } catch (err) {
    console.error('Error deleting employee:', err);
    next(err);
  }
});

module.exports = router;
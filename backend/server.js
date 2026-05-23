/* ============================================================
 *  Phones Morais — API REST (Express + MySQL)
 *  Roda em http://localhost:3001
 * ============================================================ */
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });
const express = require('express');
const cors = require('cors');
const mysql = require('mysql2/promise');

const app = express();
app.use(cors());
app.use(express.json({ limit: '5mb' }));

// Serve o frontend estático (pasta pai)
app.use(express.static(path.join(__dirname, '..')));

const pool = mysql.createPool({
  host: process.env.DB_HOST,
  port: process.env.DB_PORT,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  waitForConnections: true,
  connectionLimit: 10,
  ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : undefined
});

// Helpers
const ok = (res, data) => res.json(data);
const fail = (res, code, msg) => res.status(code).json({ error: msg });

// Healthcheck — não toca no banco
app.get('/api/health', (req, res) => {
  res.json({
    ok: true,
    env: {
      DB_HOST: process.env.DB_HOST ? 'set' : 'MISSING',
      DB_PORT: process.env.DB_PORT ? 'set' : 'MISSING',
      DB_USER: process.env.DB_USER ? 'set' : 'MISSING',
      DB_PASSWORD: process.env.DB_PASSWORD ? 'set' : 'MISSING',
      DB_NAME: process.env.DB_NAME ? 'set' : 'MISSING',
      DB_SSL: process.env.DB_SSL || 'unset'
    },
    node: process.version
  });
});

// Ping DB
app.get('/api/db-ping', async (req, res) => {
  try {
    const [r] = await pool.query('SELECT 1 AS ok');
    res.json({ ok: true, result: r });
  } catch (e) {
    res.status(500).json({ ok: false, error: e.message, code: e.code });
  }
});

function mapProduct(r) {
  return {
    id: r.id, name: r.name, brand: r.brand, category: r.category,
    price: Number(r.price), oldPrice: r.old_price ? Number(r.old_price) : null,
    stock: r.stock, image: r.image, description: r.description,
    specs: { tela: r.spec_tela, ram: r.spec_ram, armazenamento: r.spec_armazenamento, bateria: r.spec_bateria },
    ownerId: r.owner_id, createdAt: r.created_at
  };
}

// ============================================================
// AUTH
// ============================================================
app.post('/api/auth/login', async (req, res) => {
  const { email, password, role } = req.body;
  if (!email || !password || !role) return fail(res, 400, 'Campos obrigatórios');
  const [rows] = await pool.query(
    'SELECT id, name, email, role FROM users WHERE email = ? AND password = ? AND role = ?',
    [email, password, role]
  );
  if (!rows.length) return fail(res, 401, 'Credenciais inválidas');
  ok(res, rows[0]);
});

app.post('/api/auth/register', async (req, res) => {
  const { name, email, password, role, cpf, cnpj, phone, address } = req.body;
  if (!name || !email || !password || !role) return fail(res, 400, 'Campos obrigatórios');
  try {
    const [r] = await pool.query(
      'INSERT INTO users (name,email,password,role,cpf,cnpj,phone,address) VALUES (?,?,?,?,?,?,?,?)',
      [name, email, password, role, cpf || null, cnpj || null, phone || null, address || null]
    );
    ok(res, { id: r.insertId, name, email, role });
  } catch (e) {
    if (e.code === 'ER_DUP_ENTRY') return fail(res, 409, 'E-mail já cadastrado');
    fail(res, 500, e.message);
  }
});

// ============================================================
// USERS
// ============================================================
app.get('/api/users', async (req, res) => {
  const [rows] = await pool.query('SELECT id, name, email, role, created_at FROM users ORDER BY id');
  ok(res, rows);
});

// ============================================================
// PRODUCTS
// ============================================================
app.get('/api/products', async (req, res) => {
  const [rows] = await pool.query('SELECT * FROM products ORDER BY id');
  ok(res, rows.map(mapProduct));
});

app.get('/api/products/:id', async (req, res) => {
  const [rows] = await pool.query('SELECT * FROM products WHERE id = ?', [req.params.id]);
  if (!rows.length) return fail(res, 404, 'Produto não encontrado');
  ok(res, mapProduct(rows[0]));
});

app.post('/api/products', async (req, res) => {
  const p = req.body;
  const [r] = await pool.query(
    `INSERT INTO products (name,brand,category,price,old_price,stock,image,description,spec_tela,spec_ram,spec_armazenamento,spec_bateria,owner_id)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    [p.name, p.brand, p.category, p.price, p.oldPrice || null, p.stock, p.image || null, p.description || null,
     p.specs?.tela || null, p.specs?.ram || null, p.specs?.armazenamento || null, p.specs?.bateria || null,
     p.ownerId || null]
  );
  ok(res, { id: r.insertId });
});

app.put('/api/products/:id', async (req, res) => {
  const p = req.body;
  await pool.query(
    `UPDATE products SET name=?, brand=?, category=?, price=?, old_price=?, stock=?, image=?, description=?,
     spec_tela=?, spec_ram=?, spec_armazenamento=?, spec_bateria=? WHERE id=?`,
    [p.name, p.brand, p.category, p.price, p.oldPrice || null, p.stock, p.image || null, p.description || null,
     p.specs?.tela || null, p.specs?.ram || null, p.specs?.armazenamento || null, p.specs?.bateria || null,
     req.params.id]
  );
  ok(res, { ok: true });
});

app.delete('/api/products/:id', async (req, res) => {
  await pool.query('DELETE FROM products WHERE id = ?', [req.params.id]);
  ok(res, { ok: true });
});

// ============================================================
// ORDERS
// ============================================================
app.get('/api/orders', async (req, res) => {
  const { userId } = req.query;
  const sql = userId
    ? 'SELECT o.*, u.name AS user_name FROM orders o JOIN users u ON u.id=o.user_id WHERE o.user_id=? ORDER BY o.created_at DESC'
    : 'SELECT o.*, u.name AS user_name FROM orders o JOIN users u ON u.id=o.user_id ORDER BY o.created_at DESC';
  const [orders] = await pool.query(sql, userId ? [userId] : []);
  if (!orders.length) return ok(res, []);
  const ids = orders.map(o => o.id);
  const [items] = await pool.query(
    'SELECT * FROM order_items WHERE order_id IN (?)', [ids]
  );
  ok(res, orders.map(o => ({
    id: o.id, userId: o.user_id, userName: o.user_name,
    total: Number(o.total), address: o.address, payment: o.payment,
    status: o.status, createdAt: o.created_at,
    items: items.filter(i => i.order_id === o.id).map(i => ({
      id: i.product_id, name: i.product_name, image: i.product_image,
      price: Number(i.price), qty: i.qty, ownerId: i.owner_id
    }))
  })));
});

app.post('/api/orders', async (req, res) => {
  const { userId, items, total, address, payment } = req.body;
  if (!userId || !items?.length) return fail(res, 400, 'Pedido inválido');
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    // Verifica estoque
    for (const it of items) {
      const [r] = await conn.query('SELECT name, stock, price, owner_id, image FROM products WHERE id=? FOR UPDATE', [it.id]);
      if (!r.length) throw new Error('Produto inexistente');
      if (r[0].stock < it.qty) throw new Error('Estoque insuficiente: ' + r[0].name);
      it._info = r[0];
    }
    const orderId = 'PED-' + Date.now().toString().slice(-6);
    await conn.query(
      'INSERT INTO orders (id,user_id,total,address,payment) VALUES (?,?,?,?,?)',
      [orderId, userId, total, address, payment]
    );
    for (const it of items) {
      await conn.query(
        'INSERT INTO order_items (order_id, product_id, product_name, product_image, price, qty, owner_id) VALUES (?,?,?,?,?,?,?)',
        [orderId, it.id, it._info.name, it._info.image, it._info.price, it.qty, it._info.owner_id]
      );
      await conn.query('UPDATE products SET stock = stock - ? WHERE id = ?', [it.qty, it.id]);
    }
    // Notificações
    await conn.query(
      'INSERT INTO notifications (user_id,type,title,message) VALUES (?,?,?,?)',
      [userId, 'success', 'Pedido realizado!', `Pedido ${orderId} criado com sucesso.`]
    );
    const owners = [...new Set(items.map(i => i._info.owner_id).filter(Boolean))];
    for (const oid of owners) {
      await conn.query(
        'INSERT INTO notifications (user_id,type,title,message) VALUES (?,?,?,?)',
        [oid, 'info', 'Nova venda', `Pedido ${orderId} aguardando processamento.`]
      );
    }
    const [admins] = await conn.query("SELECT id FROM users WHERE role='admin'");
    for (const a of admins) {
      await conn.query(
        'INSERT INTO notifications (user_id,type,title,message) VALUES (?,?,?,?)',
        [a.id, 'info', 'Nova venda na plataforma', `Pedido ${orderId} — R$ ${Number(total).toFixed(2)}.`]
      );
    }
    await conn.commit();
    ok(res, { id: orderId });
  } catch (e) {
    await conn.rollback();
    fail(res, 400, e.message);
  } finally {
    conn.release();
  }
});

app.put('/api/orders/:id/status', async (req, res) => {
  const { status } = req.body;
  await pool.query('UPDATE orders SET status=? WHERE id=?', [status, req.params.id]);
  const [o] = await pool.query('SELECT user_id FROM orders WHERE id=?', [req.params.id]);
  if (o.length) {
    await pool.query(
      'INSERT INTO notifications (user_id,type,title,message) VALUES (?,?,?,?)',
      [o[0].user_id, 'info', 'Status do pedido atualizado', `${req.params.id}: ${status}`]
    );
  }
  ok(res, { ok: true });
});

// ============================================================
// REVIEWS
// ============================================================
app.get('/api/reviews/:productId', async (req, res) => {
  const [rows] = await pool.query(
    `SELECT r.*, u.name AS user_name FROM reviews r JOIN users u ON u.id=r.user_id
     WHERE r.product_id=? ORDER BY r.created_at DESC`, [req.params.productId]);
  ok(res, rows.map(r => ({
    id: r.id, productId: r.product_id, userId: r.user_id, userName: r.user_name,
    rating: r.rating, comment: r.comment, createdAt: r.created_at
  })));
});

app.post('/api/reviews', async (req, res) => {
  const { productId, userId, rating, comment } = req.body;
  await pool.query(
    'INSERT INTO reviews (product_id,user_id,rating,comment) VALUES (?,?,?,?)',
    [productId, userId, rating, comment]
  );
  ok(res, { ok: true });
});

// ============================================================
// WISHLIST
// ============================================================
app.get('/api/wishlist/:userId', async (req, res) => {
  const [rows] = await pool.query('SELECT product_id FROM wishlist WHERE user_id=?', [req.params.userId]);
  ok(res, rows.map(r => r.product_id));
});

app.post('/api/wishlist/toggle', async (req, res) => {
  const { userId, productId } = req.body;
  const [exists] = await pool.query('SELECT 1 FROM wishlist WHERE user_id=? AND product_id=?', [userId, productId]);
  if (exists.length) {
    await pool.query('DELETE FROM wishlist WHERE user_id=? AND product_id=?', [userId, productId]);
    ok(res, { active: false });
  } else {
    await pool.query('INSERT INTO wishlist (user_id, product_id) VALUES (?,?)', [userId, productId]);
    ok(res, { active: true });
  }
});

// ============================================================
// NOTIFICATIONS
// ============================================================
app.get('/api/notifications/:userId', async (req, res) => {
  const [rows] = await pool.query(
    'SELECT * FROM notifications WHERE user_id=? ORDER BY created_at DESC LIMIT 20',
    [req.params.userId]
  );
  ok(res, rows.map(n => ({
    id: n.id, userId: n.user_id, type: n.type, title: n.title, msg: n.message,
    read: !!n.is_read, createdAt: n.created_at
  })));
});

app.post('/api/notifications/:userId/read', async (req, res) => {
  await pool.query('UPDATE notifications SET is_read=TRUE WHERE user_id=?', [req.params.userId]);
  ok(res, { ok: true });
});

// ============================================================
// START — só inicia servidor local quando rodado diretamente.
// Em produção (Vercel), o arquivo api/index.js importa o `app`.
// ============================================================
if (require.main === module) {
  const PORT = process.env.PORT || 3001;
  pool.query('SELECT 1')
    .then(() => app.listen(PORT, () => {
      console.log('\n  ✓ MySQL conectado');
      console.log('  ✓ Phones Morais rodando em http://localhost:' + PORT + '\n');
    }))
    .catch(err => {
      console.error('\n  ✗ Erro ao conectar no MySQL:', err.message);
      console.error('  Verifique o arquivo backend/.env (DB_PASSWORD)\n');
    });
}

module.exports = app;

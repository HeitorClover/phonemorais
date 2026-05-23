/* Importa database/schema.sql no MySQL configurado em backend/.env */
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });
const fs = require('fs');
const mysql = require('mysql2/promise');

(async () => {
  const sql = fs.readFileSync(path.join(__dirname, '..', 'database', 'schema.sql'), 'utf8');

  // Conecta sem selecionar database (o schema cria/usa)
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST,
    port: process.env.DB_PORT,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    multipleStatements: true,
    ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : undefined
  });

  console.log('✓ Conectado em', process.env.DB_HOST);
  console.log('  Executando schema.sql...');

  // Aiven só permite usar o database `defaultdb` — então substituímos
  // qualquer CREATE/USE database por defaultdb
  const adapted = sql
    .replace(/CREATE DATABASE[^;]*;/gi, '')
    .replace(/USE\s+\w+\s*;/gi, `USE ${process.env.DB_NAME};`);

  await conn.query(`USE ${process.env.DB_NAME};`);
  await conn.query(adapted);

  console.log('✓ Schema importado com sucesso!');

  const [tables] = await conn.query('SHOW TABLES');
  console.log('  Tabelas:', tables.map(t => Object.values(t)[0]).join(', '));

  const [[{ count }]] = await conn.query('SELECT COUNT(*) AS count FROM products');
  console.log('  Produtos:', count);

  await conn.end();
})().catch(err => {
  console.error('✗ Erro:', err.message);
  process.exit(1);
});

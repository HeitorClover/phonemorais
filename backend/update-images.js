/* ============================================================
 *  Script para atualizar imagens dos produtos no MySQL
 *  Uso:  cd backend && node update-images.js
 * ============================================================ */
require('dotenv').config();
const mysql = require('mysql2/promise');

const IMAGES = {
  'iPhone 15 Pro Max 256GB':  'https://cdn.dummyjson.com/product-images/smartphones/iphone-13-pro/1.webp',
  'Samsung Galaxy S24 Ultra': 'https://cdn.dummyjson.com/product-images/smartphones/samsung-galaxy-s10/1.webp',
  'Xiaomi 14 Pro 512GB':      'https://cdn.dummyjson.com/product-images/smartphones/oppo-f19-pro-plus/1.webp',
  'Motorola Edge 50 Ultra':   'https://cdn.dummyjson.com/product-images/smartphones/vivo-x21/1.webp',
  'iPhone 14 128GB':          'https://cdn.dummyjson.com/product-images/smartphones/iphone-x/1.webp',
  'Galaxy A55 5G':            'https://cdn.dummyjson.com/product-images/smartphones/samsung-galaxy-s8/1.webp',
  'Pixel 8 Pro 256GB':        'https://cdn.dummyjson.com/product-images/smartphones/oppo-k1/1.webp',
  'Realme GT 6':              'https://cdn.dummyjson.com/product-images/smartphones/realme-xt/1.webp'
};

(async () => {
  const pool = mysql.createPool({
    host: process.env.DB_HOST, port: process.env.DB_PORT,
    user: process.env.DB_USER, password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME
  });

  try {
    for (const [name, url] of Object.entries(IMAGES)) {
      const [r] = await pool.execute(
        'UPDATE products SET image = ? WHERE name = ?',
        [url, name]
      );
      console.log(`  ${r.affectedRows ? '✓' : '✗'}  ${name}`);
    }
    console.log('\nImagens atualizadas com sucesso!');
  } catch (err) {
    console.error('Erro:', err.message);
  } finally {
    await pool.end();
  }
})();

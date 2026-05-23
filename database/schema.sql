-- ============================================================
--  Phones Morais — Banco de dados MySQL 8
--  Para executar:  mysql -u root -p < database/schema.sql
-- ============================================================

DROP DATABASE IF EXISTS phones_morais;
CREATE DATABASE phones_morais CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE phones_morais;

-- ============================================================
-- USERS
-- ============================================================
CREATE TABLE users (
  id           INT AUTO_INCREMENT PRIMARY KEY,
  name         VARCHAR(120) NOT NULL,
  email        VARCHAR(120) NOT NULL UNIQUE,
  password     VARCHAR(255) NOT NULL,
  role         ENUM('admin','company','client') NOT NULL,
  cpf          VARCHAR(20)  NULL,
  cnpj         VARCHAR(20)  NULL,
  phone        VARCHAR(30)  NULL,
  address      VARCHAR(255) NULL,
  created_at   DATETIME DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_role (role)
);

-- ============================================================
-- PRODUCTS
-- ============================================================
CREATE TABLE products (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  name          VARCHAR(180) NOT NULL,
  brand         VARCHAR(80)  NOT NULL,
  category      VARCHAR(60)  NOT NULL,
  price         DECIMAL(10,2) NOT NULL,
  old_price     DECIMAL(10,2) NULL,
  stock         INT NOT NULL DEFAULT 0,
  image         LONGTEXT NULL,
  description   TEXT NULL,
  spec_tela          VARCHAR(60) NULL,
  spec_ram           VARCHAR(60) NULL,
  spec_armazenamento VARCHAR(60) NULL,
  spec_bateria       VARCHAR(60) NULL,
  owner_id      INT NULL,
  created_at    DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_brand (brand),
  INDEX idx_category (category)
);

-- ============================================================
-- ORDERS  +  ORDER_ITEMS
-- ============================================================
CREATE TABLE orders (
  id          VARCHAR(20) PRIMARY KEY,
  user_id     INT NOT NULL,
  total       DECIMAL(10,2) NOT NULL,
  address     VARCHAR(255) NOT NULL,
  payment     VARCHAR(60)  NOT NULL,
  status      VARCHAR(40)  NOT NULL DEFAULT 'Aguardando pagamento',
  created_at  DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE order_items (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  order_id    VARCHAR(20) NOT NULL,
  product_id  INT NOT NULL,
  product_name VARCHAR(180) NOT NULL,
  product_image LONGTEXT NULL,
  price       DECIMAL(10,2) NOT NULL,
  qty         INT NOT NULL,
  owner_id    INT NULL,
  FOREIGN KEY (order_id)   REFERENCES orders(id)   ON DELETE CASCADE,
  FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE RESTRICT
);

-- ============================================================
-- REVIEWS
-- ============================================================
CREATE TABLE reviews (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  product_id INT NOT NULL,
  user_id    INT NOT NULL,
  rating     TINYINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment    TEXT NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id)    REFERENCES users(id)    ON DELETE CASCADE
);

-- ============================================================
-- WISHLIST
-- ============================================================
CREATE TABLE wishlist (
  user_id    INT NOT NULL,
  product_id INT NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, product_id),
  FOREIGN KEY (user_id)    REFERENCES users(id)    ON DELETE CASCADE,
  FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
);

-- ============================================================
-- NOTIFICATIONS
-- ============================================================
CREATE TABLE notifications (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  user_id    INT NOT NULL,
  type       VARCHAR(20) NOT NULL DEFAULT 'info',
  title      VARCHAR(120) NOT NULL,
  message    VARCHAR(255) NULL,
  is_read    BOOLEAN NOT NULL DEFAULT FALSE,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_user_read (user_id, is_read)
);

-- ============================================================
-- DADOS INICIAIS (seed)
-- ============================================================
INSERT INTO users (name, email, password, role, cpf, cnpj, phone, address) VALUES
('Administrador',        'admin',                'admin123', 'admin',   NULL, NULL, NULL, NULL),
('TechDistribuidora SA', 'empresa@phones.com',   '123456',   'company', NULL, '12.345.678/0001-99', NULL, NULL),
('João Silva',           'cliente@phones.com',   '123456',   'client',  '123.456.789-00', NULL, '(11) 99999-0000', 'Rua das Flores, 123 — São Paulo/SP');

INSERT INTO products (name, brand, category, price, old_price, stock, image, description, spec_tela, spec_ram, spec_armazenamento, spec_bateria, owner_id) VALUES
('iPhone 15 Pro Max 256GB',    'Apple',    'iPhone',  9499.00, 10999.00, 12, 'https://cdn.dummyjson.com/product-images/smartphones/iphone-13-pro/1.webp',         'Chip A17 Pro, câmera de 48MP, tela Super Retina XDR de 6.7".',  '6.7"',  '8GB',  '256GB', '4422mAh', 2),
('Samsung Galaxy S24 Ultra',   'Samsung',  'Android', 7899.00,  8999.00,  8, 'https://cdn.dummyjson.com/product-images/smartphones/samsung-galaxy-s10/1.webp',    'Galaxy AI, S Pen integrada, câmera de 200MP.',                 '6.8"',  '12GB', '256GB', '5000mAh', 2),
('Xiaomi 14 Pro 512GB',        'Xiaomi',   'Android', 5299.00,     NULL, 15, 'https://cdn.dummyjson.com/product-images/smartphones/oppo-f19-pro-plus/1.webp',     'Snapdragon 8 Gen 3, câmeras Leica.',                           '6.73"', '12GB', '512GB', '4880mAh', 2),
('Motorola Edge 50 Ultra',     'Motorola', 'Android', 4199.00,     NULL,  3, 'https://cdn.dummyjson.com/product-images/smartphones/vivo-x21/1.webp',              'Tela pOLED 144Hz, carregamento de 125W.',                      '6.7"',  '12GB', '512GB', '4500mAh', 2),
('iPhone 14 128GB',            'Apple',    'iPhone',  5499.00,  6299.00, 20, 'https://cdn.dummyjson.com/product-images/smartphones/iphone-x/1.webp',              'Chip A15 Bionic, câmera dupla de 12MP.',                       '6.1"',  '6GB',  '128GB', '3279mAh', 2),
('Galaxy A55 5G',              'Samsung',  'Android', 2299.00,     NULL, 25, 'https://cdn.dummyjson.com/product-images/smartphones/samsung-galaxy-s8/1.webp',     'Intermediário premium com 5G e tela AMOLED.',                  '6.6"',  '8GB',  '256GB', '5000mAh', 2),
('Pixel 8 Pro 256GB',          'Google',   'Android', 6499.00,     NULL,  6, 'https://cdn.dummyjson.com/product-images/smartphones/oppo-k1/1.webp',               'Câmeras com IA e Android puro.',                               '6.7"',  '12GB', '256GB', '5050mAh', 2),
('Realme GT 6',                'Realme',   'Android', 3299.00,     NULL,  0, 'https://cdn.dummyjson.com/product-images/smartphones/realme-xt/1.webp',             'Performance flagship por preço acessível.',                    '6.78"', '12GB', '256GB', '5500mAh', 2);

SELECT 'Banco criado com sucesso!' AS status;
SELECT COUNT(*) AS total_usuarios FROM users;
SELECT COUNT(*) AS total_produtos FROM products;

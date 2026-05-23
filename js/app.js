/* ============================================================
 *  Phones Morais — Cliente da API (MySQL backend)
 *  Mantém a mesma interface PM.* das páginas
 * ============================================================ */
const PM = (() => {
  const API = (location.protocol === 'file:' ? 'http://localhost:3001' : '') + '/api';
  const KEYS = { CART: 'pm_cart', SESSION: 'pm_session', THEME: 'pm_theme' };

  async function http(method, url, body) {
    const opts = { method, headers: { 'Content-Type': 'application/json' } };
    if (body) opts.body = JSON.stringify(body);
    const r = await fetch(API + url, opts);
    const data = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(data.error || 'Erro ' + r.status);
    return data;
  }
  const get = (u) => http('GET', u);
  const post = (u, b) => http('POST', u, b);
  const put = (u, b) => http('PUT', u, b);
  const del = (u) => http('DELETE', u);

  const state = { products: [], wishlist: [], notifications: [], reviewsByProduct: {} };

  const ls = {
    get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
    set(k, v) { localStorage.setItem(k, JSON.stringify(v)); }
  };

  // ---------- Session ----------
  function currentUser() { return ls.get(KEYS.SESSION, null); }
  async function login(email, password, role) {
    try { const user = await post('/auth/login', { email, password, role }); ls.set(KEYS.SESSION, user); return user; }
    catch { return null; }
  }
  function logout() { localStorage.removeItem(KEYS.SESSION); }
  async function register(data) {
    try { return { user: await post('/auth/register', data) }; }
    catch (e) { return { error: e.message }; }
  }
  function requireAuth(roles) {
    const u = currentUser();
    if (!u || (roles && !roles.includes(u.role))) { location.href = 'login.html'; return null; }
    return u;
  }

  // ---------- Theme ----------
  function getTheme() { return localStorage.getItem(KEYS.THEME) || 'light'; }
  function applyTheme(t) {
    document.documentElement.setAttribute('data-theme', t);
    localStorage.setItem(KEYS.THEME, t);
    const icon = document.getElementById('themeIcon');
    if (icon) icon.className = t === 'dark' ? 'fa-solid fa-sun' : 'fa-solid fa-moon';
  }
  function toggleTheme() {
    const next = getTheme() === 'dark' ? 'light' : 'dark';
    applyTheme(next);
    toast({ type: 'success', title: 'Tema alterado', msg: 'Modo ' + (next === 'dark' ? 'escuro' : 'claro') });
  }

  // ---------- Toasts ----------
  function ensureToastWrap() {
    let w = document.querySelector('.pm-toast-wrap');
    if (!w) { w = document.createElement('div'); w.className = 'pm-toast-wrap'; document.body.appendChild(w); }
    return w;
  }
  function toast({ type = 'info', title = 'Aviso', msg = '', timeout = 3500 }) {
    const w = ensureToastWrap();
    const el = document.createElement('div');
    el.className = 'pm-toast ' + type;
    const iconMap = { success: 'fa-circle-check', error: 'fa-circle-xmark', warning: 'fa-triangle-exclamation', info: 'fa-circle-info' };
    el.innerHTML = `
      <i class="icon fa-solid ${iconMap[type] || iconMap.info}"></i>
      <div class="body"><div class="title">${title}</div><div class="msg">${msg}</div></div>
      <button class="close" aria-label="Fechar"><i class="fa-solid fa-xmark"></i></button>`;
    el.querySelector('.close').onclick = () => el.remove();
    w.appendChild(el);
    if (timeout) setTimeout(() => el.remove(), timeout);
  }

  // ---------- Notifications ----------
  function getUserNotifications() { return state.notifications; }
  async function markNotificationsRead(userId) {
    try { await post('/notifications/' + userId + '/read'); } catch {}
    state.notifications.forEach(n => n.read = true);
  }

  // ---------- Cart (LocalStorage por usuário) ----------
  function cartKey() { const u = currentUser(); return KEYS.CART + '_' + (u?.id || 'guest'); }
  function getCart() { return ls.get(cartKey(), []); }
  function setCart(c) { ls.set(cartKey(), c); updateCartBadge(); }
  function addToCart(productId, qty = 1) {
    const p = getProduct(productId);
    if (!p) return toast({ type: 'error', title: 'Erro', msg: 'Produto não encontrado.' });
    if (p.stock <= 0) return toast({ type: 'error', title: 'Sem estoque', msg: 'Esgotado.' });
    const cart = getCart();
    const existing = cart.find(i => i.id == productId);
    const requested = (existing?.qty || 0) + qty;
    if (requested > p.stock) return toast({ type: 'warning', title: 'Estoque insuficiente', msg: `Apenas ${p.stock} disponíveis.` });
    if (existing) existing.qty = requested; else cart.push({ id: productId, qty });
    setCart(cart);
    toast({ type: 'success', title: 'Adicionado ao carrinho', msg: p.name });
  }
  function updateCartItem(productId, qty) {
    let cart = getCart();
    if (qty <= 0) cart = cart.filter(i => i.id != productId);
    else { const it = cart.find(i => i.id == productId); if (it) it.qty = qty; }
    setCart(cart);
  }
  function clearCart() { setCart([]); }
  function updateCartBadge() {
    const b = document.getElementById('cartBadge'); if (!b) return;
    const total = getCart().reduce((s, i) => s + i.qty, 0);
    b.textContent = total; b.style.display = total > 0 ? 'inline-block' : 'none';
  }

  // ---------- Wishlist ----------
  function getWishlist() { return state.wishlist; }
  async function toggleWishlist(productId) {
    const u = currentUser();
    if (!u) { toast({ type: 'warning', title: 'Login necessário', msg: 'Entre para favoritar.' }); return false; }
    try {
      const r = await post('/wishlist/toggle', { userId: u.id, productId });
      if (r.active) { if (!state.wishlist.includes(productId)) state.wishlist.push(productId); }
      else { state.wishlist = state.wishlist.filter(id => id != productId); }
      toast({ type: r.active ? 'success' : 'info', title: r.active ? 'Adicionado aos favoritos' : 'Removido dos favoritos', msg: '' });
      return r.active;
    } catch (e) { toast({ type: 'error', title: 'Erro', msg: e.message }); return false; }
  }

  // ---------- Orders ----------
  async function createOrder({ items, total, address, payment }) {
    const u = currentUser(); if (!u) return { error: 'Não autenticado' };
    try {
      const r = await post('/orders', { userId: u.id, items, total, address, payment });
      clearCart();
      return { order: { id: r.id } };
    } catch (e) { return { error: e.message }; }
  }
  async function getMyOrders() {
    const u = currentUser(); if (!u) return [];
    try { return await get('/orders?userId=' + u.id); } catch { return []; }
  }
  async function getAllOrders() { try { return await get('/orders'); } catch { return []; } }
  async function updateOrderStatus(id, status) {
    try { await put('/orders/' + id + '/status', { status }); }
    catch (e) { toast({ type: 'error', title: 'Erro', msg: e.message }); }
  }

  // ---------- Reviews ----------
  async function loadReviews(productId) {
    try { state.reviewsByProduct[productId] = await get('/reviews/' + productId); }
    catch { state.reviewsByProduct[productId] = []; }
    return state.reviewsByProduct[productId];
  }
  function getReviews(productId) { return state.reviewsByProduct[productId] || []; }
  function avgRating(productId) {
    const rs = getReviews(productId);
    if (!rs.length) return 0;
    return rs.reduce((s, r) => s + r.rating, 0) / rs.length;
  }
  async function addReview(productId, rating, comment) {
    const u = currentUser(); if (!u) return { error: 'Login necessário' };
    try { await post('/reviews', { productId, userId: u.id, rating, comment }); return { ok: true }; }
    catch (e) { return { error: e.message }; }
  }

  // ---------- Products ----------
  function getProducts() { return state.products; }
  function getProduct(id) { return state.products.find(p => p.id == id); }
  async function reloadProducts() { state.products = await get('/products'); return state.products; }
  async function saveProduct(p) {
    if (p.id && state.products.some(x => x.id == p.id)) await put('/products/' + p.id, p);
    else await post('/products', p);
    await reloadProducts();
  }
  async function deleteProduct(id) { await del('/products/' + id); await reloadProducts(); }
  async function getUsers() { try { return await get('/users'); } catch { return []; } }

  // ---------- Format helpers ----------
  function fmtPrice(v) { return Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }); }
  function fmtDate(ts) { return new Date(ts).toLocaleString('pt-BR'); }
  function stars(rating) {
    const r = Math.round(rating);
    return '<span class="stars">' +
      '<i class="fa-solid fa-star"></i>'.repeat(r) +
      '<i class="fa-regular fa-star"></i>'.repeat(5 - r) + '</span>';
  }

  // ---------- Navbar / Footer ----------
  function renderNavbar(active = '') {
    const u = currentUser();
    const notifs = state.notifications;
    const unread = notifs.filter(n => !n.read).length;
    const html = `
    <nav class="navbar navbar-expand-lg pm-navbar">
      <div class="container">
        <a class="navbar-brand pm-brand" href="index.html" aria-label="Phones Morais">
          <img src="assets/logo.svg" alt="Phones Morais" class="pm-logo pm-logo-light">
          <img src="assets/logo-dark.svg" alt="Phones Morais" class="pm-logo pm-logo-dark">
        </a>
        <button class="navbar-toggler" type="button" data-bs-toggle="collapse" data-bs-target="#nav">
          <i class="fa-solid fa-bars"></i>
        </button>
        <div class="collapse navbar-collapse" id="nav">
          <ul class="navbar-nav me-auto">
            <li class="nav-item"><a class="nav-link pm-nav-link ${active === 'home' ? 'active' : ''}" href="index.html">Início</a></li>
            <li class="nav-item"><a class="nav-link pm-nav-link ${active === 'catalog' ? 'active' : ''}" href="catalog.html">Catálogo</a></li>
            ${u && u.role === 'client' ? `<li class="nav-item"><a class="nav-link pm-nav-link ${active === 'orders' ? 'active' : ''}" href="orders.html">Meus Pedidos</a></li>` : ''}
            ${u && u.role === 'client' ? `<li class="nav-item"><a class="nav-link pm-nav-link ${active === 'wishlist' ? 'active' : ''}" href="wishlist.html">Favoritos</a></li>` : ''}
            ${u && u.role === 'company' ? `<li class="nav-item"><a class="nav-link pm-nav-link ${active === 'company' ? 'active' : ''}" href="company.html">Painel</a></li>` : ''}
            ${u && u.role === 'admin' ? `<li class="nav-item"><a class="nav-link pm-nav-link ${active === 'admin' ? 'active' : ''}" href="admin.html">Painel</a></li>` : ''}
          </ul>
          <div class="d-flex align-items-center gap-2">
            <button class="pm-icon-btn" id="themeToggle" title="Alternar tema" aria-label="Alternar tema">
              <i id="themeIcon" class="fa-solid fa-sun"></i>
            </button>
            ${u ? `
              <div class="dropdown">
                <button class="pm-icon-btn" id="bellBtn" data-bs-toggle="dropdown" aria-label="Notificações">
                  <i class="fa-solid fa-bell"></i>
                  ${unread ? `<span class="pm-badge">${unread}</span>` : ''}
                </button>
                <ul class="dropdown-menu dropdown-menu-end" style="min-width:320px;max-height:400px;overflow:auto;">
                  <li><h6 class="dropdown-header">Notificações</h6></li>
                  ${notifs.length ? notifs.slice(0, 8).map(n => `
                    <li><div class="dropdown-item-text px-3 py-2" style="white-space:normal;">
                      <div style="font-weight:600;font-size:.9rem;">${n.title}</div>
                      <div class="text-muted-pm" style="font-size:.82rem;">${n.msg || ''}</div>
                      <div class="text-muted-pm" style="font-size:.72rem;">${fmtDate(n.createdAt)}</div>
                    </div></li>`).join('<li><hr class="dropdown-divider"></li>')
                    : '<li><div class="dropdown-item-text px-3 py-3 text-muted-pm">Sem notificações.</div></li>'}
                </ul>
              </div>` : ''}
            ${u && u.role === 'client' ? `
              <a href="cart.html" class="pm-icon-btn" aria-label="Carrinho">
                <i class="fa-solid fa-cart-shopping"></i>
                <span class="pm-badge" id="cartBadge" style="display:none;">0</span>
              </a>` : ''}
            ${u ? `
              <div class="dropdown">
                <button class="btn-ghost dropdown-toggle" data-bs-toggle="dropdown">${u.name.split(' ')[0]}</button>
                <ul class="dropdown-menu dropdown-menu-end">
                  <li><span class="dropdown-item-text text-muted-pm" style="font-size:.8rem;">
                    ${u.role === 'admin' ? 'Administrador' : u.role === 'company' ? 'Empresa' : 'Cliente'}
                  </span></li>
                  <li><hr class="dropdown-divider"></li>
                  <li><a class="dropdown-item" href="#" id="logoutBtn">Sair</a></li>
                </ul>
              </div>` : `
              <a href="login.html" class="btn-ghost">Entrar</a>
              <a href="register.html" class="btn-neon d-none d-md-inline-flex">Criar conta</a>`}
          </div>
        </div>
      </div>
    </nav>`;
    const slot = document.getElementById('navbar');
    if (slot) slot.innerHTML = html;
    document.getElementById('themeToggle')?.addEventListener('click', toggleTheme);
    document.getElementById('logoutBtn')?.addEventListener('click', e => {
      e.preventDefault(); logout();
      toast({ type: 'info', title: 'Sessão encerrada', msg: 'Até logo!' });
      setTimeout(() => location.href = 'index.html', 600);
    });
    document.getElementById('bellBtn')?.addEventListener('click', () => { if (u) markNotificationsRead(u.id); });
    updateCartBadge();
  }

  function renderFooter() {
    const slot = document.getElementById('footer'); if (!slot) return;
    slot.innerHTML = `
      <footer class="pm-footer">
        <div class="container">
          <div class="row g-4">
            <div class="col-md-4">
              <img src="assets/logo.svg" alt="Phones Morais" class="pm-logo pm-logo-footer pm-logo-light">
              <img src="assets/logo-dark.svg" alt="Phones Morais" class="pm-logo pm-logo-footer pm-logo-dark">
              <p class="text-muted-pm small">A loja virtual de celulares com o melhor custo-benefício.</p>
            </div>
            <div class="col-md-2 col-6"><h6>Loja</h6>
              <a href="catalog.html">Catálogo</a>
              <a href="catalog.html?cat=iPhone">iPhone</a>
              <a href="catalog.html?cat=Android">Android</a>
            </div>
            <div class="col-md-3 col-6"><h6>Conta</h6>
              <a href="login.html">Entrar</a>
              <a href="register.html">Criar conta</a>
              <a href="orders.html">Meus pedidos</a>
            </div>
            <div class="col-md-3"><h6>Contato</h6>
              <p class="small mb-1"><i class="fa-solid fa-envelope me-2"></i>contato@phonesmorais.com</p>
              <p class="small mb-1"><i class="fa-solid fa-phone me-2"></i>(11) 4000-0000</p>
              <p class="small"><i class="fa-solid fa-location-dot me-2"></i>São Paulo — Brasil</p>
            </div>
          </div>
          <hr style="border-color: var(--border);">
          <div class="text-center small text-muted-pm">© ${new Date().getFullYear()} Phones Morais — Projeto IHC.</div>
        </div>
      </footer>`;
  }

  // ---------- Init (async) ----------
  async function init(active) {
    applyTheme(getTheme());
    try { state.products = await get('/products'); }
    catch {
      toast({ type: 'error', title: 'Erro de conexão', msg: 'Backend offline. Rode "npm start" em /backend.', timeout: 7000 });
    }
    const u = currentUser();
    if (u) {
      try {
        const [w, n] = await Promise.all([
          get('/wishlist/' + u.id),
          get('/notifications/' + u.id)
        ]);
        state.wishlist = w; state.notifications = n;
      } catch {}
    }
    renderNavbar(active);
    renderFooter();
  }

  return {
    init,
    currentUser, login, logout, register, requireAuth,
    applyTheme, toggleTheme,
    toast, getUserNotifications,
    getCart, addToCart, updateCartItem, clearCart, updateCartBadge,
    getWishlist, toggleWishlist,
    createOrder, getMyOrders, getAllOrders, updateOrderStatus,
    loadReviews, getReviews, avgRating, addReview,
    getProducts, getProduct, reloadProducts, saveProduct, deleteProduct, getUsers,
    fmtPrice, fmtDate, stars
  };
})();

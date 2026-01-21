(function () {
  "use strict";

  const STORAGE_KEYS = {
    menu: "menu.v1",
    orders: "orders.v1",
    orderSeq: "orderSeq.v1",
    cart: "cart.v1",
  };

  function safeJsonParse(text, fallback) {
    try {
      return JSON.parse(text);
    } catch {
      return fallback;
    }
  }

  function readKey(key, fallback) {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return safeJsonParse(raw, fallback);
  }

  function writeKey(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
  }

  function nowIso() {
    return new Date().toISOString();
  }

  function formatInr(amount) {
    const n = Number(amount || 0);
    try {
      return new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR",
        maximumFractionDigits: 0,
      }).format(n);
    } catch {
      return "₹" + Math.round(n);
    }
  }

  function uid(prefix) {
    return `${prefix}_${Math.random().toString(16).slice(2)}_${Date.now().toString(16)}`;
  }

  function makePlaceholderSvgDataUrl(name) {
    const safe = String(name || "Item").slice(0, 20);
    const bg = "#0f1b34";
    const fg = "#e9f1ff";
    const accent = "#2dd4bf";
    const letter = safe.trim().charAt(0).toUpperCase() || "I";
    const svg =
      `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360">` +
      `<defs>` +
      `<linearGradient id="g" x1="0" y1="0" x2="1" y2="1">` +
      `<stop offset="0" stop-color="${bg}"/>` +
      `<stop offset="1" stop-color="#101a2d"/>` +
      `</linearGradient>` +
      `</defs>` +
      `<rect width="640" height="360" fill="url(#g)"/>` +
      `<circle cx="540" cy="90" r="70" fill="${accent}" opacity="0.18"/>` +
      `<circle cx="120" cy="280" r="90" fill="${accent}" opacity="0.12"/>` +
      `<text x="50%" y="52%" font-family="ui-sans-serif,system-ui" font-size="88" font-weight="800" text-anchor="middle" fill="${fg}">${escapeXml(letter)}</text>` +
      `<text x="50%" y="74%" font-family="ui-sans-serif,system-ui" font-size="28" font-weight="700" text-anchor="middle" fill="${fg}" opacity="0.9">${escapeXml(safe)}</text>` +
      `</svg>`;
    return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
  }

  function escapeXml(s) {
    return String(s)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&apos;");
  }

  function seedDefaultMenu() {
    const defaults = [
      { name: "Idly", price: 20 },
      { name: "Puttu", price: 35 },
      { name: "Poori", price: 30 },
      { name: "Coffee", price: 15 },
      { name: "Dosai", price: 40 },
      { name: "Vada", price: 12 },
      { name: "Pazhampori", price: 18 },
    ];
    return defaults.map((d) => ({
      id: uid("m"),
      name: d.name,
      price: d.price,
      imageDataUrl: makePlaceholderSvgDataUrl(d.name),
      isActive: true,
    }));
  }

  function normalizeMenu(menuItems) {
    const items = Array.isArray(menuItems) ? menuItems : [];
    return items
      .filter((it) => it && typeof it === "object")
      .map((it) => {
        const name = String(it.name || "").trim() || "Item";
        const price = Number(it.price || 0);
        const imageDataUrl =
          typeof it.imageDataUrl === "string" && it.imageDataUrl.length > 0
            ? it.imageDataUrl
            : makePlaceholderSvgDataUrl(name);
        return {
          id: String(it.id || uid("m")),
          name,
          price: Number.isFinite(price) && price >= 0 ? Math.round(price) : 0,
          imageDataUrl,
          isActive: it.isActive !== false,
        };
      });
  }

  function loadMenu() {
    return normalizeMenu(readKey(STORAGE_KEYS.menu, []));
  }

  function saveMenu(menuItems) {
    writeKey(STORAGE_KEYS.menu, normalizeMenu(menuItems));
  }

  function ensureMenuSeeded() {
    const existing = loadMenu();
    if (Array.isArray(existing) && existing.length > 0) return existing;
    const seeded = seedDefaultMenu();
    saveMenu(seeded);
    return seeded;
  }

  function resetMenuToDefaults() {
    const seeded = seedDefaultMenu();
    saveMenu(seeded);
    return seeded;
  }

  function toLocalDateTime(iso) {
    try {
      const d = new Date(iso);
      return d.toLocaleString();
    } catch {
      return String(iso || "");
    }
  }

  function yyyymmFromIso(iso) {
    const d = new Date(iso);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    return `${y}-${m}`;
  }

  function loadOrders() {
    return readKey(STORAGE_KEYS.orders, []);
  }

  function saveOrders(orders) {
    writeKey(STORAGE_KEYS.orders, orders);
  }

  function nextOrderId() {
    const seq = Number(localStorage.getItem(STORAGE_KEYS.orderSeq) || "0") + 1;
    localStorage.setItem(STORAGE_KEYS.orderSeq, String(seq));
    return seq;
  }

  function createOrderFromCart(cartItems) {
    const orderId = nextOrderId();
    const items = cartItems.map((ci) => ({
      itemId: ci.itemId,
      name: ci.name,
      unitPrice: ci.unitPrice,
      qty: ci.qty,
    }));
    const total = items.reduce((sum, it) => sum + it.unitPrice * it.qty, 0);
    return {
      orderId,
      createdAtISO: nowIso(),
      items,
      total,
    };
  }

  function appendOrder(order) {
    const orders = loadOrders();
    orders.push(order);
    saveOrders(orders);
  }

  function loadCart() {
    return readKey(STORAGE_KEYS.cart, []);
  }

  function saveCart(cartItems) {
    writeKey(STORAGE_KEYS.cart, cartItems);
  }

  function clearCartStorage() {
    localStorage.removeItem(STORAGE_KEYS.cart);
  }

  function toast(message) {
    const el = document.getElementById("toast");
    if (!el) return;
    el.textContent = message;
    el.classList.add("show");
    window.clearTimeout(toast._t);
    toast._t = window.setTimeout(() => el.classList.remove("show"), 1600);
  }

  window.APP = {
    STORAGE_KEYS,
    formatInr,
    uid,
    toast,
    makePlaceholderSvgDataUrl,
    toLocalDateTime,
    yyyymmFromIso,
    // menu
    loadMenu,
    saveMenu,
    ensureMenuSeeded,
    resetMenuToDefaults,
    // orders
    loadOrders,
    appendOrder,
    createOrderFromCart,
    // cart
    loadCart,
    saveCart,
    clearCartStorage,
  };
})();


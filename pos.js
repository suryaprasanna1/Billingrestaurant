(function () {
  "use strict";

  const {
    ensureMenuSeeded,
    formatInr,
    toast,
    loadCart,
    saveCart,
    clearCartStorage,
    createOrderFromCart,
    appendOrder,
    toLocalDateTime,
  } = window.APP;

  const menuSearchEl = document.getElementById("menuSearch");
  const menuGridEl = document.getElementById("menuGrid");

  const cartTbodyEl = document.getElementById("cartTbody");
  const cartTotalEl = document.getElementById("cartTotal");
  const cartSubEl = document.getElementById("cartSub");

  const clearCartBtn = document.getElementById("clearCartBtn");
  const payNowBtn = document.getElementById("payNowBtn");
  const printBillBtn = document.getElementById("printBillBtn");

  const qrBackdrop = document.getElementById("qrBackdrop");
  const qrCloseBtn = document.getElementById("qrCloseBtn");
  const qrTarget = document.getElementById("qrTarget");
  const qrText = document.getElementById("qrText");

  let menu = ensureMenuSeeded().filter((m) => m.isActive !== false);
  let cart = Array.isArray(loadCart()) ? loadCart() : [];

  function cartTotals(items) {
    const totalQty = items.reduce((s, it) => s + it.qty, 0);
    const total = items.reduce((s, it) => s + it.qty * it.unitPrice, 0);
    return { totalQty, total };
  }

  function persistCart() {
    saveCart(cart);
  }

  function addToCart(menuItem) {
    const idx = cart.findIndex((c) => c.itemId === menuItem.id);
    if (idx >= 0) {
      cart[idx].qty += 1;
    } else {
      cart.push({
        itemId: menuItem.id,
        name: menuItem.name,
        unitPrice: menuItem.price,
        qty: 1,
      });
    }
    persistCart();
    renderCart();
    toast(`Added: ${menuItem.name}`);
  }

  function setQty(itemId, qty) {
    const idx = cart.findIndex((c) => c.itemId === itemId);
    if (idx < 0) return;
    const q = Math.max(1, Math.min(999, Number(qty) || 1));
    cart[idx].qty = q;
    persistCart();
    renderCart();
  }

  function incQty(itemId, delta) {
    const idx = cart.findIndex((c) => c.itemId === itemId);
    if (idx < 0) return;
    cart[idx].qty = Math.max(1, cart[idx].qty + delta);
    persistCart();
    renderCart();
  }

  function removeFromCart(itemId) {
    cart = cart.filter((c) => c.itemId !== itemId);
    persistCart();
    renderCart();
  }

  function clearCart() {
    cart = [];
    clearCartStorage();
    renderCart();
  }

  function renderMenu() {
    const q = String(menuSearchEl?.value || "")
      .trim()
      .toLowerCase();
    const filtered = menu.filter((m) => m.name.toLowerCase().includes(q));

    menuGridEl.innerHTML = "";
    filtered.forEach((m) => {
      const card = document.createElement("div");
      card.className = "card";
      card.tabIndex = 0;
      card.setAttribute("role", "button");
      card.setAttribute("aria-label", `Add ${m.name} to cart`);
      card.addEventListener("click", () => addToCart(m));
      card.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          addToCart(m);
        }
      });

      const img = document.createElement("img");
      img.className = "card-img";
      img.alt = m.name;
      img.src = m.imageDataUrl;

      const body = document.createElement("div");
      body.className = "card-body";
      const title = document.createElement("div");
      title.className = "card-title";
      title.textContent = m.name;
      const meta = document.createElement("div");
      meta.className = "card-meta";
      const left = document.createElement("div");
      left.textContent = "Tap to add";
      const right = document.createElement("div");
      right.className = "price";
      right.textContent = formatInr(m.price);
      meta.append(left, right);
      body.append(title, meta);

      card.append(img, body);
      menuGridEl.appendChild(card);
    });
  }

  function renderCart() {
    cartTbodyEl.innerHTML = "";
    cart.forEach((c) => {
      const tr = document.createElement("tr");

      const tdName = document.createElement("td");
      tdName.textContent = c.name;

      const tdQty = document.createElement("td");
      const wrap = document.createElement("div");
      wrap.className = "qty";
      const minus = document.createElement("button");
      minus.className = "btn small";
      minus.textContent = "−";
      minus.addEventListener("click", () => incQty(c.itemId, -1));
      const pill = document.createElement("div");
      pill.className = "pill";
      pill.textContent = String(c.qty);
      const plus = document.createElement("button");
      plus.className = "btn small";
      plus.textContent = "+";
      plus.addEventListener("click", () => incQty(c.itemId, 1));

      wrap.append(minus, pill, plus);
      tdQty.appendChild(wrap);

      const tdPrice = document.createElement("td");
      tdPrice.textContent = formatInr(c.unitPrice);

      const tdTotal = document.createElement("td");
      tdTotal.innerHTML = "";
      const totalSpan = document.createElement("span");
      totalSpan.textContent = formatInr(c.unitPrice * c.qty);
      const removeBtn = document.createElement("button");
      removeBtn.className = "btn small danger";
      removeBtn.style.marginLeft = "8px";
      removeBtn.textContent = "x";
      removeBtn.title = "Remove item";
      removeBtn.addEventListener("click", () => removeFromCart(c.itemId));
      tdTotal.append(totalSpan, removeBtn);

      tr.append(tdName, tdQty, tdPrice, tdTotal);
      cartTbodyEl.appendChild(tr);
    });

    const { totalQty, total } = cartTotals(cart);
    cartSubEl.textContent = `${totalQty} item${totalQty === 1 ? "" : "s"}`;
    cartTotalEl.textContent = formatInr(total);

    const empty = cart.length === 0;
    payNowBtn.disabled = empty;
    printBillBtn.disabled = empty;
    clearCartBtn.disabled = empty;
  }

  function openQrModal(textPayload) {
    qrTarget.innerHTML = "";
    qrText.textContent = textPayload;
    window.QRCode?.toCanvas(qrTarget, textPayload, { size: 240, color: "#0b1220", background: "#ffffff" });
    qrBackdrop.classList.add("show");
    qrBackdrop.setAttribute("aria-hidden", "false");
  }

  function closeQrModal() {
    qrBackdrop.classList.remove("show");
    qrBackdrop.setAttribute("aria-hidden", "true");
  }

  function handlePayNow() {
    const { totalQty, total } = cartTotals(cart);
    if (totalQty <= 0) return;
    const orderPreviewId = (localStorage.getItem(window.APP.STORAGE_KEYS.orderSeq) || "0") * 1 + 1;
    const payload = `PAY ${formatInr(total)} | Order #${orderPreviewId} | Items ${totalQty} | ${new Date().toLocaleString()}`;
    openQrModal(payload);
  }

  function buildReceiptHtml(order) {
    const rows = order.items
      .map(
        (it) => `
        <tr>
          <td>${escapeHtml(it.name)}</td>
          <td style="text-align:right">${it.qty}</td>
          <td style="text-align:right">${escapeHtml(formatInr(it.unitPrice))}</td>
          <td style="text-align:right">${escapeHtml(formatInr(it.unitPrice * it.qty))}</td>
        </tr>`
      )
      .join("");

    return `<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Bill #${order.orderId}</title>
    <style>
      body{font-family: ui-sans-serif, system-ui, Segoe UI, Roboto, Arial; margin:0; padding:14px; color:#111}
      .wrap{max-width: 360px; margin:0 auto}
      .title{font-weight:900; font-size:18px; text-align:center}
      .muted{color:#555; font-size:12px; text-align:center; margin-top:4px}
      table{width:100%; border-collapse:collapse; margin-top:10px}
      th,td{padding:6px 0; border-bottom:1px dashed #ccc; font-size:12px}
      th{color:#444; font-weight:700; text-align:left}
      tfoot td{border-bottom:none; font-weight:900; padding-top:10px}
      .meta{display:flex; justify-content:space-between; font-size:12px; color:#444; margin-top:10px}
      @media print{ body{padding:0} .wrap{max-width:100%} }
    </style>
  </head>
  <body>
    <div class="wrap">
      <div class="title">Restaurant</div>
      <div class="muted">Bill / Receipt</div>
      <div class="meta">
        <div>Order #${order.orderId}</div>
        <div>${escapeHtml(toLocalDateTime(order.createdAtISO))}</div>
      </div>
      <table>
        <thead>
          <tr>
            <th>Item</th>
            <th style="text-align:right">Qty</th>
            <th style="text-align:right">Price</th>
            <th style="text-align:right">Total</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
        <tfoot>
          <tr>
            <td colspan="3">Total</td>
            <td style="text-align:right">${escapeHtml(formatInr(order.total))}</td>
          </tr>
        </tfoot>
      </table>
      <div class="muted" style="margin-top:10px">Thank you!</div>
    </div>
    <script>
      window.onload = () => { window.print(); };
    </script>
  </body>
</html>`;
  }

  function escapeHtml(s) {
    return String(s)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }

  function handlePrintBill() {
    if (!cart.length) return;
    const order = createOrderFromCart(cart);
    appendOrder(order);

    const receiptHtml = buildReceiptHtml(order);
    const w = window.open("", "_blank", "noopener,noreferrer,width=420,height=650");
    if (!w) {
      toast("Popup blocked. Please allow popups to print.");
      return;
    }
    w.document.open();
    w.document.write(receiptHtml);
    w.document.close();

    clearCart();
    toast(`Saved order #${order.orderId}`);
  }

  // events
  menuSearchEl?.addEventListener("input", renderMenu);
  clearCartBtn?.addEventListener("click", () => {
    if (!cart.length) return;
    if (confirm("Clear cart?")) clearCart();
  });
  payNowBtn?.addEventListener("click", handlePayNow);
  printBillBtn?.addEventListener("click", handlePrintBill);
  qrCloseBtn?.addEventListener("click", closeQrModal);
  qrBackdrop?.addEventListener("click", (e) => {
    if (e.target === qrBackdrop) closeQrModal();
  });
  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeQrModal();
  });

  // init
  renderMenu();
  renderCart();
})();


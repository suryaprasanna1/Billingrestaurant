(function () {
  "use strict";

  const {
    ensureMenuSeeded,
    loadMenu,
    saveMenu,
    resetMenuToDefaults,
    formatInr,
    toast,
    makePlaceholderSvgDataUrl,
  } = window.APP;

  const form = document.getElementById("menuForm");
  const itemIdEl = document.getElementById("itemId");
  const itemNameEl = document.getElementById("itemName");
  const itemPriceEl = document.getElementById("itemPrice");
  const itemImageEl = document.getElementById("itemImage");
  const imagePreviewEl = document.getElementById("imagePreview");
  const cancelEditBtn = document.getElementById("cancelEditBtn");
  const resetMenuBtn = document.getElementById("resetMenuBtn");
  const menuTbody = document.getElementById("menuTbody");
  const menuSearchEl = document.getElementById("menuSearch");
  const menuCountEl = document.getElementById("menuCount");

  let menu = ensureMenuSeeded();
  let currentImageDataUrl = "";

  function renderMenuTable() {
    const q = String(menuSearchEl?.value || "")
      .trim()
      .toLowerCase();
    const filtered = menu.filter((m) => m.name.toLowerCase().includes(q));
    menuCountEl.textContent = `${filtered.length} item${filtered.length === 1 ? "" : "s"}`;
    menuTbody.innerHTML = "";
    filtered.forEach((m) => {
      const tr = document.createElement("tr");
      const tdName = document.createElement("td");
      tdName.textContent = m.name;
      const tdPrice = document.createElement("td");
      tdPrice.textContent = formatInr(m.price);
      const tdActions = document.createElement("td");
      const editBtn = document.createElement("button");
      editBtn.className = "btn small";
      editBtn.textContent = "Edit";
      editBtn.addEventListener("click", () => startEdit(m.id));
      const delBtn = document.createElement("button");
      delBtn.className = "btn small danger";
      delBtn.style.marginLeft = "6px";
      delBtn.textContent = "Delete";
      delBtn.addEventListener("click", () => {
        if (confirm(`Delete "${m.name}"?`)) {
          menu = menu.filter((x) => x.id !== m.id);
          saveMenu(menu);
          renderMenuTable();
          toast("Deleted item");
          resetForm();
        }
      });
      tdActions.append(editBtn, delBtn);
      tr.append(tdName, tdPrice, tdActions);
      menuTbody.appendChild(tr);
    });
  }

  function resetForm() {
    form.reset();
    itemIdEl.value = "";
    currentImageDataUrl = "";
    imagePreviewEl.src = makePlaceholderSvgDataUrl("Item");
  }

  function startEdit(id) {
    const item = menu.find((m) => m.id === id);
    if (!item) return;
    itemIdEl.value = item.id;
    itemNameEl.value = item.name;
    itemPriceEl.value = item.price;
    currentImageDataUrl = item.imageDataUrl || makePlaceholderSvgDataUrl(item.name);
    imagePreviewEl.src = currentImageDataUrl;
  }

  function handleImageSelect(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      currentImageDataUrl = e.target?.result || "";
      imagePreviewEl.src = currentImageDataUrl || makePlaceholderSvgDataUrl(itemNameEl.value || "Item");
    };
    reader.readAsDataURL(file);
  }

  form?.addEventListener("submit", (e) => {
    e.preventDefault();
    const name = itemNameEl.value.trim();
    const price = Math.max(0, Math.round(Number(itemPriceEl.value || 0)));
    const id = itemIdEl.value || null;
    const imageDataUrl = currentImageDataUrl || makePlaceholderSvgDataUrl(name);

    if (!name) {
      toast("Name required");
      return;
    }

    if (id) {
      const idx = menu.findIndex((m) => m.id === id);
      if (idx >= 0) {
        menu[idx] = { ...menu[idx], name, price, imageDataUrl, isActive: true };
      }
    } else {
      menu.push({
        id: window.APP.uid("m"),
        name,
        price,
        imageDataUrl,
        isActive: true,
      });
    }

    saveMenu(menu);
    renderMenuTable();
    toast("Saved");
    resetForm();
  });

  itemImageEl?.addEventListener("change", (e) => {
    const file = e.target?.files?.[0];
    handleImageSelect(file);
  });

  cancelEditBtn?.addEventListener("click", (e) => {
    e.preventDefault();
    resetForm();
  });

  resetMenuBtn?.addEventListener("click", () => {
    if (confirm("Reset menu to defaults? This will remove custom items.")) {
      menu = resetMenuToDefaults();
      saveMenu(menu);
      resetForm();
      renderMenuTable();
      toast("Menu reset");
    }
  });

  menuSearchEl?.addEventListener("input", renderMenuTable);

  // init
  imagePreviewEl.src = makePlaceholderSvgDataUrl("Item");
  menu = loadMenu();
  renderMenuTable();
})();


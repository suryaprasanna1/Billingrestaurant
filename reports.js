(function () {
  "use strict";

  const { loadOrders, formatInr, yyyymmFromIso } = window.APP;

  const monthSelect = document.getElementById("monthSelect");
  const yearSelect = document.getElementById("yearSelect");
  const printReportBtn = document.getElementById("printReportBtn");
  const downloadCsvBtn = document.getElementById("downloadCsvBtn");
  const reportTbody = document.getElementById("reportTbody");
  const kpiRevenue = document.getElementById("kpiRevenue");
  const kpiOrders = document.getElementById("kpiOrders");
  const kpiItems = document.getElementById("kpiItems");

  function initSelectors() {
    const now = new Date();
    const currentYear = now.getFullYear();
    const years = [];
    for (let y = currentYear - 4; y <= currentYear + 1; y++) years.push(y);
    yearSelect.innerHTML = years.map((y) => `<option value="${y}">${y}</option>`).join("");
    yearSelect.value = String(currentYear);

    const months = [
      "01 - Jan",
      "02 - Feb",
      "03 - Mar",
      "04 - Apr",
      "05 - May",
      "06 - Jun",
      "07 - Jul",
      "08 - Aug",
      "09 - Sep",
      "10 - Oct",
      "11 - Nov",
      "12 - Dec",
    ];
    monthSelect.innerHTML = months
      .map((label, idx) => `<option value="${String(idx + 1).padStart(2, "0")}">${label}</option>`)
      .join("");
    monthSelect.value = String(now.getMonth() + 1).padStart(2, "0");
  }

  function aggregate(orders, yyyymm) {
    const filtered = orders.filter((o) => yyyymmFromIso(o.createdAtISO) === yyyymm);
    const itemMap = new Map();
    let revenue = 0;
    let itemsSold = 0;
    filtered.forEach((o) => {
      revenue += Number(o.total || 0);
      o.items.forEach((it) => {
        const key = it.name;
        const prev = itemMap.get(key) || { qty: 0, revenue: 0, unitPrice: it.unitPrice };
        prev.qty += it.qty;
        prev.revenue += it.unitPrice * it.qty;
        prev.unitPrice = it.unitPrice;
        itemMap.set(key, prev);
        itemsSold += it.qty;
      });
    });
    return { filtered, itemMap, revenue, itemsSold };
  }

  function renderReport() {
    const y = yearSelect.value;
    const m = monthSelect.value;
    const yyyymm = `${y}-${m}`;
    const orders = loadOrders();
    const { filtered, itemMap, revenue, itemsSold } = aggregate(orders, yyyymm);

    kpiRevenue.textContent = formatInr(revenue);
    kpiOrders.textContent = String(filtered.length);
    kpiItems.textContent = String(itemsSold);

    const rows = Array.from(itemMap.entries()).map(([name, data]) => {
      return `<tr>
        <td>${escapeHtml(name)}</td>
        <td>${data.qty}</td>
        <td>${escapeHtml(formatInr(data.revenue))}</td>
      </tr>`;
    });
    reportTbody.innerHTML = rows.join("") || `<tr><td colspan="3">No data</td></tr>`;
  }

  function escapeHtml(s) {
    return String(s)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }

  function printReport() {
    window.print();
  }

  function downloadCsv() {
    const y = yearSelect.value;
    const m = monthSelect.value;
    const yyyymm = `${y}-${m}`;
    const orders = loadOrders();
    const { itemMap, revenue, itemsSold, filtered } = aggregate(orders, yyyymm);

    const lines = [];
    lines.push(`Month,${yyyymm}`);
    lines.push(`Total Orders,${filtered.length}`);
    lines.push(`Items Sold,${itemsSold}`);
    lines.push(`Revenue,${revenue}`);
    lines.push("");
    lines.push("Item,Qty,Revenue");
    itemMap.forEach((data, name) => {
      lines.push(`${csvEscape(name)},${data.qty},${data.revenue}`);
    });

    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `report-${yyyymm}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function csvEscape(s) {
    if (/[",\n]/.test(s)) {
      return `"${String(s).replaceAll('"', '""')}"`;
    }
    return String(s);
  }

  // events
  monthSelect?.addEventListener("change", renderReport);
  yearSelect?.addEventListener("change", renderReport);
  printReportBtn?.addEventListener("click", printReport);
  downloadCsvBtn?.addEventListener("click", downloadCsv);

  initSelectors();
  renderReport();
})();


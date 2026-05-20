const STORAGE_KEY = "clinic-revenue-orders-v1";

const paymentLabels = {
  transfer: "โอน",
  cash: "เงินสด",
  card: "รูดบัตร",
};

const els = {
  activeDate: document.querySelector("#activeDate"),
  orderDate: document.querySelector("#orderDate"),
  orderForm: document.querySelector("#orderForm"),
  editingId: document.querySelector("#editingId"),
  orderNote: document.querySelector("#orderNote"),
  deposit: document.querySelector("#deposit"),
  postPaid: document.querySelector("#postPaid"),
  paymentMethod: document.querySelector("#paymentMethod"),
  customerEditor: document.querySelector("#customerEditor"),
  customerTemplate: document.querySelector("#customerTemplate"),
  serviceTemplate: document.querySelector("#serviceTemplate"),
  viewTitle: document.querySelector("#viewTitle"),
  todayTotal: document.querySelector("#todayTotal"),
  postPaidTotal: document.querySelector("#postPaidTotal"),
  depositTotal: document.querySelector("#depositTotal"),
  grandTotal: document.querySelector("#grandTotal"),
  orderCount: document.querySelector("#orderCount"),
  customerCount: document.querySelector("#customerCount"),
  paymentBreakdown: document.querySelector("#paymentBreakdown"),
  dailyOrders: document.querySelector("#dailyOrders"),
  orderList: document.querySelector("#orderList"),
  selectedDateLabel: document.querySelector("#selectedDateLabel"),
  realPriceSum: document.querySelector("#realPriceSum"),
  chargedPriceSum: document.querySelector("#chargedPriceSum"),
  formGrandTotal: document.querySelector("#formGrandTotal"),
};

let orders = loadOrders();

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

function money(value) {
  return new Intl.NumberFormat("th-TH", {
    maximumFractionDigits: 0,
  }).format(Number(value) || 0) + " บาท";
}

function uid() {
  return crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`;
}

function loadOrders() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
  } catch {
    return [];
  }
}

function saveOrders() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(orders));
}

function setView(viewName) {
  document.querySelectorAll(".view").forEach((view) => view.classList.remove("active"));
  document.querySelector(`#${viewName}View`).classList.add("active");

  document.querySelectorAll(".nav-tab").forEach((tab) => {
    tab.classList.toggle("active", tab.dataset.view === viewName);
  });

  const titles = {
    summary: "สรุปรายวัน",
    orders: "รายการ Order",
    entry: els.editingId.value ? "แก้ไข Order" : "บันทึก Order",
  };
  els.viewTitle.textContent = titles[viewName];
}

function addCustomer(customer = { name: "", services: [blankService()] }) {
  const node = els.customerTemplate.content.firstElementChild.cloneNode(true);
  node.querySelector(".customer-name").value = customer.name || "";

  const serviceList = node.querySelector(".service-list");
  const services = customer.services?.length ? customer.services : [blankService()];
  services.forEach((service) => addService(serviceList, service));

  node.querySelector(".add-service").addEventListener("click", () => {
    addService(serviceList, blankService());
    updateFormSummary();
  });

  node.querySelector(".remove-customer").addEventListener("click", () => {
    node.remove();
    if (!els.customerEditor.children.length) addCustomer();
    updateFormSummary();
  });

  node.addEventListener("input", handlePriceType);
  node.addEventListener("change", handlePriceType);
  els.customerEditor.appendChild(node);
  updateFormSummary();
}

function blankService() {
  return {
    name: "",
    realPrice: 0,
    chargedPrice: 0,
    priceType: "normal",
  };
}

function addService(container, service) {
  const node = els.serviceTemplate.content.firstElementChild.cloneNode(true);
  node.querySelector(".service-name").value = service.name || "";
  node.querySelector(".service-real").value = service.realPrice || 0;
  node.querySelector(".service-charged").value = service.chargedPrice || 0;
  node.querySelector(".service-price-type").value = service.priceType || "normal";
  node.querySelector(".remove-service").addEventListener("click", () => {
    node.remove();
    if (!container.children.length) addService(container, blankService());
    updateFormSummary();
  });
  container.appendChild(node);
}

function handlePriceType(event) {
  const row = event.target.closest(".service-row");
  if (!row) {
    updateFormSummary();
    return;
  }

  const type = row.querySelector(".service-price-type").value;
  const realInput = row.querySelector(".service-real");
  const chargedInput = row.querySelector(".service-charged");

  if (event.target.classList.contains("service-price-type") && type === "free") {
    chargedInput.value = 0;
  }

  if (event.target.classList.contains("service-real") && type === "normal") {
    chargedInput.value = realInput.value;
  }

  updateFormSummary();
}

function collectForm() {
  const customers = [...els.customerEditor.querySelectorAll(".customer-card")].map((card) => ({
    name: card.querySelector(".customer-name").value.trim(),
    services: [...card.querySelectorAll(".service-row")].map((row) => ({
      name: row.querySelector(".service-name").value.trim(),
      realPrice: Number(row.querySelector(".service-real").value) || 0,
      chargedPrice: Number(row.querySelector(".service-charged").value) || 0,
      priceType: row.querySelector(".service-price-type").value,
    })),
  }));

  return {
    id: els.editingId.value || uid(),
    date: els.orderDate.value,
    note: els.orderNote.value.trim(),
    deposit: Number(els.deposit.value) || 0,
    postPaid: Number(els.postPaid.value) || 0,
    paymentMethod: els.paymentMethod.value,
    customers,
    updatedAt: new Date().toISOString(),
  };
}

function updateFormSummary() {
  const data = collectForm();
  const sums = sumServicePrices(data);
  els.realPriceSum.textContent = money(sums.real);
  els.chargedPriceSum.textContent = money(sums.charged);
  els.formGrandTotal.textContent = money(data.deposit + data.postPaid);
}

function sumServicePrices(order) {
  return order.customers.reduce(
    (total, customer) => {
      customer.services.forEach((service) => {
        total.real += Number(service.realPrice) || 0;
        total.charged += Number(service.chargedPrice) || 0;
      });
      return total;
    },
    { real: 0, charged: 0 },
  );
}

function resetForm(date = els.activeDate.value || todayISO()) {
  els.orderForm.reset();
  els.editingId.value = "";
  els.orderDate.value = date;
  els.deposit.value = 0;
  els.postPaid.value = 0;
  els.paymentMethod.value = "transfer";
  els.customerEditor.innerHTML = "";
  addCustomer();
  setView("entry");
  updateFormSummary();
}

function editOrder(id) {
  const order = orders.find((item) => item.id === id);
  if (!order) return;

  els.editingId.value = order.id;
  els.orderDate.value = order.date;
  els.orderNote.value = order.note || "";
  els.deposit.value = order.deposit || 0;
  els.postPaid.value = order.postPaid || 0;
  els.paymentMethod.value = order.paymentMethod || "transfer";
  els.customerEditor.innerHTML = "";
  order.customers.forEach(addCustomer);
  setView("entry");
  updateFormSummary();
}

function deleteOrder(id) {
  const order = orders.find((item) => item.id === id);
  if (!order) return;
  const names = order.customers.map((customer) => customer.name).filter(Boolean).join(", ");
  if (!confirm(`ลบ order ของ ${names || "ลูกค้า"} ใช่ไหม?`)) return;
  orders = orders.filter((item) => item.id !== id);
  saveOrders();
  render();
}

function render() {
  renderSummary();
  renderOrderList();
}

function ordersForActiveDate() {
  return orders.filter((order) => order.date === els.activeDate.value);
}

function renderSummary() {
  const dailyOrders = ordersForActiveDate();
  const deposit = dailyOrders.reduce((sum, order) => sum + (Number(order.deposit) || 0), 0);
  const postPaid = dailyOrders.reduce((sum, order) => sum + (Number(order.postPaid) || 0), 0);
  const customers = dailyOrders.reduce((sum, order) => sum + order.customers.length, 0);
  const paymentTotals = { transfer: 0, cash: 0, card: 0 };

  dailyOrders.forEach((order) => {
    paymentTotals[order.paymentMethod] += Number(order.postPaid) || 0;
  });

  els.postPaidTotal.textContent = money(postPaid);
  els.depositTotal.textContent = money(deposit);
  els.grandTotal.textContent = money(postPaid + deposit);
  els.todayTotal.textContent = money(postPaid + deposit);
  els.orderCount.textContent = String(dailyOrders.length);
  els.customerCount.textContent = `${customers} ลูกค้า`;
  els.selectedDateLabel.textContent = formatDate(els.activeDate.value);

  els.paymentBreakdown.innerHTML = Object.entries(paymentTotals)
    .map(([key, value]) => {
      const percent = postPaid ? Math.round((value / postPaid) * 100) : 0;
      return `
        <div class="payment-row">
          <span>${paymentLabels[key]}</span>
          <div class="bar-track"><div class="bar-fill ${key}" style="width: ${percent}%"></div></div>
          <strong>${money(value)}</strong>
        </div>
      `;
    })
    .join("");

  els.dailyOrders.innerHTML = dailyOrders.length
    ? dailyOrders.map(orderCard).join("")
    : `<div class="empty-state">ยังไม่มี order ในวันที่เลือก</div>`;
}

function renderOrderList() {
  const sorted = [...orders].sort((a, b) => b.date.localeCompare(a.date) || b.updatedAt.localeCompare(a.updatedAt));
  els.orderList.innerHTML = sorted.length
    ? sorted.map(orderCard).join("")
    : `<div class="empty-state">ยังไม่มีข้อมูล เริ่มจากการบันทึก Order ใหม่</div>`;
}

function orderCard(order) {
  const names = order.customers.map((customer) => customer.name).filter(Boolean).join(", ") || "ไม่ระบุชื่อ";
  const serviceHtml = order.customers
    .map((customer) => {
      const services = customer.services
        .map((service) => `${service.name || "ไม่ระบุรายการ"} (${priceTypeLabel(service.priceType)}: ${money(service.chargedPrice)})`)
        .join(", ");
      return `<div class="customer-chip"><strong>${customer.name || "ไม่ระบุชื่อ"}</strong><span class="service-meta">${services}</span></div>`;
    })
    .join("");

  return `
    <article class="order-card">
      <div class="order-top">
        <div>
          <h4 class="order-title">${escapeHtml(order.note || `Order ${order.date}`)}</h4>
          <div class="order-meta">${formatDate(order.date)} · ${order.customers.length} ลูกค้า · ${escapeHtml(names)}</div>
        </div>
        <div class="order-actions">
          <button class="text-button" type="button" data-edit="${order.id}">แก้ไข</button>
          <button class="text-button delete" type="button" data-delete="${order.id}">ลบ</button>
        </div>
      </div>
      <div class="customer-list">${serviceHtml}</div>
      <div class="order-meta">
        มัดจำ ${money(order.deposit)} · หลังทำเสร็จ ${money(order.postPaid)} (${paymentLabels[order.paymentMethod]}) · ราคารวมมัดจำ ${money(order.deposit + order.postPaid)}
      </div>
    </article>
  `;
}

function priceTypeLabel(type) {
  return {
    normal: "ปกติ",
    special: "ราคาพิเศษ",
    free: "ฟรี",
  }[type] || "ปกติ";
}

function formatDate(dateString) {
  if (!dateString) return "-";
  return new Intl.DateTimeFormat("th-TH", {
    dateStyle: "medium",
  }).format(new Date(`${dateString}T00:00:00`));
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function exportCashSaleBill() {
  const dailyOrders = ordersForActiveDate();
  if (!dailyOrders.length) {
    alert("ยังไม่มี order ในวันที่เลือก");
    return;
  }

  const html = buildCashSaleHtml(dailyOrders, els.activeDate.value);
  const billWindow = window.open("", "_blank");

  if (!billWindow) {
    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `cash-sale-${els.activeDate.value || todayISO()}.html`;
    link.click();
    URL.revokeObjectURL(url);
    return;
  }

  billWindow.document.open();
  billWindow.document.write(html);
  billWindow.document.close();
  billWindow.focus();
}

function buildCashSaleHtml(dailyOrders, date) {
  const paymentTotals = { transfer: 0, cash: 0, card: 0 };
  const depositTotal = dailyOrders.reduce((sum, order) => sum + (Number(order.deposit) || 0), 0);
  const postPaidTotal = dailyOrders.reduce((sum, order) => {
    const paid = Number(order.postPaid) || 0;
    paymentTotals[order.paymentMethod] += paid;
    return sum + paid;
  }, 0);
  const serviceTotal = dailyOrders.reduce((sum, order) => sum + sumServicePrices(order).charged, 0);
  const rows = buildCashSaleRows(dailyOrders);
  const minRows = 14;
  const blankRows = Array.from({ length: Math.max(0, minRows - rows.length) }, () => `
    <tr>
      <td>&nbsp;</td>
      <td></td>
      <td></td>
      <td></td>
      <td></td>
    </tr>
  `).join("");

  return `<!doctype html>
<html lang="th">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Cash Sale ${escapeHtml(date)}</title>
    <style>
      * { box-sizing: border-box; }
      body {
        margin: 0;
        background: #eef1ed;
        color: #17211c;
        font-family: Tahoma, "Noto Sans Thai", Arial, sans-serif;
      }
      .print-actions {
        display: flex;
        justify-content: center;
        gap: 10px;
        padding: 16px;
      }
      button {
        min-height: 40px;
        border: 1px solid #243474;
        border-radius: 8px;
        padding: 8px 14px;
        background: #243474;
        color: #fff;
        font: inherit;
        font-weight: 700;
        cursor: pointer;
      }
      .bill {
        width: 210mm;
        min-height: 297mm;
        margin: 0 auto 24px;
        padding: 16mm 14mm 18mm;
        background: #fbfbf4;
        border: 2px solid #263176;
        box-shadow: 0 18px 45px rgba(0, 0, 0, 0.16);
      }
      .stub-grid {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 16px;
        margin-bottom: 8px;
        color: #263176;
        font-size: 13px;
      }
      .stub-box {
        min-height: 42px;
        border: 1px solid #263176;
        padding: 6px 10px;
      }
      .title-bar {
        display: grid;
        grid-template-columns: 1fr 1.2fr 1fr;
        align-items: center;
        margin-bottom: 10px;
        padding: 8px 12px;
        background: #263176;
        color: #fff;
        text-align: center;
        font-weight: 700;
      }
      .title-bar strong {
        font-size: 30px;
      }
      .customer-lines {
        display: grid;
        grid-template-columns: 1fr 48mm;
        gap: 16px;
        margin-bottom: 8px;
        color: #263176;
        font-size: 13px;
      }
      .line-field {
        display: grid;
        grid-template-columns: auto 1fr;
        gap: 8px;
        align-items: end;
        min-height: 28px;
      }
      .line {
        border-bottom: 1px solid #263176;
        min-height: 22px;
        color: #17211c;
        font-size: 15px;
      }
      table {
        width: 100%;
        border-collapse: collapse;
        table-layout: fixed;
        color: #17211c;
      }
      th,
      td {
        border: 1.4px solid #263176;
        padding: 6px 8px;
        vertical-align: top;
      }
      th {
        color: #263176;
        font-size: 13px;
        line-height: 1.15;
        text-align: center;
      }
      td {
        min-height: 30px;
        font-size: 14px;
      }
      .qty { width: 13%; text-align: center; }
      .desc { width: 48%; }
      .unit { width: 15%; text-align: right; }
      .amount { width: 16%; text-align: right; }
      .remark { width: 8%; text-align: center; }
      .order-note {
        color: #263176;
        font-weight: 700;
      }
      .muted {
        color: #65706a;
        font-size: 12px;
      }
      .total-row td {
        font-size: 18px;
        font-weight: 700;
      }
      .summary {
        display: grid;
        grid-template-columns: 1.1fr 0.9fr;
        gap: 18px;
        margin-top: 14px;
      }
      .collector {
        display: grid;
        grid-template-columns: auto 1fr;
        gap: 10px;
        align-items: end;
        color: #263176;
      }
      .collector .line {
        min-height: 34px;
      }
      .payment-summary {
        border: 1.4px solid #263176;
      }
      .payment-summary div {
        display: grid;
        grid-template-columns: 1fr auto;
        gap: 12px;
        padding: 7px 10px;
        border-bottom: 1px solid #263176;
      }
      .payment-summary div:last-child {
        border-bottom: 0;
      }
      .payment-summary strong {
        font-size: 18px;
      }
      .red-note {
        margin-top: 16px;
        color: #b8303f;
        font-size: 22px;
        font-weight: 700;
        text-align: center;
      }
      @media print {
        body { background: #fff; }
        .print-actions { display: none; }
        .bill {
          width: auto;
          min-height: auto;
          margin: 0;
          box-shadow: none;
          page-break-after: always;
        }
        @page { size: A4; margin: 8mm; }
      }
    </style>
  </head>
  <body>
    <div class="print-actions">
      <button type="button" onclick="window.print()">พิมพ์ / บันทึก PDF</button>
    </div>
    <main class="bill">
      <section class="stub-grid">
        <div class="stub-box">เล่มที่<br />BOOK NO.</div>
        <div class="stub-box">เลขที่<br />BILL NO.</div>
      </section>

      <header class="title-bar">
        <span>CASH SALE</span>
        <strong>บิลเงินสด</strong>
        <span>現兌單</span>
      </header>

      <section class="customer-lines">
        <div>
          <div class="line-field"><span>นาม / NAME</span><span class="line">${escapeHtml(customerNames(dailyOrders))}</span></div>
          <div class="line-field"><span>ที่อยู่ / ADDRESS</span><span class="line"></span></div>
          <div class="line-field"><span>เลขประจำตัวประชาชน / IDENTIFICATION NO.</span><span class="line"></span></div>
        </div>
        <div>
          <div class="line-field"><span>วันที่ / DATE</span><span class="line">${escapeHtml(formatDate(date))}</span></div>
          <div class="line-field"><span>เลขประจำตัวผู้เสียภาษี / TAX ID</span><span class="line"></span></div>
        </div>
      </section>

      <table>
        <thead>
          <tr>
            <th class="qty">จำนวน<br />QUANTITY</th>
            <th class="desc">รายการ<br />DESCRIPTION</th>
            <th class="unit">หน่วยละ<br />UNIT PRICE</th>
            <th class="amount">จำนวนเงิน<br />AMOUNT</th>
            <th class="remark"></th>
          </tr>
        </thead>
        <tbody>
          ${rows.join("")}
          ${blankRows}
          <tr class="total-row">
            <td>บาท<br />BAHT</td>
            <td>&lt; ราคารวมมัดจำ = ${money(postPaidTotal + depositTotal)} &gt;</td>
            <td>รวมเงิน<br />TOTAL</td>
            <td>${money(postPaidTotal + depositTotal).replace(" บาท", "")}</td>
            <td></td>
          </tr>
        </tbody>
      </table>

      <section class="summary">
        <div class="collector">
          <span>ผู้รับเงิน<br />COLLECTOR</span>
          <span class="line"></span>
        </div>
        <div class="payment-summary">
          <div><span>ยอดรายการที่คิดกับลูกค้า</span><strong>${money(serviceTotal)}</strong></div>
          <div><span>มัดจำ</span><strong>${money(depositTotal)}</strong></div>
          <div><span>หลังทำเสร็จ - โอน</span><strong>${money(paymentTotals.transfer)}</strong></div>
          <div><span>หลังทำเสร็จ - เงินสด</span><strong>${money(paymentTotals.cash)}</strong></div>
          <div><span>หลังทำเสร็จ - รูดบัตร</span><strong>${money(paymentTotals.card)}</strong></div>
        </div>
      </section>

      <div class="red-note">
        เงินสด: ${money(paymentTotals.cash)} / เงินโอน: ${money(paymentTotals.transfer)} / รูดบัตร: ${money(paymentTotals.card)}
      </div>
    </main>
  </body>
</html>`;
}

function buildCashSaleRows(dailyOrders) {
  const rows = [];
  dailyOrders.forEach((order, orderIndex) => {
    order.customers.forEach((customer) => {
      customer.services.forEach((service, serviceIndex) => {
        const noteParts = [];
        if (service.priceType === "free") noteParts.push("ฟรี");
        if (service.priceType === "special") noteParts.push("ราคาพิเศษ");
        if ((Number(service.realPrice) || 0) !== (Number(service.chargedPrice) || 0)) {
          noteParts.push(`จริง ${money(service.realPrice)}`);
        }

        rows.push(`
          <tr>
            <td class="qty">${serviceIndex + 1}</td>
            <td class="desc">
              <span class="order-note">${escapeHtml(order.note || `Order ${orderIndex + 1}`)}</span>
              ${escapeHtml(customer.name || "ไม่ระบุชื่อ")} - ${escapeHtml(service.name || "ไม่ระบุรายการ")}
              ${noteParts.length ? `<div class="muted">${escapeHtml(noteParts.join(" / "))}</div>` : ""}
            </td>
            <td class="unit">${money(service.realPrice).replace(" บาท", "")}</td>
            <td class="amount">${money(service.chargedPrice).replace(" บาท", "")}</td>
            <td class="remark">${paymentLabels[order.paymentMethod] || ""}</td>
          </tr>
        `);
      });
    });
  });
  return rows;
}

function customerNames(dailyOrders) {
  return dailyOrders
    .flatMap((order) => order.customers.map((customer) => customer.name))
    .filter(Boolean)
    .join(", ");
}

function seedOrders() {
  if (orders.length && !confirm("เพิ่มข้อมูลตัวอย่างต่อจากข้อมูลเดิมใช่ไหม?")) return;
  const date = els.activeDate.value || todayISO();
  orders = [
    ...orders,
    {
      id: uid(),
      date,
      note: "OR-001",
      deposit: 1500,
      postPaid: 8200,
      paymentMethod: "transfer",
      updatedAt: new Date().toISOString(),
      customers: [
        {
          name: "คุณมายด์",
          services: [
            { name: "Botox", realPrice: 6500, chargedPrice: 5900, priceType: "special" },
            { name: "มาสก์หน้า", realPrice: 900, chargedPrice: 0, priceType: "free" },
          ],
        },
        {
          name: "คุณแพรว",
          services: [{ name: "Laser", realPrice: 3800, chargedPrice: 3800, priceType: "normal" }],
        },
      ],
    },
    {
      id: uid(),
      date,
      note: "OR-002",
      deposit: 500,
      postPaid: 3200,
      paymentMethod: "cash",
      updatedAt: new Date().toISOString(),
      customers: [
        {
          name: "คุณแอน",
          services: [{ name: "ทรีตเมนต์หน้า", realPrice: 3200, chargedPrice: 3200, priceType: "normal" }],
        },
      ],
    },
  ];
  saveOrders();
  render();
}

document.querySelectorAll(".nav-tab").forEach((tab) => {
  tab.addEventListener("click", () => setView(tab.dataset.view));
});

document.querySelector("#newOrderBtn").addEventListener("click", () => resetForm());
document.querySelector("#addCustomerBtn").addEventListener("click", () => addCustomer());
document.querySelector("#clearFormBtn").addEventListener("click", () => resetForm());
document.querySelector("#exportBtn").addEventListener("click", exportCashSaleBill);
document.querySelector("#seedBtn").addEventListener("click", seedOrders);

els.activeDate.addEventListener("change", render);
els.deposit.addEventListener("input", updateFormSummary);
els.postPaid.addEventListener("input", updateFormSummary);
els.orderList.addEventListener("click", handleOrderAction);
els.dailyOrders.addEventListener("click", handleOrderAction);

function handleOrderAction(event) {
  const editId = event.target.dataset.edit;
  const deleteId = event.target.dataset.delete;
  if (editId) editOrder(editId);
  if (deleteId) deleteOrder(deleteId);
}

els.orderForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const order = collectForm();
  const validCustomers = order.customers.filter((customer) => customer.name);

  if (!order.date) {
    alert("กรุณาเลือกวันที่ Order");
    return;
  }

  if (!validCustomers.length) {
    alert("กรุณาระบุชื่อลูกค้าอย่างน้อย 1 คน");
    return;
  }

  order.customers = validCustomers.map((customer) => ({
    ...customer,
    services: customer.services.filter((service) => service.name),
  }));

  const existingIndex = orders.findIndex((item) => item.id === order.id);
  if (existingIndex >= 0) {
    orders[existingIndex] = order;
  } else {
    orders.push(order);
  }

  saveOrders();
  els.activeDate.value = order.date;
  resetForm(order.date);
  setView("summary");
  render();
});

els.activeDate.value = todayISO();
resetForm(els.activeDate.value);
setView("summary");
render();

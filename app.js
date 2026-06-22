const STORAGE_KEY = 'chaodan_orders_v1';
let orders = [];
let editingId = null;

const $ = (id) => document.getElementById(id);

function genOrderNo() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  const stamp = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
  const rand = String(Math.floor(Math.random() * 9000) + 1000);
  return 'DD' + stamp + rand;
}

function todayStr() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function loadOrders() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    orders = raw ? JSON.parse(raw) : [];
  } catch (e) {
    orders = [];
    showToast('数据读取异常', 'error');
  }
}

function saveOrders() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(orders));
  } catch (e) {
    showToast('保存失败：' + e.message, 'error');
  }
}

function showToast(msg, type = 'info') {
  const t = $('toast');
  t.textContent = msg;
  t.className = `toast ${type}`;
  t.classList.remove('hidden');
  clearTimeout(t._timer);
  t._timer = setTimeout(() => t.classList.add('hidden'), 2200);
}

function getFilteredOrders() {
  const kw = $('search-input').value.trim().toLowerCase();
  const status = $('filter-status').value;
  const date = $('filter-date').value;

  return orders.filter((o) => {
    if (status && o.status !== status) return false;
    if (date && o.date !== date) return false;
    if (!kw) return true;
    return (
      (o.orderNo || '').toLowerCase().includes(kw) ||
      (o.customer || '').toLowerCase().includes(kw) ||
      (o.product || '').toLowerCase().includes(kw) ||
      (o.phone || '').toLowerCase().includes(kw) ||
      (o.address || '').toLowerCase().includes(kw) ||
      (o.remark || '').toLowerCase().includes(kw)
    );
  });
}

function renderTable() {
  const list = getFilteredOrders();
  const tbody = $('order-tbody');
  tbody.innerHTML = '';

  if (list.length === 0) {
    $('empty-hint').classList.remove('hidden');
  } else {
    $('empty-hint').classList.add('hidden');
    list.forEach((o) => {
      const qty = Number(o.qty) || 0;
      const price = Number(o.price) || 0;
      const amount = (qty * price).toFixed(2);
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${escapeHtml(o.orderNo || '')}</td>
        <td>${escapeHtml(o.customer || '')}</td>
        <td>${escapeHtml(o.phone || '')}</td>
        <td>${escapeHtml(o.product || '')}</td>
        <td>${qty}</td>
        <td>¥${price.toFixed(2)}</td>
        <td><strong>¥${amount}</strong></td>
        <td>${escapeHtml(o.address || '')}</td>
        <td>${escapeHtml(o.date || '')}</td>
        <td><span class="status-tag ${escapeHtml(o.status || '待处理')}">${escapeHtml(o.status || '待处理')}</span></td>
        <td>${escapeHtml(o.remark || '')}</td>
        <td>
          <div class="action-buttons">
            <button class="action-btn edit" data-id="${o.id}">编辑</button>
            <button class="action-btn delete" data-id="${o.id}">删除</button>
          </div>
        </td>
      `;
      tbody.appendChild(tr);
    });

    tbody.querySelectorAll('.action-btn.edit').forEach((b) => {
      b.addEventListener('click', () => openEditModal(b.dataset.id));
    });
    tbody.querySelectorAll('.action-btn.delete').forEach((b) => {
      b.addEventListener('click', () => deleteOrder(b.dataset.id));
    });
  }

  renderStats();
}

function renderStats() {
  const count = orders.length;
  const pending = orders.filter((o) => o.status === '待处理').length;
  const done = orders.filter((o) => o.status === '已完成').length;
  const amount = orders.reduce((s, o) => s + (Number(o.qty) || 0) * (Number(o.price) || 0), 0);

  $('stat-count').textContent = count;
  $('stat-pending').textContent = pending;
  $('stat-done').textContent = done;
  $('stat-amount').textContent = amount.toFixed(2);
}

function escapeHtml(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function collectForm(prefix) {
  const get = (id) => $(prefix + id).value.trim();
  return {
    orderNo: get('order-no') || genOrderNo(),
    customer: get('customer'),
    phone: get('phone'),
    product: get('product'),
    qty: Number(get('qty')) || 1,
    price: Number(get('price')) || 0,
    address: get('address'),
    date: get('date') || todayStr(),
    status: get('status') || '待处理',
    remark: get('remark'),
  };
}

function fillForm(prefix, data) {
  $('f-order-no').value = '';
  const map = {
    'order-no': data.orderNo || '',
    customer: data.customer || '',
    phone: data.phone || '',
    product: data.product || '',
    qty: data.qty || 1,
    price: data.price || 0,
    address: data.address || '',
    date: data.date || todayStr(),
    status: data.status || '待处理',
    remark: data.remark || '',
  };
  Object.keys(map).forEach((k) => {
    const el = $(prefix + k);
    if (el) el.value = map[k];
  });
}

function resetForm() {
  const ids = ['order-no', 'customer', 'phone', 'product', 'address', 'remark'];
  ids.forEach((id) => ($('f-' + id).value = ''));
  $('f-qty').value = 1;
  $('f-price').value = 0;
  $('f-date').value = todayStr();
  $('f-status').value = '待处理';
}

function addOrder(data) {
  if (!data.customer || !data.product) {
    showToast('客户和商品名称必填', 'error');
    return false;
  }
  const order = { id: 'id_' + Date.now() + '_' + Math.floor(Math.random() * 1e6), ...data };
  orders.unshift(order);
  saveOrders();
  return true;
}

function deleteOrder(id) {
  if (!confirm('确定要删除这条订单吗？')) return;
  orders = orders.filter((o) => o.id !== id);
  saveOrders();
  renderTable();
  showToast('已删除', 'success');
}

function openEditModal(id) {
  const o = orders.find((x) => x.id === id);
  if (!o) return;
  editingId = id;
  fillForm('e-', o);
  $('edit-modal').classList.remove('hidden');
}

function closeEditModal() {
  editingId = null;
  $('edit-modal').classList.add('hidden');
}

function parseText(text) {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const groups = [];
  let current = {};
  const keywords = {
    订单号: ['订单号', '单号', 'orderNo', 'order_no', 'orderid'],
    customer: ['客户', '客户姓名', '姓名', '买家', 'customer', 'name'],
    phone: ['电话', '手机', '手机号', '联系方式', 'phone', 'mobile'],
    product: ['商品', '商品名称', '产品', '品名', 'product', 'item'],
    qty: ['数量', '件数', 'qty', 'quantity', 'num', 'number'],
    price: ['单价', '价格', 'price', 'unit price'],
    address: ['地址', '收货地址', '送货地址', 'address'],
    date: ['日期', '下单日期', '时间', 'date', 'order date'],
    status: ['状态', 'status'],
    remark: ['备注', '说明', 'remark', 'note'],
  };

  function matchKey(line) {
    const idx = line.search(/[:：]/);
    if (idx === -1) return null;
    const key = line.slice(0, idx).trim();
    const val = line.slice(idx + 1).trim();
    for (const field in keywords) {
      if (keywords[field].some((k) => key.toLowerCase().includes(k.toLowerCase()))) {
        return { field, value: val };
      }
    }
    return null;
  }

  for (const line of lines) {
    if (/^(={3,}|-{3,}|\*{3,})/.test(line)) {
      if (Object.keys(current).length) { groups.push(current); current = {}; }
      continue;
    }
    const m = matchKey(line);
    if (m) {
      if (current[m.field] && (m.field === 'customer' || m.field === 'product')) {
        groups.push(current);
        current = {};
      }
      current[m.field] = m.value;
    } else if (line && /1\d{10}/.test(line) && !current.phone) {
      current.phone = line.match(/1\d{10}/)[0];
    }
  }
  if (Object.keys(current).length) groups.push(current);
  return groups;
}

function exportExcel() {
  if (orders.length === 0) {
    showToast('没有可导出的数据', 'error');
    return;
  }
  const header = ['订单号', '客户姓名', '联系电话', '商品名称', '数量', '单价', '金额', '收货地址', '下单日期', '状态', '备注'];
  const rows = orders.map((o) => {
    const qty = Number(o.qty) || 0;
    const price = Number(o.price) || 0;
    return [o.orderNo || '', o.customer || '', o.phone || '', o.product || '', qty, price, +(qty * price).toFixed(2), o.address || '', o.date || '', o.status || '待处理', o.remark || ''];
  });

  const ws = XLSX.utils.aoa_to_sheet([header, ...rows]);
  ws['!cols'] = [
    { wch: 22 }, { wch: 12 }, { wch: 14 }, { wch: 24 },
    { wch: 6 }, { wch: 10 }, { wch: 12 }, { wch: 30 },
    { wch: 12 }, { wch: 8 }, { wch: 20 },
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, '订单');
  const d = new Date();
  const fname = `订单_${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}_${String(d.getHours()).padStart(2, '0')}${String(d.getMinutes()).padStart(2, '0')}.xlsx`;
  XLSX.writeFile(wb, fname);
  showToast(`已导出 ${orders.length} 条订单`, 'success');
}

function importExcel(file) {
  const reader = new FileReader();
  reader.onload = (e) => {
    try {
      const data = new Uint8Array(e.target.result);
      const wb = XLSX.read(data, { type: 'array' });
      const ws = wb.Sheets[wb.SheetNames[0]];
      const json = XLSX.utils.sheet_to_json(ws, { defval: '' });

      const keyMap = {
        '订单号': 'orderNo', '单号': 'orderNo',
        '客户姓名': 'customer', '客户': 'customer', '姓名': 'customer',
        '联系电话': 'phone', '电话': 'phone', '手机': 'phone',
        '商品名称': 'product', '商品': 'product', '品名': 'product',
        '数量': 'qty', '单价': 'price', '金额': 'amount',
        '收货地址': 'address', '地址': 'address',
        '下单日期': 'date', '日期': 'date',
        '状态': 'status', '备注': 'remark',
      };

      let added = 0;
      json.forEach((row) => {
        const o = {};
        Object.keys(row).forEach((k) => {
          const field = keyMap[String(k).trim()];
          if (field) o[field] = String(row[k]).trim();
        });
        if (!o.customer && !o.product) return;
        const order = {
          id: 'id_' + Date.now() + '_' + Math.floor(Math.random() * 1e6),
          orderNo: o.orderNo || genOrderNo(),
          customer: o.customer || '',
          phone: o.phone || '',
          product: o.product || '',
          qty: Number(o.qty) || 1,
          price: Number(o.price) || 0,
          address: o.address || '',
          date: o.date || todayStr(),
          status: o.status || '待处理',
          remark: o.remark || '',
        };
        orders.unshift(order);
        added++;
      });
      saveOrders();
      renderTable();
      showToast(`成功导入 ${added} 条订单`, 'success');
    } catch (err) {
      showToast('导入失败：' + err.message, 'error');
    }
  };
  reader.readAsArrayBuffer(file);
}

function init() {
  loadOrders();
  $('f-date').value = todayStr();
  renderTable();

  $('order-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const data = collectForm('f-');
    if (addOrder(data)) {
      showToast('添加成功', 'success');
      resetForm();
      renderTable();
    }
  });

  $('clear-form').addEventListener('click', resetForm);

  $('toggle-parse').addEventListener('click', () => {
    $('parse-panel').classList.toggle('hidden');
  });

  $('parse-btn').addEventListener('click', () => {
    const text = $('parse-text').value.trim();
    if (!text) { showToast('请粘贴文本', 'error'); return; }
    const results = parseText(text);
    if (results.length === 0) { showToast('未能解析出订单，请检查格式', 'error'); return; }
    let success = 0;
    results.forEach((r) => {
      const data = {
        orderNo: r.订单号 || genOrderNo(),
        customer: r.customer || '',
        phone: r.phone || '',
        product: r.product || '',
        qty: Number(r.qty) || 1,
        price: Number(r.price) || 0,
        address: r.address || '',
        date: r.date || todayStr(),
        status: r.status || '待处理',
        remark: r.remark || '',
      };
      if (data.customer && data.product) {
        const order = { id: 'id_' + Date.now() + '_' + Math.floor(Math.random() * 1e6), ...data };
        orders.unshift(order);
        success++;
      }
    });
    saveOrders();
    renderTable();
    if (success > 0) {
      showToast(`解析并添加 ${success} 条订单`, 'success');
      $('parse-text').value = '';
    } else {
      showToast('未能解析出有效订单', 'error');
    }
  });

  $('parse-clear').addEventListener('click', () => {
    $('parse-text').value = '';
  });

  ['search-input', 'filter-status', 'filter-date'].forEach((id) => {
    $(id).addEventListener('input', renderTable);
    $(id).addEventListener('change', renderTable);
  });

  $('export-btn').addEventListener('click', exportExcel);

  $('import-btn').addEventListener('click', () => {
    $('import-file').click();
  });

  $('import-file').addEventListener('change', (e) => {
    const f = e.target.files[0];
    if (f) importExcel(f);
    e.target.value = '';
  });

  $('clear-all-btn').addEventListener('click', () => {
    if (orders.length === 0) { showToast('暂无数据', 'info'); return; }
    if (confirm(`确定要清空全部 ${orders.length} 条订单吗？此操作不可恢复。`)) {
      orders = [];
      saveOrders();
      renderTable();
      showToast('已清空', 'success');
    }
  });

  $('modal-close').addEventListener('click', closeEditModal);
  $('modal-cancel').addEventListener('click', closeEditModal);
  $('edit-modal').addEventListener('click', (e) => {
    if (e.target.id === 'edit-modal') closeEditModal();
  });

  $('edit-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const idx = orders.findIndex((o) => o.id === editingId);
    if (idx === -1) return;
    const data = collectForm('e-');
    if (!data.customer || !data.product) {
      showToast('客户和商品名称必填', 'error');
      return;
    }
    orders[idx] = { ...orders[idx], ...data };
    saveOrders();
    renderTable();
    closeEditModal();
    showToast('保存成功', 'success');
  });
}

document.addEventListener('DOMContentLoaded', init);

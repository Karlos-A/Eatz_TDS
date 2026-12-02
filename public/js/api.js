(function () {
  const token = localStorage.getItem('eatz_token') || sessionStorage.getItem('eatz_token');
  let user = null;
  try { user = JSON.parse(localStorage.getItem('eatz_user') || sessionStorage.getItem('eatz_user') || 'null'); } catch (_) {}
  const $ = (id) => document.getElementById(id);
  const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#039;' }[c]));
  const id = (value) => value && typeof value === 'object' ? String(value._id || value.id || '') : String(value || '');
  const money = (value) => new Intl.NumberFormat('es-MX', { style:'currency', currency:'MXN' }).format(Number(value || 0));
  const date = (value) => value ? new Intl.DateTimeFormat('es-MX', { dateStyle:'medium', timeStyle:'short' }).format(new Date(value)) : '—';
  const shortDate = (value) => value ? new Intl.DateTimeFormat('es-MX', { dateStyle:'medium' }).format(new Date(value)) : '—';
  const badge = (status) => `<span class="status-badge status-${esc(status)}">${esc(status || '—')}</span>`;
  const hide = (element, hidden) => { if (element) element.hidden = hidden; };

  async function api(path, options = {}) {
    const headers = new Headers(options.headers || {});
    headers.set('Accept', 'application/json');
    if (options.body) headers.set('Content-Type', 'application/json');
    if (token) headers.set('Authorization', `Bearer ${token}`);
    const response = await fetch(path, { ...options, headers });
    const body = await response.json().catch(() => null);
    if (!response.ok) throw new Error(body?.error?.message || body?.message || 'No fue posible continuar.');
    return body;
  }
  window.eatzApi = { api, token, user };

  function setAlert(idName, message, isError = false) {
    const element = $(idName);
    if (!element) return;
    element.textContent = message;
    element.hidden = false;
    element.classList.toggle('alert-error', isError);
  }
  function clearAlert(idName) {
    const element = $(idName);
    if (element) { element.textContent = ''; element.hidden = true; }
  }

  function setupNavbar() {
    const toggle = $('navbarToggle');
    const menu = $('navbarMenu');
    toggle?.addEventListener('click', () => {
      const active = menu.classList.toggle('is-active');
      toggle.setAttribute('aria-expanded', String(active));
    });
    document.querySelectorAll('.navbar__link').forEach((link) => {
      if (link.getAttribute('href') === location.pathname) {
        link.classList.add('is-active');
        link.setAttribute('aria-current', 'page');
      }
    });
    document.querySelectorAll('.navbar__link[href="/"]').forEach((link) => link.addEventListener('click', () => {
      ['eatz_token','eatz_user','eatz_remembered_email'].forEach((key) => localStorage.removeItem(key));
      ['eatz_token','eatz_user'].forEach((key) => sessionStorage.removeItem(key));
    }));
  }

  function guard() {
    const path = location.pathname;
    if (!token && ['/home','/mis-pedidos','/my-orders','/restaurant-dashboard','/menu-management','/subscription','/notifications','/analytics','/admin/'].some((item) => path.startsWith(item))) {
      location.replace('/login');
      return true;
    }
    if (path.startsWith('/admin') && user?.role !== 'admin') { location.replace('/restaurants'); return true; }
    if (['/restaurant-dashboard','/menu-management','/subscription','/notifications','/analytics'].includes(path) && user?.role !== 'client') {
      location.replace('/restaurants');
      return true;
    }
    return false;
  }

  async function restaurants() {
    if (!$('restaurantsGrid')) return;
    let items = [];
    async function load() {
      hide($('restaurantsLoading'), false);
      clearAlert('restaurantsAlert');
      try {
        const params = new URLSearchParams();
        if ($('searchRestaurantInput')?.value.trim()) params.set('search', $('searchRestaurantInput').value.trim());
        if ($('categoryFilterSelect')?.value) params.set('category', $('categoryFilterSelect').value);
        items = (await api(`/api/restaurants?${params}`)).data || [];
        $('restaurantsGrid').innerHTML = items.map((restaurant) => `
          <article class="card restaurant-card">
            <div class="card-header"><h3>${esc(restaurant.name)}</h3>${restaurant.category ? `<span class="tag">${esc(restaurant.category)}</span>` : ''}</div>
            <p class="card-description">${esc(restaurant.description || 'Comida preparada con gusto.')}</p>
            <ul class="card-meta">${restaurant.address ? `<li><strong>Dirección:</strong> ${esc(restaurant.address)}</li>` : ''}${restaurant.phone ? `<li><strong>Teléfono:</strong> ${esc(restaurant.phone)}</li>` : ''}</ul>
            <div class="card-actions"><a href="/restaurant-menu?id=${encodeURIComponent(id(restaurant))}" class="btn btn-primary btn-block">Ver menú y pedir</a></div>
          </article>`).join('');
        hide($('restaurantsEmptyState'), items.length > 0);
        const category = $('categoryFilterSelect');
        if (category && !category.dataset.loaded) {
          [...new Set(items.map((item) => item.category).filter(Boolean))].sort().forEach((name) => category.add(new Option(name, name)));
          category.dataset.loaded = 'true';
        }
      } catch (error) { setAlert('restaurantsAlert', error.message, true); }
      finally { hide($('restaurantsLoading'), true); }
    }
    $('searchRestaurantInput')?.addEventListener('input', () => { clearTimeout($('searchRestaurantInput')._timer); $('searchRestaurantInput')._timer = setTimeout(load, 250); });
    $('categoryFilterSelect')?.addEventListener('change', load);
    await load();
  }

  async function menuPage() {
    if (!$('menuItemsList')) return;
    const restaurantId = new URLSearchParams(location.search).get('id');
    const cart = new Map();
    let items = [];
    if (!restaurantId) { setAlert('menuPageAlert', 'Selecciona un restaurante desde el catálogo.', true); hide($('menuItemsLoading'), true); return; }

    function renderCart() {
      const entries = [...cart.entries()];
      hide($('cartEmptyMessage'), entries.length > 0);
      hide($('cartItemsList'), entries.length === 0);
      $('btnSubmitOrder').disabled = entries.length === 0;
      let total = 0;
      $('cartItemsList').innerHTML = entries.map(([itemId, entry]) => {
        total += entry.item.price * entry.quantity;
        return `<li class="cart-item-row"><strong>${esc(entry.item.name)}</strong><div class="cart-quantity">
          <button type="button" data-minus="${esc(itemId)}">−</button><span>${entry.quantity}</span>
          <button type="button" data-plus="${esc(itemId)}">+</button></div></li>`;
      }).join('');
      $('cartEstimatedTotal').textContent = money(total);
    }
    $('cartItemsList')?.addEventListener('click', (event) => {
      const plus = event.target.closest('[data-plus]');
      const minus = event.target.closest('[data-minus]');
      const itemId = plus?.dataset.plus || minus?.dataset.minus;
      const entry = itemId && cart.get(itemId);
      if (!entry) return;
      if (plus) entry.quantity++;
      if (minus) { entry.quantity--; if (entry.quantity <= 0) cart.delete(itemId); }
      renderCart();
    });
    try {
      const [restaurantResult, menuResult] = await Promise.all([
        api(`/api/restaurants/${restaurantId}`),
        api(`/api/menu-items/restaurant/${restaurantId}?limit=100`)
      ]);
      const restaurant = restaurantResult.data;
      items = (menuResult.data || []).filter((item) => item.available);
      $('restaurantName').textContent = restaurant.name;
      $('restaurantCategory').textContent = restaurant.category || 'Restaurante';
      $('restaurantDescription').textContent = restaurant.description || '';
      $('restaurantAddress').textContent = restaurant.address || '';
      $('restaurantPhone').textContent = restaurant.phone || '';
      function render(query = '') {
        const normalized = query.toLowerCase();
        const filtered = items.filter((item) => `${item.name} ${item.category || ''} ${item.description || ''}`.toLowerCase().includes(normalized));
        $('menuItemsList').innerHTML = filtered.map((item) =>
          `<article class="card menu-item-card"><h4>${esc(item.name)}</h4>${item.category ? `<span class="tag-sm">${esc(item.category)}</span>` : ''}
          <p>${esc(item.description || 'Platillo disponible.')}</p><strong>${money(item.price)}</strong>
          <button type="button" class="btn btn-primary btn-sm" data-add="${esc(id(item))}">Agregar</button></article>`).join('');
        hide($('menuItemsEmpty'), filtered.length > 0);
      }
      render();
      $('searchDishInput')?.addEventListener('input', (event) => render(event.target.value));
      $('menuItemsList').addEventListener('click', (event) => {
        const button = event.target.closest('[data-add]');
        if (!button) return;
        if (!token) { location.href = '/login'; return; }
        const item = items.find((candidate) => id(candidate) === button.dataset.add);
        if (!item) return;
        const entry = cart.get(id(item));
        if (entry) entry.quantity++; else cart.set(id(item), { item, quantity:1 });
        renderCart();
      });
      renderCart();
    } catch (error) { setAlert('menuPageAlert', error.message, true); }
    finally { hide($('menuItemsLoading'), true); }

    $('createOrderForm')?.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (!token) { location.href = '/login'; return; }
      const address = $('deliveryAddress').value.trim();
      if (!address) { setAlert('menuPageAlert', 'Ingresa una dirección de entrega.', true); return; }
      const button = $('btnSubmitOrder');
      button.disabled = true;
      try {
        await api('/api/orders', { method:'POST', body:JSON.stringify({
          restaurantId, deliveryAddress:address, paymentMethod:$('paymentMethod').value,
          items:[...cart.entries()].map(([menuItemId, entry]) => ({ menuItemId, quantity:entry.quantity }))
        }) });
        cart.clear(); renderCart();
        setAlert('menuPageAlert', 'Pedido creado correctamente.');
        setTimeout(() => location.href = '/mis-pedidos', 700);
      } catch (error) { setAlert('menuPageAlert', error.message, true); button.disabled = false; }
    });
  }

  async function myOrdersPage() {
    if (!$('myOrdersList')) return;
    const notifications = $('userNotificationsList');
    const notificationsEmpty = $('userNotificationsEmpty');

    function notificationKey(order) {
      return `eatz_notification_${id(order)}_${order.status}`;
    }

    function renderNotifications(orders) {
      const statusText = {
        pending: 'Tu pedido fue recibido y está pendiente.',
        preparing: 'Tu pedido está en preparación.',
        ready: 'Tu pedido está listo.',
        delivered: 'Tu pedido fue entregado.',
        cancelled: 'Tu pedido fue cancelado.'
      };
      const unread = orders
        .filter((order) => statusText[order.status])
        .filter((order) => localStorage.getItem(notificationKey(order)) !== 'read');

      if (!notifications) return;
      notifications.innerHTML = unread.map((order) =>
        `<li>
          <strong>Pedido #${esc(id(order).slice(-6).toUpperCase())}</strong>
          <p>${esc(statusText[order.status])}</p>
          <span class="notif-date">${date(order.updatedAt || order.createdAt)}</span>
        </li>`
      ).join('');
      notifications.hidden = unread.length === 0;
      if (notificationsEmpty) notificationsEmpty.hidden = unread.length > 0;
    }

    async function load() {
      hide($('myOrdersLoading'), false);
      try {
        const result = await api('/api/orders/my-orders?limit=100');
        const orders = result.data || [];
        renderNotifications(orders);
        const status = $('orderStatusFilter')?.value || '';
        const filtered = orders.filter((order) => !status || order.status === status);
        $('myOrdersList').innerHTML = filtered.map((order) =>
          `<article class="card order-card"><div class="order-header"><div><strong>Pedido #${esc(id(order).slice(-6).toUpperCase())}</strong><span class="order-date">${date(order.createdAt)}</span></div>${badge(order.status)}</div>
          <p>Restaurante: <strong>${esc(order.restaurantId?.name || 'Restaurante')}</strong></p>
          <ul class="order-items-breakdown">${(order.items || []).map((item) => `<li>${item.quantity}× ${esc(item.name)} — ${money(item.subtotal)}</li>`).join('')}</ul>
          <div class="order-footer"><span>Entrega: ${esc(order.deliveryAddress)} · ${esc(order.paymentMethod)}</span><strong>${money(order.total)}</strong></div>
          ${order.status === 'pending' ? `<div class="card-actions"><button type="button" class="btn btn-outline btn-sm" data-cancel="${esc(id(order))}">Cancelar pedido</button></div>` : ''}</article>`).join('');
        hide($('myOrdersEmpty'), filtered.length > 0);
      } catch (error) { setAlert('myOrdersAlert', error.message, true); }
      finally { hide($('myOrdersLoading'), true); }
    }
    $('orderStatusFilter')?.addEventListener('change', load);
    $('btnRefreshOrders')?.addEventListener('click', load);
    $('btnMarkNotificationsRead')?.addEventListener('click', async () => {
      try {
        const result = await api('/api/orders/my-orders?limit=100');
        for (const order of result.data || []) {
          localStorage.setItem(notificationKey(order), 'read');
        }
        renderNotifications(result.data || []);
      } catch (error) {
        setAlert('myOrdersAlert', error.message, true);
      }
    });
    $('myOrdersList').addEventListener('click', async (event) => {
      const button = event.target.closest('[data-cancel]');
      if (!button) return;
      button.disabled = true;
      try { await api(`/api/orders/${button.dataset.cancel}/cancel`, { method:'PATCH' }); await load(); }
      catch (error) { setAlert('myOrdersAlert', error.message, true); button.disabled = false; }
    });
    await load();
  }

  async function dashboardPage() {
    if (!$('restaurantProfileForm')) return;
    let restaurant = null;
    let orders = [];
    async function loadOrders() {
      if (!restaurant) return;
      hide($('incomingOrdersLoading'), false);
      try {
        orders = (await api(`/api/orders/restaurant/${id(restaurant)}?limit=100`)).data || [];
        const status = $('incomingOrderStatusFilter')?.value || '';
        const filtered = orders.filter((order) => !status || order.status === status);
        $('incomingOrdersList').innerHTML = filtered.map((order) =>
          `<article class="card order-card"><div class="order-header"><div><strong>Pedido #${esc(id(order).slice(-6).toUpperCase())}</strong><span class="order-date">${date(order.createdAt)}</span></div>${badge(order.status)}</div>
          <p>Cliente: <strong>${esc(order.customerId?.name || 'Cliente')}</strong></p>
          <ul class="order-items-breakdown">${(order.items || []).map((item) => `<li>${item.quantity}× ${esc(item.name)} — ${money(item.subtotal)}</li>`).join('')}</ul>
          <div class="order-footer"><span>Entrega: ${esc(order.deliveryAddress)} · ${esc(order.paymentMethod)}</span><strong>${money(order.total)}</strong></div>
          <div class="card-actions"><select class="order-status-select" data-order-status="${esc(id(order))}">
          ${['pending','preparing','ready','delivered','cancelled'].map((value) => `<option value="${value}" ${order.status === value ? 'selected':''}>${value}</option>`).join('')}</select></div></article>`).join('');
        hide($('incomingOrdersEmpty'), filtered.length > 0);

        const recent = orders.filter((order) => order.status === 'pending').slice(0, 5);
        const notificationList = $('clientNotificationsList');
        const notificationEmpty = $('clientNotificationsEmpty');
        if (notificationList) {
          notificationList.innerHTML = recent.map((order) =>
            `<li><strong>Nuevo pedido #${esc(id(order).slice(-6).toUpperCase())}</strong>
            <p>Recibiste un pedido por ${money(order.total)}.</p>
            <span class="notif-date">${date(order.createdAt)}</span></li>`
          ).join('');
          notificationList.hidden = recent.length === 0;
          if (notificationEmpty) notificationEmpty.hidden = recent.length > 0;
        }
      } catch (error) { setAlert('dashboardAlert', error.message, true); }
      finally { hide($('incomingOrdersLoading'), true); }
    }
    try {
      restaurant = ((await api('/api/restaurants/mine?limit=100')).data || []).find(Boolean) || null;
      if (restaurant) {
        $('restaurantId').value = id(restaurant);
        $('restName').value = restaurant.name || '';
        $('restCategory').value = restaurant.category || '';
        $('restPhone').value = restaurant.phone || '';
        $('restAddress').value = restaurant.address || '';
        $('restDescription').value = restaurant.description || '';
        await loadOrders();
      }
      try {
        const subscriptionResult = await api('/api/subscriptions/me');
        const subscription = subscriptionResult.data?.subscription;
        const badgeElement = $('restaurantSubscriptionStatusBadge');
        if (badgeElement) {
          if (subscription?.status === 'active') {
            badgeElement.textContent = `Activa · ${subscriptionResult.data?.remainingDays || 0} días`;
            badgeElement.className = 'status-badge status-active';
          } else {
            badgeElement.textContent = 'Suscripción vencida';
            badgeElement.className = 'status-badge status-expired';
          }
        }
      } catch (_) {
        const badgeElement = $('restaurantSubscriptionStatusBadge');
        if (badgeElement) {
          badgeElement.textContent = 'Sin suscripción';
          badgeElement.className = 'status-badge status-inactive';
        }
      }
    } catch (error) { setAlert('dashboardAlert', error.message, true); }
    $('restaurantProfileForm').addEventListener('submit', async (event) => {
      event.preventDefault();
      const payload = { name:$('restName').value.trim(), category:$('restCategory').value.trim(), phone:$('restPhone').value.trim(),
        address:$('restAddress').value.trim(), description:$('restDescription').value.trim() };
      const button = $('btnSaveRestaurant'); button.disabled = true;
      try {
        const result = restaurant
          ? await api(`/api/restaurants/${id(restaurant)}`, { method:'PUT', body:JSON.stringify(payload) })
          : await api('/api/restaurants', { method:'POST', body:JSON.stringify(payload) });
        restaurant = result.data;
        setAlert('dashboardAlert', 'Perfil comercial guardado correctamente.');
        await loadOrders();
      } catch (error) { setAlert('dashboardAlert', error.message, true); }
      finally { button.disabled = false; }
    });
    $('incomingOrderStatusFilter')?.addEventListener('change', loadOrders);
    $('btnRefreshIncomingOrders')?.addEventListener('click', loadOrders);
    $('btnClearClientNotifs')?.addEventListener('click', () => {
      if ($('clientNotificationsList')) $('clientNotificationsList').hidden = true;
      if ($('clientNotificationsEmpty')) $('clientNotificationsEmpty').hidden = false;
    });
    $('incomingOrdersList')?.addEventListener('change', async (event) => {
      const select = event.target.closest('[data-order-status]');
      if (!select) return;
      try {
        await api(`/api/orders/${select.dataset.orderStatus}/status`, { method:'PATCH', body:JSON.stringify({ status:select.value }) });
        await loadOrders();
      } catch (error) { setAlert('dashboardAlert', error.message, true); }
    });
  }

  async function menuManagementPage() {
    if (!$('dishForm')) return;
    let restaurant = null;
    let dishes = [];
    async function loadDishes() {
      if (!restaurant) return;
      try {
        dishes = (await api(`/api/menu-items/restaurant/${id(restaurant)}?limit=100`)).data || [];
        render();
      } catch (error) { setAlert('menuMgmtAlert', error.message, true); }
    }
    function render() {
      const query = ($('filterManagedDishesInput')?.value || '').toLowerCase();
      const filtered = dishes.filter((dish) => `${dish.name} ${dish.category || ''}`.toLowerCase().includes(query));
      $('managedDishesTbody').innerHTML = filtered.map((dish) =>
        `<tr><td><strong>${esc(dish.name)}</strong></td><td>${esc(dish.category || '—')}</td><td>${money(dish.price)}</td>
        <td>${badge(dish.available ? 'Disponible':'Agotado')}</td>
        <td><button type="button" class="btn btn-outline btn-sm" data-edit="${esc(id(dish))}">Editar</button>
        <button type="button" class="btn btn-danger btn-sm" data-delete="${esc(id(dish))}">Eliminar</button></td></tr>`).join('');
      hide($('managedDishesEmpty'), filtered.length > 0);
    }
    try {
      restaurant = ((await api('/api/restaurants/mine?limit=100')).data || []).find(Boolean) || null;
      if (!restaurant) setAlert('menuMgmtAlert', 'Primero registra tu restaurante en el panel principal.', true);
      else await loadDishes();
    } catch (error) { setAlert('menuMgmtAlert', error.message, true); }
    $('filterManagedDishesInput')?.addEventListener('input', render);
    $('btnResetDishForm')?.addEventListener('click', () => { $('dishForm').reset(); $('dishId').value = ''; $('dishAvailable').checked = true; });
    $('dishForm').addEventListener('submit', async (event) => {
      event.preventDefault();
      const dishId = $('dishId').value;
      const button = $('btnSaveDish'); button.disabled = true;
      try {
        if (dishId) {
          await api(`/api/menu-items/${dishId}`, { method:'PUT', body:JSON.stringify({
            name:$('dishName').value.trim(), category:$('dishCategory').value.trim(), description:$('dishDescription').value.trim(),
            price:Number($('dishPrice').value), available:$('dishAvailable').checked
          }) });
        } else {
          await api('/api/menu-items', { method:'POST', body:JSON.stringify({
            restaurantId:id(restaurant), name:$('dishName').value.trim(), category:$('dishCategory').value.trim(),
            description:$('dishDescription').value.trim(), price:Number($('dishPrice').value)
          }) });
        }
        $('dishForm').reset(); $('dishId').value = ''; $('dishAvailable').checked = true;
        setAlert('menuMgmtAlert', 'Platillo guardado correctamente.');
        await loadDishes();
      } catch (error) { setAlert('menuMgmtAlert', error.message, true); }
      finally { button.disabled = false; }
    });
    $('managedDishesTbody').addEventListener('click', async (event) => {
      const edit = event.target.closest('[data-edit]');
      const remove = event.target.closest('[data-delete]');
      if (edit) {
        const dish = dishes.find((item) => id(item) === edit.dataset.edit);
        if (!dish) return;
        $('dishId').value = id(dish); $('dishName').value = dish.name || ''; $('dishCategory').value = dish.category || '';
        $('dishPrice').value = dish.price || 0; $('dishDescription').value = dish.description || ''; $('dishAvailable').checked = dish.available !== false;
      }
      if (remove && confirm('¿Eliminar este platillo definitivamente?')) {
        try { await api(`/api/menu-items/${remove.dataset.delete}`, { method:'DELETE' }); await loadDishes(); }
        catch (error) { setAlert('menuMgmtAlert', error.message, true); }
      }
    });
  }

  async function subscriptionPage() {
    if (!$('subscribePlanForm')) return;
    async function load() {
      try {
        const result = await api('/api/subscriptions/me');
        const sub = result.data?.subscription;
        $('subPlanName').textContent = sub?.plan === 'free_trial' ? 'Prueba gratuita' : sub?.plan || '—';
        $('subRemainingDays').textContent = `${result.data?.remainingDays || 0} días`;
        $('subStartDate').textContent = shortDate(sub?.startDate);
        $('subEndDate').textContent = shortDate(sub?.endDate);
        $('currentSubBadge').textContent = sub?.status || '—';
      } catch (error) { setAlert('subscriptionAlert', error.message, true); }
    }
    $('subscribePlanForm').addEventListener('submit', async (event) => {
      event.preventDefault();
      const map = {'1_month':'monthly','6_months':'semiannual','12_months':'annual'};
      const button = $('btnSubscribeSubmit'); button.disabled = true;
      try {
        await api('/api/subscriptions', { method:'POST', body:JSON.stringify({
          plan:map[$('subscribePlanForm').elements.plan.value], paymentMethod:$('subPaymentMethod').value === 'card' ? 'card':'transfer'
        }) });
        await api('/api/subscriptions/confirm-payment', { method:'POST', body:JSON.stringify({ status:'paid' }) });
        setAlert('subscriptionAlert', 'Suscripción activada correctamente.');
        await load();
      } catch (error) { setAlert('subscriptionAlert', error.message, true); }
      finally { button.disabled = false; }
    });
    await load();
  }

  async function adminClientsPage() {
    if (!$('adminClientsTbody')) return;
    let page = 1;
    async function load() {
      hide($('adminClientsLoading'), false);
      try {
        const params = new URLSearchParams({ page:String(page), limit:'20' });
        if ($('clientStatusFilter')?.value) params.set('status', $('clientStatusFilter').value);
        const result = await api(`/api/admin/clients?${params}`);
        $('adminClientsTbody').innerHTML = (result.data || []).map((client) =>
          `<tr><td><strong>${esc(client.name)}</strong></td><td>${esc(client.email)}</td><td>${badge(client.isActive?'active':'inactive')}</td>
          <td>Free trial / Plan comercial</td><td><button type="button" class="btn btn-sm ${client.isActive?'btn-danger':'btn-primary'}"
          data-toggle="${esc(id(client))}" data-active="${client.isActive}">${client.isActive?'Suspender':'Activar'}</button></td></tr>`).join('');
        hide($('adminClientsEmpty'), (result.data || []).length > 0);
        $('clientsPageIndicator').textContent = `Página ${result.pagination?.page || page}`;
        $('btnPrevClientsPage').disabled = page <= 1;
        $('btnNextClientsPage').disabled = page >= (result.pagination?.pages || 1);
      } catch (error) { setAlert('adminClientsAlert', error.message, true); }
      finally { hide($('adminClientsLoading'), true); }
    }
    $('createClientForm')?.addEventListener('submit', async (event) => {
      event.preventDefault();
      const button = $('btnCreateClient'); button.disabled = true;
      try {
        await api('/api/admin/clients', { method:'POST', body:JSON.stringify({
          name:$('clientName').value.trim(), email:$('clientEmail').value.trim().toLowerCase(), password:$('clientPassword').value
        }) });
        event.currentTarget.reset(); setAlert('adminClientsAlert', 'Cliente creado y prueba gratuita activada.'); await load();
      } catch (error) { setAlert('adminClientsAlert', error.message, true); }
      finally { button.disabled = false; }
    });
    $('adminClientsTbody').addEventListener('click', async (event) => {
      const button = event.target.closest('[data-toggle]');
      if (!button) return;
      try {
        await api(`/api/admin/clients/${button.dataset.toggle}/status`, { method:'PATCH', body:JSON.stringify({ isActive:button.dataset.active !== 'true' }) });
        await load();
      } catch (error) { setAlert('adminClientsAlert', error.message, true); }
    });
    $('clientStatusFilter')?.addEventListener('change', () => { page = 1; load(); });
    $('btnRefreshClients')?.addEventListener('click', load);
    $('btnPrevClientsPage')?.addEventListener('click', () => { if (page > 1) { page--; load(); } });
    $('btnNextClientsPage')?.addEventListener('click', () => { page++; load(); });
    await load();
  }

  async function adminSubscriptionsPage() {
    if (!$('adminSubsTbody')) return;
    let page = 1;
    async function load() {
      hide($('adminSubsLoading'), false);
      try {
        const params = new URLSearchParams({ page:String(page), limit:'20' });
        if ($('auditStatusFilter')?.value) params.set('status', $('auditStatusFilter').value === 'trial' ? 'active' : $('auditStatusFilter').value);
        if ($('auditPlanFilter')?.value) {
          const map = {'1_month':'monthly','6_months':'semiannual','12_months':'annual'};
          params.set('plan', map[$('auditPlanFilter').value] || $('auditPlanFilter').value);
        }
        const result = await api(`/api/subscriptions?${params}`);
        $('adminSubsTbody').innerHTML = (result.data || []).map((sub) =>
          `<tr><td><strong>${esc(sub.ownerId?.name || 'Cliente')}</strong><br><small>${esc(sub.ownerId?.email || '')}</small></td>
          <td>${esc(sub.plan || '—')}</td><td>${badge(sub.status)}</td><td>${shortDate(sub.startDate)}</td><td>${shortDate(sub.endDate)}</td></tr>`).join('');
        hide($('adminSubsEmpty'), (result.data || []).length > 0);
        $('subsPageIndicator').textContent = `Página ${result.pagination?.page || page}`;
      } catch (error) { setAlert('adminSubsAlert', error.message, true); }
      finally { hide($('adminSubsLoading'), true); }
    }
    $('auditSubsFilterForm')?.addEventListener('submit', (event) => { event.preventDefault(); page = 1; load(); });
    $('btnVerifyExpirations')?.addEventListener('click', async (event) => {
      try {
        const result = await api('/api/subscriptions/verify-expirations', { method:'POST' });
        $('expirationReportCard').hidden = false;
        $('expirationReportOutput').textContent = JSON.stringify(result.data || result, null, 2);
        await load();
      } catch (error) { setAlert('adminSubsAlert', error.message, true); }
    });
    await load();
  }

  async function analyticsPage() {
    if (!$('analyticsFilterForm')) return;
    async function load() {
      hide($('analyticsLoading'), false);
      try {
        const restaurant = ((await api('/api/restaurants/mine?limit=100')).data || []).find(Boolean);
        if (!restaurant) throw new Error('Primero registra tu restaurante.');
        const orders = (await api(`/api/orders/restaurant/${id(restaurant)}?limit=100`)).data || [];
        let revenue = 0;
        const dishes = new Map();
        orders.forEach((order) => {
          revenue += Number(order.total || 0);
          (order.items || []).forEach((item) => {
            const current = dishes.get(item.name) || { units:0, revenue:0 };
            current.units += Number(item.quantity || 0);
            current.revenue += Number(item.subtotal || 0);
            dishes.set(item.name, current);
          });
        });
        const rows = [...dishes.entries()].sort((a,b) => b[1].revenue - a[1].revenue);
        $('kpiRevenue').textContent = money(revenue);
        $('kpiOrdersCount').textContent = String(orders.length);
        $('kpiAvgTicket').textContent = money(orders.length ? revenue / orders.length : 0);
        $('kpiTopDish').textContent = rows[0]?.[0] || '—';
        $('topDishesTbody').innerHTML = rows.map(([name, values]) =>
          `<tr><td>${esc(name)}</td><td>${values.units}</td><td>${money(values.revenue)}</td><td>${revenue ? Math.round(values.revenue/revenue*100):0}%</td></tr>`).join('');
        hide($('analyticsEmpty'), rows.length > 0);
      } catch (error) { setAlert('analyticsAlert', error.message, true); }
      finally { hide($('analyticsLoading'), true); }
    }
    $('analyticsFilterForm').addEventListener('submit', (event) => { event.preventDefault(); load(); });
    $('btnExportCsv')?.addEventListener('click', () => {
      const rows = [['Platillo','Unidades','Ingresos']];
      document.querySelectorAll('#topDishesTbody tr').forEach((row) => rows.push([...row.querySelectorAll('td')].slice(0,3).map((cell) => cell.textContent)));
      const csv = rows.map((row) => row.map((value) => `"${String(value).replace(/"/g,'""')}"`).join(',')).join('\n');
      const link = document.createElement('a');
      link.href = URL.createObjectURL(new Blob([csv], { type:'text/csv;charset=utf-8' }));
      link.download = 'eatz-analytics.csv'; link.click(); URL.revokeObjectURL(link.href);
    });
    $('btnExportPdf')?.addEventListener('click', () => window.print());
    await load();
  }

  async function notificationsPage() {
    if (!$('clientNotifsFullList')) return;
    let notifications = [];

    function notificationKey(notification) {
      return `eatz_client_notification_${notification.key}`;
    }

    async function load() {
      hide($('clientNotifsLoading'), false);
      clearAlert('clientNotifsAlert');
      try {
        const restaurant = ((await api('/api/restaurants/mine?limit=100')).data || []).find(Boolean);
        if (!restaurant) throw new Error('Aún no tienes un restaurante registrado.');
        const orders = (await api(`/api/orders/restaurant/${id(restaurant)}?limit=100`)).data || [];
        notifications = [];

        for (const order of orders) {
          if (order.status === 'pending') {
            notifications.push({
              key: `order_${id(order)}_${order.status}`,
              type: 'new_order',
              title: `Nuevo pedido #${id(order).slice(-6).toUpperCase()}`,
              message: `Recibiste un pedido por ${money(order.total)}.`,
              date: order.createdAt,
              link: '/restaurant-dashboard'
            });
          }
        }

        try {
          const subscriptionResult = await api('/api/subscriptions/me');
          const subscription = subscriptionResult.data?.subscription;
          const remainingDays = Number(subscriptionResult.data?.remainingDays || 0);
          if (subscription?.status === 'expired') {
            notifications.push({
              key: `subscription_expired_${subscription._id || id(subscription)}`,
              type: 'subscription_expired',
              title: 'Plan vencido',
              message: 'Tu suscripción venció. Renueva el plan para operar.',
              date: subscription.endDate,
              link: '/subscription'
            });
          } else if (subscription?.status === 'active' && remainingDays <= 7) {
            notifications.push({
              key: `subscription_expiring_${subscription._id || id(subscription)}_${remainingDays}`,
              type: 'subscription_expiring',
              title: 'Suscripción por vencer',
              message: `Tu plan vence en ${remainingDays} días.`,
              date: subscription.endDate,
              link: '/subscription'
            });
          }
        } catch (_) {}
        render();
      } catch (error) { setAlert('clientNotifsAlert', error.message, true); }
      finally { hide($('clientNotifsLoading'), true); }
    }

    function render() {
      const type = $('notifTypeFilter')?.value || '';
      const readStatus = $('notifReadFilter')?.value || '';
      const filtered = notifications
        .filter((notification) => !type || notification.type === type)
        .filter((notification) => {
          if (!readStatus) return true;
          const isRead = localStorage.getItem(notificationKey(notification)) === 'read';
          return readStatus === 'read' ? isRead : !isRead;
        });

      $('clientNotifsFullList').innerHTML = filtered.map((notification) => {
        const isRead = localStorage.getItem(notificationKey(notification)) === 'read';
        return `<li class="card notification-item ${isRead ? '' : 'unread'}" data-notification="${esc(notification.key)}" style="padding:16px">
          <div class="notif-header"><span class="tag">${esc(notification.type)}</span><span class="notif-date">${date(notification.date)}</span></div>
          <p class="notif-message"><strong>${esc(notification.title)}</strong><br>${esc(notification.message)}</p>
          <div class="notif-actions"><a href="${esc(notification.link)}" class="btn btn-outline btn-sm">Ver detalle</a></div>
        </li>`;
      }).join('');
      $('clientNotifsFullList').hidden = filtered.length === 0;
      $('clientNotifsEmpty').hidden = filtered.length > 0;
      $('clientNotifsCounter').textContent = `${filtered.length} avisos`;
    }

    $('clientNotifsFilterForm')?.addEventListener('submit', (event) => { event.preventDefault(); load(); });
    $('notifReadFilter')?.addEventListener('change', render);
    $('btnMarkAllClientNotifsRead')?.addEventListener('click', () => {
      notifications.forEach((notification) => localStorage.setItem(notificationKey(notification), 'read'));
      render();
    });
    $('btnClearAllClientNotifs')?.addEventListener('click', () => {
      notifications.forEach((notification) => localStorage.setItem(notificationKey(notification), 'cleared'));
      notifications = [];
      render();
    });
    await load();
  }

  function homePage() {
    const main = document.querySelector('.page-main');
    if (!main || !location.pathname.startsWith('/home')) return;
    main.classList.add('home-dashboard');
    if (!main.querySelector('.home-actions')) {
      main.insertAdjacentHTML('beforeend', `<div class="home-actions"><a href="/restaurants">Explorar restaurantes</a><a href="/mis-pedidos">Mis pedidos</a>
      ${user?.role === 'client' ? '<a href="/restaurant-dashboard">Panel del restaurante</a>' : user?.role === 'admin' ? '<a href="/admin/clients">Administración</a>' : '<a href="/restaurants">Descubrir menú</a>'}</div>`);
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    if (guard()) return;
    setupNavbar();
    homePage();
    restaurants();
    menuPage();
    myOrdersPage();
    dashboardPage();
    menuManagementPage();
    subscriptionPage();
    adminClientsPage();
    adminSubscriptionsPage();
    analyticsPage();
    notificationsPage();
  });
})();

(function () {
  async function init() {
    const e = window.eatz;
    if (!e.$('restaurantProfileForm')) return;
    let restaurant = null;

    async function loadOrders() {
      if (!restaurant) return;
      e.hide(e.$('incomingOrdersLoading'), false);
      try {
        const result = await e.api(`/api/orders/restaurant/${e.id(restaurant)}?limit=100`);
        const orders = result.data || [];
        const status = e.$('incomingOrderStatusFilter')?.value || '';
        const filtered = orders.filter((order) => !status || order.status === status);
        e.$('incomingOrdersList').innerHTML = filtered.map((order) =>
          `<article class="card order-card">
            <div class="order-header"><div><strong>Pedido #${e.esc(e.id(order).slice(-6).toUpperCase())}</strong><span class="order-date">${e.date(order.createdAt)}</span></div>${e.badge(order.status)}</div>
            <p>Cliente: <strong>${e.esc(order.customerId?.name || 'Cliente')}</strong></p>
            <ul class="order-items-breakdown">${(order.items || []).map((item) => `<li>${item.quantity}× ${e.esc(item.name)} — ${e.money(item.subtotal)}</li>`).join('')}</ul>
            <div class="order-footer"><span>Entrega: ${e.esc(order.deliveryAddress)} · ${e.esc(order.paymentMethod)}</span><strong>${e.money(order.total)}</strong></div>
            <div class="card-actions"><select class="order-status-select" data-order-status="${e.esc(e.id(order))}">
              ${['pending','preparing','ready','delivered','cancelled'].map((value) =>
                `<option value="${value}" ${order.status === value ? 'selected':''}>${value}</option>`).join('')}
            </select></div>
          </article>`
        ).join('');
        e.hide(e.$('incomingOrdersEmpty'), filtered.length > 0);

        const recent = orders.filter((order) => order.status === 'pending').slice(0, 5);
        e.$('clientNotificationsList').innerHTML = recent.map((order) =>
          `<li><strong>Nuevo pedido #${e.esc(e.id(order).slice(-6).toUpperCase())}</strong>
          <p>Recibiste un pedido por ${e.money(order.total)}.</p><span class="notif-date">${e.date(order.createdAt)}</span></li>`
        ).join('');
        e.$('clientNotificationsList').hidden = recent.length === 0;
        e.$('clientNotificationsEmpty').hidden = recent.length > 0;
      } catch (error) {
        e.setAlert('dashboardAlert', error.message, true);
      } finally {
        e.hide(e.$('incomingOrdersLoading'), true);
      }
    }

    try {
      restaurant = ((await e.api('/api/restaurants/mine?limit=100')).data || []).find(Boolean) || null;
      if (restaurant) {
        e.$('restaurantId').value = e.id(restaurant);
        e.$('restName').value = restaurant.name || '';
        e.$('restCategory').value = restaurant.category || '';
        e.$('restPhone').value = restaurant.phone || '';
        e.$('restAddress').value = restaurant.address || '';
        e.$('restDescription').value = restaurant.description || '';

        const preview = e.$('restImagePreview');
        if (preview && restaurant.imageUrl) {
          preview.src = restaurant.imageUrl;
          preview.hidden = false;
        }

        await loadOrders();
      }
      try {
        const result = await e.api('/api/subscriptions/me');
        const subscription = result.data?.subscription;
        const badgeElement = e.$('restaurantSubscriptionStatusBadge');
        if (badgeElement) {
          badgeElement.textContent = subscription?.status === 'active'
            ? `Activa · ${result.data.remainingDays || 0} días`
            : 'Suscripción vencida';
          badgeElement.className = `status-badge status-${subscription?.status || 'inactive'}`;
        }
      } catch (_) {}
    } catch (error) {
      e.setAlert('dashboardAlert', error.message, true);
    }

    e.$('restImage')?.addEventListener('change', (event) => {
      const file = event.target.files?.[0];
      const preview = e.$('restImagePreview');
      if (file && preview) {
        preview.src = URL.createObjectURL(file);
        preview.hidden = false;
      }
    });

    e.$('restaurantProfileForm').addEventListener('submit', async (event) => {
      event.preventDefault();
      const payload = {
        name: e.$('restName').value.trim(),
        category: e.$('restCategory').value.trim(),
        phone: e.$('restPhone').value.trim(),
        address: e.$('restAddress').value.trim(),
        description: e.$('restDescription').value.trim()
      };
      const button = e.$('btnSaveRestaurant');
      button.disabled = true;
      try {
        const result = restaurant
          ? await e.api(`/api/restaurants/${e.id(restaurant)}`, { method: 'PUT', body: JSON.stringify(payload) })
          : await e.api('/api/restaurants', { method: 'POST', body: JSON.stringify(payload) });
        restaurant = result.data;
        e.$('restaurantId').value = e.id(restaurant);

        const imageFile = e.$('restImage')?.files?.[0];
        if (imageFile) {
          const formData = new FormData();
          formData.append('image', imageFile);
          const imgResult = await e.api(`/api/restaurants/${e.id(restaurant)}/image`, {
            method: 'PATCH',
            body: formData
          });
          restaurant = imgResult.data;
          e.$('restImage').value = '';
          const preview = e.$('restImagePreview');
          if (preview && restaurant.imageUrl) {
            preview.src = restaurant.imageUrl;
            preview.hidden = false;
          }
        }

        e.setAlert('dashboardAlert', 'Perfil comercial guardado correctamente.');
        await loadOrders();
      } catch (error) {
        e.setAlert('dashboardAlert', error.message, true);
      } finally {
        button.disabled = false;
      }
    });

    e.$('incomingOrderStatusFilter')?.addEventListener('change', loadOrders);
    e.$('btnRefreshIncomingOrders')?.addEventListener('click', loadOrders);
    e.$('btnClearClientNotifs')?.addEventListener('click', () => {
      e.$('clientNotificationsList').hidden = true;
      e.$('clientNotificationsEmpty').hidden = false;
    });
    e.$('incomingOrdersList')?.addEventListener('change', async (event) => {
      const select = event.target.closest('[data-order-status]');
      if (!select) return;
      try {
        await e.api(`/api/orders/${select.dataset.orderStatus}/status`, {
          method: 'PATCH',
          body: JSON.stringify({ status: select.value })
        });
        await loadOrders();
      } catch (error) {
        e.setAlert('dashboardAlert', error.message, true);
      }
    });
  }
  document.addEventListener('DOMContentLoaded', init);
})();
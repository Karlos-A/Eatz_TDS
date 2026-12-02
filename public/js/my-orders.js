(function () {
  async function init() {
    const e = window.eatz;
    if (!e.$('myOrdersList')) return;

    const notificationKey = (order) => `eatz_notification_${e.id(order)}_${order.status}`;
    const statusText = {
      pending: 'Tu pedido fue recibido y está pendiente.',
      preparing: 'Tu pedido está en preparación.',
      ready: 'Tu pedido está listo.',
      delivered: 'Tu pedido fue entregado.',
      cancelled: 'Tu pedido fue cancelado.'
    };

    async function load() {
      e.hide(e.$('myOrdersLoading'), false);
      try {
        const result = await e.api('/api/orders/my-orders?limit=100');
        const orders = result.data || [];
        const unread = orders
          .filter((order) => statusText[order.status])
          .filter((order) => localStorage.getItem(notificationKey(order)) !== 'read');
        const notifications = e.$('userNotificationsList');
        const notificationsEmpty = e.$('userNotificationsEmpty');
        if (notifications) {
          notifications.innerHTML = unread.map((order) =>
            `<li><strong>Pedido #${e.esc(e.id(order).slice(-6).toUpperCase())}</strong>
            <p>${e.esc(statusText[order.status])}</p>
            <span class="notif-date">${e.date(order.updatedAt || order.createdAt)}</span></li>`
          ).join('');
          notifications.hidden = unread.length === 0;
          if (notificationsEmpty) notificationsEmpty.hidden = unread.length > 0;
        }

        const status = e.$('orderStatusFilter')?.value || '';
        const filtered = orders.filter((order) => !status || order.status === status);
        e.$('myOrdersList').innerHTML = filtered.map((order) =>
          `<article class="card order-card">
            <div class="order-header"><div><strong>Pedido #${e.esc(e.id(order).slice(-6).toUpperCase())}</strong>
            <span class="order-date">${e.date(order.createdAt)}</span></div>${e.badge(order.status)}</div>
            <p>Restaurante: <strong>${e.esc(order.restaurantId?.name || 'Restaurante')}</strong></p>
            <ul class="order-items-breakdown">${(order.items || []).map((item) => `<li>${item.quantity}× ${e.esc(item.name)} — ${e.money(item.subtotal)}</li>`).join('')}</ul>
            <div class="order-footer"><span>Entrega: ${e.esc(order.deliveryAddress)} · ${e.esc(order.paymentMethod)}</span><strong>${e.money(order.total)}</strong></div>
            ${order.status === 'pending' ? `<div class="card-actions"><button type="button" class="btn btn-outline btn-sm" data-cancel="${e.esc(e.id(order))}">Cancelar pedido</button></div>` : ''}
          </article>`
        ).join('');
        e.hide(e.$('myOrdersEmpty'), filtered.length > 0);
        e.$('myOrdersList')._orders = orders;
      } catch (error) {
        e.setAlert('myOrdersAlert', error.message, true);
      } finally {
        e.hide(e.$('myOrdersLoading'), true);
      }
    }

    e.$('orderStatusFilter')?.addEventListener('change', load);
    e.$('btnRefreshOrders')?.addEventListener('click', load);
    e.$('btnMarkNotificationsRead')?.addEventListener('click', () => {
      (e.$('myOrdersList')._orders || []).forEach((order) => localStorage.setItem(notificationKey(order), 'read'));
      e.$('userNotificationsList').hidden = true;
      e.$('userNotificationsEmpty').hidden = false;
    });
    e.$('myOrdersList').addEventListener('click', async (event) => {
      const button = event.target.closest('[data-cancel]');
      if (!button) return;
      button.disabled = true;
      try {
        await e.api(`/api/orders/${button.dataset.cancel}/cancel`, { method: 'PATCH' });
        await load();
      } catch (error) {
        e.setAlert('myOrdersAlert', error.message, true);
        button.disabled = false;
      }
    });
    await load();
  }
  document.addEventListener('DOMContentLoaded', init);
})();

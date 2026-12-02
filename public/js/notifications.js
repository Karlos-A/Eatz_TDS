(function () {
  async function init() {
    const e = window.eatz;
    if (!e.$('clientNotifsFullList')) return;
    let notifications = [];

    const notificationKey = (notification) =>
      `eatz_client_notification_${notification.key}`;

    async function load() {
      e.hide(e.$('clientNotifsLoading'), false);
      try {
        const mine = await e.api('/api/restaurants/mine?limit=100');
        const restaurant = (mine.data || []).find(Boolean);
        if (!restaurant) throw new Error('Aún no tienes un restaurante registrado.');
        const result = await e.api(`/api/orders/restaurant/${e.id(restaurant)}?limit=100`);
        notifications = (result.data || [])
          .filter((order) => order.status === 'pending')
          .map((order) => ({
            key: `order_${e.id(order)}_${order.status}`,
            type: 'new_order',
            title: `Nuevo pedido #${e.id(order).slice(-6).toUpperCase()}`,
            message: `Recibiste un pedido por ${e.money(order.total)}.`,
            date: order.createdAt,
            link: '/restaurant-dashboard'
          }));

        try {
          const subscriptionResult = await e.api('/api/subscriptions/me');
          const subscription = subscriptionResult.data?.subscription;
          const remainingDays = Number(subscriptionResult.data?.remainingDays || 0);
          if (subscription?.status === 'expired') {
            notifications.push({
              key: `subscription_expired_${e.id(subscription)}`,
              type: 'subscription_expired',
              title: 'Plan vencido',
              message: 'Tu suscripción venció. Renueva el plan para operar.',
              date: subscription.endDate,
              link: '/subscription'
            });
          } else if (subscription?.status === 'active' && remainingDays <= 7) {
            notifications.push({
              key: `subscription_expiring_${e.id(subscription)}_${remainingDays}`,
              type: 'subscription_expiring',
              title: 'Suscripción por vencer',
              message: `Tu plan vence en ${remainingDays} días.`,
              date: subscription.endDate,
              link: '/subscription'
            });
          }
        } catch (_) {}
        render();
      } catch (error) {
        e.setAlert('clientNotifsAlert', error.message, true);
      } finally {
        e.hide(e.$('clientNotifsLoading'), true);
      }
    }

    function render() {
      const type = e.$('notifTypeFilter')?.value || '';
      const readStatus = e.$('notifReadFilter')?.value || '';
      const filtered = notifications
        .filter((notification) => !type || notification.type === type)
        .filter((notification) => {
          if (!readStatus) return true;
          const isRead = localStorage.getItem(notificationKey(notification)) === 'read';
          return readStatus === 'read' ? isRead : !isRead;
        });
      e.$('clientNotifsFullList').innerHTML = filtered.map((notification) => {
        const isRead = localStorage.getItem(notificationKey(notification)) === 'read';
        return `<li class="card notification-item ${isRead ? '' : 'unread'}" style="padding:16px">
          <div class="notif-header"><span class="tag">${e.esc(notification.type)}</span><span class="notif-date">${e.date(notification.date)}</span></div>
          <p class="notif-message"><strong>${e.esc(notification.title)}</strong><br>${e.esc(notification.message)}</p>
          <div class="notif-actions"><a href="${e.esc(notification.link)}" class="btn btn-outline btn-sm">Ver detalle</a></div>
        </li>`;
      }).join('');
      e.$('clientNotifsFullList').hidden = filtered.length === 0;
      e.$('clientNotifsEmpty').hidden = filtered.length > 0;
      e.$('clientNotifsCounter').textContent = `${filtered.length} avisos`;
    }

    e.$('clientNotifsFilterForm')?.addEventListener('submit', (event) => { event.preventDefault(); render(); });
    e.$('notifReadFilter')?.addEventListener('change', render);
    e.$('btnMarkAllClientNotifsRead')?.addEventListener('click', () => {
      notifications.forEach((notification) => localStorage.setItem(notificationKey(notification), 'read'));
      render();
    });
    e.$('btnClearAllClientNotifs')?.addEventListener('click', () => {
      notifications = [];
      render();
    });
    await load();
  }
  document.addEventListener('DOMContentLoaded', init);
})();

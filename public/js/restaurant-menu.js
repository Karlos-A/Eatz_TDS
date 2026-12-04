(function () {
  async function init() {
    const e = window.eatz;
    const list = e.$('menuItemsList');
    if (!list) return;
    const restaurantId = new URLSearchParams(location.search).get('id');
    const cart = new Map();
    let items = [];
    if (!restaurantId) {
      e.setAlert('menuPageAlert', 'Selecciona un restaurante desde el catálogo.', true);
      e.hide(e.$('menuItemsLoading'), true);
      return;
    }

    function renderCart() {
      const entries = [...cart.entries()];
      e.hide(e.$('cartEmptyMessage'), entries.length > 0);
      e.hide(e.$('cartItemsList'), entries.length === 0);
      e.$('btnSubmitOrder').disabled = entries.length === 0;
      let total = 0;
      e.$('cartItemsList').innerHTML = entries.map(([itemId, entry]) => {
        total += entry.item.price * entry.quantity;
        return `<li class="cart-item-row"><strong>${e.esc(entry.item.name)}</strong><div class="cart-quantity">
          <button type="button" data-minus="${e.esc(itemId)}">−</button><span>${entry.quantity}</span>
          <button type="button" data-plus="${e.esc(itemId)}">+</button></div></li>`;
      }).join('');
      e.$('cartEstimatedTotal').textContent = e.money(total);
    }

    e.$('cartItemsList')?.addEventListener('click', (event) => {
      const plus = event.target.closest('[data-plus]');
      const minus = event.target.closest('[data-minus]');
      const itemId = plus?.dataset.plus || minus?.dataset.minus;
      const entry = itemId && cart.get(itemId);
      if (!entry) return;
      if (plus) entry.quantity++;
      if (minus) {
        entry.quantity--;
        if (entry.quantity <= 0) cart.delete(itemId);
      }
      renderCart();
    });

    try {
      const [restaurantResult, menuResult] = await Promise.all([
        e.api(`/api/restaurants/${restaurantId}`),
        e.api(`/api/menu-items/restaurant/${restaurantId}?limit=100`)
      ]);
      const restaurant = restaurantResult.data;
      items = (menuResult.data || []).filter((item) => item.available);
      e.$('restaurantName').textContent = restaurant.name;
      e.$('restaurantCategory').textContent = restaurant.category || 'Restaurante';
      e.$('restaurantDescription').textContent = restaurant.description || '';
      e.$('restaurantAddress').textContent = restaurant.address || '';
      e.$('restaurantPhone').textContent = restaurant.phone || '';
      if (restaurant.imageUrl) {
        const banner = e.$('restaurantDetailHeader');
        if (banner) {
          banner.style.backgroundImage = `linear-gradient(90deg, rgba(51, 58, 5, 0.88), rgba(51, 58, 5, 0.2)), url("${encodeURI(restaurant.imageUrl)}")`;
        }
      }

      function render(query = '') {
        const normalized = query.toLowerCase();
        const filtered = items.filter((item) =>
          `${item.name} ${item.category || ''} ${item.description || ''}`.toLowerCase().includes(normalized));
        list.innerHTML = filtered.map((item) =>
          `<article class="card menu-item-card">
          <img class="menu-item-card__image" src="${e.esc(item.imageUrl || e.defaultImage)}" alt="${e.esc(item.name)}" loading="lazy" />
          <h4>${e.esc(item.name)}</h4>
          ${item.category ? `<span class="tag-sm">${e.esc(item.category)}</span>` : ''}
          <p>${e.esc(item.description || 'Platillo disponible.')}</p><strong>${e.money(item.price)}</strong>
          <button type="button" class="btn btn-primary btn-sm" data-add="${e.esc(e.id(item))}">Agregar</button></article>`
        ).join('');
        e.hide(e.$('menuItemsEmpty'), filtered.length > 0);
      }
      render();
      e.$('searchDishInput')?.addEventListener('input', (event) => render(event.target.value));
      list.addEventListener('click', (event) => {
        const button = event.target.closest('[data-add]');
        if (!button) return;
        if (!e.token) { location.href = '/login'; return; }
        const item = items.find((candidate) => e.id(candidate) === button.dataset.add);
        if (!item) return;
        const itemId = e.id(item);
        const entry = cart.get(itemId);
        if (entry) entry.quantity++;
        else cart.set(itemId, { item, quantity: 1 });
        renderCart();
      });
      renderCart();
    } catch (error) {
      e.setAlert('menuPageAlert', error.message, true);
    } finally {
      e.hide(e.$('menuItemsLoading'), true);
    }

    e.$('createOrderForm')?.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (!e.token) { location.href = '/login'; return; }
      const address = e.$('deliveryAddress').value.trim();
      if (!address) {
        e.setAlert('menuPageAlert', 'Ingresa una dirección de entrega.', true);
        return;
      }
      const button = e.$('btnSubmitOrder');
      button.disabled = true;
      try {
        await e.api('/api/orders', {
          method: 'POST',
          body: JSON.stringify({
            restaurantId,
            deliveryAddress: address,
            paymentMethod: e.$('paymentMethod').value,
            items: [...cart.entries()].map(([menuItemId, entry]) => ({ menuItemId, quantity: entry.quantity }))
          })
        });
        cart.clear();
        renderCart();
        e.setAlert('menuPageAlert', 'Pedido creado correctamente.');
        setTimeout(() => location.href = '/mis-pedidos', 700);
      } catch (error) {
        e.setAlert('menuPageAlert', error.message, true);
        button.disabled = false;
      }
    });
  }
  document.addEventListener('DOMContentLoaded', init);
})();

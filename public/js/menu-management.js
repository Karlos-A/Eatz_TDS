(function () {
  async function init() {
    const e = window.eatz;
    if (!e.$('dishForm')) return;
    let restaurant = null;
    let dishes = [];

    async function loadDishes() {
      if (!restaurant) return;
      try {
        dishes = (await e.api(`/api/menu-items/restaurant/${e.id(restaurant)}?limit=100`)).data || [];
        render();
      } catch (error) { e.setAlert('menuMgmtAlert', error.message, true); }
    }
    function render() {
      const query = (e.$('filterManagedDishesInput')?.value || '').toLowerCase();
      const filtered = dishes.filter((dish) => `${dish.name} ${dish.category || ''}`.toLowerCase().includes(query));
      e.$('managedDishesTbody').innerHTML = filtered.map((dish) =>
        `<tr><td><strong>${e.esc(dish.name)}</strong></td><td>${e.esc(dish.category || '—')}</td><td>${e.money(dish.price)}</td>
        <td>${e.badge(dish.available ? 'Disponible' : 'Agotado')}</td>
        <td><button type="button" class="btn btn-outline btn-sm" data-edit="${e.esc(e.id(dish))}">Editar</button>
        <button type="button" class="btn btn-danger btn-sm" data-delete="${e.esc(e.id(dish))}">Eliminar</button></td></tr>`
      ).join('');
      e.hide(e.$('managedDishesEmpty'), filtered.length > 0);
    }
    try {
      restaurant = ((await e.api('/api/restaurants/mine?limit=100')).data || []).find(Boolean) || null;
      if (!restaurant) e.setAlert('menuMgmtAlert', 'Primero registra tu restaurante en el panel principal.', true);
      else await loadDishes();
    } catch (error) { e.setAlert('menuMgmtAlert', error.message, true); }

    e.$('filterManagedDishesInput')?.addEventListener('input', render);
    e.$('btnResetDishForm')?.addEventListener('click', () => {
      e.$('dishForm').reset();
      e.$('dishId').value = '';
      e.$('dishAvailable').checked = true;
    });
    e.$('dishForm').addEventListener('submit', async (event) => {
      event.preventDefault();
      const dishId = e.$('dishId').value;
      const button = e.$('btnSaveDish');
      button.disabled = true;
      try {
        const payload = {
          name: e.$('dishName').value.trim(),
          category: e.$('dishCategory').value.trim(),
          description: e.$('dishDescription').value.trim(),
          price: Number(e.$('dishPrice').value),
          available: e.$('dishAvailable').checked
        };
        if (dishId) {
          await e.api(`/api/menu-items/${dishId}`, { method: 'PUT', body: JSON.stringify(payload) });
        } else {
          await e.api('/api/menu-items', {
            method: 'POST',
            body: JSON.stringify({ restaurantId: e.id(restaurant), ...payload })
          });
        }
        e.$('dishForm').reset();
        e.$('dishId').value = '';
        e.$('dishAvailable').checked = true;
        e.setAlert('menuMgmtAlert', 'Platillo guardado correctamente.');
        await loadDishes();
      } catch (error) {
        e.setAlert('menuMgmtAlert', error.message, true);
      } finally {
        button.disabled = false;
      }
    });
    e.$('managedDishesTbody').addEventListener('click', async (event) => {
      const edit = event.target.closest('[data-edit]');
      const remove = event.target.closest('[data-delete]');
      if (edit) {
        const dish = dishes.find((item) => e.id(item) === edit.dataset.edit);
        if (!dish) return;
        e.$('dishId').value = e.id(dish);
        e.$('dishName').value = dish.name || '';
        e.$('dishCategory').value = dish.category || '';
        e.$('dishPrice').value = dish.price || 0;
        e.$('dishDescription').value = dish.description || '';
        e.$('dishAvailable').checked = dish.available !== false;
      }
      if (remove && confirm('¿Eliminar este platillo definitivamente?')) {
        try {
          await e.api(`/api/menu-items/${remove.dataset.delete}`, { method: 'DELETE' });
          await loadDishes();
        } catch (error) {
          e.setAlert('menuMgmtAlert', error.message, true);
        }
      }
    });
  }
  document.addEventListener('DOMContentLoaded', init);
})();

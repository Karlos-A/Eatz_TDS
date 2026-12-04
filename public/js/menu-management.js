(function () {
  async function init() {
    const e = window.eatz;
    if (!e.$('dishForm')) return;
    let restaurant = null;
    let dishes = [];

    // [NUEVO 1/5] Helper para limpiar y ocultar la vista previa de la foto
    function clearImagePreview() {
      const preview = e.$('dishImagePreview');
      if (preview) {
        preview.removeAttribute('src');
        preview.hidden = true;
      }
      if (e.$('dishImage')) {
        e.$('dishImage').value = '';
      }
    }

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

    // [NUEVO 2/5] Vista previa instantánea al seleccionar una foto del platillo
    e.$('dishImage')?.addEventListener('change', (event) => {
      const file = event.target.files?.[0];
      const preview = e.$('dishImagePreview');
      if (file && preview) {
        preview.src = URL.createObjectURL(file);
        preview.hidden = false;
      }
    });

    e.$('btnResetDishForm')?.addEventListener('click', () => {
      e.$('dishForm').reset();
      e.$('dishId').value = '';
      e.$('dishAvailable').checked = true;
      clearImagePreview(); // [NUEVO 3/5]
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

        // [NUEVO 4/5] Guardar la respuesta para obtener el ID del platillo y subir la imagen
        const saved = dishId
          ? await e.api(`/api/menu-items/${dishId}`, { method: 'PUT', body: JSON.stringify(payload) })
          : await e.api('/api/menu-items', {
              method: 'POST',
              body: JSON.stringify({ restaurantId: e.id(restaurant), ...payload })
            });

        const savedId = dishId || e.id(saved?.data);
        if (savedId) e.$('dishId').value = savedId;

        const imageFile = e.$('dishImage')?.files?.[0];
        if (imageFile && savedId) {
          const formData = new FormData();
          formData.append('image', imageFile);
          await e.api(`/api/menu-items/${savedId}/image`, {
            method: 'PATCH',
            body: formData
          });
        }

        e.$('dishForm').reset();
        e.$('dishId').value = '';
        e.$('dishAvailable').checked = true;
        clearImagePreview();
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

        // [NUEVO 5/5] Mostrar la imagen actual del platillo al editarlo (o limpiar si no tiene)
        clearImagePreview();
        const preview = e.$('dishImagePreview');
        if (preview && dish.imageUrl) {
          preview.src = dish.imageUrl;
          preview.hidden = false;
        }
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
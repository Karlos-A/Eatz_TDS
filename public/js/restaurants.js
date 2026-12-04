(function () {
  async function init() {
    const e = window.eatz;
    const grid = e.$('restaurantsGrid');
    if (!grid) return;
    let items = [];

    async function load() {
      e.hide(e.$('restaurantsLoading'), false);
      e.clearAlert('restaurantsAlert');
      try {
        const params = new URLSearchParams();
        if (e.$('searchRestaurantInput')?.value.trim()) {
          params.set('search', e.$('searchRestaurantInput').value.trim());
        }
        if (e.$('categoryFilterSelect')?.value) {
          params.set('category', e.$('categoryFilterSelect').value);
        }
        items = (await e.api(`/api/restaurants?${params}`)).data || [];
        grid.innerHTML = items.map((restaurant) =>
          `<article class="card restaurant-card">
            <img class="restaurant-card__image" src="${e.esc(restaurant.imageUrl || e.defaultImage)}" alt="${e.esc(restaurant.name)}" loading="lazy" />
            <div class="card-header"><h3>${e.esc(restaurant.name)}</h3>${restaurant.category ? `<span class="tag">${e.esc(restaurant.category)}</span>` : ''}</div>
            <p class="card-description">${e.esc(restaurant.description || 'Comida preparada con gusto.')}</p>
            <ul class="card-meta">${restaurant.address ? `<li><strong>Dirección:</strong> ${e.esc(restaurant.address)}</li>` : ''}${restaurant.phone ? `<li><strong>Teléfono:</strong> ${e.esc(restaurant.phone)}</li>` : ''}</ul>
            <div class="card-actions"><a href="/restaurant-menu?id=${encodeURIComponent(e.id(restaurant))}" class="btn btn-primary btn-block">Ver menú y pedir</a></div>
          </article>`
        ).join('');
        e.hide(e.$('restaurantsEmptyState'), items.length > 0);

        const category = e.$('categoryFilterSelect');
        if (category && !category.dataset.loaded) {
          [...new Set(items.map((item) => item.category).filter(Boolean))]
            .sort()
            .forEach((name) => category.add(new Option(name, name)));
          category.dataset.loaded = 'true';
        }
      } catch (error) {
        e.setAlert('restaurantsAlert', error.message, true);
      } finally {
        e.hide(e.$('restaurantsLoading'), true);
      }
    }

    e.$('searchRestaurantInput')?.addEventListener('input', () => {
      clearTimeout(e.$('searchRestaurantInput')._timer);
      e.$('searchRestaurantInput')._timer = setTimeout(load, 250);
    });
    e.$('categoryFilterSelect')?.addEventListener('change', load);
    await load();
  }
  document.addEventListener('DOMContentLoaded', init);
})();

(function () {
  async function init() {
    const e = window.eatz;
    if (!e.$('adminClientsTbody')) return;
    let page = 1;
    async function load() {
      e.hide(e.$('adminClientsLoading'), false);
      try {
        const params = new URLSearchParams({ page: String(page), limit: '20' });
        if (e.$('clientStatusFilter')?.value) params.set('status', e.$('clientStatusFilter').value);
        const result = await e.api(`/api/admin/clients?${params}`);
        e.$('adminClientsTbody').innerHTML = (result.data || []).map((client) =>
          `<tr><td><strong>${e.esc(client.name)}</strong></td><td>${e.esc(client.email)}</td>
          <td>${e.badge(client.isActive ? 'active' : 'inactive')}</td><td>Free trial / Plan comercial</td>
          <td><button type="button" class="btn btn-sm ${client.isActive ? 'btn-danger' : 'btn-primary'}"
          data-toggle="${e.esc(e.id(client))}" data-active="${client.isActive}">
          ${client.isActive ? 'Suspender' : 'Activar'}</button></td></tr>`
        ).join('');
        e.hide(e.$('adminClientsEmpty'), (result.data || []).length > 0);
        e.$('clientsPageIndicator').textContent = `Página ${result.pagination?.page || page}`;
        e.$('btnPrevClientsPage').disabled = page <= 1;
        e.$('btnNextClientsPage').disabled = page >= (result.pagination?.pages || 1);
      } catch (error) {
        e.setAlert('adminClientsAlert', error.message, true);
      } finally {
        e.hide(e.$('adminClientsLoading'), true);
      }
    }
    e.$('createClientForm')?.addEventListener('submit', async (event) => {
      event.preventDefault();
      const button = e.$('btnCreateClient');
      button.disabled = true;
      try {
        await e.api('/api/admin/clients', {
          method: 'POST',
          body: JSON.stringify({
            name: e.$('clientName').value.trim(),
            email: e.$('clientEmail').value.trim().toLowerCase(),
            password: e.$('clientPassword').value
          })
        });
        event.currentTarget.reset();
        e.setAlert('adminClientsAlert', 'Cliente creado y prueba gratuita activada.');
        await load();
      } catch (error) {
        e.setAlert('adminClientsAlert', error.message, true);
      } finally {
        button.disabled = false;
      }
    });
    e.$('adminClientsTbody').addEventListener('click', async (event) => {
      const button = event.target.closest('[data-toggle]');
      if (!button) return;
      button.disabled = true;
      try {
        await e.api(`/api/admin/clients/${button.dataset.toggle}/status`, {
          method: 'PATCH',
          body: JSON.stringify({ isActive: button.dataset.active !== 'true' })
        });
        await load();
      } catch (error) {
        e.setAlert('adminClientsAlert', error.message, true);
        button.disabled = false;
      }
    });
    e.$('clientStatusFilter')?.addEventListener('change', () => { page = 1; load(); });
    e.$('btnRefreshClients')?.addEventListener('click', load);
    e.$('btnPrevClientsPage')?.addEventListener('click', () => { if (page > 1) { page--; load(); } });
    e.$('btnNextClientsPage')?.addEventListener('click', () => { page++; load(); });
    await load();
  }
  document.addEventListener('DOMContentLoaded', init);
})();

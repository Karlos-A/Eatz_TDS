(function () {
  async function init() {
    const e = window.eatz;
    if (!e.$('adminSubsTbody')) return;
    let page = 1;
    async function load() {
      e.hide(e.$('adminSubsLoading'), false);
      try {
        const params = new URLSearchParams({ page: String(page), limit: '20' });
        if (e.$('auditStatusFilter')?.value) {
          params.set('status', e.$('auditStatusFilter').value === 'trial' ? 'active' : e.$('auditStatusFilter').value);
        }
        if (e.$('auditPlanFilter')?.value) {
          const map = { '1_month': 'monthly', '6_months': 'semiannual', '12_months': 'annual' };
          params.set('plan', map[e.$('auditPlanFilter').value] || e.$('auditPlanFilter').value);
        }
        const result = await e.api(`/api/subscriptions?${params}`);
        e.$('adminSubsTbody').innerHTML = (result.data || []).map((sub) =>
          `<tr><td><strong>${e.esc(sub.ownerId?.name || 'Cliente')}</strong><br><small>${e.esc(sub.ownerId?.email || '')}</small></td>
          <td>${e.esc(sub.plan || '—')}</td><td>${e.badge(sub.status)}</td>
          <td>${e.shortDate(sub.startDate)}</td><td>${e.shortDate(sub.endDate)}</td></tr>`
        ).join('');
        e.hide(e.$('adminSubsEmpty'), (result.data || []).length > 0);
        e.$('subsPageIndicator').textContent = `Página ${result.pagination?.page || page}`;
        e.$('btnPrevSubsPage').disabled = page <= 1;
        e.$('btnNextSubsPage').disabled = page >= (result.pagination?.pages || 1);
      } catch (error) {
        e.setAlert('adminSubsAlert', error.message, true);
      } finally {
        e.hide(e.$('adminSubsLoading'), true);
      }
    }
    e.$('auditSubsFilterForm')?.addEventListener('submit', (event) => {
      event.preventDefault();
      page = 1;
      load();
    });
    e.$('btnVerifyExpirations')?.addEventListener('click', async (event) => {
      event.currentTarget.disabled = true;
      try {
        const result = await e.api('/api/subscriptions/verify-expirations', { method: 'POST' });
        e.$('expirationReportCard').hidden = false;
        e.$('expirationReportOutput').textContent = JSON.stringify(result.data || result, null, 2);
        await load();
      } catch (error) {
        e.setAlert('adminSubsAlert', error.message, true);
      } finally {
        event.currentTarget.disabled = false;
      }
    });
    e.$('btnPrevSubsPage')?.addEventListener('click', () => { if (page > 1) { page--; load(); } });
    e.$('btnNextSubsPage')?.addEventListener('click', () => { page++; load(); });
    await load();
  }
  document.addEventListener('DOMContentLoaded', init);
})();

(function () {
  async function init() {
    const e = window.eatz;
    if (!e.$('analyticsFilterForm')) return;
    async function load() {
      e.hide(e.$('analyticsLoading'), false);
      try {
        const mine = await e.api('/api/restaurants/mine?limit=100');
        const restaurant = (mine.data || []).find(Boolean);
        if (!restaurant) throw new Error('Primero registra tu restaurante.');
        const result = await e.api(`/api/orders/restaurant/${e.id(restaurant)}?limit=100`);
        const orders = result.data || [];
        let revenue = 0;
        const dishes = new Map();
        orders.forEach((order) => {
          revenue += Number(order.total || 0);
          (order.items || []).forEach((item) => {
            const current = dishes.get(item.name) || { units: 0, revenue: 0 };
            current.units += Number(item.quantity || 0);
            current.revenue += Number(item.subtotal || 0);
            dishes.set(item.name, current);
          });
        });
        const rows = [...dishes.entries()].sort((a, b) => b[1].revenue - a[1].revenue);
        e.$('kpiRevenue').textContent = e.money(revenue);
        e.$('kpiOrdersCount').textContent = String(orders.length);
        e.$('kpiAvgTicket').textContent = e.money(orders.length ? revenue / orders.length : 0);
        e.$('kpiTopDish').textContent = rows[0]?.[0] || '—';
        e.$('topDishesTbody').innerHTML = rows.map(([name, values]) =>
          `<tr><td>${e.esc(name)}</td><td>${values.units}</td><td>${e.money(values.revenue)}</td>
          <td>${revenue ? Math.round(values.revenue / revenue * 100) : 0}%</td></tr>`
        ).join('');
        e.hide(e.$('analyticsEmpty'), rows.length > 0);
      } catch (error) {
        e.setAlert('analyticsAlert', error.message, true);
      } finally {
        e.hide(e.$('analyticsLoading'), true);
      }
    }
    e.$('analyticsFilterForm').addEventListener('submit', (event) => { event.preventDefault(); load(); });
    e.$('btnExportCsv')?.addEventListener('click', () => {
      const rows = [['Platillo', 'Unidades', 'Ingresos']];
      document.querySelectorAll('#topDishesTbody tr').forEach((row) =>
        rows.push([...row.querySelectorAll('td')].slice(0, 3).map((cell) => cell.textContent)));
      const csv = rows.map((row) =>
        row.map((value) => `"${String(value).replace(/"/g, '""')}"`).join(',')
      ).join('\n');
      const link = document.createElement('a');
      link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
      link.download = 'eatz-analytics.csv';
      link.click();
      URL.revokeObjectURL(link.href);
    });
    e.$('btnExportPdf')?.addEventListener('click', () => window.print());
    await load();
  }
  document.addEventListener('DOMContentLoaded', init);
})();

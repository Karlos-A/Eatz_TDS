(function () {
  async function init() {
    const e = window.eatz;
    if (!e.$('subscribePlanForm')) return;
    async function load() {
      try {
        const result = await e.api('/api/subscriptions/me');
        const sub = result.data?.subscription;
        e.$('subPlanName').textContent = sub?.plan === 'free_trial' ? 'Prueba gratuita' : sub?.plan || '—';
        e.$('subRemainingDays').textContent = `${result.data?.remainingDays || 0} días`;
        e.$('subStartDate').textContent = e.shortDate(sub?.startDate);
        e.$('subEndDate').textContent = e.shortDate(sub?.endDate);
        e.$('currentSubBadge').textContent = sub?.status || '—';
        e.$('currentSubBadge').className = `status-badge status-${sub?.status || 'inactive'}`;
      } catch (error) {
        e.setAlert('subscriptionAlert', error.message, true);
      }
    }
    e.$('subscribePlanForm').addEventListener('submit', async (event) => {
      event.preventDefault();
      const map = { '1_month': 'monthly', '6_months': 'semiannual', '12_months': 'annual' };
      const button = e.$('btnSubscribeSubmit');
      button.disabled = true;
      try {
        await e.api('/api/subscriptions', {
          method: 'POST',
          body: JSON.stringify({
            plan: map[e.$('subscribePlanForm').elements.plan.value],
            paymentMethod: e.$('subPaymentMethod').value === 'card' ? 'card' : 'transfer'
          })
        });
        await e.api('/api/subscriptions/confirm-payment', {
          method: 'POST',
          body: JSON.stringify({ status: 'paid' })
        });
        e.setAlert('subscriptionAlert', 'Suscripción activada correctamente.');
        await load();
      } catch (error) {
        e.setAlert('subscriptionAlert', error.message, true);
      } finally {
        button.disabled = false;
      }
    });
    e.$('btnCancelSubscription')?.addEventListener('click', async (event) => {
      event.currentTarget.disabled = true;
      try {
        await e.api('/api/subscriptions/cancel', { method: 'PATCH' });
        e.setAlert('subscriptionAlert', 'Renovación pendiente cancelada.');
        await load();
      } catch (error) {
        e.setAlert('subscriptionAlert', error.message, true);
      } finally {
        event.currentTarget.disabled = false;
      }
    });
    await load();
  }
  document.addEventListener('DOMContentLoaded', init);
})();

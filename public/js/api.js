(function () {
  const token = localStorage.getItem('eatz_token') || sessionStorage.getItem('eatz_token');
  let user = null;
  try {
    user = JSON.parse(localStorage.getItem('eatz_user') || sessionStorage.getItem('eatz_user') || 'null');
  } catch (_) {}

  const $ = (id) => document.getElementById(id);
  const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (char) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' }[char]));
  const id = (value) => value && typeof value === 'object'
    ? String(value._id || value.id || '')
    : String(value || '');
  const money = (value) => new Intl.NumberFormat('es-MX', {
    style: 'currency',
    currency: 'MXN'
  }).format(Number(value || 0));
  const date = (value) => value
    ? new Intl.DateTimeFormat('es-MX', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value))
    : '—';
  const shortDate = (value) => value
    ? new Intl.DateTimeFormat('es-MX', { dateStyle: 'medium' }).format(new Date(value))
    : '—';
  const badge = (status) =>
    `<span class="status-badge status-${esc(status)}">${esc(status || '—')}</span>`;
  const hide = (element, hidden) => { if (element) element.hidden = hidden; };
  const defaultImage = '/images/Dinner%20Party%20Food%20Item%2C%20Dinner%20Food%20Background%2C%20Dinner%20Food%2C%20Fastfood%20Background%20Image%20And%20Wallpaper%20for%20Free%20Download.jpeg';

  async function api(path, options = {}) {
    const headers = new Headers(options.headers || {});
    headers.set('Accept', 'application/json');
    if (options.body && !(options.body instanceof FormData)) {
      headers.set('Content-Type', 'application/json');
    }
    if (token) headers.set('Authorization', `Bearer ${token}`);

    const response = await fetch(path, { ...options, headers });
    const body = await response.json().catch(() => null);
    if (!response.ok) {
      throw new Error(body?.error?.message || body?.message || 'No fue posible continuar.');
    }
    return body;
  }

  function setAlert(idName, message, isError = false) {
    const element = $(idName);
    if (!element) return;
    element.textContent = message;
    element.hidden = false;
    element.classList.toggle('alert-error', isError);
  }

  function clearAlert(idName) {
    const element = $(idName);
    if (element) {
      element.textContent = '';
      element.hidden = true;
    }
  }

  function setupNavbar() {
    const toggle = $('navbarToggle');
    const menu = $('navbarMenu');
    toggle?.addEventListener('click', () => {
      const active = menu.classList.toggle('is-active');
      toggle.setAttribute('aria-expanded', String(active));
    });
    document.querySelectorAll('.navbar__link').forEach((link) => {
      if (link.getAttribute('href') === location.pathname) {
        link.classList.add('is-active');
        link.setAttribute('aria-current', 'page');
      }
    });
    document.querySelectorAll('.navbar__link[href="/"]').forEach((link) => {
      link.addEventListener('click', () => {
        ['eatz_token', 'eatz_user', 'eatz_remembered_email'].forEach((key) => localStorage.removeItem(key));
        ['eatz_token', 'eatz_user'].forEach((key) => sessionStorage.removeItem(key));
      });
    });
  }

  function guard() {
    const path = location.pathname;
    const protectedPages = [
      '/home', '/mis-pedidos', '/my-orders', '/restaurant-dashboard',
      '/menu-management', '/subscription', '/notifications', '/analytics', '/admin/'
    ];
    if (!token && protectedPages.some((item) => path.startsWith(item))) {
      location.replace('/login');
      return true;
    }
    if (path.startsWith('/admin') && user?.role !== 'admin') {
      location.replace('/restaurants');
      return true;
    }
    if (['/restaurant-dashboard', '/menu-management', '/subscription', '/notifications', '/analytics'].includes(path)
      && user?.role !== 'client') {
      location.replace('/restaurants');
      return true;
    }
    return false;
  }

  window.eatz = {
    api,
    token,
    user,
    $,
    esc,
    id,
    money,
    date,
    shortDate,
    badge,
    hide,
    setAlert,
    clearAlert,
    defaultImage
  };

  document.addEventListener('DOMContentLoaded', () => {
    if (guard()) return;
    setupNavbar();
  });
})();

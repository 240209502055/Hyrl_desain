(function (global) {
  'use strict';

  const Store = global.HyrlStore;
  if (!Store) return;

  const DEMO_EMAIL = 'admin@hyrldesain.demo';
  const DEMO_PASS = 'hyrl2026';

  function hasActiveSession() {
    try {
      return global.localStorage.getItem(Store.STORAGE_KEYS.ADMIN_SESSION) === 'demo_active';
    } catch (err) {
      return false;
    }
  }

  function setSessionActive() {
    try {
      global.localStorage.setItem(Store.STORAGE_KEYS.ADMIN_SESSION, 'demo_active');
      return true;
    } catch (err) {
      return false;
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    Store.applyBrandLogo();
    if (hasActiveSession()) {
      global.location.replace('./admin.html');
      return;
    }

    const form = document.getElementById('admin-login-form');
    const emailInput = document.getElementById('login-email');
    const passInput = document.getElementById('login-password');
    const errBox = document.getElementById('login-error');
    const fillBtn = document.getElementById('fill-demo-btn');

    fillBtn?.addEventListener('click', () => {
      if (emailInput) emailInput.value = DEMO_EMAIL;
      if (passInput) passInput.value = DEMO_PASS;
      if (errBox) errBox.hidden = true;
    });

    form?.addEventListener('submit', (e) => {
      e.preventDefault();
      const email = (emailInput?.value || '').trim().toLowerCase();
      const pass = (passInput?.value || '').trim();

      if (email === DEMO_EMAIL && pass === DEMO_PASS) {
        if (errBox) errBox.hidden = true;
        setSessionActive();
        global.location.assign('./admin.html');
      } else if (errBox) {
        errBox.textContent = `Kredensial demo tidak cocok. Gunakan ${DEMO_EMAIL} dan ${DEMO_PASS}.`;
        errBox.hidden = false;
      }
    });
  });
})(window);

(function () {
  document.addEventListener('DOMContentLoaded', () => {
    const root = document.querySelector('.cl-login04');
    if (!root) return;
    const live = root.querySelector('[data-live]');
    const title = root.querySelector('#cl-login04-title');
    const subtitle = root.querySelector('[data-auth-subtitle]');
    const toggle = root.querySelector('[data-auth-toggle]');
    const footText = root.querySelector('[data-auth-foot-text]');
    const loginForm = root.querySelector('#login-form');
    const registerForm = root.querySelector('#register-form');
    const mainView = root.querySelector('[data-view]');
    const successView = root.querySelector('[data-success]');
    const doneTitle = root.querySelector('[data-done-title]');
    const doneText = root.querySelector('[data-done-text]');
    const continueButton = root.querySelector('[data-reset]');
    let mode = 'login';
    let pendingRedirect = '/restaurants';
    let successTimer;

    const redirectForRole = (role) => {
      if (role === 'admin') return '/admin/clients';
      if (role === 'client') return '/restaurant-dashboard';
      return '/restaurants';
    };

    root.querySelectorAll('[data-pw-toggle]').forEach((button) => {
      const input = document.getElementById(button.getAttribute('aria-controls'));
      button.addEventListener('click', () => {
        const show = input.type === 'password';
        input.type = show ? 'text' : 'password';
        button.setAttribute('aria-pressed', String(show));
        button.setAttribute('aria-label', show ? 'Ocultar contraseña' : 'Mostrar contraseña');
      });
    });

    const setMode = (nextMode) => {
      mode = nextMode;
      const isRegister = mode === 'register';
      loginForm.hidden = isRegister;
      registerForm.hidden = !isRegister;
      title.textContent = isRegister ? 'Crear cuenta' : 'Iniciar sesión';
      subtitle.textContent = isRegister ? 'Únete a Eatz.' : 'Qué bueno verte nuevamente.';
      footText.textContent = isRegister ? '¿Ya tienes cuenta?' : '¿Aún no tienes cuenta?';
      toggle.textContent = isRegister ? 'Iniciar sesión' : 'Crear cuenta';
      live.textContent = '';
      (isRegister ? registerForm.elements.name : loginForm.elements.email).focus();
    };

    toggle.addEventListener('click', () => {
      setMode(mode === 'login' ? 'register' : 'login');
    });

    const rememberedEmail = localStorage.getItem('eatz_remembered_email');
    if (rememberedEmail) {
      loginForm.elements.email.value = rememberedEmail;
      loginForm.elements.remember.checked = true;
    }

    const storedToken = localStorage.getItem('eatz_token') || sessionStorage.getItem('eatz_token');
    if (storedToken) {
      fetch('/api/auth/me', { headers: { Authorization: `Bearer ${storedToken}` } })
        .then(async (response) => {
          if (!response.ok) throw new Error('expired');
          const result = await response.json();
          const role = result.data?.role;
          window.location.href = role === 'admin'
            ? '/admin/clients'
            : role === 'client'
              ? '/restaurant-dashboard'
              : '/restaurants';
        })
        .catch(() => {
          localStorage.removeItem('eatz_token');
          localStorage.removeItem('eatz_user');
          sessionStorage.removeItem('eatz_token');
          sessionStorage.removeItem('eatz_user');
        });
    }

    root.querySelectorAll('[data-form]').forEach((form) => {
      const fields = Array.from(form.querySelectorAll('[data-field]'));
      const messageFor = (input) => {
        if (input.required && !input.value.trim()) return input.dataset.msg || 'Este campo es obligatorio.';
        if (input.validity.typeMismatch) return 'Ese correo electrónico no parece válido.';
        if (input.minLength > 0 && input.value.length < input.minLength) {
          return `Debe tener al menos ${input.minLength} caracteres.`;
        }
        return '';
      };
      const check = (field) => {
        const input = field.querySelector('input');
        const message = messageFor(input);
        field.querySelector('[data-error]').textContent = message;
        field.classList.toggle('is-error', !!message);
        if (message) input.setAttribute('aria-invalid', 'true');
        else input.removeAttribute('aria-invalid');
        return !message;
      };

      fields.forEach((field) => {
        field.addEventListener('input', () => {
          if (field.dataset.touched) check(field);
        });
      });

      form.addEventListener('submit', async (event) => {
        event.preventDefault();
        fields.forEach((field) => { field.dataset.touched = '1'; });
        const invalidFields = fields.filter((field) => !check(field));
        if (invalidFields.length) {
          live.textContent = 'Revisa los campos marcados.';
          invalidFields[0].querySelector('input').focus();
          return;
        }

        const isRegister = form.dataset.form === 'register';
        const payload = {
          email: form.elements.email.value.trim().toLowerCase(),
          password: form.elements.password.value
        };
        if (isRegister) payload.name = form.elements.name.value.trim();

        const submitButton = form.querySelector('[type="submit"]');
        const submitLabel = submitButton.querySelector('[data-submit-label]');
        submitButton.disabled = true;
        submitButton.classList.add('is-loading');
        submitLabel.textContent = isRegister ? 'Creando cuenta...' : 'Iniciando sesión...';
        live.textContent = '';

        try {
          const response = await fetch(`/api/auth/${isRegister ? 'register' : 'login'}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
          });
          const result = await response.json().catch(() => null);
          if (!response.ok) {
            const code = result?.error?.code;
            const messages = {
              INVALID_CREDENTIALS: 'Correo o contraseña incorrectos.',
              ACCOUNT_INACTIVE: 'Esta cuenta está suspendida.',
              EMAIL_ALREADY_EXISTS: 'Ese correo ya tiene una cuenta en Eatz.',
              VALIDATION_ERROR: 'Revisa los datos ingresados.',
              DUPLICATE_ENTRY: 'Ese correo ya está registrado.'
            };
            throw new Error(messages[code] || result?.error?.message || result?.message || 'No fue posible continuar.');
          }

          const user = result.data.user;
          const remember = isRegister ? true : loginForm.elements.remember.checked;
          const storage = remember ? localStorage : sessionStorage;
          localStorage.removeItem('eatz_token');
          localStorage.removeItem('eatz_user');
          sessionStorage.removeItem('eatz_token');
          sessionStorage.removeItem('eatz_user');
          storage.setItem('eatz_token', result.data.token);
          storage.setItem('eatz_user', JSON.stringify(user));
          if (!isRegister && remember) localStorage.setItem('eatz_remembered_email', payload.email);
          else if (!isRegister) localStorage.removeItem('eatz_remembered_email');

          pendingRedirect = redirectForRole(user.role);
          mainView.hidden = true;
          successView.hidden = false;
          doneTitle.textContent = isRegister ? 'Cuenta creada' : `Hola, ${user.name}`;
          doneText.textContent = isRegister
            ? 'Tu cuenta está lista. Te llevaremos a descubrir restaurantes.'
            : 'Acceso confirmado. Preparando tu espacio en Eatz.';
          successView.focus();
          successTimer = window.setTimeout(() => { window.location.href = pendingRedirect; }, 900);
        } catch (error) {
          live.textContent = error instanceof Error ? error.message : 'Ocurrió un error.';
          submitButton.disabled = false;
          submitButton.classList.remove('is-loading');
          submitLabel.textContent = isRegister ? 'Crear cuenta' : 'Iniciar sesión';
        }
      });
    });

    continueButton.addEventListener('click', () => {
      if (successTimer) window.clearTimeout(successTimer);
      window.location.href = pendingRedirect;
    });
  });
})();

import { demoAccess } from './config.js';

export function bindAccess(onSuccess) {
  const form = document.querySelector('#login-form');
  const username = document.querySelector('#username');
  const password = document.querySelector('#password');
  const toggle = document.querySelector('#password-toggle');
  const error = document.querySelector('#login-error');

  function hidePassword() {
    password.type = 'password';
    toggle.textContent = 'Mostrar';
  }

  function clearError() {
    error.textContent = '';
    for (const field of [username, password]) {
      field.removeAttribute('aria-invalid');
      field.removeAttribute('aria-describedby');
    }
  }

  toggle.addEventListener('click', () => {
    if (password.type === 'text') hidePassword();
    else {
      password.type = 'text';
      toggle.textContent = 'Ocultar';
    }
  });

  form.addEventListener('input', clearError);
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    clearError();
    const missing = [username, password].filter((field) =>
      field === username ? !field.value.trim() : !field.value);
    const matches = username.value.trim() === demoAccess.username && password.value === demoAccess.password;

    if (missing.length || !matches) {
      error.textContent = missing.length ? 'Introduce el usuario y la contraseña.' : 'Usuario o contraseña incorrectos.';
      const invalid = missing.length ? missing : [username, password];
      for (const field of invalid) {
        field.setAttribute('aria-invalid', 'true');
        field.setAttribute('aria-describedby', 'login-error');
      }
      invalid[0].focus();
      return;
    }

    form.reset();
    hidePassword();
    onSuccess();
  });

  return () => username.focus();
}

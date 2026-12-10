/* WebUpgrade Pro — progressive enhancement of the existing Netlify form. */
(() => {
  'use strict';

  const LIVE_HOSTS = new Set([
    'webupgradepro.ch',
    'www.webupgradepro.ch',
    'webupgradepro.netlify.app'
  ]);
  const TIMEOUT_MS = 15000;

  function initContact() {
    const form = document.getElementById('contactForm');
    if (!form || form.dataset.contactReady === 'true') return;
    form.dataset.contactReady = 'true';

    const byName = (name) => form.elements.namedItem(name);
    const email = byName('email');
    const website = byName('website_url');
    const noWebsite = document.getElementById('noWebsite');
    const honeypot = byName('company');
    const submit = form.querySelector('button[type="submit"], input[type="submit"]');
    const status = document.getElementById('contactStatus');

    // Keep native Netlify submission available if an integration is incomplete.
    if (!email || !website || !noWebsite || !honeypot || !submit || !status) return;

    const label = form.querySelector('[data-contact-submit-label]') || submit;
    const idleLabel = label.textContent;
    const live = form.dataset.contactBackend === 'netlify'
      && window.location.protocol === 'https:'
      && LIVE_HOSTS.has(window.location.hostname.toLowerCase());
    let pending = false;
    let complete = false;

    // Native validation remains the no-JavaScript fallback. With JavaScript,
    // validation is conditional on the "no website" checkbox.
    form.noValidate = true;
    email.required = true;

    function showStatus(message, state, focus = false) {
      status.textContent = message;
      status.dataset.state = state;
      status.setAttribute('role', state === 'error' ? 'alert' : 'status');
      status.setAttribute('aria-live', state === 'error' ? 'assertive' : 'polite');
      status.hidden = false;
      if (focus) status.focus({ preventScroll: true });
    }

    function syncWebsite() {
      website.required = !noWebsite.checked;
      website.disabled = noWebsite.checked;
      website.setCustomValidity('');
      website.setAttribute('aria-disabled', String(noWebsite.checked));
    }

    function normalizedWebsite(value) {
      const trimmed = value.trim();
      if (!trimmed || /\s/.test(trimmed)) return null;
      const withProtocol = /^[a-z][a-z\d+.-]*:\/\//i.test(trimmed)
        ? trimmed
        : `https://${trimmed}`;
      try {
        const parsed = new URL(withProtocol);
        if (!['http:', 'https:'].includes(parsed.protocol)) return null;
        if (!parsed.hostname.includes('.') || parsed.username || parsed.password) return null;
        return parsed.href;
      } catch (_) {
        return null;
      }
    }

    function validate() {
      email.value = email.value.trim();
      email.setCustomValidity('');
      website.setCustomValidity('');

      if (!email.value || email.validity.typeMismatch
        || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value)) {
        email.setCustomValidity('Bitte geben Sie eine gültige E-Mail-Adresse ein.');
      }
      if (!noWebsite.checked && !normalizedWebsite(website.value)) {
        website.setCustomValidity('Bitte geben Sie Ihre Website-Adresse ein, zum Beispiel ihrbetrieb.ch. Oder wählen Sie «Noch keine Website».');
      }
      const valid = form.checkValidity();
      if (!valid) form.reportValidity();
      return valid;
    }

    function encodeSubmission() {
      const data = new FormData(form);
      data.set('form-name', 'analyse-lead');
      data.set('email', email.value.trim());
      data.set('website_url', noWebsite.checked
        ? 'keine Website vorhanden'
        : normalizedWebsite(website.value));
      data.set('hat_website', noWebsite.checked ? 'nein' : 'ja');
      data.set('company', '');
      for (const name of ['name', 'nachricht']) {
        const field = byName(name);
        data.set(name, field ? field.value.trim() : '');
      }
      return new URLSearchParams(data).toString();
    }

    function clearFieldError(event) {
      if (typeof event.target.setCustomValidity === 'function') {
        event.target.setCustomValidity('');
      }
      if (!pending && status.dataset.state === 'error') status.hidden = true;
    }

    syncWebsite();
    noWebsite.addEventListener('change', syncWebsite);
    form.addEventListener('input', clearFieldError);

    if (!live) {
      showStatus('Dies ist eine Vorschau. Das Formular sendet hier keine Anfrage. Sie erreichen uns über die E-Mail- und WhatsApp-Links.', 'preview');
    }

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (pending || complete) return;

      // A preview server may return 200 for POST / without saving anything.
      // Never treat that response as a successfully delivered enquiry.
      if (!live) {
        showStatus('Dies ist eine Vorschau. Das Formular sendet hier keine Anfrage. Bitte nutzen Sie die E-Mail- oder WhatsApp-Links.', 'preview', true);
        return;
      }
      if (honeypot.value.trim()) {
        showStatus('Ihre Anfrage wurde nicht gesendet. Bitte nutzen Sie den E-Mail- oder WhatsApp-Kontakt.', 'error', true);
        return;
      }
      if (!validate()) return;

      const body = encodeSubmission();
      const controls = Array.from(form.elements).map((control) => ({
        control,
        disabled: control.disabled
      }));
      const controller = new AbortController();
      let timedOut = false;
      const timeout = window.setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, TIMEOUT_MS);

      pending = true;
      form.dataset.state = 'pending';
      form.setAttribute('aria-busy', 'true');
      controls.forEach(({ control }) => { control.disabled = true; });
      label.textContent = 'Wird gesendet …';
      showStatus('Ihre Anfrage wird gesendet …', 'pending');

      try {
        const response = await fetch('/', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body,
          signal: controller.signal,
          credentials: 'same-origin'
        });
        if (!response.ok) throw new Error('Submission was not confirmed.');

        complete = true;
        form.dataset.state = 'success';
        form.hidden = true;
        showStatus('Vielen Dank. Ihre Anfrage wurde übermittelt. Wir melden uns unter der angegebenen E-Mail-Adresse bei Ihnen.', 'success', true);
      } catch (_) {
        form.dataset.state = 'error';
        const message = timedOut
          ? 'Die Bestätigung hat zu lange gedauert. Wir können den Eingang gerade nicht bestätigen. Ihre Angaben bleiben im Formular. Bitte versuchen Sie es später erneut oder schreiben Sie uns direkt.'
          : 'Wir konnten den Eingang Ihrer Anfrage nicht bestätigen. Ihre Angaben bleiben im Formular. Bitte versuchen Sie es erneut oder nutzen Sie E-Mail oder WhatsApp.';
        showStatus(message, 'error', true);
      } finally {
        window.clearTimeout(timeout);
        pending = false;
        form.setAttribute('aria-busy', 'false');
        if (!complete) {
          controls.forEach(({ control, disabled }) => { control.disabled = disabled; });
          label.textContent = idleLabel;
          syncWebsite();
        }
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initContact, { once: true });
  } else {
    initContact();
  }
})();

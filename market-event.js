(() => {
  'use strict';
  const form = document.querySelector('[data-vendor-form]');
  if (!form) return;

  const recipient = form.dataset.email;
  const status = form.querySelector('[data-vendor-status]');
  const preview = form.querySelector('[data-vendor-review]');
  const area = form.querySelector('[data-vendor-email-text]');
  const emailLink = form.querySelector('[data-vendor-email-link]');
  const fields = {
    name: 'Contact name',
    business: 'Business or brand name',
    email: 'Reply email',
    links: 'Website, Instagram, or portfolio',
    offerings: 'What I offer',
    notes: 'Setup notes'
  };

  function prepareEmail() {
    if (!form.reportValidity()) return null;

    const data = new FormData(form);
    const lines = ['LOVEJOY MARKET | VENDOR INTEREST', ''];
    for (const [name, label] of Object.entries(fields)) {
      const value = data.get(name).trim();
      if (value) {
        lines.push(`${label}: ${value}`);
      } else if (form.elements[name].required) {
        status.textContent = `Please fill in ${label.toLowerCase()}.`;
        form.elements[name].focus();
        return null;
      }
    }

    const subject = 'Future LoveJoy Market vendor interest | ' + data.get('business').trim();
    const body = lines.join('\n');
    area.value = `To: ${recipient}\nSubject: ${subject}\n\n${body}`;
    emailLink.href = `mailto:${recipient}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    preview.hidden = false;
    return area.value;
  }

  form.addEventListener('input', () => {
    if (preview.hidden) return;
    preview.hidden = true;
    status.textContent = 'Details updated. Prepare your email again before sending.';
  });

  form.addEventListener('submit', event => {
    event.preventDefault();
    if (!prepareEmail()) return;
    status.textContent = 'Your draft is ready. Open it below and press Send in your email app.';
    emailLink.focus();
  });

  form.querySelector('[data-vendor-copy]').addEventListener('click', async () => {
    const text = prepareEmail();
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      status.textContent = `Copied. Paste your inquiry into an email to ${recipient} and send it.`;
    } catch {
      area.focus();
      area.select();
      status.textContent = `Copy the selected text and email your inquiry to ${recipient}.`;
    }
  });

  form.querySelector('[data-vendor-fields]').disabled = false;
})();

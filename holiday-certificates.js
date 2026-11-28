(() => {
  'use strict';
  const checkoutUrls = {1: 'https://square.link/u/HRMOMDwr', 3: 'https://square.link/u/ImjqVIZs', 6: 'https://square.link/u/T6RVFa7G'};
  const salesEnd = Date.parse('2026-12-24T00:00:00-05:00');

  function refreshCampaign() {
    const sunday = Date.now() >= Date.parse('2026-11-29T00:00:00-05:00');
    document.querySelectorAll('[data-sunday-src]').forEach(img => {
      const desired = sunday ? img.dataset.sundaySrc : img.dataset.saturdaySrc;
      if (img.getAttribute('src') !== desired) img.setAttribute('src', desired);
    });
    document.querySelectorAll('[data-holiday-campaign]').forEach(el => {
      el.textContent = sunday ? 'Holiday gift certificates · Through December 23' : 'Small Business Saturday · November 28';
    });
  }
  refreshCampaign();
  window.addEventListener('pageshow', refreshCampaign);
  setInterval(refreshCampaign, 1000);
  document.querySelectorAll('[data-holiday-carousel]').forEach(carousel => {
    const slides = [...carousel.querySelectorAll('.holiday-slide')];
    const count = carousel.querySelector('[data-holiday-count]');
    let index = 0;
    function show(next) {
      index = (next + slides.length) % slides.length;
      slides.forEach((slide, i) => { slide.hidden = i !== index; });
      count.textContent = `${index + 1} of ${slides.length}`;
    }
    carousel.querySelector('[data-holiday-prev]').addEventListener('click', () => show(index - 1));
    carousel.querySelector('[data-holiday-next]').addEventListener('click', () => show(index + 1));
    carousel.addEventListener('keydown', event => {
      if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
        event.preventDefault();
        show(index + (event.key === 'ArrowRight' ? 1 : -1));
      }
    });
    let start = null;
    const stage = carousel.querySelector('.holiday-stage');
    stage.addEventListener('touchstart', event => {
      start = event.touches.length === 1 ? { x: event.touches[0].clientX, y: event.touches[0].clientY } : null;
    }, { passive: true });
    stage.addEventListener('touchend', event => {
      if (!start || !event.changedTouches.length) return;
      const dx = event.changedTouches[0].clientX - start.x;
      const dy = event.changedTouches[0].clientY - start.y;
      if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) show(index + (dx < 0 ? 1 : -1));
      start = null;
    }, { passive: true });
    stage.addEventListener('touchcancel', () => { start = null; }, { passive: true });
    show(0);
  });

  function refreshSales() {
    const closed = Date.now() >= salesEnd;
    document.querySelectorAll('[data-holiday-buy]').forEach(link => {
      const rawUrl = checkoutUrls[link.dataset.holidayBuy];
      let url;
      try { url = new URL(rawUrl); } catch { url = null; }
      const valid = url && url.protocol === 'https:' && (url.hostname === 'square.link' || url.hostname.endsWith('.square.site'));
      link.hidden = closed;
      if (valid) {
        link.href = url.href;
        link.textContent = 'Buy this certificate';
        link.target = '_blank';
        link.rel = 'noopener';
      }
      const note = link.parentElement.querySelector('[data-holiday-buy-note]');
      if (note) note.hidden = closed || !!valid;
    });
    document.querySelectorAll('.holiday-sale-ended').forEach(el => { el.hidden = !closed; });
  }
  refreshSales();
  window.addEventListener('pageshow', refreshSales);
  setInterval(refreshSales, 60000);

  const form = document.querySelector('[data-holiday-form]');
  if (!form) return;
  const status = form.querySelector('[data-holiday-status]');
  const draft = form.querySelector('[data-holiday-draft]');
  function compose() {
    const name = form.elements.name;
    name.setCustomValidity(name.value.trim() ? '' : 'Enter your name.');
    if (!form.reportValidity()) return null;
    const fields = new FormData(form);
    const subject = 'Holiday tattoo certificate | ' + fields.get('name').trim();
    const body = [
      'HOLIDAY TATTOO CERTIFICATE INQUIRY',
      'Name: ' + fields.get('name').trim(),
      'Email: ' + fields.get('email'),
      'Reason: ' + fields.get('reason'),
      'Session: ' + fields.get('session'),
      'Order number or purchaser: ' + (fields.get('order') || 'Not provided'),
      'Availability: ' + (fields.get('availability') || 'Please help me choose a date'),
      'Ideas or questions: ' + (fields.get('ideas') || 'I would like to develop my design during the included consultation.'),
      '',
      'I understand Jessie will confirm by email. Certificate credit covers my deposit.'
    ].join('\n');
    return { subject, body, full: 'To: hello@lovejoymarket.co\nSubject: ' + subject + '\n\n' + body };
  }
  form.addEventListener('input', () => { form.elements.name.setCustomValidity(''); status.textContent = ''; draft.hidden = true; });
  form.addEventListener('submit', event => {
    event.preventDefault();
    const email = compose();
    if (!email) return;
    location.href = 'mailto:hello@lovejoymarket.co?subject=' + encodeURIComponent(email.subject) + '&body=' + encodeURIComponent(email.body);
    status.textContent = 'Your email draft is ready. Add any photos and press send. If your email app did not open, use Copy inquiry.';
  });
  form.querySelector('[data-holiday-copy]').addEventListener('click', async () => {
    const email = compose();
    if (!email) return;
    try {
      await navigator.clipboard.writeText(email.full);
      status.textContent = 'Copied. Paste into an email to hello@lovejoymarket.co, add any photos, and send.';
    } catch {
      draft.value = email.full;
      draft.hidden = false;
      draft.focus();
      draft.select();
      status.textContent = 'Copy the email below and send it to hello@lovejoymarket.co.';
    }
  });
})();

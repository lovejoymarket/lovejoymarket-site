(() => {
  'use strict';
  const REGULAR_DEPOSIT = 'https://square.link/u/exMcKsyN';
  const MEMORIAL_BOOKING_START = Date.parse('2026-10-27T00:00:00-04:00');
  const MEMORIAL_END = Date.parse('2026-11-01T20:00:00-05:00');
  // Confirmed slot IDs also close any overlapping appointment options.
  const BLOCKED_SLOTS = [];
  const HOUR_MS = 60 * 60 * 1000;
  // One-hour appointments, 15-minute cleanup gaps, and a meal break.
  // Indianapolis changes to standard time on November 1; these are local EST.
  const memorialSlots = ['12:00', '13:15', '14:30', '15:45', '17:30', '18:45', '20:00'].map(time => ({ id: `nov1-${time.replace(':', '')}`, start: `2026-11-01T${time}:00-05:00`, duration: 1, total: 75, deposit: 25, key: 'recuerdame' }));
  const sessions = {
    unsure: { label: 'Not sure, recommend one', total: null, deposit: null, duration: null },
    '1hour': { label: '1-hour session · $100 / $50 deposit', total: 100, deposit: 50, duration: 1 },
    '3hour': { label: '3-hour session · $250 / $125 deposit', total: 250, deposit: 125, duration: 3 },
    fullday: { label: '6-hour session · $500 / $250 deposit', total: 500, deposit: 250, duration: 6 },
    recuerdame: { label: 'Recuérdame · memorial names + dates · $75 / $25 deposit', total: 75, deposit: 25, duration: 1 }
  };
  const sundaySlots = [
    ['nov22-1200', '12:00', '3hour'],
    ['nov22-1200-1hour', '12:00', '1hour'],
    ['nov22-1400', '14:00', '1hour'],
    ['nov22-1530', '15:30', '1hour'],
    ['nov22-1700', '17:00', '1hour']
  ].map(([id, time, key]) => ({
    id,
    start: `2026-11-22T${time}:00-05:00`,
    duration: sessions[key].duration,
    key
  }));
  const dateFormatter = new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Indiana/Indianapolis', weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
  const timeFormatter = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Indiana/Indianapolis', hour: 'numeric', minute: '2-digit' });
  function slotLabel(slot) {
    return slot.label || `${dateFormatter.format(new Date(slot.start))} · ${timeFormatter.format(new Date(slot.start))}`;
  }
  function slotEnd(slot) {
    return Date.parse(slot.start) + slot.duration * HOUR_MS;
  }
  function slotsOverlap(slot, booked) {
    return Date.parse(slot.start) < slotEnd(booked) && Date.parse(booked.start) < slotEnd(slot);
  }
  function getState(now = Date.now()) {
    const stamp = typeof now === 'number' ? now : new Date(now).getTime();
    const memorial = stamp >= MEMORIAL_BOOKING_START && stamp < MEMORIAL_END;
    const phase = memorial ? 'recuerdame' : 'regular';
    const schedule = memorial ? memorialSlots : sundaySlots;
    const booked = schedule.filter(slot => BLOCKED_SLOTS.includes(slot.id));
    const upcoming = schedule.filter(slot => stamp < Date.parse(slot.start));
    return {
      phase,
      slots: upcoming.filter(slot => !booked.some(confirmed => slotsOverlap(slot, confirmed))),
      bookedSlots: booked.filter(slot => stamp < Date.parse(slot.start))
    };
  }
  function availableSessionKeys(state) {
    return ['unsure', '1hour', '3hour', 'fullday'].concat(state.phase === 'recuerdame' && state.slots.length ? ['recuerdame'] : []);
  }
  function sessionInfo(key, state) {
    if (!availableSessionKeys(state).includes(key)) return null;
    return sessions[key] || null;
  }
  function validateRequest(data, now = Date.now()) {
    const state = getState(now);
    const info = sessionInfo(data.session, state);
    if (!info) return 'That session is no longer available. Please choose another session.';
    if (!['none', 'adult', 'child'].includes(data.guest)) return 'Please choose no guest or one guest.';
    if (data.booking_acknowledged !== 'yes' || (data.session !== 'recuerdame' && (data.guests_acknowledged !== 'yes' || data.policies_acknowledged !== 'yes'))) return 'Please read and acknowledge the booking terms, guest guidance, and tattoo policies.';
    if (data.session === 'recuerdame') {
      if (!globalThis.LoveJoyMemorial) return 'Please reload this page to load the memorial text confirmation.';
      const memorialError = globalThis.LoveJoyMemorial.validate(data);
      if (memorialError) return memorialError;
    }
    if (data.session === 'recuerdame' || (data.first_choice && data.first_choice !== 'other')) {
      const slot = state.slots.find(item => item.id === data.first_choice && item.key === data.session);
      if (!slot) return 'That appointment time is no longer available. Please select a current opening.';
      if (data.backup_choice) {
        const backup = state.slots.find(item => item.id === data.backup_choice && item.key === data.session);
        if (!backup || backup.id === slot.id) return 'Please choose a different available backup time or leave it blank.';
      }
    } else if (!(data.availability || '').trim()) return 'Please include your preferred appointment dates and times.';
    return '';
  }
  function createPayload(data, now = Date.now()) {
    const error = validateRequest(data, now);
    if (error) throw new Error(error);
    const state = getState(now);
    const info = sessionInfo(data.session, state);
    const slot = state.slots.find(item => item.id === data.first_choice && item.key === data.session);
    const backup = state.slots.find(item => item.id === data.backup_choice && item.key === data.session);
    const subject = data.certificate ? 'CERTIFICATE INQUIRY | ' + data.name : `TATTOO INQUIRY | ${data.name} | ${info.label}`;
    const lines = [
      'JESSICA LOVEJOY TATTOO INQUIRY', '',
      `Name: ${data.name}`, `Email: ${data.email}`, `Phone: ${data.phone || 'not provided'}`,
      ...(data.certificate ? ['Certificate: '+data.certificate, 'Original hours: '+data.original_hours, 'Requested session: '+(info.duration || 'unsure')+' hours', now < studio.credit ? 'Prepaid pending verification' : 'Credit toward regular pricing only'] : [`Session: ${info.label}`]),
      ...(!data.certificate && info.total !== null ? [`Session total: $${info.total}`, `Deposit: $${info.deposit}`, `Balance at appointment: $${info.total - info.deposit}`] : []),
      ...(slot ? [`Requested appointment: ${slotLabel(slot)} (Eastern)`, `Backup appointment: ${backup ? slotLabel(backup) + ' (Eastern)' : 'none'}`] : [`Preferred dates and times: ${data.availability || 'not provided'}`]),
      `Placement: ${data.placement}`, `Approximate size: ${data.session === 'recuerdame' ? data.memorial_size + ' inches overall' : data.size}`, `Color direction: ${data.session === 'recuerdame' ? data.preferred_color + ' (one ink color)' : data.color || 'not sure'}`,
      ...(data.session === 'recuerdame' ? globalThis.LoveJoyMemorial.payloadLines(data) : []),
      `Guest: ${{ none: 'No guest', adult: 'One adult guest', child: 'One child; bringing them is necessary' }[data.guest]}`,
      'Booking terms acknowledged: yes', 'Guest and child guidance acknowledged: yes', 'Tattoo policies acknowledged: yes',
      '', 'TATTOO IDEA:', data.session === 'recuerdame' ? 'In loving memory. Exact approved text and lettering requested above.' : data.idea, '', 'ADDITIONAL NOTES:', data.notes || 'none',
      '', 'ATTACH BEFORE SENDING: Reference images and a clear photo of the placement area.'
    ];
    return { to: 'hello@lovejoymarket.co', subject, body: lines.join('\n') };
  }
  globalThis.LoveJoyBooking = Object.freeze({ getState, availableSessionKeys, sessionInfo, validateRequest, createPayload, slotLabel });
  if (typeof document === 'undefined') return;

  function memorialOfferMarkup() {
    return `<div class="module-title"><span lang="es">Recuérdame</span> ♡ In Loving Memory</div><div class="module-body"><p><strong>Sunday, November 1 · Memorial names + dates · $75</strong></p><p>$25 deposit toward your total. Appointments from noon; last start at 8 p.m. Eastern.</p><a class="session-button" href="tattoo-recuerdame.html">View details + request a time ♡</a></div>`;
  }
  let renderedKey = '';
  function renderNotices(state) {
    const key = state.phase + ':' + state.slots.map(slot => slot.id).join(',') + ':booked:' + state.bookedSlots.map(slot => slot.id).join(',');
    if (key !== renderedKey) {
      const memorialOpen = state.phase === 'recuerdame' && state.slots.length > 0;
      document.querySelectorAll('[data-booking-tattoo-feature]').forEach(node => { node.hidden = !memorialOpen; });
      document.querySelectorAll('[data-booking-asap-route]').forEach(node => { node.hidden = memorialOpen; });
      document.querySelectorAll('[data-booking-availability-status]').forEach(node => {
        node.textContent = state.slots.length && !memorialOpen
          ? 'Choose a session in the inquiry form to see the posted times.'
          : 'Check the studio calendar for appointment starts or send your preferred dates. I’ll confirm availability with you.';
      });
      document.querySelectorAll('[data-booking-offer]').forEach(node => {
        node.hidden = !memorialOpen;
        node.innerHTML = memorialOpen ? memorialOfferMarkup() : '';
      });
      const strip = memorialOpen ? 'RECUÉRDAME ♡ IN LOVING MEMORY ✦ NOVEMBER 1 ✦ MEMORIAL NAMES + DATES · $75 ✦ $25 DEPOSIT ♡' : 'TATTOOS ♡ INQUIRIES ✦ CUSTOM WORK ✦';
      document.querySelectorAll('[data-booking-strip]').forEach(node => { node.textContent = strip; });
      renderedKey = key;
    }
    document.querySelectorAll('[data-booking-walkin-note]').forEach(node => { node.hidden = Date.now() >= Date.parse('2026-10-25T00:00:00-04:00'); });
  }
  function setOptions(select, options, placeholder, selected) {
    select.replaceChildren();
    if (placeholder) select.add(new Option(placeholder, ''));
    options.forEach(([label, value]) => select.add(new Option(label, value)));
    if (options.some(([, value]) => value === selected)) select.value = selected;
  }
  function populateTimes(form, state, requestedSlot) {
    const key = form.elements.namedItem('session').value;
    const slots = state.slots.filter(slot => slot.key === key);
    const canRequestOtherDates = form.dataset.bookingInquiry === 'general';
    const showTimes = slots.length > 0;
    const first = form.elements.namedItem('first_choice');
    const backup = form.elements.namedItem('backup_choice');
    const options = slots.map(slot => [slotLabel(slot), slot.id]);
    if (showTimes && canRequestOtherDates) options.push(['Another date', 'other']);
    const selected = slots.some(slot => slot.id === requestedSlot) ? requestedSlot : first.value;
    setOptions(first, options, 'Choose a time...', selected);
    if (!first.value && !canRequestOtherDates && slots.length === 1) first.value = slots[0].id;
    first.disabled = !showTimes;
    first.required = showTimes;
    const alternatives = slots.some(slot => slot.id === first.value) ? slots.filter(slot => slot.id !== first.value) : [];
    setOptions(backup, alternatives.map(slot => [slotLabel(slot), slot.id]), 'No backup time', backup.value);
    backup.disabled = !alternatives.length;
    form.querySelector('[data-booking-backup-label]').hidden = backup.disabled;
    form.querySelector('[data-booking-slot-fields]').hidden = !showTimes;
    form.querySelector('[data-booking-slot-note]').hidden = !showTimes;
    const availability = form.elements.namedItem('availability');
    const showAvailability = canRequestOtherDates && (!showTimes || first.value === 'other');
    availability.disabled = !showAvailability;
    availability.required = showAvailability;
    form.querySelector('[data-booking-availability-label]').hidden = !showAvailability || availability.readOnly;
  }
  const lastFormSession = new WeakMap();
  function updateForm(form, state, initialize = false) {
    const fieldset = form.querySelector('[data-booking-fields]');
    const closed = form.querySelector('[data-booking-closed]');
    const mode = form.dataset.bookingInquiry;
    const quick = ['opening', 'memorial'].includes(mode);
    const select = form.elements.namedItem('session');
    const previous = select.value;
    const query = new URLSearchParams(window.location.search);
    const requested = query.get('session');
    const keys = quick
      ? [...new Set(state.slots.map(slot => slot.key))].filter(key => mode !== 'memorial' || key === 'recuerdame')
      : availableSessionKeys(state).filter(key => key !== 'recuerdame');
    const gift = form.dataset.id;
    const prepaid = gift && Date.now() < studio.credit;
    const options = prepaid ? [[form.dataset.hours + '-hour certificate · paid in full', {1:'1hour',3:'3hour',6:'fullday'}[form.dataset.hours]]] : keys.map(key => [sessions[key].label, key]);
    setOptions(select, options, null, previous);
    if (initialize && options.some(([, key]) => key === requested)) select.value = requested;
    if (!select.value && options.length) select.value = options[0][1];
    const closedForm = quick && !options.length;
    fieldset.disabled = closedForm;
    fieldset.hidden = closedForm;
    closed.hidden = !closedForm;
    if (closedForm) return;
    if (lastFormSession.get(form) !== select.value) {
      form.elements.namedItem('booking_acknowledged').checked = false;
      lastFormSession.set(form, select.value);
    }
    populateTimes(form, state, initialize ? query.get('slot') : undefined);
    globalThis.LoveJoyMemorial?.syncForm(form);
    const info = sessionInfo(select.value, state);
    const summary = form.querySelector('[data-booking-summary]');
    const pay = form.querySelector('[data-booking-payment]');
    if (gift) {
      summary.textContent = prepaid ? 'Includes 20 minutes to plan together. No deposit due.' : 'Your verified unused payment counts toward regular prices and the deposit. Wait for Jessie to confirm the balance.';
      form.querySelector('[data-booking-payment-ack]').textContent = 'I accept the certificate policies. My appointment requires verification, approval and confirmation.';
      pay.hidden = true;
      return;
    }
    if (!info || info.total === null) {
      summary.textContent = 'Tell me your idea and I will recommend the right session. Your session price and deposit will be confirmed before booking.';
      form.querySelector('[data-booking-payment-ack]').textContent = 'I understand my appointment is confirmed once my tattoo and time are approved and my nonrefundable deposit is received. The deposit is applied toward my total.';
      pay.hidden = true;
      return;
    }
    const memorial = select.value === 'recuerdame';
    summary.textContent = `${info.duration}-hour appointment · $${info.total} total · $${info.deposit} nonrefundable deposit toward your total · $${info.total - info.deposit} due at your appointment.${memorial ? ' Recuérdame applies to approved memorial tattoos held November 1, 2026 only. Stencil placement and aftercare are included in your one-hour block.' : ''}`;
    form.querySelector('[data-booking-payment-ack]').textContent = memorial ? 'I have read the event details and regular tattoo policies, including the memorial-only limits, $25 nonrefundable deposit toward the $75 total, and one-guest rule. I understand my appointment requires approval and payment.' : `I understand the $${info.deposit} deposit is nonrefundable, is applied toward my $${info.total} session, and leaves a $${info.total - info.deposit} balance. My appointment is confirmed once my tattoo and time are approved and my deposit is received.`;
    if (memorial) {
      pay.hidden = true;
      return;
    }
    form.querySelector('[data-booking-payment-title]').textContent = `Session deposit · $${info.deposit}`;
    form.querySelector('[data-booking-payment-copy]').textContent = `Pay the matching Square deposit after I approve your idea and appointment time. Total: $${info.total}. Remaining balance: $${info.total - info.deposit}.`;
    const link = form.querySelector('[data-booking-deposit]');
    link.href = REGULAR_DEPOSIT;
    link.hidden = false;
    link.textContent = `Pay the $${info.deposit} deposit ♡`;
    pay.hidden = false;
  }
  function formData(form) {
    return Object.fromEntries([...new FormData(form)].map(([key, value]) => [key, key === 'memorial_text' || key === 'memorial_confirm' ? String(value) : String(value).trim()]));
  }
  function checkedPayload(form) {
    const status = form.querySelector('[data-booking-status]');
    if (form.querySelector('[data-booking-fields]').disabled) { status.textContent = 'Please use the regular tattoo inquiry to request another date.'; return null; }
    const policy = form.querySelector('[data-booking-policy-check]');
    if (policy.disabled || !policy.checked) { status.textContent = 'Please open the tattoo policies, then check the agreement box.'; return null; }
    if (!form.reportValidity()) return null;
    const data = formData(form);
    const now = Date.now();
    const error = validateRequest(data, now);
    if (error) { status.textContent = error; updateForm(form, getState(now)); return null; }
    return createPayload(data, now);
  }
  function enableInlinePolicies(form) {
    const disclosure = form.querySelector('[data-inline-policies]');
    if (!disclosure) return;
    const content = disclosure.querySelector('[data-policy-content]');
    const check = form.querySelector('[data-booking-policy-check]');
    let loading = false;
    disclosure.addEventListener('toggle', async () => {
      if (!disclosure.open || loading || content.dataset.ready) return;
      loading = true;
      content.textContent = 'Loading policies…';
      try {
        const response = await fetch(disclosure.querySelector('a').href);
        if (!response.ok) throw new Error();
        const page = new DOMParser().parseFromString(await response.text(), 'text/html');
        const grid = page.querySelector('.tattoo-policy-grid');
        const preparation = page.querySelector('[data-appointment-preparation]');
        if (!grid || !preparation || !grid.querySelector('strong')) throw new Error();
        const rules = [...grid.children].filter(rule => !rule.matches('.holiday-notice'));
        const depositLink = grid.querySelector('a[href*="square.link"]');
        depositLink?.remove();
        content.replaceChildren(...rules, preparation);
        content.dataset.ready = 'true';
        check.disabled = false;
        form.querySelector('[data-booking-policy-note]').textContent = 'Check the agreement box after reading the policies.';
      } catch {
        content.textContent = 'Use the full policy page below to read the policies.';
      } finally {
        loading = false;
      }
    });
  }

  function enableInquiryDraft(form) {
    const clear = form.querySelector('[data-clear-draft]');
    if (!clear) return;
    const key = 'lovejoy.tattoo-inquiry.draft.v1' + (form.dataset.id || '');
    const fields = ['name', 'email', 'phone', 'session', 'placement', 'size', 'color', 'availability', 'guest', 'idea', 'notes'];
    let storage;
    try {
      storage = window.sessionStorage;
      const saved = JSON.parse(storage.getItem(key));
      if (saved) {
        for (const name of fields) {
          const field = form.elements.namedItem(name);
          if (typeof saved[name] !== 'string') continue;
          if (name === 'session' && new URLSearchParams(location.search).has('session')) continue;
          if (field.options && ![...field.options].some(option => option.value === saved[name])) continue;
          field.value = saved[name];
        }
        const state = getState();
        updateForm(form, state);
        if (saved.session === form.elements.namedItem('session').value) {
          const first = form.elements.namedItem('first_choice');
          if ([...first.options].some(option => option.value === saved.first_choice)) {
            first.value = saved.first_choice;
            populateTimes(form, state);
            const backup = form.elements.namedItem('backup_choice');
            if ([...backup.options].some(option => option.value === saved.backup_choice)) backup.value = saved.backup_choice;
          }
        }
        clear.hidden = false;
      }
    } catch { /* The inquiry still works when browser storage is unavailable. */ }
    function save() {
      try {
        const draft = Object.fromEntries([...fields, 'first_choice', 'backup_choice'].map(name => [name, form.elements.namedItem(name).value]));
        storage.setItem(key, JSON.stringify(draft));
        clear.hidden = false;
      } catch { /* Browser storage may be disabled. */ }
    }
    form.addEventListener('input', save);
    form.addEventListener('change', save);
    clear.addEventListener('click', () => {
      try { storage.removeItem(key); } catch { /* Storage is optional. */ }
      form.reset();
      form.elements.namedItem('session').value = 'unsure';
      updateForm(form, getState(), true);
      clear.hidden = true;
      form.querySelector('[data-booking-status]').textContent = 'Draft cleared.';
    });
  }
  const forms = [...document.querySelectorAll('[data-booking-inquiry]')];
  function initialize(form) {
    form.bookingPayload = () => checkedPayload(form);
    updateForm(form, getState(), true);
    if (form.dataset.bookingInquiry === 'general' && new URLSearchParams(location.search).get('month') === '2026-12') {
      const dates = form.elements.namedItem('availability');
      if (!dates.value) dates.value = 'December 2026';
      dates.previousElementSibling.textContent = 'Preferred December dates and times *';
    }
    enableInquiryDraft(form);
    enableInlinePolicies(form);
    form.elements.namedItem('session').addEventListener('change', () => updateForm(form, getState()));
    form.elements.namedItem('first_choice').addEventListener('change', () => populateTimes(form, getState()));
    form.querySelector('[data-booking-policy-link]').addEventListener('click', () => {
      form.querySelector('[data-booking-policy-check]').disabled = false;
      form.querySelector('[data-booking-policy-note]').textContent = 'Check the agreement box after reading the policies.';
    });
    form.addEventListener('submit', event => {
      event.preventDefault();
      const payload = checkedPayload(form);
      if (!payload) return;
      form.querySelector('[data-booking-status]').textContent = 'Your email is ready. Add your reference images and placement photo, then press send.';
      window.location.href = `mailto:${payload.to}?subject=${encodeURIComponent(payload.subject)}&body=${encodeURIComponent(payload.body)}`;
    });
    form.querySelector('[data-booking-copy]').addEventListener('click', async () => {
      const payload = checkedPayload(form);
      if (!payload) return;
      const status = form.querySelector('[data-booking-status]');
      try {
        await navigator.clipboard.writeText(`${payload.subject}\n\n${payload.body}`);
        status.textContent = `Copied. Paste into an email to ${payload.to}, attach your photos, and send.`;
      } catch (error) { status.textContent = 'Please use the email button to create your inquiry.'; }
    });
  }
  forms.filter(form=>!form.hasAttribute('data-certificate')).forEach(initialize);
  window.startGiftInquiry = () => {
    const form = document.querySelector('[data-certificate]');
    for (const [name,value] of [['certificate',form.dataset.id],['original_hours',form.dataset.hours]]) {
      const input=document.createElement('input');
      input.type='hidden'; input.name=name; input.value=value;
      form.append(input);
    }
    initialize(form);
    form.dispatchEvent(new Event('giftready'));
  };
  function refresh() {
    const state = getState();
    renderNotices(state);
    forms.filter(form=>form.bookingPayload).forEach(form => updateForm(form, state));
  }
  const initialState = getState();
  renderNotices(initialState);
  setInterval(refresh, 30000);
  window.addEventListener('focus', refresh);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
})();



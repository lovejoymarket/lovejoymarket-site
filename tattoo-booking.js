(() => {
  'use strict';
  const REGULAR_DEPOSIT = 'https://square.link/u/exMcKsyN';
  const MEMORIAL_DEPOSIT = 'https://square.link/u/FXkaEyNw';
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
  const dateFormatter = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Indiana/Indianapolis', weekday: 'long', month: 'long', day: 'numeric' });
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
    const subject = `TATTOO INQUIRY | ${data.name} | ${info.label}`;
    const lines = [
      'JESSICA LOVEJOY TATTOO INQUIRY', '',
      `Name: ${data.name}`, `Email: ${data.email}`, `Phone: ${data.phone || 'not provided'}`,
      `Session: ${info.label}`,
      ...(info.total !== null ? [`Session total: $${info.total}`, `Deposit: $${info.deposit}`, `Balance at appointment: $${info.total - info.deposit}`] : []),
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
  const escape = value => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  function openingLink(slot) {
    const query = new URLSearchParams({ session: slot.key, slot: slot.id });
    return `tattoo-inquiry.html?${query}#tattoo-inquiry`;
  }
  globalThis.LoveJoyBooking = Object.freeze({ getState, availableSessionKeys, sessionInfo, validateRequest, createPayload, slotLabel });
  if (typeof document === 'undefined') return;

  const sundayPopup = document.querySelector('dialog[data-sunday-openings]');
  function popupTimePickers(slots, selectedId = '') {
    const groups = new Map();
    for (const slot of slots) {
      if (!groups.has(slot.key)) groups.set(slot.key, []);
      groups.get(slot.key).push(slot);
    }
    const oneHour = groups.get('1hour') || [];
    const threeHour = groups.get('3hour') || [];
    const sharesTime = oneHour.some(short => threeHour.some(long => slotsOverlap(short, long)));
    const pickers = ['1hour', '3hour'].filter(key => groups.has(key)).map(key => {
      const session = sessions[key];
      const options = groups.get(key).map(slot => {
        const startLabel = escape(timeFormatter.format(Date.parse(slot.start)).replace(':00', ''));
        const endLabel = escape(timeFormatter.format(slotEnd(slot)).replace(':00', ''));
        return `<option value="${escape(slot.id)}"${slot.id === selectedId ? ' selected' : ''}>${startLabel} to ${endLabel}</option>`;
      });
      return `<label class="sunday-popup-group">
        <span class="sunday-popup-group-heading">
          <strong>${session.duration}-hour tattoo session</strong>
          <span>$${session.total}</span>
        </span>
        <select name="${key}" data-sunday-popup-choice aria-label="${session.duration}-hour appointment time">
          <option value="">Choose a time</option>${options.join('')}
        </select>
      </label>`;
    }).join('');
    return pickers + (sharesTime ? '<p class="sunday-popup-flex-note">The noon and 2 PM one-hour spots are available if the noon 3-hour slot is free.</p>' : '');
  }
  function selectedSundayId() {
    return [...sundayPopup.querySelectorAll('[data-sunday-popup-choice]')].find(select => select.value)?.value || '';
  }
  function openSundayPopup(state, automatic = false) {
    if (!sundayPopup || typeof sundayPopup.showModal !== 'function' || state.phase !== 'regular' || !state.slots.length) return false;
    if (sundayPopup.open) return true;
    const firstSlot = state.slots[0];
    const storageKey = `lovejoySundayOpeningsV3:${firstSlot.start.slice(0, 10)}:${sundayPopup.dataset.sundayOpenings}`;
    try {
      if (automatic && sessionStorage.getItem(storageKey)) return false;
    } catch {}
    sundayPopup.innerHTML = `
      <div class="sunday-popup-header">
        <div class="sunday-popup-sparkles" aria-hidden="true"><span>✦</span><span>♡</span><span>✧</span><span>✦</span></div>
        <button class="sunday-popup-close" type="button" aria-label="Close Sunday tattoo openings" autofocus>×</button>
        <h2 id="sunday-popup-title">Sunday tattoos <span aria-hidden="true">♡</span></h2>
        <p id="sunday-popup-date">${escape(dateFormatter.format(new Date(firstSlot.start)))} · Eastern</p>
      </div>
      <form class="sunday-popup-body" data-sunday-popup-picker>
        <div class="sunday-popup-groups">${popupTimePickers(state.slots)}</div>
        <button type="submit" class="sunday-popup-continue" disabled>Start inquiry ♡</button>
        <p class="sunday-popup-status" data-sunday-popup-status role="status"></p>
      </form>`;
    sundayPopup.showModal();
    try { sessionStorage.setItem(storageKey, 'seen'); } catch {}
    return true;
  }

  function memorialOfferMarkup() {
    return `<div class="module-title"><span lang="es">Recuérdame</span> ♡ In Loving Memory</div><div class="module-body"><p><strong>Sunday, November 1 · Memorial names + dates · $75</strong></p><p>$25 deposit toward your total. Appointments from noon; last start at 8 p.m. Eastern.</p><a class="session-button" href="tattoo-recuerdame.html">View details + request a time ♡</a></div>`;
  }
  let renderedKey = '';
  function renderNotices(state) {
    const key = state.phase + ':' + state.slots.map(slot => slot.id).join(',') + ':booked:' + state.bookedSlots.map(slot => slot.id).join(',');
    if (key !== renderedKey) {
      const memorialOpen = state.phase === 'recuerdame' && state.slots.length > 0;
      const sundayOpen = state.phase === 'regular' && state.slots.length > 0;
      document.querySelectorAll('[data-booking-tattoo-feature]').forEach(node => { node.hidden = !memorialOpen; });
      document.querySelectorAll('[data-booking-asap-route]').forEach(node => { node.hidden = memorialOpen; });
      document.querySelectorAll('[data-booking-offer]').forEach(node => {
        node.hidden = !memorialOpen;
        node.innerHTML = memorialOpen ? memorialOfferMarkup() : '';
      });
      document.querySelectorAll('button[data-sunday-openings-trigger]').forEach(button => { button.hidden = !sundayOpen; });
      const strip = memorialOpen ? 'RECUÉRDAME ♡ IN LOVING MEMORY ✦ NOVEMBER 1 ✦ MEMORIAL NAMES + DATES · $75 ✦ $25 DEPOSIT ♡' : 'TATTOOS ♡ INQUIRIES ✦ CUSTOM WORK ✦';
      document.querySelectorAll('[data-booking-strip]').forEach(node => { node.textContent = strip; });
      document.querySelectorAll('[data-home-booking-link]').forEach(link => {
        const label = memorialOpen ? 'Recuérdame memorial tattoo availability' : sundayOpen ? 'Sunday tattoo openings' : 'Tattoo inquiries';
        link.href = memorialOpen ? 'tattoo-recuerdame.html#tattoo-inquiry-form' : sundayOpen ? 'tattoo-get-in-asap.html#current-openings' : 'tattoo-inquiry.html';
        link.setAttribute('aria-label', label);
        if (sundayOpen) link.setAttribute('aria-haspopup', 'dialog');
        else link.removeAttribute('aria-haspopup');
        link.querySelector('[data-home-booking-strip]').textContent = sundayOpen ? 'TATTOOS ♡ SUNDAY OPENINGS' : strip;
      });
      if (sundayPopup?.open) {
        if (sundayOpen) {
          sundayPopup.querySelector('.sunday-popup-groups').innerHTML = popupTimePickers(state.slots, selectedSundayId());
          sundayPopup.querySelector('.sunday-popup-continue').disabled = !selectedSundayId();
        } else {
          sundayPopup.close();
        }
      }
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
    form.querySelector('[data-booking-availability-label]').hidden = !showAvailability;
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
    const options = keys.map(key => [sessions[key].label, key]);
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
    if (!info || info.total === null) {
      summary.textContent = 'Tell me your idea and I will recommend the right session. Your session price and deposit will be confirmed before booking.';
      form.querySelector('[data-booking-payment-ack]').textContent = 'I understand my appointment is confirmed once my tattoo and time are approved and my nonrefundable deposit is received. The deposit is applied toward my total.';
      pay.hidden = true;
      return;
    }
    const memorial = select.value === 'recuerdame';
    summary.textContent = `${info.duration}-hour appointment · $${info.total} total · $${info.deposit} nonrefundable deposit toward your total · $${info.total - info.deposit} due at your appointment.${memorial ? ' Recuérdame applies to approved memorial tattoos held November 1, 2026 only. Stencil placement and aftercare are included in your one-hour block.' : ''}`;
    form.querySelector('[data-booking-payment-ack]').textContent = memorial ? 'I have read the event details and regular tattoo policies, including the memorial-only limits, $25 nonrefundable deposit toward the $75 total, and one-guest rule. I understand my appointment requires approval and payment.' : `I understand the $${info.deposit} deposit is nonrefundable, is applied toward my $${info.total} session, and leaves a $${info.total - info.deposit} balance. My appointment is confirmed once my tattoo and time are approved and my deposit is received.`;
    form.querySelector('[data-booking-payment-title]').textContent = memorial ? 'Already approved? · $25 deposit' : `Session deposit · $${info.deposit}`;
    form.querySelector('[data-booking-payment-copy]').textContent = memorial ? 'Pay only after Jessica has approved your text, lettering, placement, color, and appointment time. Your $25 nonrefundable deposit applies toward the $75 total; $50 is due at your appointment. Use the same name and email as your inquiry. Requested ink is secured after payment, subject to availability.' : `Send your inquiry and use the matching Square deposit option. Total: $${info.total}. Remaining balance: $${info.total - info.deposit}.`;
    const link = form.querySelector('[data-booking-deposit]');
    link.href = memorial ? MEMORIAL_DEPOSIT : REGULAR_DEPOSIT;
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
  const forms = [...document.querySelectorAll('[data-booking-inquiry]')];
  forms.forEach(form => {
    updateForm(form, getState(), true);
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
  });
  function refresh() {
    const state = getState();
    renderNotices(state);
    forms.forEach(form => updateForm(form, state));
  }
  const initialState = getState();
  renderNotices(initialState);
  if (sundayPopup) {
    sundayPopup.addEventListener('click', event => {
      if (event.target === sundayPopup || event.target.closest('.sunday-popup-close')) sundayPopup.close();
    });
    sundayPopup.addEventListener('change', event => {
      const select = event.target;
      if (!select.matches('[data-sunday-popup-choice]')) return;
      sundayPopup.querySelectorAll('[data-sunday-popup-choice]').forEach(other => {
        if (other !== select) other.value = '';
      });
      sundayPopup.querySelector('.sunday-popup-continue').disabled = !select.value;
      sundayPopup.querySelector('[data-sunday-popup-status]').textContent = '';
    });
    sundayPopup.addEventListener('submit', event => {
      if (!event.target.matches('[data-sunday-popup-picker]')) return;
      event.preventDefault();
      const selected = selectedSundayId();
      const state = getState();
      const slot = state.slots.find(opening => opening.id === selected);
      if (!slot) {
        renderNotices(state);
        sundayPopup.querySelector('[data-sunday-popup-status]').textContent = 'Choose an available time to continue.';
        return;
      }
      sundayPopup.close();
      window.location.assign(openingLink(slot));
    });
    document.querySelectorAll('[data-sunday-openings-trigger]').forEach(trigger => {
      trigger.addEventListener('click', event => {
        if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        if (openSundayPopup(getState())) event.preventDefault();
      });
    });
    if (!sundayPopup.hasAttribute('data-sunday-openings-manual')) openSundayPopup(initialState, true);
  }
  setInterval(refresh, 30000);
  window.addEventListener('focus', refresh);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
})();



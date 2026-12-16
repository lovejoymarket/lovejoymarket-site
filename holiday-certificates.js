(() => {
  'use strict';
  // Fishers is on Eastern Standard Time at each of these campaign boundaries.
  const dates = {
    opens: Date.parse('2026-11-28T00:00:00-05:00'),
    sunday: Date.parse('2026-11-29T00:00:00-05:00'),
    closes: Date.parse('2026-12-24T00:00:00-05:00'),
    credit: Date.parse('2027-03-01T00:00:00-05:00')
  };
  const campaigns = {
    preview: {
      label: 'Small Business Saturday · November 28',
      headline: 'Pick your time in my studio.',
      intro: 'My custom tattoo gift certificates go on sale November 28. Pick one out for yourself or someone you love. We can spend the session on one piece or a few little ones.',
      action: 'See the sessions'
    },
    saturday: {
      label: 'Small Business Saturday · November 28',
      headline: 'Pick your time in my studio.',
      intro: 'Pick up a tattoo gift certificate for yourself or someone you love. We can spend the session on one custom piece or a few little ones.',
      action: 'Choose your session'
    },
    holiday: {
      label: 'Holiday gift certificates · Through December 23',
      headline: 'Gift a custom tattoo session.',
      intro: 'You pick the session. They get to sit down with me and decide what we’re making. You can pick up a certificate for yourself, too.',
      action: 'Shop gift certificates'
    },
    booking: {
      label: 'Holiday certificate booking',
      headline: 'Let’s get you on the books.',
      intro: 'Open your gift email to request a date, or contact me below. Come in by February 28, 2027 to use your holiday tattoo time.',
      action: 'Book with your certificate'
    },
    credit: {
      label: 'Holiday certificate credit',
      headline: 'Put your credit toward your next tattoo.',
      intro: 'The unused amount you paid is yours to put toward a tattoo at my regular prices. It also covers the deposit. Use your gift link or contact me below.',
      action: 'Book with your credit'
    }
  };
  let campaignTimer;
  let previousPhase;

  function phaseAt(time) {
    if (time < dates.opens) return 'preview';
    if (time < dates.sunday) return 'saturday';
    if (time < dates.closes) return 'holiday';
    if (time < dates.credit) return 'booking';
    return 'credit';
  }

  function updateCampaign() {
    const now = Date.now();
    const phase = phaseAt(now);
    if (phase !== previousPhase) {
      previousPhase = phase;
      const copy = campaigns[phase];
      const isSale = phase === 'saturday' || phase === 'holiday';
      const saleOver = now >= dates.closes;
      const useHolidayArt = now >= dates.sunday;
      document.querySelectorAll('[data-holiday-promotion]').forEach(promotion => {
        promotion.toggleAttribute('data-holiday-active', isSale);
      });
      document.querySelectorAll('.holiday-feature').forEach(feature => {
        feature.classList.toggle('holiday-booking-only', saleOver);
        feature.querySelector('[data-holiday-carousel]').hidden = saleOver;
        feature.querySelectorAll('[data-holiday-offer]').forEach(el => { el.hidden = saleOver; });
        feature.querySelector('[data-holiday-campaign]').textContent = copy.label;
        feature.querySelector('[data-holiday-headline]').textContent = copy.headline;
        feature.querySelector('[data-holiday-intro]').textContent = copy.intro;
        const action = feature.querySelector('[data-holiday-action]');
        action.textContent = copy.action;
        action.setAttribute('href', saleOver ? action.dataset.book : action.dataset.shop);
        if (!saleOver) {
          feature.querySelectorAll('[data-sunday-src]').forEach(img => {
            const src = useHolidayArt ? img.dataset.sundaySrc : img.dataset.saturdaySrc;
            if (img.getAttribute('src') !== src) img.setAttribute('src', src);
            img.alt = useHolidayArt ? img.dataset.sundayAlt : img.dataset.saturdayAlt;
          });
        }
      });

      document.querySelectorAll('[data-holiday-buy]').forEach(link => { link.hidden = !isSale; });
      document.querySelectorAll('[data-holiday-prelaunch]').forEach(el => { el.hidden = phase !== 'preview'; });
      document.querySelectorAll('.holiday-sale-ended').forEach(el => { el.hidden = !saleOver; });

      document.querySelectorAll('[data-holiday-announcement]').forEach(link => {
        link.textContent = saleOver ? copy.action : phase === 'preview'
          ? 'Custom tattoo gift certificates ♡ Opening November 28' : 'Custom tattoo gift certificates ♡ Through December 23';
        link.setAttribute('href', saleOver ? 'holiday-certificates.html#inquiry' : 'holiday-certificates.html');
      });
      if (saleOver) {
        document.querySelectorAll('.holiday-notice').forEach(link => {
          link.setAttribute('href', 'holiday-certificates.html#inquiry');
          link.querySelector('strong').textContent = copy.headline;
          link.querySelector('span').textContent = copy.intro;
        });
      }
    }
    clearTimeout(campaignTimer);
    const nextDate = Object.values(dates).find(date => date > now);
    if (nextDate) {
      campaignTimer = setTimeout(updateCampaign, Math.min(nextDate - now, 2147483647));
    }
  }
  updateCampaign();
  window.addEventListener('pageshow', updateCampaign);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) updateCampaign();
  });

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

document.addEventListener('click', function(event) {
  const trigger = event.target.closest?.('.holiday-controls button,.holiday-button,.holiday-text-link,.holiday-notice');
  if (!trigger || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const rect = trigger.getBoundingClientRect();
  const x = event.detail ? event.clientX : rect.left + rect.width / 2;
  const y = event.detail ? event.clientY : rect.top + rect.height / 2;
  for (let i = 0; i < 12; i++) {
    const spark = document.createElement('span');
    const angle = i * Math.PI / 6 + Math.random() * .25;
    const reach = 28 + Math.random() * 48;
    spark.className = 'lj-spark';
    spark.textContent = i % 3 ? '✦' : '✧';
    spark.setAttribute('aria-hidden','true');
    spark.style.left = x + 'px';
    spark.style.top = y + 'px';
    spark.style.color = ['#ff3594','#a91c59','#ffd1e4'][i % 3];
    spark.style.setProperty('--dx', Math.cos(angle) * reach + 'px');
    spark.style.setProperty('--dy', Math.sin(angle) * reach + 'px');
    spark.style.setProperty('--spin', (i * 17) + 'deg');
    document.body.append(spark);
    setTimeout(() => spark.remove(), 700);
  }
});

document.querySelectorAll('.holiday-price').forEach(card=>{
  const heading=card.querySelector('h3');
  const pick=document.createElement('button');
  pick.type='button';
  pick.textContent=heading.textContent+' ♡';
  pick.setAttribute('aria-pressed','false');
  pick.onclick=()=>{
    document.querySelectorAll('.holiday-price button').forEach(b=>b.setAttribute('aria-pressed',String(b===pick)));
    const hours=card.querySelector('[data-holiday-buy]').dataset.holidayBuy;
    const field=document.querySelector('[data-holiday-form] select[name=session]');
    if(field) field.selectedIndex=['1','3','6'].indexOf(hours)+1;
    document.querySelector('#lj-choice').textContent='Selected: '+hours+' hour'+(hours==='1'?'':'s')+'. Choose this length at Square when purchasing.';
  };
  heading.replaceChildren(pick);
});
document.querySelector('.holiday-prices')?.insertAdjacentHTML('afterend','<p id="lj-choice" role="status"></p>');

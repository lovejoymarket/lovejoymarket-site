/* Shared navigation compatibility for pages outside this upload package. */
(() => {
  document.querySelectorAll('a[href="events.html"], a[href="events-calendar.html"]').forEach((link) => {
    link.href = 'popups.html';
    if (link.closest('nav#primary-nav')) {
      link.textContent = 'Pop-Ups';
    } else {
      const updateText = (node) => {
        if (node.nodeType === Node.TEXT_NODE) {
          node.textContent = node.textContent.replace(/Events/g, 'Pop-Ups')
            .replace(/events/g, 'pop-ups')
            .replace(/calendar/gi, 'pop-ups');
        } else {
          Array.from(node.childNodes).forEach(updateText);
        }
      };
      updateText(link);
    }
  });
})();

const menuButton = document.querySelector('[data-menu-button]');
const menu = document.querySelector('[data-menu]');

if (menuButton && menu) {
  menuButton.addEventListener('click', () => {
    const open = menu.classList.toggle('open');
    menuButton.setAttribute('aria-expanded', String(open));
  });
}


// Cache glossy tiles so the maze and falling blocks only paint gradients once per color and size.
const jellyTiles=new Map();
function drawGlint(ctx,x,y,r){
  ctx.save();
  ctx.fillStyle='#ffffffcb';
  ctx.beginPath();ctx.ellipse(x,y,r*.32,r*.13,-.42,0,Math.PI*2);ctx.fill();
  ctx.restore();
}
function drawJellyTile(ctx,x,y,size,color){
  const key=size+':'+color;
  let tile=jellyTiles.get(key);
  if(!tile){
    tile=document.createElement('canvas');
    tile.width=tile.height=Math.ceil(size*2);
    const c=tile.getContext('2d');
    c.scale(2,2);
    c.beginPath();
    if(c.roundRect)c.roundRect(0,0,size,size,size*.3);
    else c.rect(0,0,size,size);
    c.fillStyle=color;c.fill();
    const gloss=c.createLinearGradient(0,0,0,size);
    gloss.addColorStop(0,'#ffffffc0');
    gloss.addColorStop(.48,'#ffffff08');
    gloss.addColorStop(.88,'#41083c55');
    gloss.addColorStop(1,'#ffdbf0aa');
    c.fillStyle=gloss;c.fill();
    drawGlint(c,size*.29,size*.22,size*.58);
    jellyTiles.set(key,tile);
  }
  ctx.drawImage(tile,x,y,size,size);
}

/* Starcade carousel helper.
   Standalone game pages remain active because they have no data-arcade-panel ancestor. */
function lovejoyArcadeGameIsActive(node) {
  const panel = node?.closest?.('[data-arcade-panel]');
  return !panel || panel.dataset.arcadeActive === 'true';
}

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// One quiet layer behind the page. Click bursts use a separate foreground layer.
function buildAmbientStars() {
  const layer = document.querySelector('.ambient-stars') || document.createElement('div');
  if (!layer.isConnected) {
    layer.className = 'ambient-stars';
    layer.setAttribute('aria-hidden','true');
    document.body.prepend(layer);
  }
  const glyphs = ['♥','✦','·','⋆','♡','✧','·','★'];
  for (let i=0; i<20; i++) {
    const stream = document.createElement('span');
    const length = 5 + Math.floor(Math.random()*5);
    const speed = 17 + Math.random()*13;
    stream.textContent = Array.from({length}, () =>
      glyphs[Math.floor(Math.random()*glyphs.length)]).join('\n');
    stream.style.left = (2 + (i*61 % 96)) + '%';
    stream.style.animationDuration = speed + 's';
    stream.style.animationDelay = -speed*((i+Math.random())%7)/7 + 's';
    layer.appendChild(stream);
  }
}
buildAmbientStars();


/* LoveJoy Extremely Scientific Quiz */
(() => {
  const root = document.querySelector('#lovejoy-quiz');
  if (!root) return;

  const questions = [
    {
      id: 'nerves',
      heading: 'quiz-q1.png',
      headingAlt: 'before the needle hit...',
      prompt: 'Your nervous system before the needle hit was basically:',
      options: [
        { label: 'Quietly confident. I had already made peace with the situation.', scores: { systems: 2, empiricist: 1 }, value: 'quietly_confident' },
        { label: 'Running a private statistical risk analysis while acting normal.', scores: { empiricist: 2, semiotic: 1, systems: 1 }, value: 'risk_analysis' },
        { label: 'One deep breath away from accidental enlightenment.', scores: { existential: 2, semiotic: 1 }, value: 'accidental_enlightenment' },
        { label: 'Pretending I was not nervous with Oscar-level commitment.', scores: { menace: 2, existential: 1 }, value: 'performing_calm' }
      ]
    },
    {
      id: 'appointment_mode',
      heading: 'quiz-q2.png',
      headingAlt: 'during the appointment...',
      prompt: 'At some point during the appointment you became:',
      options: [
        { label: 'The professional yapper. Full director’s commentary.', scores: { menace: 2, empiricist: 1 }, value: 'professional_yapper' },
        { label: 'A tasteful houseplant. Present, hydrated, mostly motionless.', scores: { existential: 2, systems: 1 }, value: 'tasteful_houseplant' },
        { label: 'A hot little systems thinker monitoring every detail.', scores: { systems: 3, empiricist: 1 }, value: 'systems_thinker' },
        { label: 'A documentary subject with a suspicious amount of lore.', scores: { semiotic: 2, repeat: 1, menace: 1 }, value: 'documentary_lore' }
      ]
    },
    {
      id: 'priority',
      heading: 'quiz-q3.png',
      headingAlt: 'what mattered most?',
      prompt: 'Be serious for literally one question. What mattered most to you?',
      options: [
        { label: 'The art being stupid good.', scores: { semiotic: 2, repeat: 2 }, value: 'art' },
        { label: 'Feeling understood without having to over-explain myself.', scores: { menace: 2, existential: 1 }, value: 'understood' },
        { label: 'The room, the energy, the whole experience feeling right.', scores: { existential: 2, semiotic: 1 }, value: 'vibe' },
        { label: 'Precision, cleanliness, competence. I notice everything.', scores: { empiricist: 2, systems: 2 }, value: 'precision' }
      ]
    },
    {
      id: 'return_intent',
      heading: 'quiz-q4.png',
      headingAlt: 'would you do it again?',
      prompt: 'Would you let Jessie tattoo you again?',
      options: [
        { label: 'I am already planning the next one. This is becoming a body of work.', scores: { repeat: 4, semiotic: 1 }, value: 'already_planning' },
        { label: 'Yes, obviously. Why are we pretending this is undecided?', scores: { empiricist: 1, systems: 1, menace: 1 }, value: 'yes_obviously' },
        { label: 'Probably, after my bank account exits its recovery era.', scores: { existential: 2, repeat: 1 }, value: 'bank_recovery' },
        { label: 'I need to emotionally process what just happened first.', scores: { menace: 2, semiotic: 1 }, value: 'emotionally_processing' }
      ]
    },
    {
      id: 'object',
      heading: 'quiz-q5.png',
      headingAlt: 'pick one. no explanation.',
      prompt: 'Do not intellectualize this. Pick the object that feels correct:',
      options: [
        { label: '8-ball', scores: { semiotic: 2, empiricist: 1 }, value: '8_ball' },
        { label: 'cherry', scores: { empiricist: 1, menace: 2 }, value: 'cherry' },
        { label: 'lighter', scores: { systems: 1, menace: 1, repeat: 1 }, value: 'lighter' },
        { label: 'disco ball', scores: { existential: 2, repeat: 1 }, value: 'disco_ball' }
      ]
    }
  ];

  const results = {
    semiotic: {
      title: 'THE SEMIOTIC THIRST TRAP',
      image: 'quiz-result-semiotic.png',
      copy: [
        'You do not get tattoos. You acquire symbols and then accidentally turn them into a private mythology. You noticed the composition, the subtext, and at least one thing nobody else in the room was thinking about. Mildly dangerous amount of eye contact. Strong chance your tattoo has footnotes.',
        'You entered the appointment as a person and left as an interpretive framework. Everything means something to you, including the fact that you insist it does not. Visually literate, psychologically nosy, and just flirtatious enough to make semiotics inconvenient.'
      ]
    },
    existential: {
      title: 'THE WELL-DRESSED EXISTENTIAL CRISIS',
      image: 'quiz-result-existential.png',
      copy: [
        'You arrived aesthetically coherent and metaphysically unstable, which is basically a dress code. Pain did not scare you nearly as much as the possibility of making the wrong symbolic choice. Somehow this was charming.',
        'Your exterior says “I thought this through.” Your interior says “but what is permanence, really?” You managed to have excellent taste while quietly confronting the abyss. The abyss noticed the outfit.'
      ]
    },
    empiricist: {
      title: 'THE FLIRTATIOUS EMPIRICIST',
      image: 'quiz-result-empiricist.png',
      copy: [
        'You require evidence, competence, and exactly enough chemistry to compromise the control group. You asked good questions, watched everything, and absolutely evaluated the entire experience while pretending to be casual.',
        'You are data-driven until somebody has nice eyes and excellent linework. Then suddenly the methodology gets flexible. Observant, discerning, and absolutely capable of turning “I liked the vibe” into a twelve-point internal rubric.'
      ]
    },
    systems: {
      title: 'THE HOT LITTLE SYSTEMS THINKER',
      image: 'quiz-result-systems.png',
      copy: [
        'You did not “pick a tattoo.” You conducted a small urban-planning study on your own body. Placement had logic. Scale had logic. Your vibe has infrastructure. Unfortunately, this is attractive.',
        'Nothing about you is random except the parts you have deliberately categorized as random. You clocked the setup, the process, the proportions, the workflow, and probably an inefficient cable somewhere. Your aesthetic has a backend.'
      ]
    },
    menace: {
      title: 'THE EMOTIONALLY AVAILABLE MENACE',
      image: 'quiz-result-menace.png',
      copy: [
        'You treated the appointment like a controlled environment for spontaneous character development. You laughed at pain, overshared with excellent timing, and left with both a tattoo and at least one new theory about yourself.',
        'You are remarkably self-aware for somebody actively choosing chaos. You probably said something devastatingly insightful and then followed it with “anywayyyy.” Charming. Concerning. Great appointment energy.'
      ]
    },
    repeat: {
      title: 'THE REPEAT OFFENDER WITH A THESIS',
      image: 'quiz-result-repeat.png',
      copy: [
        'One tattoo was never the assignment. You are building a body of work and, apparently, a supporting argument. You will return with references, a concept, three screenshots, and the phrase “hear me out.” Jessie will hear you out.',
        'You are not collecting tattoos. You are developing a visual research practice on skin. The project scope continues to expand. There is no final draft. Your next reference folder already exists and we both know it.'
      ]
    }
  };

  const addenda = [
    'peer-reviewed addendum: your answer to the object question was statistically useless and spiritually essential.',
    'confidence interval: 87% ± whatever your moon sign is doing.',
    'clinical recommendation: hydrate, tip your artist, and resist the urge to turn this result into lore. you will not resist.',
    'methodology: five questions, zero ethics-board approval, one extremely confident conclusion.',
    'sample size: you. conclusions: reckless but compelling.',
    'secondary finding: your aesthetic decision-making appears to be flirting with consciousness itself.'
  ];

  const intro = root.querySelector('[data-quiz-intro]');
  const panel = root.querySelector('[data-quiz-panel]');
  const resultPanel = root.querySelector('[data-quiz-result]');
  const startButton = root.querySelector('[data-quiz-start]');
  const heading = root.querySelector('[data-quiz-heading]');
  const questionText = root.querySelector('[data-quiz-question]');
  const optionsWrap = root.querySelector('[data-quiz-options]');
  const progress = root.querySelector('[data-quiz-progress]');
  const nextButton = root.querySelector('[data-quiz-next]');
  const backButton = root.querySelector('[data-quiz-back]');
  const resultImage = root.querySelector('[data-result-image]');
  const resultCopy = root.querySelector('[data-result-copy]');
  const resultAddendum = root.querySelector('[data-result-addendum]');
  const retakeButton = root.querySelector('[data-quiz-retake]');
  const shareButton = root.querySelector('[data-share-result]');
  const shareStatus = root.querySelector('[data-share-status]');

  let current = 0;
  let answers = Array(questions.length).fill(null);
  let currentResult = null;

  function showQuestion() {
    const q = questions[current];
    progress.textContent = `question ${current + 1} of ${questions.length}`;
    heading.src = q.heading;
    heading.alt = q.headingAlt;
    questionText.textContent = q.prompt;
    optionsWrap.replaceChildren();

    q.options.forEach((option, optionIndex) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'quiz-option';
      button.textContent = option.label;
      button.dataset.optionIndex = String(optionIndex);
      if (answers[current] === optionIndex) button.classList.add('is-selected');

      button.addEventListener('click', () => {
        answers[current] = optionIndex;
        optionsWrap.querySelectorAll('.quiz-option').forEach((item) => item.classList.remove('is-selected'));
        button.classList.add('is-selected');
        nextButton.disabled = false;
      });

      optionsWrap.appendChild(button);
    });

    backButton.style.visibility = current === 0 ? 'hidden' : 'visible';
    nextButton.disabled = answers[current] === null;
    nextButton.textContent = current === questions.length - 1 ? 'diagnose me ✦' : 'next question →';
  }

  function calculateResult() {
    const totals = Object.keys(results).reduce((acc, key) => ({ ...acc, [key]: 0 }), {});
    const responseData = {};

    questions.forEach((q, qIndex) => {
      const selectedIndex = answers[qIndex];
      const selected = q.options[selectedIndex];
      responseData[q.id] = selected.value;
      Object.entries(selected.scores).forEach(([key, amount]) => {
        totals[key] += amount;
      });
    });

    const ranked = Object.entries(totals).sort((a, b) => b[1] - a[1]);
    const bestScore = ranked[0][1];
    const close = ranked.filter(([,score]) => score >= bestScore - 1);
    const chosen = close[Math.floor(Math.random() * close.length)][0];
    const result = results[chosen];
    const copy = result.copy[Math.floor(Math.random() * result.copy.length)];
    const addendum = addenda[Math.floor(Math.random() * addenda.length)];

    currentResult = { key: chosen, title: result.title, copy, addendum };
    resultImage.src = result.image;
    resultImage.alt = result.title.toLowerCase();
    resultCopy.textContent = copy;
    resultAddendum.textContent = addendum;

    const payload = {
      submitted_at: new Date().toISOString(),
      answers: responseData,
      scores: totals,
      result: chosen
    };

    // Local capture works immediately. A central collector can be added later
    // by setting window.LOVEJOY_QUIZ_ENDPOINT to a POST endpoint.
    try {
      const stored = JSON.parse(localStorage.getItem('lovejoyQuizSubmissions') || '[]');
      stored.push(payload);
      localStorage.setItem('lovejoyQuizSubmissions', JSON.stringify(stored.slice(-100)));
    } catch (error) {
      // Quiz still works if storage is blocked.
    }

    const endpoint = window.LOVEJOY_QUIZ_ENDPOINT;
    if (endpoint) {
      fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        keepalive: true
      }).catch(() => {});
    }
  }

  function showResult() {
    calculateResult();
    panel.hidden = true;
    resultPanel.hidden = false;
    shareStatus.textContent = '';
    resultPanel.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'nearest' });
  }

  startButton.addEventListener('click', () => {
    intro.hidden = true;
    resultPanel.hidden = true;
    panel.hidden = false;
    current = 0;
    answers = Array(questions.length).fill(null);
    showQuestion();
  });

  nextButton.addEventListener('click', () => {
    if (answers[current] === null) return;
    if (current === questions.length - 1) {
      showResult();
      return;
    }
    current += 1;
    showQuestion();
  });

  backButton.addEventListener('click', () => {
    if (current === 0) return;
    current -= 1;
    showQuestion();
  });

  retakeButton.addEventListener('click', () => {
    resultPanel.hidden = true;
    panel.hidden = false;
    current = 0;
    answers = Array(questions.length).fill(null);
    showQuestion();
  });

  shareButton.addEventListener('click', async () => {
    if (!currentResult) return;
    const shareText = `${currentResult.title} | ${currentResult.copy} lovejoymarket.co`;
    try {
      if (navigator.share) {
        await navigator.share({
          title: 'My LoveJoy diagnosis',
          text: shareText,
          url: window.location.href
        });
        shareStatus.textContent = 'diagnosis released into the ecosystem ♡';
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(shareText);
        shareStatus.textContent = 'copied. go be annoying in the group chat ♡';
      } else {
        shareStatus.textContent = 'screenshot it like it is 2007 ♡';
      }
    } catch (error) {
      shareStatus.textContent = '';
    }
  });
})();


/* Tattoo inquiry -> structured email */
(() => {
  const form = document.querySelector('[data-tattoo-inquiry]');
  if (!form) return;

  const status = form.querySelector('[data-tattoo-status]');
  const copyButton = form.querySelector('[data-tattoo-copy]');
  const destination = form.dataset.email || 'hello@lovejoymarket.co';

  function value(name) {
    const field = form.elements.namedItem(name);
    return field ? String(field.value || '').trim() : '';
  }

  function buildInquiry() {
    const lines = [
      'LOVEJOY TATTOO INQUIRY',
      '',
      `Name: ${value('name')}`,
      `Email: ${value('email')}`,
      `Phone: ${value('phone') || 'not provided'}`,
      `Session: ${value('session')}`,
      `Placement: ${value('placement')}`,
      `Approx. size: ${value('size')}`,
      `Color direction: ${value('color')}`,
      `Availability: ${value('availability') || 'not provided'}`,
      '',
      'IDEA:',
      value('idea'),
      '',
      'OTHER NOTES:',
      value('notes') || 'none',
      '',
      'ATTACHMENTS TO ADD BEFORE SENDING:',
      '- reference images',
      '- clear photo of the exact placement area',
      '- photos of existing tattoo work in/near the area, if applicable'
    ];
    return lines.join('\n');
  }

  function subject() {
    const name = value('name') || 'Client';
    const session = value('session') || 'Tattoo';
    return `TATTOO INQUIRY | ${name} | ${session}`;
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!form.reportValidity()) return;

    const body = buildInquiry();
    const mailto = `mailto:${encodeURIComponent(destination)}?subject=${encodeURIComponent(subject())}&body=${encodeURIComponent(body)}`;
    status.textContent = 'Email ready. Add the reference and placement photos before you send it, gorgeous. ♡';
    window.location.href = mailto;
  });

  if (copyButton) {
    copyButton.addEventListener('click', async () => {
      if (!form.reportValidity()) return;
      const text = `${subject()}\n\n${buildInquiry()}`;
      try {
        await navigator.clipboard.writeText(text);
        status.textContent = 'Copied. Go paste it into an email to ' + destination + ' and add your photos. ✦';
      } catch (error) {
        status.textContent = 'The browser is being possessive. Use “create my inquiry email” instead.';
      }
    });
  }
})();


/* Event inquiry -> structured email */
(() => {
  const forms = document.querySelectorAll('[data-event-inquiry]');
  if (!forms.length) return;

  function formValue(form, name) {
    const field = form.elements.namedItem(name);
    return field ? String(field.value || '').trim() : '';
  }

  function formChoice(form, name) {
    const field = form.elements.namedItem(name);
    if (!field || field.tagName !== 'SELECT') return formValue(form, name);
    const option = field.options[field.selectedIndex];
    return option ? String(option.textContent || option.value || '').trim() : '';
  }

  function buildPrivate(form) {
    return [
      'LOVEJOY PRIVATE EVENT INQUIRY',
      '',
      `Name: ${formValue(form,'name')}`,
      `Email: ${formValue(form,'email')}`,
      `Phone: ${formValue(form,'phone') || 'not provided'}`,
      `Event type: ${formValue(form,'event_type')}`,
      `Estimated guests: ${formValue(form,'guests')}`,
      `Preferred date / range: ${formValue(form,'date') || 'flexible / not provided'}`,
      `Preferred time / duration: ${formValue(form,'time') || 'not provided'}`,
      `Budget range: ${formValue(form,'budget') || 'not provided'}`,
      '',
      'EVENT CONCEPT:',
      formValue(form,'concept'),
      '',
      'SPACE / SETUP NEEDS:',
      formValue(form,'needs') || 'none listed'
    ].join('\n');
  }

  function buildLoveJoy(form) {
    return [
      'LOVEJOY POP-UP / COLLABORATION INQUIRY',
      '',
      `Name / organization: ${formValue(form,'name')}`,
      `Email: ${formValue(form,'email')}`,
      `Phone: ${formValue(form,'phone') || 'not provided'}`,
      `Role: ${formChoice(form,'role')}`,
      `Collaboration type: ${formChoice(form,'program')}`,
      `Website / social: ${formValue(form,'timing') || 'not provided'}`,
      '',
      'THE PITCH:',
      formValue(form,'concept'),
      '',
      'WHAT I / WE BRING:',
      formValue(form,'bring'),
      '',
      'WHAT I / WE NEED FROM LOVEJOY:',
      formValue(form,'needs') || 'none listed',
      '',
      'LINKS:',
      formValue(form,'links') || 'none provided',
      '',
      'ATTACHMENTS:',
      'Add any deck, images, references, or files that would help Jessie understand the idea before sending.'
    ].join('\n');
  }

  forms.forEach((form) => {
    const type = form.dataset.inquiryType;
    const destination = form.dataset.email || 'hello@lovejoymarket.co';
    const status = form.querySelector('[data-event-status]');
    const copyButton = form.querySelector('[data-event-copy]');

    if (type === 'lovejoy') {
      const requestedEvent = new URLSearchParams(window.location.search).get('event');
      const program = form.elements.namedItem('program');
      if (requestedEvent && program && [...program.options].some((option) => option.value === requestedEvent)) {
        program.value = requestedEvent;
      }
    }

    function build() {
      return type === 'private' ? buildPrivate(form) : buildLoveJoy(form);
    }

    function subject() {
      const name = formValue(form,'name') || 'Inquiry';
      if (type === 'private') {
        return `PRIVATE EVENT INQUIRY | ${name} | ${formValue(form,'event_type') || 'Event'}`;
      }
      return `LOVEJOY POP-UP OUTREACH | ${formChoice(form,'program') || 'Event'} | ${name}`;
    }

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (!form.reportValidity()||(type==='private'&&(!form.studioRecheck||!await form.studioRecheck()))) return;
      const mailto = `mailto:${encodeURIComponent(destination)}?subject=${encodeURIComponent(subject())}&body=${encodeURIComponent(build())}`;
      if (status) status.textContent = 'Email ready. Add anything useful before you send it, cutie. ✦';
      window.location.href = mailto;
    });

    if (copyButton) {
      copyButton.addEventListener('click', async () => {
        if (!form.reportValidity()||(type==='private'&&(!form.studioRecheck||!await form.studioRecheck()))) return;
        const text = `${subject()}\n\n${build()}`;
        try {
          await navigator.clipboard.writeText(text);
          if (status) status.textContent = `Copied. Go paste it into an email to ${destination}. ♡`;
        } catch (error) {
          if (status) status.textContent = 'The browser is being possessive. Use the email button instead.';
        }
      });
    }
  });
})();

/* LoveJoy Starcade - original retro space shooter */
(() => {
  const canvas = document.querySelector('[data-lovejoy-game]');
  if (!canvas) return;

  const ctx = canvas.getContext('2d');
  const scoreEl = document.querySelector('[data-game-score]');
  const livesEl = document.querySelector('[data-game-lives]');
  const waveEl = document.querySelector('[data-game-wave]');
  const highEl = document.querySelector('[data-game-high]');
  const highCard = document.querySelector('[data-high-score-card]');
  const scoreboardHigh = document.querySelector('[data-scoreboard-high]');
  const overlay = document.querySelector('[data-game-overlay]');
  const startBtn = document.querySelector('[data-game-start]');
  const resetBtn = document.querySelector('[data-game-reset]');
  const leftBtn = document.querySelector('[data-game-left]');
  const rightBtn = document.querySelector('[data-game-right]');
  const fireBtn = document.querySelector('[data-game-fire]');

  const W = canvas.width;
  const H = canvas.height;
  const keys = new Set();
  const highKey = 'lovejoyStarcadeHighScore';

  let running = false;
  let raf = 0;
  let score = 0;
  let lives = 3;
  let wave = 1;
  let player;
  let bullets = [];
  let sparkles = [];
  let enemies = [];
  let waveTime, nextDive, shots, shield, triple, cooldown;
  let gesturePointerId = null;
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let lastFrame = 0;

  function getHigh() {
    const value = Number(localStorage.getItem(highKey) || 0);
    return Number.isFinite(value) ? value : 0;
  }

  function setHigh(value) {
    try {
      localStorage.setItem(highKey, String(value));
    } catch (error) {}
  }

  function refreshHigh() {
    const high = getHigh();
    const text = String(high).padStart(4,'0');
    if (highEl) highEl.textContent = text;
    if (highCard) highCard.textContent = text;
    if (scoreboardHigh) scoreboardHigh.textContent = text;
  }

  function resetState() {
    score = 0;
    lives = 3;
    wave = 1;
    player = { x: W/2 - 14, y: H - 38, w: 28, h: 16, speed: 3.7 };
    bullets = [];
    sparkles = [];
    keys.clear();
    gesturePointerId = null;
    shield = triple = cooldown = 0;
    makeWave();
    updateHud();
    refreshHigh();
  }

  const bonusWave = () => wave % 4 === 0;
  const twin = () => player.w > 28;

  function setTwin(enabled) {
    const center = player.x + player.w/2;
    player.w = enabled ? 60 : 28;
    player.x = Math.max(8, Math.min(W-player.w-8, center-player.w/2));
  }

  function makeWave() {
    waveTime = 0;
    nextDive = 2700;
    shots = [];
    bullets = [];
    enemies = [];
    const rows = bonusWave() ? 2 : Math.min(3 + Math.floor((wave-1)/2), 5);
    for (let row=0; row<rows; row++) {
      for (let col=0; col<8; col++) {
        const offset = col-3.5;
        const bend = [0, 3.5-Math.abs(offset), Math.abs(offset)][(wave-1)%3];
        const delay = row*225 + Math.floor(col/2)*110;
        enemies.push({
          x:-30, y:-30, w:18, h:17, alive:true, phase:(row+col)%3,
          homeX:W/2-9+offset*44, homeY:42+row*32+bend*14,
          side:col%2 ? 1 : -1, delay, dive:null
        });
      }
    }
    moveFormation(0);
  }

  function moveFormation(dt) {
    const speed = Math.min(2,1+(wave-1)*.09);
    const sway = Math.sin(waveTime*.0011*speed)*28;
    for (const e of enemies) {
      if (!e.alive) continue;
      const x = e.homeX+sway;
      const y = e.homeY+Math.sin(waveTime*.002+e.homeX*.012)*6;
      if (bonusWave()) {
        const age = Math.max(0,waveTime-e.delay);
        e.x = x;
        e.y = e.homeY + 60 + 54*Math.sin(age*.003+e.homeX*.014) - Math.max(0,1-age/900)*250;
        continue;
      }
      const d = e.dive;
      if (d) {
        d.age += dt;
        // A warning ring precedes each dive. Lock the target before descending.
        if (d.age < 520) continue;
        const t = (d.age-520)/d.duration;
        if (t < 1) {
          e.x = d.x+(d.aim-d.x)*t+Math.sin(t*Math.PI*2)*d.curve;
          e.y = d.y+(H+20-d.y)*t*t;
          if (!d.fired && t>.28) {
            d.fired = true;
            shots.push({x:e.x+6,y:e.y+16,w:6,h:10,vx:(d.aim-e.x)/1800,vy:.17+.028*speed});
          }
          continue;
        }
        e.dive = null;
        e.delay = waveTime;
      }
      const entry = Math.min(1,Math.max(0,(waveTime-e.delay)/1000));
      e.x = x + (1-entry)**2*(W/2+e.side*225-x) + e.side*42*Math.sin(entry*Math.PI*2)*(1-entry);
      e.y = y-(1-entry)**2*(y+30)+Math.sin(entry*Math.PI)*64;
    }
    if (!bonusWave() && waveTime >= nextDive) {
      const ready = enemies.filter(e=>e.alive && !e.dive && waveTime-e.delay>=1000);
      const count = wave%3===0 && ready.length>1 ? 2 : 1;
      for(let i=0;i<count && ready.length;i++){
        const e=ready.splice(Math.floor(Math.random()*ready.length),1)[0];
        const aim = Math.max(36,Math.min(W-54,player.x+player.w/2-9+(i ? e.side*75 : 0)));
        e.dive={age:-i*350,x:e.x,y:e.y,aim,curve:e.x<W/2?30:-30,duration:2050/speed};
      }
      nextDive=waveTime+Math.max(1050,2250/speed);
    }
  }

  function updateHud() {
    if (scoreEl) scoreEl.textContent = String(score).padStart(4,'0');
    if (livesEl) livesEl.textContent = lives;
    if (waveEl) waveEl.textContent = wave;

    if (score > getHigh()) {
      setHigh(score);
      refreshHigh();
    }
  }

  function fire() {
    if (!running || cooldown>0) return;
    cooldown = (triple>0 ? 145 : 190) - Math.min(50, (wave-1)*8);
    for (const offset of twin() ? [14,46] : [14]) {
      const x=player.x+offset, y=player.y-8;
      for(const vx of triple>0 ? [-.18,0,.18] : [0]){
        bullets.push({x:x-2,y,w:4,h:10,vx});
      }
      spawnSparkles(x,y,4,.9);
    }
  }

  function rects(a,b) {
    return a.x < b.x+b.w && a.x+a.w > b.x && a.y < b.y+b.h && a.y+a.h > b.y;
  }

  function spawnSparkles(x, y, count=10, energy=1) {
    if(reduceMotion.matches) return;
    for (let i = 0; i < count; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const speed = (.25 + Math.random() * 1.5) * energy;
      sparkles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: .65 + Math.random() * .45,
        size: 1.3 + Math.random() * 2.8,
        pink: Math.random() > .48
      });
    }

    // Keep this deliberately small so iPhones do not become space heaters.
    if (sparkles.length > 150) sparkles.splice(0, sparkles.length - 150);
  }

  function drawTinySparkle(x, y, size, alpha=1, pink=false) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, alpha);
    ctx.fillStyle = pink ? '#ff2d8d' : '#fff8ec';
    ctx.shadowColor = pink ? '#ff2d8d' : '#fff8ec';
    ctx.shadowBlur = size * 2.2;
    ctx.fillRect(x - size, y - 1, size * 2, 2);
    ctx.fillRect(x - 1, y - size, 2, size * 2);
    ctx.restore();
  }

  function updateSparkles(dt) {
    const step = dt / 16.67;
    sparkles.forEach((s) => {
      s.x += s.vx * step;
      s.y += s.vy * step;
      s.vx *= .985;
      s.vy *= .985;
      s.life -= .026 * step;
    });
    sparkles = sparkles.filter((s) => s.life > 0);
  }

  function endGame(message) {
    running = false;
    cancelAnimationFrame(raf);
    if (score > getHigh()) setHigh(score);
    refreshHigh();
    overlay.hidden = false;
    overlay.querySelector('strong').textContent = message;
    overlay.querySelector('span').textContent = `score ${String(score).padStart(4,'0')} · wave ${wave}`;
    startBtn.textContent = 'play again ✦';
  }

  function hitPlayer() {
    if (twin()) setTwin(false);
    else lives -= 1;
    updateHud();
    if (lives <= 0) {
      endGame('GAME OVER, BABE');
      return true;
    }
    shield=1800;
    triple=0;
    shots=[];
    spawnSparkles(player.x+14,player.y,22,1.6);
    return false;
  }

  function update(dt) {
    waveTime+=dt;
    cooldown-=dt;
    shield=Math.max(0,shield-dt);
    triple=Math.max(0,triple-dt);
    const move = player.speed * (dt/16.67);
    if (keys.has('ArrowLeft') || keys.has('a') || keys.has('A')) player.x -= move;
    if (keys.has('ArrowRight') || keys.has('d') || keys.has('D')) player.x += move;
    player.x = Math.max(8, Math.min(W-player.w-8, player.x));
    if(keys.has(' ') || gesturePointerId!==null) fire();
    updateSparkles(dt);
    moveFormation(dt);

    for (const b of bullets) {
      b.y-=.46*dt;
      b.x+=b.vx*dt;
      const e=enemies.find(e=>e.alive && e.y>=0 && rects(b,e));
      if(!e)continue;
      const diving=e.dive && e.dive.age>=520;
      if(diving) triple=4600;
      spawnSparkles(e.x+9,e.y+8,diving?32:15,diving?2:1.35);
      e.alive=false;
      b.spent=true;
      score+=bonusWave()?30:diving?40:10;
      updateHud();
    }
    bullets=bullets.filter(b=>!b.spent && b.y+b.h>0 && b.x>-4 && b.x<W);
    for(const b of shots){b.x+=b.vx*dt;b.y+=b.vy*dt;}
    shots=shots.filter(b=>b.y<H);
    if(!shield && (shots.some(b=>rects(player,b)) ||
       enemies.some(e=>e.alive && e.dive && rects(player,e)))){
      if(hitPlayer())return;
    }
    const cleared = enemies.every(e=>!e.alive);
    if (cleared || (bonusWave() && waveTime>=10000)) {
      if (cleared) {
        score += bonusWave() ? 500 : 50;
        setTwin(true);
        spawnSparkles(player.x+30,player.y,30,2);
      }
      wave++;
      makeWave();
      updateHud();
    }
  }

  function drawHeartTarget(x,y,phase) {
    ctx.save();
    ctx.translate(x,y);
    ctx.fillStyle=phase===1?'#ff2d8d':'#fff8ec';
    ctx.beginPath();
    ctx.moveTo(9,17);
    ctx.bezierCurveTo(-7,5,5,-3,9,5);
    ctx.bezierCurveTo(13,-3,25,5,9,17);
    ctx.fill();
    ctx.shadowBlur=0;
    ctx.fillStyle=phase===2?'#07182c':'#ff86c2';
    ctx.beginPath();ctx.arc(9,9,1.3,0,Math.PI*2);ctx.fill();
    drawGlint(ctx,5,5,7);
    ctx.restore();
  }

  function drawSmileyTarget(x,y,phase) {
    ctx.fillStyle=phase===1?'#ff2d8d':'#fff8ec';
    ctx.beginPath();ctx.arc(x+9,y+8,8,0,Math.PI*2);ctx.fill();
    ctx.shadowBlur=0;
    ctx.fillStyle=ctx.strokeStyle='#07182c';
    for(const dx of [6,12]){
      ctx.beginPath();ctx.arc(x+dx,y+7,1.1,0,Math.PI*2);ctx.fill();
    }
    ctx.lineCap='round';ctx.lineWidth=1.4;
    ctx.beginPath();ctx.arc(x+9,y+9,3.3,.25,Math.PI-.25);ctx.stroke();
    drawGlint(ctx,x+6,y+3,7);
  }

  function drawLoveJoyTarget(x,y,phase) {
    const t = performance.now() / 260;
    const cx = x + 9;
    const cy = y + 8;

    ctx.save();
    ctx.shadowColor = phase === 1 ? '#ff2d8d' : '#fff8ec';
    ctx.shadowBlur = 7 + 3 * (.5 + .5 * Math.sin(t + phase));

    if (phase % 2 === 0) drawHeartTarget(x,y,phase);
    else drawSmileyTarget(x,y,phase);

    ctx.restore();

    // Two tiny orbiting sparkles per target. Enough to read as glitter,
    // not enough to bully mobile performance.
    for (let i = 0; i < 2; i += 1) {
      const angle = t * (.42 + i*.11) + phase + i * Math.PI;
      const orbit = 13 + i * 3;
      const twinkle = .28 + .65 * (.5 + .5 * Math.sin(t*2 + phase + i));
      drawTinySparkle(
        cx + Math.cos(angle) * orbit,
        cy + Math.sin(angle) * orbit,
        1.2 + twinkle * 1.6,
        twinkle,
        (phase + i) % 2 === 0
      );
    }
  }

  function draw() {
    const t = performance.now() / 420;

    ctx.fillStyle = '#07182c';
    ctx.fillRect(0,0,W,H);

    // Twinkling starfield instead of static dots.
    for (let i=0;i<34;i+=1) {
      const x = (i*73 + wave*17) % W;
      const y = (i*47 + score) % H;
      const twinkle = .08 + .28 * (.5 + .5 * Math.sin(t + i*.63));
      ctx.save();
      ctx.globalAlpha = twinkle;
      ctx.fillStyle = i % 5 === 0 ? '#ff2d8d' : '#fff8ec';
      ctx.fillRect(x,y,i % 7 === 0 ? 2 : 1,i % 7 === 0 ? 2 : 1);
      ctx.restore();
    }

    enemies.forEach((e) => {
      if(!e.alive) return;
      if(e.dive){
        ctx.save();
        ctx.strokeStyle='#ffdf72';
        ctx.lineWidth=2;
        ctx.beginPath();
        ctx.arc(e.x+9,e.y+8,e.dive.age<520?16:12,0,Math.PI*2);
        ctx.stroke();
        ctx.restore();
      }
      drawLoveJoyTarget(e.x,e.y,e.phase);
    });

    ctx.save();
    ctx.fillStyle='#ffdf72';
    for(const b of shots){
      ctx.beginPath();ctx.ellipse(b.x+3,b.y+5,3,5,0,0,Math.PI*2);ctx.fill();
    }
    if(shield){
      ctx.strokeStyle='#92f3ff';
      ctx.lineWidth=2;
      ctx.beginPath();ctx.ellipse(player.x+player.w/2,player.y+8,player.w/2+8,22,0,0,Math.PI*2);ctx.stroke();
    }
    ctx.textAlign='center';
    ctx.font='bold 14px Verdana, sans-serif';
    const banner = bonusWave() ? '✦ BONUS · '+Math.ceil((10000-waveTime)/1000)+'s · PERFECT +500 ✦'
      : waveTime<1500 ? '♡ WAVE '+wave+(twin()?' · TWIN SHIPS':'')+(wave%3===0?' · DOUBLE DIVE':'')
      : triple ? '✦ '+(twin()?'SIX':'TRIPLE')+' SHOT  '+(triple/1000).toFixed(1)+'s ✦' : '';
    ctx.fillText(banner,W/2,21);
    ctx.restore();

    // Sparkly laser shots.
    bullets.forEach((b, i) => {
      ctx.save();
      ctx.fillStyle = '#ff2d8d';
      ctx.shadowColor = '#ff2d8d';
      ctx.shadowBlur = 9;
      ctx.fillRect(b.x,b.y,b.w,b.h);
      ctx.restore();

      const pulse = .45 + .45 * (.5 + .5 * Math.sin(t*3 + i));
      drawTinySparkle(b.x + b.w/2, b.y + b.h + 3, 1.3 + pulse, pulse, i % 2 === 0);
    });

    // Hit/muzzle glitter particles.
    sparkles.forEach((s) => {
      drawTinySparkle(s.x, s.y, s.size * Math.max(.45,s.life), s.life, s.pink);
    });

    for (const offset of twin() ? [0,32] : [0]) {
      ctx.save();
      ctx.translate(player.x+offset,player.y);
      const hull=ctx.createLinearGradient(0,0,0,17);
      hull.addColorStop(0,'#fff');
      hull.addColorStop(.42,offset?'#7defff':'#ff9ade');
      hull.addColorStop(1,offset?'#5383ff':'#ff2d8d');
      ctx.shadowColor=offset?'#70eaff':'#ff77c8';
      ctx.shadowBlur=8;
      ctx.fillStyle=hull;
      ctx.beginPath();ctx.moveTo(0,16);
      ctx.quadraticCurveTo(14,-17,28,16);
      ctx.quadraticCurveTo(14,12,0,16);ctx.fill();
      ctx.fillStyle='#fff8ec';
      ctx.beginPath();ctx.arc(14,8,4,0,Math.PI*2);ctx.fill();
      drawGlint(ctx,12,5,5);
      ctx.restore();
    }

    // Tiny animated sparkle halo around the player.
    for (let i=0;i<3;i+=1) {
      const angle = -t*.35 + i*(Math.PI*2/3);
      const orbitX = 19 + i*2;
      const orbitY = 12 + i;
      const twinkle = .3 + .65 * (.5 + .5*Math.sin(t*2+i));
      drawTinySparkle(
        player.x + player.w/2 + Math.cos(angle)*orbitX,
        player.y + player.h/2 + Math.sin(angle)*orbitY,
        1.4 + twinkle*1.5,
        twinkle,
        i % 2 === 0
      );
    }
  }

  function loop(ts) {
    if (!running) return;
    if (!lovejoyArcadeGameIsActive(canvas) || document.hidden || document.querySelector('dialog[open],.lovejoy-text-overlay.is-open')) {
      keys.clear();
      gesturePointerId=null;
      lastFrame = ts;
      raf = requestAnimationFrame(loop);
      return;
    }
    const dt = Math.min(32, ts - lastFrame || 16.67);
    lastFrame = ts;
    update(dt);
    draw();
    if (running) raf = requestAnimationFrame(loop);
  }

  function start() {
    resetState();
    overlay.hidden = true;
    running = true;
    lastFrame = performance.now();
    draw();
    raf = requestAnimationFrame(loop);
  }

  function press(key) { keys.add(key); }
  function release(key) { keys.delete(key); }

  window.addEventListener('keydown', (event) => {
    if (!lovejoyArcadeGameIsActive(canvas)) return;
    if (['ArrowLeft','ArrowRight',' ','a','A','d','D'].includes(event.key)) {
      if (running) event.preventDefault();
      if (!running) return;
      press(event.key);
      if (event.key === ' ') fire();
    }
  });
  window.addEventListener('keyup', (event) => release(event.key));

  function holdButton(button,key) {
    if (!button) return;
    ['pointerdown','touchstart'].forEach((name) => button.addEventListener(name, (e) => {
      e.preventDefault();
      press(key);
    }, { passive:false }));
    ['pointerup','pointercancel','pointerleave','touchend'].forEach((name) => button.addEventListener(name, (e) => {
      e.preventDefault();
      release(key);
    }, { passive:false }));
  }

  holdButton(leftBtn,'ArrowLeft');
  holdButton(rightBtn,'ArrowRight');

  if (fireBtn) {
    fireBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); fire(); });
    fireBtn.addEventListener('touchstart', (e) => { e.preventDefault(); fire(); }, { passive:false });
  }

  // Tap for one shot or keep holding while steering.
  window.addEventListener('blur',()=>{keys.clear();gesturePointerId=null;});
  canvas.addEventListener('lostpointercapture',()=>{gesturePointerId=null;});

  function canvasXFromPointer(event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = W / rect.width;
    return (event.clientX - rect.left) * scaleX;
  }

  function movePlayerToPointer(event) {
    if (!running || !player) return;
    const targetX = canvasXFromPointer(event) - player.w / 2;
    player.x = Math.max(8, Math.min(W - player.w - 8, targetX));
    draw();
  }

  canvas.addEventListener('pointerdown', (event) => {
    if (!running) return;
    event.preventDefault();

    if(gesturePointerId!==null)return;
    gesturePointerId = event.pointerId;
    try { canvas.setPointerCapture(event.pointerId); } catch (error) {}
    movePlayerToPointer(event);
    fire();
  });

  canvas.addEventListener('pointermove', (event) => {
    if (!running || event.pointerId !== gesturePointerId) return;
    event.preventDefault();

    movePlayerToPointer(event);
  });

  canvas.addEventListener('pointerup', (event) => {
    if (event.pointerId !== gesturePointerId) return;
    event.preventDefault();
    try { canvas.releasePointerCapture(event.pointerId); } catch (error) {}
    gesturePointerId = null;
  });

  canvas.addEventListener('pointercancel', (event) => {
    if (event.pointerId === gesturePointerId) {
      gesturePointerId = null;
    }
  });

  if (startBtn) startBtn.addEventListener('click', start);
  if (resetBtn) resetBtn.addEventListener('click', start);

  resetState();
  waveTime = 2000;
  moveFormation(0);
  draw();
})();


/* ==========================================================
   BLOCK PARTY
   ========================================================== */
(() => {
  const canvas = document.querySelector('[data-block-party]');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const nextCanvas = document.querySelector('[data-block-next]');
  const nextCtx = nextCanvas ? nextCanvas.getContext('2d') : null;
  const overlay = document.querySelector('[data-block-overlay]');
  const startBtn = document.querySelector('[data-block-start]');
  const scoreEl = document.querySelector('[data-block-score]');
  const highEl = document.querySelector('[data-block-high]');
  const highCard = document.querySelector('[data-block-high-card]');
  const linesEl = document.querySelector('[data-block-lines]');
  const levelEl = document.querySelector('[data-block-level]');
  const leftBtn = document.querySelector('[data-block-left]');
  const rightBtn = document.querySelector('[data-block-right]');
  const rotateBtn = document.querySelector('[data-block-rotate]');
  const dropBtn = document.querySelector('[data-block-drop]');

  const COLS = 10, ROWS = 18, CELL = canvas.width/COLS;
  const highKey = 'lovejoyBlockPartyHigh';
  const colors = ['','#ff2d8d','#fff8ec','#ff73b6'];
  const shapes = [
    [[1,1,1],[0,1,0]], [[1,1],[1,1]], [[1,1,1,1]],
    [[1,1,0],[0,1,1]], [[0,1,1],[1,1,0]],
    [[1,0,0],[1,1,1]], [[0,0,1],[1,1,1]]
  ];

  let board, current, next, score, lines, level, running, raf, lastDrop, dropEvery;

  const getHigh = () => Number(localStorage.getItem(highKey) || 0) || 0;
  const setHigh = (v) => { try { localStorage.setItem(highKey,String(v)); } catch(e){} };

  function updateHud() {
    if (score > getHigh()) setHigh(score);
    scoreEl.textContent = String(score).padStart(4,'0');
    highEl.textContent = String(getHigh()).padStart(4,'0');
    if (highCard) highCard.textContent = String(getHigh()).padStart(4,'0');
    linesEl.textContent = String(lines).padStart(2,'0');
    levelEl.textContent = level;
  }

  function blankBoard() {
    return Array.from({length:ROWS},()=>Array(COLS).fill(0));
  }

  function randomPiece() {
    const shape = shapes[Math.floor(Math.random()*shapes.length)].map(r=>r.slice());
    return {shape, x:Math.floor((COLS-shape[0].length)/2), y:-1, variant:1+Math.floor(Math.random()*3)};
  }

  function collides(piece,dx=0,dy=0,shape=piece.shape) {
    for (let r=0;r<shape.length;r++) for (let c=0;c<shape[r].length;c++) {
      if (!shape[r][c]) continue;
      const x = piece.x+c+dx, y = piece.y+r+dy;
      if (x<0 || x>=COLS || y>=ROWS) return true;
      if (y>=0 && board[y][x]) return true;
    }
    return false;
  }

  function rotateShape(s) { return s[0].map((_,i)=>s.map(row=>row[i]).reverse()); }

  function rotate() {
    if (!running) return;
    const r = rotateShape(current.shape);
    for (const kick of [0,-1,1,-2,2]) {
      if (!collides(current,kick,0,r)) {
        current.x += kick; current.shape = r; draw(); return;
      }
    }
  }

  function move(dx) {
    if (!running || collides(current,dx,0)) return;
    current.x += dx; draw();
  }

  function merge() {
    let dead = false;
    current.shape.forEach((row,r)=>row.forEach((v,c)=>{
      if (!v) return;
      const y=current.y+r, x=current.x+c;
      if (y<0) dead=true; else board[y][x]=current.variant;
    }));
    if (dead) { gameOver(); return false; }
    return true;
  }

  function clearRows() {
    let cleared=0;
    board = board.filter(row=>{
      if (row.every(Boolean)) { cleared++; return false; }
      return true;
    });
    while (board.length<ROWS) board.unshift(Array(COLS).fill(0));
    if (cleared) {
      const awards=[0,100,260,480,800];
      lines += cleared;
      score += (awards[cleared]||cleared*250)*level;
      level = 1+Math.floor(lines/8);
      dropEvery = Math.max(160,700-(level-1)*60);
      updateHud();
    }
  }

  function spawn() {
    current = next || randomPiece();
    current.x = Math.floor((COLS-current.shape[0].length)/2);
    current.y = -1;
    next = randomPiece();
    drawNext();
    if (collides(current)) gameOver();
  }

  function softDrop(manual=false) {
    if (!running) return;
    if (!collides(current,0,1)) {
      current.y++;
      if (manual) score++;
      updateHud();
    } else {
      if (!merge()) return;
      clearRows(); spawn();
    }
    draw();
  }

  function hardDrop() {
    if (!running) return;
    let dist=0;
    while (!collides(current,0,1)) { current.y++; dist++; }
    score += dist*2; updateHud();
    if (!merge()) return;
    clearRows(); spawn(); draw();
  }

  function drawCell(x,y,v,alpha=1, target=ctx, size=CELL) {
    target.globalAlpha=alpha;
    drawJellyTile(target,x*size+2,y*size+2,size-4,colors[v] || '#ff2d8d');
    target.globalAlpha=1;
  }

  function draw() {
    ctx.fillStyle='#07182c'; ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.strokeStyle='rgba(255,248,236,.07)';
    for(let c=1;c<COLS;c++){ctx.beginPath();ctx.moveTo(c*CELL,0);ctx.lineTo(c*CELL,canvas.height);ctx.stroke();}
    for(let r=1;r<ROWS;r++){ctx.beginPath();ctx.moveTo(0,r*CELL);ctx.lineTo(canvas.width,r*CELL);ctx.stroke();}
    board.forEach((row,r)=>row.forEach((v,c)=>{if(v)drawCell(c,r,v);}));
    if(current) current.shape.forEach((row,r)=>row.forEach((v,c)=>{
      if(v && current.y+r>=0) drawCell(current.x+c,current.y+r,current.variant);
    }));
  }

  function drawNext() {
    if (!nextCtx || !next) return;
    nextCtx.fillStyle='#07182c'; nextCtx.fillRect(0,0,nextCanvas.width,nextCanvas.height);
    const s=22, ox=(nextCanvas.width-next.shape[0].length*s)/2, oy=(nextCanvas.height-next.shape.length*s)/2;
    next.shape.forEach((row,r)=>row.forEach((v,c)=>{
      if(!v)return;
      drawJellyTile(nextCtx,ox+c*s+2,oy+r*s+2,s-4,colors[next.variant]);
    }));
  }

  function gameOver() {
    running=false; cancelAnimationFrame(raf);
    if(score>getHigh())setHigh(score);
    updateHud();
    overlay.hidden=false;
    overlay.querySelector('strong').textContent='STACK COLLAPSED, BABE';
    overlay.querySelector('span').textContent=`score ${score} · lines ${lines}`;
    startBtn.textContent='try again ✦';
  }

  function start() {
    board=blankBoard(); score=0; lines=0; level=1; running=true; dropEvery=700;
    next=randomPiece(); spawn(); updateHud(); overlay.hidden=true;
    lastDrop=performance.now(); raf=requestAnimationFrame(loop);
  }

  function loop(ts) {
    if(!running)return;
    if(!lovejoyArcadeGameIsActive(canvas)){
      lastDrop=ts;
      raf=requestAnimationFrame(loop);
      return;
    }
    if(ts-lastDrop>=dropEvery){softDrop(false);lastDrop=ts;}
    raf=requestAnimationFrame(loop);
  }

  window.addEventListener('keydown',(e)=>{
    if(!lovejoyArcadeGameIsActive(canvas))return;
    if(!running)return;
    if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown',' '].includes(e.key)) e.preventDefault();
    if(e.key==='ArrowLeft')move(-1);
    if(e.key==='ArrowRight')move(1);
    if(e.key==='ArrowUp')rotate();
    if(e.key==='ArrowDown')softDrop(true);
    if(e.key===' ')hardDrop();
  });

  leftBtn?.addEventListener('click',()=>move(-1));
  rightBtn?.addEventListener('click',()=>move(1));
  rotateBtn?.addEventListener('click',rotate);
  dropBtn?.addEventListener('click',hardDrop);
  startBtn?.addEventListener('click',start);

  let px=null, py=null, moved=false;
  canvas.addEventListener('pointerdown',(e)=>{
    if(!running)return;
    e.preventDefault(); px=e.clientX; py=e.clientY; moved=false;
    try{canvas.setPointerCapture(e.pointerId)}catch(_){}
  });
  canvas.addEventListener('pointermove',(e)=>{
    if(px===null||!running)return;
    e.preventDefault();
    const dx=e.clientX-px, dy=e.clientY-py;
    if(Math.abs(dx)>22 && Math.abs(dx)>Math.abs(dy)){
      move(dx>0?1:-1); px=e.clientX; py=e.clientY; moved=true;
    }
  });
  canvas.addEventListener('pointerup',(e)=>{
    if(px===null)return;
    e.preventDefault();
    const dx=e.clientX-px, dy=e.clientY-py;
    if(Math.abs(dy)>38 && dy>0 && Math.abs(dy)>Math.abs(dx)) hardDrop();
    else if(!moved && Math.abs(dx)<12 && Math.abs(dy)<12) rotate();
    px=py=null;
  });

  board=blankBoard(); next=randomPiece(); current=randomPiece(); updateHud(); draw(); drawNext();
})();

/* ==========================================================
   HEART ATTACK
   ========================================================== */
(() => {
  const canvas=document.querySelector('[data-heart-attack]');
  if(!canvas)return;
  const ctx=canvas.getContext('2d');
  const overlay=document.querySelector('[data-heart-overlay]');
  const startBtn=document.querySelector('[data-heart-start]');
  const scoreEl=document.querySelector('[data-heart-score]');
  const highEl=document.querySelector('[data-heart-high]');
  const highCard=document.querySelector('[data-heart-high-card]');
  const livesEl=document.querySelector('[data-heart-lives]');
  const levelEl=document.querySelector('[data-heart-level]');
  const btnUp=document.querySelector('[data-heart-up]');
  const btnDown=document.querySelector('[data-heart-down]');
  const btnLeft=document.querySelector('[data-heart-left]');
  const btnRight=document.querySelector('[data-heart-right]');

  const TILE=28;
  const highKey='lovejoyHeartAttackHigh';
  const mazeTemplate=[
    "###############",
    "#.............#",
    "#.###.###.###.#",
    "#.............#",
    "#.###.#.#.###.#",
    "#.....#.#.....#",
    "#####.#.#.#####",
    "#.............#",
    "#.###.###.###.#",
    "#...#.....#...#",
    "###.#.###.#.###",
    "#.............#",
    "#.###.###.###.#",
    "#.............#",
    "###############"
  ];
  const dirs={left:{x:-1,y:0},right:{x:1,y:0},up:{x:0,y:-1},down:{x:0,y:1}};
  let maze, pellets, player, enemies, requested='left', current='left', score=0,lives=3,level=1,running=false,last=0,raf=0;

  const getHigh=()=>Number(localStorage.getItem(highKey)||0)||0;
  const setHigh=(v)=>{try{localStorage.setItem(highKey,String(v))}catch(e){}};

  function updateHud(){
    if(score>getHigh())setHigh(score);
    scoreEl.textContent=String(score).padStart(4,'0');
    highEl.textContent=String(getHigh()).padStart(4,'0');
    if(highCard)highCard.textContent=String(getHigh()).padStart(4,'0');
    livesEl.textContent=lives; levelEl.textContent=level;
  }

  function setupMaze(){
    maze=mazeTemplate.map(r=>r.split(''));
    pellets=new Set();
    for(let y=0;y<maze.length;y++)for(let x=0;x<maze[y].length;x++){
      if(maze[y][x]==='.')pellets.add(`${x},${y}`);
    }
    resetActors();
  }

  function resetActors(){
    player={x:7,y:11};
    current='left'; requested='left';
    enemies=[
      {x:1,y:1,dir:'right',phase:0},
      {x:13,y:1,dir:'left',phase:1},
      {x:1,y:13,dir:'right',phase:2}
    ];
    pellets.delete(`${player.x},${player.y}`);
  }

  function open(x,y){return maze[y]&&maze[y][x]&&maze[y][x]!=='#';}
  function canMove(actor,dir){
    const d=dirs[dir]; return open(actor.x+d.x,actor.y+d.y);
  }

  function movePlayer(){
    if(canMove(player,requested))current=requested;
    if(canMove(player,current)){
      player.x+=dirs[current].x; player.y+=dirs[current].y;
    }
    const key=`${player.x},${player.y}`;
    if(pellets.has(key)){pellets.delete(key);score+=10;updateHud();}
    if(pellets.size===0){
      score+=250; level++; updateHud(); setupMaze();
    }
  }

  function chooseEnemyDir(e){
    const choices=Object.keys(dirs).filter(d=>canMove(e,d));
    if(!choices.length)return e.dir;
    const opposite={left:'right',right:'left',up:'down',down:'up'}[e.dir];
    let best=choices.filter(d=>d!==opposite);
    if(!best.length)best=choices;
    best.sort((a,b)=>{
      const da=Math.abs((e.x+dirs[a].x)-player.x)+Math.abs((e.y+dirs[a].y)-player.y);
      const db=Math.abs((e.x+dirs[b].x)-player.x)+Math.abs((e.y+dirs[b].y)-player.y);
      return da-db;
    });
    return Math.random()<0.7?best[0]:best[Math.floor(Math.random()*best.length)];
  }

  function moveEnemies(){
    enemies.forEach(e=>{
      e.dir=chooseEnemyDir(e);
      if(canMove(e,e.dir)){e.x+=dirs[e.dir].x;e.y+=dirs[e.dir].y;}
    });
  }

  function collided(){
    return enemies.some(e=>e.x===player.x&&e.y===player.y);
  }

  function loseLife(){
    lives--; updateHud();
    if(lives<=0){gameOver();return;}
    resetActors();
  }

  function drawHeart(cx,cy,s,fill='#ff2d8d'){
    // Bigger visual heart, while collision logic remains tile-based.
    const pulse = 1 + Math.sin(performance.now()/180) * 0.045;
    const size = s * pulse;

    // Soft glow behind the heart.
    ctx.save();
    ctx.shadowColor = '#ff2d8d';
    ctx.shadowBlur = 11;
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(cx,cy+size*.42);
    ctx.bezierCurveTo(cx-size*.76,cy-size*.16,cx-size*.64,cy-size*.82,cx,cy-size*.29);
    ctx.bezierCurveTo(cx+size*.64,cy-size*.82,cx+size*.76,cy-size*.16,cx,cy+size*.42);
    ctx.fill();
    ctx.restore();

    // Tiny cream highlight so it reads as glossy/sparkly.
    ctx.fillStyle = '#fff8ec';
    ctx.beginPath();
    ctx.arc(cx-size*.27,cy-size*.30,Math.max(1.5,size*.10),0,Math.PI*2);
    ctx.fill();

    // Animated sparkle halo.
    const t = performance.now()/320;
    const sparkleData = [
      {a:0.20,r:size*1.55,p:0},
      {a:1.65,r:size*1.75,p:1},
      {a:3.00,r:size*1.50,p:2},
      {a:4.55,r:size*1.72,p:3}
    ];

    sparkleData.forEach((sp,i)=>{
      const twinkle = .55 + .45*Math.sin(t*2.2 + sp.p);
      const angle = sp.a + Math.sin(t*.45+i)*.10;
      const x = cx + Math.cos(angle)*sp.r;
      const y = cy + Math.sin(angle)*sp.r;
      const arm = 2.5 + twinkle*2.4;

      ctx.save();
      ctx.globalAlpha = .35 + twinkle*.65;
      ctx.fillStyle = i % 2 ? '#ff2d8d' : '#fff8ec';
      ctx.fillRect(x-arm, y-1, arm*2, 2);
      ctx.fillRect(x-1, y-arm, 2, arm*2);
      ctx.restore();
    });
  }

  function drawSmiley(cx,cy,s,phase){
    ctx.fillStyle=phase===1?'#ff2d8d':'#fff8ec';
    ctx.beginPath();ctx.arc(cx,cy,s,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#07182c';
    ctx.fillRect(cx-s*.42,cy-s*.25,2,2);ctx.fillRect(cx+s*.25,cy-s*.25,2,2);
    ctx.beginPath();ctx.arc(cx,cy+s*.08,s*.45,0,Math.PI);ctx.strokeStyle='#07182c';ctx.lineWidth=2;ctx.stroke();
  }

  function draw(){
    ctx.fillStyle='#07182c';ctx.fillRect(0,0,canvas.width,canvas.height);
    for(let y=0;y<maze.length;y++)for(let x=0;x<maze[y].length;x++){
      const px=x*TILE,py=y*TILE;
      if(maze[y][x]==='#'){
        drawJellyTile(ctx,px+2,py+2,TILE-4,'#ac347e');
      } else if(pellets.has(`${x},${y}`)){
        ctx.fillStyle='#fff8ec';ctx.beginPath();ctx.arc(px+TILE/2,py+TILE/2,1.7,0,2*Math.PI);ctx.fill();
      }
    }
    drawHeart(player.x*TILE+TILE/2,player.y*TILE+TILE/2,14);
    enemies.forEach(e=>drawSmiley(e.x*TILE+TILE/2,e.y*TILE+TILE/2,9,e.phase));
  }

  function gameOver(){
    running=false;cancelAnimationFrame(raf);
    if(score>getHigh())setHigh(score);updateHud();
    overlay.hidden=false;
    overlay.querySelector('strong').textContent='EMOTIONALLY COMPROMISED';
    overlay.querySelector('span').textContent=`score ${score} · level ${level}`;
    startBtn.textContent='re-enter the maze ♡';
  }

  function start(){
    score=0;lives=3;level=1;running=true;setupMaze();updateHud();overlay.hidden=true;last=performance.now();draw();raf=requestAnimationFrame(loop);
  }

  function loop(ts){
    if(!running)return;
    if(!lovejoyArcadeGameIsActive(canvas)){
      last=ts;
      raf=requestAnimationFrame(loop);
      return;
    }
    const interval=Math.max(95,220-(level-1)*15);
    if(ts-last>=interval){
      movePlayer();
      if(collided()){loseLife();draw();last=ts;raf=requestAnimationFrame(loop);return;}
      moveEnemies();
      if(collided())loseLife();
      draw();last=ts;
    }
    if(running)raf=requestAnimationFrame(loop);
  }

  function request(dir){requested=dir;}
  window.addEventListener('keydown',e=>{
    if(!lovejoyArcadeGameIsActive(canvas))return;
    const map={ArrowLeft:'left',ArrowRight:'right',ArrowUp:'up',ArrowDown:'down',a:'left',d:'right',w:'up',s:'down',A:'left',D:'right',W:'up',S:'down'};
    if(map[e.key]){if(running)e.preventDefault();request(map[e.key]);}
  });
  btnLeft?.addEventListener('click',()=>request('left'));
  btnRight?.addEventListener('click',()=>request('right'));
  btnUp?.addEventListener('click',()=>request('up'));
  btnDown?.addEventListener('click',()=>request('down'));
  startBtn?.addEventListener('click',start);

  let sx=null,sy=null;
  canvas.addEventListener('pointerdown',e=>{if(!running)return;e.preventDefault();sx=e.clientX;sy=e.clientY;try{canvas.setPointerCapture(e.pointerId)}catch(_){}});
  canvas.addEventListener('pointerup',e=>{
    if(sx===null)return;e.preventDefault();
    const dx=e.clientX-sx,dy=e.clientY-sy;
    if(Math.max(Math.abs(dx),Math.abs(dy))>18){
      request(Math.abs(dx)>Math.abs(dy)?(dx>0?'right':'left'):(dy>0?'down':'up'));
    }
    sx=sy=null;
  });

  score=0;lives=3;level=1;setupMaze();updateHud();draw();
})();

/* ==========================================================
   LOVEJOY SUN-SIGN GUESSER
   ========================================================== */
(() => {
  const root=document.querySelector('#sun-sign-quiz');
  if(!root)return;

  const signs=['aries','taurus','gemini','cancer','leo','virgo','libra','scorpio','sagittarius','capricorn','aquarius','pisces'];

  const questions=[
    {
      q:'You enter a room where nobody knows each other. Your first instinct is:',
      options:[
        ['become the social thermostat without admitting it',{leo:2,libra:2,gemini:1}],
        ['find the one person with an interesting face and investigate',{scorpio:2,aquarius:1,gemini:1}],
        ['secure a comfortable seat and quietly assess the snacks',{taurus:2,cancer:1}],
        ['accidentally start a side quest nobody planned',{aries:2,sagittarius:2}]
      ]
    },
    {
      q:'Your relationship with plans could best be described as:',
      options:[
        ['I made the spreadsheet. Do not touch the spreadsheet.',{virgo:3,capricorn:2}],
        ['I made a plan so I could dramatically deviate from it later.',{libra:1,gemini:2,aquarius:1}],
        ['Plans are spiritually limiting but I do need to know where I am sleeping.',{sagittarius:2,taurus:1,pisces:1}],
        ['I will decide how I feel when the moment arrives.',{cancer:2,pisces:2,scorpio:1}]
      ]
    },
    {
      q:'Pick the sentence most likely to come out of your mouth after something mildly inconvenient:',
      options:[
        ['“Okay. New plan.”',{aries:2,capricorn:1}],
        ['“That is actually so interesting.” (it is not interesting)',{gemini:2,aquarius:2}],
        ['“I knew this was going to happen.”',{virgo:2,scorpio:2}],
        ['“Whatever. Do you want food?”',{taurus:2,cancer:2}]
      ]
    },
    {
      q:'Someone compliments you. Internally, you:',
      options:[
        ['accept the tribute',{leo:3,aries:1}],
        ['analyze why they chose that exact compliment',{virgo:1,scorpio:2,aquarius:1}],
        ['say thank you and replay it later like archival footage',{cancer:2,pisces:2}],
        ['compliment them back immediately and restore balance to the ecosystem',{libra:3,gemini:1}]
      ]
    },
    {
      q:'Choose your completely scientific final object:',
      options:[
        ['a matchbook from a bar that closed in 2009',{sagittarius:2,scorpio:1,aquarius:1}],
        ['a heavy ceramic mug that is objectively better than your other mugs',{taurus:3,cancer:1}],
        ['a tiny notebook with a terrifyingly specific list inside',{virgo:2,capricorn:2}],
        ['a disco ball in daylight',{leo:1,libra:2,pisces:1,gemini:1}]
      ]
    }
  ];

  const copy={
    aries:'You have been diagnosed with Aries because the machine detected forward motion before it detected a plan. You appear to treat hesitation as an administrative error. Your confidence is occasionally evidence-based.',
    taurus:'The machine says Taurus because your nervous system seems to believe comfort is a civil right. You have standards, textures matter, and once you decide something is “your thing,” moving you becomes a municipal project.',
    gemini:'Gemini. The machine noticed that your personality has tabs open. You are intellectually fast, conversationally dangerous, and fully capable of holding two contradictory opinions because both were funny at the time.',
    cancer:'Cancer. You are carrying an emotional archive with excellent labeling and pretending this is just “being observant.” You remember tones, dates, snacks, betrayals, and exactly who looked weird when somebody said the thing.',
    leo:'Leo. Not necessarily because you need attention, but because you seem to believe reality should have better lighting. You have a strong internal sense of occasion and a suspiciously cinematic relationship with being perceived.',
    virgo:'Virgo. The machine detected pattern recognition, quiet judgment, and at least one invisible checklist. You do not need control. You simply need things to stop being done incorrectly in front of you.',
    libra:'Libra. You are socially calibrated, aesthetically alert, and constantly trying to make the emotional furniture symmetrical. Your greatest enemy is choosing between two options that are both, annoyingly, valid.',
    scorpio:'Scorpio. You look normal, but the machine found a basement. You clock subtext before most people finish the sentence and are extremely interested in things you have publicly claimed not to care about.',
    sagittarius:'Sagittarius. The machine detected a philosophical monologue wearing sneakers. You are allergic to stagnation, suspicious of unnecessary rules, and always approximately one interesting invitation away from abandoning the original itinerary.',
    capricorn:'Capricorn. Your coping mechanism may be competence. You appear to believe that if the infrastructure is strong enough, nobody will notice you also have feelings. Unfortunately, the feelings have quarterly goals.',
    aquarius:'Aquarius. The machine cannot determine whether you are ahead of your time or simply refusing to stand where everyone else is standing. You are conceptually committed, emotionally elliptical, and weird in a highly organized way.',
    pisces:'Pisces. You have been classified as emotionally porous with an unauthorized amount of symbolism. You are either deeply intuitive or just very good at making a narrative out of atmospheric pressure. Both can be true.'
  };

  const footnotes=[
    'confidence level: medically inadmissible.',
    'methodology: vibes, objects, and an irresponsible amount of pattern recognition.',
    'please do not contact your actual astrologer about this.',
    'the machine is extremely sure. the machine has never met you.',
    'peer review status: absolutely not.'
  ];

  const intro=root.querySelector('[data-sun-intro]');
  const panel=root.querySelector('[data-sun-panel]');
  const result=root.querySelector('[data-sun-result]');
  const start=root.querySelector('[data-sun-start]');
  const qEl=root.querySelector('[data-sun-question]');
  const opts=root.querySelector('[data-sun-options]');
  const progress=root.querySelector('[data-sun-progress]');
  const back=root.querySelector('[data-sun-back]');
  const next=root.querySelector('[data-sun-next]');
  const resultTitle=root.querySelector('[data-sun-result-title]');
  const resultCopy=root.querySelector('[data-sun-result-copy]');
  const resultFoot=root.querySelector('[data-sun-result-footnote]');
  const retake=root.querySelector('[data-sun-retake]');

  let index=0, answers=Array(questions.length).fill(null);

  function renderQ(){
    const q=questions[index];
    progress.textContent=`question ${index+1} of ${questions.length}`;
    qEl.textContent=q.q;
    opts.replaceChildren();
    q.options.forEach((o,i)=>{
      const b=document.createElement('button');
      b.type='button';b.className='sun-option';b.textContent=o[0];
      if(answers[index]===i)b.classList.add('is-selected');
      b.addEventListener('click',()=>{
        answers[index]=i;
        opts.querySelectorAll('.sun-option').forEach(x=>x.classList.remove('is-selected'));
        b.classList.add('is-selected');next.disabled=false;
      });
      opts.appendChild(b);
    });
    back.style.visibility=index===0?'hidden':'visible';
    next.disabled=answers[index]===null;
    next.textContent=index===questions.length-1?'consult the machine ✦':'next question →';
  }

  function diagnose(){
    const totals=Object.fromEntries(signs.map(s=>[s,0]));
    questions.forEach((q,qi)=>{
      const selected=q.options[answers[qi]];
      Object.entries(selected[1]).forEach(([s,v])=>totals[s]+=v);
    });
    const ranked=Object.entries(totals).sort((a,b)=>b[1]-a[1]);
    const top=ranked[0][1];
    const near=ranked.filter(([,v])=>v>=top-1);
    const sign=near[Math.floor(Math.random()*near.length)][0];
    resultTitle.textContent=`The machine says ${sign.toUpperCase()}.`;
    resultCopy.textContent=copy[sign];
    resultFoot.textContent=footnotes[Math.floor(Math.random()*footnotes.length)];
    panel.hidden=true;result.hidden=false;
  }

  start.addEventListener('click',()=>{intro.hidden=true;result.hidden=true;panel.hidden=false;index=0;answers=Array(questions.length).fill(null);renderQ();});
  next.addEventListener('click',()=>{if(answers[index]===null)return;if(index<questions.length-1){index++;renderQ();}else diagnose();});
  back.addEventListener('click',()=>{if(index>0){index--;renderQ();}});
  retake.addEventListener('click',()=>{result.hidden=true;panel.hidden=false;index=0;answers=Array(questions.length).fill(null);renderQ();});
})();

/* ==========================================================
   DEEPLY UNSERIOUS PROFILE QUIZ
   ========================================================== */
(() => {
  const root = document.querySelector('#profile-chaos-quiz');
  if (!root) return;

  const questions = [
    {
      q: 'If you had been born in 1954 but, due to a clerical error, you were legally classified as a farm animal, which situation feels most correct?',
      options: [
        ['A unionized dairy cow with excellent benefits and one extremely specific grievance.', {goose:1, cow:3, librarian:1}],
        ['A barn cat who has never technically worked here but somehow has seniority.', {cat:3, cryptid:1}],
        ['A horse who keeps leaving town because nobody understands the concept of personal growth.', {pony:3, cryptid:1}],
        ['A goose banned from two county fairs for conduct unrelated to agriculture.', {goose:4}]
      ]
    },
    {
      q: 'You find a VHS tape labeled “DO NOT WATCH UNTIL THURSDAY.” It is Monday. What is your relationship to this information?',
      options: [
        ['The label has created a governance problem and I intend to respect the process.', {cow:2, librarian:2}],
        ['I watch three seconds, stop it, and spend the next 72 hours building a theory.', {librarian:3, cryptid:2}],
        ['Thursday is a social construct invented by people afraid of consequences.', {pony:2, goose:2}],
        ['I put it back. Whatever is on that tape already knows I touched it.', {cat:2, cryptid:3}]
      ]
    },
    {
      q: 'A stranger silently hands you a soup spoon in a parking lot and says, “You’ll know when.” Your next move:',
      options: [
        ['Keep it. The object has entered the narrative and must now be honored.', {cryptid:3, librarian:1}],
        ['Ask six follow-up questions and become visibly irritated when they walk away.', {cow:2, librarian:2}],
        ['Use it immediately for something it was never designed to do.', {goose:2, pony:2}],
        ['Put it in the glove box next to the other inexplicable evidence.', {cat:3, cryptid:1}]
      ]
    },
    {
      q: 'Select the gas-station object that contains the most emotional truth.',
      options: [
        ['A single banana sitting beside the register under fluorescent lighting.', {pony:1, cryptid:2}],
        ['The rotating hot-dog machine at 2:14 AM.', {goose:2, cow:1}],
        ['A novelty keychain with your name spelled almost, but not quite, correctly.', {librarian:2, cat:2}],
        ['The bathroom key attached to an object the size of a municipal ordinance.', {cow:2, goose:1, librarian:1}]
      ]
    },
    {
      q: 'Which minor inconvenience would most plausibly become the central metaphor in your memoir?',
      options: [
        ['A fitted sheet that repeatedly rejects the mattress on moral grounds.', {cow:2, cat:1}],
        ['Being forced to merge because somebody has stopped in the merge lane to think.', {goose:3, cow:1}],
        ['Losing one AirPod and continuing to carry the surviving one for seventeen months.', {librarian:2, cryptid:1, cat:1}],
        ['A decorative chair that nobody is allowed to sit in despite the housing crisis.', {pony:2, cat:2}]
      ]
    },
    {
      q: 'The moon owes you $14. It cannot pay cash. What form of repayment do you accept?',
      options: [
        ['One completely accurate piece of gossip about the year 2037.', {librarian:2, cryptid:2}],
        ['A permanent 11% improvement in my ability to parallel park.', {cow:2, cat:1}],
        ['Custody of one small cloud with no known medical conditions.', {pony:3, cryptid:1}],
        ['Nothing. I need the moon to understand that this is about principle now.', {goose:4}]
      ]
    }
  ];

  const results = {
    goose: {
      title: 'THE MUNICIPAL GOOSE WITH TENURE',
      copy: 'You possess the rare combination of institutional confidence and absolutely no respect for institutional peace. You are not “causing a scene.” You are conducting an unscheduled public hearing. Boundaries are clear, grievances are documented, and somewhere a folding chair has been knocked over for reasons you consider procedurally sound.'
    },
    cow: {
      title: 'THE UNIONIZED COW WITH AN INTERNAL SPREADSHEET',
      copy: 'You appear calm because the operational infrastructure underneath you is doing heroic work. Comfort matters. Competence matters. Lunch absolutely matters. You are capable of tremendous patience right up until somebody introduces a preventable inefficiency, at which point the meeting acquires minutes.'
    },
    cat: {
      title: 'THE BARN CAT WITH UNDISCLOSED EQUITY',
      copy: 'Nobody remembers hiring you, yet your influence over the property is increasingly difficult to challenge. You value autonomy, selective affection, and sitting approximately six feet away from whatever everyone else is doing. Your emotional availability is real but distributed through an invitation-only network.'
    },
    pony: {
      title: 'THE EXISTENTIAL PONY IN A VERY GOOD JACKET',
      copy: 'You keep mistaking restlessness for a philosophical emergency, but to your credit the jacket is excellent. You are romantic about escape routes, mildly suspicious of permanence, and one compelling roadside attraction away from changing the itinerary for everyone.'
    },
    librarian: {
      title: 'THE FERAL LIBRARIAN OF THE SECONDARY NARRATIVE',
      copy: 'You cannot simply experience an event when there are motifs to identify. You archive details other people accidentally discard, then return six months later with an interpretation nobody requested but everybody has to admit is weirdly persuasive. Your natural habitat is the footnote that changes the entire argument.'
    },
    cryptid: {
      title: 'THE RURAL CRYPTID WITH EXCELLENT BOUNDARIES',
      copy: 'Your presence has been reported by several credible witnesses but never under conditions you personally approved. You are perceptive, private, and deeply unwilling to explain yourself merely because somebody has become curious. People call you mysterious when what they mean is you declined to provide them administrative access.'
    }
  };

  const footnotes = [
    'confidence interval: legally decorative.',
    'methodology: six questions, one soup spoon, no institutional oversight.',
    'peer review was attempted but the goose became hostile.',
    'the findings are conclusive in the sense that I have finished typing them.',
    'secondary finding: your answer about the moon was disproportionately revealing.'
  ];

  const intro = root.querySelector('[data-chaos-intro]');
  const panel = root.querySelector('[data-chaos-panel]');
  const resultPanel = root.querySelector('[data-chaos-result]');
  const start = root.querySelector('[data-chaos-start]');
  const progress = root.querySelector('[data-chaos-progress]');
  const questionEl = root.querySelector('[data-chaos-question]');
  const optionsEl = root.querySelector('[data-chaos-options]');
  const back = root.querySelector('[data-chaos-back]');
  const next = root.querySelector('[data-chaos-next]');
  const titleEl = root.querySelector('[data-chaos-result-title]');
  const copyEl = root.querySelector('[data-chaos-result-copy]');
  const footEl = root.querySelector('[data-chaos-result-footnote]');
  const retake = root.querySelector('[data-chaos-retake]');

  let index = 0;
  let answers = Array(questions.length).fill(null);

  function renderQuestion() {
    const q = questions[index];
    progress.textContent = `question ${index + 1} of ${questions.length}`;
    questionEl.textContent = q.q;
    optionsEl.replaceChildren();

    q.options.forEach((option, optionIndex) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'chaos-option';
      btn.textContent = option[0];
      if (answers[index] === optionIndex) btn.classList.add('is-selected');

      btn.addEventListener('click', () => {
        answers[index] = optionIndex;
        optionsEl.querySelectorAll('.chaos-option').forEach((item) => item.classList.remove('is-selected'));
        btn.classList.add('is-selected');
        next.disabled = false;
      });

      optionsEl.appendChild(btn);
    });

    back.style.visibility = index === 0 ? 'hidden' : 'visible';
    next.disabled = answers[index] === null;
    next.textContent = index === questions.length - 1 ? 'publish the findings ✦' : 'continue the study →';
  }

  function calculate() {
    const totals = Object.fromEntries(Object.keys(results).map((key) => [key, 0]));

    // Every question gets exactly one vote worth of influence.
    // Some answers contain multiple personality signals, so their points are
    // normalized instead of allowing a high-weight early answer to dominate.
    questions.forEach((q, qi) => {
      const selected = q.options[answers[qi]];
      const scores = selected[1];
      const totalWeight = Object.values(scores).reduce((sum, value) => sum + value, 0) || 1;

      Object.entries(scores).forEach(([key, value]) => {
        totals[key] += value / totalWeight;
      });
    });

    const ranked = Object.entries(totals).sort((a, b) => b[1] - a[1]);
    const highest = ranked[0][1];
    const finalists = ranked.filter(([, value]) => Math.abs(value - highest) < 0.000001);

    // If there is a genuine tie, use the full six-answer pattern as the
    // tie-breaker. No single answer controls the diagnosis.
    const tieHash = answers.reduce(
      (sum, answer, i) => sum + (answer + 1) * (i + 3) * [5, 7, 11, 13, 17, 19][i],
      0
    );
    const winner = finalists[tieHash % finalists.length][0];
    const diagnosis = results[winner];

    titleEl.textContent = diagnosis.title;
    copyEl.textContent = diagnosis.copy;
    footEl.textContent = footnotes[tieHash % footnotes.length];

    panel.hidden = true;
    resultPanel.hidden = false;
  }

  start?.addEventListener('click', () => {
    intro.hidden = true;
    resultPanel.hidden = true;
    panel.hidden = false;
    index = 0;
    answers = Array(questions.length).fill(null);
    renderQuestion();
  });

  next?.addEventListener('click', () => {
    if (answers[index] === null) return;
    if (index < questions.length - 1) {
      index += 1;
      renderQuestion();
    } else {
      calculate();
    }
  });

  back?.addEventListener('click', () => {
    if (index > 0) {
      index -= 1;
      renderQuestion();
    }
  });

  retake?.addEventListener('click', () => {
    resultPanel.hidden = true;
    panel.hidden = false;
    index = 0;
    answers = Array(questions.length).fill(null);
    renderQuestion();
  });
})();

/* ==========================================================
   GLITTERWORM
   Sparkly snake-adjacent nonsense.
   ========================================================== */
(() => {
  const canvas = document.querySelector('[data-glitterworm]');
  if (!canvas) return;

  const ctx = canvas.getContext('2d');
  const overlay = document.querySelector('[data-worm-overlay]');
  const startBtn = document.querySelector('[data-worm-start]');
  const scoreEl = document.querySelector('[data-worm-score]');
  const highEl = document.querySelector('[data-worm-high]');
  const lengthEl = document.querySelector('[data-worm-length]');
  const upBtn = document.querySelector('[data-worm-up]');
  const downBtn = document.querySelector('[data-worm-down]');
  const leftBtn = document.querySelector('[data-worm-left]');
  const rightBtn = document.querySelector('[data-worm-right]');

  const GRID = 21;
  const CELL = canvas.width / GRID;
  const highKey = 'lovejoyGlitterwormHigh';
  const dirs = {
    up: {x:0,y:-1},
    down: {x:0,y:1},
    left: {x:-1,y:0},
    right: {x:1,y:0}
  };
  const opposite = {up:'down',down:'up',left:'right',right:'left'};

  let worm = [];
  let apple = {x:15,y:10};
  let current = 'right';
  let requested = 'right';
  let score = 0;
  let running = false;
  let raf = 0;
  let lastStep = 0;
  let particles = [];

  const getHigh = () => Number(localStorage.getItem(highKey) || 0) || 0;
  const setHigh = (value) => {
    try { localStorage.setItem(highKey, String(value)); } catch (error) {}
  };

  function updateHud() {
    if (score > getHigh()) setHigh(score);
    scoreEl.textContent = String(score).padStart(2,'0');
    highEl.textContent = String(getHigh()).padStart(2,'0');
    lengthEl.textContent = String(worm.length).padStart(2,'0');
  }

  function reset() {
    worm = [
      {x:8,y:10},
      {x:7,y:10},
      {x:6,y:10},
      {x:5,y:10}
    ];
    current = requested = 'right';
    score = 0;
    particles = [];
    placeApple();
    updateHud();
  }

  function occupied(x,y) {
    return worm.some((part) => part.x === x && part.y === y);
  }

  function placeApple() {
    let tries = 0;
    do {
      apple = {
        x: 1 + Math.floor(Math.random() * (GRID - 2)),
        y: 1 + Math.floor(Math.random() * (GRID - 2))
      };
      tries += 1;
    } while (occupied(apple.x, apple.y) && tries < 500);
  }

  function request(dir) {
    if (opposite[current] === dir) return;
    requested = dir;
  }

  function sparkleBurst(x,y,amount=13) {
    for (let i=0;i<amount;i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = .45 + Math.random() * 1.3;
      particles.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 1,
        pink: Math.random() > .5
      });
    }
  }

  function gameOver() {
    running = false;
    cancelAnimationFrame(raf);
    if (score > getHigh()) setHigh(score);
    updateHud();
    overlay.hidden = false;
    overlay.querySelector('strong').textContent = 'THE WORM HAS ENCOUNTERED ITSELF';
    overlay.querySelector('span').textContent = `score ${score} · length ${worm.length}`;
    startBtn.textContent = 'release another worm ✦';
  }

  function step() {
    if (opposite[current] !== requested) current = requested;
    const d = dirs[current];
    const head = worm[0];
    const next = {
      x: (head.x + d.x + GRID) % GRID,
      y: (head.y + d.y + GRID) % GRID
    };

    if (occupied(next.x,next.y)) {
      gameOver();
      return;
    }

    worm.unshift(next);

    if (next.x === apple.x && next.y === apple.y) {
      score += 1;
      sparkleBurst(
        apple.x * CELL + CELL/2,
        apple.y * CELL + CELL/2,
        18
      );
      placeApple();
      updateHud();
    } else {
      worm.pop();
    }
  }

  function drawSparkle(x,y,size,alpha,pink=false) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = pink ? '#ff2d8d' : '#fff8ec';
    ctx.fillRect(x-size, y-1, size*2, 2);
    ctx.fillRect(x-1, y-size, 2, size*2);
    ctx.restore();
  }

  function drawApple() {
    const cx = apple.x * CELL + CELL/2;
    const cy = apple.y * CELL + CELL/2;
    const t = performance.now()/250;
    const pulse = 1 + Math.sin(t)*.06;
    const r = CELL*.30*pulse;

    ctx.save();
    ctx.shadowColor = '#ff2d8d';
    ctx.shadowBlur = 12;
    ctx.fillStyle = '#ff2d8d';
    ctx.beginPath();
    ctx.arc(cx-r*.42,cy,r*.70,0,Math.PI*2);
    ctx.arc(cx+r*.42,cy,r*.70,0,Math.PI*2);
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = '#fff8ec';
    ctx.beginPath();
    ctx.arc(cx-r*.25,cy-r*.24,Math.max(1.5,r*.12),0,Math.PI*2);
    ctx.fill();

    ctx.strokeStyle = '#fff8ec';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx,cy-r*.6);
    ctx.quadraticCurveTo(cx+r*.1,cy-r*1.05,cx+r*.42,cy-r*1.06);
    ctx.stroke();

    for (let i=0;i<5;i++) {
      const angle = t*.45 + i*(Math.PI*2/5);
      const orbit = r*1.45;
      drawSparkle(
        cx + Math.cos(angle)*orbit,
        cy + Math.sin(angle)*orbit,
        2.3 + (i%2),
        .5 + .4*Math.sin(t+i),
        i%2===0
      );
    }
  }

  function drawWorm() {
    const t = performance.now()/260;

    worm.forEach((part,index) => {
      const cx = part.x*CELL + CELL/2;
      const cy = part.y*CELL + CELL/2;
      const radius = index === 0 ? CELL*.36 : CELL*(.30 - Math.min(index,12)*.004);
      const huePink = index % 3 !== 1;

      ctx.save();
      ctx.shadowColor = huePink ? '#ff2d8d' : '#fff8ec';
      ctx.shadowBlur = index === 0 ? 11 : 7;
      ctx.fillStyle = huePink ? '#ff2d8d' : '#fff8ec';
      ctx.beginPath();
      ctx.arc(cx,cy,radius,0,Math.PI*2);
      ctx.fill();
      ctx.shadowBlur=0;
      drawGlint(ctx,cx-radius*.35,cy-radius*.58,radius);
      ctx.restore();

      if (index === 0) {
        ctx.fillStyle = '#07182c';
        const eyeOffsetX = current === 'left' ? -3 : current === 'right' ? 3 : 0;
        const eyeOffsetY = current === 'up' ? -3 : current === 'down' ? 3 : 0;
        ctx.beginPath();
        ctx.arc(cx-4+eyeOffsetX,cy-3+eyeOffsetY,1.8,0,Math.PI*2);
        ctx.arc(cx+4+eyeOffsetX,cy-3+eyeOffsetY,1.8,0,Math.PI*2);
        ctx.fill();

        ctx.strokeStyle = '#07182c';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(cx,cy+1,5,.2,Math.PI-.2);
        ctx.stroke();
      }

      if (index % 2 === 0) {
        const angle = t + index*.8;
        drawSparkle(
          cx + Math.cos(angle)*radius*1.45,
          cy + Math.sin(angle)*radius*1.45,
          index === 0 ? 3.5 : 2.3,
          .45 + .4*Math.sin(t*2+index),
          index%4===0
        );
      }
    });
  }

  function updateParticles() {
    particles.forEach((p) => {
      p.x += p.vx;
      p.y += p.vy;
      p.vx *= .985;
      p.vy *= .985;
      p.life -= .025;
    });
    particles = particles.filter((p) => p.life > 0);
  }

  function drawParticles() {
    particles.forEach((p) => drawSparkle(p.x,p.y,2.5,p.life,p.pink));
  }

  function draw() {
    ctx.fillStyle = '#07182c';
    ctx.fillRect(0,0,canvas.width,canvas.height);

    ctx.strokeStyle = 'rgba(255,248,236,.035)';
    for (let i=1;i<GRID;i++) {
      ctx.beginPath();
      ctx.moveTo(i*CELL,0);
      ctx.lineTo(i*CELL,canvas.height);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(0,i*CELL);
      ctx.lineTo(canvas.width,i*CELL);
      ctx.stroke();
    }

    drawApple();
    drawWorm();
    updateParticles();
    drawParticles();
  }

  function loop(ts) {
    if (!running) return;
    if (!lovejoyArcadeGameIsActive(canvas)) {
      lastStep = ts;
      raf = requestAnimationFrame(loop);
      return;
    }
    if (ts - lastStep >= Math.max(78, 155 - score*2)) {
      step();
      lastStep = ts;
    }
    draw();
    if (running) raf = requestAnimationFrame(loop);
  }

  function start() {
    reset();
    running = true;
    overlay.hidden = true;
    lastStep = performance.now();
    draw();
    raf = requestAnimationFrame(loop);
  }

  window.addEventListener('keydown', (event) => {
    if (!lovejoyArcadeGameIsActive(canvas)) return;
    const map = {
      ArrowUp:'up', ArrowDown:'down', ArrowLeft:'left', ArrowRight:'right',
      w:'up', s:'down', a:'left', d:'right',
      W:'up', S:'down', A:'left', D:'right'
    };
    if (!map[event.key]) return;
    if (running) event.preventDefault();
    request(map[event.key]);
  });

  upBtn?.addEventListener('click', () => request('up'));
  downBtn?.addEventListener('click', () => request('down'));
  leftBtn?.addEventListener('click', () => request('left'));
  rightBtn?.addEventListener('click', () => request('right'));
  startBtn?.addEventListener('click', start);

  let startX = null;
  let startY = null;

  canvas.addEventListener('pointerdown', (event) => {
    if (!running) return;
    event.preventDefault();
    startX = event.clientX;
    startY = event.clientY;
    try { canvas.setPointerCapture(event.pointerId); } catch (error) {}
  });

  canvas.addEventListener('pointerup', (event) => {
    if (startX === null || startY === null) return;
    event.preventDefault();

    const dx = event.clientX - startX;
    const dy = event.clientY - startY;

    if (Math.max(Math.abs(dx), Math.abs(dy)) > 16) {
      if (Math.abs(dx) > Math.abs(dy)) request(dx > 0 ? 'right' : 'left');
      else request(dy > 0 ? 'down' : 'up');
    }

    startX = startY = null;
  });

  reset();
  draw();
})();

/* ==========================================================
   STARCADE IN-PAGE CAROUSEL
   Portals, arrows and dots all swap the one game stage.
   ========================================================== */
(() => {
  const stage = document.querySelector('#arcade-stage');
  if (!stage) return;

  const panels = [...stage.querySelectorAll('[data-arcade-panel]')];
  if (!panels.length) return;

  const portalButtons = [...document.querySelectorAll('[data-arcade-select]')];
  const dots = [...stage.querySelectorAll('[data-arcade-dot]')];
  const prevButtons = [...stage.querySelectorAll('[data-arcade-prev]')];
  const nextButtons = [...stage.querySelectorAll('[data-arcade-next]')];
  const nowPlaying = stage.querySelector('[data-arcade-now-playing]');
  const count = stage.querySelector('[data-arcade-count]');

  let activeIndex = Math.max(0, panels.findIndex((panel) => panel.dataset.arcadeActive === 'true'));

  function activate(index, {scroll=false,updateURL=true} = {}) {
    activeIndex = (index + panels.length) % panels.length;
    const active = panels[activeIndex];
    const id = active.dataset.arcadePanel;
    const label = active.dataset.arcadeLabel || id;
    if (updateURL) history.replaceState(null, '', '#' + id);

    panels.forEach((panel, panelIndex) => {
      const selected = panelIndex === activeIndex;
      panel.hidden = !selected;
      panel.classList.toggle('is-active', selected);
      panel.dataset.arcadeActive = selected ? 'true' : 'false';
      panel.setAttribute('aria-hidden', selected ? 'false' : 'true');
    });

    portalButtons.forEach((button) => {
      const selected = button.dataset.arcadeSelect === id;
      button.classList.toggle('is-selected', selected);
      if (selected) button.setAttribute('aria-current', 'true');
      else button.removeAttribute('aria-current');
    });

    dots.forEach((dot) => {
      const selected = dot.dataset.arcadeDot === id;
      dot.classList.toggle('is-active', selected);
      dot.setAttribute('aria-selected', selected ? 'true' : 'false');
    });

    if (nowPlaying) nowPlaying.textContent = `Now Playing: ${label}`;
    if (count) count.textContent = `${activeIndex + 1} / ${panels.length}`;

    document.dispatchEvent(new CustomEvent('lovejoy:arcade-panel-change', {
      detail: { id, index: activeIndex }
    }));

    if (scroll) {
      stage.tabIndex = -1;
      stage.focus({preventScroll:true});
      stage.scrollIntoView({
        behavior: reduceMotion ? 'auto' : 'smooth',
        block: 'start'
      });
    }
  }

  portalButtons.forEach((button) => {
    button.addEventListener('click', (event) => {
      event.preventDefault();
      const index = panels.findIndex((panel) => panel.dataset.arcadePanel === button.dataset.arcadeSelect);
      if (index >= 0) activate(index, {scroll:true});
    });
  });

  dots.forEach((dot) => {
    dot.addEventListener('click', () => {
      const index = panels.findIndex((panel) => panel.dataset.arcadePanel === dot.dataset.arcadeDot);
      if (index >= 0) activate(index);
    });
  });

  prevButtons.forEach((button) => button.addEventListener('click', () => activate(activeIndex - 1)));
  nextButtons.forEach((button) => button.addEventListener('click', () => activate(activeIndex + 1)));

  function followGameLink() {
    const index = panels.findIndex(panel => panel.dataset.arcadePanel === location.hash.slice(1));
    if (index < 0) return false;
    activate(index, {scroll:true});
    return true;
  }
  window.addEventListener('hashchange', followGameLink);
  if (!followGameLink()) activate(activeIndex,{updateURL:false});
})();


/* Three-question nonsense survey. Nothing leaves this page. */
(() => {
  const panel = document.getElementById('nonsense');
  if (!panel) return;
  const questions = [
    ['Who gets the spare key?', 'A mall fountain', 'The prettiest pigeon', 'My other purse'],
    ['What’s in your tiny purse?', 'One ravioli', 'A smaller purse', 'Evidence'],
    ['Pick a scent for the moon.', 'Hot copier paper', 'Blue raspberry', 'Auntie’s car'],
    ['Which snack knows too much?', 'String cheese', 'A single olive', 'The gas station egg'],
    ['You own a mall now. What stays?', 'The carpet', 'One escalator', 'The ear piercing lady'],
    ['What would you name a pet cloud?', 'Linda', 'Misdemeanor', 'Lil Mist Thing'],
    ['Your flip phone rings. Who is it?', 'Me from Thursday', 'A very wet frog', 'My old away message'],
    ['What belongs in a locket?', 'A tiny receipt', 'One googly eye', 'Emergency ranch'],
    ['Where are we having prom?', 'The car wash', 'A carpet warehouse', 'Inside a snow globe'],
    ['What’s your talent show act?', 'Crying on beat', 'Parallel parking', 'Guessing the yogurt'],
    ['Pick a minor superpower.', 'Unpeel a banana', 'Speak fluent fax', 'Find the cold pillow'],
    ['What’s the dress code at the DMV?', 'Full pageant', 'Matching windbreakers', 'Just add wings']
  ];
  const titles = ['Mall psychic', 'Fountain heiress', 'Prom chaperone', 'Licensed cloud stylist', 'Regional snack director', 'Hotline to the moon'];
  const prompt = panel.querySelector('h2');
  const choices = panel.querySelector('[data-choices]');
  const shuffle = panel.querySelector('[data-shuffle]');
  let deck = [], round, total;
  function ask() {
    if (!deck.length) {
      deck = questions.slice();
      for (let i=deck.length-1; i>0; i--) {
        const j = Math.floor(Math.random()*(i+1));
        [deck[i],deck[j]] = [deck[j],deck[i]];
      }
    }
    const [question,...options] = deck.pop();
    prompt.textContent = (round+1) + '/3 ♡ ' + question;
    choices.replaceChildren();
    options.forEach((option,i) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = option;
      button.onclick = () => {
        total += (round+1)*i + question.length;
        if (++round < 3) ask();
        else {
          prompt.textContent = 'Your official title ♡ ' + titles[total % titles.length];
          choices.textContent = 'Please update your résumé immediately.';
        }
        prompt.focus({preventScroll:true});
      };
      choices.append(button);
    });
  }
  function restart() {
    round = total = 0;
    ask();
  }
  shuffle.onclick = () => { restart(); prompt.focus({preventScroll:true}); };
  restart();
  panel.hidden = false;
})();

/* Tiny useless tattoo survey */
(() => {
  const select = document.querySelector('[data-weird-survey]');
  const result = document.querySelector('[data-weird-survey-result]');
  if (!select || !result) return;
  const answers = {
    confident: 'Diagnosis: dangerous. I respect it.',
    committee: 'Diagnosis: democracy has failed you. Book the tattoo anyway.',
    omens: 'Diagnosis: if you see three crows on the way here, apparently that counts as confirmation.',
    late: 'Diagnosis: your screen-time report is evidence and I will not be taking questions.',
    ex: 'Diagnosis: medically hilarious. Spiritually petty. Proceed with discernment.'
  };
  select.addEventListener('change', () => {
    result.textContent = answers[select.value] || 'Results will not affect your appointment. I am simply nosy. ♡';
  });
})();

/* LoveJoy Text Club popup · Square Text to Sign-Up */
(() => {
  if(window.parent!==window && new URLSearchParams(location.search).get('view')==='appointment')return;
  const STORAGE_KEY = 'lovejoyTextPopupUntil';
  const DISMISS_DAYS = 7;
  const CTA_DAYS = 30;
  const SHOW_DELAY = 8000;
  const phoneDisplay = '(833) 275-0377';
  const phoneDial = '+18332750377';
  const keyword = 'JOIN';

  // Keep the popup out of the way on pages where someone is actively trying
  // to finish tattoo paperwork or the soft-opening booking flow.
  const path = window.location.pathname.toLowerCase();
  const isConversionPage =
    document.body.classList.contains('secret-opening-page') ||
    document.querySelector('[data-holiday-form]') ||
    /(inquir|consent|waiver|paperwork|deposit|request)/.test(path);
  if (isConversionPage) return;

  try {
    const until = Number(localStorage.getItem(STORAGE_KEY) || 0);
    if (until > Date.now()) return;
  } catch (error) {
    // Continue without persistence if storage is unavailable.
  }

  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const smsHref = isIOS
    ? `sms:${phoneDial}&body=${encodeURIComponent(keyword)}`
    : `sms:${phoneDial}?body=${encodeURIComponent(keyword)}`;

  const overlay = document.createElement('div');
  overlay.className = 'lovejoy-text-overlay';
  overlay.setAttribute('aria-hidden', 'true');
  overlay.innerHTML = `
    <section class="lovejoy-text-popup" role="dialog" aria-modal="true" aria-labelledby="lovejoy-text-title" aria-describedby="lovejoy-text-copy">
      <button class="lovejoy-text-close" type="button" aria-label="Close text updates popup">×</button>
      <div class="lovejoy-text-inner">
        <p class="lovejoy-text-kicker">a little love for your lock screen ♡</p>
        <h2 class="lovejoy-text-title" id="lovejoy-text-title">Get the <span>LoveJoy</span> texts 💌</h2>
        <p class="lovejoy-text-copy" id="lovejoy-text-copy">Tattoo openings, market dates, events, drops + occasional LoveJoy nonsense, straight to your phone.</p>
        <div class="lovejoy-text-sparkles" aria-hidden="true">✦ ♡ ✦ ♡ ✦</div>
        <a class="lovejoy-text-cta" href="${smsHref}">Text me the good stuff ♡</a>
        <p class="lovejoy-text-fallback">Or text <strong>${keyword}</strong> to <strong>${phoneDisplay}</strong>.</p>
        <p class="lovejoy-text-fineprint">Tap to open a pre-filled ${keyword} text. Square will ask you to confirm your subscription. Message &amp; data rates may apply. Reply STOP to opt out.</p>
        <button class="lovejoy-text-later" type="button">Maybe later ♡</button>
      </div>
    </section>`;

  document.body.appendChild(overlay);

  const closeButton = overlay.querySelector('.lovejoy-text-close');
  const laterButton = overlay.querySelector('.lovejoy-text-later');
  const cta = overlay.querySelector('.lovejoy-text-cta');
  let lastFocused = null;

  function remember(days) {
    try {
      localStorage.setItem(STORAGE_KEY, String(Date.now() + days * 24 * 60 * 60 * 1000));
    } catch (error) {}
  }

  function openPopup() {
    if(document.querySelector('dialog[open]'))return;
    // An active seasonal offer takes precedence over the text club.
    if (document.querySelector('[data-holiday-carousel], [data-holiday-active]')) return;
    if ([...document.querySelectorAll('.arcade-game-card,#arcade-stage,#glitterworm,#susan[open]')].some(card => {
      const rect = card.getBoundingClientRect();
      return rect.top < innerHeight && rect.bottom > 0;
    })) return;
    lastFocused = document.activeElement;
    overlay.classList.add('is-open');
    overlay.setAttribute('aria-hidden', 'false');
    window.setTimeout(() => closeButton.focus(), 80);
  }

  function closePopup(days = DISMISS_DAYS) {
    remember(days);
    overlay.classList.remove('is-open');
    overlay.setAttribute('aria-hidden', 'true');
    window.setTimeout(() => {
      overlay.remove();
      if (lastFocused && typeof lastFocused.focus === 'function') lastFocused.focus();
    }, 240);
  }

  closeButton.addEventListener('click', () => closePopup());
  laterButton.addEventListener('click', () => closePopup());
  cta.addEventListener('click', () => {
    remember(CTA_DAYS);
    window.setTimeout(() => closePopup(CTA_DAYS), 250);
  });

  overlay.addEventListener('click', (event) => {
    if (event.target === overlay) closePopup();
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && overlay.classList.contains('is-open')) closePopup();
  });

  const schedulePopup = () => window.setTimeout(openPopup, SHOW_DELAY);
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', schedulePopup, { once: true });
  } else {
    schedulePopup();
  }
})();

// Every embedded cabinet can take visitors directly to the other Starcade games.
(() => {
  if (document.querySelector('#arcade-stage')) return;
  const games = [
    ['starfall', 'Starfall', '[data-lovejoy-game]'],
    ['block-party', 'Block Party', '[data-block-party]'],
    ['heart-attack', 'Heart Attack', '[data-heart-attack]'],
    ['glitterworm', 'Glitterworm', '[data-glitterworm]'],
    ['susan', 'Susan', '[data-susan-game]']
  ];
  for (const [current, name, selector] of games) {
    const card = document.querySelector(selector)?.closest('.arcade-game-card,.glitterworm-card,.asap-susan-card');
    if (!card) continue;
    const nav = document.createElement('nav');
    nav.className = 'cabinet-links';
    nav.setAttribute('aria-label', 'More Starcade games after ' + name);
    const lobby = document.createElement('a');
    lobby.href = 'starcade.html';
    lobby.textContent = '✦ Starcade';
    nav.append(lobby);
    for (const [id, label] of games) {
      if (id === current) continue;
      const link = document.createElement('a');
      link.href = 'starcade.html#' + id;
      link.textContent = label;
      nav.append(link);
    }
    card.append(nav);
  }
})();

// Keep the native cursor hotspot and text selection. Sparkles never receive input.
(() => {
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const desktop = matchMedia('(min-width: 961px) and (any-pointer: fine)');
  const colors = ['#ff2d8d', '#fff8ec', '#ff88c2', '#ffda75'];
  let previous = 0;
  const live = new Set();
  function sparkle(x, y, angle, distance, size) {
    if (live.size >= 64) return;
    const bit = document.createElement('span');
    bit.className = 'lj-spark';
    bit.setAttribute('aria-hidden', 'true');
    bit.textContent = Math.random() < .75 ? '✦' : '✧';
    Object.assign(bit.style, {
      left: x + 'px', top: y + 'px', fontSize: size + 'px',
      color: colors[Math.floor(Math.random() * colors.length)]
    });
    bit.style.setProperty('--dx', Math.cos(angle) * distance + 'px');
    bit.style.setProperty('--dy', Math.sin(angle) * distance + 'px');
    bit.style.setProperty('--spin', (Math.random() * 200 - 100) + 'deg');
    live.add(bit);
    document.body.append(bit);
    setTimeout(() => { bit.remove(); live.delete(bit); }, 680);
  }
  document.addEventListener('pointermove', e => {
    if (motion.matches || e.pointerType !== 'mouse' || !desktop.matches ||
        e.timeStamp - previous < 27 || e.buttons) return;
    previous = e.timeStamp;
    sparkle(e.clientX + 8, e.clientY + 13, Math.random() * Math.PI, 10 + Math.random()*18, 9 + Math.random()*10);
  }, {passive:true});

  // A scroll cancels the touch pointer. Only release a burst for a tap.
  let touch;
  function burst(e) {
    if (motion.matches) return;
    for (let i=0; i<12; i++) {
      sparkle(e.clientX, e.clientY, i*Math.PI/6 + Math.random()*.25,
        30 + Math.random()*47, 14 + Math.random()*14);
    }
  }
  const options = {capture:true, passive:true};
  document.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button !== 0) return;
    if (e.pointerType === 'mouse') burst(e);
    else touch = {id:e.pointerId, x:e.clientX, y:e.clientY};
  }, options);
  document.addEventListener('pointercancel', () => { touch = null; }, options);
  document.addEventListener('pointerup', e => {
    if (touch?.id !== e.pointerId) return;
    if (Math.hypot(touch.x-e.clientX, touch.y-e.clientY) < 12) burst(e);
    touch = null;
  }, options);
})();

// Share the published policy text across standalone pages, checkout and inquiries.
(() => {
  const policies = {
    application: ['Application terms',location.pathname.split('/').pop(),'[data-application-terms]'],
    gift: ['Gift certificate policies','holiday-certificates.html','#certificate-policies'],
    tattoo: ['Tattoo policies','tattoo-policies.html','.tattoo-policy-grid, [data-appointment-preparation]'],
    party: ['Tattoo party policies','tattoo-party-policies.html','main .module-card:not(.party-next)'],
    vendor: ['Vendor policies','market-policies.html','#policies']
  };
  const page = location.pathname.split('/').pop();
  const reviewed = new Set();
  const gift = document.getElementById('certificate-policies');
  if (gift) gift.hidden = true;
  let checkoutReady = false;
  async function review(key, done, checkout=false) {
    const [title,file,selector] = policies[key];
    const modal = document.createElement('dialog');
    modal.className = 'lj-policy';
    modal.setAttribute('aria-label',title);
    modal.innerHTML = '<header><h2></h2><button type="button" aria-label="Close without agreeing">×</button></header>'+
      '<div tabindex="0" role="region">Loading…</div><p role="status"></p><button type="button" disabled></button>';
    modal.querySelector('h2').textContent = title;
    const body = modal.querySelector('div');
    body.setAttribute('aria-label', title);
    const note = modal.querySelector('p');
    const proceed = modal.lastElementChild;
    proceed.textContent = checkout ? 'I agree · Continue to Square ♡' : 'I’ve read these policies ♡';
    modal.querySelector('button').onclick = () => modal.close();
    modal.onclose = () => modal.remove();
    document.body.append(modal);
    modal.showModal();
    try {
      let source = document;
      if (page !== file) {
        const response = await fetch(file);
        if (!response.ok) throw Error();
        source = new DOMParser().parseFromString(await response.text(),'text/html');
      }
      if (!modal.open) return;
      const sections = [...source.querySelectorAll(selector)];
      if (sections.length !== (key==='tattoo'||key==='party'?2:1)) throw Error();
      body.replaceChildren(...sections.map(node=>node.cloneNode(true)));
      body.querySelectorAll('script,style,.holiday-notice,a[href*="square.link"],#certificate-policies h2').forEach(el=>el.remove());
      body.querySelectorAll('details').forEach(el=>{
        const heading=document.createElement('h3');
        heading.textContent=el.querySelector('summary').textContent;
        el.querySelector('summary').remove();
        el.replaceWith(heading,...el.childNodes);
      });
      body.querySelectorAll('[class],[id],[hidden]').forEach(el=>{
        el.removeAttribute('class');el.removeAttribute('id');el.removeAttribute('hidden');
      });
      body.scrollTop=0;
      body.focus();
      function check(){
        proceed.disabled=body.scrollTop+body.clientHeight < body.scrollHeight-2;
        note.textContent=proceed.disabled?'Scroll to the bottom to continue.':'You’ve reached the end.';
      }
      body.onscroll=check;
      const observer=new ResizeObserver(check);
      observer.observe(body);
      modal.addEventListener('close',()=>observer.disconnect());
      check();
      proceed.onclick=()=>{
        check();
        if(proceed.disabled)return;
        reviewed.add(key);
        modal.close();
        sync();
        done?.();
      };
    } catch {
      body.textContent='The policies could not load. Please close this window and try again.';
    }
  }

  const form=document.querySelector('[data-booking-inquiry],[data-holiday-form],[data-tattoo-party-form],[data-vendor-form],[data-application]');
  const required=form?.hasAttribute('data-application')?['application']:form?.hasAttribute('data-certificate')?['gift','tattoo']:
    form?.hasAttribute('data-booking-inquiry')?['tattoo']:form?.hasAttribute('data-holiday-form')?['gift']:
    form?.hasAttribute('data-tattoo-party-form')?['party']:form?['vendor']:[];
  const checks=form ? [...form.querySelectorAll('[name=terms],[name=policy_ack],[name=booking_acknowledged],[name=guests_acknowledged],[name=policies_acknowledged]')] : [];
  const missing=()=>required.find(key=>!reviewed.has(key));
  const buttons=new Map();
  function sync(){
    for(const check of checks){
      check.disabled=!!missing();
      if(check.disabled)check.checked=false;
    }
    for(const [key,button] of buttons)button.textContent=(reviewed.has(key)?'✓ Reviewed · ':'Read ')+policies[key][0];
    const note=form?.querySelector('[data-booking-policy-note]');
    if(note)note.textContent=missing()?'Scroll to the end of each policy to unlock the checkboxes.':'Please check the acknowledgments to continue.';
  }
  if(form){
    const anchor=checks[0]?.closest('label') || form.querySelector('[type=submit]').parentElement;
    for(const key of required){
      const button=document.createElement('button');
      button.type='button';
      button.className='lj-review';
      button.onclick=()=>review(key);
      buttons.set(key,button);
      anchor.before(button);
    }
    const guard=e=>{
      if(!missing())return;
      e.preventDefault();
      e.stopImmediatePropagation();
      review(missing());
    };
    form.addEventListener('submit',guard,true);
    form.addEventListener('click',e=>{
      if(e.target.closest('button[type=submit],input[type=submit],[data-application-copy],[data-holiday-copy],[data-vendor-copy],[data-party-copy],[data-booking-copy]'))guard(e);
    },true);
    form.addEventListener('reset',()=>{reviewed.clear();sync();});
    window.addEventListener('pageshow',sync);
    sync();
  }
  document.addEventListener('click',e=>{
    const link=e.target.closest('a[href]');
    if(!link || link.origin!==location.origin)return;
    const file=link.pathname.split('/').pop();
    const key=Object.keys(policies).find(k=>k!=='application' && policies[k][1]===file && (k!=='gift'||link.hash==='#certificate-policies'));
    if(key){
      e.preventDefault();
      review(key);
    }
  },true);
  document.querySelectorAll('[data-holiday-buy]').forEach(link=>{
    const destination=link.href;
    link.removeAttribute('href');
    link.tabIndex=0;
    link.setAttribute('role','button');
    link.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();link.click();}};
    link.addEventListener('click',e=>{
      e.preventDefault();
      if(link.hidden)return;
      const go=()=>{if(!link.hidden)location.assign(destination);};
      if(checkoutReady)go();
      else review('gift',()=>{checkoutReady=true;go();},true);
    });
  });
  const direct=Object.keys(policies).find(k=>k!=='application' && policies[k][1]===page && (k!=='gift'||location.hash==='#certificate-policies'));
  if(direct)review(direct);
})();

// Local page search. Only public destinations are indexed, never form data or gift IDs.
(() => {
  const nav=document.querySelector('.site-shell.nav');
  if(!nav || document.body.classList.contains('lj-embedded'))return;
  const pages=[
    ['tattoo-inquiry','Book a tattoo','appointment calendar availability dates times inquiry scheduling openings'],
    ['holiday-certificates','Tattoo gift certificates','gift card holiday buy purchase square present'],
    ['tattoo-sessions','Tattoo sessions + pricing','cost deposit payment square rates'],
    ['market','Market','vendors makers shopping'],
    ['popups','Pop-ups + events','popups calendar dates'],
    ['starcade','Starcade games','arcade play'],
    ['starcade#starfall','Starfall'],
    ['starcade#block-party','Block Party'],
    ['starcade#heart-attack','Heart Attack'],
    ['starcade#glitterworm','Glitterworm'],
    ['starcade#susan','Susan'],
    ['starcade#sun-sign','Guess my sign','quiz'],
    ['holiday-certificates#inquiry','Help with a gift certificate','lost link redeem prepaid credit booking'],
    ['merch','Merch shop','buy prints shirts stickers order pickup shipping'],
    ['index#nonsense','Extremely Important Survey','random nonsense quiz games'],
    ['index#lovejoy-reviews','Guestbook','reviews survey feedback'],
    ['tattoos','Tattoos','artist studio'],
    ['tattoo-get-in-asap','Tattoo openings','last minute asap'],
    ['tattoo-walkins','Walk-in Saturdays','walkins'],
    ['tattoo-session-1hour','1 hour tattoo session','one pricing deposit'],
    ['tattoo-session-3hour','3 hour tattoo session','three pricing deposit'],
    ['tattoo-session-fullday','6 hour tattoo session','six full day pricing deposit'],
    ['tattoo-policies','Tattoo policies','rules deposit cancellation'],
    ['holiday-certificates#certificate-policies','Gift certificate policies','terms'],
    ['tattoo-consent','Tattoo consent','form'],
    ['tattoo-parties','Tattoo parties','party'],
    ['tattoo-party-inquiry','Tattoo party inquiry','book party'],
    ['tattoo-party-booking','Tattoo party pricing','deposit'],
    ['tattoo-party-types','Tattoo party types'],
    ['tattoo-party-policies','Tattoo party policies'],
    ['gallery','Client gallery','photos submit'],
    ['selected-work','Selected work','portfolio art tattoos'],
    ['profile','Artist profile','Jessie Jessica'],
    ['profile-future','Coming soon','future profile'],
    ['about','About LoveJoy','contact email location Fishers'],
    ['index','Home'],
    ['lovejoy-archives','LoveJoy archives','past events'],
    ['market-applications','Market applications','apply vendor'],
    ['market-application-vendor','Vendor interest list','apply market booth'],
    ['market-application-featured-artist','Featured artist application','apply'],
    ['market-application-guest-tattoo','Guest tattoo artist application','apply'],
    ['market-application-workshop','Workshop + space rental','application class'],
    ['market-application-partner','Community partner application','collaboration'],
    ['market-faq','Market FAQ','questions'],
    ['market-policies','Vendor policies','market'],
    ['market-submit','How to submit to the market'],
    ['market-waitlist','Market waitlist'],
    ['market-accepted-vendor','Accepted vendor logistics','market setup'],
    ['events-private','Private event inquiry','book'],
    ['events-collaborate','Pop-up collaboration inquiry','events'],
    ['events-programming','Event programming'],
    ['events-faq','Event FAQ','questions']
  ];
  const trigger=document.createElement('button');
  trigger.type='button';
  trigger.className='lj-find';
  trigger.setAttribute('aria-label','Search LoveJoy');
  trigger.setAttribute('aria-haspopup','dialog');
  trigger.innerHTML='<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg>';
  nav.append(trigger);
  const dialog=document.createElement('dialog');
  dialog.className='lj-search';
  dialog.setAttribute('aria-labelledby','lj-find-label');
  dialog.innerHTML=`<header><label id="lj-find-label" for="lj-query">Find it at LoveJoy ♡</label>
    <button type="button" aria-label="Close search">×</button></header>
    <input autofocus type="search" id="lj-query" autocomplete="off" placeholder="Try gifts, booking or games">
    <small role="status"></small><div></div>`;
  document.body.append(dialog);
  const field=dialog.querySelector('input'),list=dialog.querySelector('div');
  const normalize=s=>s.toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
  function update(){
    const q=normalize(field.value);
    const terms=q.split(' ');
    const results=q?pages.filter(([,label,tags=''])=>{
      const haystack=normalize(label+' '+tags);
      return terms.every(term=>haystack.includes(term)||term.length>3&&term.endsWith('s')&&haystack.includes(term.slice(0,-1)));
    }):pages.slice(0,6);
    list.replaceChildren();
    dialog.querySelector('small').textContent=!q?'Quick links':results.length?results.length+' found':'No match yet. Try one word, like “tattoo”.';
    for(const [route,label] of results){
      const [file,anchor]=route.split('#');
      const link=document.createElement('a');
      link.href=file+'.html'+(anchor?'#'+anchor:'');
      link.textContent=label;
      list.append(link);
    }
    list.scrollTop=0;
  }
  trigger.onclick=()=>{
    if(menu?.classList.contains('open'))menuButton?.click();
    field.value=''; update();dialog.showModal();field.focus();
  };
  dialog.querySelector('button').onclick=()=>dialog.close();
  list.onclick=e=>{if(e.target.closest('a'))dialog.close();};
  field.oninput=update;
  dialog.onkeydown=e=>{
    if(e.key==='Escape'){e.preventDefault();dialog.close();}
    e.stopPropagation();
    if(e.target===field && e.key==='Enter' && !e.isComposing)list.firstElementChild?.click();
  };
})();

// One player per top-level page. Keep it out of the embedded appointment form.
(() => {
  if (window !== window.top || document.querySelector('.lj-player')) return;
  const id = '2QO3gqVHrJfkumjNfnis8m';
  const dock = document.createElement('aside');
  dock.className = 'lj-player';
  dock.setAttribute('aria-label', 'LoveJoy music');
  dock.innerHTML = `
    <button type="button" aria-controls="lj-music-panel" aria-label="Show music player">♫</button>
    <div id="lj-music-panel">
      <a href="https://open.spotify.com/playlist/${id}" target="_blank" rel="noopener">Soft Girl, Regardless ↗</a>
      <div class="lj-track"><div></div></div>
    </div>`;
  document.body.append(dock);
  const toggle = dock.querySelector('button');
  const panel = dock.querySelector('#lj-music-panel');
  const slot = dock.querySelector('.lj-track');
  const mount = slot.firstElementChild;
  const link = dock.querySelector('a');
  const remember = (key,value) => {
    try { sessionStorage.setItem('lj-music-'+key,value); } catch {}
  };
  const read = key => {
    try { return sessionStorage.getItem('lj-music-'+key); } catch { return null; }
  };
  function expand(open) {
    panel.hidden = !open;
    toggle.textContent = open ? '−' : '♫';
    toggle.setAttribute('aria-expanded',String(open));
    toggle.setAttribute('aria-label',open ? 'Minimize music player' : 'Show music player');
  }
  expand(read('open') === 'true');
  toggle.onclick = () => {
    expand(panel.hidden);
    remember('open',!panel.hidden);
  };
  dock.onkeydown = event => {
    if (event.key === 'Escape') { expand(false); toggle.focus(); remember('open',false); }
  };
  let player;
  link.title = 'Open Spotify separately for continuous listening and shuffle';
  link.onclick = event => {
    player?.pause();
    remember('paused',true);
    if (matchMedia('(min-width: 900px)').matches && !event.ctrlKey && !event.metaKey) {
      const popup = window.open(link.href,'lovejoySpotify','popup,width=480,height=660');
      if (popup) { popup.opener = null; event.preventDefault(); }
    }
  };
  // Keep third-party JavaScript outside the document holding a gift link.
  if (document.getElementById('gift')) {
    const frame = document.createElement('iframe');
    frame.title = 'Soft Girl, Regardless on Spotify';
    frame.referrerPolicy = 'no-referrer';
    frame.allow = 'encrypted-media';
    frame.loading = 'lazy';
    frame.src = 'https://open.spotify.com/embed/playlist/' + id + '?theme=0';
    mount.replaceWith(frame);
    return;
  }
  const api = document.createElement('script');
  const fallback = () => { slot.remove(); link.textContent = 'Open playlist in Spotify ↗'; };
  const timeout = setTimeout(fallback,12000);
  window.onSpotifyIframeApiReady = spotify => {
    if (!mount.isConnected) return;
    try {
      spotify.createController(mount,{uri:'spotify:playlist:'+id,width:'100%',height:80,theme:'dark'},controller => {
        player = controller;
        const frame = slot.querySelector('iframe');
        if (frame) frame.title = 'Soft Girl, Regardless on Spotify';
        let played = false;
        controller.addListener('playback_update',({data}) => {
          if (!data.isPaused) played = true;
          if (played && !document.hidden) remember('paused',data.isPaused);
        });
        controller.addListener('ready',() => {
          clearTimeout(timeout);
          if (slot.isConnected && !document.hidden && read('paused') !== 'true') controller.play();
        });
      });
    } catch { fallback(); }
  };
  api.src = 'https://open.spotify.com/embed/iframe-api/v1';
  api.onerror = fallback;
  document.head.appendChild(api);
})();

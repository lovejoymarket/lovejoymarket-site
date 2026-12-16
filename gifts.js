(async () => {
  const box = document.querySelector('#gift');
  const form = document.querySelector('[data-certificate]');
  const id = location.hash.slice(1);
  window.addEventListener('hashchange',()=>location.reload());
  let hours, digest;
  if (/^[a-f0-9]{48}$/.test(id) && window.crypto?.subtle) {
    const hash = await crypto.subtle.digest('SHA-256',new TextEncoder().encode(id));
    digest = Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('');
    hours = giftPool[digest];
  }
  if (!hours) {
    box.innerHTML='<h1>Lost the ribbon? ♡</h1><p>Open the full link from your gift email or <a href="holiday-certificates.html#inquiry">ask Jessie for help</a>.</p>';
    return;
  }
  function terms(){
    return Date.now()>=studio.credit ?
      'From March 1, only the unused amount actually paid counts toward regular pricing. Jessie will confirm your credit and any balance.' :
      'Your tattoo time is paid in full, plus a 20-minute consultation. Complete your session December 21, 2026 – February 28, 2027. From March 1 only the unused amount actually paid becomes credit toward regular pricing.';
  }
  if (form) {
    form.dataset.id=id;
    form.dataset.draftKey=digest;
    form.dataset.hours=hours;
    box.innerHTML='<h1>Your '+hours+'-hour certificate ♡</h1><p>'+terms()+'</p><p>For one client only. <a href="holiday-certificates.html#certificate-policies">Certificate policies</a> apply. Jessie verifies every certificate before confirming.</p>';
    form.hidden=false;
    window.startGiftInquiry();
    return;
  }
  const button=box.querySelector(':scope > button');
  const card=box.querySelector('article');
  button.disabled=false;
  let initialized=false;
  function openGift(){
    button.disabled=true;
    card.hidden=true;
    box.classList.add('opening');
    const motion=!matchMedia('(prefers-reduced-motion: reduce)').matches;
    if(motion) for(let i=0;i<44;i++){
      const piece=document.createElement('i');
      piece.textContent=['♥','✦','✧','•'][i%4];
      box.append(piece);
      const a=i*2.4,r=80+Math.random()*180;
      piece.animate([{transform:'translate(0,0)'},{transform:'translate('+Math.sin(a)*r+'px,'+(Math.cos(a)*r-60)+'px) rotate(240deg)',opacity:0}],{duration:1050}).onfinish=()=>piece.remove();
    }
    setTimeout(()=>{
      box.classList.remove('opening');
      box.querySelector('.parcel').hidden=true;
      const credit = Date.now() >= studio.credit;
      const value = {1:100,3:250,6:500}[hours];
      card.querySelector('.gift-time').textContent = credit ? 'Tattoo credit' : hours+'-hour tattoo session';
      card.querySelector('.gift-value').textContent = credit ? 'Based on the amount paid' : '$'+value+' regular value';
      card.querySelector('p').textContent = credit ? terms() :
        'Paid in full, with an extra 20-minute consultation. Complete your session December 21, 2026 through February 28, 2027. From March 1, only the unused amount paid becomes credit toward regular pricing.';
      card.querySelector('.session-button').href='certificate-booking.html#'+id;
      card.hidden=false;
      if (!initialized && typeof initGiving==='function') {
        initialized=true;
        initGiving(card,id,hours,value,credit);
      }
      button.disabled=false;
      button.textContent='Unwrap it again ♡';
      card.querySelector('h2').focus();
      button.onclick=()=>{box.querySelector('.parcel').hidden=false;openGift();};
    },motion?720:0);
  }
  button.onclick=openGift;
})();

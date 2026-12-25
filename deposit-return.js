(() => {
  const token=location.hash.slice(1).split('?')[0];
  history.replaceState(null,'',location.pathname);
  const messages={
    confirmed:['You’re booked ♡','Your deposit goes toward your session balance. See you at the studio!'],
    expired:['Your hold ended','If you paid, email Jessie before trying again.'],
    review:['Jessie needs to check your booking','Please don’t pay again. Email Jessie for help.'],
    unknown:['Waiting for confirmation','Please don’t pay again. Email Jessie if you need help confirming your time.']
  };
  function show(key){
    const [title,text]=messages[key];
    document.querySelector('h1').textContent=title;
    document.querySelector('[role=status]').textContent=text;
  }
  let attempts=0;
  async function check(){
    if(!depositEndpoint || !/^[a-f0-9-]{36}$/.test(token))return show('unknown');
    try{
      const response=await fetch(depositEndpoint,{method:'POST',credentials:'omit',cache:'no-store',
        body:JSON.stringify({kind:'deposit-status',token}),signal:AbortSignal.timeout(10000)});
      const result=await response.json();
      if(response.ok && result.ok===true && ['confirmed','expired','review'].includes(result.state)){
        return show(result.state);
      }
    }catch{ /* Keep the page pending during transient errors. */ }
    if(++attempts<20)setTimeout(check,6000);
    else show('unknown');
  }
  check();
})();

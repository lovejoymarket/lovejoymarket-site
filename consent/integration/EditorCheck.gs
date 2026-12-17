// Standalone synthetic editor bundle only. No HTML, web entry point or outbound mail.
function testV5Integration(){
  check_(environment_()==='test' && !live_());
  const today=localDay_(),code=secret_(),email=ADULT_.email;
  const ref=newInvite_(email,today,code);
  check_(ref && artistRequest_('pin',ref,{pin:'31562814'}).ok);
  const auth=clientRequest_('verify',code,'31562814');
  check_(auth.session && clientRequest_('verify',code,'31562814').denied);
  const d=Object.assign({},ADULT_,{appointment_date:today,client_date:today,
    client_id:examplePhoto_(),client_signature:TEST_STROKES_});
  const result=clientRequest_('submit',code,auth.session,d);
  check_(result.ok && result.ref===ref);
  check_(clientRequest_('submit',code,auth.session,d).receipt===result.receipt);
  const original=clientRequest_('copy',code,auth.session,result.receipt);
  check_(typeof original==='string' && original.startsWith('JVBER'));
  const record=artistRequest_('open',ref);
  const paths=[[[18,50],[78,180],[111,30],[172,160],[210,100],[300,142]]];
  const request=v=>({digest:v.digest,ticket:v.ticket,checked:true,paths});
  const stale=request(record);
  check_(record.pdf.startsWith('JVBER') && artistRequest_('acknowledge',ref,stale).ok);
  const read=()=>JSON.parse(props_().getProperty(key_(code)));
  const before=read();
  check_(artistRequest_('hold',ref,stale).ok);
  check_(artistRequest_('sign',ref,stale).denied && artistRequest_('acknowledge',ref,stale).denied);
  check_(!read().finalArtist && !read().finalClient);
  const fresh=request(artistRequest_('open',ref));
  check_(fresh.ticket!==stale.ticket && artistRequest_('sign',ref,fresh).denied);
  check_(artistRequest_('acknowledge',ref,fresh).ok && artistRequest_('sign',ref,stale).denied);
  check_(artistRequest_('sign',ref,fresh).ok && artistRequest_('sign',ref,fresh).denied);
  check_(['pdf','digest','clientPdf','clientDigest'].every(k=>read()[k]===before[k]));
  check_(artistRequest_('downloadPin',ref,{pin:'90786451'}).ok);
  check_(clientRequest_('copy',code,auth.session,result.receipt).denied);
  const access=clientRequest_('verify',code,'90786451');
  check_(access.download && clientRequest_('submit',code,access.session,d).denied);
  const final=clientRequest_('copy',code,access.session,access.receipt);
  check_(typeof final==='string' && final.startsWith('JVBER') && final!==original);
  const row=JSON.parse(props_().getProperty(key_(code)));
  check_(row.notice==='mock' && row.digest===row.reviewedDigest);
  for(const [pdf,digest] of [[row.pdf,row.digest],[row.clientPdf,row.clientDigest],
    [row.finalArtist,row.finalArtistHash],[row.finalClient,row.finalClientHash]]){
    const f=owner_(pdf,'application/pdf',row.folder);
    check_(f.sha256Checksum===digest);
  }
  check_(artistRequest_('revoke',ref).ok);
  check_(clientRequest_('copy',code,access.session,access.receipt).denied);
  props_().deleteProperty(key_(code));
  console.log('PASS - test invitation, protected client copy, hold, countersigned pair, final download and revocation. Mail mocked.');
}

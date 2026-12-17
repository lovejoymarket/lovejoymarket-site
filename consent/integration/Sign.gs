// Accept only our own checksum-verified ASCII PDF. No arbitrary uploads or PDF interpreter.
function countersigned_(bytes,paths,day){
  stroke_(paths);date_(day);
  const original=Utilities.newBlob(bytes).getDataAsString('US-ASCII');
  const at=Number(original.split('\nstartxref\n').pop().split('\n')[0]);
  const table=original.slice(at).split('\n');
  check_(table[0]==='xref');
  const count=Number(table[1].split(' ')[1])-1,objects=[];
  check_(count>4 && count<200);
  for(let i=1;i<=count;i++){
    const start=Number(table[i+2].slice(0,10)),end=i===count?at:Number(table[i+3].slice(0,10));
    const s=original.slice(start,end),prefix=i+' 0 obj\n';
    check_(s.startsWith(prefix)&&s.endsWith('\nendobj\n'));
    objects.push(s.slice(prefix.length,-8));
  }
  const pages=objects.filter(s=>s.startsWith('<< /Type /Page '));
  check_(pages.length>=2);
  for(const [index,page] of pages.entries()){
    const id=Number(page.match(/\/Contents (\d+) 0 R/)[1])-1;
    const stream=objects[id];
    let body=stream.slice(stream.indexOf('\nstream\n')+8,-10);
    check_(stream===stream_(body));
    const marker=body.lastIndexOf('PENDING REVIEW');
    check_(marker>=0);
    body=body.slice(0,marker)+'COUNTERSIGNED'+body.slice(marker+14);
    if(index===1){
      const [,x,y,,b]=LAYOUT_.fields.artist_signature;
      for(const path of paths)body+='q .07 .11 .24 RG 1.3 w 1 J 1 j '+path.map(([a,c],i)=>
        (x+6+a*.16).toFixed(2)+' '+(792-y-2-c*(b-y-4)/240).toFixed(2)+(i?' l':' m')).join(' ')+' S Q\n';
      const [,dx,dy]=LAYOUT_.fields.artist_date;
      body+='q BT /F1 9 Tf '+(dx+4)+' '+(792-dy-11)+' Td ('+day+') Tj ET Q\n';
    }
    objects[id]=stream_(body);
  }
  return serialize_(objects);
}
function finalize_(r,paths,save){
  const day=localDay_();
  check_(r.pdf!==r.clientPdf && r.digest!==r.clientDigest);
  const artist=countersigned_(readPdf_(r),paths,day);
  const client=countersigned_(readPdf_({root:r.root,folder:r.folder,pdf:r.clientPdf,digest:r.clientDigest}),paths,day);
  check_(!client.includes('/Subtype /Image'));
  if(!r.finalArtist){
    const [a,c]=Drive.Files.generateIds({count:2,space:'drive'}).ids;
    check_(a && c && new Set([a,c,r.pdf,r.clientPdf]).size===4);
    Object.assign(r,{finalArtist:a,finalClient:c,finalArtistHash:hash_(artist),
      finalClientHash:hash_(client),review:'signing',reviewedDigest:r.digest});
    save();
  }
  check_(r.finalArtistHash===hash_(artist)&&r.finalClientHash===hash_(client));
  for(const [id,hash,doc,name] of [[r.finalArtist,r.finalArtistHash,artist,'Artist-final.pdf'],
    [r.finalClient,r.finalClientHash,client,'Client-final.pdf']]){
    ensure_(id,r.folder,'application/pdf',hash,Utilities.newBlob(doc,'application/pdf',name),name);
  }
  delete r.activeReview; r.review='countersigned';r.finalized=Date.now();save();
}

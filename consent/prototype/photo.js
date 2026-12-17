// Consent-only browser adapter. Only bounded, opaque RGB pixels cross the form boundary.
function upload(node,key){
  make(node,'p','Show all four corners in good light. JPEG or PNG, up to 5 MB. No PDFs. ID photos appear only on the artist copy.');
  const label=make(node,'label',fields[key].label);
  const input=inputs[key]=make(label,'input');
  input.type='file';input.accept='image/jpeg,image/png';input.setAttribute('aria-required','true');
  // A separate camera control keeps the primary picker available for saved photos.
  const camera=make(node,'input');
  camera.type='file';camera.accept='image/jpeg,image/png';camera.setAttribute('capture','environment');
  camera.hidden=true;
  button(node,'Take a photo',()=>camera.click());
  const preview=make(node,'canvas'), feedback=make(node,'span');
  preview.hidden=true;preview.style='height:auto;aspect-ratio:auto;touch-action:auto;padding:0';
  preview.setAttribute('aria-label','Identification photo preview');
  feedback.setAttribute('role','status');
  let revision=0;
  function reset(){
    revision++;
    if(files[key])invalidateSignatures();
    delete files[key];preview.width=1;preview.hidden=true;input.value=camera.value='';
    feedback.textContent='';changed();
  }
  // Discard guardian pixels whenever the conditional section closes.
  input.resetPhoto=reset;
  button(node,'Remove photo',reset);
  camera.onchange=input.onchange=async e=>{
    const file=e.target.files[0];
    if(!file)return;
    invalidateSignatures();
    const rev=++revision;
    input.value=camera.value='';
    delete files[key];preview.hidden=true;preview.width=1;changed();
    let bitmap;
    try{
      if(file.size>5000000||!['image/png','image/jpeg'].includes(file.type))throw Error();
      const header=new Uint8Array(await file.slice(0,8).arrayBuffer());
      if(file.type==='image/png'?header.join(',')!=='137,80,78,71,13,10,26,10':header.slice(0,3).join(',')!=='255,216,255')throw Error();
      feedback.textContent='Preparing photo…';
      bitmap=await createImageBitmap(file,{imageOrientation:'from-image'});
      if(rev!==revision)return;
      const w=bitmap.width,h=bitmap.height;
      if(w*h>20000000)throw Error();
      const scale=Math.min(1,1400/w,1400/h,Math.sqrt(1000000/(w*h)));
      const width=Math.floor(w*scale),height=Math.floor(h*scale);
      if(Math.min(width,height)<320)throw Error();
      preview.width=width;preview.height=height;
      const ctx=preview.getContext('2d');
      ctx.fillStyle='#fff';ctx.fillRect(0,0,width,height);
      ctx.drawImage(bitmap,0,0,width,height);
      const pixels=ctx.getImageData(0,0,width,height).data;
      const hexes=Array.from({length:256},(_,n)=>n.toString(16).padStart(2,'0'));
      let hex='',chunk='';
      for(let i=0;i<pixels.length;i+=4){
        chunk+=hexes[pixels[i]]+hexes[pixels[i+1]]+hexes[pixels[i+2]];
        if(chunk.length>=8192){hex+=chunk;chunk='';}
      }
      files[key]={width,height,hex:hex+chunk};
      preview.hidden=false;feedback.textContent='Check that every edge is visible and the text is clear.';
      changed();
    }catch{
      if(rev===revision){reset();feedback.textContent='Choose a clear JPEG or PNG under 5 MB, up to 20 megapixels. Avoid narrow crops.';}
    }finally{if(bitmap)bitmap.close();}
  };
}

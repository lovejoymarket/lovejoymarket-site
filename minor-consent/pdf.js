/* A dependency-free PDF writer for three locally rasterized, letter-sized forms.
 * File content is generated in the browser. No transport or external services. */
function makePdf(images) {
  const enc = new TextEncoder(), chunks = [], offsets = [0]; let bytes = 0;
  const add = x => { const a=typeof x==='string'?enc.encode(x):new Uint8Array(x); chunks.push(a);bytes+=a.byteLength; };
  const obj = (id, content) => {offsets[id]=bytes;add(id+' 0 obj\n'); if(Array.isArray(content)){content.forEach(add);}else add(content);add('\nendobj\n');};
  add('%PDF-1.4\n');add(new Uint8Array([37,226,227,207,211,10]));
  obj(1,'<< /Type /Catalog /Pages 2 0 R >>');
  const kids=images.map((_,i)=>(3+3*i)+' 0 R').join(' ');
  obj(2,'<< /Type /Pages /Count '+images.length+' /Kids [ '+kids+' ] >>');
  images.forEach((im,i)=>{
    const page=3+3*i, photo=page+1, stream=page+2;
    obj(page,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /XObject << /PageImage '+photo+' 0 R >> >> /Contents '+stream+' 0 R >>');
    obj(photo,['<< /Type /XObject /Subtype /Image /Width '+im.width+' /Height '+im.height+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+im.data.byteLength+' >>\nstream\n',im.data,'\nendstream']);
    const cmds='q\n612 0 0 792 0 0 cm\n/PageImage Do\nQ\n';
    obj(stream,'<< /Length '+enc.encode(cmds).length+' >>\nstream\n'+cmds+'endstream');
  });
  const xref=bytes;
  add('xref\n0 '+offsets.length+'\n0000000000 65535 f \n'+offsets.slice(1).map(x=>String(x).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n');
  return new Blob(chunks,{type:'application/pdf'});
}
if(typeof module!=='undefined')module.exports={makePdf};

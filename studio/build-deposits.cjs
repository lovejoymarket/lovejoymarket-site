// Default is the isolated project. --studio is for owner review only and
// keeps the original Studio assets, services and properties intact.
const fs=require('node:fs');
const isolated=!process.argv.includes('--studio');
if(process.argv.includes('--manifest')){
  const manifest=require('./appsscript.json');
  if(isolated)manifest.dependencies.enabledAdvancedServices=manifest.dependencies.enabledAdvancedServices.filter(x=>x.serviceId==='calendar');
  if(isolated)manifest.oauthScopes=manifest.oauthScopes.filter(x=>!x.includes('gmail.'));
  for(const scope of ['calendar.events.owned','script.external_request']){
    manifest.oauthScopes.push('https://www.googleapis.com/auth/'+scope);
  }
  console.log(JSON.stringify(manifest,null,2));
}else{
  console.log('const depositSandbox_='+isolated+';');
  if(!isolated)require('./build-gift.cjs');
  const files=isolated?['../studio-rules.js','Code.gs']:[];
  for(const file of [...files,'Square.gs','Deposits.gs']){
    console.log(fs.readFileSync(__dirname+'/'+file,'utf8'));
  }
}

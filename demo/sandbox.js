// Runs code from the Code app. This page has no access to Rockpool's files or to Chrome.
addEventListener('message', e => {
  if (e.source !== parent || !e.data || e.data.type !== 'run') return;
  const bridge = `<script>(()=>{const s=(k,a)=>parent.postMessage({type:'log',kind:k,text:a.map(x=>{try{return typeof x==='string'?x:x instanceof Error?x.message:JSON.stringify(x)}catch{return String(x)}}).join(' ')},'*');
for(const k of['log','info','warn','error']){const o=console[k];console[k]=(...a)=>{s(k,a);o.apply(console,a)}}
addEventListener('error',e=>s('error',[e.message+(e.lineno?' (line '+e.lineno+')':'')]));addEventListener('unhandledrejection',e=>s('error',['Unhandled: '+(e.reason&&e.reason.message||e.reason)]))})()<\/script>`;
  document.open(); document.write(bridge + e.data.html); document.close();
}, { once: true });
parent.postMessage({ type: 'ready' }, '*');

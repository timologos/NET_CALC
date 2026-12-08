// Runs inside the Android app. CapacitorHttp makes fetch() use native HTTP, so there is no CORS limit.
const CG='https://api.coingecko.com/api/v3',YF='https://query1.finance.yahoo.com';
const J=async(u,o)=>{const r=await fetch(u,o);if(!r.ok)throw new Error('HTTP '+r.status);return r.json()};
const JX=async(u,o)=>(await fetch(u,o)).json();
const H1={headers:{'User-Agent':'Mozilla/5.0','Accept':'application/json'}};
const YJ=u=>J(u,H1),CJ=u=>J(u,H1);
const SP=window.Capacitor&&window.Capacitor.Plugins&&window.Capacitor.Plugins.SecureStoragePlugin;
const sec={
  async set(k,v){try{SP?await SP.set({key:k,value:v}):localStorage.setItem('s_'+k,v)}catch(e){}},
  async get(k){try{return SP?(await SP.get({key:k})).value:localStorage.getItem('s_'+k)}catch(e){return null}},
  async del(k){try{SP?await SP.remove({key:k}):localStorage.removeItem('s_'+k)}catch(e){}}
};
const ls=k=>{try{return JSON.parse(localStorage.getItem(k))||[]}catch(e){return []}};
const put=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
const wal=()=>ls('wal'),exs=()=>ls('exs');
let pick=null,RES=[],tm;
const msg=t=>{window.ST=t;const e=$('st');if(e)e.textContent=t};
const run=async f=>{msg('Working…');try{await f();msg('Updated '+new Date().toLocaleTimeString())}catch(e){msg('Error: '+e.message)}};
const logo=(c,s)=>c==='Crypto'?'https://assets.coincap.io/assets/icons/'+s.toLowerCase()+'@2x.png':'https://financialmodelingprep.com/image-stock/'+s+'.png';
const hex=b=>[...b].map(x=>x.toString(16).padStart(2,'0')).join('');
const b64=b=>btoa(String.fromCharCode(...b));
async function hmac(secret,data,hash='SHA-256'){
  const k=await crypto.subtle.importKey('raw',typeof secret==='string'?new TextEncoder().encode(secret):secret,{name:'HMAC',hash},false,['sign']);
  return new Uint8Array(await crypto.subtle.sign('HMAC',k,data instanceof Uint8Array?data:new TextEncoder().encode(data)));
}

/* ---------- search + prices ---------- */
function sq(v){clearTimeout(tm);tm=setTimeout(()=>doSearch(v.trim()),350)}
async function doSearch(q){
  if(q.length<2){$('sr').innerHTML='';return}
  const [y,c]=await Promise.allSettled([YJ(YF+'/v1/finance/search?q='+encodeURIComponent(q)+'&quotesCount=20&newsCount=0'),CJ(CG+'/search?query='+encodeURIComponent(q))]);
  RES=[];const seen=new Set();
  ((y.value&&y.value.quotes)||[]).forEach(x=>{
    const t=x.quoteType;if(!x.symbol||!['EQUITY','ETF','FUTURE','MUTUALFUND','CRYPTOCURRENCY'].includes(t))return;
    const nm=x.shortname||x.longname||'';
    if(t==='CRYPTOCURRENCY'){if(!/-USD$/.test(x.symbol))return;const l=x.symbol.slice(0,-4);seen.add(l);RES.push({l,s:nm+' · Crypto',src:{t:'yf',sym:x.symbol},c:'Crypto',logo:logo('Crypto',l)});return}
    RES.push({l:x.symbol,s:nm+' · '+x.exchDisp,src:{t:'yf',sym:x.symbol},c:x.symbol.endsWith('.AT')?'Greek stocks':t==='ETF'?'ETFs':t==='FUTURE'?'Commodities':'US stocks',logo:logo('S',x.symbol)});
  });
  ((c.value&&c.value.coins)||[]).slice(0,8).forEach(x=>{const l=x.symbol.toUpperCase();if(seen.has(l))return;RES.push({l,s:x.name+' · Crypto',src:{t:'cg',id:x.id},c:'Crypto',logo:x.thumb})});
  $('sr').innerHTML=RES.map((x,i)=>`<div class="row" onclick="choose(${i})" style="cursor:pointer"><span style="display:flex;align-items:center;min-width:0"><img class="lg" src="${esc(x.logo||'')}" onerror="this.style.visibility='hidden'" alt=""><span style="min-width:0"><b>${esc(x.l)}</b><div class="mut">${esc(x.s)}</div></span></span></div>`).join('')||('<p class="mut">'+(y.status==='rejected'&&c.status==='rejected'?'Search unavailable. Check your internet connection.':'No results')+'</p>');
}
const FXC={};
async function toEUR(c){
  if(FXC[c]&&Date.now()-FXC[c].t<36e5)return FXC[c].r;
  const r=(await J('https://api.frankfurter.dev/v1/latest?base='+c+'&symbols=EUR')).rates.EUR;FXC[c]={r,t:Date.now()};return r;
}
async function yfPrice(s){
  const m=(await YJ(YF+'/v8/finance/chart/'+encodeURIComponent(s)+'?range=1d&interval=1d')).chart.result[0].meta;
  let p=m.regularMarketPrice,c=m.currency;
  if(c==='USD'||c==='EUR')return{p,cur:c};
  if(c==='GBp'||c==='GBX'){p/=100;c='GBP'}
  return{p:p*await toEUR(c),cur:'EUR'};
}
async function cgPrice(id){return (await CJ(CG+'/simple/price?ids='+id+'&vs_currencies=usd'))[id].usd}
async function choose(i){
  const x=RES[i];pick={src:x.src,logo:x.logo};$('hn').value=x.l;$('hc').value=x.c;$('sr').innerHTML='<p class="mut">Fetching price…</p>';
  try{
    const r=x.src.t==='cg'?{p:await cgPrice(x.src.id),cur:'USD'}:await yfPrice(x.src.sym);
    $('hp').value=r.p;$('hp').readOnly=true;$('hp').placeholder='Live price';$('hu').value=r.cur;$('hq').focus();
    $('sr').innerHTML='<p class="pos">'+esc(x.l)+' at '+sym(r.cur)+r.p+'. Now add quantity and account below.</p>';
  }catch(e){$('sr').innerHTML='<p class="neg">Price unavailable for this listing ('+esc(e.message)+'). Try another result.</p>'}
}
async function fxUpdate(){
  let r;
  try{r=(await J('https://api.frankfurter.dev/v1/latest?base=USD&symbols=EUR')).rates.EUR}catch(e){}
  if(!r){try{r=(await J('https://open.er-api.com/v6/latest/USD')).rates.EUR}catch(e){}}
  if(r>0.3&&r<2){S.fx=r;S.fxt=Date.now()}
}
async function refresh(){
  await fxUpdate();
  const hs=S.h.filter(h=>h.src);
  const ids=[...new Set(hs.filter(h=>h.src.t==='cg').map(h=>h.src.id))];
  if(ids.length){try{const d=await CJ(CG+'/simple/price?ids='+ids.join(',')+'&vs_currencies=usd');hs.forEach(h=>{if(h.src.t==='cg'&&d[h.src.id]){h.p=d[h.src.id].usd;h.cur='USD'}})}catch(e){}}
  await Promise.all(hs.filter(h=>h.src.t==='yf').map(async h=>{try{const m=await yfPrice(h.src.sym);h.p=m.p;h.cur=m.cur}catch(e){}}));
  save();
}

/* ---------- synced holdings ---------- */
function setSync(tag,acct,rows){
  S.h=S.h.filter(h=>h.sync!==tag);
  const m={};rows.forEach(r=>{const k=r.n+(r.c||'');if(m[k]&&!r.c)m[k].q+=r.q;else m[k]={...r}});
  Object.values(m).filter(r=>r.c==='Cash'||r.q*r.p>0.01).forEach(r=>S.h.push({id:uid(),n:r.n,c:r.c||'Crypto',a:acct,q:r.q,p:r.p,cur:r.cur||'USD',sync:tag,logo:r.c||r.n.startsWith('Token')?'':logo('Crypto',r.n),...(r.src?{src:r.src}:{})}));
  save();
}

/* ---------- exchanges (read-only keys) ---------- */
const EX={
  okx:{n:'OKX',host:'https://www.okx.com',async sync(c){
    const g=async p=>{const ts=new Date().toISOString(),sig=b64(await hmac(c.secret,ts+'GET'+p));
      const r=await JX(c.host+p,{headers:{'OK-ACCESS-KEY':c.key,'OK-ACCESS-SIGN':sig,'OK-ACCESS-TIMESTAMP':ts,'OK-ACCESS-PASSPHRASE':c.pass}});
      if(r.code!=='0')throw new Error(r.msg||'OKX error '+r.code);return r.data};
    const rows=[],a=await g('/api/v5/account/balance');
    ((a[0]&&a[0].details)||[]).forEach(d=>{if(+d.eq>0)rows.push({n:d.ccy,q:+d.eq,p:+d.eqUsd/+d.eq})});
    for(const d of await g('/api/v5/asset/balances')){
      const q=+d.bal;if(!q)continue;let p=1;
      if(!['USDT','USDC','USD'].includes(d.ccy)){try{p=+(await J(c.host+'/api/v5/market/ticker?instId='+d.ccy+'-USDT')).data[0].last}catch(e){continue}}
      rows.push({n:d.ccy,q,p});
    }
    return rows}},
  bybit:{n:'Bybit (EU)',host:'https://api.bybit.eu',async sync(c){
    const ts=Date.now()+'',rw='5000',qs='accountType=UNIFIED',sig=hex(await hmac(c.secret,ts+c.key+rw+qs));
    const r=await JX(c.host+'/v5/account/wallet-balance?'+qs,{headers:{'X-BAPI-API-KEY':c.key,'X-BAPI-TIMESTAMP':ts,'X-BAPI-RECV-WINDOW':rw,'X-BAPI-SIGN':sig}});
    if(r.retCode!==0)throw new Error(r.retMsg||'Bybit error');
    return r.result.list.flatMap(a=>a.coin).filter(x=>+x.walletBalance>0).map(x=>({n:x.coin,q:+x.walletBalance,p:+x.usdValue/+x.walletBalance}))}},
  kraken:{n:'Kraken',host:'https://api.kraken.com',async sync(c){
    const path='/0/private/Balance',nonce=Date.now()*1000+'',body='nonce='+nonce;
    const d=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(nonce+body)));
    const pb=new TextEncoder().encode(path),m=new Uint8Array(pb.length+d.length);m.set(pb);m.set(d,pb.length);
    const sig=b64(await hmac(Uint8Array.from(atob(c.secret),x=>x.charCodeAt(0)),m,'SHA-512'));
    const r=await JX(c.host+path,{method:'POST',headers:{'API-Key':c.key,'API-Sign':sig,'Content-Type':'application/x-www-form-urlencoded'},body});
    if(r.error&&r.error.length)throw new Error(r.error[0]);
    const rows=[];
    for(const [k,v] of Object.entries(r.result)){
      const q=+v;if(!q)continue;let s=k.replace(/\.[A-Z]$/,'');
      if(s==='XBT'||s==='XXBT')s='BTC';else if(s.length===4&&/^[XZ]/.test(s))s=s.slice(1);
      if(s==='USD'||s==='EUR'){rows.push({n:s+' cash',c:'Cash',q:1,p:q,cur:s});continue}
      try{rows.push({n:s,q,p:(await yfPrice(s+'-USD')).p})}catch(e){}
    }
    return rows}}
};
async function addEx(){
  const t=$('et').value,k=$('ek').value.trim(),s=$('es').value.trim(),p=$('ep').value.trim();
  if(!k||!s)return toast('API key and secret are required');
  if(t==='okx'&&!p)return toast('OKX needs a passphrase');
  const id=uid();
  await sec.set('ex_'+id,JSON.stringify({key:k,secret:s,pass:p,host:$('eh').value.trim()}));
  put('exs',[...exs(),{id,type:t,label:$('en').value.trim()||EX[t].n}]);render();syncEx(id);
}
async function syncEx(id){
  const e=exs().find(x=>x.id===id);if(!e)return;
  await run(async()=>{const c=JSON.parse(await sec.get('ex_'+id));c.host=c.host||EX[e.type].host;setSync('ex:'+id,e.label,await EX[e.type].sync(c))});
}
function delEx(id){ask('Remove this connection and its holdings?',async()=>{await sec.del('ex_'+id);put('exs',exs().filter(x=>x.id!==id));S.h=S.h.filter(h=>h.sync!=='ex:'+id);save()})}

/* ---------- Solana wallets (public address only) ---------- */
function addWallet(){
  const a=$('sa').value.trim();if(a.length<32)return toast('Enter a valid wallet address');
  const w={id:uid(),addr:a,label:$('sl').value.trim()||'Phantom'};put('wal',[...wal(),w]);render();syncWallet(w.id);
}
async function syncWallet(id){
  const w=wal().find(x=>x.id===id);if(!w)return;
  await run(async()=>{
    const rpc=(m,p)=>JX('https://api.mainnet-beta.solana.com',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method:m,params:p})}).then(r=>{if(r.error)throw new Error(r.error.message);return r.result});
    const sol=(await rpc('getBalance',[w.addr])).value/1e9;
    const t=await rpc('getTokenAccountsByOwner',[w.addr,{programId:'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA'},{encoding:'jsonParsed'}]);
    const tk=t.value.map(x=>x.account.data.parsed.info).filter(i=>i.tokenAmount.uiAmount>0);
    const rows=[{n:'SOL',q:sol,p:(await yfPrice('SOL-USD')).p,src:{t:'yf',sym:'SOL-USD'}}];
    let tp={};if(tk.length){try{tp=await CJ(CG+'/simple/token_price/solana?contract_addresses='+tk.map(i=>i.mint).join(',')+'&vs_currencies=usd')}catch(e){}}
    tk.forEach(i=>{const p=tp[i.mint]&&tp[i.mint].usd;if(p)rows.push({n:'Token '+i.mint.slice(0,4)+'…',q:i.tokenAmount.uiAmount,p})});
    setSync('sol:'+id,w.label,rows);
  });
}
function delWallet(id){ask('Remove this wallet and its holdings?',()=>{put('wal',wal().filter(x=>x.id!==id));S.h=S.h.filter(h=>h.sync!=='sol:'+id);save()})}
async function syncAll(){for(const w of wal())await syncWallet(w.id);for(const e of exs())await syncEx(e.id)}

/* ---------- hooks into the app ---------- */
const _add=addH;
addH=function(){const n=S.h.length;_add();if(S.h.length>n&&pick){const h=S.h[S.h.length-1];h.src=pick.src;h.logo=pick.logo;pick=null;save()}};
const item=(t,s,a,r)=>`<div class="r"><div class="g"><b>${esc(t)}</b><div class="mut">${esc(s)}</div></div><button class="ib" onclick="${a}">Sync</button><button class="ib" onclick="${r}">Remove</button></div>`;
V.Connect=()=>`<div class="card"><h2>Live prices</h2><p class="mut">Prices and the USD/EUR rate refresh every minute while the app is open.</p><div class="f"><button class="btn" onclick="run(refresh)">Refresh prices</button><button class="btn g" onclick="syncAll()">Sync all accounts</button></div></div>
<div class="card"><h2>Solana wallets</h2><p class="mut">Public address only. No keys or signing.</p>${wal().map(w=>item(w.label,w.addr.slice(0,6)+'…'+w.addr.slice(-4),`syncWallet('${w.id}')`,`delWallet('${w.id}')`)).join('')}<div class="f" style="margin-top:10px"><input id="sl" placeholder="Label (e.g. Phantom main)"><input id="sa" placeholder="Wallet address"><button class="btn full" onclick="addWallet()">Add and sync wallet</button></div></div>
<div class="card"><h2>Exchanges</h2><p class="mut">Use read-only API keys. They are stored encrypted on this phone.</p>${exs().map(e=>item(e.label,EX[e.type].n,`syncEx('${e.id}')`,`delEx('${e.id}')`)).join('')}<div class="f" style="margin-top:10px"><select id="et" class="full"><option value="okx">OKX</option><option value="bybit">Bybit (EU)</option><option value="kraken">Kraken</option></select><input id="en" class="full" placeholder="Label (optional)"><input id="ek" class="full" placeholder="API key"><input id="es" class="full" placeholder="API secret"><input id="ep" class="full" placeholder="Passphrase (OKX only)"><input id="eh" class="full" placeholder="Custom host (optional, e.g. https://eea.okx.com)"><button class="btn full" onclick="addEx()">Connect and sync</button></div></div>`;
render();
const auto=()=>{refresh().then(()=>msg('Live · '+new Date().toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'}))).catch(()=>msg('Offline · prices may be outdated'))};
auto();setInterval(auto,60000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)auto()});
setTimeout(syncAll,3000);

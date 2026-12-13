// Runs inside the Android app. CapacitorHttp makes fetch() use native HTTP, so there is no CORS limit.
const CG='https://api.coingecko.com/api/v3',YF='https://query1.finance.yahoo.com';
const CHTTP=window.Capacitor&&window.Capacitor.Plugins&&window.Capacitor.Plugins.CapacitorHttp;
async function http(u,o={}){
  if(CHTTP){
    let r;try{r=await CHTTP.request({url:u,method:o.method||'GET',headers:o.headers||{},data:o.data!==undefined?o.data:o.body,responseType:'text',connectTimeout:15000,readTimeout:20000})}catch(e){throw new Error('Network error: '+(e.message||e))}
    return{status:r.status,text:typeof r.data==='string'?r.data:JSON.stringify(r.data)};
  }
  let r;try{r=await fetch(u,o)}catch(e){throw new Error('Network error: '+e.message)}
  return{status:r.status,text:await r.text()};
}
const J=async(u,o)=>{const r=await http(u,o);if(r.status<200||r.status>=300)throw new Error('HTTP '+r.status);return JSON.parse(r.text)};
const JX=async(u,o)=>{const r=await http(u,o);try{return JSON.parse(r.text)}catch(e){throw new Error('Unexpected reply (HTTP '+r.status+'): '+r.text.slice(0,90))}};
const H1={headers:{'User-Agent':'Mozilla/5.0','Accept':'application/json'}};
const YJ=u=>J(u,H1),CJ=u=>J(u,H1);
const SP=window.Capacitor&&window.Capacitor.Plugins&&window.Capacitor.Plugins.SecureStoragePlugin;
const sec={
  async set(k,v){try{if(SP){await SP.set({key:k,value:v});return}}catch(e){}try{localStorage.setItem('s_'+k,v)}catch(e){}},
  async get(k){try{if(SP){const r=await SP.get({key:k});if(r&&r.value)return r.value}}catch(e){}try{return localStorage.getItem('s_'+k)}catch(e){return null}},
  async del(k){try{if(SP)await SP.remove({key:k})}catch(e){}try{localStorage.removeItem('s_'+k)}catch(e){}}
};
const ls=k=>{try{return JSON.parse(localStorage.getItem(k))||[]}catch(e){return []}};
const put=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
const wal=()=>ls('wal'),exs=()=>ls('exs');
const hm=()=>new Date().toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'});
const mark=(k,id,o)=>{put(k,ls(k).map(x=>x.id===id?{...x,...o}:x));render()};
let pick=null,RES=[],tm;
const msg=t=>{t=tr(t);window.ST=t;const e=$('st');if(e)e.textContent=t};
const run=async f=>{pb(1);msg('Working…');try{await f();msg('Updated '+hm());toast('Prices updated',1)}catch(e){msg('Error: '+e.message);toast('Error: '+e.message)}finally{pb(0)}};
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
  let p=m.regularMarketPrice,pv=+(m.chartPreviousClose||m.previousClose)||0,c=m.currency;
  if(c==='USD'||c==='EUR')return{p,pv,cur:c};
  if(c==='GBp'||c==='GBX'){p/=100;pv/=100;c='GBP'}
  const f=await toEUR(c);return{p:p*f,pv:pv*f,cur:'EUR'};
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
  try{const j=await J('https://api.frankfurter.dev/v1/latest?base=EUR&symbols=USD,GBP,CHF,CAD,AUD,JPY');if(j.rates&&j.rates.USD){S.rt=j.rates;S.fx=1/j.rates.USD;S.fxt=Date.now();return}}catch(e){}
  try{const r=(await J('https://open.er-api.com/v6/latest/EUR')).rates;if(r&&r.USD){S.rt={USD:r.USD,GBP:r.GBP,CHF:r.CHF,CAD:r.CAD,AUD:r.AUD,JPY:r.JPY};S.fx=1/r.USD;S.fxt=Date.now()}}catch(e){}
}
async function refresh(){
  await fxUpdate();
  const hs=S.h.filter(h=>h.src);hs.forEach(h=>{h._o=h.p});
  const ids=[...new Set(hs.filter(h=>h.src.t==='cg').map(h=>h.src.id))];
  if(ids.length){try{const d=await CJ(CG+'/simple/price?ids='+ids.join(',')+'&vs_currencies=usd&include_24hr_change=true');hs.forEach(h=>{const o=d[h.src.id];if(h.src.t==='cg'&&o){h.p=o.usd;h.pv=o.usd_24h_change!=null?o.usd/(1+o.usd_24h_change/100):0;h.cur='USD'}})}catch(e){}}
  await Promise.all(hs.filter(h=>h.src.t==='yf').map(async h=>{try{const m=await yfPrice(h.src.sym);h.p=m.p;h.pv=m.pv;h.cur=m.cur}catch(e){}}));
  hs.forEach(h=>{if(h._o!==undefined&&h.p!==h._o)h.fl=h.p>h._o?1:-1;delete h._o});
  save();setTimeout(()=>{S.h.forEach(h=>{delete h.fl})},1600);
}

/* ---------- synced holdings ---------- */
function setSync(tag,acct,rows,detect){
  S.hd='';
  const old=S.h.filter(h=>h.sync===tag&&h.c==='Cash');
  S.h=S.h.filter(h=>h.sync!==tag);
  const m={};
  rows.forEach(r=>{
    const st=!r.c&&['USDC','USDT','USD'].includes(r.n),k=st?'$'+r.n:r.n+(r.c||'');
    if(st){m[k]=m[k]||{n:r.n,c:'Cash',q:1,p:0,cur:'USD'};m[k].p+=r.q*r.p}
    else if(m[k]&&!r.c)m[k].q+=r.q;else m[k]={...r};
  });
  Object.values(m).filter(r=>r.c==='Cash'||Math.abs(r.q*r.p)>0.01).forEach(r=>{
    const cr=!r.c&&!r.tok&&!r.n.startsWith('Token');
    S.h.push({id:uid(),n:r.n,c:r.c||'Crypto',a:acct,q:r.q,p:r.p,cur:r.cur||'USD',sync:tag,logo:cr?logo('Crypto',r.n):'',...(r.src?{src:r.src}:cr?{src:{t:'yf',sym:r.n+'-USD'}}:{})});
  });
  if(detect)old.forEach(o=>{const nw=S.h.find(h=>h.sync===tag&&h.c==='Cash'&&h.n===o.n),drop=o.p-(nw?nw.p:0);
    if(drop>0.005)S.t.push({ty:'out',a:Math.round(drop*100)/100,cur:o.cur,c:'Card',n:acct+' card',d:today(),k:'',x:'dl'+Date.now()+o.n})});
  save();
}
function addExt(l){
  let n=0;const have=new Set(S.t.map(x=>x.x).filter(Boolean).concat(S.dx||[]));
  l.forEach(t=>{if(!have.has(t.x)){S.t.push(t);n++}});
  if(n)save();return n;
}

/* ---------- exchanges (read-only keys) ---------- */
const BE={10002:'The phone clock is too far off.',10003:'Invalid API key. Bybit EU keys must come from bybit.eu.',10004:'Signature error: the secret does not match the key.',10005:'Permission denied: give the key Read access (Wallet, Assets and Card).',10010:'The key is restricted to other IP addresses. Remove the IP restriction.',10016:'Bybit service error, try again later.'};
const bybitErr=(c,m)=>(BE[c]?BE[c]+' ':'')+'(Bybit '+c+': '+m+')';
async function cardTx(call){
  const P={type:'SIDE_QUERY_FINANCIAL_ALL',limit:100,page:1};
  let r;try{r=await call('POST','/v5/card/transaction/query-asset-records',P,true)}catch(e){if(e.code===10004)r=await call('POST','/v5/card/transaction/query-asset-records',P);else throw e}
  const out=[];
  for(const x of r.data||[]){
    if(x.tradeStatus==='2'||x.status==='2')continue;
    const ty=['3','7'].includes(x.side)?'out':x.side==='5'?'in':null;if(!ty)continue;
    let a=Math.abs(+x.basicAmount||+x.billAmount||0),cur=x.basicCurrency||'USD';if(!a)continue;
    if(cur!=='USD'&&cur!=='EUR'){try{a*=await toEUR(cur);cur='EUR'}catch(e){continue}}
    out.push({ty,a,cur,c:x.merchCategoryDesc||'Card',n:x.merchName||'',d:ymd(new Date(+x.txnCreate||x.txnCreate)),k:'',x:'bb'+x.txnId});
  }
  return out;
}
const EX={
  okx:{n:'OKX',host:'https://www.okx.com',async sync(c){
    const g=async p=>{const ts=new Date().toISOString(),sig=b64(await hmac(c.secret,ts+'GET'+p));
      const r=await JX(c.host+p,{headers:{'User-Agent':'Mozilla/5.0','Content-Type':'application/json','OK-ACCESS-KEY':c.key,'OK-ACCESS-SIGN':sig,'OK-ACCESS-TIMESTAMP':ts,'OK-ACCESS-PASSPHRASE':c.pass}});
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
    let off=0;try{const t=await JX(c.host+'/v5/market/time');off=(+t.time||Date.now())-Date.now()}catch(e){}
    const call=async(method,path,params,asQ)=>{
      const ts=(Date.now()+off)+'',rw='20000',useQ=method==='GET'||asQ,qs=useQ?new URLSearchParams(params||{}).toString():'',body=useQ?'':JSON.stringify(params||{});
      const h={'X-BAPI-API-KEY':c.key,'X-BAPI-TIMESTAMP':ts,'X-BAPI-RECV-WINDOW':rw,'X-BAPI-SIGN':hex(await hmac(c.secret,ts+c.key+rw+(useQ?qs:body)))};
      if(!useQ)h['Content-Type']='application/json';
      const r=await JX(c.host+path+(qs?'?'+qs:''),{method,headers:h,body:useQ?undefined:body});
      if(r.retCode!==0){const e=new Error(bybitErr(r.retCode,r.retMsg));e.code=r.retCode;throw e}
      return r.result};
    const rows=[],errs=[];
    try{(await call('GET','/v5/account/wallet-balance',{accountType:'UNIFIED'})).list.flatMap(a=>a.coin).forEach(x=>{if(+x.walletBalance>0)rows.push({n:x.coin,q:+x.walletBalance,p:(+x.usdValue/+x.walletBalance)||1})})}catch(e){errs.push(e)}
    try{for(const x of (await call('GET','/v5/asset/transfer/query-account-coins-balance',{accountType:'FUND'})).balance){
      const q=+x.walletBalance;if(!(q>0))continue;let p=1;
      if(!['USDC','USDT','USD'].includes(x.coin)){try{p=(await yfPrice(x.coin+'-USD')).p}catch(e){continue}}
      rows.push({n:x.coin,q,p})}}catch(e){errs.push(e)}
    if(errs.length===2)throw errs[0];
    try{rows.tx=await cardTx(call)}catch(e){rows.txErr=e.message}
    return rows}},
  kraken:{n:'Kraken',host:'https://api.kraken.com',async sync(c){
    const path='/0/private/Balance',nonce=Date.now()*1000+'',body='nonce='+nonce;
    const d=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(nonce+body)));
    const pb2=new TextEncoder().encode(path),m=new Uint8Array(pb2.length+d.length);m.set(pb2);m.set(d,pb2.length);
    const sig=b64(await hmac(Uint8Array.from(atob(c.secret),x=>x.charCodeAt(0)),m,'SHA-512'));
    const r=await JX(c.host+path,{method:'POST',headers:{'API-Key':c.key,'API-Sign':sig,'Content-Type':'application/x-www-form-urlencoded'},data:{nonce},body});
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
  put('exs',[...exs(),{id,type:t,label:$('en').value.trim()||EX[t].n}]);['en','ek','es','ep','eh'].forEach(k=>delete DR[k]);window.CLR=1;render();syncEx(id);
}
async function syncEx(id,q){
  const e=exs().find(x=>x.id===id);if(!e)return;pb(1);
  let c=null;
  try{
    c=JSON.parse(await sec.get('ex_'+id));if(!c)throw new Error('Saved key not found. Remove the connection and add it again.');
    const saved=c.host||'',hosts=saved?[saved]:e.type==='okx'?['https://eea.okx.com','https://www.okx.com','https://app.okx.com']:[EX[e.type].host],errs=[];
    let rows=null;
    for(const hh of hosts){try{c.host=hh;rows=await EX[e.type].sync(c);break}catch(er){errs.push(er.message)}}
    if(!rows)throw new Error([...new Set(errs)].join(' | '));
    if(!saved&&e.type==='okx')await sec.set('ex_'+id,JSON.stringify(c));
    setSync('ex:'+id,e.label,rows,e.type==='bybit'&&!(rows.tx&&rows.tx.length));
    const n=rows.tx?addExt(rows.tx):0;
    const note=rows.txErr?' · Card payments: '+rows.txErr:rows.tx?' · '+n+' new card payments':'';
    mark('exs',id,{ok:1,m:'Synced '+hm()+' · '+rows.length+' balances'+note});if(!q)toast(e.label+' synced',1);
  }catch(err){mark('exs',id,{ok:0,m:String(err.message||err)+(c?' [host: '+c.host+']':'')});if(!q)toast('Sync failed. See details under the connection.')}
  finally{pb(0)}
}
function delEx(id){ask('Remove this connection and its holdings?',async()=>{await sec.del('ex_'+id);put('exs',exs().filter(x=>x.id!==id));S.h=S.h.filter(h=>h.sync!=='ex:'+id);save();toast('Connection removed',1)})}

/* ---------- Solana wallets (public address only) ---------- */
const EVM={eth:{n:'Ethereum',rpc:'https://ethereum-rpc.publicnode.com',nat:'ETH',bs:'https://eth.blockscout.com'},bnb:{n:'BNB Chain',rpc:'https://bsc-rpc.publicnode.com',nat:'BNB'},pol:{n:'Polygon',rpc:'https://polygon-bor-rpc.publicnode.com',nat:'POL',bs:'https://polygon.blockscout.com'},arb:{n:'Arbitrum',rpc:'https://arbitrum-one-rpc.publicnode.com',nat:'ETH',bs:'https://arbitrum.blockscout.com'},opt:{n:'Optimism',rpc:'https://optimism-rpc.publicnode.com',nat:'ETH',bs:'https://optimism.blockscout.com'},base:{n:'Base',rpc:'https://base-rpc.publicnode.com',nat:'ETH',bs:'https://base.blockscout.com'},avax:{n:'Avalanche',rpc:'https://avalanche-c-chain-rpc.publicnode.com',nat:'AVAX'}};
const NETS={sol:{n:'Solana',re:/^[1-9A-HJ-NP-Za-km-z]{32,44}$/},btc:{n:'Bitcoin',re:/^(bc1[a-z0-9]{20,70}|[13][a-km-zA-HJ-NP-Z1-9]{25,40})$/}};
Object.entries(EVM).forEach(([k,v])=>{NETS[k]={n:v.n,re:/^0x[a-fA-F0-9]{40}$/}});
Object.assign(NETS,{trx:{n:'Tron',re:/^T[1-9A-HJ-NP-Za-km-z]{33}$/},xrp:{n:'XRP Ledger',re:/^r[1-9A-HJ-NP-Za-km-z]{24,34}$/},ltc:{n:'Litecoin',re:/^(ltc1[a-z0-9]{20,70}|[LM3][a-km-zA-HJ-NP-Z1-9]{25,40})$/},doge:{n:'Dogecoin',re:/^D[1-9A-HJ-NP-Za-km-z]{25,40}$/},ton:{n:'TON',re:/^(EQ|UQ)[A-Za-z0-9_-]{46}$/}});
const CGID={POL:'polygon-ecosystem-token',TON:'the-open-network'};
async function natPrice(s){try{return (await yfPrice(s+'-USD')).p}catch(e){if(CGID[s])return cgPrice(CGID[s]);throw e}}
const SYMC={'So11111111111111111111111111111111111111112':'SOL'};
async function tokSym(m){
  if(SYMC[m])return SYMC[m];
  try{const ps=(await J('https://api.dexscreener.com/latest/dex/tokens/'+m)).pairs||[],b=ps.find(x=>x.baseToken&&x.baseToken.address===m),q=ps.find(x=>x.quoteToken&&x.quoteToken.address===m);
    const s=b?b.baseToken.symbol:q?q.quoteToken.symbol:null;if(s)return SYMC[m]=s}catch(e){}
  return SYMC[m]=m.slice(0,4)+'\u2026';
}
function harvest(o,neg,out){
  if(Array.isArray(o)){o.forEach(x=>harvest(x,neg,out));return}
  if(o&&typeof o==='object'){
    if(o.type==='token'&&o.data&&o.data.address&&o.value!==undefined){out.push({mint:o.data.address,q:+o.data.amount,v:+o.value,neg});return}
    for(const [k,v] of Object.entries(o))harvest(v,neg||/borrow|debt/i.test(k),out);
  }
}
async function jupPos(a){
  const key=await sec.get('jup_key');
  if(!key)return{rows:[],wallet:[],note:'Add a free Jupiter API key to include staked JUP and Jupiter positions'};
  const j=await J('https://api.jup.ag/portfolio/v1/positions/'+a,{headers:{'x-api-key':key}}),rows=[],wallet=[];
  for(const el of j.elements||[]){
    const out=[];harvest(el.data,false,out);const nm=el.name||el.label||'Jupiter',isW=el.label==='Wallet'&&el.type==='multiple';
    for(const t of out){
      if(!isFinite(t.v)||Math.abs(t.v)<0.01||t.mint==='So11111111111111111111111111111111111111112'&&isW)continue;
      const s=await tokSym(t.mint),ok=t.q&&isFinite(t.q),sg=t.neg?-1:1;
      if(isW)wallet.push({n:s,q:Math.abs(t.q),p:Math.abs(t.v)/Math.abs(t.q),tok:1});
      else rows.push({n:s+' ('+nm+')',q:ok?sg*Math.abs(t.q):sg,p:ok?Math.abs(t.v)/Math.abs(t.q):Math.abs(t.v),c:'DeFi'});
    }
  }
  return{rows,wallet,note:rows.length?'':'No Jupiter positions found'};
}
const usdOf=o=>{for(const k of ['usdValue','valueUsd','totalUsdValue','totalValueUsd','marketValueRefreshed','marketValue','netAccountValue','value']){if(o[k]!==undefined&&o[k]!==null&&o[k]!==''&&isFinite(+o[k]))return +o[k]}return NaN};
function kHarvest(o,neg,out){
  if(Array.isArray(o)){o.forEach(x=>kHarvest(x,neg,out));return}
  if(o&&typeof o==='object'){
    const m=o.mintAddress||o.mint||o.tokenMint,u=usdOf(o);
    if(typeof m==='string'&&isFinite(u)&&u!==0){out.push({mint:m,v:u,neg});return}
    for(const [k,v] of Object.entries(o))kHarvest(v,neg||/borrow|debt/i.test(k),out);
  }
}
async function kaminoPos(a){
  const rows=[],notes=[],g=async u=>{try{return await J(u)}catch(e){return null}};
  const ob=await g('https://api.kamino.finance/kamino-market/7u3HeHxYDLhnCoErrtycNokbQYbWGzLs6JSDqGAv5PfF/users/'+a+'/obligations');
  if(ob){const out=[];kHarvest(ob,false,out);for(const t of out){const s=await tokSym(t.mint);rows.push({n:s+' (Kamino Lend)',q:t.neg?-1:1,p:Math.abs(t.v),c:'DeFi'})}}
  const kv=await g('https://api.kamino.finance/kvaults/users/'+a+'/positions');
  if(kv)(Array.isArray(kv)?kv:(kv.positions||[])).forEach(p=>{const u=usdOf(p);if(isFinite(u)&&u>0.01)rows.push({n:(p.tokenSymbol||p.symbol||'Vault')+' (Kamino Earn)',q:1,p:u,c:'DeFi'});else notes.push('Kamino Earn vault found, value unreadable')});
  return{rows,note:[...new Set(notes)].join(' \u00b7 ')||(rows.length?'':'No Kamino positions found')};
}
const WS={
  async sol(a){
    const rpc=(m,p)=>JX('https://api.mainnet-beta.solana.com',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method:m,params:p})}).then(r=>{if(r.error)throw new Error(r.error.message);return r.result});
    const sol=(await rpc('getBalance',[a])).value/1e9;
    const t=await rpc('getTokenAccountsByOwner',[a,{programId:'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA'},{encoding:'jsonParsed'}]);
    const tk=t.value.map(x=>x.account.data.parsed.info).filter(i=>i.tokenAmount.uiAmount>0),rows=[{n:'SOL',q:sol,p:await natPrice('SOL')}];
    let tp={};if(tk.length){try{tp=await CJ(CG+'/simple/token_price/solana?contract_addresses='+tk.map(i=>i.mint).join(',')+'&vs_currencies=usd')}catch(e){}}
    tk.forEach(i=>{const p=tp[i.mint]&&tp[i.mint].usd;if(p)rows.push({n:'Token '+i.mint.slice(0,4)+'\u2026',q:i.tokenAmount.uiAmount,p,tok:1})});
    const dn=[];let all=rows;
    try{const j=await jupPos(a);if(j.wallet.length){all=all.filter(r=>!r.tok);all.push(...j.wallet)}all.push(...j.rows);if(j.note)dn.push(j.note)}catch(e){dn.push('Jupiter: '+e.message)}
    try{const k=await kaminoPos(a);all.push(...k.rows);if(k.note)dn.push(k.note)}catch(e){dn.push('Kamino: '+e.message)}
    all.note=dn.join(' \u00b7 ');return all},
  async btc(a){const j=await J('https://blockstream.info/api/address/'+a),c=j.chain_stats,m=j.mempool_stats;return [{n:'BTC',q:(c.funded_txo_sum-c.spent_txo_sum+m.funded_txo_sum-m.spent_txo_sum)/1e8,p:await natPrice('BTC')}]},
  async trx(a){const j=await J('https://api.trongrid.io/v1/accounts/'+a),d=(j.data&&j.data[0])||{},rows=[{n:'TRX',q:(d.balance||0)/1e6,p:await natPrice('TRX')}];const u=(d.trc20||[]).map(o=>o['TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t']).find(Boolean);if(u)rows.push({n:'USDT',q:u/1e6,p:1});return rows},
  async xrp(a){const j=await JX('https://s1.ripple.com:51234/',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({method:'account_info',params:[{account:a,ledger_index:'validated'}]})});if(!j.result||!j.result.account_data)throw new Error((j.result&&j.result.error_message)||'Account not found or not activated');return [{n:'XRP',q:+j.result.account_data.Balance/1e6,p:await natPrice('XRP')}]},
  async ltc(a){const j=await J('https://api.blockcypher.com/v1/ltc/main/addrs/'+a+'/balance');return [{n:'LTC',q:j.final_balance/1e8,p:await natPrice('LTC')}]},
  async doge(a){const j=await J('https://api.blockcypher.com/v1/doge/main/addrs/'+a+'/balance');return [{n:'DOGE',q:j.final_balance/1e8,p:await natPrice('DOGE')}]},
  async ton(a){const j=await J('https://toncenter.com/api/v2/getAddressBalance?address='+a);return [{n:'TON',q:j.result/1e9,p:await natPrice('TON')}]}
};
Object.keys(EVM).forEach(k=>{WS[k]=async a=>{
  const c=EVM[k],r=await JX(c.rpc,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method:'eth_getBalance',params:[a,'latest']})});
  if(r.error)throw new Error(r.error.message);
  const rows=[{n:c.nat,q:Number(BigInt(r.result))/1e18,p:await natPrice(c.nat)}];
  if(c.bs){try{(await J(c.bs+'/api/v2/addresses/'+a+'/token-balances')).forEach(x=>{const tk=x.token||{},rate=+tk.exchange_rate;if(tk.type==='ERC-20'&&rate>0&&tk.symbol){const q=Number(BigInt(x.value))/Math.pow(10,+tk.decimals||18);if(q*rate>0.01)rows.push({n:tk.symbol.toUpperCase(),q,p:rate,tok:1})}})}catch(e){}}
  return rows}});
async function saveJup(){const v=$('jk').value.trim();if(!v)return toast('Paste your Jupiter API key');await sec.set('jup_key',v);try{localStorage.setItem('jup_set','1')}catch(e){}window.CLR=1;render();toast('Jupiter key saved',1)}
function addWallet(){
  const net=$('sn').value,a=$('sa').value.trim();
  if(!NETS[net].re.test(a))return toast('That does not look like a valid '+NETS[net].n+' address');
  const w={id:uid(),net,addr:a,label:$('sl').value.trim()||NETS[net].n};put('wal',[...wal(),w]);window.CLR=1;render();syncWallet(w.id);
}
async function syncWallet(id,q){
  const w=wal().find(x=>x.id===id);if(!w)return;pb(1);
  try{
    const rows=await WS[w.net||'sol'](w.addr);S.h=S.h.filter(h=>h.sync!=='sol:'+id);setSync('w:'+w.id,w.label,rows);
    mark('wal',id,{ok:1,m:'Synced '+hm()+' \u00b7 '+rows.length+' assets'+(rows.note?' \u00b7 '+rows.note:'')});if(!q)toast(w.label+' synced',1);
  }catch(err){mark('wal',id,{ok:0,m:String(err.message||err)});if(!q)toast('Sync failed. See details under the wallet.')}
  finally{pb(0)}
}
function delWallet(id){ask('Remove this wallet and its holdings?',()=>{put('wal',wal().filter(x=>x.id!==id));S.h=S.h.filter(h=>h.sync!=='w:'+id&&h.sync!=='sol:'+id);save();toast('Wallet removed',1)})}
async function syncAll(q){for(const w of wal())await syncWallet(w.id,q);for(const e of exs())await syncEx(e.id,q)}

/* ---------- asset detail data + history ---------- */
const RG={'1D':['1d','5m'],'1W':['5d','30m'],'1M':['1mo','1d'],'1Y':['1y','1d'],'5Y':['5y','1wk']};
async function assetChart(h,r){
  if(h.src.t==='cg'){const d={'1D':1,'1W':7,'1M':30,'1Y':365,'5Y':1825}[r];const j=await CJ(CG+'/coins/'+h.src.id+'/market_chart?vs_currency=usd&days='+d);return{cur:'USD',pts:j.prices.map(([t,v])=>({d:new Date(t).toLocaleDateString(),v}))}}
  const [rg,iv]=RG[r],j=(await YJ(YF+'/v8/finance/chart/'+encodeURIComponent(h.src.sym)+'?range='+rg+'&interval='+iv)).chart.result[0],q=j.indicators.quote[0].close;
  const fm=r==='1D'||r==='1W'?{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'}:{year:'numeric',month:'short',day:'numeric'};
  return{cur:j.meta.currency,pts:j.timestamp.map((t,i)=>({d:new Date(t*1000).toLocaleString([],fm),v:q[i]})).filter(p=>p.v!=null)};
}
async function assetInfo(h){
  const rows=[];
  if(h.src.t==='yf'){
    const m=(await YJ(YF+'/v8/finance/chart/'+encodeURIComponent(h.src.sym)+'?range=1d&interval=1d')).chart.result[0].meta,c=m.currency,P=v=>v!=null?fmtP(v,c):null;
    rows.push(['Day range',m.regularMarketDayLow!=null?P(m.regularMarketDayLow)+' - '+P(m.regularMarketDayHigh):null],['52-week range',m.fiftyTwoWeekLow!=null?P(m.fiftyTwoWeekLow)+' - '+P(m.fiftyTwoWeekHigh):null],['Previous close',P(m.chartPreviousClose)],['Volume',m.regularMarketVolume?m.regularMarketVolume.toLocaleString(LOC()):null],['Exchange',m.fullExchangeName||m.exchangeName],['Type',m.instrumentType]);
  }
  if(h.c==='Crypto'){try{
    const s=(h.src.t==='yf'?h.src.sym.replace(/-USD$/,''):h.n).toLowerCase(),a=(await CJ(CG+'/coins/markets?vs_currency=usd&symbols='+s))[0];
    if(a)rows.push(['Market cap',a.market_cap?'$'+a.market_cap.toLocaleString(LOC()):null],['Rank',a.market_cap_rank?'#'+a.market_cap_rank:null],['24h volume',a.total_volume?'$'+a.total_volume.toLocaleString(LOC()):null],['All-time high',a.ath?'$'+a.ath.toLocaleString(LOC()):null],['Circulating supply',a.circulating_supply?Math.round(a.circulating_supply).toLocaleString(LOC()):null]);
  }catch(e){}}
  return rows.filter(r=>r[1]);
}
async function backfill(){
  if(S.hd===today())return;
  const ys=S.h.filter(h=>h.src&&h.src.t==='yf'&&h.c!=='Cash');if(!ys.length)return;
  const ser=await Promise.all(ys.map(async h=>{try{
    const j=(await YJ(YF+'/v8/finance/chart/'+encodeURIComponent(h.src.sym)+'?range=1y&interval=1d')).chart.result[0],cur=j.meta.currency;
    const f=cur==='USD'?S.fx:cur==='EUR'?1:(cur==='GBp'||cur==='GBX')?await toEUR('GBP')/100:await toEUR(cur),m={};
    j.timestamp.forEach((t,i)=>{const v=j.indicators.quote[0].close[i];if(v!=null)m[new Date(t*1000).toISOString().slice(0,10)]=v*f*h.q});return m}catch(e){return null}}));
  const ok=ser.filter(Boolean);if(!ok.length)return;
  const rest=S.h.filter(h=>{const i=ys.indexOf(h);return i<0||!ser[i]}).reduce((a,h)=>a+val(h),0);
  const dates=[...new Set(ok.flatMap(m=>Object.keys(m)))].sort(),lv=ok.map(m=>m[Object.keys(m).sort()[0]]);
  S.hist=dates.map(dt=>{ok.forEach((m,i)=>{if(m[dt]!==undefined)lv[i]=m[dt]});return{d:dt,v:lv.reduce((a,b)=>a+b,0)+rest}});
  S.hd=today();save();
}


/* ---------- hooks into the app ---------- */
const _add=addH;
addH=function(){const n=S.h.length;_add();if(S.h.length>n&&pick){const h=S.h[S.h.length-1];h.src=pick.src;h.logo=pick.logo;pick=null;save();S.hd='';save();refresh().then(()=>backfill()).catch(()=>{})}};
const item=(t,s,st,a,r)=>`<div class="r"><div class="g"><b>${esc(t)}</b><div class="mut">${esc(s)}</div>${st&&st.m?`<div class="${st.ok?'mut':'neg'}" style="font-size:12px;white-space:normal;margin-top:2px">${esc(st.m)}</div>`:''}</div><button class="ib" onclick="${a}">Sync</button><button class="ib" onclick="${r}">Remove</button></div>`;
const wsub=w=>(NETS[w.net||'sol']||NETS.sol).n+' \u00b7 '+w.addr.slice(0,6)+'\u2026'+w.addr.slice(-4);
function exsel(){const o=$('et').value==='okx';$('ep').style.display=o?'':'none';$('eh').style.display=o?'':'none'}
window.afterRender=()=>{if($('et'))exsel()};
V.Connect=()=>`<div class="card"><h2>Live prices</h2><p class="mut">Everything refreshes when you open the app, when you pull down, and every 15 minutes.</p><div class="f"><button class="btn" onclick="fullRefresh(true)">Refresh prices</button><button class="btn g" onclick="syncAll()">Sync all accounts</button></div></div>
<div class="card"><h2>Wallets</h2><p class="mut">Public address only. No keys or signing. Pick the network first.</p>${wal().map(w=>item(w.label,wsub(w),w,`syncWallet('${w.id}')`,`delWallet('${w.id}')`)).join('')}<div class="f" style="margin-top:10px"><select id="sn" class="full">${Object.entries(NETS).map(([k,v])=>`<option value="${k}">${v.n}</option>`).join('')}</select><input id="sl" class="full" placeholder="Label (optional)"><input id="sa" class="full" placeholder="Wallet address"><button class="btn full" onclick="addWallet()">Add and sync wallet</button></div><div class="f" style="margin-top:14px"><input id="jk" class="full" placeholder="Jupiter API key (free, adds staked JUP and DeFi)"><button class="btn g full" onclick="saveJup()">Save Jupiter key${localStorage.getItem('jup_set')?' (saved)':''}</button></div></div>
<div class="card"><h2>Exchanges</h2><p class="mut">Use read-only API keys. They are stored encrypted on this phone. Bybit connections also record card spending in Cash flow.</p>${exs().map(e=>item(e.label,EX[e.type].n,e,`syncEx('${e.id}')`,`delEx('${e.id}')`)).join('')}<div class="f" style="margin-top:10px"><select id="et" class="full" onchange="exsel()"><option value="bybit">Bybit (EU)</option><option value="okx">OKX</option><option value="kraken">Kraken</option></select><input id="en" class="full" placeholder="Label (optional)"><input id="ek" class="full" placeholder="API key"><input id="es" class="full" placeholder="API secret"><input id="ep" class="full" placeholder="Passphrase" style="display:none"><select id="eh" class="full" style="display:none"><option value="">OKX region: detect automatically</option><option value="https://www.okx.com">Global</option><option value="https://eea.okx.com">EU</option><option value="https://app.okx.com">US</option></select><button class="btn full" onclick="addEx()">Connect and sync</button></div></div>`;
render();
let LASTR=0,BUSYR=false;
async function fullRefresh(manual){
  if(BUSYR)return;BUSYR=true;LASTR=Date.now();pb(1);
  try{await refresh();msg('Live \u00b7 '+hm());backfill().catch(()=>{})}catch(e){msg('Offline \u00b7 prices may be outdated')}
  try{await syncAll(true)}catch(e){}
  if(AC.u&&AC.u.ver)cloudSync(true).catch(()=>{});
  BUSYR=false;pb(0);if(manual)toast('Updated',1);
}
/* ---------- account + cloud sync (Firebase REST) ---------- */
const fbc=()=>{try{return JSON.parse(localStorage.getItem('fbcfg'))||{}}catch(e){return{}}};
const fbOK=()=>{const x=fbc();return !!(x.apiKey&&x.dbUrl)};
const AC={u:null,tok:null,t:0,last:0,msg:''};
const FBE={EMAIL_EXISTS:'This email already has an account.',INVALID_LOGIN_CREDENTIALS:'Wrong email or password.',EMAIL_NOT_FOUND:'No account with this email.',INVALID_PASSWORD:'Wrong email or password.',WEAK_PASSWORD:'The password is too weak (use at least 8 characters).',INVALID_EMAIL:'That email address is not valid.',TOO_MANY_ATTEMPTS_TRY_LATER:'Too many attempts. Try again later.',USER_DISABLED:'This account is disabled.',OPERATION_NOT_ALLOWED:'Email and password sign-in is not enabled in your Firebase project.',CREDENTIAL_TOO_OLD_LOGIN_AGAIN:'Please sign in again.',TOKEN_EXPIRED:'Please sign in again.',INVALID_ID_TOKEN:'Please sign in again.',MISSING_PASSWORD:'Enter a password.'};
async function fbCall(ep,body){
  const r=await JX('https://identitytoolkit.googleapis.com/v1/accounts:'+ep+'?key='+fbc().apiKey,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  if(r.error){const m=String(r.error.message||'').split(/[ :]/)[0];throw new Error(FBE[m]||r.error.message||'Request failed')}return r;
}
async function acctSet(r){AC.tok=r.idToken||r.id_token;AC.t=Date.now();const rt=r.refreshToken||r.refresh_token;if(rt)await sec.set('fb_rt',rt)}
async function acctLookup(){const r=await fbCall('lookup',{idToken:AC.tok}),u=r.users&&r.users[0];if(!u)throw new Error('Account not found');AC.u={uid:u.localId,email:u.email,ver:!!u.emailVerified};return AC.u}
async function acctRefresh(){
  const rt=await sec.get('fb_rt');if(!rt)throw new Error('Please sign in again.');
  const r=await JX('https://securetoken.googleapis.com/v1/token?key='+fbc().apiKey,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:'grant_type=refresh_token&refresh_token='+encodeURIComponent(rt)});
  if(r.error)throw new Error('Please sign in again.');await acctSet(r);
}
async function acctEnsure(){if(AC.tok&&Date.now()-AC.t<3e6)return;await acctRefresh()}
async function acctInit(){if(!fbOK()||!(await sec.get('fb_rt')))return;try{await acctRefresh();await acctLookup();if(AC.u.ver)await cloudSync(true,true)}catch(e){AC.u=null;AC.tok=null}}
async function acctUp(){
  const e=$('ae').value.trim(),p=$('ap').value;if(!e||p.length<8)return toast('Enter your email and a password of at least 8 characters');
  pb(1);try{const r=await fbCall('signUp',{email:e,password:p,returnSecureToken:true});await acctSet(r);await fbCall('sendOobCode',{requestType:'VERIFY_EMAIL',idToken:AC.tok});await acctLookup();toast('Account created. Check your email to verify it.',1)}catch(x){toast(x.message)}finally{pb(0);settings()}
}
async function acctIn(){
  const e=$('ae').value.trim(),p=$('ap').value;if(!e||!p)return toast('Enter your email and password');
  pb(1);try{const r=await fbCall('signInWithPassword',{email:e,password:p,returnSecureToken:true});await acctSet(r);await acctLookup();if(AC.u.ver)await cloudSync(false,true);else toast('Please verify your email first.',1)}catch(x){toast(x.message)}finally{pb(0);settings()}
}
async function acctForgot(){const e=$('ae').value.trim();if(!e)return toast('Enter your email first');try{await fbCall('sendOobCode',{requestType:'PASSWORD_RESET',email:e});toast('Password reset email sent',1)}catch(x){toast(x.message)}}
async function acctResend(){try{await acctEnsure();await fbCall('sendOobCode',{requestType:'VERIFY_EMAIL',idToken:AC.tok});toast('Verification email sent',1)}catch(x){toast(x.message)}}
async function acctCheck(){try{await acctEnsure();await acctLookup();if(AC.u.ver){toast('Email verified',1);await cloudSync(false,true)}else toast('Not verified yet. Open the link in the email first.')}catch(x){toast(x.message)}settings()}
async function acctPw(){
  const c0=$('ac1').value,n=$('ac2').value;if(n.length<8)return toast('The new password needs at least 8 characters');
  try{const r=await fbCall('signInWithPassword',{email:AC.u.email,password:c0,returnSecureToken:true});await acctSet(r);const r2=await fbCall('update',{idToken:AC.tok,password:n,returnSecureToken:true});await acctSet(r2);toast('Password changed',1)}catch(x){toast(x.message)}settings();
}
async function acctOut(silent){AC.u=null;AC.tok=null;await sec.del('fb_rt');if(!silent){toast('Signed out',1);settings()}}
function acctDel(){ask('Delete your account and cloud data? Data on this phone stays.',async()=>{try{await acctEnsure();await JX(fbc().dbUrl+'/users/'+AC.u.uid+'.json?auth='+AC.tok,{method:'DELETE'});await fbCall('delete',{idToken:AC.tok});await acctOut(true);toast('Account deleted',1)}catch(x){toast(x.message)}settings()})}
function fbSave(){const a=$('fa').value.trim(),d=$('fd').value.trim().replace(/\/+$/,'');if(!a||!/^https:\/\//.test(d))return toast('Enter the API key and the database URL (https://...)');try{localStorage.setItem('fbcfg',JSON.stringify({apiKey:a,dbUrl:d}))}catch(e){}toast('Saved',1);settings()}
async function cloudGet(){await acctEnsure();const r=await JX(fbc().dbUrl+'/users/'+AC.u.uid+'.json?auth='+AC.tok);if(r&&r.error)throw new Error(String(r.error));return r}
async function cloudPut(){await acctEnsure();const r=await JX(fbc().dbUrl+'/users/'+AC.u.uid+'.json?auth='+AC.tok,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({u:S.u||Date.now(),d:JSON.stringify(S)})});if(r&&r.error)throw new Error(String(r.error));AC.last=Date.now();AC.msg=''}
function applyCloud(o){S=Object.assign({h:[],t:[],s:[],hist:[],fx:0.9,disp:'EUR',lang:'en',rt:{},cb:{}},JSON.parse(o.d));S.h=S.h.filter(h=>h.c!=='NFTs');S.u=o.u;AC.last=Date.now();save(true)}
function useCloud(){applyCloud(window.CLOUD);closeSheet();toast('Account data loaded',1)}
async function usePhone(){S.u=Date.now();closeSheet();try{await cloudPut();toast('Cloud updated',1)}catch(e){toast(e.message)}}
async function cloudSync(quiet,first){
  if(!AC.u||!AC.u.ver)return;
  try{
    const o=await cloudGet();
    if(!o||!o.d){await cloudPut();if(!quiet)toast('Cloud sync is on',1);return}
    if(first&&S.h.length&&o.u!==S.u){window.CLOUD=o;sheet(`<h3>Which data do you want to keep?</h3><p class="mut">This phone and your account both have data.</p><div class="f"><button class="btn g" onclick="useCloud()">Use account data</button><button class="btn" onclick="usePhone()">Keep data from this phone</button></div>`);return}
    if(o.u>(S.u||0))applyCloud(o);else if((S.u||0)>o.u)await cloudPut();else AC.last=Date.now();
    if(!quiet)toast('Synced',1);
  }catch(e){AC.msg=e.message;if(!quiet)toast(e.message)}
}
let CT;window.afterSave=()=>{if(!AC.u||!AC.u.ver)return;clearTimeout(CT);CT=setTimeout(()=>cloudPut().catch(e=>{AC.msg=e.message}),8000)};
window.acctHTML=()=>{
  if(!fbOK())return `<p class="mut">Create a free Firebase project to turn on accounts and cloud sync, then paste its Web API key and Realtime Database URL here. The steps are in the README.</p><div class="f"><input id="fa" class="full" placeholder="Firebase Web API key"><input id="fd" class="full" placeholder="Database URL (https://...firebaseio.com)"><button class="btn full" onclick="fbSave()">Save</button></div>`;
  if(!AC.u)return `<p class="mut">Sign in to back up your data in the cloud and use it on other devices. Your exchange keys never leave this phone.</p><div class="f"><input id="ae" class="full" type="email" placeholder="Email" autocapitalize="none"><input id="ap" class="full" type="password" placeholder="Password"><button class="btn" onclick="acctIn()">Sign in</button><button class="btn g" onclick="acctUp()">Create account</button><button class="btn g full" onclick="acctForgot()">Forgot password?</button></div>`;
  if(!AC.u.ver)return `<p><b>${esc(AC.u.email)}</b></p><p class="mut">Check your inbox and open the verification link. Cloud sync starts once your email is verified.</p><div class="f"><button class="btn" onclick="acctCheck()">I have verified</button><button class="btn g" onclick="acctResend()">Resend email</button><button class="btn g full" onclick="acctOut()">Sign out</button></div>`;
  return `<p><b>${esc(AC.u.email)}</b></p><p class="mut">Cloud sync is on${AC.last?' \u00b7 last sync '+new Date(AC.last).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'}):''}${AC.msg?' \u00b7 '+esc(AC.msg):''}</p><div class="f"><button class="btn" onclick="cloudSync(false).then(settings)">Sync now</button><button class="btn g" onclick="acctOut()">Sign out</button><input id="ac1" class="full" type="password" placeholder="Current password"><input id="ac2" class="full" type="password" placeholder="New password"><button class="btn g full" onclick="acctPw()">Change password</button><button class="btn d full" onclick="acctDel()">Delete account</button></div>`;
};
acctInit().finally(()=>{fullRefresh();setInterval(()=>fullRefresh(),15*60000)});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&Date.now()-LASTR>60000)fullRefresh()});

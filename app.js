{
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid=()=>Math.random().toString(36).slice(2,9)+Date.now().toString(36).slice(-5);
const CUR={PHP:'₱',USD:'$',EUR:'€',GBP:'£',SGD:'S$',AUD:'A$',JPY:'¥',KRW:'₩',THB:'฿',VND:'₫'};
const MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const pad=n=>String(n).padStart(2,'0');
const today=()=>{const d=new Date();return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())};
const toC=v=>Math.round((parseFloat(String(v).replace(/,/g,''))||0)*100);
const ls={get(k){try{return localStorage.getItem(k)}catch{return null}},set(k,v){try{localStorage.setItem(k,v)}catch{}}};
const ic=(n,c='')=>`<svg class="i ${c}" aria-hidden="true"><use href="#i-${n}"/></svg>`;
const spark='<svg class="spark" aria-hidden="true"><use href="#spark"/></svg>';
const money=(c,cur,sign)=>{const n=(Math.abs(c)/100).toLocaleString('en-PH',{minimumFractionDigits:2,maximumFractionDigits:2});return(sign&&c<0?'−':sign&&c>0?'+':'')+(CUR[cur]||'')+n};
const fm=(c,g,s)=>money(c,g?.currency||'PHP',s);
const multi=(m,sign)=>{const e=Object.entries(m).filter(([,v])=>v);return e.length?e.map(([k,v])=>money(v,k,sign)).join(' · '):money(0,mainCur())};
const AVC=['#e76f51','#2a9d8f','#d9932a','#d1608a','#4d8fdb','#7b6cd9','#3f9f62','#c0573e'];
const hsh=s=>{let h=7;for(const ch of String(s))h=(h*31+ch.charCodeAt(0))|0;return Math.abs(h)};
const ini=n=>String(n||'?').trim().split(/\s+/).map(w=>w[0]).slice(0,2).join('').toUpperCase();
const av=n=>`<span class="av" style="background:${AVC[hsh(n)%8]}" aria-hidden="true">${esc(ini(n))}</span>`;
const avs=(ms,max=3)=>`<span class="avs">${ms.slice(0,max).map(m=>av(m.name)).join('')}${ms.length>max?`<span class="av more">+${ms.length-max}</span>`:''}</span>`;
const CATS={food:['Food & Drinks','food','#f2a024'],transport:['Transport','van','#2a9d8f'],lodging:['Lodging','bed','#e2627f'],groceries:['Groceries','cart','#5aa346'],bills:['Bills & Utilities','bolt','#d9a521'],shopping:['Shopping & Pasalubong','bag','#c862a3'],fun:['Activities','star','#4d8fdb'],others:['Others','dots','#8d99ae']};
const cat=k=>CATS[k]||CATS.others;
const tile=k=>{const c=cat(k);return`<span class="tile" style="background:${c[2]}26;color:${c[2]}">${ic(c[1])}</span>`};
const VIA={gcash:['E-Wallet','GCash','wallet','mint'],maya:['E-Wallet','Maya','phone','pink'],bank:['Bank','Transfer','bank','yel'],cash:['Cash','Record payment','cash','mint']};
const viaName=v=>v==='bank'?'Bank transfer':v==='cash'?'Cash':VIA[v]?.[1]||'';
const COVERS=['beach','mount','city','food','surf','house'];
const TYPES={trip:['Trips','plane'],barkada:['Barkada','users'],household:['Household','home'],work:['Work','brief']};
const dp=s=>{const[y,m,d]=(s||today()).split('-').map(Number);return{y,m,d}};
const dshort=s=>{const{m,d}=dp(s);return MON[m-1]+' '+d};
const dlong=s=>{const{y,m,d}=dp(s);return new Date(y,m-1,d).toLocaleDateString('en-PH',{weekday:'short',month:'short',day:'numeric',...(y!==new Date().getFullYear()?{year:'numeric'}:{})})};
const dOf=t=>{const d=new Date(t);return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())};
const thisMonth=s=>!!s&&s.slice(0,7)===today().slice(0,7);
const ago=t=>{if(!t)return'';const s=(Date.now()-t)/1000;if(s<60)return'just now';if(s<3600)return Math.floor(s/60)+' min ago';if(s<86400)return Math.floor(s/3600)+' h ago';const d=Math.floor(s/86400);return d<7?d+(d>1?' days ago':' day ago'):new Date(t).toLocaleDateString('en-PH',{month:'short',day:'numeric'})};
const safeUrl=r=>!r?'':(typeof r.url==='string'&&(r.url.startsWith('/_blob/')||r.url.startsWith('https://')))?r.url:r.id?'/_blob/'+encodeURIComponent(r.id):'';
const plural=(n,w)=>n+' '+w+(n===1?'':'s');

let groups=[],items={},loaded=false,slow=false;
const ui={gtype:'all',gq:'',eq:'',tab:'expenses',span:'month',via:'gcash',sel:null,paid:null,hist:'month'};
let lastV=null;

const G=id=>groups.find(g=>g.id===id);
const X=gid=>items[gid]||[];
const nm=(g,id)=>(g?.members||[]).find(m=>m.id===id)?.name||'Former member';
const mainCur=()=>{const c={};groups.forEach(g=>c[g.currency]=(c[g.currency]||0)+1);return Object.entries(c).sort((a,b)=>b[1]-a[1])[0]?.[0]||'PHP'};
function meOf(g){if(!g)return'';const s=ls.get('ambagan-me-'+g.id)??ls.get('hatian-me-'+g.id);if(s!==null&&(s===''||g.members.some(m=>m.id===s)))return s;const p=(ls.get('ambagan-name')||'').trim().toLowerCase();return p?(g.members.find(m=>m.name.trim().toLowerCase()===p)?.id||''):''}
function bal(g){const b={};g.members.forEach(m=>b[m.id]=0);X(g.id).forEach(e=>{b[e.paidBy]=(b[e.paidBy]||0)+e.amount;for(const[id,c]of Object.entries(e.split||{}))b[id]=(b[id]||0)-c});return b}
// Who owes whom, share by share (not cancelled against each other): each person owes
// the payer their share of every expense; a payment from A to B reduces what A owes B
// (anything paid beyond that turns into B owing A).
function debts(g){const d={},add=(a,b,c)=>{if(!c||!a||!b||a===b)return;d[a+'|'+b]=(d[a+'|'+b]||0)+c};
  X(g.id).forEach(e=>{if(e.kind==='payment'){for(const[to,c]of Object.entries(e.split||{}))add(e.paidBy,to,-c)}else for(const[id,c]of Object.entries(e.split||{}))add(id,e.paidBy,c)});
  for(const[k,v]of Object.entries({...d}))if(v<0){const[a,b]=k.split('|');d[k]=0;d[b+'|'+a]=(d[b+'|'+a]||0)-v}
  return Object.entries(d).filter(([,v])=>v>0).map(([k,v])=>{const[a,b]=k.split('|');return{from:a,to:b,amt:v}}).sort((x,y)=>y.amt-x.amt)}
const allSquare=g=>Object.values(bal(g)).every(v=>!v);
function plan(b){const cr=[],dr=[];for(const[id,v]of Object.entries(b)){if(v>0)cr.push([id,v]);else if(v<0)dr.push([id,-v])}cr.sort((a,b)=>b[1]-a[1]);dr.sort((a,b)=>b[1]-a[1]);const out=[];let i=0,j=0;while(i<dr.length&&j<cr.length){const x=Math.min(dr[i][1],cr[j][1]);out.push({from:dr[i][0],to:cr[j][0],amt:x});dr[i][1]-=x;cr[j][1]-=x;if(!dr[i][1])i++;if(!cr[j][1])j++}return out}
const spent=g=>g.archived?(+g.archived.total||0):X(g.id).filter(e=>e.kind!=='payment').reduce((a,e)=>a+e.amount,0);
function mine(){const r={owe:{},get:{},oweP:[],getP:[],share:{},n:0};
  for(const g of groups){const me=meOf(g);if(!me)continue;const p=debts(g);
    p.forEach(s=>{if(s.from===me){r.oweP.push({g,...s});r.owe[g.currency]=(r.owe[g.currency]||0)+s.amt}if(s.to===me){r.getP.push({g,...s});r.get[g.currency]=(r.get[g.currency]||0)+s.amt}});
    X(g.id).forEach(e=>{if(e.kind!=='payment'&&thisMonth(e.date)&&e.split?.[me]){r.share[g.currency]=(r.share[g.currency]||0)+e.split[me];r.n++}})}
  return r}
const whoList=(list,key)=>{const t={};list.forEach(x=>{const n=nm(x.g,x[key]);t[n]=(t[n]||0)+x.amt});return Object.entries(t).map(([n])=>esc(n)).join(', ')};
const ppl=(list,key)=>{const n=new Set(list.map(x=>x.g.id+':'+nm(x.g,x[key]))).size;return plural(n,'person').replace('persons','people')};
function events(){const ev=[];for(const g of groups){ev.push({t:g.created||0,g,who:'',ic:'users',txt:`<b>${esc(g.name)}</b> was created`});
  X(g.id).forEach(e=>{if(e.kind==='payment'){const to=Object.keys(e.split||{})[0];ev.push({t:e.created||0,g,who:nm(g,e.paidBy),ic:'checkc',txt:`<b>${esc(nm(g,e.paidBy))}</b> paid <b>${esc(nm(g,to))}</b> ${fm(e.amount,g)} on ${dshort(e.date)}${VIA[e.via]?' via '+viaName(e.via):''}${e.notes?` — “${esc(e.notes)}”`:''}`})}
    else{const w=e.by?nm(g,e.by):'';ev.push({t:e.created||0,g,who:w,ic:'plus',txt:`${w?`<b>${esc(w)}</b> added`:'Added'} an expense: ${esc(e.desc)} (${fm(e.amount,g)})`})}})}
  return ev.sort((a,b)=>b.t-a.t)}
function status(g){if(g.archived)return`<span class="pill ok">Archived</span>`;const me=meOf(g),b=bal(g);if(!me){const out=debts(g).reduce((a,s)=>a+s.amt,0);return out?`<span class="pill nil"><small>Open</small>${fm(out,g)}</span>`:`<span class="pill ok">Settled ${ic('check')}</span>`}
  const dd=debts(g),io=dd.filter(s=>s.from===me).reduce((a,s)=>a+s.amt,0),om=dd.filter(s=>s.to===me).reduce((a,s)=>a+s.amt,0);return io?`<span class="pill owe"><small>Utang kes</small>${fm(io,g)}</span>`:om?`<span class="pill get"><small>You’re owed</small>${fm(om,g)}</span>`:`<span class="pill ok">Settled ${ic('check')}</span>`}

/* data: Supabase */
const CFG=window.AMBAGAN_CONFIG||{};
const sb=(window.supabase&&CFG.url&&CFG.key&&!/YOUR_/.test(CFG.url+CFG.key))?window.supabase.createClient(CFG.url,CFG.key,{auth:{persistSession:false}}):null;
const BUCKET='ambagan-receipts';
const ERR={bad_passcode:'That passcode doesn’t match.',locked:'Too many wrong tries. This group is locked for 10 minutes.',not_found:'This group doesn’t exist anymore.',short_passcode:'Passcodes need at least 4 characters.',too_large:'That’s too much to save at once.',too_many:'This group has reached its limit of entries.',bad_item:'Couldn’t save that entry.',owner_only:'Only the owner can do that.',bad_pin:'That PIN doesn’t match.',no_owner:'No owner is set up yet. Use your setup code first.',bad_code:'That setup code doesn’t match.',already_set:'An owner PIN is already set. Sign in with it instead.',no_setup:'There’s no setup code on the database yet.',short_pin:'The PIN needs at least 4 characters.',archived:'This group is archived, so it can’t be changed.',not_settled:'Not everyone is settled up yet.',format:'That photo format isn’t supported. Try a JPG or a screenshot.',big:'That photo is too large.'};
async function api(fn,args){if(!sb)throw new Error('no_db');const{data,error}=await sb.rpc('ambagan_'+fn,args);if(error)throw new Error(error.message||'network');if(data&&data.error)throw new Error(data.error);return data}
const errMsg=e=>ERR[e?.message]||(e?.message==='no_db'?'Ambagan isn’t connected to its database yet.':'Couldn’t reach the server. Check your connection and try again.');
let joined=(()=>{try{return JSON.parse(ls.get('ambagan-groups')||'[]').filter(x=>x&&x.id&&x.pass)}catch{return[]}})();
const saveJoined=()=>ls.set('ambagan-groups',JSON.stringify(joined));
let ownerPin=ls.get('ambagan-owner-pin')||'',isOwner=false;const sharePass={};
const passOf=id=>isOwner?'owner:'+ownerPin:joined.find(x=>x.id===id)?.pass;
const sharePassOf=id=>sharePass[id]||joined.find(x=>x.id===id)?.pass||'';
function ownerOff(msg){ownerPin='';isOwner=false;ls.set('ambagan-owner-pin','');groups=groups.filter(g=>passOf(g.id));if(msg)toast(msg)}
const lockd={},chans={},peeks={};
const norm=(id,d)=>({...d,id,members:Array.isArray(d.members)?d.members:[],currency:d.currency||'PHP'});
async function loadGroup(id){const pass=passOf(id);if(!pass)return;
  try{const r=await api('get',{p_id:id,p_pass:pass});delete lockd[id];if(r.pass)sharePass[id]=r.pass;const g=norm(id,r.group||{}),i=groups.findIndex(x=>x.id===id);if(i<0)groups.push(g);else groups[i]=g;items[id]=Array.isArray(r.items)?r.items:[];listen(id)}
  catch(e){if(['bad_passcode','not_found','locked'].includes(e.message)){lockd[id]=e.message;groups=groups.filter(x=>x.id!==id);delete items[id]}else console.error(e)}}
let loading=false;
async function loadAll(){if(loading)return;loading=true;try{
  if(ownerPin){try{const r=await api('owner_list',{p_pin:ownerPin});isOwner=true;const ids=new Set();
      for(const x of r.groups||[]){const g=norm(x.id,x.group||{}),i=groups.findIndex(y=>y.id===x.id);ids.add(x.id);if(i<0)groups.push(g);else groups[i]=g;items[x.id]=Array.isArray(x.items)?x.items:[];if(x.pass)sharePass[x.id]=x.pass;delete lockd[x.id];listen(x.id)}
      groups=groups.filter(g=>ids.has(g.id))}
    catch(e){if(['bad_pin','no_owner'].includes(e.message))ownerOff('Your owner PIN no longer works on this device. Sign in again in Profile.');else console.error(e)}}
  if(!isOwner)await Promise.all(joined.map(j=>loadGroup(j.id)))}finally{loading=false;loaded=true;render()}}
function listen(id){if(!sb||chans[id])return;try{chans[id]=sb.channel('ambagan-'+id,{config:{broadcast:{self:false}}}).on('broadcast',{event:'changed'},()=>loadGroup(id).then(()=>render())).subscribe()}catch(e){console.error(e)}}
function ping(id){try{chans[id]?.send({type:'broadcast',event:'changed',payload:{}})}catch{}}
function unlisten(id){try{if(chans[id])sb.removeChannel(chans[id])}catch{}delete chans[id]}
async function save(fn,ok,gid){try{await fn();if(ok)toast(ok);if(gid)ping(gid);return true}catch(e){console.error(e);toast(errMsg(e));if(gid){await loadGroup(gid);render()}return false}}
function putItem(g,doc,ok){items[g.id]=[...X(g.id).filter(x=>x.id!==doc.id),doc];render(true);return save(()=>api('put_item',{p_id:g.id,p_pass:passOf(g.id),p_item:doc}),ok,g.id)}
function updGroup(g,patch,ok){Object.assign(g,patch);render(true);return save(()=>api('put_group',{p_id:g.id,p_pass:passOf(g.id),p_data:patch}),ok,g.id)}
function delItem(g,e){items[g.id]=X(g.id).filter(x=>x.id!==e.id);render(true);save(()=>api('del_item',{p_id:g.id,p_pass:passOf(g.id),p_item_id:e.id}),null,g.id);toast(`Deleted “${e.kind==='payment'?'payment':e.desc}”`,()=>putItem(g,e,'Restored'))}
function forget(id){joined=joined.filter(x=>x.id!==id);saveJoined();groups=groups.filter(x=>x.id!==id);delete items[id];delete lockd[id];unlisten(id)}
const newId=()=>{const a=new Uint8Array(20);crypto.getRandomValues(a);return Array.from(a,b=>'abcdefghijklmnopqrstuvwxyz0123456789'[b%36]).join('')};
async function createGroup(data,pass,its=[]){const id=newId();await api('create',{p_pin:ownerPin,p_id:id,p_pass:pass,p_data:data,p_items:its});sharePass[id]=pass;await loadGroup(id);return id}
async function shrink(file){try{const bmp=await createImageBitmap(file);const k=Math.min(1,1600/Math.max(bmp.width,bmp.height));const c=document.createElement('canvas');c.width=Math.round(bmp.width*k);c.height=Math.round(bmp.height*k);c.getContext('2d').drawImage(bmp,0,0,c.width,c.height);const b=await new Promise(r=>c.toBlob(r,'image/jpeg',.82));if(b)return b}catch{}return['image/jpeg','image/png','image/webp'].includes(file.type)?file:null}
async function uploadReceipt(gid,file){const blob=await shrink(file);if(!blob)throw new Error('format');if(blob.size>5242880)throw new Error('big');const ext=blob.type==='image/png'?'.png':blob.type==='image/webp'?'.webp':'.jpg';const path=gid+'/'+newId()+ext;
  const{error}=await sb.storage.from(BUCKET).upload(path,blob,{contentType:blob.type||'image/jpeg',upsert:false});if(error)throw new Error(error.message||'network');return{path,url:sb.storage.from(BUCKET).getPublicUrl(path).data.publicUrl}}
const groupLink=g=>`${location.origin}${location.pathname}#g-${g.id}`;
const inviteText=g=>`Join “${g.name}” on Ambagan:\n${groupLink(g)}\nPasscode: ${sharePassOf(g.id)||'(ask me)'}`;

let tt;function toast(msg,undo){const t=$('#toast');t.innerHTML=`<span>${esc(msg)}</span>`+(undo?'<button>Undo</button>':'');t.hidden=false;if(undo)t.querySelector('button').onclick=()=>{t.hidden=true;undo()};clearTimeout(tt);tt=setTimeout(()=>t.hidden=true,undo?7000:3200)}
function copy(text,ok){navigator.clipboard.writeText(text).then(()=>toast(ok)).catch(()=>{dlg(`<h2>Copy this</h2><textarea style="min-height:200px;margin-top:12px">${esc(text)}</textarea><div class="foot"><button class="btn teal" data-x="close" style="margin-left:auto">Done</button></div>`)})}

/* views */
const hero=(t,s)=>`<div class="hero"><h1>${t}${spark}</h1><p class="sub">${s}</p><svg class="scene" aria-hidden="true"><use href="#sc-hero"/></svg></div>`;
const stat=(cls,icn,l,v,s)=>`<div class="stat ${cls}"><span class="sic">${ic(icn)}</span><div><span class="sl">${l}</span><b class="num">${v}</b><span class="ss">${s}</span></div><svg class="spark" aria-hidden="true"><use href="#spark"/></svg></div>`;
const loadingMsg=()=>`<p class="empty">${slow?'Still connecting to your shared groups…':'Loading your groups…'}</p>`;
const needMe=()=>groups.length&&!groups.some(g=>meOf(g))?`<div class="notice">Tell Ambagan who you are in <a href="#profile"><b>Profile</b></a> to see what you owe and what you’re owed.</div>`:'';
const startCard=()=>isOwner?`<div class="card" style="text-align:center;padding:34px;position:relative;z-index:1"><h2>Start your first group</h2><p class="mute">A trip, the condo bills, the office lunch fund. Then tap Share to send its link and passcode.</p><button class="btn teal" data-act="newg">${ic('plus')} Create new group</button></div>`:`<div class="card" style="text-align:center;padding:34px;position:relative;z-index:1"><h2>No groups on this device yet</h2><p class="mute">Open the group link you were sent and type its passcode. Groups you open show up here.</p><button class="btn ghost" data-act="joinlink">${ic('users')} I have a group link</button> <a class="btn ghost" href="#profile">${ic('user')} Owner sign in</a></div>`;

function vDash(){
  if(!loaded&&!groups.length)return hero('Mga gastos naten mga ma','Here’s your ambagan overview fordaday.')+loadingMsg();
  const m=mine();
  const recent=groups.flatMap(g=>X(g.id).filter(e=>e.kind!=='payment').map(e=>({g,e}))).sort((a,b)=>(b.e.date||'').localeCompare(a.e.date||'')||(b.e.created||0)-(a.e.created||0)).slice(0,4);
  const ev=events().slice(0,4);
  return hero('Mga gastos naten mga ma','Here’s your <u>ambagan overview</u> fordaday.')+needMe()+(groups.length?'':startCard())+
  `<div class="stats">${stat('mint','hand','Total owed to you',multi(m.get),'From '+ppl(m.getP,'from'))}${stat('pink','coins','Total you owe',multi(m.owe),'To '+ppl(m.oweP,'to'))}${stat('yel','checkc','Your share this month',multi(m.share),'Across '+plural(m.n,'expense'))}</div>
  <div class="grid3"><div class="col">
   <div class="card"><div class="chd"><h2>Your Active Groups</h2><a href="#groups">View all ${ic('chev')}</a></div>${groups.filter(g=>!g.archived).sort((a,b)=>(b.created||0)-(a.created||0)).slice(0,5).map(g=>`<a class="row" href="#g-${esc(g.id)}"><svg class="tile" style="overflow:hidden"><use href="#cv-${COVERS.includes(g.cover)?g.cover:'beach'}"/></svg><span><span class="rt">${esc(g.name)}</span><span class="rs">${plural(g.members.length,'member')}</span></span><span style="display:flex;gap:10px;align-items:center">${status(g)}</span></a>`).join('')||'<p class="empty">No groups yet.</p>'}</div>
   <div class="card"><div class="chd"><h2>Spending Overview</h2><select class="mini" data-ch="span" aria-label="Period"><option value="month"${ui.span==='month'?' selected':''}>This month</option><option value="all"${ui.span==='all'?' selected':''}>All time</option></select></div>${donut()}</div>
  </div><div class="col">
   <div class="card"><div class="chd"><h2>Recent Expenses</h2><a href="#activity">View all ${ic('chev')}</a></div>${recent.map(({g,e})=>{const me=meOf(g);return`<button class="row" data-act="edit" data-g="${esc(g.id)}" data-id="${esc(e.id)}">${tile(e.category)}<span><span class="rt">${esc(e.desc)}</span><span class="rs">${esc(g.name)} • ${dshort(e.date)}</span></span><span class="ra"><b class="num">${fm(e.amount,g)}</b>${me&&e.split?.[me]?`<span class="rs">Your share: <span class="owe num">${fm(e.split[me],g)}</span></span>`:''}</span></button>`}).join('')||'<p class="empty">Expenses you add show up here.</p>'}</div>
   <div class="card"><div class="chd"><h2>Activity Timeline</h2><a href="#activity">View all ${ic('chev')}</a></div>${timeline(ev)}</div>
  </div><div class="col">
   <div class="card"><h2 style="display:flex;gap:4px">Quick Actions${spark}</h2><div class="qa" style="margin-top:12px"><button class="btn block teal" data-act="add">${ic('plus')} Add expense</button><a class="btn block yel" href="#settle">${ic('hand')} Settle up</a><button class="btn block pinkb" data-act="remall">${ic('bell')} Copy reminder</button></div></div>
   <div class="promo"><p>Split expenses, settle balances, keep the barkada in sync!</p><svg aria-hidden="true"><use href="#s-palm"/></svg></div>
  </div></div>`}

function donut(){const cur=mainCur(),by={};let tot=0;
  groups.forEach(g=>{if(g.currency!==cur)return;X(g.id).forEach(e=>{if(e.kind==='payment')return;if(ui.span==='month'&&!thisMonth(e.date))return;const k=CATS[e.category]?e.category:'others';by[k]=(by[k]||0)+e.amount;tot+=e.amount})});
  const ent=Object.entries(by).sort((a,b)=>b[1]-a[1]);const C=2*Math.PI*44;let off=0;
  const arcs=ent.map(([k,v])=>{const len=v/tot*C;const s=`<circle r="44" cx="60" cy="60" fill="none" stroke="${cat(k)[2]}" stroke-width="20" stroke-dasharray="${len.toFixed(2)} ${(C-len).toFixed(2)}" stroke-dashoffset="${(-off).toFixed(2)}" transform="rotate(-90 60 60)"/>`;off+=len;return s}).join('');
  return`<div class="dn"><div class="dring"><svg viewBox="0 0 120 120" aria-hidden="true"><circle r="44" cx="60" cy="60" fill="none" stroke="var(--line)" stroke-width="20"/>${arcs}</svg><div class="dc"><b class="num">${money(tot,cur)}</b>Total spending</div></div><ul class="leg">${ent.map(([k,v])=>`<li><i style="background:${cat(k)[2]}"></i><span>${cat(k)[0]}</span><span class="num mute">${Math.round(v/tot*100)}%</span><span class="num">${money(v,cur)}</span></li>`).join('')||`<li class="mute" style="display:block">No expenses ${ui.span==='month'?'this month':'yet'}.</li>`}</ul></div>`}

const timeline=ev=>ev.length?`<ul class="tl">${ev.map(x=>`<li>${x.who?av(x.who):`<span class="tile" style="width:40px;height:40px;border-radius:50%;background:var(--mint);color:var(--teal)">${ic(x.ic)}</span>`}<div><div>${x.txt}</div><span class="rs">${esc(x.g.name)} • ${ago(x.t)}</span></div></li>`).join('')}</ul>`:'<p class="empty">Nothing yet. Add an expense to get things going.</p>';

function vGroups(){
  return hero('Your Groups','All your Ambagan groups <u>in one place</u>.')+
  `<div class="tools">${isOwner?`<button class="btn teal" data-act="newg">${ic('plus')} Create new group</button>`:''}<button class="btn ghost" data-act="joinlink">${ic('users')} Join a group</button><div class="sbox">${ic('search')}<input id="gq" type="search" placeholder="Search your groups…" value="${esc(ui.gq)}" aria-label="Search your groups"></div>
   <div class="chips"><button class="chip" data-act="gtype" data-t="all" aria-pressed="${ui.gtype==='all'}">All</button>${Object.entries(TYPES).map(([k,[l,i]])=>`<button class="chip" data-act="gtype" data-t="${k}" aria-pressed="${ui.gtype===k}">${ic(i)}${l}</button>`).join('')}</div></div>
  <div class="gwrap"${isOwner?'':' style="grid-template-columns:minmax(0,1fr)"'}><div class="ggrid" id="ggrid">${gcards()}</div>
   ${isOwner?'':'<!--'}<aside class="card tmpl"><h2 style="display:flex;gap:4px">Group Templates${spark}</h2><p class="mute" style="margin:2px 0 4px">Start faster with a ready-made setup.</p>
   ${[['trip','beach','plane','mint','Trip budget','Split travel, food and activities with your travel crew.'],['household','house','home','pink','House bills','Share rent, utilities and household expenses.'],['work','food','brief','yel','Office food fund','Shared meals, coffee and team treats.']].map(([t,c,i,bg,h,d])=>`<button class="row" data-act="newg" data-type="${t}" data-cover="${c}"><span class="tile" style="background:var(--${bg});color:var(--teal);width:52px;height:52px">${ic(i)}</span><span><span class="rt">${h}</span><span class="rs" style="white-space:normal">${d}</span></span>${ic('chev')}</button>`).join('')}</aside>${isOwner?'':'-->'}</div>`}
function gcards(){if(!loaded&&!groups.length)return loadingMsg();
  const q=ui.gq.trim().toLowerCase();const list=groups.filter(g=>(ui.gtype==='all'||(g.type||'barkada')===ui.gtype)&&(!q||g.name.toLowerCase().includes(q)||g.members.some(m=>m.name.toLowerCase().includes(q)))).sort((a,b)=>(b.created||0)-(a.created||0));
  const lk=Object.keys(lockd).filter(id=>passOf(id)).map(id=>`<a class="gcard" href="#g-${esc(id)}" style="display:grid;place-items:center;min-height:200px;text-align:center;padding:20px"><span>${ic('user')}<b style="display:block;font:700 20px Roboto">Passcode needed</b><span class="rs">A group’s passcode changed. Tap to enter the new one.</span></span></a>`).join('');
  if(!list.length)return lk||(groups.length?'<p class="empty">No groups match.</p>':startCard());
  return lk+list.map(g=>`<a class="gcard" href="#g-${esc(g.id)}"><svg class="cover" aria-hidden="true"><use href="#cv-${COVERS.includes(g.cover)?g.cover:'beach'}"/></svg><div class="gb"><h3>${esc(g.name)}</h3><div class="gm"><span>${ic('users')}${plural(g.members.length,'member')}</span>${avs(g.members)}</div><div class="gf"><div><span class="rs">Total expenses</span><b class="num">${fm(spent(g),g)}</b></div>${status(g)}</div></div></a>`).join('')}

function vGroup(g){if(g.archived)return vArchived(g);const me=meOf(g),b=bal(g),p=debts(g),L=X(g.id),ex=L.filter(e=>e.kind!=='payment');
  const ds=ex.map(e=>e.date).filter(Boolean).sort();const range=ds.length?dshort(ds[0])+(ds.at(-1)!==ds[0]?' – '+dshort(ds.at(-1)):''):'';
  const out=p.reduce((a,s)=>a+s.amt,0),mv=me?b[me]||0:0,iOwe=p.filter(s=>s.from===me),owedMe=p.filter(s=>s.to===me),sumA=l=>l.reduce((a,s)=>a+s.amt,0),names=(l,k)=>l.map(s=>esc(nm(g,s[k]))).join(', ');
  const tabs=[['expenses','food','Expenses'],['balances','bars','Balances'],['members','users','Members'],['receipts','image','Receipts']];
  return`<div class="hero" style="min-height:0;padding:0;margin:0"><svg class="scene" aria-hidden="true"><use href="#sc-hero"/></svg></div><a class="backb" href="#groups">${ic('back')} Back to Groups</a>
  <div class="ghero"><svg class="gthumb" aria-hidden="true"><use href="#cv-${COVERS.includes(g.cover)?g.cover:'beach'}"/></svg><div style="flex:1 1 260px"><h1>${esc(g.name)}${spark}</h1><div class="gmeta"><span>${ic('users')}${plural(g.members.length,'member')}</span>${range?`<span>${ic('cal')}${range}</span>`:''}</div>${g.tagline?`<p style="margin:6px 0 0">${esc(g.tagline)}</p>`:''}</div><div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">${avs(g.members,5)}<button class="addm" data-act="tab" data-t="members">+ Add</button><button class="btn teal" data-act="share" data-g="${esc(g.id)}">${ic('share')} Share</button></div></div>
  ${isOwner&&allSquare(g)&&ex.length?`<div class="notice" style="display:flex;gap:12px;align-items:center;flex-wrap:wrap;background:var(--mint)"><span style="flex:1 1 260px"><b>Everyone is settled up.</b> Download the Excel file, then archive the group so Ambagan keeps only the total.</span><button class="btn ghost sm" data-act="xlsx" data-g="${esc(g.id)}">${ic('upload')} Excel</button><button class="btn teal sm" data-act="archive" data-g="${esc(g.id)}">Archive group…</button></div>`:''}
  <div class="tabs" role="group" aria-label="Group sections">${tabs.map(([k,i,l])=>`<button data-act="tab" data-t="${k}" aria-pressed="${ui.tab===k}">${ic(i)}${l}</button>`).join('')}</div>
  <div class="stats">${stat('mint','coins','Mga ginastos ems',fm(spent(g),g),'Across '+plural(ex.length,'expense'))}${me?(iOwe.length?stat('pink','user','Utang kes',fm(sumA(iOwe),g),'To '+names(iOwe,'to')+(owedMe.length?` · you’re owed ${fm(sumA(owedMe),g)}`:'')):owedMe.length?stat('mint','user','You’re owed',fm(sumA(owedMe),g),'From '+names(owedMe,'from')):stat('mint','user','Your Balance','All square','You don’t owe anyone')):stat('pink','user','Your Balance','—','Pick your name under Quick Actions')}${stat('yel','checkc','Kulang pa',fm(out,g),out?'Still to be settled':'Everyone is square')}</div>
  <div class="gcols"><div>${({expenses:tExp,balances:tBal,members:tMem,receipts:tRc}[ui.tab]||tExp)(g,b,p)}</div>
  <aside class="col"><div class="card"><h2 style="display:flex;gap:4px">Quick Actions${spark}</h2><div class="me" style="margin-top:12px"><label for="meSel" style="font-weight:700">I am</label><select id="meSel" data-g="${esc(g.id)}"><option value="">Choose your name</option>${g.members.map(m=>`<option value="${esc(m.id)}"${m.id===me?' selected':''}>${esc(m.name)}</option>`).join('')}</select></div>
   <div class="qa" style="margin-top:10px"><button class="btn block teal" data-act="add" data-g="${esc(g.id)}">${ic('plus')} Add expense</button><button class="btn block yel" data-act="pay" data-g="${esc(g.id)}">${ic('hand')} Record payment</button><button class="btn block pinkb" data-act="rem" data-g="${esc(g.id)}">${ic('bell')} Copy reminder</button><button class="btn ghost" data-act="share" data-g="${esc(g.id)}">${ic('share')} Share group</button><button class="btn ghost" data-act="sum" data-g="${esc(g.id)}">${ic('copy')} Copy summary</button><button class="btn ghost" data-act="xlsx" data-g="${esc(g.id)}">${ic('upload')} Export to Excel</button></div></div>
   ${ui.tab==='expenses'?`<div class="card minibal"><div class="chd"><h2>${ic('scale')} Balances</h2><button class="lnk" data-act="tab" data-t="balances">View all ${ic('chev')}</button></div>${planRows(g,p.slice(0,5))}</div>`:''}</aside></div>`}
const planRows=(g,p)=>p.length?p.map(s=>`<div class="prow"><span class="pr">${av(nm(g,s.from))}${ic('chev')}${av(nm(g,s.to))}</span><span class="pt"><b>${esc(nm(g,s.from))}</b> owes <b>${esc(nm(g,s.to))}</b><br><b class="num owe">${fm(s.amt,g)}</b></span><button class="btn ghost sm" data-act="rec" data-g="${esc(g.id)}" data-f="${esc(s.from)}" data-t="${esc(s.to)}" data-a="${s.amt}">Record</button></div>`).join(''):'<p class="mute" style="margin:6px 0">Everyone is square.</p>';
function vArchived(g){const a=g.archived||{};const rng=a.from?dshort(a.from)+(a.to&&a.to!==a.from?' – '+dshort(a.to):''):'';
  return`<div class="hero" style="min-height:0;padding:0;margin:0"><svg class="scene" aria-hidden="true"><use href="#sc-hero"/></svg></div><a class="backb" href="#groups">${ic('back')} Back to Groups</a>
  <div class="ghero"><svg class="gthumb" aria-hidden="true"><use href="#cv-${COVERS.includes(g.cover)?g.cover:'beach'}"/></svg><div style="flex:1 1 260px"><h1>${esc(g.name)}${spark}</h1><div class="gmeta"><span>${ic('users')}${plural(g.members.length,'member')}</span>${rng?`<span>${ic('cal')}${rng}</span>`:''}<span class="pill ok" style="flex-direction:row">Archived</span></div></div></div>
  <div class="stats">${stat('mint','coins','Total expenses',fm(+a.total||0,g),'Across '+plural(+a.count||0,'expense'))}${stat('yel','checkc','Settled up','All square','Archived '+(a.at?new Date(a.at).toLocaleDateString('en-PH',{month:'short',day:'numeric',year:'numeric'}):''))}${stat('pink','users','People',String(g.members.length),g.members.map(m=>esc(m.name)).join(', '))}</div>
  <div class="card" style="max-width:760px;position:relative;z-index:1"><h2>This trip is closed</h2><p style="margin:6px 0 0">The detailed expenses and payments were exported to Excel and removed from Ambagan. Only the total is kept here.${isOwner?' To track new spending with the same people, create a new group.':''}</p></div>`}
function tExp(g){const L=X(g.id),tot=spent(g);return`<div class="card"><div class="chd"><h2>${ic('list')} Expenses (${L.filter(e=>e.kind!=='payment').length})</h2><span style="font-weight:700">Total: <span class="num">${fm(tot,g)}</span></span></div><div class="sbox" style="margin:6px 0 4px">${ic('search')}<input id="eq" type="search" placeholder="Search expenses" value="${esc(ui.eq)}" aria-label="Search expenses"></div><div id="elist">${elist(g)}</div></div>`}
function elist(g){const q=ui.eq.trim().toLowerCase(),me=meOf(g);
  const L=X(g.id).filter(e=>!q||(e.desc||'').toLowerCase().includes(q)||nm(g,e.paidBy).toLowerCase().includes(q)||cat(e.category)[0].toLowerCase().includes(q)).sort((a,b)=>(b.date||'').localeCompare(a.date||'')||(b.created||0)-(a.created||0));
  if(!L.length)return`<p class="empty">${X(g.id).length?'Nothing matches that search.':'No expenses yet. Add the first one: dinner, the van, the Airbnb.'}</p>`;
  const dayTot={};L.forEach(e=>{if(e.kind!=='payment')dayTot[e.date]=(dayTot[e.date]||0)+e.amount});let lastD='';
  const rem=e=>e.notes?`<span class="rs rem">“${esc(e.notes)}”</span>`:'';
  return L.map(e=>{const pay=e.kind==='payment',n=Object.keys(e.split||{}).length;
    let hd='';if(e.date!==lastD){lastD=e.date;hd=`<div class="dayh"><b>${dlong(e.date)}</b><span class="num">${dayTot[e.date]?fm(dayTot[e.date],g)+' spent':'payments'}</span></div>`}
    const added=e.created&&dOf(e.created)!==e.date?` • added ${dshort(dOf(e.created))}`:'';
    if(pay){const to=Object.keys(e.split||{})[0];return hd+`<button class="row" data-act="edit" data-g="${esc(g.id)}" data-id="${esc(e.id)}"><span class="tile" style="background:var(--mint);color:var(--teal)">${ic('checkc')}</span><span><span class="rt">${esc(nm(g,e.paidBy))} paid ${esc(nm(g,to))}</span><span class="rs">Paid ${dshort(e.date)}${VIA[e.via]?' • '+viaName(e.via):''}${added}</span>${rem(e)}</span><span class="ra"><b class="num get">${fm(e.amount,g)}</b></span></button>`}
    const sh=me&&!pay?((e.paidBy===me?e.amount:0)-(e.split?.[me]||0)):null;
    const sub=sh===null?(e.method==='equal'&&n?`<span class="rs num">${fm(Math.round(e.amount/n),g)} per person</span>`:`<span class="rs">split ${n} ways</span>`):sh>0?`<span class="rs get num">you lent ${fm(sh,g)}</span>`:sh<0?`<span class="rs owe num">you owe ${fm(-sh,g)}</span>`:'<span class="rs">not involved</span>';
    return hd+`<button class="row" data-act="edit" data-g="${esc(g.id)}" data-id="${esc(e.id)}">${tile(e.category)}<span><span class="rt">${esc(e.desc)} ${e.receipt?ic('clip','mute'):''}</span><span class="rs">Paid by ${esc(nm(g,e.paidBy))} • ${dshort(e.date)}${added}</span>${rem(e)}</span><span class="ra"><b class="num">${fm(e.amount,g)}</b>${sub}</span></button>`;}).join('')}
function tBal(g,b,p){const ex=X(g.id).filter(e=>e.kind!=='payment'),paid={},share={};g.members.forEach(m=>{paid[m.id]=0;share[m.id]=0});
  ex.forEach(e=>{paid[e.paidBy]=(paid[e.paidBy]||0)+e.amount;for(const[id,c]of Object.entries(e.split||{}))share[id]=(share[id]||0)+c});
  const sum=l=>l.reduce((a,s)=>a+s.amt,0),line=(s,act)=>`<div class="pi"><span>${esc(nm(g,s.from))} → ${esc(nm(g,s.to))}</span><b class="num">${fm(s.amt,g)}</b>${act?`<button class="btn ghost sm" data-act="rec" data-g="${esc(g.id)}" data-f="${esc(s.from)}" data-t="${esc(s.to)}" data-a="${s.amt}">Record</button>`:''}</div>`;
  return`<div class="card"><h2>Who paid</h2><p class="mute" style="margin:2px 0 8px;font-size:15px">What each person paid for the group, and their share of all expenses.</p>${g.members.map(m=>`<div class="mrow" style="grid-template-columns:auto minmax(0,1fr) auto">${av(m.name)}<span class="rt">${esc(m.name)}</span><span class="ra"><b class="num">${fm(paid[m.id]||0,g)}</b><span class="rs num">share ${fm(share[m.id]||0,g)}</span></span></div>`).join('')}</div>
  <div class="card" style="margin-top:18px"><h2>Who owes whom</h2><p class="mute" style="margin:2px 0 4px;font-size:15px">Each person’s share of what others paid, minus payments already recorded.</p>
  ${g.members.map(m=>{const inn=p.filter(s=>s.to===m.id),out=p.filter(s=>s.from===m.id);return`<div class="pblk"><div class="pbh">${av(m.name)}<b>${esc(m.name)}</b>${!inn.length&&!out.length?'<span class="pill ok" style="flex-direction:row;margin-left:auto">All square</span>':''}</div>
    ${inn.length?`<div class="pl"><span>${esc(m.name)} gets</span><b class="num get">${fm(sum(inn),g)}</b></div>${inn.map(s=>line(s,false)).join('')}`:''}
    ${out.length?`<div class="pl"><span>${esc(m.name)} owes total</span><b class="num owe">${fm(sum(out),g)}</b></div>${out.map(s=>line(s,true)).join('')}`:''}</div>`}).join('')}</div>`}
function tMem(g){const L=X(g.id);return`<div class="card"><div class="chd"><h2>Members (${g.members.length})</h2>${isOwner?`<button class="btn ghost sm" data-act="editg" data-g="${esc(g.id)}">${ic('edit')} Edit group</button>`:''}</div><p class="mute" style="margin:0 0 6px;font-size:15px">Edit a name and press Save. Someone can be removed once nothing on the tab involves them.</p>
  <div id="mem">${g.members.map(m=>`<div class="mrow">${av(m.name)}<input class="fi" value="${esc(m.name)}" data-mid="${esc(m.id)}" aria-label="Name" maxlength="40"><button class="btn ghost sm" data-act="rmm" data-g="${esc(g.id)}" data-mid="${esc(m.id)}" aria-label="Remove ${esc(m.name)}">${ic('x')}</button></div>`).join('')}</div>
  <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px"><input id="addm" class="fi" placeholder="Add a person" maxlength="40" style="flex:1 1 180px;width:auto"><button class="btn teal" data-act="addm" data-g="${esc(g.id)}">Add</button><button class="btn ghost" data-act="savem" data-g="${esc(g.id)}">Save names</button></div>
  <h3 style="font-size:20px;margin:26px 0 6px">Sharing</h3><div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">${sharePassOf(g.id)?`<span id="pwv" class="num" style="font-weight:700;font-size:18px;min-width:6em">••••••</span><button class="btn ghost sm" data-act="showpw" data-g="${esc(g.id)}">Show passcode</button>`:''}${isOwner?`<button class="btn ghost sm" data-act="chpw" data-g="${esc(g.id)}">${sharePassOf(g.id)?'Change passcode':'Set a new passcode'}</button>`:''}<button class="btn teal sm" data-act="share" data-g="${esc(g.id)}">${ic('share')} Share</button></div>
  <p style="margin:26px 0 0;display:flex;gap:8px;flex-wrap:wrap;align-items:center">${isOwner?`<button class="btn dan sm" data-act="delg" data-g="${esc(g.id)}">Delete this group</button> <span class="mute" style="font-size:14px">${plural(L.length,'entry').replace('entrys','entries')} would go with it.</span>`:`<button class="btn ghost sm" data-act="leave" data-g="${esc(g.id)}">Remove from this device</button>`}</p></div>`}
function tRc(g){const R=X(g.id).filter(e=>e.receipt&&safeUrl(e.receipt));return`<div class="card"><h2>Receipts (${R.length})</h2>${R.length?`<div class="rgrid" style="margin-top:12px">${R.map(e=>`<button data-act="edit" data-g="${esc(g.id)}" data-id="${esc(e.id)}"><img src="${esc(safeUrl(e.receipt))}" alt="Receipt for ${esc(e.desc)}" loading="lazy"><span class="rt" style="font-size:14px;margin-top:6px">${esc(e.desc)}</span><span class="rs num">${fm(e.amount,g)} • ${dshort(e.date)}</span></button>`).join('')}</div>`:'<p class="empty">No receipt photos yet. Attach one when you add or edit an expense.</p>'}</div>`}

function vSettle(){
  if(!loaded&&!groups.length)return hero('Settle up','Clear balances with your group and keep the <u>barkada in sync</u>.')+loadingMsg();
  const m=mine();const net={};for(const[k,v]of Object.entries(m.get))net[k]=(net[k]||0)+v;for(const[k,v]of Object.entries(m.owe))net[k]=(net[k]||0)-v;
  const nv=Object.values(net).reduce((a,b)=>a+b,0);
  if(!ui.sel||!m.oweP.some(s=>s.g.id===ui.sel.g&&s.from===ui.sel.f&&s.to===ui.sel.t))ui.sel=m.oweP[0]?{g:m.oweP[0].g.id,f:m.oweP[0].from,t:m.oweP[0].to,a:m.oweP[0].amt}:null;
  const sg=ui.sel&&G(ui.sel.g);
  const hist=groups.flatMap(g=>{const me=meOf(g);return me?X(g.id).filter(e=>e.kind==='payment'&&(e.paidBy===me||e.split?.[me])&&(ui.hist==='all'||thisMonth(e.date))).map(e=>({g,e,me})):[]}).sort((a,b)=>(b.e.date||'').localeCompare(a.e.date||'')||(b.e.created||0)-(a.e.created||0)).slice(0,12);
  const pr=(s,kind)=>{const who=kind==='owe'?s.to:s.from;const on=kind==='owe'&&ui.sel&&ui.sel.g===s.g.id&&ui.sel.f===s.from&&ui.sel.t===s.to;
    return`<div class="row"${on?' style="background:color-mix(in srgb,var(--mint) 50%,transparent);border-radius:14px"':''}>${av(nm(s.g,who))}<span><span class="rt">${esc(nm(s.g,who))}</span><span class="rs">${esc(s.g.name)}</span></span><span style="display:flex;gap:8px;align-items:center"><span class="pill ${kind}" style="flex-direction:row"><span class="num">${fm(s.amt,s.g)}</span></span>${kind==='owe'?`<button class="btn ghost sm" data-act="sel" data-g="${esc(s.g.id)}" data-f="${esc(s.from)}" data-t="${esc(s.to)}" data-a="${s.amt}" aria-label="Pay ${esc(nm(s.g,who))}">${on?ic('check'):'Pay'}</button>`:`<button class="btn ghost sm" data-act="rem1" data-g="${esc(s.g.id)}" data-f="${esc(s.from)}" data-a="${s.amt}" aria-label="Copy a reminder for ${esc(nm(s.g,who))}">${ic('bell')}</button>`}</span></div>`};
  const pd=ui.paid;
  return hero('Settle up','Clear balances with your group and keep the <u>barkada in sync</u>.')+needMe()+
  `<div class="stats" style="grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr))">${stat('pink','coins','You need to pay',multi(m.owe),m.oweP.length?'To '+whoList(m.oweP,'to'):'Nothing to pay')}${stat('mint','hand','You’ll receive',multi(m.get),m.getP.length?'From '+whoList(m.getP,'from'):'Nobody owes you')}</div>
  <div class="sgrid"><div class="col">
   <div class="card"><div class="chd"><h2>People you owe</h2><span class="pill nil" style="flex-direction:row">${ppl(m.oweP,'to')}</span></div>${m.oweP.map(s=>pr(s,'owe')).join('')||'<p class="mute">You don’t owe anyone. Nice.</p>'}</div>
   <div class="card"><div class="chd"><h2>People who owe you</h2><span class="pill nil" style="flex-direction:row">${ppl(m.getP,'from')}</span></div>${m.getP.map(s=>pr(s,'get')).join('')||'<p class="mute">Nobody owes you right now.</p>'}</div>
   <div class="badges">${m.oweP.length?`<div class="badge yel">${ic('star')}<span><b>Almost there</b>Just ${multi(m.owe)} to go</span></div>`:`<div class="badge">${ic('checkc')}<span><b>Fully settled</b>No more balances</span></div>`}</div>
  </div><div class="col">
   <div class="card"><h2 style="display:flex;gap:4px">Choose a payment method${spark}</h2><p class="mute" style="margin:2px 0 0">Pick how you paid. Ambagan records it; the money moves in your own app.</p>
    <div class="vias">${Object.entries(VIA).map(([k,[a,b2,i,bg]])=>`<button class="via ${bg}" data-act="via" data-v="${k}" aria-pressed="${ui.via===k}">${ic(i)}<span>${a}<br><span style="font-weight:600">${b2}</span></span></button>`).join('')}</div>
    <div class="paying">${sg?`<div style="display:flex;gap:10px;align-items:center">${av(nm(sg,ui.sel.t))}<span><span class="rt">Paying ${esc(nm(sg,ui.sel.t))}</span><span class="rs">${esc(sg.name)} • via ${viaName(ui.via)}</span></span></div><div class="amt"><span>${esc(CUR[sg.currency]||'')}</span><input id="samt" class="fi" inputmode="decimal" value="${(ui.sel.a/100).toFixed(2)}" aria-label="Amount" style="padding-left:40px;font-weight:700"></div><div class="f2" style="gap:10px"><label style="margin:0;font-weight:700;font-size:14px">Date paid<input id="sdate" class="fi" type="date" value="${today()}" style="margin-top:4px"></label><label style="margin:0;font-weight:700;font-size:14px">Remarks<input id="snote" class="fi" maxlength="200" placeholder="Optional" style="margin-top:4px"></label></div><button class="btn block teal" data-act="dopay">${ic('check')} Record payment</button>`:'<p class="mute" style="margin:0">Pick someone you owe to record a payment.</p>'}</div></div>
    ${pd?`<div class="done"><div class="ck">${ic('check')}</div><h3>Payment recorded!</h3><p style="margin:0">You paid <b class="num">${esc(pd.amt)}</b> to ${esc(pd.to)} for ${esc(pd.group)}.</p><div class="inner">${av(pd.to)}<span style="flex:1"><span class="rt">${esc(pd.to)}</span><b class="num" style="font:700 20px Roboto">${esc(pd.amt)}</b></span><span class="pill ok">${esc(pd.via)} ${ic('check')}</span></div><svg style="position:absolute;right:-20px;top:-16px;width:120px;height:160px" aria-hidden="true"><use href="#s-palm"/></svg></div>`:''}
  </div><div class="col">
   <div class="card"><div class="chd"><h2>Transaction History</h2><select class="mini" data-ch="hist" aria-label="Period"><option value="month"${ui.hist==='month'?' selected':''}>This month</option><option value="all"${ui.hist==='all'?' selected':''}>All time</option></select></div>
   ${hist.map(({g,e,me})=>{const out=e.paidBy===me,other=out?Object.keys(e.split||{})[0]:e.paidBy;return`<button class="row" data-act="edit" data-g="${esc(g.id)}" data-id="${esc(e.id)}"><span class="tile" style="border-radius:50%;background:var(--mint);color:var(--teal);width:40px;height:40px">${ic(e.via==='cash'?'cash':'checkc')}</span><span><span class="rt" style="font-size:15px">${out?'Payment to':'Received from'} ${esc(nm(g,other))}</span><span class="rs">${esc(g.name)} • ${dshort(e.date)}</span></span><span class="ra"><b class="num ${out?'':'get'}">${out?'−':'+'}${fm(e.amount,g)}</b><span class="pill ${e.via==='cash'?'ok':'get'}" style="font-size:11px;padding:2px 8px;flex-direction:row">${VIA[e.via]?viaName(e.via):'Recorded'}</span></span></button>`}).join('')||`<p class="empty">No payments ${ui.hist==='month'?'this month':'yet'}.</p>`}</div>
  </div></div>`}

function vActivity(){const ev=events();
  if(!ev.length)return hero('Activity','Everything that happened <u>across your groups</u>.')+(loaded?startCard():loadingMsg());
  let last='',h='';for(const x of ev.slice(0,150)){const d=x.t?new Date(x.t).toLocaleDateString('en-PH',{weekday:'long',month:'long',day:'numeric'}):'Earlier';if(d!==last){h+=`${last?'</ul>':''}<h3 style="font-size:18px;margin:18px 0 4px" class="mute">${d}</h3><ul class="tl">`;last=d}
    h+=`<li>${x.who?av(x.who):`<span class="tile" style="width:40px;height:40px;border-radius:50%;background:var(--mint);color:var(--teal)">${ic(x.ic)}</span>`}<div><div>${x.txt}</div><span class="rs"><a href="#g-${esc(x.g.id)}">${esc(x.g.name)}</a> • ${ago(x.t)}</span></div></li>`}
  return hero('Activity','Everything that happened <u>across your groups</u>.')+`<div class="card" style="max-width:760px;position:relative;z-index:1">${h}</ul></div>`}

function ownerCard(){
  if(isOwner)return`<div class="card" style="background:var(--mint)"><h2 style="display:flex;gap:8px;align-items:center">${ic('checkc')} You’re the owner</h2><p style="margin:6px 0 12px">This device is signed in with your owner PIN, so you see every group and can manage them.</p><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn ghost" data-act="ownpin">Change PIN</button><button class="btn ghost" data-act="ownout">Sign out of owner mode</button></div></div>`;
  return`<div class="card"><h2>Owner sign in</h2><p class="mute" style="margin:4px 0 10px">Only for the person who runs this Ambagan.</p><form id="ownf" style="display:flex;gap:8px;flex-wrap:wrap"><input id="own-pin" class="fi" type="password" inputmode="numeric" autocomplete="current-password" placeholder="Owner PIN" aria-label="Owner PIN" required style="flex:1 1 160px;width:auto"><button class="btn teal">Sign in</button></form><div class="msg owe" id="own-msg" role="alert"></div>
  <details style="margin-top:10px"><summary style="cursor:pointer;font-weight:700">First time? Set up with your setup code</summary><form id="setf" style="display:grid;gap:8px;margin-top:10px"><input id="set-code" class="fi" autocomplete="off" placeholder="Setup code" aria-label="Setup code" required><input id="set-pin" class="fi" type="password" inputmode="numeric" autocomplete="new-password" placeholder="New owner PIN (at least 4 characters)" aria-label="New owner PIN" required minlength="4"><input id="set-pin2" class="fi" type="password" inputmode="numeric" autocomplete="new-password" placeholder="Type the PIN again" aria-label="Confirm PIN" required><button class="btn teal">Set my owner PIN</button><div class="msg owe" id="set-msg" role="alert"></div></form></details></div>`}
function vProfile(){const n=ls.get('ambagan-name')||'';
  return hero('Profile','How you show up <u>in Ambagan</u>.')+`<div class="grid3" style="grid-template-columns:minmax(0,1fr) minmax(0,1fr)"><div class="card"><h2>Your name</h2><p class="mute" style="margin:4px 0 10px">Ambagan matches it to your name in each group so it can show what you owe. It’s saved on this device only, along with the groups you’ve opened here.</p><div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center">${n?av(n):''}<input id="pname" class="fi" value="${esc(n)}" placeholder="Leigh" maxlength="40" style="flex:1 1 180px;width:auto"><button class="btn teal" data-act="pname">Save</button></div></div>
  <div class="card"><h2>You in each group</h2>${groups.length?groups.map(g=>`<div class="mrow" style="grid-template-columns:minmax(0,1fr) minmax(0,12em)"><span class="rt">${esc(g.name)}</span><select class="fi" data-ch="meg" data-g="${esc(g.id)}" aria-label="Your name in ${esc(g.name)}"><option value="">Not me</option>${g.members.map(m=>`<option value="${esc(m.id)}"${meOf(g)===m.id?' selected':''}>${esc(m.name)}</option>`).join('')}</select></div>`).join(''):'<p class="mute">No groups yet.</p>'}</div>
  ${ownerCard()}
  <div class="card"><h2>Sharing</h2><p style="margin:6px 0 0">Friends don’t sign in. Tap <b>Share</b> in a group to send its link and passcode. With them, a friend can see that group, add expenses and payments, and manage its people. Only you, with the owner PIN, can create, rename or delete groups and change passcodes. Receipt photos can be opened by anyone who has the group’s data.</p></div>
  ${isOwner?'':'<!--'}<div class="card"><h2>Backup</h2><p class="mute" style="margin:6px 0 12px">Save your groups to a file, or bring groups in from a backup.</p><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn ghost" data-act="export"${groups.length?'':' disabled'}>${ic('upload')} Export backup</button><label class="btn ghost" style="position:relative;overflow:hidden">${ic('plus')} Import backup<input id="impf" type="file" accept=".json,application/json" style="position:absolute;inset:0;opacity:0;cursor:pointer"></label></div></div>${isOwner?'':'-->'}
  <div class="card"><h2>Welcome page</h2><p class="mute" style="margin:6px 0 12px">See the intro again.</p><a class="btn ghost" href="#welcome">Open welcome page</a></div></div>`}

function vLanding(){const f=[['users','mint','Split expenses','Divide bills fairly among the group.'],['bars','yel','Track balances','See who owes what, updated in real time.'],['bell','pink','Copy reminders','Friendly nudges to paste in the group chat (sa hindi pa bayad).'],['checkc','mint','Settle up','Record GCash, Maya, bank or cash payments and close the loop.']];
  const s=[['users','mint','Create a group','For your trip, bahay, or barkada plans.'],['list','pink','Add expenses','Record bills and who paid.'],['users','yel','See balances','Know who owes or should receive.'],['checkc','mint','Settle up','Pay back and close the loop!']];
  return`<svg class="ldeco" style="left:-40px;top:-30px;width:180px;height:260px;transform:rotate(160deg)" aria-hidden="true"><use href="#s-palm"/></svg><svg class="ldeco" style="right:-30px;top:40%;width:160px;height:260px" aria-hidden="true"><use href="#s-palm"/></svg>
  <header class="lnav"><span class="logo"><svg viewBox="0 0 46 40"><circle cx="24" cy="20" r="10" fill="#f7b733"/><path d="M2 28q9-7 18 0t18 0 6-2" stroke="#2bb3c4" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M6 35q9-6 18 0t16 0" stroke="#14706b" stroke-width="3.4" fill="none" stroke-linecap="round"/></svg><b>Ambagan</b></span><nav><button data-act="scroll" data-to="lf">Features</button><button data-act="scroll" data-to="lh">How it works</button></nav><button class="btn line" data-act="enter">Open app</button><button class="btn teal" data-act="enter" data-new="1">Start a group</button></header>
  <section class="lhero"><div><h1 class="mega">Magkano<br>share ko?${spark}</h1><p>Split bills easily with friends, trips, roommates, and barkadas — so walang ligaw na bayad.</p><div class="cta"><button class="btn teal big" data-act="enter" data-new="1">${ic('users')} Start a group</button><button class="btn line big" data-act="scroll" data-to="lh">See how it works</button></div></div>
   <div><div class="dev"><div class="lap"><div class="scr"><div class="sb"><span>ambagan.</span><span class="on">Groups</span><span>Activity</span><span>Settle up</span><span>You</span></div><div class="mn"><h4>El Nido Trip</h4><div class="tot">Total expenses<b>₱24,360.00</b><svg aria-hidden="true"><use href="#sc-hero"/></svg></div><div class="li"><span><b>Accommodation (3 nights)</b><small>Paid by Marco</small></span><b>₱12,000.00</b></div><div class="li"><span><b>Island tour</b><small>Paid by Bea</small></span><b>₱6,000.00</b></div><div class="li"><span><b>Van + boat transfers</b><small>Paid by Nico</small></span><b>₱3,600.00</b></div></div></div></div><div class="base"></div>
   <div class="ph"><div class="in"><b>El Nido Trip</b><span>Your balance</span><div class="bal">You owe ₱1,460.00</div><div class="go">Settle up</div><div class="it"><span>Expenses</span><span>›</span></div><div class="it"><span>Balances</span><span>›</span></div><div class="it"><span>Members</span><span>›</span></div></div></div></div><p class="cap">Sample trip shown for illustration.</p></div></section>
  <section id="lf" class="feats">${f.map(([i,bg,h,p])=>`<div class="feat" style="background:var(--${bg})"><span class="tile" style="background:var(--card);color:var(--teal)">${ic(i)}</span><div><h3>${h}</h3><p>${p}</p></div></div>`).join('')}</section>
  <section id="lh" class="how"><div><h2>How it works${spark}</h2><p style="margin:4px 0 0;font-size:18px">Get your group expenses sorted in just a few steps.</p><ol class="steps">${s.map(([i,bg,h,p],k)=>`<li><span class="tile" style="background:var(--${bg});color:var(--teal)">${ic(i)}</span><b><span>${k+1}</span>${h}</b><p style="margin:4px 0 0">${p}</p></li>`).join('')}</ol></div>
   <div class="lnote"><p>One link and a passcode for the whole barkada. No sign-up. Everyone adds what they paid, Ambagan does the math.</p><svg aria-hidden="true"><use href="#s-hib"/></svg><button class="btn teal" data-act="enter" data-new="1" style="margin-top:16px;font-family:Roboto">${ic('plus')} Start a group</button></div></section>`}

function render(force){if(!force&&typing()){pend=true;return}
  const h=location.hash.slice(1),v=h||(ls.get('ambagan-seen')?'dashboard':'welcome'),land=v==='welcome';
  $('#landing').hidden=!land;$('#shell').hidden=land;$('#tabbar').hidden=land;
  if(land){if(!$('#landing').innerHTML)$('#landing').innerHTML=vLanding();lastV=v;return}
  const gm=v.match(/^g-([a-z0-9]+)$/);
  document.querySelectorAll('[data-nav]').forEach(a=>a.classList.toggle('on',a.dataset.nav===(gm?'groups':v)));
  const pn=ls.get('ambagan-name');$('#tav').innerHTML=pn?av(pn):`<span class="av" style="background:var(--teal)">${ic('user')}</span>`;
  if(v!==lastV){if(gm)ui.tab='expenses';ui.eq='';ui.paid=v==='settle'?ui.paid:null;lastV=v;window.scrollTo(0,0)}
  let html;if(gm){const id=gm[1],g=G(id);html=g?vGroup(g):passOf(id)&&!lockd[id]?`<a class="backb" href="#groups">${ic('back')} Back to Groups</a><h1 style="margin-top:20px">${loaded?'Couldn’t load this group':'Opening group…'}</h1>${loaded?'<p class="mute">Check your connection and try again.</p>':''}`:vJoin(id)}
  else html=({dashboard:vDash,groups:vGroups,settle:vSettle,activity:vActivity,profile:vProfile}[v]||vDash)();
  $('#view').innerHTML=`<div class="page">${html}</div>`}
let pend=false;
const typing=()=>{const a=document.activeElement;return!!a&&$('#view').contains(a)&&/^(INPUT|TEXTAREA)$/.test(a.tagName)};
document.addEventListener('focusout',()=>setTimeout(()=>{if(pend&&!typing()){pend=false;render(true)}},0));
addEventListener('hashchange',()=>render(true));

/* dialogs */
const ov=$('#ov'),D=$('#dlg');
function dlg(html,wide){D.className='dlg'+(wide?' wide':'');D.innerHTML=html;ov.hidden=false;const f=D.querySelector('input:not([type=hidden]),select,textarea,button');if(f&&matchMedia('(min-width:700px)').matches)f.focus()}
const close=()=>{ov.hidden=true;D.innerHTML=''};
ov.addEventListener('click',e=>{if(e.target===ov||e.target.closest('[data-x=close]'))close()});
addEventListener('keydown',e=>{if(e.key==='Escape'){if(!ov.hidden)close();$('#gsr').hidden=true}});
const opts=(g,sel)=>g.members.map(m=>`<option value="${esc(m.id)}"${m.id===sel?' selected':''}>${esc(m.name)}</option>`).join('');

function openGroup(g,pre={}){const e=g||{name:'',currency:'PHP',type:pre.type||'trip',cover:pre.cover||'beach',tagline:''};let cover=COVERS.includes(e.cover)?e.cover:'beach';
  dlg(`<h2>${g?'Edit group':'Create a group'}${spark}</h2><form id="gf"><label for="g-n">Group name <span class="req">*</span></label><input id="g-n" required maxlength="60" value="${esc(e.name)}" placeholder="${pre.type==='household'?'Condo bills':pre.type==='work'?'Office lunch':'Baguio trip'}">
   <div class="f2"><div><label for="g-t">Type</label><select id="g-t">${Object.entries(TYPES).map(([k,[l]])=>`<option value="${k}"${(e.type||'barkada')===k?' selected':''}>${l}</option>`).join('')}</select></div><div><label for="g-c">Currency</label><select id="g-c"${g?' disabled':''}>${Object.keys(CUR).map(k=>`<option value="${k}"${e.currency===k?' selected':''}>${k} ${CUR[k]}</option>`).join('')}</select></div></div>
   <span class="flabel">Cover</span><div class="covers">${COVERS.map(c=>`<button type="button" data-cv="${c}" aria-pressed="${c===cover}" aria-label="${c} cover"><svg aria-hidden="true"><use href="#cv-${c}"/></svg></button>`).join('')}</div>
   ${g?'':`<label for="g-pw">Group passcode <span class="req">*</span></label><input id="g-pw" required minlength="4" maxlength="64" autocomplete="off" placeholder="At least 4 characters, e.g. siargao26"><p class="mute" style="font-size:14px;margin:6px 0 0">Friends type this once when they open the group link. Anyone with the link and passcode can view and edit.</p><div class="f2"><div><label for="g-me">Your name <span class="req">*</span></label><input id="g-me" required maxlength="40" value="${esc(ls.get('ambagan-name')||'')}" placeholder="Leigh"></div><div><label for="g-m">Everyone else</label><input id="g-m" placeholder="Ana, Paolo, Bea"></div></div><p class="mute" style="font-size:14px;margin:6px 0 0">Separate names with commas. You can add people later.</p>`}
   <label for="g-tl">Tagline (optional)</label><input id="g-tl" maxlength="80" value="${esc(e.tagline||'')}" placeholder="Our weekend getaway">
   <div class="msg owe" id="g-msg" role="alert"></div><div class="foot"><button type="button" class="btn ghost" data-x="close" style="margin-left:auto">Cancel</button><button class="btn teal" id="g-go">${ic('check')} ${g?'Save':'Create group'}</button></div></form>`);
  D.querySelector('.covers').onclick=ev=>{const b=ev.target.closest('[data-cv]');if(!b)return;cover=b.dataset.cv;D.querySelectorAll('[data-cv]').forEach(x=>x.setAttribute('aria-pressed',x===b))};
  $('#gf').onsubmit=ev=>{ev.preventDefault();const name=$('#g-n').value.trim().slice(0,60);if(!name)return;const base={name,type:$('#g-t').value,cover,tagline:$('#g-tl').value.trim().slice(0,80)};
    if(g){close();updGroup(g,base,'Group updated');return}
    const myName=$('#g-me').value.trim().slice(0,40);if(!myName)return;const meM={id:uid(),name:myName};
    const others=[...new Set($('#g-m').value.split(',').map(s=>s.trim().slice(0,40)).filter(s=>s&&s.toLowerCase()!==myName.toLowerCase()))].slice(0,50).map(n=>({id:uid(),name:n}));
    const pass=$('#g-pw').value;if(pass.length<4){$('#g-msg').textContent=ERR.short_passcode;return}
    const currency=$('#g-c').value,btn=$('#g-go');btn.disabled=true;btn.textContent='Creating…';
    createGroup({...base,currency,members:[meM,...others],created:Date.now()},pass).then(id=>{ls.set('ambagan-name',myName);ls.set('ambagan-me-'+id,meM.id);close();toast('Group created. Tap Share to send it to friends.');location.hash='g-'+id})
      .catch(e=>{console.error(e);$('#g-msg').textContent=errMsg(e);btn.disabled=false;btn.textContent='Create group'})}}

function chooseGroup(){const groups0=groups;{const groups=groups0.filter(g=>!g.archived);if(!groups.length){toast(groups0.length?'All your groups are archived.':'Create a group first.');if(!groups0.length)openGroup();return}if(groups.length===1)return openExpense(groups[0].id);dlg(`<h2>Add to which group?</h2><div style="margin-top:10px">${groups.map(g=>`<button class="row" data-pick="${esc(g.id)}"><svg class="tile" style="overflow:hidden" aria-hidden="true"><use href="#cv-${COVERS.includes(g.cover)?g.cover:'beach'}"/></svg><span><span class="rt">${esc(g.name)}</span><span class="rs">${plural(g.members.length,'member')}</span></span>${ic('chev')}</button>`).join('')}</div>`);D.onclick=ev=>{const b=ev.target.closest('[data-pick]');if(b){D.onclick=null;openExpense(b.dataset.pick)}};return}if(!groups.length){toast('Create a group first.');openGroup();return}if(groups.length===1)return openExpense(groups[0].id);
  dlg(`<h2>Add to which group?</h2><div style="margin-top:10px">${groups.map(g=>`<button class="row" data-pick="${esc(g.id)}"><svg class="tile" style="overflow:hidden" aria-hidden="true"><use href="#cv-${COVERS.includes(g.cover)?g.cover:'beach'}"/></svg><span><span class="rt">${esc(g.name)}</span><span class="rs">${plural(g.members.length,'member')}</span></span>${ic('chev')}</button>`).join('')}</div>`);
  D.onclick=ev=>{const b=ev.target.closest('[data-pick]');if(b){D.onclick=null;openExpense(b.dataset.pick)}}}

function openExpense(gid,ex){const g=G(gid);if(!g)return;D.onclick=null;const me=meOf(g);
  const e=ex||{desc:'',amount:0,date:today(),paidBy:me||g.members[0]?.id,method:'equal',raw:{},category:'food',notes:''};
  let method=e.method||'equal',receipt=e.receipt||null;const raw={...(e.raw||{})};
  const on=new Set(ex?Object.keys(e.split||{}).filter(id=>g.members.some(m=>m.id===id)):g.members.map(m=>m.id));if(ex&&method==='equal'&&!on.size)g.members.forEach(m=>on.add(m.id));
  const M=[['equal','users','Equally','Split evenly among the people picked'],['exact','coins','By amount','Set a specific amount for each person'],['percent','bars','By percentage','A percentage for each person'],['shares','star','By shares','e.g. 2 shares for the couple, 1 each']];
  dlg(`<div class="ex"><form id="xf"><h2><span class="tile" style="background:var(--yel);color:#e0a015;width:56px;height:56px">${ic('food')}</span>${ex?'Edit expense':'Add an expense'}</h2><p class="mute" style="margin:4px 0 0">${esc(g.name)}</p>
   <div class="f2"><div><label for="x-d">Expense title <span class="req">*</span></label><input id="x-d" required maxlength="80" value="${esc(e.desc)}" placeholder="Dinner at Maginhawa"></div><div><label for="x-a">Amount <span class="req">*</span></label><div class="amt"><span>${esc(CUR[g.currency]||'')}</span><input id="x-a" inputmode="decimal" required value="${e.amount?(e.amount/100).toFixed(2):''}" placeholder="0.00"></div></div>
   <div><label for="x-t">Date of activity <span class="req">*</span></label><input id="x-t" type="date" value="${esc(e.date)}"></div><div><label for="x-c">Category <span class="req">*</span></label><select id="x-c">${Object.entries(CATS).map(([k,[l]])=>`<option value="${k}"${(e.category||'others')===k?' selected':''}>${l}</option>`).join('')}</select></div></div>
   <label for="x-p">Paid by <span class="req">*</span></label><select id="x-p">${opts(g,e.paidBy)}</select>
   <span class="flabel">Split with <span class="req">*</span></span><div class="who" id="x-who">${g.members.map(m=>`<button type="button" data-w="${esc(m.id)}" aria-pressed="${on.has(m.id)}">${av(m.name)}${esc(m.name)}</button>`).join('')}</div>
   <span class="flabel">Split method <span class="req">*</span></span><div class="meths">${M.map(([k,i,l,d])=>`<button type="button" class="meth" data-m="${k}" aria-pressed="${k===method}"><b>${l}</b>${d}</button>`).join('')}</div>
   <div class="vals" id="x-vals"></div>
   <label for="x-n">Remarks (optional)</label><input id="x-n" maxlength="200" value="${esc(e.notes||'')}" placeholder="e.g. Day 2 lunch, Leigh paid with card">
   <span class="flabel">Receipt (optional)</span><div class="rcpt" id="x-r"></div>
   <div class="msg owe" id="x-msg" role="alert"></div>
   <div class="foot">${ex?'<button type="button" class="btn dan" id="x-del">Delete</button>':''}<button class="btn teal">${ic('check')} Save expense</button><button type="button" class="btn line" data-x="close">Cancel</button></div></form>
   <aside class="sum" id="x-sum"></aside></div>`,true);
  const cur=CUR[g.currency]||'';
  function rc(){$('#x-r').innerHTML=(receipt?`<div class="rprev"><img src="${esc(safeUrl(receipt))}" alt="Receipt"><span style="flex:1;min-width:0"><span class="rt" style="font-size:14px">${esc(receipt.name||'receipt')}</span><span class="rs">Attached</span></span><button type="button" class="btn ghost sm" id="x-rx" aria-label="Remove receipt">${ic('x')}</button></div>`:'')+
    (sb?`<label class="drop" style="margin:0"><input type="file" id="x-f" accept="image/*"><span><b>${ic('upload')} ${receipt?'Replace receipt':'Upload receipt'}</b>Tap to choose or take a photo</span></label>`:'');
    const rx=$('#x-rx');if(rx)rx.onclick=()=>{receipt=null;rc()};
    const f=$('#x-f');if(f)f.onchange=async()=>{const file=f.files[0];if(!file)return;if(!file.type.startsWith('image/')){toast('Please pick an image.');return}
      f.closest('.drop').querySelector('b').textContent='Uploading…';try{const r=await uploadReceipt(g.id,file);receipt={path:r.path,url:r.url,name:file.name.slice(0,80)};rc()}catch(err){console.error(err);toast(errMsg(err));rc()}}}
  function vals(){const ids=g.members.filter(m=>on.has(m.id));
    $('#x-vals').innerHTML=(method==='shares'?'<p class="mute" style="font-size:14px;margin:0">Shares are proportions, e.g. 2 for a couple and 1 each for the rest. For peso amounts, use <b>By amount</b>.</p>':'')+(method==='equal'?'':ids.map(m=>`<div>${av(m.name)}<span>${esc(m.name)}</span><input data-r="${esc(m.id)}" inputmode="decimal" value="${esc(raw[m.id]??(method==='shares'?1:''))}" placeholder="${method==='percent'?'%':method==='shares'?'shares':'0.00'}" aria-label="${esc(m.name)}" style="min-height:42px"></div>`).join(''));live()}
  function read(){D.querySelectorAll('[data-r]').forEach(i=>raw[i.dataset.r]=i.value)}
  function calc(){read();const total=toC($('#x-a').value),ids=g.members.filter(m=>on.has(m.id)).map(m=>m.id);if(total<=0)return{err:'Enter an amount.'};if(!ids.length)return{err:'Pick at least one person to split with.'};
    const alloc=w=>{const W=w.reduce((a,b)=>a+b,0);if(W<=0)return{err:'Give at least one person a share.'};const out={};let used=0;ids.forEach((id,i)=>{if(w[i]>0){out[id]=Math.floor(total*w[i]/W);used+=out[id]}});const ks=Object.keys(out);let k=0;while(used<total){out[ks[k++%ks.length]]++;used++}return{split:out}};
    if(method==='equal')return alloc(ids.map(()=>1));
    if(method==='exact'){const out={};let s=0;ids.forEach(id=>{const c=toC(raw[id]||0);if(c>0){out[id]=c;s+=c}});return s===total?{split:out}:{err:s<total?money(total-s,g.currency)+' left to assign':money(s-total,g.currency)+' over the total',part:out}}
    const w=ids.map(id=>Math.max(0,parseFloat(raw[id]??(method==='shares'?1:0))||0));
    if(method==='percent'){const s=w.reduce((a,b)=>a+b,0);if(Math.abs(s-100)>.01)return{err:`Percentages add to ${+s.toFixed(2)}%, need 100%`}}
    return alloc(w)}
  function live(){const c=calc(),sp=c.split||c.part||{},total=toC($('#x-a').value),n=Object.keys(sp).length,vs=Object.values(sp),same=vs.length&&vs.every(v=>Math.abs(v-vs[0])<=1);
    $('#x-msg').textContent=c.err&&total>0?c.err:'';
    $('#x-sum').innerHTML=`<div style="display:flex;gap:12px;align-items:center"><span class="tile" style="background:var(--mint);color:var(--teal);width:54px;height:54px">${ic('users')}</span><div><h3>Split Summary${spark}</h3><span class="mute" style="font-size:14px">${total?`How ${money(total,g.currency)} will be split${$('#x-d').value.trim()?` for “${esc($('#x-d').value.trim())}”`:''}.`:'Enter an amount to see the split.'}</span></div></div>
     <div class="smc"><div style="background:var(--mint)"><b>${n}</b>${n===1?'person':'people'}</div><div style="background:var(--pink)"><b class="num">${money(total,g.currency)}</b>Total</div><div style="background:var(--yel)"><b class="num">${same&&n?money(vs[0],g.currency):'Varies'}</b>Each person</div></div>
     <h3 style="font-size:22px">How it’s split</h3>${g.members.filter(m=>on.has(m.id)).map(m=>`<div class="srow"><span>${av(m.name)}${esc(m.name)}${m.id===me?' <span class="mute" style="font-weight:600">(you)</span>':''}</span><span class="pill get" style="flex-direction:row"><span class="num">${sp[m.id]?money(sp[m.id],g.currency):cur+'0.00'}</span></span></div>`).join('')}`}
  $('#x-who').onclick=ev=>{const b=ev.target.closest('[data-w]');if(!b)return;read();const id=b.dataset.w;on.has(id)?on.delete(id):on.add(id);b.setAttribute('aria-pressed',on.has(id));vals()};
  D.querySelector('.meths').onclick=ev=>{const b=ev.target.closest('[data-m]');if(!b||b.dataset.m===method)return;method=b.dataset.m;for(const k in raw)delete raw[k];D.querySelectorAll('.meth').forEach(x=>x.setAttribute('aria-pressed',x===b));vals()};
  $('#xf').addEventListener('input',ev=>{if(ev.target.type!=='file')live()});rc();vals();
  if(ex)$('#x-del').onclick=()=>{close();delItem(g,ex)};
  $('#xf').onsubmit=ev=>{ev.preventDefault();const c=calc();if(c.err){$('#x-msg').textContent=c.err;return}
    const id=ex?.id||uid();const doc={id,kind:'expense',desc:$('#x-d').value.trim().slice(0,80),amount:toC($('#x-a').value),date:$('#x-t').value||today(),paidBy:$('#x-p').value,method,raw:{...raw},split:c.split,category:$('#x-c').value,notes:$('#x-n').value.trim().slice(0,200),by:ex?.by||meOf(g)||'',created:ex?.created||Date.now()};
    if(receipt)doc.receipt=receipt;close();putItem(g,doc,ex?'Expense updated':'Expense added')}}


function openPay(gid,ex,pre){const g=G(gid);if(!g)return;D.onclick=null;const me=meOf(g);
  const e=ex||{paidBy:pre?.f||me||g.members[0]?.id,amount:pre?.a||0,date:today(),split:{[pre?.t||g.members.find(m=>m.id!==(pre?.f||me))?.id||'']:0},via:ui.via};
  let via=e.via||'cash';const to=Object.keys(e.split)[0];
  dlg(`<h2>${ex?'Edit payment':'Record a payment'}${spark}</h2><p class="mute" style="margin:4px 0 0">${esc(g.name)}</p><form id="pf"><div class="f2"><div><label for="p-f">Who paid</label><select id="p-f">${opts(g,e.paidBy)}</select></div><div><label for="p-t">To</label><select id="p-t">${opts(g,to)}</select></div>
   <div><label for="p-a">Amount</label><div class="amt"><span>${esc(CUR[g.currency]||'')}</span><input id="p-a" inputmode="decimal" required value="${e.amount?(e.amount/100).toFixed(2):''}"></div></div><div><label for="p-d">Date paid</label><input id="p-d" type="date" value="${esc(e.date)}"></div></div>
   <button type="button" class="btn ghost sm" id="p-full" style="margin-top:10px"></button>
   <label for="p-r">Remarks (optional)</label><input id="p-r" maxlength="200" value="${esc(e.notes||'')}" placeholder="e.g. paid everything for the trip">
   <span class="flabel">Paid with</span><div class="vias" id="p-v">${Object.entries(VIA).map(([k,[a,b2,i,bg]])=>`<button type="button" class="via ${bg}" data-v="${k}" aria-pressed="${via===k}">${ic(i)}<span>${viaName(k)}</span></button>`).join('')}</div>
   <p class="mute" style="font-size:14px;margin:10px 0 0">This records that money changed hands. It doesn’t send any money.</p><div class="msg owe" id="p-msg" role="alert"></div>
   <div class="foot">${ex?'<button type="button" class="btn dan" id="p-del">Delete</button>':''}<button type="button" class="btn ghost" data-x="close" style="${ex?'':'margin-left:auto'}">Cancel</button><button class="btn teal">${ic('check')} Save payment</button></div></form>`);
  const owed=()=>{const f=$('#p-f').value,t=$('#p-t').value,p=debts(g).find(x=>x.from===f&&x.to===t);let o=p?p.amt:0;if(ex&&ex.paidBy===f&&Object.keys(ex.split||{})[0]===t)o+=ex.amount;return o};
  const fullBtn=()=>{const o=owed(),b=$('#p-full');b.hidden=!o;b.textContent=`Pay it all: ${nm(g,$('#p-f').value)} owes ${nm(g,$('#p-t').value)} ${fm(o,g)}`};fullBtn();
  $('#p-f').onchange=$('#p-t').onchange=fullBtn;$('#p-full').onclick=()=>{$('#p-a').value=(owed()/100).toFixed(2)};
  $('#p-v').onclick=ev=>{const b=ev.target.closest('[data-v]');if(!b)return;via=b.dataset.v;D.querySelectorAll('#p-v [data-v]').forEach(x=>x.setAttribute('aria-pressed',x===b))};
  if(ex)$('#p-del').onclick=()=>{close();delItem(g,ex)};
  $('#pf').onsubmit=ev=>{ev.preventDefault();const f=$('#p-f').value,t=$('#p-t').value,a=toC($('#p-a').value);if(f===t){$('#p-msg').textContent='Pick two different people.';return}if(a<=0){$('#p-msg').textContent='Enter an amount.';return}
    const id=ex?.id||uid(),doc={id,kind:'payment',desc:'Payment',amount:a,date:$('#p-d').value||today(),paidBy:f,split:{[t]:a},via,notes:$('#p-r').value.trim().slice(0,200),by:ex?.by||meOf(g)||'',created:ex?.created||Date.now()};close();putItem(g,doc,'Payment recorded')}}

function confirmDlg(t,b,yes,fn){dlg(`<h2>${esc(t)}</h2><p>${esc(b)}</p><div class="foot"><button class="btn ghost" data-x="close" style="margin-left:auto">Cancel</button><button class="btn dan" id="c-y">${esc(yes)}</button></div>`);$('#c-y').onclick=()=>{close();fn()}}
const remText=(g,list)=>`Hi! Friendly paalala from Ambagan for ${g.name}:\n`+list.map(s=>`• ${nm(g,s.from)} → ${nm(g,s.to)}: ${fm(s.amt,g)}`).join('\n')+'\nSalamat!';
function summary(g){const p=debts(g),paid={};X(g.id).forEach(e=>{if(e.kind!=='payment')paid[e.paidBy]=(paid[e.paidBy]||0)+e.amount});const sum=l=>l.reduce((a,s)=>a+s.amt,0);
  const out=[`${g.name} (${g.currency})`,'','Who paid:',...g.members.map(m=>`${m.name}: ${fm(paid[m.id]||0,g)}`)];
  g.members.forEach(m=>{const inn=p.filter(s=>s.to===m.id),ow=p.filter(s=>s.from===m.id);if(!inn.length&&!ow.length)return;out.push('');
    if(inn.length){out.push(`${m.name} gets ${fm(sum(inn),g)}`);inn.forEach(s=>out.push(`  ${nm(g,s.from)} to ${m.name}: ${fm(s.amt,g)}`))}
    if(ow.length){out.push(`${m.name} owes total ${fm(sum(ow),g)}`);ow.forEach(s=>out.push(`  ${m.name} to ${nm(g,s.to)}: ${fm(s.amt,g)}`))}});
  if(!p.length)out.push('','Everyone is square.');return out.join('\n')}

/* search */
const gs=$('#gs'),gsr=$('#gsr');
gs.addEventListener('input',()=>{const q=gs.value.trim().toLowerCase();if(!q){gsr.hidden=true;return}const r=[];
  groups.forEach(g=>{if(g.name.toLowerCase().includes(q))r.push(`<a href="#g-${esc(g.id)}"><svg class="tile" style="width:36px;height:36px;overflow:hidden"><use href="#cv-${COVERS.includes(g.cover)?g.cover:'beach'}"/></svg><span><b>${esc(g.name)}</b><span class="rs">Group</span></span></a>`);
    g.members.forEach(m=>{if(m.name.toLowerCase().includes(q))r.push(`<a href="#g-${esc(g.id)}">${av(m.name)}<span><b>${esc(m.name)}</b><span class="rs">in ${esc(g.name)}</span></span></a>`)});
    X(g.id).forEach(e=>{if(e.kind!=='payment'&&(e.desc||'').toLowerCase().includes(q))r.push(`<a href="#g-${esc(g.id)}" data-act="edit" data-g="${esc(g.id)}" data-id="${esc(e.id)}">${tile(e.category)}<span><b>${esc(e.desc)}</b><span class="rs">${esc(g.name)} • ${fm(e.amount,g)}</span></span></a>`)})});
  gsr.innerHTML=r.slice(0,10).join('')||'<p class="mute" style="padding:10px;margin:0">No matches.</p>';gsr.hidden=false});
gs.addEventListener('blur',()=>setTimeout(()=>gsr.hidden=true,200));
gsr.addEventListener('click',()=>{gs.value='';setTimeout(()=>gsr.hidden=true)});

/* events */
document.addEventListener('click',ev=>{const b=ev.target.closest('[data-act]');if(!b)return;const a=b.dataset.act,g=b.dataset.g?G(b.dataset.g):null;
  if(a==='newg'){if(!isOwner){toast('Only the owner can create groups. Sign in in Profile.');location.hash='profile';return}return openGroup(null,{type:b.dataset.type,cover:b.dataset.cover})}
  if(a==='enter'){ls.set('ambagan-seen','1');if(b.dataset.new&&!isOwner){location.hash='profile';toast('Sign in as the owner to create groups.');return}location.hash=b.dataset.new?'groups':'dashboard';if(b.dataset.new)setTimeout(()=>openGroup(),50);return}
  if(a==='share')return openShare(g);
  if(a==='xlsx'){downloadXlsx(g);return}
  if(a==='archive')return openArchive(g);
  if(a==='ownout'){ownerOff('Signed out of owner mode on this device.');groups=[];items={};loaded=false;render(true);loadAll();return}
  if(a==='ownpin')return openOwnerPin();
  if(a==='scroll'){document.getElementById(b.dataset.to)?.scrollIntoView({behavior:'smooth'});return}
  if(a==='gtype'){ui.gtype=b.dataset.t;render(true);return}
  if(a==='tab'){ui.tab=b.dataset.t;render(true);return}
  if(a==='add')return g?openExpense(g.id):chooseGroup();
  if(a==='edit'){if(b.closest('#gsr'))ev.preventDefault();const e=X(b.dataset.g).find(x=>x.id===b.dataset.id);if(!e)return;if(b.closest('#gsr'))location.hash='g-'+b.dataset.g;return e.kind==='payment'?openPay(b.dataset.g,e):openExpense(b.dataset.g,e)}
  if(a==='pay')return openPay(g.id);
  if(a==='rec')return openPay(g.id,null,{f:b.dataset.f,t:b.dataset.t,a:+b.dataset.a});
  if(a==='editg')return openGroup(g);
  if(a==='sum')return copy(summary(g),'Summary copied. Paste it in your group chat.');
  if(a==='rem'){const me=meOf(g),p=debts(g),l=me?p.filter(s=>s.to===me):p;if(!l.length){toast(me?'Nobody owes you in this group.':'Everyone is square.');return}return copy(remText(g,l),'Reminder copied. Paste it in your group chat.')}
  if(a==='rem1'){const s={from:b.dataset.f,to:meOf(g),amt:+b.dataset.a};return copy(`Hi ${nm(g,s.from)}! Friendly paalala lang: ${fm(s.amt,g)} for ${g.name}. Salamat!`,'Reminder copied.')}
  if(a==='remall'){const m=mine();if(!m.getP.length){toast('Nobody owes you right now.');return}const by={};m.getP.forEach(s=>(by[s.g.id]=by[s.g.id]||[]).push(s));return copy(Object.values(by).map(l=>remText(l[0].g,l)).join('\n\n'),'Reminder copied. Paste it in your group chat.')}
  if(a==='sel'){ui.sel={g:b.dataset.g,f:b.dataset.f,t:b.dataset.t,a:+b.dataset.a};ui.paid=null;render(true);return}
  if(a==='via'){ui.via=b.dataset.v;render(true);return}
  if(a==='dopay'){const s=ui.sel,sg=s&&G(s.g);if(!sg)return;const amt=toC($('#samt')?.value);if(amt<=0){toast('Enter an amount.');return}const id=uid();
    putItem(sg,{id,kind:'payment',desc:'Payment',amount:amt,date:$('#sdate')?.value||today(),paidBy:s.f,split:{[s.t]:amt},via:ui.via,notes:($('#snote')?.value||'').trim().slice(0,200),by:s.f,created:Date.now()}).then(ok=>{if(ok){ui.paid={amt:fm(amt,sg),to:nm(sg,s.t),group:sg.name,via:viaName(ui.via)};ui.sel=null;render(true)}});return}
  if(a==='addm'){const i=$('#addm'),n=i.value.trim().slice(0,40);if(!n)return;i.value='';updGroup(g,{members:[...g.members,{id:uid(),name:n}]},n+' added');return}
  if(a==='savem'){const ms=g.members.map(m=>{const i=document.querySelector(`#mem [data-mid="${CSS.escape(m.id)}"]`);return{...m,name:(i?.value.trim()||m.name).slice(0,40)}});document.activeElement?.blur();updGroup(g,{members:ms},'Names saved');return}
  if(a==='rmm'){const id=b.dataset.mid;if(X(g.id).some(e=>e.paidBy===id||e.split?.[id]!==undefined)){toast(nm(g,id)+' is on the tab, so they can’t be removed.');return}if(g.members.length<=1){toast('A group needs at least one person.');return}
    updGroup(g,{members:g.members.filter(m=>m.id!==id)},nm(g,id)+' removed');return}
  if(a==='delg')return confirmDlg('Delete '+g.name+'?','This removes the group and all its entries for everyone. It can’t be undone.','Delete group',async()=>{const id=g.id;if(await save(()=>api('del_group',{p_id:id,p_pass:passOf(id)}),'Group deleted',id)){forget(id);location.hash='groups'}});
  if(a==='invite')return openShare(g);
  if(a==='showpw'){b.textContent=b.textContent==='Show passcode'?'Hide':'Show passcode';$('#pwv').textContent=b.textContent==='Hide'?sharePassOf(g.id):'••••••';return}
  if(a==='chpw')return openPass(g);
  if(a==='leave')return confirmDlg('Remove '+g.name+' from this device?','The group stays for everyone else. You can open it again with its link and passcode.','Remove',()=>{forget(g.id);location.hash='groups';render(true)});
  if(a==='joinlink')return openJoinLink();
  if(a==='export')return exportBackup();
  if(a==='pname'){const n=$('#pname').value.trim().slice(0,40);ls.set('ambagan-name',n);document.activeElement?.blur();toast('Saved');render(true);return}
});
document.addEventListener('change',ev=>{const t=ev.target;
  if(t.id==='meSel'){ls.set('ambagan-me-'+t.dataset.g,t.value);render(true)}
  else if(t.dataset.ch==='meg'){ls.set('ambagan-me-'+t.dataset.g,t.value);render(true)}
  else if(t.dataset.ch==='span'){ui.span=t.value;render(true)}
  else if(t.dataset.ch==='hist'){ui.hist=t.value;render(true)}});
document.addEventListener('input',ev=>{const t=ev.target;
  if(t.id==='gq'){ui.gq=t.value;$('#ggrid').innerHTML=gcards()}
  else if(t.id==='eq'){ui.eq=t.value;const g=G(location.hash.slice(3));if(g)$('#elist').innerHTML=elist(g)}});

/* join, passcode, backup */
function vJoin(id){const lk=lockd[id];let p=peeks[id];
  if(!p&&sb){p=peeks[id]={loading:true};api('peek',{p_id:id}).then(r=>{peeks[id]=r;render()}).catch(e=>{peeks[id]={error:e.message};render()})}
  const nf=p?.error==='not_found';
  return`<a class="backb" href="#groups">${ic('back')} Back to Groups</a><div class="card" style="max-width:520px;margin:24px auto 0;text-align:center;position:relative;z-index:1">${p?.ok?`<svg class="gthumb" style="margin:0 auto 12px;display:block" aria-hidden="true"><use href="#cv-${COVERS.includes(p.cover)?p.cover:'beach'}"/></svg>`:''}
  ${nf?`<h1 style="font-size:34px">This group isn’t here</h1><p class="mute">It may have been deleted, or the link is incomplete.</p>`:`<h1 style="font-size:34px">${p?.ok?'Join '+esc(p.name):'You’re invited'}</h1><p class="mute">${lk==='bad_passcode'?'This group’s passcode has changed. Enter the new one.':lk==='locked'?ERR.locked:'Enter the group’s passcode. Ask whoever shared the link.'}</p>
  <form id="joinf" data-id="${esc(id)}" style="display:grid;gap:10px;margin-top:12px"><input id="jpass" class="fi" type="password" autocomplete="off" placeholder="Passcode" aria-label="Passcode" required style="text-align:center;font-size:20px"><button class="btn teal block">${ic('check')} Open group</button><div class="msg owe" id="jmsg" role="alert"></div></form>`}</div>`}
document.addEventListener('submit',async ev=>{if(ev.target.id!=='joinf')return;ev.preventDefault();const id=ev.target.dataset.id,pass=$('#jpass').value,btn=ev.target.querySelector('button');
  btn.disabled=true;try{await api('get',{p_id:id,p_pass:pass});const j=joined.find(x=>x.id===id);if(j)j.pass=pass;else joined.push({id,pass});saveJoined();delete lockd[id];await loadGroup(id);document.activeElement?.blur();render(true);toast('You’re in!')}
  catch(e){$('#jmsg').textContent=errMsg(e);btn.disabled=false}});
function openPass(g){dlg(`<h2>Change passcode</h2><p class="mute" style="margin:6px 0 0">Everyone else will need the new passcode the next time they open the group.</p><form id="pwf"><label for="pw-n">New passcode</label><input id="pw-n" required minlength="4" maxlength="64" autocomplete="off"><div class="msg owe" id="pw-msg" role="alert"></div><div class="foot"><button type="button" class="btn ghost" data-x="close" style="margin-left:auto">Cancel</button><button class="btn teal">Save passcode</button></div></form>`);
  $('#pwf').onsubmit=async ev=>{ev.preventDefault();const n=$('#pw-n').value;if(n.length<4){$('#pw-msg').textContent=ERR.short_passcode;return}
    try{await api('set_pass',{p_id:g.id,p_pass:passOf(g.id),p_new:n});sharePass[g.id]=n;const jj=joined.find(x=>x.id===g.id);if(jj){jj.pass=n;saveJoined()}ping(g.id);close();toast('Passcode changed');render(true)}catch(e){$('#pw-msg').textContent=errMsg(e)}}}
function openShare(g){const link=groupLink(g),pw=sharePassOf(g.id),canNative=!!navigator.share;
  dlg(`<h2>Share ${esc(g.name)}${spark}</h2><p class="mute" style="margin:6px 0 0">Friends open the link and type the passcode once. They can see this group, add expenses and payments, and manage its people.</p>
   <label>Group link</label><div style="display:flex;gap:8px"><input class="fi" readonly value="${esc(link)}" aria-label="Group link"><button type="button" class="btn ghost sm" data-copy="link">${ic('copy')} Copy</button></div>
   <label>Passcode</label>${pw?`<div style="display:flex;gap:8px"><input class="fi" readonly value="${esc(pw)}" aria-label="Passcode" style="font-weight:700"><button type="button" class="btn ghost sm" data-copy="pw">${ic('copy')} Copy</button></div>`:`<p class="owe" style="margin:0">This device doesn’t know the passcode.${isOwner?' Set a new one under Members.':''}</p>`}
   <div class="foot"><button type="button" class="btn teal" data-copy="all">${ic('copy')} Copy invite message</button>${canNative?`<button type="button" class="btn yel" data-copy="native">${ic('share')} Share…</button>`:''}<button type="button" class="btn ghost" data-x="close" style="margin-left:auto">Done</button></div>`);
  D.onclick=ev=>{const b=ev.target.closest('[data-copy]');if(!b)return;const k=b.dataset.copy;
    if(k==='native'){navigator.share({title:'Ambagan: '+g.name,text:inviteText(g)}).catch(()=>{});return}
    copy(k==='link'?link:k==='pw'?pw:inviteText(g),k==='all'?'Invite copied. Paste it in your group chat.':'Copied')}}
function openOwnerPin(){dlg(`<h2>Change owner PIN</h2><form id="opf"><label for="op-o">Current PIN</label><input id="op-o" type="password" inputmode="numeric" autocomplete="current-password" required><label for="op-n">New PIN</label><input id="op-n" type="password" inputmode="numeric" autocomplete="new-password" required minlength="4"><div class="msg owe" id="op-msg" role="alert"></div><div class="foot"><button type="button" class="btn ghost" data-x="close" style="margin-left:auto">Cancel</button><button class="btn teal">Save PIN</button></div></form>`);
  $('#opf').onsubmit=async ev=>{ev.preventDefault();const o=$('#op-o').value,n=$('#op-n').value;try{await api('owner_set_pin',{p_pin:o,p_new:n});ownerPin=n;ls.set('ambagan-owner-pin',n);close();toast('Owner PIN changed. Other devices need the new PIN.')}catch(e){$('#op-msg').textContent=errMsg(e)}}}
async function ownerEnter(pin){ownerPin=pin;ls.set('ambagan-owner-pin',pin);document.activeElement?.blur();loaded=false;await loadAll();if(isOwner){toast('You’re signed in as the owner.');location.hash='groups'}render(true)}
document.addEventListener('submit',async ev=>{const f=ev.target;
  if(f.id==='ownf'){ev.preventDefault();const pin=$('#own-pin').value;try{await api('owner_login',{p_pin:pin});await ownerEnter(pin)}catch(e){$('#own-msg').textContent=errMsg(e)}}
  else if(f.id==='setf'){ev.preventDefault();const c=$('#set-code').value.trim(),p=$('#set-pin').value;if(p!==$('#set-pin2').value){$('#set-msg').textContent='The two PINs don’t match.';return}
    try{await api('owner_setup',{p_code:c,p_pin:p});await ownerEnter(p)}catch(e){$('#set-msg').textContent=errMsg(e)}}});
/* Excel export (no outside library: a minimal .xlsx writer) */
const crcT=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0}return t})();
const crc32=b=>{let c=0xFFFFFFFF;for(let i=0;i<b.length;i++)c=crcT[(c^b[i])&255]^(c>>>8);return(c^0xFFFFFFFF)>>>0};
function zipStore(files){const enc=new TextEncoder(),parts=[],cen=[];let off=0;
  for(const f of files){const nb=enc.encode(f.name),d=enc.encode(f.text),c=crc32(d);
    const h=new DataView(new ArrayBuffer(30));h.setUint32(0,0x04034b50,true);h.setUint16(4,20,true);h.setUint16(6,0x0800,true);h.setUint16(12,0x21,true);h.setUint32(14,c,true);h.setUint32(18,d.length,true);h.setUint32(22,d.length,true);h.setUint16(26,nb.length,true);
    parts.push(new Uint8Array(h.buffer),nb,d);
    const ch=new DataView(new ArrayBuffer(46));ch.setUint32(0,0x02014b50,true);ch.setUint16(4,20,true);ch.setUint16(6,20,true);ch.setUint16(8,0x0800,true);ch.setUint16(14,0x21,true);ch.setUint32(16,c,true);ch.setUint32(20,d.length,true);ch.setUint32(24,d.length,true);ch.setUint16(28,nb.length,true);ch.setUint32(42,off,true);
    cen.push(new Uint8Array(ch.buffer),nb);off+=30+nb.length+d.length}
  const cs=cen.reduce((a,b)=>a+b.length,0),e=new DataView(new ArrayBuffer(22));e.setUint32(0,0x06054b50,true);e.setUint16(8,files.length,true);e.setUint16(10,files.length,true);e.setUint32(12,cs,true);e.setUint32(16,off,true);
  return new Blob([...parts,...cen,new Uint8Array(e.buffer)],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'})}
const xe=v=>String(v).replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g,'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const colL=i=>{let s='';i++;while(i){const m=(i-1)%26;s=String.fromCharCode(65+m)+s;i=Math.floor((i-1)/26)}return s};
function xlsxBlob(sheets){const NS='http://schemas.openxmlformats.org/spreadsheetml/2006/main',R='http://schemas.openxmlformats.org/officeDocument/2006/relationships',X='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  const sx=sh=>X+`<worksheet xmlns="${NS}"><sheetViews><sheetView workbookViewId="0">${sh.freeze?`<pane ySplit="${sh.freeze}" topLeftCell="A${sh.freeze+1}" activePane="bottomLeft" state="frozen"/>`:''}</sheetView></sheetViews>${sh.widths?`<cols>${sh.widths.map((w,i)=>`<col min="${i+1}" max="${i+1}" width="${w}" customWidth="1"/>`).join('')}</cols>`:''}<sheetData>${sh.rows.map((r,ri)=>`<row r="${ri+1}">${(r||[]).map((c,ci)=>{if(c===null||c===undefined||c==='')return'';const o=typeof c==='object'?c:{v:c},st=o.m?(o.b?3:2):(o.b?1:0),ref=colL(ci)+(ri+1);return typeof o.v==='number'&&isFinite(o.v)?`<c r="${ref}" s="${st}"><v>${o.v}</v></c>`:`<c r="${ref}" s="${st}" t="inlineStr"><is><t xml:space="preserve">${xe(o.v??'')}</t></is></c>`}).join('')}</row>`).join('')}</sheetData></worksheet>`;
  const files=[{name:'[Content_Types].xml',text:X+`<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((_,i)=>`<Override PartName="/xl/worksheets/sheet${i+1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`},
    {name:'_rels/.rels',text:X+`<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${R}/officeDocument" Target="xl/workbook.xml"/></Relationships>`},
    {name:'xl/workbook.xml',text:X+`<workbook xmlns="${NS}" xmlns:r="${R}"><sheets>${sheets.map((sh,i)=>`<sheet name="${xe(sh.name.replace(/[\[\]:*?\/\\]/g,' ').slice(0,31))}" sheetId="${i+1}" r:id="rId${i+1}"/>`).join('')}</sheets></workbook>`},
    {name:'xl/_rels/workbook.xml.rels',text:X+`<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((_,i)=>`<Relationship Id="rId${i+1}" Type="${R}/worksheet" Target="worksheets/sheet${i+1}.xml"/>`).join('')}<Relationship Id="rId${sheets.length+1}" Type="${R}/styles" Target="styles.xml"/></Relationships>`},
    {name:'xl/styles.xml',text:X+`<styleSheet xmlns="${NS}"><numFmts count="1"><numFmt numFmtId="164" formatCode="#,##0.00"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="4"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="164" fontId="1" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`},
    ...sheets.map((sh,i)=>({name:`xl/worksheets/sheet${i+1}.xml`,text:sx(sh)}))];
  return zipStore(files)}
const M=c=>({v:Math.round(c)/100,m:true}),MB=c=>({v:Math.round(c)/100,m:true,b:true}),B=v=>({v,b:true});
function groupWorkbook(g){const L=X(g.id),ex=L.filter(e=>e.kind!=='payment').sort((a,b)=>(a.date||'').localeCompare(b.date||'')||(a.created||0)-(b.created||0)),pays=L.filter(e=>e.kind==='payment').sort((a,b)=>(a.date||'').localeCompare(b.date||''));
  const ms=g.members,tot=ex.reduce((a,e)=>a+e.amount,0),ds=ex.map(e=>e.date).filter(Boolean).sort(),sum={};ms.forEach(m=>sum[m.id]={paid:0,share:0,sent:0,recv:0});
  const S=id=>sum[id]||(sum[id]={paid:0,share:0,sent:0,recv:0});
  ex.forEach(e=>{S(e.paidBy).paid+=e.amount;for(const[id,c]of Object.entries(e.split||{}))S(id).share+=c});
  pays.forEach(e=>{S(e.paidBy).sent+=e.amount;for(const[id,c]of Object.entries(e.split||{}))S(id).recv+=c});
  const cur=g.currency||'PHP',meth={equal:'Equally',exact:'By amount',percent:'By percentage',shares:'By shares'};
  const summary={name:'Summary',widths:[24,18,18,18,18,16],rows:[[B('Ambagan export')],['Group',g.name],['Currency',cur],['Dates of activity',ds.length?ds[0]+(ds.at(-1)!==ds[0]?' to '+ds.at(-1):''):''],['Exported',today()],['Total expenses',MB(tot)],['Number of expenses',ex.length],['Number of payments',pays.length],[],
    [B('Person'),B('Paid for group'),B('Share of expenses'),B('Payments sent'),B('Payments received'),B('Final balance')],
    ...ms.map(m=>{const x=S(m.id);return[m.name,M(x.paid),M(x.share),M(x.sent),M(x.recv),M(x.paid-x.share+x.sent-x.recv)]}),
    [B('Total'),MB(ms.reduce((a,m)=>a+S(m.id).paid,0)),MB(ms.reduce((a,m)=>a+S(m.id).share,0)),MB(ms.reduce((a,m)=>a+S(m.id).sent,0)),MB(ms.reduce((a,m)=>a+S(m.id).recv,0)),'']]};
  const expenses={name:'Expenses',freeze:1,widths:[14,30,20,14,16,14,...ms.map(()=>14),30,14,40],rows:[[B('Date of activity'),B('Description'),B('Category'),B('Amount'),B('Paid by'),B('Split'),...ms.map(m=>B(m.name+' share')),B('Remarks'),B('Added on'),B('Receipt')],
    ...ex.map(e=>[e.date||'',e.desc||'',cat(e.category)[0],M(e.amount),nm(g,e.paidBy),meth[e.method]||'',...ms.map(m=>e.split?.[m.id]?M(e.split[m.id]):''),e.notes||'',e.created?dOf(e.created):'',safeUrl(e.receipt)&&safeUrl(e.receipt).startsWith('https://')?safeUrl(e.receipt):'']),
    [B('Total'),'','',MB(tot),'','',...ms.map(m=>MB(S(m.id).share)),'','','']]};
  const payments={name:'Payments',freeze:1,widths:[14,18,18,14,16,34,14],rows:[[B('Date paid'),B('From'),B('To'),B('Amount'),B('Method'),B('Remarks'),B('Recorded on')],
    ...pays.map(e=>{const to=Object.keys(e.split||{})[0];return[e.date||'',nm(g,e.paidBy),nm(g,to),M(e.amount),viaName(e.via)||'',e.notes||'',e.created?dOf(e.created):'']})]};
  return xlsxBlob([summary,expenses,payments,{name:'People',widths:[24],rows:[[B('Name')],...ms.map(m=>[m.name])]}])}
const exported={};
function downloadXlsx(g){try{const blob=groupWorkbook(g),fn=('Ambagan - '+g.name+' - '+today()).replace(/[^\p{L}\p{N} ._-]/gu,'').replace(/\s+/g,' ').trim()+'.xlsx';
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=fn;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1500);exported[g.id]=true;toast('Excel file downloaded');return true}catch(e){console.error(e);toast('Couldn’t make the Excel file.');return false}}
function openArchive(g){const ex=X(g.id).filter(e=>e.kind!=='payment'),tot=spent(g);
  dlg(`<h2>Archive ${esc(g.name)}?</h2><p style="margin:8px 0 0">Everyone is settled up. Archiving <b>deletes all ${plural(X(g.id).length,'entry').replace('entrys','entries')}</b> (expenses, payments, remarks, receipt links) from Ambagan and keeps only the total: <b class="num">${fm(tot,g)}</b> across ${plural(ex.length,'expense')}. This can’t be undone.</p>
   <p style="margin:12px 0 0"><button type="button" class="btn ghost" id="ar-dl">${ic('upload')} Download Excel file</button></p>
   <label style="display:flex;gap:10px;align-items:center;font-weight:700;margin-top:14px"><input type="checkbox" id="ar-ok" style="width:22px;height:22px;accent-color:var(--teal)"${exported[g.id]?' checked':''}> I’ve downloaded and kept the Excel file</label>
   <div class="msg owe" id="ar-msg" role="alert"></div>
   <div class="foot"><button type="button" class="btn ghost" data-x="close" style="margin-left:auto">Cancel</button><button type="button" class="btn teal" id="ar-go"${exported[g.id]?'':' disabled'}>Archive group</button></div>`);
  $('#ar-dl').onclick=()=>{if(downloadXlsx(g)){$('#ar-ok').checked=true;$('#ar-go').disabled=false}};
  $('#ar-ok').onchange=()=>{$('#ar-go').disabled=!$('#ar-ok').checked};
  $('#ar-go').onclick=async()=>{const b=$('#ar-go');b.disabled=true;b.textContent='Archiving…';try{await api('archive',{p_id:g.id,p_pass:passOf(g.id)});await loadGroup(g.id);ping(g.id);close();render(true);toast('Archived. Ambagan now keeps only the total.')}catch(e){$('#ar-msg').textContent=errMsg(e);b.disabled=false;b.textContent='Archive group'}}}
function openJoinLink(){dlg(`<h2>Join a group</h2><p class="mute" style="margin:6px 0 0">Paste the group link someone shared with you.</p><form id="jlf"><label for="jl">Group link</label><input id="jl" required placeholder="https://…#g-…"><div class="msg owe" id="jl-msg" role="alert"></div><div class="foot"><button type="button" class="btn ghost" data-x="close" style="margin-left:auto">Cancel</button><button class="btn teal">Continue</button></div></form>`);
  $('#jlf').onsubmit=ev=>{ev.preventDefault();const m=$('#jl').value.match(/#g-([a-z0-9]{16,40})/);if(!m){$('#jl-msg').textContent='That doesn’t look like an Ambagan group link.';return}close();location.hash='g-'+m[1]}}
function exportBackup(){const data={app:'ambagan',version:1,exported:new Date().toISOString(),groups:groups.map(g=>{const{id,...rest}=g;return{group:rest,items:X(g.id)}})};
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,1)],{type:'application/json'}));a.download='ambagan-backup-'+today()+'.json';document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},500)}
document.addEventListener('change',async ev=>{if(ev.target.id!=='impf')return;const f=ev.target.files[0];ev.target.value='';if(!f)return;let data;
  try{data=JSON.parse(await f.text());if(data.app!=='ambagan'||!Array.isArray(data.groups))throw 0}catch{toast('That isn’t an Ambagan backup file.');return}
  const gs2=data.groups.filter(x=>x&&x.group&&x.group.name&&Array.isArray(x.group.members));if(!gs2.length){toast('No groups found in that file.');return}
  dlg(`<h2>Import groups</h2><p class="mute" style="margin:6px 0 0">Each group is created fresh with its own new link. Pick a passcode for them.</p><form id="imf"><div style="margin-top:10px">${gs2.map((x,i)=>`<label class="mrow" style="grid-template-columns:auto minmax(0,1fr) auto;margin:0;font-weight:700"><input type="checkbox" data-i="${i}" checked style="width:22px;height:22px;accent-color:var(--teal)"><span class="rt">${esc(x.group.name)}</span><span class="rs">${plural(x.group.members.length,'member')} • ${plural((x.items||[]).length,'entry').replace('entrys','entries')}</span></label>`).join('')}</div>
   <label for="im-p">Passcode for these groups</label><input id="im-p" required minlength="4" maxlength="64" autocomplete="off"><div class="msg owe" id="im-msg" role="alert"></div><div class="foot"><button type="button" class="btn ghost" data-x="close" style="margin-left:auto">Cancel</button><button class="btn teal" id="im-go">Import</button></div></form>`);
  $('#imf').onsubmit=async e=>{e.preventDefault();const pass=$('#im-p').value;if(pass.length<4){$('#im-msg').textContent=ERR.short_passcode;return}const pick=[...D.querySelectorAll('[data-i]')].filter(c=>c.checked).map(c=>gs2[+c.dataset.i]);if(!pick.length)return;
    const btn=$('#im-go');btn.disabled=true;let n=0;try{for(const x of pick){btn.textContent=`Importing ${n+1} of ${pick.length}…`;const{id:_,...grp}=x.group;await createGroup({...grp,created:grp.created||Date.now()},pass,(x.items||[]).filter(i=>i&&i.id));n++}close();toast(plural(n,'group')+' imported');location.hash='groups';render(true)}
    catch(err){$('#im-msg').textContent=errMsg(err)+(n?` (${n} imported before the error)`:'');btn.disabled=false;btn.textContent='Import'}}});

/* start */
render(true);
setTimeout(()=>{if(!loaded){slow=true;render()}},10000);
if(!sb){const bn=$('#banner');bn.hidden=false;bn.textContent='Ambagan isn’t connected to its database yet. Add your Supabase URL and key to config.js (see the README).';loaded=true;render(true)}
else{loadAll();setInterval(()=>{if(document.visibilityState==='visible')loadAll()},30000);document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')loadAll()})}
}

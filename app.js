"use strict";
/* Our Family Basket v202 — fresh clean rebuild.
   Same Firebase project + same Firestore data model as before:
   families/{fid} doc; subcollections products/items/history/dineout
   (shared) and money (owner-only: entries + __plan_YYYY-MM +
   __accounts__ + __templates__ + __budgets__).
   Sync design (simple, no corruption):
   - Firestore memory cache only. No IndexedDB persistence layer
     (that layer corrupted itself: INTERNAL ASSERTION errors).
   - Every write is journaled in localStorage BEFORE sending and
     removed only when the server acknowledges it. Un-acked writes
     replay on load / online / focus / Retry. Nothing is lost by
     closing the app; phone, PC and shared editor all read/write
     the same server documents, so updates appear live everywhere.
   - "Live" shows only after server snapshots for all collections. */
const VERSION = "v202";
const CFG = window.FAMILY_GROCERIES_CONFIG || {};
const $ = (s, r=document) => r.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const num = v => { const n = parseFloat(String(v ?? "").replace(/,/g,"")); return isFinite(n) ? n : 0; };
const fmt = v => num(v).toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2});
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2,9);
const ymOf = (d=new Date()) => d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0");
const ymLabel = ym => { const [y,m]=ym.split("-").map(Number);
  return new Date(y,m-1,1).toLocaleDateString("en-GB",{month:"short",year:"numeric"}); };
const addMonths = (ym,n) => { const [y,m]=ym.split("-").map(Number);
  return ymOf(new Date(y,m-1+n,1)); };
function toast(msg){ const t=$("#toast"); t.textContent=msg; t.hidden=false;
  clearTimeout(toast._t); toast._t=setTimeout(()=>t.hidden=true,3400); }

const S = { user:null, fid:null, role:null, family:{}, products:[], items:[],
  history:[], dineout:[], money:[], plans:{}, accounts:null, templates:null,
  budgets:{}, server:{}, tab:localStorage.getItem("fgTab")||"food",
  inner:"groceries", shopTab:"add", month:ymOf(), moneyMonth:ymOf(),
  search:"", moneySearch:"", cat:"all", signup:false };
const isOwner = () => S.role === "owner";
const TABS = [["food","🛒 Groceries & Dine Out"],["petrol","⛽ Petrol"],
  ["money","💰 Money"],["loan","🤝 Loan"],["bank","🏦 Bank"]];
const OWNER_TABS = ["petrol","money","loan","bank"];

/* ---------- Firebase (loaded from CDN, memory cache only) ---------- */
let fb = null, unsubs = [];
async function initFirebase(){
  const V = "10.12.2", base = "https://www.gstatic.com/firebasejs/"+V+"/";
  const [appM, authM, fsM] = await Promise.all([
    import(base+"firebase-app.js"), import(base+"firebase-auth.js"),
    import(base+"firebase-firestore.js")]);
  const app = appM.initializeApp(CFG.firebase);
  const db = fsM.initializeFirestore(app, {
    localCache: fsM.memoryLocalCache(), ignoreUndefinedProperties:true });
  fb = { auth: authM.getAuth(app), db, authM, fsM };
  authM.onAuthStateChanged(fb.auth, u => u ? onSignedIn(u) : showLogin());
}
const colRef = (name, fid=S.fid) => fb.fsM.collection(fb.db,"families",fid,name);
const docRef = (name, id, fid=S.fid) => fb.fsM.doc(fb.db,"families",fid,name,id);
const famRef = (fid=S.fid) => fb.fsM.doc(fb.db,"families",fid);

/* ---------- Outbox journal: no write is ever lost ---------- */
const OUTBOX_KEY = "fgOutbox:v201";
const outbox = () => { try { let list=JSON.parse(localStorage.getItem(OUTBOX_KEY))||[];
    // Migrate stuck writes journaled by the old app so they resend.
    for (const k of ["fgOutbox:v200","fgOutbox:v101","fgOutbox:v101:backup:v106"]){
      const old=JSON.parse(localStorage.getItem(k)||"[]");
      for (const o of old) if(o&&o.col&&o.id&&!list.some(x=>x.col===o.col&&x.id===o.id))
        list.push({fid:o.fid||"our-family",col:o.col,id:o.id,
          data:o.data??null,merge:o.merge,at:o.at||Date.now()});
      if(old.length) localStorage.removeItem(k); }
    return list; } catch(e){ return []; } };
function outboxSave(list){ try{ localStorage.setItem(OUTBOX_KEY, JSON.stringify(list)); }catch(e){}
  renderSync(); }
function journal(op){ // op: {fid,col,id,data|null(delete),merge}
  const list = outbox().filter(o => !(o.fid===op.fid && o.col===op.col && o.id===op.id));
  list.push({...op, at:Date.now()}); outboxSave(list); return op;
}
async function sendOp(op){
  const ref = op.col === "_family" ? famRef(op.fid) : docRef(op.col, op.id, op.fid);
  if (op.data === null) await fb.fsM.deleteDoc(ref);
  else await fb.fsM.setDoc(ref, op.data, {merge: op.merge !== false});
}
async function write(op){ journal(op); await replay(); }
let replaying = false;
async function replay(){
  if (replaying || !fb || !S.user) return; replaying = true;
  try {
    for (const op of outbox()){
      try { await sendOp(op);
        outboxSave(outbox().filter(o => o.at !== op.at || o.id !== op.id));
      } catch(e){ S.syncError = (e.code||e.message||"sync failed");
        console.warn("sync", op.col, op.id, e); break; }
    }
    if (!outbox().length) S.syncError = null;
  } finally { replaying = false; renderSync(); }
}
const setDocJ = (col,id,data,merge=true) => write({fid:S.fid,col,id,data,merge});
const delDocJ = (col,id) => write({fid:S.fid,col,id,data:null});

/* ---------- Sync status ---------- */
function neededCols(){ return isOwner()
  ? ["family","products","items","history","dineout","money"]
  : ["family","products","items","history","dineout"]; }
function renderSync(){
  const el = $("#sync"); if (!el) return;
  const pending = outbox().length;
  const allServer = neededCols().every(c => S.server[c]);
  let txt, cls = "sync";
  if (!navigator.onLine) txt = "Offline";
  else if (S.syncError) { txt = "⚠️ Sync failed — tap ⟳"; cls += " err"; }
  else if (pending) txt = "Syncing… ("+pending+")";
  else if (allServer) { txt = "● Live"; cls += " live"; }
  else txt = "Connecting…";
  el.textContent = txt; el.className = cls;
  $("#retry").hidden = !(pending || S.syncError || !allServer);
}
addEventListener("online", ()=>{ renderSync(); replay(); });
addEventListener("offline", renderSync);
document.addEventListener("visibilitychange", ()=>{ if(!document.hidden) replay(); });
addEventListener("focus", replay);

/* ---------- Auth & workspace ---------- */
function showLogin(){ $("#login").hidden=false; $("#app").hidden=true; }
function emailFor(u){ u=u.trim(); return u.includes("@") ? u : u+"@family.local"; }
$("#li-toggle").onclick = () => { S.signup=!S.signup;
  const pass=$("#li-pass"), confirm=$("#li-confirm");
  pass.type="password"; confirm.type="password";
  pass.autocomplete=S.signup?"new-password":"current-password";
  confirm.autocomplete="new-password";
  $("#li-confirm-wrap").hidden=!S.signup;
  confirm.disabled=!S.signup; confirm.required=S.signup;
  if(!S.signup) confirm.value="";
  $("#li-btn").textContent=S.signup?"Sign up":"Sign in";
  $("#li-toggle").textContent=S.signup?"Sign in":"Sign up"; };
$("#login-form").onsubmit = async e => { e.preventDefault();
  const email=emailFor($("#li-user").value), pass=$("#li-pass").value, err=$("#li-error");
  err.hidden=true;
  try {
    if (S.signup){ if (pass !== $("#li-confirm").value) throw new Error("Passwords do not match");
      if (pass.length<6) throw new Error("Password must be at least 6 characters");
      await fb.authM.createUserWithEmailAndPassword(fb.auth,email,pass);
    } else await fb.authM.signInWithEmailAndPassword(fb.auth,email,pass);
  } catch(ex){ err.textContent=ex.message.replace("Firebase: ",""); err.hidden=false; } };
$("#signout").onclick = () => fb.authM.signOut(fb.auth);
$("#retry").onclick = async () => { S.syncError=null; await replay();
  toast(outbox().length ? "⚠️ Still pending — check connection" : "✓ Live — synced"); };

async function resolveWorkspace(user){
  const email=(user.email||"").toLowerCase();
  // Known owner always lands in his own workspace, phone and PC alike.
  if (email==="swatchat4@gmail.com" || email==="swatchat4@family.local")
    return CFG.familyId || "our-family";
  try { const u=await fb.fsM.getDoc(fb.fsM.doc(fb.db,"users",user.uid));
    if (u.exists() && u.data().familyId) return u.data().familyId; } catch(e){}
  return user.uid; // own new workspace
}
async function onSignedIn(user){
  S.user=user; $("#login").hidden=true; $("#app").hidden=false;
  S.fid = await resolveWorkspace(user);
  subscribe(); replay();
}
function subscribe(){
  unsubs.forEach(u=>{try{u()}catch(e){}}); unsubs=[]; S.server={};
  const fid=S.fid;
  const stamp=(name,snap)=>{ if(!snap.metadata.fromCache) S.server[name]=Date.now();
    renderSync(); };
  const err=(name)=>e=>{ console.warn(name,e); S.syncError=e.code||name;
    renderSync(); setTimeout(()=>{ if(S.fid===fid) subscribe(); },4000); };
  unsubs.push(fb.fsM.onSnapshot(famRef(fid), snap=>{
    stamp("family",snap); S.family=snap.exists()?snap.data():{};
    S.role = S.family.ownerUid===S.user.uid ? "owner"
      : (S.family.members||[]).includes(S.user.uid) && S.family.ownerUid ? "editor"
      : "owner";
    if (!snap.exists()) claimWorkspace(fid);
    render();
  }, err("family")));
  for (const name of ["products","items","history","dineout"])
    unsubs.push(fb.fsM.onSnapshot(colRef(name,fid), snap=>{
      stamp(name,snap);
      S[name]=snap.docs.map(d=>({id:d.id,...d.data()}));
      render();
    }, err(name)));
  // Money is owner-only; subscribe once role is known owner. The
  // family snapshot above re-renders; this listener is added when
  // owner, and rules reject it for editors anyway.
  unsubs.push(fb.fsM.onSnapshot(colRef("money",fid), snap=>{
    stamp("money",snap); S.plans={}; S.money=[];
    for (const d of snap.docs){ const v=d.data();
      if (d.id.startsWith("__plan_") && v.plan) S.plans[v.plan.month]=v.plan;
      else if (d.id==="__accounts__") S.accounts=v;
      else if (d.id==="__templates__") S.templates=v.templates||v;
      else if (d.id==="__budgets__") S.budgets=v.budgets||{};
      else S.money.push({id:d.id,...v}); }
    render();
  }, e=>{ if(isOwner()) err("money")(e); else S.server.money=Date.now(); }));
}
async function claimWorkspace(fid){
  const username=(S.user.email||"").split("@")[0];
  await write({fid,col:"_family",id:fid,merge:true,data:{
    ownerUid:S.user.uid, members:[S.user.uid],
    memberProfiles:{[S.user.uid]:{username,email:S.user.email||""}},
    createdAt:Date.now()}});
}

/* ---------- Shared helpers ---------- */
const plan = ym => S.plans[ym] || {month:ym,lines:[]};
const lines = ym => plan(ym).lines || [];
const lineByRow = (ym,row) => lines(ym).find(l=>Number(l.row)===row);
const frozen = ym => { const p=plan(ym);
  if (p.confirmedAt) return true;
  if (p.unfrozenUntil && Date.now()<p.unfrozenUntil) return false;
  if (ym>=ymOf()) return false;
  const [y,m]=ym.split("-").map(Number);
  return Date.now() >= new Date(y,m,8).getTime(); };
function guard(ym){ if(!frozen(ym)) return true;
  toast("🔒 "+ymLabel(ym)+" is frozen — unfreeze in Money"); return false; }
async function savePlan(ym){ const p=plan(ym); p.month=ym; p.edited=true;
  S.plans[ym]=p; await setDocJ("money","__plan_"+ym,{plan:p},false); }
const monthNav = (ym,fn) => `<div class="row"><button class="btn" data-act="${fn}" data-v="-1">‹</button>
  <strong class="grow" style="text-align:center">${ymLabel(ym)}</strong>
  <button class="btn" data-act="${fn}" data-v="1">›</button></div>`;
function pool(ym){ // one Groceries+Dine Out budget (Money row 57)
  const fp=(S.family.foodPool||{}).months?.[ym]||{};
  const l=lineByRow(ym,57);
  const budget = l?num(l.budget):num(fp.budget);
  const g=S.history.filter(h=>ymOf(new Date(h.date||0))===ym)
    .reduce((a,h)=>a+num(h.total),0);
  const d=S.dineout.filter(h=>ymOf(new Date(h.date||0))===ym)
    .reduce((a,h)=>a+num(h.amount),0);
  const spent=l?num(l.actual):g+d;
  return {budget,spent,left:budget-spent,g,d};
}
const poolCard = ym => { const p=pool(ym); const pct=p.budget?Math.min(100,p.spent/p.budget*100):0;
  return `<div class="card"><div class="row"><strong class="grow">Budget ${fmt(p.budget)}</strong>
  <span>Spent ${fmt(p.spent)}</span><strong class="${p.left<0?"neg":"pos"}">${fmt(p.left)} left</strong></div>
  <div class="bar"><i class="${p.left<0?"over":""}" style="width:${pct}%"></i></div>
  <div class="small">Groceries ${fmt(p.g)} · Dine Out ${fmt(p.d)}${frozen(ym)?" · 🔒 Frozen":""}</div></div>`; };
function graph6(){ const rows=[]; for(let i=5;i>=0;i--){ const ym=addMonths(S.month,-i);
    rows.push({ym,...pool(ym)}); }
  const max=Math.max(1,...rows.map(r=>Math.max(r.spent,r.budget)));
  return `<div class="card"><h2>Last 6 months</h2>${rows.map(r=>
    `<div class="row"><span style="width:74px">${ymLabel(r.ym)}</span>
     <div class="bar grow"><i class="${r.left<0?"over":""}" style="width:${r.spent/max*100}%"></i></div>
     <span>${fmt(r.spent)} / ${fmt(r.budget)}</span></div>`).join("")}</div>`; }

/* ---------- Groceries & Dine Out (shared) ---------- */
function catalogue(){ const map=new Map();
  for (const p of (window.SEED_PRODUCTS||[])) map.set(p.name.toLowerCase(),p);
  for (const p of S.products) if(p.name) map.set(p.name.toLowerCase(),p);
  return [...map.values()].sort((a,b)=>a.name.localeCompare(b.name)); }
function viewFood(){
  const inner=`<div class="chips">
    <button class="chip ${S.inner==="groceries"?"on":""}" data-act="inner" data-v="groceries">🛒 Groceries</button>
    <button class="chip ${S.inner==="dineout"?"on":""}" data-act="inner" data-v="dineout">🍽️ Dine Out</button></div>`;
  return `<div class="sticky">${inner}${monthNav(S.month,"foodmonth")}${poolCard(S.month)}</div>`
    + (S.inner==="dineout" ? viewDineout() : viewGroceries());
}
function viewGroceries(){
  const tabs=`<div class="chips">${["add","shop","history"].map(t=>
    `<button class="chip ${S.shopTab===t?"on":""}" data-act="shoptab" data-v="${t}">${t[0].toUpperCase()+t.slice(1)}</button>`).join("")}</div>`;
  if (S.shopTab==="history"){
    const rows=S.history.filter(h=>ymOf(new Date(h.date||0))===S.month)
      .sort((a,b)=>(b.date||0)-(a.date||0));
    return tabs+graph6()+`<div class="card"><h2>History</h2>${rows.length?rows.map(h=>
      `<div class="row"><div class="grow"><div>${new Date(h.date).toLocaleDateString("en-GB")}</div>
       <div class="small">${esc((h.items||[]).map(i=>i.name).join(", "))}</div></div>
       <strong>${fmt(h.total)}</strong>
       <button class="btn" data-act="buyagain" data-v="${h.id}">Buy again</button>
       <button class="btn danger" data-act="delhistory" data-v="${h.id}">🗑️</button></div>`).join("")
      :'<div class="small">No trips this month</div>'}</div>`;
  }
  if (S.shopTab==="shop"){
    const items=S.items.filter(i=>!i.done);
    const groups={}; items.forEach(i=>{(groups[i.category||"other"]??=[]).push(i);});
    return tabs+`<div class="card"><h2>Shop (${items.length})</h2>${items.length?
      Object.entries(groups).map(([c,list])=>`<h3>${esc(c)}</h3>`+list.map(i=>
      `<div class="row"><input type="checkbox" style="width:auto" data-act-change="check" data-v="${i.id}" ${i.checked?"checked":""}>
       <span class="grow">${esc(i.emoji||"")} ${esc(i.name)} <span class="small">×${esc(i.quantity||1)} ${esc(i.unit||"")}</span></span>
       <input class="amt" inputmode="decimal" placeholder="Price" value="${i.price||""}" data-act-change="price" data-v="${i.id}">
       <button class="btn danger" data-act="delitem" data-v="${i.id}">🗑️</button></div>`).join("")).join("")
      :'<div class="small">Nothing to buy</div>'}
      <button class="btn primary block" data-act="finish">Finish shopping</button></div>`+graph6();
  }
  const q=S.search.toLowerCase();
  const cats=["all",...new Set(catalogue().map(p=>p.category||"other"))];
  const list=catalogue().filter(p=>(S.cat==="all"||p.category===S.cat)
    && (!q||p.name.toLowerCase().includes(q))).slice(0,120);
  const inShop=new Set(S.items.filter(i=>!i.done).map(i=>(i.name||"").toLowerCase()));
  return tabs+`<div class="card"><input id="gsearch" placeholder="Search / add item…" value="${esc(S.search)}">
    <div class="chips">${cats.map(c=>`<button class="chip ${S.cat===c?"on":""}" data-act="cat" data-v="${esc(c)}">${esc(c)}</button>`).join("")}</div>
    ${q&&!list.some(p=>p.name.toLowerCase()===q)?`<button class="btn primary block" data-act="addcustom">＋ Add “${esc(S.search)}”</button>`:""}
    <div class="grid">${list.map(p=>`<button class="tile" data-act="additem" data-v="${esc(p.name)}">
      ${esc(p.emoji||"🛒")} ${esc(p.name)}${inShop.has(p.name.toLowerCase())?' <span class="pos">✓ in Shop</span>':""}
      <div class="small">${esc(p.category||"")} · ${esc(p.unit||"")}</div></button>`).join("")}</div></div>`+graph6();
}
async function addItem(p){ if(!guard(S.month))return;
  if (S.items.some(i=>!i.done&&(i.name||"").toLowerCase()===p.name.toLowerCase()))
    return toast("Already in Shop");
  const id=uid();
  S.items.push({id,name:p.name,emoji:p.emoji||"",category:p.category||"other",
    unit:p.unit||"",quantity:1,checked:false,done:false,createdAt:Date.now()});
  render();
  await setDocJ("items",id,{name:p.name,emoji:p.emoji||"",category:p.category||"other",
    unit:p.unit||"",quantity:1,checked:false,done:false,createdAt:Date.now(),
    addedBy:S.user.uid},false);
  toast("✓ "+p.name+" added"); }
function viewDineout(){
  const rows=S.dineout.filter(h=>ymOf(new Date(h.date||0))===S.month)
    .sort((a,b)=>(b.date||0)-(a.date||0));
  return `<div class="card"><h2>Dine Out</h2>
   <div class="formrow"><input id="do-place" placeholder="Place / item">
   <input id="do-amt" class="amt" inputmode="decimal" placeholder="Amount"></div>
   <div class="chips">${[20,50,100,200].map(v=>`<button class="chip" data-act="dochip" data-v="${v}">${v}</button>`).join("")}</div>
   <button class="btn primary block" data-act="adddine">＋ Add</button>
   ${rows.map(h=>`<div class="row"><div class="grow">${esc(h.place||h.name||"Dine out")}
     <div class="small">${new Date(h.date).toLocaleDateString("en-GB")} ${esc(h.note||"")}</div></div>
     <strong>${fmt(h.amount)}</strong>
     <button class="btn danger" data-act="deldine" data-v="${h.id}">🗑️</button></div>`).join("")}</div>`+graph6();
}

/* ---------- Petrol (owner, Money row 69) ---------- */
function viewPetrol(){
  const ym=S.moneyMonth, l=lineByRow(ym,69)||{budget:0,actual:0};
  const fills=S.money.filter(e=>e.kind==="petrol"&&ymOf(new Date(e.date||0))===ym)
    .sort((a,b)=>(b.date||0)-(a.date||0));
  const litres=fills.reduce((a,f)=>a+num(f.litres),0);
  return monthNav(ym,"moneymonth")+`<div class="card"><h2>⛽ Petrol</h2>
   <div class="row"><span class="grow">Budget ${fmt(l.budget)}</span><span>Actual ${fmt(l.actual)}</span>
   <strong class="${num(l.budget)-num(l.actual)<0?"neg":"pos"}">${fmt(num(l.budget)-num(l.actual))} left</strong></div>
   <div class="small">${fmt(litres)} L${litres?" · avg "+fmt(num(l.actual)/litres)+"/L":""}</div>
   <div class="formrow"><input id="pt-amt" class="amt" inputmode="decimal" placeholder="Amount">
   <input id="pt-litres" class="amt" inputmode="decimal" placeholder="Litres">
   <input id="pt-station" placeholder="Station"></div>
   <button class="btn primary block" data-act="addpetrol">＋ Add fill</button>
   ${fills.map(f=>`<div class="row"><div class="grow">${esc(f.station||"Petrol")}
     <div class="small">${new Date(f.date).toLocaleDateString("en-GB")} · ${fmt(f.litres)} L</div></div>
     <strong>${fmt(f.amount)}</strong>
     <button class="btn danger" data-act="delpetrol" data-v="${f.id}">🗑️</button></div>`).join("")}</div>`;
}

/* ---------- Money (owner) ---------- */
function moneyTotals(ym){
  const ls=lines(ym).filter(l=>!l.isSubtotal && l.type!=="header");
  const sum=(f)=>ls.filter(f).reduce((a,l)=>a+num(l.actual),0);
  const sumB=(f)=>ls.filter(f).reduce((a,l)=>a+num(l.budget),0);
  const isIncome=l=>/income|loan/i.test(l.group||l.groupName||"") && Number(l.row)<50;
  const income=sum(isIncome), expenses=sum(l=>!isIncome(l));
  const p=plan(ym), start=num(p.startingBalance);
  return {start,income,expenses,end:start+income-expenses,
    budgetEnd:start+sumB(isIncome)-sumB(l=>!isIncome(l))};
}
function endStrip(){
  const months=Object.keys(S.plans).filter(m=>m>=ymOf()).sort().slice(0,15);
  if(!months.includes(S.moneyMonth)) months.unshift(S.moneyMonth);
  return `<div class="card"><h2>End Balance</h2><div class="chips">${months.map(m=>
    `<button class="chip ${m===S.moneyMonth?"on":""}" data-act="goto" data-v="${m}">
     ${ymLabel(m)}<br><strong>${fmt(moneyTotals(m).end)}</strong></button>`).join("")}</div></div>`;
}
function viewMoney(){
  const ym=S.moneyMonth, t=moneyTotals(ym), q=S.moneySearch.toLowerCase();
  const groups={};
  for (const l of lines(ym)){ if(l.type==="header") continue;
    if(q && !(l.label||"").toLowerCase().includes(q)) continue;
    (groups[l.group||l.groupName||"Other"]??=[]).push(l); }
  const ih=inHand();
  return `<div class="sticky">${monthNav(ym,"moneymonth")}
    <input id="msearch" placeholder="Search item…" value="${esc(S.moneySearch)}"></div>
   <div class="card"><div class="row"><span class="grow">Starting</span><strong>${fmt(t.start)}</strong></div>
    <div class="row"><span class="grow">Total Income</span><strong>${fmt(t.income)}</strong></div>
    <div class="row"><span class="grow">Total Expenses</span><strong>${fmt(t.expenses)}</strong></div>
    <div class="row"><span class="grow">End Balance</span><strong>${fmt(t.end)}</strong></div>
    <div class="row"><span class="grow">Total in hand</span><strong>${fmt(ih.total)}</strong></div>
    <div class="row"><span class="grow">Variance tally</span>
     <strong class="${Math.abs(ih.total-t.end)<0.01?"pos":ih.total-t.end>0?"pos":"neg"}">${fmt(ih.total-t.end)}</strong></div>
    <div class="formrow">${frozen(ym)
      ?`<button class="btn" data-act="unfreeze">🔓 Unfreeze</button>`
      :`<button class="btn primary" data-act="freeze">✓ Confirm &amp; Freeze</button>`}
     <button class="btn" data-act="newitem">＋ New item</button>
     <button class="btn" data-act="addmonth">＋ Forecast month</button></div></div>
   ${endStrip()}
   ${Object.entries(groups).map(([g,ls])=>`<div class="card"><h2>${esc(g)}</h2>
     <table><tr><th>Item</th><th class="r">Budget</th><th class="r">Actual</th><th></th></tr>
     ${ls.map(l=>`<tr><td>${esc(l.label||("Row "+l.row))}</td>
       <td class="r"><input class="amt" inputmode="decimal" value="${num(l.budget)||""}"
         data-act-change="budget" data-v="${esc(l.label||l.row)}" ${frozen(ym)?"disabled":""}></td>
       <td class="r"><input class="amt" inputmode="decimal" value="${num(l.actual)||""}"
         data-act-change="actual" data-v="${esc(l.label||l.row)}" ${frozen(ym)?"disabled":""}></td>
       <td><button class="btn" data-act="addamt" data-v="${esc(l.label||l.row)}">＋</button></td></tr>`).join("")}
     </table></div>`).join("") || '<div class="card">No items — import or add a new item.</div>'}`;
}
function findLine(ym,key){ return lines(ym).find(l=>String(l.label||l.row)===key); }

/* ---------- Loan (owner, simple) ---------- */
function loanPeople(ym){
  return lines(ym).filter(l=>/loan/i.test(l.group||l.groupName||"") && !l.isSubtotal
    && l.type!=="header" && (num(l.budget)||num(l.actual)));
}
function viewLoan(){
  const ym=S.moneyMonth<ymOf()?ymOf():S.moneyMonth, people=loanPeople(ym);
  const totB=people.reduce((a,l)=>a+num(l.budget),0),
        totA=people.reduce((a,l)=>a+num(l.actual),0);
  return monthNav(ym,"moneymonth")+endStrip()+`<div class="card"><h2>🤝 Loan</h2>
   <div class="formrow"><input id="ln-person" placeholder="Person">
   <input id="ln-amt" class="amt" inputmode="decimal" placeholder="Amount (+borrow / −settle)"></div>
   <button class="btn primary block" data-act="addloan">＋ Add</button>
   <table><tr><th>Person</th><th class="r">Budget</th><th class="r">Actual</th><th class="r">End</th></tr>
   ${people.map(l=>`<tr><td>${esc(l.label)}</td>
     <td class="r"><input class="amt" inputmode="decimal" value="${num(l.budget)||""}" data-act-change="budget" data-v="${esc(l.label)}"></td>
     <td class="r"><input class="amt" inputmode="decimal" value="${num(l.actual)||""}" data-act-change="actual" data-v="${esc(l.label)}"></td>
     <td class="r">${fmt(moneyTotals(ym).end)}</td></tr>`).join("")}
   <tr><td><strong>Total</strong></td><td class="r"><strong>${fmt(totB)}</strong></td>
   <td class="r"><strong>${fmt(totA)}</strong></td><td></td></tr></table></div>`;
}

/* ---------- Bank (owner) ---------- */
const accounts = () => (S.accounts?.accounts||[]).filter(a=>!a.deleted);
const slRate = () => num(S.accounts?.slBaseRate)||80;
function inHand(){ let total=0;
  for (const a of accounts()){ if(/splitwise/i.test(a.name||"")) continue;
    total += (a.currency==="LKR"||/sl bank/i.test(a.name||""))
      ? num(a.anchorBalance)/slRate() : num(a.anchorBalance); }
  return {total}; }
async function saveAccounts(){ await setDocJ("money","__accounts__",S.accounts,false); }
function viewBank(){
  const ih=inHand();
  return `<div class="card"><h2>🏦 Bank</h2>
   <div class="small">${VERSION} · workspace ${esc(S.fid)} · ${esc(S.role)} · accounts ${S.accounts?"loaded":"loading"}</div>
   ${accounts().map(a=>`<div class="row"><span class="grow">${esc(a.emoji||"")} ${esc(a.name)}
     <span class="small">${esc(a.currency||"SAR")}</span></span>
     <input class="amt" inputmode="decimal" value="${num(a.anchorBalance)}"
       data-act-change="balance" data-v="${esc(a.id)}">
     <button class="btn danger" data-act="delacct" data-v="${esc(a.id)}">🗑️</button></div>`).join("")
     || '<div class="small">Loading balances…</div>'}
   <div class="row"><strong class="grow">Total in hand</strong><strong>${fmt(ih.total)} SAR</strong></div>
   <div class="row"><span class="grow">1 SAR = ? LKR</span>
     <input class="amt" inputmode="decimal" value="${slRate()}" data-act-change="rate"></div></div>
  <div class="card"><h2>Record Transfer</h2>
   <div class="formrow"><select id="tr-from">${accounts().map(a=>`<option value="${esc(a.id)}">${esc(a.name)}</option>`).join("")}</select>
   <select id="tr-to">${accounts().map(a=>`<option value="${esc(a.id)}">${esc(a.name)}</option>`).join("")}</select></div>
   <div class="formrow"><input id="tr-amt" class="amt" inputmode="decimal" placeholder="Amount">
   <input id="tr-rate" class="amt" inputmode="decimal" value="${slRate()}" placeholder="1 SAR = ? LKR">
   <input id="tr-charge" class="amt" inputmode="decimal" placeholder="Charge"></div>
   <button class="btn primary block" data-act="transfer">Transfer</button>
   ${S.money.filter(e=>e.kind==="transfer").sort((a,b)=>(b.date||0)-(a.date||0)).slice(0,30)
     .map(e=>`<div class="row"><div class="grow">${esc(e.fromName||"")} → ${esc(e.toName||"")}
       <div class="small">${new Date(e.date).toLocaleDateString("en-GB")}</div></div>
       <strong>${fmt(e.amount)}</strong>
       <button class="btn danger" data-act="deltransfer" data-v="${e.id}">🗑️</button></div>`).join("")}</div>
  <div class="card"><h2>Sharing</h2><div class="small">Only Groceries &amp; Dine Out is shared.
   Petrol, Money, Loan and Bank are owner-only.</div>
   <button class="btn block" data-act="invite">Create invite code</button>
   <div class="formrow"><input id="join-code" placeholder="Invite code">
   <button class="btn" data-act="join">Join</button></div></div>`;
}

/* ---------- Render & actions ---------- */
function render(){
  if(!S.user) return;
  if(!isOwner() && OWNER_TABS.includes(S.tab)) S.tab="food";
  $("#tabs").innerHTML=TABS.filter(([k])=>isOwner()||!OWNER_TABS.includes(k))
    .map(([k,label])=>`<button class="tab ${S.tab===k?"on":""}" data-act="tab" data-v="${k}">${label}</button>`).join("");
  const active=document.activeElement;
  const keepId=active&&["gsearch","msearch"].includes(active.id)?active.id:null;
  const keepVal=keepId?active.value:null, keepPos=keepId?active.selectionStart:null;
  $("#view").innerHTML = S.tab==="food"?viewFood():S.tab==="petrol"?viewPetrol()
    :S.tab==="money"?viewMoney():S.tab==="loan"?viewLoan():viewBank();
  if(keepId){ const el=document.getElementById(keepId);
    if(el){ el.value=keepVal; el.focus(); try{el.setSelectionRange(keepPos,keepPos)}catch(e){} } }
  renderSync();
}
document.addEventListener("input",e=>{
  if(e.target.id==="gsearch"){ S.search=e.target.value; render(); }
  if(e.target.id==="msearch"){ S.moneySearch=e.target.value; render(); }
});
document.addEventListener("click", async e=>{
  const b=e.target.closest("[data-act]"); if(!b) return;
  const act=b.dataset.act, v=b.dataset.v, ym=S.moneyMonth;
  try{
  if(act==="tab"){ S.tab=v; localStorage.setItem("fgTab",v); render(); }
  else if(act==="inner"){ S.inner=v; render(); }
  else if(act==="shoptab"){ S.shopTab=v; render(); }
  else if(act==="cat"){ S.cat=v; render(); }
  else if(act==="foodmonth"){ S.month=addMonths(S.month,Number(v)); render(); }
  else if(act==="moneymonth"){ S.moneyMonth=addMonths(ym,Number(v)); render(); }
  else if(act==="goto"){ S.moneyMonth=v; render(); }
  else if(act==="additem"){ const p=catalogue().find(x=>x.name===v); if(p) await addItem(p); }
  else if(act==="addcustom"){ await addItem({name:S.search.trim(),category:"other",unit:"pcs"});
    S.search=""; }
  else if(act==="delitem"){ if(confirm("Delete item?")){ S.items=S.items.filter(i=>i.id!==v);
    render(); await delDocJ("items",v); } }
  else if(act==="finish"){ if(!guard(S.month))return;
    const done=S.items.filter(i=>i.checked);
    if(!done.length) return toast("Tick items first");
    const total=prompt("Total paid (SAR)", fmt(done.reduce((a,i)=>a+num(i.price),0)));
    if(total===null) return;
    const id=uid(), trip={date:Date.now(),total:num(total),
      items:done.map(i=>({name:i.name,quantity:i.quantity||1,price:num(i.price)}))};
    S.history.push({id,...trip}); S.items=S.items.filter(i=>!i.checked); render();
    await setDocJ("history",id,trip,false);
    for(const i of done) await delDocJ("items",i.id);
    toast("✓ Shopping finished"); }
  else if(act==="buyagain"){ const h=S.history.find(x=>x.id===v);
    for(const i of (h?.items||[])) await addItem({name:i.name,category:"other",unit:"pcs"}); }
  else if(act==="delhistory"){ if(confirm("Delete trip?")) await delDocJ("history",v); }
  else if(act==="dochip"){ $("#do-amt").value=v; }
  else if(act==="adddine"){ if(!guard(S.month))return;
    const place=$("#do-place").value.trim(), amount=num($("#do-amt").value);
    if(!amount) return toast("Enter amount");
    const id=uid(), entry={place,amount,date:Date.now()};
    S.dineout.push({id,...entry}); render();
    await setDocJ("dineout",id,entry,false); toast("✓ Added"); }
  else if(act==="deldine"){ if(confirm("Delete?")) await delDocJ("dineout",v); }
  else if(act==="addpetrol"){ if(!guard(ym))return;
    const amount=num($("#pt-amt").value); if(!amount) return toast("Enter amount");
    const id=uid(), entry={kind:"petrol",amount,litres:num($("#pt-litres").value),
      station:$("#pt-station").value.trim(),date:Date.now(),row:69};
    const l=lineByRow(ym,69); if(l) l.actual=num(l.actual)+amount;
    render(); await setDocJ("money",id,entry,false); if(l) await savePlan(ym); }
  else if(act==="delpetrol"){ const f=S.money.find(x=>x.id===v);
    const l=lineByRow(ym,69); if(l&&f) l.actual=num(l.actual)-num(f.amount);
    await delDocJ("money",v); if(l) await savePlan(ym); }
  else if(act==="freeze"){ const p=plan(ym); p.confirmedAt=Date.now();
    p.frozenSlRate=slRate(); delete p.unfrozenUntil; render(); await savePlan(ym);
    toast("🔒 "+ymLabel(ym)+" frozen"); }
  else if(act==="unfreeze"){ const p=plan(ym); delete p.confirmedAt;
    p.unfrozenUntil=Date.now()+7*864e5; render(); await savePlan(ym); }
  else if(act==="newitem"){ const name=prompt("Item name"); if(!name)return;
    const group=prompt("Category","Daily Living")||"Daily Living";
    plan(ym).lines=[...(plan(ym).lines||[]),
      {label:name,group,budget:0,actual:0,custom:true}];
    S.plans[ym]=plan(ym); render(); await savePlan(ym); }
  else if(act==="addmonth"){ const next=addMonths(
      Object.keys(S.plans).sort().pop()||ym,1);
    S.plans[next]={month:next,kind:"forecast",
      lines:JSON.parse(JSON.stringify(lines(ym).map(l=>({...l,actual:0}))))};
    render(); await savePlan(next); toast("✓ "+ymLabel(next)+" added"); }
  else if(act==="addamt"){ const l=findLine(ym,v); if(!l||!guard(ym))return;
    const amt=prompt("Add amount to "+v+" actual"); if(amt===null)return;
    l.actual=num(l.actual)+num(amt); render();
    await setDocJ("money",uid(),{kind:"entry",label:v,amount:num(amt),date:Date.now()},false);
    await savePlan(ym); }
  else if(act==="addloan"){ const person=$("#ln-person").value.trim(),
      amount=num($("#ln-amt").value); if(!person||!amount)return toast("Person + amount");
    const future=ym>ymOf(); let l=lines(ym).find(x=>x.label===person);
    if(!l){ l={label:person,group:"Loan",budget:0,actual:0};
      plan(ym).lines=[...(plan(ym).lines||[]),l]; S.plans[ym]=plan(ym); }
    if(future) l.budget=num(l.budget)+amount; else l.actual=num(l.actual)+amount;
    render(); await savePlan(ym); }
  else if(act==="delacct"){ if(confirm("Delete account?")){
    const a=S.accounts.accounts.find(x=>x.id===v); if(a)a.deleted=true;
    render(); await saveAccounts(); } }
  else if(act==="transfer"){ const from=accounts().find(a=>a.id===$("#tr-from").value),
      to=accounts().find(a=>a.id===$("#tr-to").value),
      amount=num($("#tr-amt").value), rate=num($("#tr-rate").value)||slRate(),
      charge=num($("#tr-charge").value);
    if(!from||!to||from===to||!amount) return toast("From, To and amount");
    const fromLkr=from.currency==="LKR"||/sl bank/i.test(from.name||"");
    const toLkr=to.currency==="LKR"||/sl bank/i.test(to.name||"");
    from.anchorBalance=num(from.anchorBalance)-amount-charge;
    to.anchorBalance=num(to.anchorBalance)+(fromLkr&&!toLkr?amount/rate
      :!fromLkr&&toLkr?amount*rate:amount);
    render(); await saveAccounts();
    await setDocJ("money",uid(),{kind:"transfer",fromName:from.name,toName:to.name,
      amount,rate,charge,date:Date.now()},false); toast("✓ Transfer recorded"); }
  else if(act==="deltransfer"){ if(confirm("Delete transfer record?")) await delDocJ("money",v); }
  else if(act==="invite"){ const code=uid().slice(0,8).toUpperCase();
    await fb.fsM.setDoc(fb.fsM.doc(fb.db,"invites",code),
      {familyId:S.fid,createdBy:S.user.uid,expiresAt:Date.now()+30*864e5});
    prompt("Invite code (30 days)",code); }
  else if(act==="join"){ const code=$("#join-code").value.trim().toUpperCase();
    const snap=await fb.fsM.getDoc(fb.fsM.doc(fb.db,"invites",code));
    if(!snap.exists()) return toast("Code not found");
    const fid=snap.data().familyId;
    await fb.fsM.setDoc(famRef(fid),
      {members:fb.fsM.arrayUnion(S.user.uid)},{merge:true});
    await fb.fsM.setDoc(fb.fsM.doc(fb.db,"users",S.user.uid),
      {familyId:fid},{merge:true});
    S.fid=fid; subscribe(); toast("✓ Joined shared workspace"); }
  }catch(ex){ console.warn(ex); toast("⚠️ "+(ex.code||ex.message)); }
});
document.addEventListener("change", async e=>{
  const el=e.target.closest("[data-act-change]"); if(!el) return;
  const act=el.dataset.actChange, v=el.dataset.v, ym=S.moneyMonth;
  if(act==="check"){ const i=S.items.find(x=>x.id===v); if(i)i.checked=el.checked;
    await setDocJ("items",v,{checked:el.checked}); }
  else if(act==="price"){ const i=S.items.find(x=>x.id===v); if(i)i.price=num(el.value);
    await setDocJ("items",v,{price:num(el.value)}); }
  else if(act==="budget"||act==="actual"){ if(!guard(ym))return render();
    const l=findLine(ym,v); if(!l)return; l[act]=num(el.value); render();
    await savePlan(ym); }
  else if(act==="balance"){ const a=S.accounts.accounts.find(x=>x.id===v);
    if(a){ a.anchorBalance=num(el.value); a.hasAnchor=true; render(); await saveAccounts(); } }
  else if(act==="rate"){ S.accounts.slBaseRate=num(el.value)||80; render(); await saveAccounts(); }
});

/* ---------- Settings ---------- */
$("#settings-btn").onclick=()=>{
  const theme=localStorage.getItem("fgTheme")||"system";
  $("#modal-card").innerHTML=`<h2>⚙️ Settings</h2>
   <label>Theme<select id="set-theme">
    ${["dark","white","system"].map(t=>`<option value="${t}" ${theme===t||(t==="white"&&theme==="light")?"selected":""}>${t==="dark"?"🌙 Dark":t==="white"?"⚪ White":"🖥️ System"}</option>`).join("")}
   </select></label>
   <button class="btn block" id="set-pass-toggle">Change password</button>
   <div id="set-pass" hidden>
    <label>Previous password<input id="pw-old" type="password" autocomplete="current-password"></label>
    <label>New password<input id="pw-new" type="password" autocomplete="new-password"></label>
    <label>Repeat new password<input id="pw-new2" type="password" autocomplete="new-password"></label>
    <button class="btn primary block" id="pw-save">Save password</button></div>
   <div class="small">${isOwner()?VERSION+" · ":""}workspace ${esc(S.fid)} · ${esc(S.role||"")}</div>
   <button class="btn block" onclick="document.getElementById('modal').hidden=true">Close</button>`;
  $("#modal").hidden=false;
  $("#set-theme").onchange=e=>{ const t=e.target.value==="white"?"light":e.target.value;
    localStorage.setItem("fgTheme",t);
    document.documentElement.dataset.theme=t==="dark"||(t==="system"&&
      matchMedia("(prefers-color-scheme: dark)").matches)?"dark":"light"; };
  $("#set-pass-toggle").onclick=()=>$("#set-pass").hidden=!$("#set-pass").hidden;
  $("#pw-save").onclick=async()=>{ const old=$("#pw-old").value,
      n1=$("#pw-new").value,n2=$("#pw-new2").value;
    if(n1!==n2||n1.length<6) return toast("New passwords must match, 6+ characters");
    try{ const cred=fb.authM.EmailAuthProvider.credential(S.user.email,old);
      await fb.authM.reauthenticateWithCredential(S.user,cred);
      await fb.authM.updatePassword(S.user,n1); toast("✓ Password changed");
      $("#modal").hidden=true;
    }catch(ex){ toast("⚠️ Wrong previous password"); } };
};
$("#modal").addEventListener("click",e=>{ if(e.target.id==="modal") e.target.hidden=true; });

/* ---------- Boot ---------- */
if("serviceWorker" in navigator)
  navigator.serviceWorker.register("sw.js?v=202").catch(()=>{});
initFirebase().catch(e=>{ console.error(e); showLogin();
  $("#li-error").textContent="Could not load — check connection";
  $("#li-error").hidden=false; });

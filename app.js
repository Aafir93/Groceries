// ============================================================
//  Family Groceries — original vanilla JS app.
//  Firebase Auth + Cloud Firestore when config.js is filled in;
//  localStorage demo mode while config.js has placeholders.
// ============================================================

const CONFIG = window.FAMILY_GROCERIES_CONFIG || {};
const FB = CONFIG.firebase || {};
const FAMILY_ID = CONFIG.familyId || "our-family";
const DEMO_MODE =
  !FB.apiKey || String(FB.apiKey).includes("YOUR_") ||
  !FB.projectId || String(FB.projectId).includes("YOUR_");

const CATEGORIES = ["produce", "dairy", "meat", "bakery", "pantry",
  "frozen", "drinks", "household", "personal care", "other"];
const CATEGORY_EMOJI = {
  produce: "🥦", dairy: "🥛", meat: "🍗", bakery: "🍞", pantry: "🥫",
  frozen: "🧊", drinks: "🧃", household: "🧺",
  "personal care": "🧴", other: "🛒"
};
const UNITS = ["pcs", "kg", "g", "L", "ml", "pack", "box",
  "bottle", "can", "bag", "dozen"];

const state = {
  tab: "list",
  user: null,              // { uid, username }
  products: [],
  items: [],
  history: [],
  editingItemId: null,
  editingProductId: null,
  productSearch: "",
  productCategory: "all",
  addPrefill: null,
  budget: null,            // monthly budget (number) or null = not set
  addSearch: "",
  addCategory: "all",
  showNewProduct: false,
  newProductName: ""
};

// ---------- small helpers ----------
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const money = (n) => (Math.round((Number(n) || 0) * 100) / 100)
  .toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const itemTotal = (i) => (Number(i.quantity) || 0) * (Number(i.price) || 0);
const byName = (a, b) => String(a.name).localeCompare(String(b.name));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
const cap = (s) => String(s || "").replace(/\b\w/g, (c) => c.toUpperCase());

let toastTimer = null;
function toast(message) {
  const el = $("#toast");
  el.textContent = message;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, 2600);
}

function confirmDialog(message, okLabel = "Yes, do it") {
  return new Promise((resolve) => {
    const dlg = $("#confirm-dialog");
    $("#confirm-message").textContent = message;
    $("#confirm-ok").textContent = okLabel;
    const done = (value) => { dlg.close(); resolve(value); };
    $("#confirm-ok").onclick = () => done(true);
    $("#confirm-cancel").onclick = () => done(false);
    dlg.oncancel = () => resolve(false);
    if (typeof dlg.showModal === "function") dlg.showModal();
    else resolve(window.confirm(message));
  });
}

// Ask for an amount (budget / shopping total). Resolves to the typed
// string, or null if cancelled. Empty string means "not entered".
function amountDialog({ title, message, value = "", okLabel = "Save",
                        hint = "" }) {
  return new Promise((resolve) => {
    const dlg = $("#amount-dialog");
    if (!dlg || typeof dlg.showModal !== "function") {
      const v = window.prompt(title + "\n" + message, value);
      resolve(v === null ? null : v.trim());
      return;
    }
    $("#amount-title").textContent = title;
    $("#amount-message").textContent = message;
    $("#amount-hint").textContent = hint;
    $("#amount-ok").textContent = okLabel;
    const input = $("#amount-input");
    input.value = value;
    const done = (v) => { dlg.close(); resolve(v); };
    $("#amount-ok").onclick = () => done(input.value.trim());
    $("#amount-cancel").onclick = () => done(null);
    dlg.oncancel = () => resolve(null);
    dlg.showModal();
    input.focus();
    input.select();
  });
}

// ---------- online / offline indicator ----------
function renderNet() {
  const online = navigator.onLine;
  for (const [dot, text] of [["#net-dot", "#net-text"],
                             ["#login-net-dot", "#login-net-text"]]) {
    const d = $(dot), t = $(text);
    if (d) d.classList.toggle("offline", !online);
    if (t) t.textContent = online ? "Online" : "Offline — changes will sync later";
  }
}
window.addEventListener("online", renderNet);
window.addEventListener("offline", renderNet);

// ============================================================
//  Data layer — one interface, two backends
// ============================================================
const demoStore = {
  key: "familyGroceriesDemoV1",
  load() {
    try {
      const raw = localStorage.getItem(this.key);
      if (raw) return JSON.parse(raw);
    } catch (e) { /* fall through */ }
    return { products: [], items: [], history: [], budget: null };
  },
  save() {
    localStorage.setItem(this.key, JSON.stringify({
      products: state.products, items: state.items, history: state.history,
      budget: state.budget
    }));
  }
};

let fb = null; // { auth, db, fns } when Firebase mode is active
let unsubscribers = [];

async function initFirebase() {
  const V = "10.12.2";
  const base = `https://www.gstatic.com/firebasejs/${V}`;
  const [appMod, authMod, fsMod] = await Promise.all([
    import(`${base}/firebase-app.js`),
    import(`${base}/firebase-auth.js`),
    import(`${base}/firebase-firestore.js`)
  ]);
  const app = appMod.initializeApp(FB);
  let db;
  try {
    // Persistent local cache: lists load offline, edits queue & sync.
    db = fsMod.initializeFirestore(app, {
      localCache: fsMod.persistentLocalCache({
        tabManager: fsMod.persistentMultipleTabManager()
      })
    });
  } catch (e) {
    db = fsMod.getFirestore(app);
  }
  fb = { auth: authMod.getAuth(app), db, authMod, fsMod };
  return fb;
}

const colRef = (name) =>
  fb.fsMod.collection(fb.db, "families", FAMILY_ID, name);
const docRef = (name, id) =>
  fb.fsMod.doc(fb.db, "families", FAMILY_ID, name, id);
const familyDocRef = () => fb.fsMod.doc(fb.db, "families", FAMILY_ID);

function subscribeAll() {
  if (DEMO_MODE) {
    const data = demoStore.load();
    state.products = data.products || [];
    state.items = data.items || [];
    state.history = data.history || [];
    state.budget = data.budget ?? null;
    render();
    return;
  }
  const { onSnapshot, query, orderBy } = fb.fsMod;
  const watch = (name, key, sortFn) => {
    unsubscribers.push(onSnapshot(colRef(name), (snap) => {
      state[key] = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      if (sortFn) state[key].sort(sortFn);
      render();
    }, (err) => {
      console.error(name, err);
      toast("Could not load " + name + " — check family membership & rules.");
    }));
  };
  // Monthly budget lives on the family document (shared by everyone).
  // If a budget could not be saved to Firestore yet (old rules), a
  // pending copy on this phone wins until it syncs.
  unsubscribers.push(onSnapshot(familyDocRef(), (snap) => {
    const data = snap.exists() ? snap.data() : {};
    const pending = localStorage.getItem("fgBudgetPending");
    if (pending !== null) {
      state.budget = Number(pending) || null;
    } else if (data.monthlyBudget != null) {
      state.budget = Number(data.monthlyBudget) || null;
    } else {
      const local = localStorage.getItem("fgBudgetLocal");
      state.budget = local !== null ? (Number(local) || null) : null;
    }
    render();
  }, (err) => console.error("family doc", err)));
  watch("products", "products", byName);
  watch("items", "items", (a, b) => (a.createdAt || 0) - (b.createdAt || 0));
  watch("history", "history", (a, b) => (b.date || 0) - (a.date || 0));
  void query; void orderBy;
}

function stopSubscriptions() {
  unsubscribers.forEach((u) => { try { u(); } catch (e) {} });
  unsubscribers = [];
}

// Generic create/update/remove that works in both modes.
async function createDoc(collection, data) {
  if (DEMO_MODE) {
    const doc = { id: uid(), ...data };
    state[collection].push(doc);
    demoStore.save(); render();
    return doc;
  }
  const ref = await fb.fsMod.addDoc(colRef(collection), data);
  return { id: ref.id, ...data };
}
async function updateDocById(collection, id, patch) {
  if (DEMO_MODE) {
    const doc = state[collection].find((d) => d.id === id);
    if (doc) Object.assign(doc, patch);
    demoStore.save(); render();
    return;
  }
  await fb.fsMod.updateDoc(docRef(collection, id), patch);
}
async function deleteDocById(collection, id) {
  if (DEMO_MODE) {
    state[collection] = state[collection].filter((d) => d.id !== id);
    demoStore.save(); render();
    return;
  }
  await fb.fsMod.deleteDoc(docRef(collection, id));
}

// ============================================================
//  Auth
// ============================================================
function showLogin() {
  $("#app-screen").hidden = true;
  $("#login-screen").hidden = false;
  $("#demo-banner").hidden = !DEMO_MODE;
  $("#demo-button").hidden = !DEMO_MODE;
  renderNet();
}
function showApp() {
  $("#login-screen").hidden = true;
  $("#app-screen").hidden = false;
  $("#demo-pill").hidden = !DEMO_MODE;
  $("#header-user").textContent = state.user
    ? "Signed in as " + state.user.username : "";
  renderNet();
  render();
}

function enterApp(user) {
  state.user = user;
  showApp();
  subscribeAll();
}

async function handleLogin(event) {
  event.preventDefault();
  const username = $("#login-username").value.trim().toLowerCase();
  const password = $("#login-password").value;
  const errorEl = $("#login-error");
  const button = $("#login-button");
  errorEl.hidden = true;
  if (!username || !password) return;

  if (DEMO_MODE) {
    localStorage.setItem("familyGroceriesDemoUser", username);
    enterApp({ uid: "demo", username });
    toast("Welcome, " + username + " (demo mode)");
    return;
  }

  button.disabled = true;
  button.textContent = "Signing in…";
  try {
    // Accept either a full email address (used as-is) or a friendly
    // username, which maps to a synthetic username@family.local email.
    const cleaned = username.replace(/\s+/g, "");
    const email = cleaned.includes("@") ? cleaned : cleaned + "@family.local";
    await fb.authMod.signInWithEmailAndPassword(fb.auth, email, password);
    // onAuthStateChanged takes it from here.
  } catch (err) {
    console.error(err);
    errorEl.textContent =
      "Sign-in failed. Check the username and password, " +
      "and that this user was created in Firebase (see README).";
    errorEl.hidden = false;
  } finally {
    button.disabled = false;
    button.textContent = "Sign in";
  }
}

async function handleLogout() {
  stopSubscriptions();
  state.user = null;
  state.products = []; state.items = []; state.history = [];
  state.budget = null;
  if (DEMO_MODE) {
    localStorage.removeItem("familyGroceriesDemoUser");
    showLogin();
  } else {
    await fb.authMod.signOut(fb.auth); // listener shows login
  }
  toast("Logged out");
}

// ============================================================
//  Monthly budget
// ============================================================
function monthSpent() {
  const now = new Date();
  return state.history
    .filter((t) => {
      const d = new Date(t.date);
      return d.getFullYear() === now.getFullYear() &&
             d.getMonth() === now.getMonth();
    })
    .reduce((sum, t) => sum + (Number(t.total) || 0), 0);
}

async function saveBudget(value) {
  // value: number > 0, or null to clear.
  state.budget = value;
  localStorage.setItem("fgBudgetLocal", value === null ? "" : String(value));
  render();
  if (DEMO_MODE) { demoStore.save(); return; }
  try {
    await fb.fsMod.updateDoc(familyDocRef(),
      { monthlyBudget: value === null ? 0 : value });
    localStorage.removeItem("fgBudgetPending");
    toast(value === null ? "Budget cleared" : "Monthly budget saved");
  } catch (err) {
    // Most likely the published Firestore rules predate budget support.
    // Keep it on this phone so it still works; it syncs once the
    // updated firestore.rules are published and the budget is re-saved.
    console.error(err);
    localStorage.setItem("fgBudgetPending",
      value === null ? "" : String(value));
    toast("Budget saved on this phone only — publish the updated " +
          "Firestore rules to share it with the family.");
  }
  render();
}

async function editBudget() {
  const entered = await amountDialog({
    title: "Monthly budget",
    message: "How much do you want to spend on groceries each month?",
    value: state.budget ? String(state.budget) : "",
    okLabel: "Save budget",
    hint: "Leave empty (or 0) to remove the budget."
  });
  if (entered === null) return;
  const n = Number(entered);
  if (entered !== "" && (!Number.isFinite(n) || n < 0)) {
    toast("Please enter a valid amount");
    return;
  }
  await saveBudget(!entered || n === 0 ? null : Math.round(n * 100) / 100);
}

function budgetCardHtml() {
  const spent = monthSpent();
  if (!state.budget) {
    return `<div class="card budget-card">
      <div class="budget-head"><span>💰 Monthly budget</span>
        <button type="button" class="btn btn-small" data-edit-budget>
          Set budget</button></div>
      <p class="hint" style="margin:4px 0 0">Spent this month:
        <strong>${money(spent)}</strong>. Set a budget to see how much
        is remaining.</p></div>`;
  }
  const remaining = state.budget - spent;
  const pct = Math.min(100, Math.round(spent / state.budget * 100));
  const over = remaining < 0;
  return `<div class="card budget-card">
    <div class="budget-head"><span>💰 Monthly budget</span>
      <button type="button" class="btn btn-small btn-ghost" data-edit-budget>
        Edit</button></div>
    <div class="budget-remaining ${over ? "over" : ""}">
      ${over ? money(-remaining) + " over budget"
             : money(remaining) + " remaining"}</div>
    <div class="progress-wrap"><div class="progress-bar ${over ? "over" : ""}"
      style="width:${pct}%"></div></div>
    <p class="hint" style="margin:6px 0 0">Spent <strong>${money(spent)}</strong>
      of ${money(state.budget)} this month (${pct}%).</p></div>`;
}

function bindBudget() {
  $$("[data-edit-budget]").forEach((b) => b.onclick = editBudget);
}

// ============================================================
//  Rendering
// ============================================================
function render() {
  if (!state.user) return;
  $$(".tab-bar button").forEach((b) =>
    b.classList.toggle("active", b.dataset.tab === state.tab));
  const open = state.items.filter((i) => !i.checked).length;
  const badge = $("#list-badge");
  badge.hidden = open === 0;
  badge.textContent = open;

  const view = $("#view");
  if (state.tab === "add") view.innerHTML = addView(), bindAdd();
  else if (state.tab === "list") view.innerHTML = listView(), bindList();
  else if (state.tab === "shop") view.innerHTML = shopView(), bindShop();
  else if (state.tab === "products") view.innerHTML = productsView(), bindProducts();
  else if (state.tab === "history") view.innerHTML = historyView(), bindHistory();
}

function optionsHtml(values, selected, labelFn = cap) {
  return values.map((v) =>
    `<option value="${esc(v)}" ${v === selected ? "selected" : ""}>${esc(labelFn(v))}</option>`
  ).join("");
}
function shops() {
  return [...new Set([...state.items, ...state.products]
    .map((x) => (x.shop || "").trim()).filter(Boolean))].sort();
}
function findProductByName(name) {
  return state.products.find((p) =>
    p.name.toLowerCase() === String(name || "").trim().toLowerCase());
}

// ---------- Add tab ----------
// Browse/search all preset products and tap to add them with their
// preset details. Searching for something that is not a product yet
// offers to create it (name prefilled) and add it in one go.
function onListItem(product) {
  return state.items.find((i) => !i.checked &&
    (i.productId === product.id ||
     i.name.toLowerCase() === product.name.toLowerCase()));
}

function addResultsHtml() {
  const q = state.addSearch.trim().toLowerCase();
  const visible = state.products.filter((prod) =>
    (state.addCategory === "all" || prod.category === state.addCategory) &&
    (!q || prod.name.toLowerCase().includes(q)));

  let html = "";
  if (!state.products.length) {
    html += `<div class="card empty"><span class="big">🥦</span>
      No products yet. Products are your saved presets — import the
      starter set, or add your own below.<br><br>
      <button type="button" class="btn btn-primary" id="add-seed-import">
        Import starter products (${(window.SEED_PRODUCTS || []).length})</button>
      </div>`;
  } else if (!visible.length) {
    html += `<div class="card empty"><span class="big">🔍</span>
      No product matches “${esc(state.addSearch.trim())}”.</div>`;
  } else {
    const groups = new Map();
    for (const prod of visible) {
      const key = prod.category || "other";
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(prod);
    }
    const ordered = [...CATEGORIES.filter((c) => groups.has(c)),
                     ...[...groups.keys()].filter((c) => !CATEGORIES.includes(c))];
    for (const cat of ordered) {
      html += `<div class="group-title">${CATEGORY_EMOJI[cat] || "🛒"} ${esc(cap(cat))}</div>`;
      for (const prod of groups.get(cat).sort(byName)) {
        const onList = onListItem(prod);
        html += `
        <div class="row">
          <button type="button" class="row-tap" data-add-preset="${esc(prod.id)}"
                  aria-label="Add ${esc(prod.name)} to list">
            <span class="emoji">${esc(prod.emoji || "🛒")}</span>
            <span class="main">
              <span class="name">${esc(prod.name)}</span>
              <span class="meta">per ${esc(prod.unit || "pcs")}
                ${Number(prod.price) > 0 ? " · " + money(prod.price) : ""}
                ${prod.shop ? " · " + esc(prod.shop) : ""}
                ${onList ? ` · <strong>on list × ${esc(onList.quantity)}</strong>` : ""}
              </span>
            </span>
          </button>
          ${onList ? `
          <div class="stepper">
            <button type="button" data-preset-dec="${esc(prod.id)}" aria-label="Less">−</button>
            <span class="qty">${esc(onList.quantity)}</span>
            <button type="button" data-preset-inc="${esc(prod.id)}" aria-label="More">+</button>
          </div>` : `
          <button type="button" class="icon-btn add-btn" data-add-preset="${esc(prod.id)}"
                  aria-label="Add ${esc(prod.name)} to list">➕</button>`}
        </div>`;
      }
    }
  }

  // Searched for something that is not a product yet? Offer to add it.
  const term = state.addSearch.trim();
  if (term && !findProductByName(term)) {
    html += `<div class="card new-product-offer">
      <p style="margin:0 0 10px">“<strong>${esc(term)}</strong>” is not in
        your products yet. Add it as a new product?</p>
      <button type="button" class="btn btn-primary btn-block" style="margin:0"
        data-add-new="${esc(term)}">➕ Add “${esc(term)}” as new product</button>
    </div>`;
  }
  return html;
}

function newProductFormHtml() {
  return `
    <form id="new-product-form" class="card form-grid">
      <div class="section-label" style="margin:0">New product</div>
      <label class="field">Name
        <input id="new-name" required placeholder="e.g. Coconut milk"
               value="${esc(state.newProductName)}" autocomplete="off">
      </label>
      <div class="form-row-3">
        <label class="field">Quantity
          <input id="new-qty" type="number" min="0" step="any" value="1">
        </label>
        <label class="field">Unit
          <select id="new-unit">${optionsHtml(UNITS, "pcs", (u) => u)}</select>
        </label>
        <label class="field">Emoji
          <input id="new-emoji" maxlength="4" placeholder="🛒">
        </label>
      </div>
      <div class="form-row">
        <label class="field">Category
          <select id="new-category">${optionsHtml(CATEGORIES, "other")}</select>
        </label>
        <label class="field">Price each (optional)
          <input id="new-price" type="number" min="0" step="any" placeholder="0.00">
        </label>
      </div>
      <button class="btn btn-primary btn-block" type="submit">
        Save product &amp; add to list</button>
      <button class="btn btn-ghost btn-block" type="button" id="new-cancel">
        Cancel</button>
      <p class="hint">It is saved to Products, so next time it is one tap
        away. Price is optional — leave it empty if you don't know it.</p>
    </form>`;
}

function editItemFormHtml(editing) {
  const pre = editing;
  return `
    <form id="add-form" class="card form-grid">
      <label class="field">Product
        <input id="add-name" required value="${esc(pre.name || "")}"
               autocomplete="off">
      </label>
      <div class="form-row-3">
        <label class="field">Quantity
          <input id="add-qty" type="number" min="0" step="any" required
                 value="${esc(pre.quantity ?? 1)}">
        </label>
        <label class="field">Unit
          <select id="add-unit">${optionsHtml(UNITS, pre.unit || "pcs", (u) => u)}</select>
        </label>
        <label class="field">Emoji
          <input id="add-emoji" maxlength="4" value="${esc(pre.emoji || "")}"
                 placeholder="🛒">
        </label>
      </div>
      <div class="form-row">
        <label class="field">Category
          <select id="add-category">${optionsHtml(CATEGORIES, pre.category || "other")}</select>
        </label>
        <label class="field">Shop
          <input id="add-shop" placeholder="Any shop"
                 value="${esc(pre.shop || "")}" autocomplete="off">
        </label>
      </div>
      <div class="form-row">
        <label class="field">Price each (optional)
          <input id="add-price" type="number" min="0" step="any"
                 placeholder="0.00" value="${esc(pre.price ?? "")}">
        </label>
        <label class="field">Note (optional)
          <input id="add-note" placeholder="e.g. low fat"
                 value="${esc(pre.note || "")}">
        </label>
      </div>
      <button class="btn btn-primary btn-block" type="submit">Save changes</button>
      <button class="btn btn-ghost btn-block" type="button" id="add-cancel">
        Cancel editing</button>
    </form>`;
}

function addView() {
  const editing = state.items.find((i) => i.id === state.editingItemId);
  if (editing) return `<h2>Edit item</h2>` + editItemFormHtml(editing);
  return `
    <h2>Add to list</h2>
    <div class="card form-grid">
      <label class="field">Search products
        <input id="add-search" placeholder="Search, or type a new item…"
               value="${esc(state.addSearch)}" autocomplete="off">
      </label>
      <div class="chips" id="add-cats">
        ${["all", ...CATEGORIES].map((c) => `
          <button type="button" class="chip ${state.addCategory === c ? "selected" : ""}"
            data-add-cat="${esc(c)}">${c === "all" ? "All" : esc(cap(c))}</button>`).join("")}
      </div>
      <p class="hint" style="margin:0">Tap a product to add it with its
        preset details. Tap again (or use +) for more.</p>
    </div>
    ${state.showNewProduct ? newProductFormHtml() : ""}
    <div id="add-results">${addResultsHtml()}</div>
    ${state.showNewProduct ? "" : `
    <button type="button" class="btn btn-ghost btn-block" id="add-new-btn">
      ➕ New product not in the list</button>`}`;
}

// Tap-to-add using the preset; if already on the list, quantity goes up.
async function addPreset(product, delta = 1) {
  const existing = onListItem(product);
  if (existing) {
    const qty = Math.round(((Number(existing.quantity) || 0) + delta) * 100) / 100;
    if (qty <= 0) {
      await deleteDocById("items", existing.id);
      toast(product.name + " removed from list");
    } else {
      await updateDocById("items", existing.id, { quantity: qty });
      toast(product.name + " × " + qty + " on list");
    }
    return;
  }
  if (delta < 0) return;
  await addItem({
    productId: product.id, name: product.name,
    emoji: product.emoji || "🛒", category: product.category || "other",
    quantity: 1, unit: product.unit || "pcs", shop: product.shop || "",
    price: product.price ?? "", note: ""
  });
  toast(product.name + " added to list");
}

function bindAddResults() {
  const refresh = () => {
    const box = $("#add-results");
    if (box) { box.innerHTML = addResultsHtml(); bindAddResults(); }
  };
  $$("[data-add-preset]").forEach((b) => b.onclick = async () => {
    const prod = state.products.find((x) => x.id === b.dataset.addPreset);
    if (!prod) return;
    try { await addPreset(prod, 1); refresh(); }
    catch (err) { console.error(err); toast("Could not add — try again."); }
  });
  $$("[data-preset-inc]").forEach((b) => b.onclick = async () => {
    const prod = state.products.find((x) => x.id === b.dataset.presetInc);
    if (prod) { await addPreset(prod, 1); refresh(); }
  });
  $$("[data-preset-dec]").forEach((b) => b.onclick = async () => {
    const prod = state.products.find((x) => x.id === b.dataset.presetDec);
    if (prod) { await addPreset(prod, -1); refresh(); }
  });
  $$("[data-add-new]").forEach((b) => b.onclick = () => {
    state.newProductName = b.dataset.addNew;
    state.showNewProduct = true;
    render();
    const name = $("#new-name");
    if (name) { name.focus(); name.scrollIntoView({ behavior: "smooth", block: "center" }); }
  });
  const seed = $("#add-seed-import");
  if (seed) seed.onclick = async () => { await importSeed(); refresh(); };
}

function bindAdd() {
  const editing = state.items.find((i) => i.id === state.editingItemId);
  if (editing) {
    $("#add-cancel").addEventListener("click", () => {
      state.editingItemId = null; state.tab = "list"; render();
    });
    $("#add-form").addEventListener("submit", async (event) => {
      event.preventDefault();
      const data = {
        name: $("#add-name").value.trim(),
        quantity: Math.max(0, Number($("#add-qty").value) || 1),
        unit: $("#add-unit").value,
        emoji: $("#add-emoji").value.trim() ||
          CATEGORY_EMOJI[$("#add-category").value] || "🛒",
        category: $("#add-category").value,
        shop: $("#add-shop").value.trim(),
        price: $("#add-price").value === "" ? "" : Number($("#add-price").value),
        note: $("#add-note").value.trim()
      };
      if (!data.name) return;
      try {
        await updateDocById("items", state.editingItemId, data);
        state.editingItemId = null;
        toast("Item updated");
        state.tab = "list";
        render();
      } catch (err) {
        console.error(err);
        toast("Could not save — are you a family member in Firestore?");
      }
    });
    return;
  }

  const search = $("#add-search");
  search.addEventListener("input", () => {
    state.addSearch = search.value;
    // Refresh only the results so the search box keeps focus/keyboard.
    const box = $("#add-results");
    if (box) { box.innerHTML = addResultsHtml(); bindAddResults(); }
  });
  $$("[data-add-cat]").forEach((chip) => chip.onclick = () => {
    state.addCategory = chip.dataset.addCat;
    $$("[data-add-cat]").forEach((c) =>
      c.classList.toggle("selected", c === chip));
    const box = $("#add-results");
    if (box) { box.innerHTML = addResultsHtml(); bindAddResults(); }
  });

  const newBtn = $("#add-new-btn");
  if (newBtn) newBtn.onclick = () => {
    state.newProductName = state.addSearch.trim();
    state.showNewProduct = true;
    render();
    const name = $("#new-name");
    if (name) name.focus();
  };

  const newForm = $("#new-product-form");
  if (newForm) {
    $("#new-cancel").onclick = () => { state.showNewProduct = false; render(); };
    newForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      const name = $("#new-name").value.trim();
      if (!name) return;
      const category = $("#new-category").value;
      const data = {
        name,
        emoji: $("#new-emoji").value.trim() || CATEGORY_EMOJI[category] || "🛒",
        category,
        unit: $("#new-unit").value,
        shop: "",
        price: $("#new-price").value === "" ? "" : Number($("#new-price").value),
        quantity: Math.max(0, Number($("#new-qty").value) || 1)
      };
      try {
        // addItem saves it to the Products catalogue (or reuses the
        // existing preset) and puts it on the list.
        const existing = findProductByName(name);
        if (existing && onListItem(existing)) {
          await addPreset(existing, data.quantity);
        } else {
          await addItem({ ...data, note: "" });
          toast(name + " saved to Products and added to list");
        }
        state.showNewProduct = false;
        state.newProductName = "";
        state.addSearch = "";
        render();
      } catch (err) {
        console.error(err);
        toast("Could not save — are you a family member in Firestore?");
      }
    });
  }

  bindAddResults();
}

async function addItem(data) {
  // Reuse the catalogue product, or create it on first use.
  let product = data.productId
    ? state.products.find((p) => p.id === data.productId)
    : findProductByName(data.name);
  if (!product) {
    product = await createDoc("products", {
      name: data.name, emoji: data.emoji, category: data.category,
      unit: data.unit, shop: data.shop || "",
      price: data.price ?? "", boughtCount: 0
    });
  }
  return createDoc("items", {
    productId: product.id, name: data.name, emoji: data.emoji,
    category: data.category, quantity: data.quantity, unit: data.unit,
    shop: data.shop || "", price: data.price ?? "", note: data.note || "",
    checked: false, createdAt: Date.now(),
    createdBy: state.user ? state.user.username : ""
  });
}

// ---------- List tab ----------
function listView() {
  if (!state.items.length) {
    return `<h2>Shopping list</h2>` + budgetCardHtml() + `
      <div class="card empty"><span class="big">🧺</span>
        Your list is empty.<br>Add something from the Add tab.</div>`;
  }
  const groups = new Map();
  for (const item of state.items) {
    const key = (item.shop || "").trim() || "Any shop";
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(item);
  }
  const total = state.items.reduce((sum, i) => sum + itemTotal(i), 0);
  const priced = state.items.some((i) => Number(i.price) > 0);

  let html = `<h2>Shopping list</h2>` + budgetCardHtml();
  for (const [shop, items] of [...groups.entries()].sort()) {
    html += `<div class="group-title">🏪 ${esc(shop)}</div>`;
    for (const i of items) {
      html += `
      <div class="row ${i.checked ? "done" : ""}">
        <div class="emoji">${esc(i.emoji || "🛒")}</div>
        <div class="main">
          <div class="name">${esc(i.name)}</div>
          <div class="meta">
            ${esc(cap(i.category || "other"))}
            ${i.note ? " · " + esc(i.note) : ""}
            ${Number(i.price) > 0 ? ` · ${money(i.price)} each` : ""}
            ${i.createdBy ? " · added by " + esc(i.createdBy) : ""}
          </div>
        </div>
        <div class="stepper">
          <button type="button" data-dec="${esc(i.id)}" aria-label="Less">−</button>
          <span class="qty">${esc(i.quantity)} ${esc(i.unit || "")}</span>
          <button type="button" data-inc="${esc(i.id)}" aria-label="More">+</button>
        </div>
        <div class="row-actions">
          <button type="button" class="icon-btn" data-edit="${esc(i.id)}"
                  aria-label="Edit">✏️</button>
          <button type="button" class="icon-btn" data-remove="${esc(i.id)}"
                  aria-label="Remove">🗑️</button>
        </div>
      </div>`;
    }
  }
  if (priced) {
    html += `<div class="total-bar"><span>Estimated total</span>
      <span class="amount">${money(total)}</span></div>`;
  }
  html += `<p class="hint">Prices are optional — the total only counts
    items with a price.</p>`;
  return html;
}

function bindList() {
  bindBudget();
  const step = async (id, delta) => {
    const item = state.items.find((i) => i.id === id);
    if (!item) return;
    const qty = Math.round(((Number(item.quantity) || 0) + delta) * 100) / 100;
    if (qty <= 0) {
      if (await confirmDialog(`Remove ${item.name} from the list?`, "Remove"))
        await deleteDocById("items", id);
      return;
    }
    await updateDocById("items", id, { quantity: qty });
  };
  $$("[data-inc]").forEach((b) => b.onclick = () => step(b.dataset.inc, 1));
  $$("[data-dec]").forEach((b) => b.onclick = () => step(b.dataset.dec, -1));
  $$("[data-edit]").forEach((b) => b.onclick = () => {
    state.editingItemId = b.dataset.edit;
    state.tab = "add";
    render();
  });
  $$("[data-remove]").forEach((b) => b.onclick = async () => {
    const item = state.items.find((i) => i.id === b.dataset.remove);
    if (item && await confirmDialog(
      `Remove ${item.name} from the list?`, "Remove")) {
      await deleteDocById("items", item.id);
      toast(item.name + " removed");
    }
  });
}

// ---------- Shop tab ----------
function shopView() {
  if (!state.items.length) {
    return `<h2>Shop</h2>` + budgetCardHtml() + `
      <div class="card empty"><span class="big">🛒</span>
        Nothing to buy yet.<br>Add items first, then check them off here.</div>`;
  }
  const done = state.items.filter((i) => i.checked);
  const pct = Math.round(done.length / state.items.length * 100);
  const basket = done.reduce((sum, i) => sum + itemTotal(i), 0);

  // Group under category headings, in a sensible shop order.
  const groups = new Map();
  for (const item of state.items) {
    const key = (item.category || "other").toLowerCase();
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(item);
  }
  const orderedCats = [...CATEGORIES.filter((c) => groups.has(c)),
                       ...[...groups.keys()].filter((c) => !CATEGORIES.includes(c))];

  let html = `<h2>Shop</h2>` + budgetCardHtml() + `
    <div class="card">
      <p class="progress-text">${done.length} of ${state.items.length} in the basket (${pct}%)</p>
      <div class="progress-wrap"><div class="progress-bar" style="width:${pct}%"></div></div>
      ${basket > 0 ? `<p class="hint">Priced items in basket: <strong>${money(basket)}</strong>
        (prices are optional — you'll confirm the real total at the end)</p>` : ""}
    </div>`;

  for (const cat of orderedCats) {
    const items = groups.get(cat).sort((a, b) =>
      Number(a.checked) - Number(b.checked) || byName(a, b));
    const catDone = items.filter((i) => i.checked).length;
    html += `<div class="group-title">${CATEGORY_EMOJI[cat] || "🛒"} ${esc(cap(cat))}
      <span class="group-count">${catDone}/${items.length}</span></div>`;
    for (const i of items) {
      html += `
      <div class="row shop-row ${i.checked ? "done" : ""}" data-toggle="${esc(i.id)}"
           role="button" tabindex="0" aria-pressed="${i.checked}">
        <div class="check">${i.checked ? "✓" : ""}</div>
        <div class="emoji">${esc(i.emoji || "🛒")}</div>
        <div class="main">
          <div class="name">${esc(i.name)}</div>
          <div class="meta">${esc(i.quantity)} ${esc(i.unit || "")}
            ${Number(i.price) > 0
              ? ` · ${money(i.price)} each = ${money(itemTotal(i))}` : ""}
            ${i.shop ? " · " + esc(i.shop) : ""}
            ${i.note ? " · " + esc(i.note) : ""}</div>
        </div>
      </div>`;
    }
  }

  html += `
    <button id="finish-shopping" class="btn btn-primary btn-block" type="button"
      ${done.length ? "" : "disabled"}>
      Finish shopping (${done.length} item${done.length === 1 ? "" : "s"})
    </button>
    <p class="hint">Tap a row to check it off. Finishing asks for the total
      you paid, then moves checked items to History; unchecked items stay
      on the list.</p>`;
  return html;
}

function bindShop() {
  bindBudget();
  const toggle = async (id) => {
    const item = state.items.find((i) => i.id === id);
    if (item) await updateDocById("items", id, { checked: !item.checked });
  };
  $$("[data-toggle]").forEach((row) => {
    row.addEventListener("click", () => toggle(row.dataset.toggle));
    row.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault(); toggle(row.dataset.toggle);
      }
    });
  });
  const finish = $("#finish-shopping");
  if (finish) finish.addEventListener("click", finishShopping);
}

async function finishShopping() {
  const done = state.items.filter((i) => i.checked);
  if (!done.length) return;

  // Prices per item are optional. Before completing, ask what was
  // actually paid in total — prefilled with the sum of priced items,
  // editable, and skippable (empty = use the priced sum).
  const pricedSum = Math.round(
    done.reduce((sum, i) => sum + itemTotal(i), 0) * 100) / 100;
  const entered = await amountDialog({
    title: "Finish shopping",
    message: `${done.length} checked item(s) will move to History. ` +
      "What was the total you paid?",
    value: pricedSum > 0 ? String(pricedSum) : "",
    okLabel: "Complete shopping",
    hint: pricedSum > 0
      ? `Prefilled from item prices (${money(pricedSum)}). Change it to ` +
        "the bill total, or clear it to use the priced sum."
      : "Optional — leave empty if you don't want to record a total. " +
        "It counts towards your monthly budget."
  });
  if (entered === null) return; // cancelled — nothing changes
  let total = pricedSum;
  if (entered !== "") {
    const n = Number(entered);
    if (!Number.isFinite(n) || n < 0) {
      toast("Please enter a valid total");
      return;
    }
    total = Math.round(n * 100) / 100;
  }

  const trip = {
    date: Date.now(),
    total,
    itemsTotal: pricedSum,
    boughtBy: state.user ? state.user.username : "",
    items: done.map((i) => ({
      productId: i.productId || "", name: i.name, emoji: i.emoji || "🛒",
      category: i.category || "other", quantity: i.quantity,
      unit: i.unit || "pcs", shop: i.shop || "",
      price: i.price ?? "", note: i.note || ""
    }))
  };

  const remainingAfter = state.budget
    ? state.budget - monthSpent() - total : null;
  try {
    if (DEMO_MODE) {
      state.history.unshift({ id: uid(), ...trip });
      state.items = state.items.filter((i) => !i.checked);
      for (const i of done) bumpBoughtCount(i, false);
      demoStore.save();
    } else {
      const { writeBatch, increment } = fb.fsMod;
      const batch = writeBatch(fb.db);
      batch.set(docRef("history", uid()), trip);
      for (const i of done) {
        batch.delete(docRef("items", i.id));
        if (i.productId) {
          batch.update(docRef("products", i.productId),
            { boughtCount: increment(1) });
        }
      }
      await batch.commit();
    }
    if (state.budget) {
      const remaining = remainingAfter;
      toast(remaining >= 0
        ? `Saved 🎉 ${money(remaining)} budget remaining this month`
        : `Saved 🎉 ${money(-remaining)} over budget this month`);
    } else {
      toast("Shopping saved to History 🎉");
    }
    state.tab = "history";
    render();
  } catch (err) {
    console.error(err);
    toast("Could not finish — check your connection and try again.");
  }
}

function bumpBoughtCount(item, save = true) {
  const p = state.products.find((x) => x.id === item.productId) ||
            findProductByName(item.name);
  if (p) p.boughtCount = (p.boughtCount || 0) + 1;
  if (save && DEMO_MODE) demoStore.save();
}

// ---------- Products tab ----------
function productsView() {
  const editing = state.products.find((p) => p.id === state.editingProductId);
  const q = state.productSearch.trim().toLowerCase();
  const visible = state.products.filter((p) =>
    (state.productCategory === "all" || p.category === state.productCategory) &&
    (!q || p.name.toLowerCase().includes(q)));

  const groups = new Map();
  for (const p of visible) {
    const key = p.category || "other";
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(p);
  }

  return `<h2>Products</h2>
    <p class="hint" style="margin:0 2px 12px">Products are your saved
      presets — name, category, unit and usual price. In the Add tab you
      tap a product and it goes on the list with these details, so you
      never type the same item twice. Prices are always optional.</p>
    <form id="product-form" class="card form-grid">
      <div class="section-label" style="margin:0">
        ${editing ? "Edit product" : "New product"}</div>
      <div class="form-row-3">
        <label class="field">Name
          <input id="prod-name" required placeholder="e.g. Milk"
                 value="${esc(editing?.name || "")}"></label>
        <label class="field">Emoji
          <input id="prod-emoji" maxlength="4" placeholder="🥛"
                 value="${esc(editing?.emoji || "")}"></label>
        <label class="field">Unit
          <select id="prod-unit">${optionsHtml(UNITS, editing?.unit || "pcs", (u) => u)}</select></label>
      </div>
      <div class="form-row">
        <label class="field">Category
          <select id="prod-category">${optionsHtml(CATEGORIES, editing?.category || "other")}</select></label>
        <label class="field">Usual shop (optional)
          <input id="prod-shop" value="${esc(editing?.shop || "")}"></label>
      </div>
      <label class="field">Usual price (optional)
        <input id="prod-price" type="number" min="0" step="any"
               value="${esc(editing?.price ?? "")}"></label>
      <button class="btn btn-primary btn-block" type="submit">
        ${editing ? "Save product" : "Add product"}</button>
      ${editing ? `<button class="btn btn-ghost btn-block" type="button"
        id="prod-cancel">Cancel editing</button>` : ""}
    </form>

    <div class="card form-grid">
      <label class="field">Search products
        <input id="prod-search" placeholder="Type to filter…"
               value="${esc(state.productSearch)}" autocomplete="off"></label>
      <div class="chips">
        ${["all", ...CATEGORIES].map((c) => `
          <button type="button" class="chip ${state.productCategory === c ? "selected" : ""}"
            data-cat="${esc(c)}">${c === "all" ? "All" : esc(cap(c))}</button>`).join("")}
      </div>
      <button id="seed-import" class="btn btn-ghost btn-block" type="button">
        Import starter products (${(window.SEED_PRODUCTS || []).length} common staples)
      </button>
    </div>

    ${visible.length === 0 ? `<div class="card empty">
      <span class="big">🥦</span>No products match.<br>
      Add one above or import the starter set.</div>` : ""}
    ${CATEGORIES.filter((c) => groups.has(c)).map((cat) => `
      <div class="group-title">${CATEGORY_EMOJI[cat] || "🛒"} ${esc(cap(cat))}</div>
      ${groups.get(cat).sort(byName).map((p) => `
        <div class="row">
          <div class="emoji">${esc(p.emoji || "🛒")}</div>
          <div class="main">
            <div class="name">${esc(p.name)}</div>
            <div class="meta">per ${esc(p.unit || "pcs")}
              ${p.shop ? " · " + esc(p.shop) : ""}
              ${Number(p.price) > 0 ? " · " + money(p.price) : ""}
              ${p.boughtCount ? ` · bought ${p.boughtCount}×` : ""}</div>
          </div>
          <div class="row-actions">
            <button type="button" class="icon-btn" data-add-prod="${esc(p.id)}"
                    aria-label="Add to list" title="Add to list">➕</button>
            <button type="button" class="icon-btn" data-edit-prod="${esc(p.id)}"
                    aria-label="Edit product">✏️</button>
            <button type="button" class="icon-btn" data-del-prod="${esc(p.id)}"
                    aria-label="Delete product">🗑️</button>
          </div>
        </div>`).join("")}`).join("")}`;
}

function bindProducts() {
  $("#product-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const data = {
      name: $("#prod-name").value.trim(),
      emoji: $("#prod-emoji").value.trim() ||
        CATEGORY_EMOJI[$("#prod-category").value] || "🛒",
      unit: $("#prod-unit").value,
      category: $("#prod-category").value,
      shop: $("#prod-shop").value.trim(),
      price: $("#prod-price").value === "" ? "" : Number($("#prod-price").value)
    };
    if (!data.name) return;
    try {
      if (state.editingProductId) {
        await updateDocById("products", state.editingProductId, data);
        state.editingProductId = null;
        toast("Product updated");
      } else {
        if (findProductByName(data.name)) {
          toast("That product already exists");
          return;
        }
        await createDoc("products", { ...data, boughtCount: 0 });
        toast(data.name + " added to Products");
      }
      render();
    } catch (err) { console.error(err); toast("Could not save product."); }
  });

  const cancel = $("#prod-cancel");
  if (cancel) cancel.onclick = () => { state.editingProductId = null; render(); };

  const search = $("#prod-search");
  search.addEventListener("input", () => {
    state.productSearch = search.value;
    const pos = search.selectionStart;
    render();
    const again = $("#prod-search");
    again.focus();
    again.setSelectionRange(pos, pos);
  });

  $$("[data-cat]").forEach((chip) => chip.onclick = () => {
    state.productCategory = chip.dataset.cat;
    render();
  });

  $("#seed-import").onclick = importSeed;

  $$("[data-add-prod]").forEach((b) => b.onclick = async () => {
    const p = state.products.find((x) => x.id === b.dataset.addProd);
    if (!p) return;
    await addItem({
      productId: p.id, name: p.name, emoji: p.emoji || "🛒",
      category: p.category || "other", quantity: 1, unit: p.unit || "pcs",
      shop: p.shop || "", price: p.price ?? "", note: ""
    });
    toast(p.name + " added to list");
  });
  $$("[data-edit-prod]").forEach((b) => b.onclick = () => {
    state.editingProductId = b.dataset.editProd;
    render();
    window.scrollTo({ top: 0, behavior: "smooth" });
  });
  $$("[data-del-prod]").forEach((b) => b.onclick = async () => {
    const p = state.products.find((x) => x.id === b.dataset.delProd);
    if (p && await confirmDialog(
      `Delete product “${p.name}”? Items already on the list stay.`, "Delete")) {
      await deleteDocById("products", p.id);
      toast(p.name + " deleted");
    }
  });
}

async function importSeed() {
  const seed = window.SEED_PRODUCTS || [];
  const existing = new Set(state.products.map((p) => p.name.toLowerCase()));
  const fresh = seed.filter((p) => !existing.has(p.name.toLowerCase()));
  if (!fresh.length) { toast("Starter products are already imported"); return; }
  try {
    if (DEMO_MODE) {
      for (const p of fresh)
        state.products.push({ id: uid(), shop: "", price: "", boughtCount: 0, ...p });
      demoStore.save();
    } else {
      const batch = fb.fsMod.writeBatch(fb.db);
      for (const p of fresh) {
        batch.set(docRef("products", uid()),
          { shop: "", price: "", boughtCount: 0, ...p });
      }
      await batch.commit();
    }
    toast(fresh.length + " starter products imported");
    render();
  } catch (err) { console.error(err); toast("Import failed — try again."); }
}

// ---------- History tab ----------
function historyView() {
  if (!state.history.length) {
    return `<h2>History</h2>` + budgetCardHtml() + `
      <div class="card empty"><span class="big">🧾</span>
        No shopping trips yet.<br>
        Finish a trip in the Shop tab and it will appear here.</div>`;
  }
  return `<h2>History</h2>` + budgetCardHtml() + `
    ${state.history.map((trip) => {
      const d = new Date(trip.date);
      const label = d.toLocaleDateString(undefined,
        { weekday: "short", day: "numeric", month: "short", year: "numeric" }) +
        " · " + d.toLocaleTimeString(undefined,
          { hour: "numeric", minute: "2-digit" });
      return `<div class="card">
        <div class="trip-head">
          <span class="date">${esc(label)}</span>
          <span class="total">${Number(trip.total) > 0 ? money(trip.total) : ""}</span>
        </div>
        ${trip.boughtBy ? `<div class="meta" style="color:var(--muted);font-size:.86rem">
          Bought by ${esc(trip.boughtBy)}</div>` : ""}
        <div class="trip-items">
          ${(trip.items || []).map((i) =>
            `${esc(i.emoji || "🛒")} ${esc(i.name)} × ${esc(i.quantity)} ${esc(i.unit || "")}` +
            (Number(i.price) > 0 ? ` — ${money(itemTotal(i))}` : "")
          ).join("<br>")}
        </div>
        <div style="display:flex;gap:8px">
          <button type="button" class="btn btn-small" data-buy-again="${esc(trip.id)}">
            🔁 Buy again</button>
          <button type="button" class="btn btn-small btn-ghost" data-del-trip="${esc(trip.id)}">
            Delete trip</button>
        </div>
      </div>`;
    }).join("")}`;
}

function bindHistory() {
  bindBudget();
  $$("[data-buy-again]").forEach((b) => b.onclick = async () => {
    const trip = state.history.find((t) => t.id === b.dataset.buyAgain);
    if (!trip) return;
    for (const i of trip.items || []) {
      await addItem({
        productId: i.productId || "", name: i.name, emoji: i.emoji,
        category: i.category, quantity: i.quantity, unit: i.unit,
        shop: i.shop || "", price: i.price ?? "", note: i.note || ""
      });
    }
    toast("Trip items added back to your list");
    state.tab = "list";
    render();
  });
  $$("[data-del-trip]").forEach((b) => b.onclick = async () => {
    if (await confirmDialog("Delete this trip from History?", "Delete")) {
      await deleteDocById("history", b.dataset.delTrip);
      toast("Trip deleted");
    }
  });
}

// ============================================================
//  Boot
// ============================================================
async function boot() {
  renderNet();
  $("#login-form").addEventListener("submit", handleLogin);
  $("#demo-button").addEventListener("click", () => {
    localStorage.setItem("familyGroceriesDemoUser", "demo");
    enterApp({ uid: "demo", username: "demo" });
  });
  $("#logout-button").addEventListener("click", handleLogout);
  $$(".tab-bar button").forEach((b) => b.addEventListener("click", () => {
    state.tab = b.dataset.tab;
    if (state.tab !== "add") state.editingItemId = null;
    render();
    window.scrollTo({ top: 0 });
  }));

  if ("serviceWorker" in navigator &&
      (location.protocol === "https:" || location.hostname === "localhost")) {
    navigator.serviceWorker.register("sw.js").catch((e) =>
      console.warn("Service worker registration failed", e));
  }

  if (DEMO_MODE) {
    const saved = localStorage.getItem("familyGroceriesDemoUser");
    if (saved) enterApp({ uid: "demo", username: saved });
    else showLogin();
    return;
  }

  showLogin();
  try {
    await initFirebase();
    // Persistent session: returning users go straight to the list.
    fb.authMod.onAuthStateChanged(fb.auth, (user) => {
      if (user) {
        const username = (user.email || "").split("@")[0] || "family";
        if (!state.user || state.user.uid !== user.uid) {
          enterApp({ uid: user.uid, username });
        }
      } else {
        stopSubscriptions();
        state.user = null;
        showLogin();
      }
    });
  } catch (err) {
    console.error(err);
    const errorEl = $("#login-error");
    errorEl.textContent =
      "Could not reach Firebase. Check config.js and your connection.";
    errorEl.hidden = false;
  }
}

boot();

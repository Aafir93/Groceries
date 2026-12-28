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

const DEFAULT_CATEGORIES = ["produce", "dairy", "meat", "bakery", "pantry",
  "frozen", "drinks", "household", "personal care", "other"];
const CATEGORY_EMOJI = {
  produce: "🥦", dairy: "🥛", meat: "🍗", bakery: "🍞", pantry: "🥫",
  frozen: "🧊", drinks: "🧃", household: "🧺",
  "personal care": "🧴", other: "🛒"
};
const UNITS = ["pcs", "kg", "g", "L", "ml", "pack", "box",
  "bottle", "can", "bag", "dozen"];

const state = {
  section: "groceries",    // "groceries" | "dineout" (top-level switcher)
  tab: "list",
  user: null,              // { uid, username }
  products: [],
  items: [],
  history: [],
  dineout: [],
  categories: null,        // [{name, emoji}] custom list, or null = defaults
  expandedItemId: null,    // list row with inline details open
  expandedProductId: null, // product row with inline details open
  expandedDineoutId: null, // dine-out row with inline details open
  productSearch: "",
  productCategory: "all",
  budget: null,            // monthly budget (number) or null = not set
  addSearch: "",
  addCategory: "all",
  showNewProduct: false,
  newProductName: ""
};
let inlineEditing = false; // an in-place editor is open; hold re-renders
let renderPending = false;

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
    return { products: [], items: [], history: [], dineout: [],
             categories: null, budget: null };
  },
  save() {
    localStorage.setItem(this.key, JSON.stringify({
      products: state.products, items: state.items, history: state.history,
      dineout: state.dineout, categories: state.categories,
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
    state.dineout = data.dineout || [];
    state.categories = data.categories || null;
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
    // Custom category list lives on the family doc too; a pending
    // on-phone copy (old rules) wins until it can sync.
    const pendingCats = localStorage.getItem("fgCategoriesPending");
    if (pendingCats !== null) {
      try { state.categories = JSON.parse(pendingCats); } catch (e) {}
    } else if (Array.isArray(data.categories)) {
      state.categories = data.categories;
    }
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
  watch("dineout", "dineout", (a, b) => (b.date || 0) - (a.date || 0));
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
  state.dineout = []; state.categories = null;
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
//  Categories — names are the family's choice, not fixed.
//  Stored as [{name, emoji}] on the family document (demo: in the
//  localStorage blob) so empty categories survive too. Documents
//  keep a lowercase category key; renaming rewrites that key on
//  every product, list item and history trip that uses it.
// ============================================================
const catKey = (name) => String(name || "other").trim().toLowerCase();

function allCategories() {
  const list = [];
  const seen = new Set();
  const push = (name, emoji) => {
    const key = catKey(name);
    if (!key || seen.has(key)) return;
    seen.add(key);
    list.push({ key, name: String(name).trim(),
                emoji: emoji || CATEGORY_EMOJI[key] || "🛒" });
  };
  if (Array.isArray(state.categories) && state.categories.length) {
    for (const c of state.categories) {
      if (typeof c === "string") push(c);
      else if (c && c.name) push(c.name, c.emoji);
    }
  } else {
    for (const c of DEFAULT_CATEGORIES) push(cap(c), CATEGORY_EMOJI[c]);
  }
  // Categories found on data but not in the list still show up.
  for (const x of [...state.products, ...state.items]) {
    if (x.category) push(cap(x.category), CATEGORY_EMOJI[catKey(x.category)]);
  }
  return list;
}
const categoryKeys = () => allCategories().map((c) => c.key);
function categoryLabel(key) {
  const found = allCategories().find((c) => c.key === catKey(key));
  return found ? found.name : cap(key || "other");
}
function categoryEmoji(key) {
  const found = allCategories().find((c) => c.key === catKey(key));
  return found ? found.emoji : (CATEGORY_EMOJI[catKey(key)] || "🛒");
}
// Category <select> options: value = key, label = family's name.
function categoryOptionsHtml(selected) {
  return allCategories().map((c) =>
    `<option value="${esc(c.key)}" ${c.key === catKey(selected) ? "selected" : ""}>${esc(c.emoji)} ${esc(c.name)}</option>`
  ).join("");
}
// Group heading with an inline rename pencil.
function groupTitleHtml(key, extra = "") {
  return `<div class="group-title">${esc(categoryEmoji(key))}
    <span class="group-name" data-rename-cat="${esc(key)}"
      title="Tap to rename this category">${esc(categoryLabel(key))}</span>
    <button type="button" class="rename-btn" data-rename-cat="${esc(key)}"
      aria-label="Rename category ${esc(categoryLabel(key))}">✏️</button>${extra}</div>`;
}

async function saveCategories(list) {
  state.categories = list;
  render();
  if (DEMO_MODE) { demoStore.save(); return true; }
  try {
    await fb.fsMod.updateDoc(familyDocRef(), { categories: list });
    localStorage.removeItem("fgCategoriesPending");
    return true;
  } catch (err) {
    // Old published rules don't allow the categories field yet.
    console.error(err);
    localStorage.setItem("fgCategoriesPending", JSON.stringify(list));
    toast("Category saved on this phone only — publish the updated " +
          "Firestore rules to share it with the family.");
    return false;
  }
}

async function addCategory(name, emoji) {
  const clean = String(name || "").trim();
  if (!clean) return;
  if (allCategories().some((c) => c.key === catKey(clean))) {
    toast("That category already exists");
    return;
  }
  const list = allCategories().map((c) => ({ name: c.name, emoji: c.emoji }));
  list.push({ name: clean, emoji: (emoji || "").trim() || "🛒" });
  await saveCategories(list);
  toast("Category “" + clean + "” added");
  render();
}

// Rename everywhere: category list + products + items + history trips.
async function renameCategory(oldKey, newName) {
  const clean = String(newName || "").trim();
  const from = catKey(oldKey);
  const to = catKey(clean);
  if (!clean || to === from) { render(); return; }
  const merging = allCategories().some((c) => c.key === to);
  const list = [];
  for (const c of allCategories()) {
    if (c.key === from) {
      if (!merging) list.push({ name: clean, emoji: c.emoji });
    } else {
      list.push({ name: c.name, emoji: c.emoji });
    }
  }
  if (state.addCategory === from) state.addCategory = to;
  if (state.productCategory === from) state.productCategory = to;

  if (DEMO_MODE) {
    for (const prod of state.products)
      if (catKey(prod.category) === from) prod.category = to;
    for (const item of state.items)
      if (catKey(item.category) === from) item.category = to;
    for (const trip of state.history)
      for (const i of trip.items || [])
        if (catKey(i.category) === from) i.category = to;
    state.categories = list;
    demoStore.save();
    render();
    toast("Category renamed to “" + clean + "”");
    return;
  }
  try {
    const updates = [];
    for (const prod of state.products)
      if (catKey(prod.category) === from)
        updates.push(["products", prod.id, { category: to }]);
    for (const item of state.items)
      if (catKey(item.category) === from)
        updates.push(["items", item.id, { category: to }]);
    for (const trip of state.history) {
      if ((trip.items || []).some((i) => catKey(i.category) === from)) {
        updates.push(["history", trip.id, {
          items: trip.items.map((i) =>
            catKey(i.category) === from ? { ...i, category: to } : i)
        }]);
      }
    }
    // Firestore batches cap at 500 writes; chunk to be safe.
    for (let n = 0; n < updates.length; n += 400) {
      const batch = fb.fsMod.writeBatch(fb.db);
      for (const [col, id, patch] of updates.slice(n, n + 400))
        batch.update(docRef(col, id), patch);
      await batch.commit();
    }
    await saveCategories(list);
    toast("Category renamed to “" + clean + "”");
  } catch (err) {
    console.error(err);
    toast("Could not rename category — try again.");
  }
  render();
}

// ============================================================
//  Inline editing — tap a value, edit it right there, ✓/Enter/
//  tapping away saves. No full edit screen for quick changes.
//  Markup: <span data-inline="items:ID:quantity:number">2</span>
//  Types: text | number | price (empty price clears it)
// ============================================================
function bindInlineEdits(root = document) {
  $$("[data-inline]", root).forEach((el) => {
    el.classList.add("inline-editable");
    el.title = "Tap to edit";
    el.onclick = (e) => { e.stopPropagation(); startInlineEdit(el); };
  });
  $$("[data-rename-cat]", root).forEach((el) => {
    el.onclick = (e) => { e.stopPropagation(); startCategoryRename(el); };
  });
}

function inlineEditorHtml(value, type) {
  const inputType = type === "text" ? "text" : "number";
  const step = type === "text" ? "" : ` step="any" min="0" inputmode="decimal"`;
  return `<span class="inline-editor">
    <input type="${inputType}"${step} value="${esc(value)}" aria-label="Edit value">
    <button type="button" class="inline-ok" aria-label="Save">✓</button>
    <button type="button" class="inline-cancel" aria-label="Cancel">✕</button>
  </span>`;
}

// Shared in-place editor. onSave(rawString) may be async.
function openInlineEditor(el, currentValue, type, onSave) {
  if (inlineEditing) return;
  inlineEditing = true;
  const original = el.innerHTML;
  el.innerHTML = inlineEditorHtml(currentValue, type);
  const input = el.querySelector("input");
  const okBtn = el.querySelector(".inline-ok");
  const cancelBtn = el.querySelector(".inline-cancel");
  let finished = false;
  const finish = async (save) => {
    if (finished) return;
    finished = true;
    inlineEditing = false;
    if (save) {
      try { await onSave(input.value.trim()); }
      catch (err) { console.error(err); toast("Could not save — try again."); }
    }
    renderPending = false;
    render();
  };
  if (okBtn) okBtn.onclick = (e) => { e.stopPropagation(); finish(true); };
  if (cancelBtn) cancelBtn.onclick = (e) => { e.stopPropagation(); finish(false); };
  if (input) {
    input.onclick = (e) => e.stopPropagation();
    input.onkeydown = (e) => {
      if (e.key === "Enter") { e.preventDefault(); finish(true); }
      else if (e.key === "Escape") finish(false);
    };
    input.onblur = () => setTimeout(() => finish(true), 120);
    input.focus();
    if (input.select) input.select();
  }
  void original;
}

function startInlineEdit(el) {
  const [collection, id, field, type] = String(el.dataset.inline).split(":");
  const doc = (state[collection] || []).find((d) => d.id === id);
  if (!doc) return;
  openInlineEditor(el, doc[field] ?? "", type || "text", async (raw) => {
    let value;
    if (type === "price") {
      if (raw === "") value = "";
      else {
        value = Number(raw);
        if (!Number.isFinite(value) || value < 0) {
          toast("Please enter a valid price"); return;
        }
        value = Math.round(value * 100) / 100;
      }
    } else if (type === "number") {
      value = Number(raw);
      if (!Number.isFinite(value) || value < 0) {
        toast("Please enter a valid number"); return;
      }
      value = Math.round(value * 100) / 100;
      if (field === "quantity" && value <= 0) {
        toast("Quantity must be more than 0 — use 🗑️ to remove");
        return;
      }
      if (field === "amount" && value <= 0) {
        toast("Amount must be more than 0"); return;
      }
    } else {
      value = raw;
      if (!value) { toast("Name can't be empty"); return; }
    }
    await updateDocById(collection, id, { [field]: value });
    toast("Saved ✓");
  });
}

function startCategoryRename(el) {
  const key = el.dataset.renameCat;
  const heading = el.closest ? (el.closest(".group-title") || el) : el;
  const nameEl = heading.querySelector
    ? (heading.querySelector(".group-name") || el) : el;
  openInlineEditor(nameEl, categoryLabel(key), "text",
    async (raw) => { await renameCategory(key, raw); });
}

// ============================================================
//  Monthly budget — groceries + dine out, monitored together
// ============================================================
function inCurrentMonth(dateMs) {
  const now = new Date();
  const d = new Date(dateMs);
  return d.getFullYear() === now.getFullYear() &&
         d.getMonth() === now.getMonth();
}
function monthSpentBreakdown() {
  const groceries = state.history
    .filter((t) => inCurrentMonth(t.date))
    .reduce((sum, t) => sum + (Number(t.total) || 0), 0);
  const dineout = state.dineout
    .filter((e) => inCurrentMonth(e.date))
    .reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
  return { groceries, dineout, total: groceries + dineout };
}
function monthSpent() { return monthSpentBreakdown().total; }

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
    message: "How much do you want to spend each month on groceries " +
             "and dine out together?",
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
  const { groceries, dineout, total: spent } = monthSpentBreakdown();
  const breakdown = `🛒 Groceries ${money(groceries)} · ` +
                    `🍽️ Dine out ${money(dineout)}`;
  if (!state.budget) {
    return `<div class="card budget-card">
      <div class="budget-head"><span>💰 Monthly budget</span>
        <button type="button" class="btn btn-small" data-edit-budget>
          Set budget</button></div>
      <p class="hint" style="margin:4px 0 0">Spent this month:
        <strong>${money(spent)}</strong> (${breakdown}). Set a budget
        to see how much is remaining.</p></div>`;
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
      of ${money(state.budget)} this month (${pct}%).<br>${breakdown}</p></div>`;
}

function bindBudget() {
  $$("[data-edit-budget]").forEach((b) => b.onclick = editBudget);
}

// ============================================================
//  Rendering
// ============================================================
function render() {
  if (!state.user) return;
  // Don't yank an in-place editor out from under the user's fingers
  // when a sync snapshot arrives; re-render when editing finishes.
  if (inlineEditing) { renderPending = true; return; }
  $$("[data-section]").forEach((b) =>
    b.classList.toggle("active", b.dataset.section === state.section));
  const tabBar = $(".tab-bar");
  if (tabBar) tabBar.hidden = state.section !== "groceries";
  document.body.classList.toggle("dineout-section",
    state.section === "dineout");
  $$(".tab-bar button").forEach((b) =>
    b.classList.toggle("active", b.dataset.tab === state.tab));
  const open = state.items.filter((i) => !i.checked).length;
  const badge = $("#list-badge");
  badge.hidden = open === 0;
  badge.textContent = open;

  // Budget monitors groceries + dine out together and stays visible
  // in both top-level sections.
  const slot = $("#budget-slot");
  if (slot) { slot.innerHTML = budgetCardHtml(); bindBudget(); }

  const view = $("#view");
  if (state.section === "dineout") {
    view.innerHTML = dineoutView(); bindDineout();
  }
  else if (state.tab === "add") view.innerHTML = addView(), bindAdd();
  else if (state.tab === "list") view.innerHTML = listView(), bindList();
  else if (state.tab === "shop") view.innerHTML = shopView(), bindShop();
  else if (state.tab === "products") view.innerHTML = productsView(), bindProducts();
  else if (state.tab === "history") view.innerHTML = historyView(), bindHistory();
  bindInlineEdits(view);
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

// Horizontally scrollable category tabs, one per category plus All.
function categoryTabsHtml(selected, attr) {
  const counts = {};
  for (const prod of state.products)
    counts[catKey(prod.category)] = (counts[catKey(prod.category)] || 0) + 1;
  const tab = (key, label, count) => `
    <button type="button" role="tab"
      class="cat-tab ${selected === key ? "selected" : ""}"
      data-${attr}="${esc(key)}">${esc(label)}
      <span class="cat-count">${count}</span></button>`;
  return `<div class="cat-tabs" role="tablist" aria-label="Categories">
    ${tab("all", "All", state.products.length)}
    ${allCategories().map((c) =>
      tab(c.key, c.emoji + " " + c.name, counts[c.key] || 0)).join("")}
  </div>`;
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
  // Searching looks across every category; otherwise the selected
  // category tab decides which list is shown.
  const visible = state.products.filter((prod) => q
    ? prod.name.toLowerCase().includes(q)
    : (state.addCategory === "all" ||
       catKey(prod.category) === state.addCategory));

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
      ${q ? `No product matches “${esc(state.addSearch.trim())}”.`
          : `No products in ${esc(categoryLabel(state.addCategory))} yet.
             Add one below, or pick another category tab.`}</div>`;
  } else {
    const groups = new Map();
    for (const prod of visible) {
      const key = catKey(prod.category);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(prod);
    }
    const ordered = [...categoryKeys().filter((c) => groups.has(c)),
                     ...[...groups.keys()].filter((c) => !categoryKeys().includes(c))];
    for (const cat of ordered) {
      html += groupTitleHtml(cat);
      for (const prod of groups.get(cat).sort(byName)) {
        const onList = onListItem(prod);
        html += `
        <div class="row">
          <button type="button" class="row-tap" data-add-preset="${esc(prod.id)}"
                  aria-label="Add ${esc(prod.name)} to list">
            <span class="emoji">${esc(prod.emoji || "🛒")}</span>
            <span class="main">
              <span class="name">${esc(prod.name)}</span>
              <span class="meta">per ${esc(prod.unit || "pcs")} ·
                <span data-inline="products:${esc(prod.id)}:price:price">${
                  Number(prod.price) > 0 ? money(prod.price) : "+ price"}</span>
                ${prod.shop ? " · " + esc(prod.shop) : ""}
                ${onList ? ` · <strong>on list × ${esc(onList.quantity)}</strong>` : ""}
              </span>
            </span>
          </button>
          ${onList ? `
          <div class="stepper">
            <button type="button" data-preset-dec="${esc(prod.id)}" aria-label="Less">−</button>
            <span class="qty" data-inline="items:${esc(onList.id)}:quantity:number">${esc(onList.quantity)}</span>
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
          <select id="new-category">${categoryOptionsHtml(
            state.addCategory === "all" ? "other" : state.addCategory)}</select>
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

function addView() {
  return `
    <h2>Add to list</h2>
    <div class="card form-grid">
      <label class="field">Search products
        <input id="add-search" placeholder="Search all categories, or type a new item…"
               value="${esc(state.addSearch)}" autocomplete="off">
      </label>
      ${categoryTabsHtml(state.addCategory, "add-cat")}
      <p class="hint" style="margin:0">Each category tab shows its own
        list. Tap a product to add it with its preset details; tap a
        price or quantity to edit it right there. ✏️ renames a category.</p>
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
    if (box) {
      box.innerHTML = addResultsHtml();
      bindAddResults();
      bindInlineEdits(box);
    }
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
  const search = $("#add-search");
  search.addEventListener("input", () => {
    state.addSearch = search.value;
    // Refresh only the results so the search box keeps focus/keyboard.
    const box = $("#add-results");
    if (box) {
      box.innerHTML = addResultsHtml();
      bindAddResults();
      bindInlineEdits(box);
    }
  });
  $$("[data-add-cat]").forEach((chip) => chip.onclick = () => {
    state.addCategory = chip.dataset.addCat;
    $$("[data-add-cat]").forEach((c) =>
      c.classList.toggle("selected", c === chip));
    const box = $("#add-results");
    if (box) {
      box.innerHTML = addResultsHtml();
      bindAddResults();
      bindInlineEdits(box);
    }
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
        emoji: $("#new-emoji").value.trim() || categoryEmoji(category),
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

// Merge duplicate rows for the same item (same name + unit). This is
// the fix for History showing an item twice — once with a rate, once
// without: duplicates used to be created on the list (Products ➕,
// Buy again and the new-product form always added a fresh row, and
// tap-to-add ignored already-checked rows), then both copies were
// saved into the trip. Now adds merge (addItem below), finishing
// dedupes, and History display dedupes trips saved before the fix.
// A priced copy wins over an unpriced one; an exact duplicate
// (same quantity, one unpriced) collapses to one row, not double qty.
function dedupeItems(list) {
  const byKey = new Map();
  for (const i of list || []) {
    const key = String(i.name || "").trim().toLowerCase() + "|" +
                String(i.unit || "pcs").trim().toLowerCase();
    const prev = byKey.get(key);
    if (!prev) { byKey.set(key, { ...i }); continue; }
    const prevPriced = Number(prev.price) > 0;
    const thisPriced = Number(i.price) > 0;
    const prevQty = Number(prev.quantity) || 0;
    const thisQty = Number(i.quantity) || 0;
    if (prevPriced !== thisPriced && prevQty === thisQty) {
      // Same row recorded twice, once without its rate: keep one.
      if (thisPriced) byKey.set(key, { ...i });
      continue;
    }
    const qty = Math.round((prevQty + thisQty) * 100) / 100;
    let price = prev.price ?? "";
    if (prevPriced && thisPriced && qty > 0) {
      price = Math.round(
        (prevQty * Number(prev.price) + thisQty * Number(i.price)) /
        qty * 100) / 100;
    } else if (thisPriced) {
      price = i.price;
    }
    byKey.set(key, { ...prev, quantity: qty, price,
                     note: prev.note || i.note || "" });
  }
  return [...byKey.values()];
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
  // Already on the list? Merge into that row instead of creating a
  // duplicate (the old behaviour behind the double History entries).
  // A priced add fills in the rate on an unpriced row.
  const existing = state.items.find((i) =>
    (i.productId && i.productId === product.id) ||
    (i.name.toLowerCase() === data.name.toLowerCase() &&
     String(i.unit || "pcs").toLowerCase() ===
       String(data.unit || "pcs").toLowerCase()));
  if (existing) {
    const patch = {
      quantity: Math.round(((Number(existing.quantity) || 0) +
        (Number(data.quantity) || 1)) * 100) / 100,
      checked: false
    };
    if (!(Number(existing.price) > 0) && Number(data.price) > 0)
      patch.price = data.price;
    if (!existing.productId) patch.productId = product.id;
    await updateDocById("items", existing.id, patch);
    return { ...existing, ...patch };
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
    return `<h2>Shopping list</h2>` + `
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

  let html = `<h2>Shopping list</h2>`;
  for (const [shop, items] of [...groups.entries()].sort()) {
    html += `<div class="group-title">🏪 ${esc(shop)}</div>`;
    for (const i of items) {
      const expanded = state.expandedItemId === i.id;
      html += `
      <div class="row ${i.checked ? "done" : ""}">
        <div class="emoji">${esc(i.emoji || "🛒")}</div>
        <div class="main">
          <div class="name" data-inline="items:${esc(i.id)}:name:text">${esc(i.name)}</div>
          <div class="meta">
            ${esc(categoryEmoji(i.category))} ${esc(categoryLabel(i.category))}
            ${i.note ? " · " + esc(i.note) : ""} ·
            <span data-inline="items:${esc(i.id)}:price:price">${
              Number(i.price) > 0 ? money(i.price) + " each" : "+ price"}</span>
            ${i.createdBy ? " · added by " + esc(i.createdBy) : ""}
          </div>
        </div>
        <div class="stepper">
          <button type="button" data-dec="${esc(i.id)}" aria-label="Less">−</button>
          <span class="qty"><span data-inline="items:${esc(i.id)}:quantity:number">${esc(i.quantity)}</span> ${esc(i.unit || "")}</span>
          <button type="button" data-inc="${esc(i.id)}" aria-label="More">+</button>
        </div>
        <div class="row-actions">
          <button type="button" class="icon-btn" data-edit="${esc(i.id)}"
                  aria-label="More details" aria-expanded="${expanded}">✏️</button>
          <button type="button" class="icon-btn" data-remove="${esc(i.id)}"
                  aria-label="Remove">🗑️</button>
        </div>
      </div>
      ${expanded ? `
      <form class="card details-form" data-item-details="${esc(i.id)}">
        <div class="form-row">
          <label class="field">Category
            <select name="category">${categoryOptionsHtml(i.category)}</select></label>
          <label class="field">Unit
            <select name="unit">${optionsHtml(UNITS, i.unit || "pcs", (u) => u)}</select></label>
        </div>
        <div class="form-row">
          <label class="field">Shop
            <input name="shop" value="${esc(i.shop || "")}" placeholder="Any shop"></label>
          <label class="field">Emoji
            <input name="emoji" maxlength="4" value="${esc(i.emoji || "")}"></label>
        </div>
        <label class="field">Note (optional)
          <input name="note" value="${esc(i.note || "")}" placeholder="e.g. low fat"></label>
        <div class="confirm-actions">
          <button type="button" class="btn btn-ghost" data-details-cancel>Cancel</button>
          <button type="submit" class="btn btn-primary">Save</button>
        </div>
      </form>` : ""}`;
    }
  }
  if (priced) {
    html += `<div class="total-bar"><span>Estimated total</span>
      <span class="amount">${money(total)}</span></div>`;
  }
  html += `<p class="hint">Tap a name, quantity or price to edit it
    right there. Prices are optional — the total only counts items
    with a price.</p>`;
  return html;
}

function bindList() {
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
  // ✏️ opens the extra fields in place under the row — no new screen.
  $$("[data-edit]").forEach((b) => b.onclick = () => {
    state.expandedItemId =
      state.expandedItemId === b.dataset.edit ? null : b.dataset.edit;
    render();
  });
  $$("[data-item-details]").forEach((form) => {
    form.querySelector("[data-details-cancel]").onclick = () => {
      state.expandedItemId = null; render();
    };
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const get = (n) => form.querySelector(`[name="${n}"]`).value;
      try {
        await updateDocById("items", form.dataset.itemDetails, {
          category: get("category"), unit: get("unit"),
          shop: get("shop").trim(), note: get("note").trim(),
          emoji: get("emoji").trim() || categoryEmoji(get("category"))
        });
        state.expandedItemId = null;
        toast("Saved ✓");
        render();
      } catch (err) { console.error(err); toast("Could not save."); }
    });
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
    return `<h2>Shop</h2>` + `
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
  const orderedCats = [...categoryKeys().filter((c) => groups.has(c)),
                       ...[...groups.keys()].filter((c) => !categoryKeys().includes(c))];

  let html = `<h2>Shop</h2>` + `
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
    html += groupTitleHtml(cat,
      ` <span class="group-count">${catDone}/${items.length}</span>`);
    for (const i of items) {
      html += `
      <div class="row shop-row ${i.checked ? "done" : ""}" data-toggle="${esc(i.id)}"
           role="button" tabindex="0" aria-pressed="${i.checked}">
        <div class="check">${i.checked ? "✓" : ""}</div>
        <div class="emoji">${esc(i.emoji || "🛒")}</div>
        <div class="main">
          <div class="name">${esc(i.name)}</div>
          <div class="meta"><span data-inline="items:${esc(i.id)}:quantity:number">${esc(i.quantity)}</span> ${esc(i.unit || "")} ·
            <span data-inline="items:${esc(i.id)}:price:price">${
              Number(i.price) > 0
                ? money(i.price) + " each = " + money(itemTotal(i))
                : "+ price"}</span>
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
  // One entry per item in History, even if duplicate rows (one with
  // a rate, one without) somehow got onto the list.
  const bought = dedupeItems(done);
  const pricedSum = Math.round(
    bought.reduce((sum, i) => sum + itemTotal(i), 0) * 100) / 100;
  const entered = await amountDialog({
    title: "Finish shopping",
    message: `${bought.length} checked item(s) will move to History. ` +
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
    items: bought.map((i) => ({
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
      for (const i of bought) bumpBoughtCount(i, false);
      demoStore.save();
    } else {
      const { writeBatch, increment } = fb.fsMod;
      const batch = writeBatch(fb.db);
      batch.set(docRef("history", uid()), trip);
      for (const i of done) batch.delete(docRef("items", i.id));
      for (const i of bought) {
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
function manageCategoriesHtml() {
  return `<div class="card form-grid">
    <div class="section-label" style="margin:0">Categories</div>
    <p class="hint" style="margin:0">Rename any category to your own
      words — tap ✏️, type, ✓. It changes everywhere: Add tabs, Shop,
      List and History.</p>
    ${allCategories().map((c) => `
      <div class="cat-manage-row">
        <span>${esc(c.emoji)}</span>
        <span class="group-name" data-rename-cat="${esc(c.key)}">${esc(c.name)}</span>
        <button type="button" class="rename-btn" data-rename-cat="${esc(c.key)}"
          aria-label="Rename ${esc(c.name)}">✏️</button>
      </div>`).join("")}
    <form id="new-category-form" class="form-row">
      <label class="field">New category
        <input id="new-cat-name" placeholder="e.g. Spices" autocomplete="off"></label>
      <label class="field">Emoji
        <input id="new-cat-emoji" maxlength="4" placeholder="🛒"></label>
      <button class="btn btn-primary" type="submit" style="align-self:end">
        Add category</button>
    </form>
  </div>`;
}

function productsView() {
  const q = state.productSearch.trim().toLowerCase();
  const visible = state.products.filter((p) => q
    ? p.name.toLowerCase().includes(q)
    : (state.productCategory === "all" ||
       catKey(p.category) === state.productCategory));

  const groups = new Map();
  for (const p of visible) {
    const key = catKey(p.category);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(p);
  }
  const ordered = [...categoryKeys().filter((c) => groups.has(c)),
                   ...[...groups.keys()].filter((c) => !categoryKeys().includes(c))];

  return `<h2>Products</h2>
    <p class="hint" style="margin:0 2px 12px">Products are your saved
      presets — name, category, unit and usual price. In the Add tab you
      tap a product and it goes on the list with these details, so you
      never type the same item twice. Tap a name or price to edit it
      right there. Prices are always optional.</p>
    <form id="product-form" class="card form-grid">
      <div class="section-label" style="margin:0">New product</div>
      <div class="form-row-3">
        <label class="field">Name
          <input id="prod-name" required placeholder="e.g. Milk"></label>
        <label class="field">Emoji
          <input id="prod-emoji" maxlength="4" placeholder="🥛"></label>
        <label class="field">Unit
          <select id="prod-unit">${optionsHtml(UNITS, "pcs", (u) => u)}</select></label>
      </div>
      <div class="form-row">
        <label class="field">Category
          <select id="prod-category">${categoryOptionsHtml(
            state.productCategory === "all" ? "other" : state.productCategory)}</select></label>
        <label class="field">Usual shop (optional)
          <input id="prod-shop"></label>
      </div>
      <label class="field">Usual price (optional)
        <input id="prod-price" type="number" min="0" step="any"></label>
      <button class="btn btn-primary btn-block" type="submit">Add product</button>
    </form>

    ${manageCategoriesHtml()}

    <div class="card form-grid">
      <label class="field">Search products
        <input id="prod-search" placeholder="Search all categories…"
               value="${esc(state.productSearch)}" autocomplete="off"></label>
      ${categoryTabsHtml(state.productCategory, "cat")}
      <button id="seed-import" class="btn btn-ghost btn-block" type="button">
        Import starter products (${(window.SEED_PRODUCTS || []).length} common staples)
      </button>
    </div>

    ${visible.length === 0 ? `<div class="card empty">
      <span class="big">🥦</span>No products match.<br>
      Add one above or import the starter set.</div>` : ""}
    ${ordered.map((cat) => groupTitleHtml(cat) +
      groups.get(cat).sort(byName).map((p) => {
        const expanded = state.expandedProductId === p.id;
        return `
        <div class="row">
          <div class="emoji">${esc(p.emoji || "🛒")}</div>
          <div class="main">
            <div class="name" data-inline="products:${esc(p.id)}:name:text">${esc(p.name)}</div>
            <div class="meta">per ${esc(p.unit || "pcs")} ·
              <span data-inline="products:${esc(p.id)}:price:price">${
                Number(p.price) > 0 ? money(p.price) : "+ price"}</span>
              ${p.shop ? " · " + esc(p.shop) : ""}
              ${p.boughtCount ? ` · bought ${p.boughtCount}×` : ""}</div>
          </div>
          <div class="row-actions">
            <button type="button" class="icon-btn" data-add-prod="${esc(p.id)}"
                    aria-label="Add to list" title="Add to list">➕</button>
            <button type="button" class="icon-btn" data-edit-prod="${esc(p.id)}"
                    aria-label="More details" aria-expanded="${expanded}">✏️</button>
            <button type="button" class="icon-btn" data-del-prod="${esc(p.id)}"
                    aria-label="Delete product">🗑️</button>
          </div>
        </div>
        ${expanded ? `
        <form class="card details-form" data-product-details="${esc(p.id)}">
          <div class="form-row">
            <label class="field">Category
              <select name="category">${categoryOptionsHtml(p.category)}</select></label>
            <label class="field">Unit
              <select name="unit">${optionsHtml(UNITS, p.unit || "pcs", (u) => u)}</select></label>
          </div>
          <div class="form-row">
            <label class="field">Usual shop (optional)
              <input name="shop" value="${esc(p.shop || "")}"></label>
            <label class="field">Emoji
              <input name="emoji" maxlength="4" value="${esc(p.emoji || "")}"></label>
          </div>
          <div class="confirm-actions">
            <button type="button" class="btn btn-ghost" data-details-cancel>Cancel</button>
            <button type="submit" class="btn btn-primary">Save</button>
          </div>
        </form>` : ""}`;
      }).join("")).join("")}`;
}

function bindProducts() {
  $("#product-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const data = {
      name: $("#prod-name").value.trim(),
      emoji: $("#prod-emoji").value.trim() ||
        categoryEmoji($("#prod-category").value),
      unit: $("#prod-unit").value,
      category: $("#prod-category").value,
      shop: $("#prod-shop").value.trim(),
      price: $("#prod-price").value === "" ? "" : Number($("#prod-price").value)
    };
    if (!data.name) return;
    if (findProductByName(data.name)) {
      toast("That product already exists");
      return;
    }
    try {
      await createDoc("products", { ...data, boughtCount: 0 });
      toast(data.name + " added to Products");
      render();
    } catch (err) { console.error(err); toast("Could not save product."); }
  });

  const catForm = $("#new-category-form");
  if (catForm) catForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    await addCategory($("#new-cat-name").value, $("#new-cat-emoji").value);
  });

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
    await addPreset(p, 1); // merges if already on the list
  });
  // ✏️ opens extra fields in place under the row — no new screen.
  $$("[data-edit-prod]").forEach((b) => b.onclick = () => {
    state.expandedProductId =
      state.expandedProductId === b.dataset.editProd
        ? null : b.dataset.editProd;
    render();
  });
  $$("[data-product-details]").forEach((form) => {
    form.querySelector("[data-details-cancel]").onclick = () => {
      state.expandedProductId = null; render();
    };
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const get = (n) => form.querySelector(`[name="${n}"]`).value;
      try {
        await updateDocById("products", form.dataset.productDetails, {
          category: get("category"), unit: get("unit"),
          shop: get("shop").trim(),
          emoji: get("emoji").trim() || categoryEmoji(get("category"))
        });
        state.expandedProductId = null;
        toast("Saved ✓");
        render();
      } catch (err) { console.error(err); toast("Could not save."); }
    });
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
    return `<h2>History</h2>` + `
      <div class="card empty"><span class="big">🧾</span>
        No shopping trips yet.<br>
        Finish a trip in the Shop tab and it will appear here.</div>`;
  }
  return `<h2>History</h2>` + `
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
          ${dedupeItems(trip.items || []).map((i) =>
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
  $$("[data-buy-again]").forEach((b) => b.onclick = async () => {
    const trip = state.history.find((t) => t.id === b.dataset.buyAgain);
    if (!trip) return;
    for (const i of dedupeItems(trip.items || [])) {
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


// ---------- Dine Out (top-level section) ----------
// Eating out is recorded with what/where + amount, and counts into
// the same monthly budget as groceries.
function dineoutView() {
  const { dineout: monthTotal } = monthSpentBreakdown();
  const today = new Date();
  const todayStr = today.getFullYear() + "-" +
    String(today.getMonth() + 1).padStart(2, "0") + "-" +
    String(today.getDate()).padStart(2, "0");
  const sorted = [...state.dineout].sort((a, b) => (b.date || 0) - (a.date || 0));
  const thisMonth = sorted.filter((e) => inCurrentMonth(e.date));
  const earlier = sorted.filter((e) => !inCurrentMonth(e.date));

  const entryHtml = (e) => {
    const d = new Date(e.date);
    const label = d.toLocaleDateString(undefined,
      { weekday: "short", day: "numeric", month: "short", year: "numeric" });
    const expanded = state.expandedDineoutId === e.id;
    return `
    <div class="row">
      <div class="emoji">🍽️</div>
      <div class="main">
        <div class="name" data-inline="dineout:${esc(e.id)}:name:text">${esc(e.name)}</div>
        <div class="meta">${esc(label)}${e.note ? " · " + esc(e.note) : ""}
          ${e.addedBy ? " · " + esc(e.addedBy) : ""}</div>
      </div>
      <div class="dineout-amount"
        data-inline="dineout:${esc(e.id)}:amount:number">${money(e.amount)}</div>
      <div class="row-actions">
        <button type="button" class="icon-btn" data-edit-dineout="${esc(e.id)}"
                aria-label="More details" aria-expanded="${expanded}">✏️</button>
        <button type="button" class="icon-btn" data-del-dineout="${esc(e.id)}"
                aria-label="Delete entry">🗑️</button>
      </div>
    </div>
    ${expanded ? `
    <form class="card details-form" data-dineout-details="${esc(e.id)}">
      <div class="form-row">
        <label class="field">Date
          <input name="date" type="date" value="${esc(dateInputValue(e.date))}"></label>
        <label class="field">Note (optional)
          <input name="note" value="${esc(e.note || "")}"
                 placeholder="e.g. family dinner"></label>
      </div>
      <div class="confirm-actions">
        <button type="button" class="btn btn-ghost" data-details-cancel>Cancel</button>
        <button type="submit" class="btn btn-primary">Save</button>
      </div>
    </form>` : ""}`;
  };

  return `<h2>🍽️ Dine Out</h2>
    <form id="dineout-form" class="card form-grid">
      <div class="section-label" style="margin:0">Record eating out</div>
      <label class="field">What / where
        <input id="dineout-name" required autocomplete="off"
               placeholder="e.g. Shawarma at Al Baik"></label>
      <div class="form-row">
        <label class="field">Amount paid
          <input id="dineout-amount" type="number" min="0" step="any"
                 inputmode="decimal" required placeholder="0.00"></label>
        <label class="field">Date
          <input id="dineout-date" type="date" value="${todayStr}"></label>
      </div>
      <label class="field">Note (optional)
        <input id="dineout-note" placeholder="e.g. with family"></label>
      <button class="btn btn-primary btn-block" type="submit">
        Add dine out</button>
      <p class="hint" style="margin:0">Counts into the same monthly
        budget as groceries, above.</p>
    </form>
    <div class="total-bar"><span>Dine out this month</span>
      <span class="amount">${money(monthTotal)}</span></div>
    ${!sorted.length ? `<div class="card empty" style="margin-top:14px">
      <span class="big">🍽️</span>No dine-out entries yet.<br>
      Went out to eat? Record it above.</div>` : ""}
    ${thisMonth.length ? `<div class="group-title">This month</div>` +
      thisMonth.map(entryHtml).join("") : ""}
    ${earlier.length ? `<div class="group-title">Earlier</div>` +
      earlier.map(entryHtml).join("") : ""}`;
}

function dateInputValue(dateMs) {
  const d = new Date(dateMs);
  return d.getFullYear() + "-" +
    String(d.getMonth() + 1).padStart(2, "0") + "-" +
    String(d.getDate()).padStart(2, "0");
}

async function addDineout({ name, amount, date, note }) {
  const entry = {
    name: String(name || "").trim(),
    amount: Math.round((Number(amount) || 0) * 100) / 100,
    date: Number(date) || Date.now(),
    note: String(note || "").trim(),
    addedBy: state.user ? state.user.username : "",
    createdAt: Date.now()
  };
  if (!entry.name || !(entry.amount > 0)) return null;
  return createDoc("dineout", entry);
}

function bindDineout() {
  const form = $("#dineout-form");
  if (form) form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const name = $("#dineout-name").value.trim();
    const amount = Number($("#dineout-amount").value);
    if (!name) { toast("What / where is required"); return; }
    if (!Number.isFinite(amount) || amount <= 0) {
      toast("Please enter the amount paid"); return;
    }
    const dateVal = $("#dineout-date").value;
    const date = dateVal
      ? new Date(dateVal + "T12:00:00").getTime() : Date.now();
    try {
      await addDineout({ name, amount, date,
                         note: $("#dineout-note").value });
      toast("Dine out recorded 🍽️");
      render();
    } catch (err) {
      console.error(err);
      toast("Could not save — publish the updated Firestore rules " +
            "if this is the first dine-out entry.");
    }
  });
  $$("[data-edit-dineout]").forEach((b) => b.onclick = () => {
    state.expandedDineoutId =
      state.expandedDineoutId === b.dataset.editDineout
        ? null : b.dataset.editDineout;
    render();
  });
  $$("[data-dineout-details]").forEach((form) => {
    form.querySelector("[data-details-cancel]").onclick = () => {
      state.expandedDineoutId = null; render();
    };
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const get = (n) => form.querySelector(`[name="${n}"]`).value;
      const dateVal = get("date");
      try {
        await updateDocById("dineout", form.dataset.dineoutDetails, {
          note: get("note").trim(),
          date: dateVal ? new Date(dateVal + "T12:00:00").getTime()
                        : Date.now()
        });
        state.expandedDineoutId = null;
        toast("Saved ✓");
        render();
      } catch (err) { console.error(err); toast("Could not save."); }
    });
  });
  $$("[data-del-dineout]").forEach((b) => b.onclick = async () => {
    const e = state.dineout.find((x) => x.id === b.dataset.delDineout);
    if (e && await confirmDialog(
      `Delete dine-out entry “${e.name}” (${money(e.amount)})?`, "Delete")) {
      await deleteDocById("dineout", e.id);
      toast("Entry deleted");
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
  $$("[data-section]").forEach((b) => b.addEventListener("click", () => {
    state.section = b.dataset.section;
    render();
    window.scrollTo({ top: 0 });
  }));
  $$(".tab-bar button").forEach((b) => b.addEventListener("click", () => {
    state.section = "groceries";
    state.tab = b.dataset.tab;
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

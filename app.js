// ============================================================
//  Our Family Basket — original vanilla JS app.
//  Groceries • Dine Out • Budget, shared by the whole family.
//  Firebase Auth + Cloud Firestore when config.js is filled in;
//  localStorage demo mode while config.js has placeholders.
// ============================================================

const CONFIG = window.FAMILY_GROCERIES_CONFIG || {};
const FB = CONFIG.firebase || {};
const DEFAULT_FAMILY_ID = CONFIG.familyId || "our-family";
// The signed-in user's workspace. Aafir's existing data lives in
// DEFAULT_FAMILY_ID; a brand-new user gets their own family doc
// (id = their uid), and an invited editor points at the inviter's.
// NEVER fall back to DEFAULT_FAMILY_ID: a new editor who failed
// workspace setup used to land in the owner's workspace as a
// non-member "editor" — no live data, import permission-denied,
// and join said "already in this workspace" without adding them.
const activeFamilyId = () => state.familyId;
const DEMO_MODE =
  !FB.apiKey || String(FB.apiKey).includes("YOUR_") ||
  !FB.projectId || String(FB.projectId).includes("YOUR_");

// Segregated categories in shop order: Vegetables and Fruits are
// separate (they used to be lumped together as "Produce").
const DEFAULT_CATEGORY_DEFS = [
  { key: "vegetables", name: "Vegetables", emoji: "🥦" },
  { key: "fruits", name: "Fruits", emoji: "🍎" },
  { key: "dairy", name: "Dairy", emoji: "🥛" },   // incl. eggs
  { key: "meat", name: "Meat", emoji: "🍗" },     // incl. seafood
  { key: "bakery", name: "Bakery", emoji: "🍞" },
  { key: "pantry", name: "Pantry", emoji: "🥫" },
  { key: "spices", name: "Spices", emoji: "🌶️" },
  { key: "snacks", name: "Snacks", emoji: "🍪" },
  { key: "frozen", name: "Frozen", emoji: "🧊" },
  { key: "drinks", name: "Drinks", emoji: "🧃" },
  { key: "baby & kids", name: "Baby & Kids", emoji: "🍼" },
  { key: "household", name: "Household", emoji: "🧺" },
  { key: "personal care", name: "Personal Care", emoji: "🧴" },
  { key: "electronics", name: "Electronics", emoji: "🔌" },
  { key: "other", name: "Other", emoji: "🛒" }
];
const DEFAULT_CATEGORIES = DEFAULT_CATEGORY_DEFS.map((c) => c.key);
const CATEGORY_EMOJI = Object.fromEntries(
  DEFAULT_CATEGORY_DEFS.map((c) => [c.key, c.emoji]));
// Old combined / catch-all categories whose items get auto-segregated
// by name. A specific category the family chose is never overridden.
const COMBINED_CATEGORIES = new Set(["produce", "fresh produce",
  "fruits & vegetables", "vegetables & fruits", "fruit & veg",
  "veg & fruit", "fruits and vegetables", "vegetables and fruits"]);
const GENERIC_CATEGORIES = new Set(["", "other", "uncategorized",
  "uncategorised", "general", "misc", "miscellaneous", "none"]);
const UNITS = ["pcs", "kg", "g", "L", "ml", "pack", "box",
  "bottle", "can", "bag", "jar", "dozen"];
// Catalogue seed version. When this increases, the app auto-adds
// seed items missing from the family's Products once (marker doc
// in the products collection); deleted items stay deleted.
const APP_VERSION = "v236";
const SEED_VERSION = 8;
// v222 ROOT CAUSE (Bank "Set balance" on phone + catalogue
// marker error): Firestore RESERVES document IDs matching
// __.*__ — every write/read of __accounts__, __templates__,
// __budgets__ and __seed_version__ failed server-side with
// invalid-argument "Resource id ... is reserved". The PC only
// LOOKED correct because its localStorage accounts backup
// painted the balances; the phone, with no backup, honestly
// showed "Set balance". System docs now use sys-* IDs (not
// reserved). Legacy __.*__ docs are still READ from collection
// snapshots if they exist, and migrated to sys-* once; all
// writes go to sys-* only.
const SEED_MARKER_ID = "sys-seed-version";
const LEGACY_SEED_MARKER_ID = "__seed_version__";
const BUDGETS_MARKER_ID = "sys-budgets";
const LEGACY_BUDGETS_MARKER_ID = "__budgets__";
const ACCOUNTS_DOC_ID = "sys-accounts";
const LEGACY_ACCOUNTS_DOC_ID = "__accounts__";
const TEMPLATES_DOC_ID = "sys-templates";
const LEGACY_TEMPLATES_DOC_ID = "__templates__";
const SYSTEM_DOC_IDS = new Set([SEED_MARKER_ID,
  LEGACY_SEED_MARKER_ID, BUDGETS_MARKER_ID,
  LEGACY_BUDGETS_MARKER_ID, ACCOUNTS_DOC_ID,
  LEGACY_ACCOUNTS_DOC_ID, TEMPLATES_DOC_ID,
  LEGACY_TEMPLATES_DOC_ID]);
const isFirestoreReservedId = (id) => /^__.*__$/.test(String(id));
const PLAN_DOC_PREFIX = "__plan_"; // per-month budget/actual/forecast docs in money collection

const state = {
  section: "groceries",    // "groceries" | "dineout" (inner Food tab)
                           // | "petrol" | "money" (top: Food|Petrol|Money)
  foodInner: "groceries",  // last inner Food tab: groceries | dineout
  petrolMonth: null,       // "YYYY-MM" shown in Petrol, null = current
  expandedPetrolId: null,  // petrol record with edit form open
  expandedTransferId: null, // v64 ledger record tapped open for edit
  ledgerShowAll: false, // v65 Bank ledger: this month | ALL entries
  tab: "add", // v50: Add | Shop | History (List/Products tabs removed, data kept)
  loanMonth: null, loanPerson: "all",
  expandedLoanDetailId: null, // v65 loan record tapped open for instant edit
  loanCardOrder: null, // v65 draggable Loan card order (persisted)
  user: null,              // { uid, username }
  products: [],
  items: [],
  history: [],
  dineout: [],
  money: [],               // Money entries (income/expense/loan/investment)
  budgets: {},             // separate monthly budgets: {groupKey|group/sub: amt}
  monthPlans: {},          // imported/created month plans {monthKey: plan}
  moneyMonth: null,        // "YYYY-MM" shown in Money, null = current month
  foodMonth: null,         // "YYYY-MM" shown in Groceries/Dine Out, null = current
  expandedTripId: null,    // history trip with edit form open
  moneyForm: { type: "expense", group: "daily-living",
               sub: "Food/Living Expense", direction: "paid",
               fromAccount: "sab", toAccount: "sl-bank" },
  expandedMoneyId: null,
  categories: null,        // [{name, emoji}] custom list, or null = defaults
  expandedItemId: null,    // list row with inline details open
  expandedProductId: null, // product row with inline details open
  expandedDineoutId: null, // dine-out row with inline details open
  productSearch: "",
  productCategory: "all",
  budget: null,            // overall monthly budget (owner only)
  groceryBudget: null,     // legacy split budget (migration only)
  dineoutBudget: null,     // legacy split budget (migration only)
  foodPool: null,          // shared Food/Living pool mirror on family
                           // doc {month,budget,sheetBase,
                           // groceriesBaseline,dineoutBaseline,manual}
                           // so editors see the pool without Money
  historyLoaded: false,
  dineoutLoaded: false,
  moneyLoaded: false,
  accountsLoaded: false, // balances shown or load settled (see below)
  accountsLoadError: null, // small error CODE (owner-only display)
  authErrorCode: null,     // auth-ready/token error code, if any
  familyId: null,          // workspace this user is currently in
  role: null,              // "owner" | "editor" (editor: no Money)
  ownerUid: null,
  members: [],
  memberProfiles: {},      // {uid: {username, email, joinedAt}}
  showShare: false,
  inviteCode: "",
  authMode: "login",       // "login" | "signup"
  moneySearch: "",
  moneyQuickMode: "add", moneyQuickCurrency: "SAR", moneyQuickRate: null,   // search quick-add: "add" on top | "set" total
  moneyQuickLog: null,     // search item key with entry log open
  moneyQuickDraft: null,   // {key,amount,note} survives re-renders
  moneyQuickOpen: null,    // direct-click quick panel item key (v29)
  moneySummaryOpen: true,  // spacious summary card below frozen header
  moneyCatTab: (() => { try { return sessionStorage.getItem("fgMoneyCatTab") || "all"; } catch (e) { return "all"; } })(),
  moneyTemplates: null,    // SINGLE/FAMILY forecast templates (from import)
  accounts: null,          // bank/cash accounts [{id,name,currency,anchorBalance,anchorDate}]
  slBaseRate: 80,          // sheet base rate: LKR per 1 SAR for SL value
  showMoneyMore: false,    // ⚙️ More tools panel open
  showAddEntry: false,     // Add entry form expanded
  bankTransferOpenYm: null, // v63 Bank Transfer (Manual) panel month
  bankTransferDraft: null,  // {ym,amount,date,note} manual expense draft
  addSearch: "",
  addCategory: "all",
  showNewProduct: false,
  newProductName: "",
  familyDocLoaded: false,  // categories/budget snapshot has arrived
  productsLoaded: false,   // products snapshot has arrived
  productsFromServer: false, // v217: server (not cache) catalogue seen
  seedVersion: 0,          // catalogue seed version already merged
  sync: {},                // collection -> {at, fromCache, pending}
  memberships: [],         // [{familyId,label,role}] known workspaces
  workspaceError: null,    // set when workspace setup truly fails
  workspaceLoading: false, // bounded by the resolve watchdog
  workspaceUnconfirmed: false, // fallback adopted before snapshot
  workspaceNotice: null,   // e.g. auto-returned to owner workspace
  subscribedFamilyId: null,
  lastSyncAt: 0,
  showForecastList: false, // End Balance: strip vs full list
  showTemplatePopup: false, // Single/Family template popup open
  expenseWindowMonth: null, expenseAddSearch: "", // End Balance -> Total Expenses window month (v45)
  templateMonth: null,     // month the template popup targets
  splitwiseRolloverMonth: null, // last month Splitwise rollover ran
  newItemDraft: null,      // Money ＋ New item draft (auto-saves)
  templateApplyWhich: null, // "single" | "family" in template popup
  monthPicker: null,       // "food" | "money" month popover open
  monthPickerYear: null,   // year shown in short month picker
  saveStatus: ""           // Saving… / ✓ Saved indicator text
};

// ---------- v64: remember tab + month across browser refresh ----------
// Active top tab (Groceries & Dine Out / Petrol / Money / Loan /
// Bank), inner tabs (Groceries|Dine Out, Add|Shop|History, Money
// category) and the month shown in each section persist in
// localStorage, so a browser refresh returns to the SAME tab and
// month instead of resetting to Groceries Add. Stored per user id
// and applied only once the role is known: an editor never lands
// on an owner-only tab (Petrol/Money/Loan/Bank) even if the owner
// used this browser before, and nothing is saved before the role
// resolves (a loading render must not overwrite the saved tab).
const NAV_STATE_KEY = "fgNavState";
const NAV_SECTIONS = ["groceries", "dineout", "petrol", "money",
  "bank", "loan"];
const NAV_OWNER_SECTIONS = ["petrol", "money", "bank", "loan"];
const navMonth = (v) =>
  v === null || /^\d{4}-(0[1-9]|1[0-2])$/.test(v || "") ? v : undefined;
function loadNavState() {
  try {
    const raw = JSON.parse(localStorage.getItem(NAV_STATE_KEY) || "null");
    if (!raw || typeof raw !== "object" || !raw.uid) return null;
    if (!NAV_SECTIONS.includes(raw.section)) return null;
    const nav = { uid: String(raw.uid), section: raw.section,
      foodInner: raw.foodInner === "dineout" ? "dineout" : "groceries",
      tab: ["add", "shop", "history"].includes(raw.tab) ? raw.tab : "add",
      foodMonth: navMonth(raw.foodMonth),
      moneyMonth: navMonth(raw.moneyMonth),
      petrolMonth: navMonth(raw.petrolMonth),
      loanMonth: navMonth(raw.loanMonth),
      moneyCatTab: typeof raw.moneyCatTab === "string" &&
        raw.moneyCatTab.length <= 40 ? raw.moneyCatTab : "all" };
    if (nav.foodMonth === undefined || nav.moneyMonth === undefined ||
        nav.petrolMonth === undefined || nav.loanMonth === undefined)
      return null;
    return nav;
  } catch (e) { return null; }
}
let pendingNavRestore = loadNavState();
let lastNavSaved = "";
let startTabAppliedFor = null;
function startTabChoice() {
  try { const v = localStorage.getItem("fgStartTab");
    return ["last","groceries","money"].includes(v) ? v : "last";
  } catch (e) { return "last"; }
}
function applyPendingNavRestore() {
  if (!state.user || !state.role) return;
  if (!pendingNavRestore) {
    if (startTabAppliedFor === state.user.uid) return;
    startTabAppliedFor = state.user.uid;
    const start = startTabChoice();
    if (start === "groceries") state.section = "groceries";
    else if (start === "money" && isOwner()) state.section = "money";
    return;
  }
  const nav = pendingNavRestore;
  pendingNavRestore = null; // one shot: explicit switches win after
  startTabAppliedFor = state.user.uid;
  if (nav.uid !== state.user.uid) return; // another user on this browser
  state.foodInner = nav.foodInner;
  state.tab = nav.tab;
  state.foodMonth = nav.foodMonth;
  state.moneyCatTab = nav.moneyCatTab;
  if (isOwner()) {
    state.section = nav.section;
    state.moneyMonth = nav.moneyMonth;
    state.petrolMonth = nav.petrolMonth;
    state.loanMonth = nav.loanMonth;
  } else {
    // Editor: Groceries & Dine Out only — owner tabs/months in the
    // saved state are dropped, never shown.
    state.section = NAV_OWNER_SECTIONS.includes(nav.section)
      ? nav.foodInner : nav.section;
  }
  const start = startTabChoice();
  if (start === "groceries") state.section = "groceries";
  else if (start === "money" && isOwner()) state.section = "money";
  if (state.section === "groceries" || state.section === "dineout")
    state.foodInner = state.section;
}
function persistNavState() {
  if (!state.user || !state.role || pendingNavRestore) return;
  const nav = { uid: state.user.uid, section: state.section,
    foodInner: state.foodInner, tab: state.tab,
    foodMonth: state.foodMonth, moneyMonth: state.moneyMonth,
    petrolMonth: state.petrolMonth, loanMonth: state.loanMonth,
    moneyCatTab: state.moneyCatTab };
  const json = JSON.stringify(nav);
  if (json === lastNavSaved) return;
  lastNavSaved = json;
  try { localStorage.setItem(NAV_STATE_KEY, json); } catch (e) {}
}
let lastTopSectionScrolled = null;
let inlineEditing = false; // an in-place editor is open; hold re-renders
let renderPending = false;
// Fast-typing guard: a snapshot re-render replaces the focused
// Money amount input (quick-amount has no id), losing value/caret
// mid-typing. While a Money field is focused and recently typed
// in, renders are queued and flushed on blur / typing idle.
let lastTypingAt = 0;
let deferredRenderTimer = null;
function isMoneyTypingField(el) {
  return !!(el && (state.section === "money" || state.section === "petrol" || state.section === "bank" || state.section === "loan") &&
    (el.tagName === "INPUT" || el.tagName === "TEXTAREA" ||
     el.isContentEditable) &&
    document.querySelector("#view")?.contains(el));
}
function queueDeferredRender() {
  renderPending = true;
  if (deferredRenderTimer) return;
  deferredRenderTimer = setTimeout(() => {
    deferredRenderTimer = null;
    if (!renderPending) return;
    // Still typing: wait for an idle gap, never replace the field.
    if (isMoneyTypingField(document.activeElement) &&
        Date.now() - lastTypingAt < 900) {
      queueDeferredRender(); return;
    }
    renderPending = false;
    render();
  }, 300);
}
let lastRenderSig = null;  // skip DOM replacement when nothing changed
let forecastScrollTop = 0; // v46 grid: preserved across live re-renders
// Scroll memory (v45): each tab/section/inner tab/month view
// remembers where the user scrolled to; leaving and coming back
// returns to the same area instead of jumping to the top.
const scrollPositions = {};
let lastScrollKey = null;
function scrollViewKey() {
  const sec = state.section;
  if (sec === "money")
    return "money|" + (state.moneyMonth || currentMonthKey()) +
      "|" + state.moneyCatTab;
  if (sec === "petrol")
    return "petrol|" + (state.petrolMonth || currentMonthKey());
  if (sec === "bank")
    return "bank|" + (state.moneyMonth || currentMonthKey());
  if (sec === "loan")
    return "loan|" + (state.loanMonth || currentMonthKey()) + "|" + state.loanPerson;
  if (sec === "dineout")
    return "dineout|" + (state.foodMonth || currentMonthKey());
  return "groceries|" + state.tab + "|" +
    (state.foodMonth || currentMonthKey()) + "|" +
    (state.tab === "add" ? state.addCategory
      : "");
}
let moneyUnsub = null;      // owner-only Money listener (dynamic)
let moneyFamilyId = null;
let workspaceResolveAttempt = 0; // stale resolves never adopt
let workspaceWatchdog = null;

// ---------- small helpers ----------
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
let amountDecimals = (() => { try {
  return localStorage.getItem("fgAmountDecimals") === "0" ? 0 : 2;
} catch (e) { return 2; } })();
const money = (n) => {
  const f = 10 ** amountDecimals;
  return (Math.round((Number(n) || 0) * f) / f)
    .toLocaleString(undefined, { minimumFractionDigits: amountDecimals,
      maximumFractionDigits: amountDecimals });
};
// Money HTML: every negative amount is red (minus sign kept);
// positive/zero stay normal. mny() for plain amounts, mnySigned()
// for +x / −x displays. Plain money() stays for toasts/titles/text.
const mny = (n, suffix = "") => {
  const v = Math.round((Number(n) || 0) * 100) / 100;
  return v < 0 ? `<span class="neg">${money(v)}${suffix}</span>`
               : money(v) + suffix;
};
const mnySigned = (n, suffix = "") => {
  const v = Math.round((Number(n) || 0) * 100) / 100;
  if (v < 0) return `<span class="neg">−${money(Math.abs(v))}${suffix}</span>`;
  return (v > 0 ? "+" : "") + money(v) + suffix;
};

// ---------- easy flexible input (v23) ----------
// Amounts accept commas/spaces, +/-, and k suffix: "1,500", "2.5k",
// "-300", "+45.50". Returns NaN for anything else.
function parseAmountInput(raw) {
  if (typeof raw === "number") return raw;
  let s = String(raw ?? "").trim().replace(/,/g, "").replace(/\s+/g, "");
  if (!s) return NaN;
  let mult = 1;
  if (/[kK]$/.test(s)) { mult = 1000; s = s.slice(0, -1); }
  if (!/^[+-]?(\d+(\.\d*)?|\.\d+)$/.test(s)) return NaN;
  return Math.round(Number(s) * mult * 100) / 100;
}
// Fuzzy name score: exact > prefix > word-prefix > includes >
// subsequence ("chkn" -> Chicken). -1 = no match.
function fuzzyScore(query, name) {
  const q = String(query || "").trim().toLowerCase();
  const n = String(name || "").trim().toLowerCase();
  if (!q) return 0;
  if (!n) return -1;
  if (n === q) return 100;
  if (n.startsWith(q)) return 90 - Math.min(9, n.length - q.length);
  if (n.split(/[^a-z0-9]+/).some((w) => w.startsWith(q))) return 80;
  const idx = n.indexOf(q);
  if (idx >= 0) return 70 - Math.min(9, idx);
  let i = 0;
  for (const ch of n) if (ch === q[i]) i++;
  return i === q.length ? 40 : -1;
}
function rankSuggestions(list, query, nameOf, boostOf = () => 0, limit = 8) {
  return list.map((item) => ({ item,
      score: fuzzyScore(query, nameOf(item)) + (boostOf(item) || 0) }))
    .filter((x) => x.score >= 40 || !String(query || "").trim())
    .sort((a, b) => b.score - a.score ||
      String(nameOf(a.item)).localeCompare(String(nameOf(b.item))))
    .slice(0, limit).map((x) => x.item);
}
const suggestHtml = (items, attr, labelOf, metaOf) => items.length
  ? `<div class="suggest-list" role="listbox">${items.map((it) => `
      <button type="button" class="suggest-row" ${attr(it)}>
        <span class="suggest-name">${esc(labelOf(it))}</span>
        <span class="suggest-meta">${esc(metaOf(it))}</span>
      </button>`).join("")}</div>` : "";
const itemTotal = (i) => (Number(i.quantity) || 0) * (Number(i.price) || 0);
const byName = (a, b) => String(a.name).localeCompare(String(b.name));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
const cap = (s) => String(s || "").replace(/\b\w/g, (c) => c.toUpperCase());

let toastTimer = null;
function toast(message, ms = 2600) {
  const el = $("#toast");
  el.textContent = message;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, ms);
}

// v218: surface the EXACT failure (code + message), never a
// generic "try again" — silent restore failure hid the
// 551 -> 301 catalogue shrink for a day.
const exactErr = (err) =>
  "[" + (err?.code || "error") + "] " +
  String(err?.message || err || "unknown error").slice(0, 220);
let lastExactErrAt = 0, lastExactErrText = "";
function toastExactError(prefix, err) {
  if (noteQuotaError(err)) return; // clear quota message shown
  const text = prefix + " " + exactErr(err);
  const now = Date.now();
  if (text === lastExactErrText && now - lastExactErrAt < 30000)
    return;
  lastExactErrText = text; lastExactErrAt = now;
  toast(text);
}
// v235 QUOTA CIRCUIT BREAKER: Spark free tier = 50k reads +
// 20k writes/day. Live usage hit writes 20,004 / reads 177k —
// every retry/probe/listener-restart after that only made it
// worse and entries silently reverted. On ANY quota error we
// STOP all Firestore retries until the daily reset (midnight
// Pacific ≈ 08:00 UTC), keep entries journaled on device, and
// say so clearly. Manual green-dot tap tests ONE entry only.
const QUOTA_KEY = "fgQuotaBlockedUntil";
let quotaToastAt = 0;
function isQuotaError(err) {
  return err?.httpStatus === 429 ||
    /resource-exhausted|quota|RESOURCE_EXHAUSTED/i.test(
      String(err?.code || "") + " " + String(err?.message || "") +
      " " + String(err?.firestoreStatus || ""));
}
function quotaBlockedUntil() {
  try { return Number(localStorage.getItem(QUOTA_KEY) || 0); }
  catch (e) { return 0; }
}
function quotaBlocked() { return Date.now() < quotaBlockedUntil(); }
function quotaMessage() {
  const until = quotaBlockedUntil();
  return "⛔ Firestore daily quota full — sync paused" +
    (until ? " until " + new Date(until).toLocaleString(
      undefined, { day: "numeric", month: "short",
        hour: "numeric", minute: "2-digit" }) : "") +
    ". Entries kept safe on this device — do not re-enter.";
}
function noteQuotaError(err) {
  if (!isQuotaError(err)) return false;
  const now = new Date();
  let reset = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(),
    now.getUTCDate(), 8, 0, 0);
  if (reset <= Date.now()) reset += 24 * 3600 * 1000;
  try { localStorage.setItem(QUOTA_KEY, String(reset)); }
  catch (e) {}
  if (Date.now() - quotaToastAt > 3600000) {
    quotaToastAt = Date.now();
    toast(quotaMessage(), 12000);
  }
  try { renderNet(); } catch (e) {}
  return true;
}
function quotaError() {
  const e = new Error(quotaMessage());
  e.code = "resource-exhausted"; e.httpStatus = 429;
  return e;
}
function confirmDialog(message, okLabel = "Yes, do it") {
  return new Promise((resolve) => {
    const dlg = $("#confirm-dialog");
    $("#confirm-message").textContent = message;
    $("#confirm-ok").textContent = okLabel;
    let settled=false;
    const done = (value) => { if(settled) return; settled=true;
      try{ if(dlg.open) dlg.close(); }catch(e){} resolve(value); };
    $("#confirm-ok").onclick = () => done(true);
    $("#confirm-cancel").onclick = () => done(false);
    dlg.oncancel = () => done(false);
    dlg.onclick = (e) => { if (e.target === dlg) done(false); };
    try {
      if (dlg.open) dlg.close();
      if (typeof dlg.showModal === "function") dlg.showModal();
      else done(window.confirm(message));
    } catch(e){ done(window.confirm(message)); }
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
    dlg.onclick = (e) => { if (e.target === dlg) done(null); };
    dlg.showModal();
    input.focus();
    input.select();
  });
}


// ============================================================
//  Auto-save indicator + Undo/Redo (Ctrl+Z, like a reset)
//  Every edit auto-saves immediately (blur/Enter/change) — no
//  Save button needed. Before a Money change we snapshot ONLY
//  the affected docs (month plans / entries / accounts /
//  templates / budgets), so ↩ Undo restores exactly those and
//  the sheet equations recompute from the restored data.
//  Stacks live in memory + sessionStorage (per workspace), so
//  undo survives a reload in the same tab session.
// ============================================================
let savePending = 0;
let saveHideTimer = null;
let saveStuckTimer = null;
const SAVE_INDICATOR_TIMEOUT_MS = 8000;
function setSaveIndicator(text, cls = "", hideAfter = 0) {
  state.saveStatus = text;
  document.querySelectorAll(".save-indicator").forEach((el) => {
    el.textContent = text;
    el.className = "save-indicator " + cls +
      (el.id === "save-indicator" ? "" : " save-indicator-inline");
    el.hidden = !text;
  });
  clearTimeout(saveHideTimer);
  if (hideAfter) saveHideTimer = setTimeout(() => {
    if (!savePending) setSaveIndicator("");
  }, hideAfter);
}
function beginSave() {
  savePending++;
  setSaveIndicator("Saving…", "saving");
  // A Firestore write can stay pending a long time (offline /
  // slow ack). The indicator must never sit on "Saving…" for
  // minutes: after the timeout the change is on this phone and
  // syncing in the background — say so and clear the pill.
  clearTimeout(saveStuckTimer);
  saveStuckTimer = setTimeout(() => {
    // v233: a save still in flight is NEVER "✓ Saved" — that
    // false Saved (tally 0 on screen, -94.07 after hard
    // refresh) hid writes that had not reached the server.
    if (savePending)
      setSaveIndicator("Syncing…", "saving");
  }, SAVE_INDICATOR_TIMEOUT_MS);
}
function endSave(ok = true) {
  savePending = Math.max(0, savePending - 1);
  if (savePending) return;
  clearTimeout(saveStuckTimer);
  if (ok && journalPendingCount())
    setSaveIndicator("Syncing…", "saving");
  else if (ok) setSaveIndicator("✓ Saved", "saved", 1800);
  else setSaveIndicator("⚠️ Could not save", "save-error", 3200);
}
async function withSaveIndicator(fn) {
  beginSave();
  try { const r = await fn(); endSave(true); return r; }
  catch (err) { endSave(false); throw err; }
}

const cloneData = (v) => v == null ? v
  : (typeof structuredClone === "function"
      ? structuredClone(v) : JSON.parse(JSON.stringify(v)));
let undoStack = [];
let redoStack = [];
let undoTxnDepth = 0;
let applyingUndo = false;
let undoLoadedFor = null;
const undoStorageKey = () =>
  "fgMoneyUndo:" + (state.familyId || (DEMO_MODE ? "demo" : ""));
function persistUndoStacks() {
  try {
    let undo = undoStack.slice(-30), redo = redoStack.slice(-30);
    let raw = JSON.stringify({ undo, redo });
    // Session storage is small; a full import snapshot can be
    // large. Drop oldest entries until it fits (in-memory stack
    // keeps everything for this session regardless).
    while (raw.length > 1500000 && (undo.length > 1 || redo.length)) {
      if (undo.length > 1) undo = undo.slice(1);
      else redo = redo.slice(1);
      raw = JSON.stringify({ undo, redo });
    }
    if (raw.length <= 1500000)
      sessionStorage.setItem(undoStorageKey(), raw);
  } catch (e) { /* private mode / quota: memory-only undo */ }
}
function loadUndoStacks() {
  const key = undoStorageKey();
  if (undoLoadedFor === key) return;
  undoLoadedFor = key;
  undoStack = []; redoStack = [];
  try {
    const raw = sessionStorage.getItem(key);
    if (raw) {
      const data = JSON.parse(raw);
      if (Array.isArray(data.undo)) undoStack = data.undo;
      if (Array.isArray(data.redo)) redoStack = data.redo;
    }
  } catch (e) { /* memory-only */ }
}
// Scope: {plans:[ym], docs:{money:[id],history:[id],...},
//         accounts:true, templates:true, budgets:true,
//         familyBudget:true}
function captureUndoPatch(scope = {}) {
  const patch = {};
  if (scope.plans?.length) {
    patch.plans = {};
    for (const ym of scope.plans)
      patch.plans[ym] = state.monthPlans[ym]
        ? cloneData(state.monthPlans[ym]) : null;
  }
  if (scope.docs) {
    patch.docs = {};
    for (const [col, ids] of Object.entries(scope.docs)) {
      patch.docs[col] = {};
      for (const id of ids || []) {
        const doc = (state[col] || []).find((d) => d.id === id);
        patch.docs[col][id] = doc ? cloneData(doc) : null;
      }
    }
  }
  if (scope.accounts) patch.accounts = {
    accounts: cloneData(state.accounts),
    slBaseRate: state.slBaseRate,
    splitwiseRolloverMonth: state.splitwiseRolloverMonth };
  if (scope.templates)
    patch.templates = cloneData(state.moneyTemplates);
  if (scope.budgets) patch.budgets = cloneData(state.budgets);
  if (scope.familyBudget) patch.familyBudget = state.budget;
  return patch;
}
function scopeFromPatch(patch) {
  const scope = {};
  if (patch.plans) scope.plans = Object.keys(patch.plans);
  if (patch.docs) {
    scope.docs = {};
    for (const [col, docs] of Object.entries(patch.docs))
      scope.docs[col] = Object.keys(docs);
  }
  if (patch.accounts) scope.accounts = true;
  if ("templates" in patch) scope.templates = true;
  if ("budgets" in patch) scope.budgets = true;
  if ("familyBudget" in patch) scope.familyBudget = true;
  return scope;
}
function pushUndoEntry(label, before) {
  if (applyingUndo || !before) return;
  // Money undo is owner-only (editors never see Money); grocery /
  // dine-out edit snapshots are fine for whoever made the edit.
  undoStack.push({ label, before, at: Date.now(),
                   familyId: state.familyId });
  if (undoStack.length > 30) undoStack = undoStack.slice(-30);
  redoStack = [];
  persistUndoStacks();
}
// Run fn as one undoable change: snapshot affected docs BEFORE
// the auto-save, push one stack entry (nested calls fold in).
async function withMoneyUndo(label, scope, fn) {
  if (undoTxnDepth > 0 || applyingUndo) return fn();
  const before = captureUndoPatch(scope);
  undoTxnDepth++;
  try {
    const result = await fn();
    const after = captureUndoPatch(scope);
    if (JSON.stringify(before) !== JSON.stringify(after))
      pushUndoEntry(label, before);
    return result;
  } catch (err) {
    // Partial writes (e.g. import) still deserve an undo path.
    const after = captureUndoPatch(scope);
    if (JSON.stringify(before) !== JSON.stringify(after))
      pushUndoEntry(label, before);
    throw err;
  } finally { undoTxnDepth--; }
}
async function applyUndoPatch(patch) {
  // Mutate local state first so figures recompute instantly,
  // then persist the restored docs.
  if (patch.plans) for (const [ym, plan] of Object.entries(patch.plans)) {
    if (plan) state.monthPlans[ym] = cloneData(plan);
    else delete state.monthPlans[ym];
  }
  if (patch.docs) for (const [col, docs] of Object.entries(patch.docs)) {
    for (const [id, doc] of Object.entries(docs)) {
      if (col === "products" && !doc) continue; // v217 anti-shrink
      state[col] = (state[col] || []).filter((d) => d.id !== id);
      if (doc) state[col].push(cloneData(doc));
    }
  }
  if (patch.accounts) {
    state.accounts = cloneData(patch.accounts.accounts);
    state.slBaseRate = patch.accounts.slBaseRate;
    state.splitwiseRolloverMonth =
      patch.accounts.splitwiseRolloverMonth;
    state.accountsLoaded = true;
    if (typeof hasAccountAnchors === "function" &&
        hasAccountAnchors(state.accounts)) backupAccounts();
    else {
      try { localStorage.removeItem(accountsBackupKey()); }
      catch (e) {}
    }
  }
  if ("templates" in patch)
    state.moneyTemplates = cloneData(patch.templates);
  if ("budgets" in patch) state.budgets = cloneData(patch.budgets);
  if ("familyBudget" in patch) state.budget = patch.familyBudget;
  render();
  if (DEMO_MODE) { demoStore.save(); return; }
  const ops = [];
  if (patch.plans) for (const [ym, plan] of Object.entries(patch.plans))
    ops.push(plan
      ? ["set", docRef("money", PLAN_DOC_PREFIX + ym), { plan }]
      : ["delete", docRef("money", PLAN_DOC_PREFIX + ym)]);
  if (patch.docs) for (const [col, docs] of Object.entries(patch.docs))
    for (const [id, doc] of Object.entries(docs)) {
      if (col === "products" && !doc) continue; // v217 anti-shrink
      if (!doc) {
        const pending = pendingDocWrites.get(col + "/" + id);
        if (pending) pending.cancelled = true;
        ops.push(["delete", docRef(col, id)]);
      }
      else { const { id: _id, ...rest } = doc;
             ops.push(["set", docRef(col, id), rest]); }
    }
  if (patch.accounts) ops.push(["set", docRef("money", ACCOUNTS_DOC_ID),
    sanitizeAccountsPayload(state.accounts, state.slBaseRate,
      state.splitwiseRolloverMonth || null),
    { merge: true }]);
  if ("templates" in patch) ops.push(["set",
    docRef("money", TEMPLATES_DOC_ID),
    { templates: state.moneyTemplates }, { merge: true }]);
  if ("budgets" in patch) ops.push(["set",
    docRef("money", BUDGETS_MARKER_ID),
    { budgets: state.budgets }, { merge: true }]);
  const writeBatch = fb?.fsMod?.writeBatch;
  if (writeBatch) {
    for (let n = 0; n < ops.length; n += 400) {
      const batch = writeBatch(fb.db);
      for (const [kind, ref, data, opts] of ops.slice(n, n + 400)) {
        if (kind === "delete") batch.delete(ref);
        else if (opts) batch.set(ref, data, opts);
        else batch.set(ref, data);
      }
      await batch.commit();
    }
  } else {
    for (const [kind, ref, data, opts] of ops) {
      if (kind === "delete") await fb.fsMod.deleteDoc(ref);
      else if (opts) await fb.fsMod.setDoc(ref, data, opts);
      else await fb.fsMod.setDoc(ref, data);
    }
  }
  if ("familyBudget" in patch)
    await fb.fsMod.updateDoc(familyDocRef(),
      { monthlyBudget: state.budget === null ? 0 : state.budget });
  syncFoodPoolMirror();
  render();
}
async function doUndoRedo(direction) {
  loadUndoStacks();
  const from = direction === "undo" ? undoStack : redoStack;
  const to = direction === "undo" ? redoStack : undoStack;
  const entry = from[from.length - 1];
  if (!entry) {
    toast(direction === "undo" ? "Nothing to undo" : "Nothing to redo");
    return;
  }
  // Undo/redo must not change a frozen month (budget or actual).
  const frozenTouched = [
    ...Object.keys(entry.before.plans || {}),
    ...Object.values(entry.before.docs || {}).flatMap((docs) =>
      Object.entries(docs).flatMap(([id, doc]) => {
        const cur = [...(state.money || []), ...(state.history || []),
          ...(state.dineout || [])].find((d) => d.id === id);
        return [doc?.date, cur?.date].filter(Boolean)
          .map((d) => monthKeyOf(d));
      })),
  ].filter((ym) => /^\d{4}-\d{2}$/.test(ym) && isMonthFrozen(ym));
  if (frozenTouched.length) {
    guardMonthOpen(frozenTouched[0]);
    return;
  }
  from.pop();
  // Snapshot current state of the same docs = the redo/undo entry.
  const current = captureUndoPatch(scopeFromPatch(entry.before));
  applyingUndo = true;
  try {
    await withSaveIndicator(() => applyUndoPatch(entry.before));
    to.push({ label: entry.label, before: current, at: Date.now(),
              familyId: state.familyId });
    persistUndoStacks();
    toast((direction === "undo" ? "↩ Undid: " : "↪ Redid: ") +
          entry.label);
  } catch (err) {
    console.error(err);
    from.push(entry); // keep it so the user can retry
    toast("Could not " + direction + " — check connection.");
  } finally {
    applyingUndo = false;
    lastRenderSig = null;
    render();
    if (state.showTemplatePopup) renderTemplatePopup();
  }
}
const undoMoneyChange = () => doUndoRedo("undo");
const redoMoneyChange = () => doUndoRedo("redo");
// Auto-save a details form on change/blur (no Save button):
// collect() returns the patch object; save(patch) persists it.
// Only saves when something actually changed.
function bindAutoSaveForm(form, collect, save) {
  let last = JSON.stringify(collect());
  let timer = null, saving = null;
  const flush = async () => {
    clearTimeout(timer);
    if (saving) await saving;
    const patch = collect();
    const sig = JSON.stringify(patch);
    if (sig === last) return true;
    saving = (async () => {
      try { await save(patch); last = sig; return true; }
      catch (err) {
        console.error(err); toast("Could not save — try again.");
        return false;
      } finally { saving = null; }
    })();
    return saving;
  };
  const schedule = () => {
    clearTimeout(timer);
    timer = setTimeout(flush, 1200); // v235: fewer writes while typing
  };
  form.addEventListener("input", schedule);
  form.addEventListener("change", flush);
  form.addEventListener("focusout", schedule);
  form.addEventListener("submit", (e) => { e.preventDefault(); flush(); });
  return flush;
}
const autoSaveHintHtml = "";

// v229: true while a force sync refresh (resume/tab/manual)
// is revalidating the session + restarting every listener.
let syncRefreshing = false;
// ---------- online / offline indicator ----------
function renderNet() {
  const online = navigator.onLine;
  for (const [dot, text] of [["#net-dot", "#net-text"],
                             ["#login-net-dot", "#login-net-text"]]) {
    const d = $(dot), t = $(text);
    if (d) d.classList.toggle("offline", !online);
    if (t) t.textContent = !online ? "Offline"
      : quotaBlocked() ? "⛔ Quota full" +
          (journalPendingCount()
            ? " (" + journalPendingCount() + " safe)" : "")
      : journalPendingCount()
        ? "Syncing… (" + journalPendingCount() + ")" +
          (lastSyncErrorText ? " ⚠️" : "")
        : syncRefreshing ? "Syncing…" : "";
  }
}
window.addEventListener("online", renderNet);
window.addEventListener("offline", renderNet);


// ============================================================
//  v208 live-sync journal (ONLY change from v95 besides the
//  memory cache below and version stamps; UI/entries exact).
//  Every Firestore write is recorded in localStorage BEFORE
//  it is sent and removed only on server ack. On load /
//  online / focus it replays to the path captured at edit
//  time, so a phone edit reaches PC + shared editor live and
//  cannot be lost by closing the app or a hung write.
//  Derived system docs (families/users top docs, catalogue
//  seed) are never journaled: they already exist on the
//  server and journaling them pinned Syncing… on 30 Dec.
// ============================================================
const JOURNAL_KEY = "fgOutbox:v208";
let journalRaw = null; // unwrapped Firestore write functions
let journalReplaying = false;
let journalMem = null; // quota fallback: never lose entries silently
let journalQuotaToastAt = 0;
let journalErrorToastAt = 0;
const journalInFlight = new Map(); // entry id -> startedAt
function journalLoad() {
  if (journalMem) return journalMem;
  try {
    const list = JSON.parse(localStorage.getItem(JOURNAL_KEY) || "[]");
    return Array.isArray(list) ? list.filter((e) => e &&
      Array.isArray(e.path) && e.path.length % 2 === 0 &&
      e.path.every((s) => typeof s === "string" && s &&
        s !== "null" && s !== "undefined") &&
      ["set","update","delete"].includes(e.kind) &&
      // v217 anti-shrink: a stale journaled catalogue delete must
      // never replay and shrink Products (551 -> 301 live).
      !(e.kind === "delete" && e.path[e.path.length - 2] === "products") &&
      // v222: a journaled write to a Firestore-reserved __.*__
      // ID can never land — drop it instead of retrying forever.
      !isFirestoreReservedId(e.path[e.path.length - 1])) : [];
  } catch (e) { return []; }
}
function journalSave(list) {
  try {
    localStorage.setItem(JOURNAL_KEY, JSON.stringify(list));
    journalMem = null;
    return true;
  } catch (e) {
    // v232: quota/full storage must never silently drop a user
    // entry (refresh then reverts it, tally back to -94.07).
    // Prune derived system/plan/product entries first, retry,
    // and keep the full list in memory + say so exactly.
    const isUserDoc = (x) => ["items","history","dineout"]
      .includes(x.path?.[2]) ||
      (x.path?.[2] === "money" &&
       !String(x.path?.[3] || "").startsWith("sys-") &&
       !String(x.path?.[3] || "").startsWith(PLAN_DOC_PREFIX));
    const pruned = list.filter(isUserDoc);
    try {
      localStorage.setItem(JOURNAL_KEY, JSON.stringify(pruned));
      journalMem = list.length > pruned.length ? list : null;
      return true;
    } catch (e2) {
      journalMem = list;
      console.warn("journal save", e2);
      if (Date.now() - journalQuotaToastAt > 60000) {
        journalQuotaToastAt = Date.now();
        toast("⚠️ Device storage full — entries kept on screen, " +
          "do not refresh until Syncing clears.", 8000);
      }
      return false;
    }
  }
}
// v232 ROOT FIX (entries revert on refresh, tally -94.07):
// a server snapshot used to REPLACE state wholesale, wiping
// optimistic/journaled docs whose write had not landed yet —
// and after a refresh the journal was never re-applied to the
// UI, so cable/chicken/bread + bank 0.57 + friend 60 looked
// unrecorded until (slow, sequential) replay finished. Now
// every snapshot is overlaid with pending journal intent for
// that collection: set/update docs appear, deletes stay gone,
// immediately on load and on every snapshot, until acked.
function journalOverlayDocs(collection, fid, docs) {
  if (DEMO_MODE || !state.user) return docs;
  const mine = journalLoad().filter((e) =>
    (!e.uid || e.uid === state.user.uid) &&
    e.path.length === 4 && e.path[0] === "families" &&
    e.path[1] === fid && e.path[2] === collection);
  if (!mine.length) return docs;
  const byId = new Map(docs.map((d) => [d.id, d]));
  for (const e of mine) {
    const id = e.path[3];
    if (e.kind === "delete") byId.delete(id);
    else if (e.merge && byId.has(id))
      byId.set(id, { ...byId.get(id), ...(e.data || {}), id });
    else byId.set(id, { ...(e.data || {}), id });
  }
  return [...byId.values()];
}
// One-time salvage from today's (30 Dec) journals: keep only
// real user docs (items/history/dineout/money entries,
// products non-seed, invites); drop system/seed/plan/account/
// template entries that poisoned sync. Their data restore is
// a separate, explicit step — never a silent journal replay.
function journalSalvageOld() {
  try {
    if (localStorage.getItem(JOURNAL_KEY)) return;
    const kept = [];
    const _keys = [];
    for (let i = 0; i < localStorage.length; i++)
      _keys.push(localStorage.key(i));
    for (const k of _keys) {
      if (!k.startsWith("fgOutbox:") || k === JOURNAL_KEY) continue;
      let old = [];
      try { old = JSON.parse(localStorage.getItem(k) || "[]"); }
      catch (e) {}
      for (const e of Array.isArray(old) ? old : []) {
        const path = Array.isArray(e?.path) ? e.path
          : e?.fid && e?.collection && e?.docId
            ? ["families", e.fid, e.collection, e.docId] : null;
        if (!path || path.length !== 4 || path[0] !== "families")
          continue;
        const col = path[2], id = String(path[3]);
        if (!["items","history","dineout","money","products"]
            .includes(col)) continue;
        if (id.startsWith("__") || id.startsWith("seed_")) continue;
        if (!["set","update","delete"].includes(e.kind)) continue;
        if (col === "products" && e.kind === "delete") continue;
        if (e.kind !== "delete" &&
            (!e.data || typeof e.data !== "object")) continue;
        kept.push({ id: uid(), path, kind: e.kind,
          data: e.kind === "delete" ? null : e.data,
          merge: e.kind === "update",
          at: Number(e.at) || Date.now(), attempts: 0,
          nextRetryAt: 0, uid: e.uid || null });
      }
      localStorage.removeItem(k);
    }
    if (kept.length) journalSave(kept);
  } catch (e) { /* journal starts empty */ }
}
function journalPendingCount() {
  if (DEMO_MODE || !state.user) return 0;
  return journalLoad().filter((e) =>
    !e.uid || e.uid === state.user.uid).length;
}
const journalSkipPath = (path) =>
  (path.length === 2 &&
    (path[0] === "families" || path[0] === "users")) ||
  (path[path.length - 2] === "products" &&
    (String(path[path.length - 1]).startsWith("seed_") ||
     path[path.length - 1] === SEED_MARKER_ID ||
     path[path.length - 1] === LEGACY_SEED_MARKER_ID));
function journalHasSentinel(v, depth = 0) {
  if (!v || typeof v !== "object" || depth > 6) return false;
  if (v._methodName || v._delegate ||
      /FieldValue|FieldPath/.test(v.constructor?.name || ""))
    return true;
  return Object.values(v).some((x) =>
    journalHasSentinel(x, depth + 1));
}
function journalAdd(kind, path, data, merge) {
  // v217: catalogue deletes are never journaled for replay.
  if (kind === "delete" && path[path.length - 2] === "products")
    return null;
  if (DEMO_MODE || !state.user || journalSkipPath(path) ||
      journalHasSentinel(data)) return null;
  let clean = null;
  try { clean = data == null ? null
    : JSON.parse(JSON.stringify(data)); } catch (e) { return null; }
  const at = Date.now();
  if (clean && typeof clean === "object") clean._syncAt = at;
  const entry = { id: uid(), path, kind, data: clean,
    merge: !!merge, at, attempts: 0, nextRetryAt: 0,
    uid: state.user.uid };
  // Coalesce per document: set/delete supersede, update
  // merges into a pending set/update. Newest intent only.
  const rest = [], prior = [];
  for (const e of journalLoad())
    (JSON.stringify(e.path) === JSON.stringify(path) &&
     (!e.uid || e.uid === entry.uid) ? prior : rest).push(e);
  const last = prior[prior.length - 1];
  if (kind === "update" && last &&
      (last.kind === "set" || last.kind === "update")) {
    entry.kind = last.kind; entry.merge = last.merge;
    entry.data = { ...(last.data || {}), ...clean };
  }
  journalSave([...rest, entry]);
  renderNet();
  return entry;
}
function journalAck(id) {
  if (!id) return;
  journalInFlight.delete(id);
  journalSave(journalLoad().filter((e) => e.id !== id));
  renderNet();
}
// v233 ROOT FIX (Saved + tally 0, hard refresh back to
// -94.07, all entries gone): a journal entry was acked (and
// "✓ Saved" shown) on the local write promise alone, with no
// proof the server held the doc — so a write stranded by the
// v229 disableNetwork cycle / a dead socket looked saved,
// the journal emptied, and the next hard refresh honestly
// reverted to the server's fixed old value. Now an entry is
// acked ONLY after a server read-back proves it: set/update
// doc exists with _syncAt >= entry time, delete doc is gone.
// Until then it stays journaled (overlay keeps it on screen
// across refresh) and the UI says Syncing, never Saved.
// v235: NO server read-back per write (that doubled read
// quota). An SDK write promise resolving IS the server ack;
// a REST write response carries the stored doc/_syncAt.
async function journalAckVerified(entry) {
  if (!entry) return true;
  journalAck(entry.id);
  return true;
}

// v234 ROOT FIX (Syncing never clears, writes never reach
// server, NO error): a Firestore SDK write promise only
// settles on server ack/reject. If the SDK mutation queue is
// wedged (INTERNAL ASSERTION / dead socket / quota retry),
// every write hangs forever with no error, reads keep
// working, and replaying into the same queue only stacks
// more mutations behind the stuck one. Diagnosis + cure is
// a DIRECT write path that bypasses the SDK queue entirely:
// Firestore REST (PATCH/DELETE with the user's ID token).
// It either lands the doc (verified from the response) or
// returns the EXACT server error immediately — HTTP status +
// Firestore status/message (403 PERMISSION_DENIED = rules/
// auth, 429 RESOURCE_EXHAUSTED = daily quota, 400 = bad doc)
// — instead of silent hanging. Replay now goes direct-first;
// a fresh SDK write that times out / fails verification
// falls back to direct before giving up.
let lastSyncErrorText = "";
function restValue(v) {
  if (v === null || v === undefined) return { nullValue: null };
  if (typeof v === "boolean") return { booleanValue: v };
  if (typeof v === "number") {
    if (Number.isNaN(v)) return { doubleValue: "NaN" };
    if (!Number.isFinite(v))
      return { doubleValue: v > 0 ? "Infinity" : "-Infinity" };
    return Number.isSafeInteger(v)
      ? { integerValue: String(v) } : { doubleValue: v };
  }
  if (typeof v === "string") return { stringValue: v };
  if (Array.isArray(v)) return { arrayValue: v.length
    ? { values: v.map(restValue) } : {} };
  const fields = {};
  for (const [k, val] of Object.entries(v))
    if (val !== undefined) fields[k] = restValue(val);
  return { mapValue: { fields } };
}
const restFieldPath = (k) =>
  /^[A-Za-z_][A-Za-z0-9_]*$/.test(k) ? k
    : "`" + String(k).replace(/\\/g, "\\\\")
        .replace(/`/g, "\\`") + "`";
async function restFetch(url, opts = {}) {
  const user = fb?.auth?.currentUser || authCurrentUser;
  if (!user?.getIdToken) {
    const e = new Error("no signed-in user for direct write");
    e.code = "auth/no-current-user"; throw e;
  }
  const token = await journalTimeout(user.getIdToken(), 8000,
    "auth token (direct write)");
  const ctl = typeof AbortController === "function"
    ? new AbortController() : null;
  const timer = ctl
    ? setTimeout(() => ctl.abort(), 15000) : null;
  let resp;
  try {
    resp = await fetch(url, { ...opts,
      signal: ctl?.signal,
      headers: { Authorization: "Bearer " + token,
        "Content-Type": "application/json" } });
  } catch (e) {
    const err = new Error("direct write network failed: " +
      String(e?.message || e));
    err.code = e?.name === "AbortError"
      ? "deadline-exceeded" : "unavailable";
    throw err;
  } finally { if (timer) clearTimeout(timer); }
  const text = await resp.text().catch(() => "");
  let body = null;
  try { body = text ? JSON.parse(text) : null; } catch (e) {}
  if (!resp.ok) {
    const fe = body?.error || {};
    const err = new Error(
      "Firestore direct write HTTP " + resp.status +
      (fe.status ? " " + fe.status : "") + ": " +
      String(fe.message || text || resp.statusText)
        .slice(0, 300));
    err.code = "firestore-rest-" + resp.status +
      (fe.status ? "-" + String(fe.status).toLowerCase() : "");
    err.httpStatus = resp.status;
    err.firestoreStatus = fe.status || "";
    throw err;
  }
  return body;
}
const restDocUrl = (path) =>
  "https://firestore.googleapis.com/v1/projects/" +
  encodeURIComponent(FB.projectId) +
  "/databases/(default)/documents/" +
  path.map(encodeURIComponent).join("/");
function restSyncAtOf(doc) {
  const v = doc?.fields?._syncAt;
  return Number(v?.integerValue ?? v?.doubleValue ?? 0) || 0;
}
// True when a NEWER journal entry for the same doc supersedes
// this one — never land stale data over it.
function journalSuperseded(entry) {
  return journalLoad().some((e) => e.id !== entry.id &&
    e.at > entry.at &&
    JSON.stringify(e.path) === JSON.stringify(entry.path) &&
    (!e.uid || e.uid === entry.uid));
}
function journalMarkRetry(entry, err) {
  noteQuotaError(err);
  lastSyncErrorText = isQuotaError(err)
    ? quotaMessage() : exactErr(err);
  const list = journalLoad();
  const cur = list.find((x) => x.id === entry.id);
  if (cur) {
    cur.attempts = (Number(cur.attempts) || 0) + 1;
    // v235: slow backoff 30s→2m→10m→30m→1h, never a storm.
    cur.nextRetryAt = Date.now() +
      [30000, 120000, 600000, 1800000, 3600000]
        [Math.min(cur.attempts - 1, 4)];
    cur.lastError = lastSyncErrorText.slice(0, 300);
    journalSave(list);
  }
  renderNet();
}
async function journalDirectWrite(entry) {
  if (!entry) return true;
  if (journalSuperseded(entry)) return true; // newer intent wins
  const url = restDocUrl(entry.path);
  if (entry.kind === "delete") {
    try { await restFetch(url, { method: "DELETE" }); }
    catch (e) { if (e.httpStatus !== 404) throw e; }
    journalAck(entry.id);
    if (!journalPendingCount()) lastSyncErrorText = "";
    return true;
  }
  const data = entry.data || {};
  const fields = {};
  for (const [k, v] of Object.entries(data))
    if (v !== undefined) fields[k] = restValue(v);
  let patchUrl = url;
  if (entry.merge || entry.kind === "update") {
    const mask = Object.keys(fields)
      .map((k) => "updateMask.fieldPaths=" +
        encodeURIComponent(restFieldPath(k))).join("&");
    if (mask) patchUrl += "?" + mask;
  }
  const doc = await restFetch(patchUrl, { method: "PATCH",
    body: JSON.stringify({ fields }) });
  let serverAt = restSyncAtOf(doc);
  if (serverAt < entry.at) {
    // Response may omit fields under a mask; read back once.
    const got = await restFetch(url, { method: "GET" })
      .catch(() => null);
    serverAt = restSyncAtOf(got);
  }
  if (serverAt < entry.at) {
    const err = new Error("direct write not confirmed: " +
      entry.path.join("/") + " server _syncAt=" + serverAt +
      " entry=" + entry.at);
    err.code = "sync-verify-failed";
    throw err;
  }
  journalAck(entry.id);
  if (!journalPendingCount()) lastSyncErrorText = "";
  return true;
}
function syncErrorHint(err) {
  if (err?.httpStatus === 429 ||
      /resource-exhausted|quota/i.test(
        String(err?.code || "") + " " +
        String(err?.message || "")))
    return " Firestore daily quota reached — writes resume" +
      " after the daily reset.";
  if (err?.httpStatus === 403)
    return " Rules/auth rejected the write (see exact error).";
  if (err?.httpStatus === 401)
    return " Sign-in token rejected — sign in again.";
  return "";
}
const journalTimeout = (p, ms, label) => Promise.race([
  Promise.resolve(p),
  new Promise((_, rej) => setTimeout(() => {
    const e = new Error(label + " timed out");
    e.code = "deadline-exceeded"; rej(e);
  }, ms))]);
async function journalWrite(kind, ref, data, opts) {
  const path = String(ref?.path || "").split("/").filter(Boolean);
  const entry = path.length % 2 === 0
    ? journalAdd(kind, path, kind === "delete" ? null : data,
        kind === "update" || !!opts?.merge) : null;
  const sendData = entry?.data ?? data;
  if (quotaBlocked()) {
    // v235: do not burn quota / hang. Journaled entry stays
    // safe on device; unjournaled derived writes just stop.
    if (entry) { journalMarkRetry(entry, quotaError());
      throw quotaError(); }
    throw quotaError();
  }
  if (entry) {
    // v235: ONE direct REST write only. Before: SDK write +
    // verify read + REST fallback = up to 2 writes + 1 read
    // per entry, and a wedged SDK queue hung silently.
    journalInFlight.set(entry.id, Date.now());
    try {
      await journalDirectWrite(entry);
      return undefined;
    } catch (restErr) {
      journalInFlight.delete(entry.id);
      journalMarkRetry(entry, restErr);
      toastExactError("⚠️ Sync failed:", restErr);
      throw restErr;
    }
  }
  // Unjournaled (family/users top docs, seed, sentinels): SDK.
  try {
    return await (kind === "delete" ? journalRaw.deleteDoc(ref)
      : kind === "update" ? journalRaw.updateDoc(ref, sendData)
      : opts ? journalRaw.setDoc(ref, sendData, opts)
             : journalRaw.setDoc(ref, sendData));
  } catch (err) { noteQuotaError(err); throw err; }
}
async function journalReplay(force = false) {
  // v235: replay ONLY on subscribe / online / manual tap.
  // No interval, no focus/pageshow/visibility storm, respect
  // backoff, sequential, stop immediately on quota. Manual
  // force while quota-blocked tests exactly ONE entry.
  if (DEMO_MODE || !fb || !journalRaw || !state.user ||
      journalReplaying || !navigator.onLine) return;
  const blocked = quotaBlocked();
  if (blocked && !force) return;
  const now = Date.now();
  let mine = journalLoad().filter((e) =>
    (!e.uid || e.uid === state.user.uid) &&
    (force || !(e.nextRetryAt > now)) &&
    !(journalInFlight.get(e.id) &&
      now - journalInFlight.get(e.id) < 45000));
  if (!mine.length) return;
  if (blocked) mine = mine.slice(0, 1); // one quota test only
  journalReplaying = true; renderNet();
  try {
    for (const e of mine) {
      journalInFlight.set(e.id, Date.now());
      try {
        await journalDirectWrite(e);
        if (blocked) { // quota reset: clear breaker, continue
          try { localStorage.removeItem(QUOTA_KEY); } catch (x) {}
          toast("✅ Quota reset — syncing again");
          void journalReplay(true);
          return;
        }
      } catch (err) {
        const code = String(err?.code || err?.message || "");
        if (/already-exists/.test(code) ||
            (e.kind === "delete" && /not-found/.test(code))) {
          journalAck(e.id); continue;
        }
        journalMarkRetry(e, err);
        console.warn("journal replay", e.path.join("/"), err);
        if (isQuotaError(err)) return; // STOP: no storm
        if (Date.now() - journalErrorToastAt > 600000) {
          journalErrorToastAt = Date.now();
          toast("⚠️ Sync failed " + exactErr(err) + " " +
            e.path.slice(2).join("/") +
            " — kept safe. Do not re-enter.", 10000);
        }
      } finally {
        journalInFlight.delete(e.id);
      }
    }
  } finally { journalReplaying = false; renderNet(); }
}
function installJournalWrappers() {
  if (!fb || journalRaw) return;
  journalSalvageOld();
  const m = fb.fsMod;
  journalRaw = { setDoc: m.setDoc, updateDoc: m.updateDoc,
    deleteDoc: m.deleteDoc, addDoc: m.addDoc,
    writeBatch: m.writeBatch };
  m.setDoc = (ref, data, opts) =>
    journalWrite("set", ref, data, opts);
  m.updateDoc = (ref, data, ...rest) =>
    rest.length || !data || typeof data !== "object" ||
    journalHasSentinel(data)
      ? journalRaw.updateDoc(ref, data, ...rest)
      : journalWrite("update", ref, data);
  m.deleteDoc = (ref) => journalWrite("delete", ref, null);
  m.addDoc = async (col, data) => {
    // Client-id setDoc: journalable + idempotent on replay.
    const id = uid();
    const ref = m.doc(col, id);
    await journalWrite("set", ref, data);
    return ref;
  };
  if (journalRaw.writeBatch) m.writeBatch = (db) => {
    const batch = journalRaw.writeBatch(db);
    const ops = [];
    return {
      set(ref, data, opts) { ops.push(["set", ref, data, opts]);
        return this; },
      update(ref, data) { ops.push(["update", ref, data]);
        return this; },
      delete(ref) { ops.push(["delete", ref, null]); return this; },
      async commit() {
        const entries = ops.map(([kind, ref, data, opts]) => {
          const path = String(ref?.path || "")
            .split("/").filter(Boolean);
          const entry = path.length % 2 === 0
            ? journalAdd(kind, path,
                kind === "delete" ? null : data,
                kind === "update" || !!opts?.merge) : null;
          return { kind, ref, opts, entry,
            data: entry?.data ?? data };
        });
        for (const o of entries) {
          if (o.entry) journalInFlight.set(o.entry.id, Date.now());
          if (o.kind === "delete") batch.delete(o.ref);
          else if (o.kind === "update") batch.update(o.ref, o.data);
          else if (o.opts) batch.set(o.ref, o.data, o.opts);
          else batch.set(o.ref, o.data);
        }
        const journaled = entries.filter((o) => o.entry);
        if (quotaBlocked()) {
          journaled.forEach((o) => {
            journalInFlight.delete(o.entry.id);
            journalMarkRetry(o.entry, quotaError());
          });
          throw quotaError();
        }
        if (journaled.length === entries.length &&
            journaled.length) {
          // v235: direct REST per op, no SDK batch + verify
          // reads + REST rescue triple-cost.
          try {
            for (const o of journaled)
              await journalDirectWrite(o.entry);
            return undefined;
          } catch (restErr) {
            journaled.forEach((o) => {
              journalInFlight.delete(o.entry.id);
              journalMarkRetry(o.entry, restErr);
            });
            toastExactError("⚠️ Sync failed:", restErr);
            throw restErr;
          }
        }
        try {
          const out = await journalTimeout(batch.commit(), 15000,
            "batch");
          journaled.forEach((o) => journalAck(o.entry.id));
          return out;
        } catch (err) {
          noteQuotaError(err);
          journaled.forEach((o) => {
            journalInFlight.delete(o.entry.id);
            journalMarkRetry(o.entry, err);
          });
          throw err;
        }
      }
    };
  };
  // v235: NO replay interval / focus / pageshow triggers —
  // they stormed quota. Subscribe + online + manual only,
  // always respecting backoff + quota breaker.
  window.addEventListener("online", () => journalReplay(false));
}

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
    return { products: [], items: [], history: [], dineout: [], money: [],
             budgets: {}, monthPlans: {}, categories: null, budget: null,
             accounts: null, slBaseRate: 80, foodPool: null,
             splitwiseRolloverMonth: null,
             groceryBudget: null, dineoutBudget: null, seedVersion: 0 };
  },
  save() {
    localStorage.setItem(this.key, JSON.stringify({
      products: state.products, items: state.items, history: state.history,
      dineout: state.dineout, money: state.money, budgets: state.budgets,
      monthPlans: state.monthPlans, moneyTemplates: state.moneyTemplates,
      accounts: state.accounts, slBaseRate: state.slBaseRate,
      splitwiseRolloverMonth: state.splitwiseRolloverMonth,
      categories: state.categories,
      budget: state.budget, groceryBudget: state.groceryBudget,
      dineoutBudget: state.dineoutBudget, foodPool: state.foodPool,
      seedVersion: state.seedVersion
    }));
  }
};

let fb = null; // { auth, db, authMod, fsMod } when Firebase is ready
let unsubscribers = [];
let firebaseInitPromise = null;
let firebaseInitError = null;
let authListenerInstalled = false;

// v209: Firebase startup must be recoverable. Previously one
// failed/timed-out SDK import left fb=null forever, the login
// form then crashed on fb.authMod, and every failure was
// misreported as a wrong password / generic Firebase error.
// Init is now a singleton with bounded retries (including a
// fallback SDK build), login re-runs it if boot failed, and
// the exact stage + Firebase code/message is shown.
function firebaseErrorText(err, stage = "Firebase") {
  if (err?.stage && err?.message) return String(err.message);
  const code = String(err?.code || "").trim();
  const message = String(err?.message || err || "Unknown error")
    .replace(/\s+/g, " ").trim().slice(0, 500);
  return stage + " failed" + (code ? " [" + code + "]" : "") +
    ": " + message;
}
function firebaseStageError(stage, err) {
  const out = new Error(firebaseErrorText(err, stage));
  out.code = err?.code || "firebase-init-failed";
  out.stage = stage;
  out.cause = err;
  return out;
}
const firebaseDelay = (ms) =>
  new Promise((resolve) => setTimeout(resolve, ms));
async function firebaseImport(url, label) {
  let timer = null;
  try {
    return await Promise.race([
      import(url),
      new Promise((_, reject) => {
        timer = setTimeout(() => {
          const err = new Error(
            label + " SDK import timed out after 12 seconds (" +
            url + ")");
          err.code = "sdk-import-timeout";
          reject(err);
        }, 12000);
      })
    ]);
  } catch (err) {
    throw firebaseStageError(label + " SDK import", err);
  } finally {
    clearTimeout(timer);
  }
}
async function initFirebaseOnce(version) {
  const required = ["apiKey", "authDomain", "projectId", "appId"];
  const missing = required.filter((key) =>
    !String(FB[key] || "").trim() ||
    String(FB[key]).includes("YOUR_"));
  if (missing.length) {
    const err = new Error(
      "Missing Firebase config field(s): " + missing.join(", "));
    err.code = "missing-firebase-config";
    throw firebaseStageError("Firebase config", err);
  }

  const base = `https://www.gstatic.com/firebasejs/${version}`;
  // Import app first: auth/firestore import that exact module
  // URL internally, so all three share one Firebase registry.
  // (No cache-busting query here — that would split the
  // registry and make initializeApp invisible to auth.)
  const appMod = await firebaseImport(
    `${base}/firebase-app.js`, "Firebase app");
  const [authMod, fsMod] = await Promise.all([
    firebaseImport(`${base}/firebase-auth.js`, "Firebase Auth"),
    firebaseImport(
      `${base}/firebase-firestore.js`, "Cloud Firestore")
  ]);

  let app;
  try {
    const existing = typeof appMod.getApps === "function"
      ? appMod.getApps() : [];
    app = existing.find((candidate) =>
      candidate?.options?.projectId === FB.projectId &&
      candidate?.options?.appId === FB.appId);
    if (!app && existing.length) {
      const err = new Error(
        "A different Firebase app is already initialized " +
        "for project " +
        String(existing[0]?.options?.projectId || "unknown"));
      err.code = "firebase-app-conflict";
      throw err;
    }
    if (!app) app = appMod.initializeApp(FB);
  } catch (err) {
    throw firebaseStageError("Firebase app initialization", err);
  }

  let auth;
  try {
    auth = authMod.getAuth(app);
    if (authMod.setPersistence && authMod.browserLocalPersistence) {
      await Promise.race([
        authMod.setPersistence(
          auth, authMod.browserLocalPersistence),
        firebaseDelay(5000).then(() => {
          const err = new Error(
            "Auth persistence setup timed out after 5 seconds");
          err.code = "auth-persistence-timeout";
          throw err;
        })
      ]);
    }
  } catch (err) {
    throw firebaseStageError("Firebase Auth initialization", err);
  }

  let db;
  try {
    // Memory cache ONLY (see v208 note): durability comes from
    // the localStorage journal, never a corruptible/cleared
    // IndexedDB queue.
    db = fsMod.initializeFirestore(app, {
      ignoreUndefinedProperties: true,
      localCache: fsMod.memoryLocalCache()
    });
  } catch (err) {
    const detail = String(err?.code || "") + " " +
      String(err?.message || err || "");
    if (!/already.*initiali[sz]ed|failed-precondition/i.test(detail))
      throw firebaseStageError(
        "Cloud Firestore initialization", err);
    try {
      db = fsMod.getFirestore(app);
    } catch (fallbackErr) {
      throw firebaseStageError(
        "Cloud Firestore initialization", fallbackErr);
    }
  }

  fb = { auth, db, authMod, fsMod, sdkVersion: version };
  installJournalWrappers();
  return fb;
}
async function initFirebase() {
  if (fb) return fb;
  if (firebaseInitPromise) return firebaseInitPromise;
  firebaseInitPromise = (async () => {
    const attempts = ["10.12.2", "10.12.2", "10.14.1"];
    let lastError = null;
    for (let i = 0; i < attempts.length; i++) {
      try {
        const ready = await initFirebaseOnce(attempts[i]);
        firebaseInitError = null;
        return ready;
      } catch (err) {
        lastError = err;
        firebaseInitError = err;
        console.error(
          `Firebase init attempt ${i + 1}/${attempts.length} ` +
          `(SDK ${attempts[i]})`, err);
        if (err?.code === "missing-firebase-config" ||
            err?.code === "firebase-app-conflict") break;
        if (i + 1 < attempts.length)
          await firebaseDelay(700 * (i + 1));
      }
    }
    throw lastError || firebaseStageError(
      "Firebase initialization", new Error("Unknown error"));
  })();
  try {
    return await firebaseInitPromise;
  } finally {
    // A failed boot must not poison later Sign-in/online retries.
    firebaseInitPromise = null;
  }
}
function installAuthListener() {
  if (!fb || authListenerInstalled) return;
  authListenerInstalled = true;
  fb.authMod.onAuthStateChanged(fb.auth, (user) => {
    authCurrentUser = user || null;
    if (user) {
      const username = (user.email || "").split("@")[0] || "family";
      if (!state.user || state.user.uid !== user.uid) {
        enterApp({ uid: user.uid, username, email: user.email || "" });
      }
    } else {
      stopSubscriptions();
      state.user = null;
      showLogin();
    }
  }, (err) => {
    console.error("Firebase Auth state listener", err);
    const errorEl = $("#login-error");
    if (errorEl && !state.user) {
      errorEl.textContent =
        firebaseErrorText(err, "Firebase Auth state");
      errorEl.hidden = false;
    }
  });
}
async function ensureFirebaseReady() {
  await initFirebase();
  installAuthListener();
  return fb;
}

const colRef = (name, fid = activeFamilyId()) =>
  fb.fsMod.collection(fb.db, "families", fid, name);
const docRef = (name, id) =>
  fb.fsMod.doc(fb.db, "families", activeFamilyId(), name, id);
const familyDocRef = () => fb.fsMod.doc(fb.db, "families", activeFamilyId());
const isOwner = () => state.role === "owner";
// v91: auth must be READY (session restored + ID token in hand)
// before workspace probes / Money subscription start. Firing
// server-only reads the instant onAuthStateChanged called back
// raced token attachment on the phone: probes timed out or were
// permission-denied, resolution fell back to the empty personal
// workspace, and Bank showed "Couldn't load balances" even
// though the balances exist in the owner workspace.
let authCurrentUser = null;
let authSessionRevoked = false;
// v211 phone/PC audit: Firebase Auth DOES allow the same
// account signed in on phone + PC at the same time — there is
// no one-session limit. What breaks the phone is a REVOKED
// session: resetting/changing the password (done 30 Dec) can
// revoke refresh tokens on other devices, while this phone
// still shows the cached user. getIdToken() without force
// returns the cached (dead) token, so every Firestore listener
// then fails permission-denied and Bank + recorded items never
// appear — while the freshly signed-in PC is fine. Force a
// token refresh on boot/resume; only a definitive revoked/
// expired answer signs out to the login screen (offline or
// timeout keeps the cached session and listeners retry).
const AUTH_REVOKED_CODES = new Set([
  "auth/user-token-expired", "auth/invalid-user-token",
  "auth/user-disabled", "auth/user-not-found"]);
async function ensureAuthReady(user, forceRefresh = false) {
  if (DEMO_MODE || !fb || !user) return true;
  try {
    if (fb.auth.authStateReady)
      await withTimeout(fb.auth.authStateReady(), 4000,
        "auth ready");
    const cu = fb.auth.currentUser || authCurrentUser;
    if (cu && cu.uid === user.uid && cu.getIdToken)
      await withTimeout(cu.getIdToken(!!forceRefresh),
        forceRefresh ? 8000 : 4000, "auth token");
    state.authErrorCode = null;
    authSessionRevoked = false;
    return true;
  } catch (e) {
    state.authErrorCode = (e && e.code) || "auth-timeout";
    console.warn("auth ready", e);
    if (forceRefresh && AUTH_REVOKED_CODES.has(state.authErrorCode)) {
      authSessionRevoked = true;
      stopSubscriptions();
      state.user = null; state.familyId = null; state.role = null;
      try { await fb.authMod.signOut(fb.auth); } catch (err) {}
      showLogin();
      const errorEl = $("#login-error");
      if (errorEl) {
        errorEl.textContent =
          "Session expired on this device (password was reset). " +
          "Sign in again with the new password — same account " +
          "can stay signed in on phone and PC together.";
        errorEl.hidden = false;
      }
      return false;
    }
    return false; // proceed: normal snapshots retry internally
  }
}
// v211: listener self-heal. Previously items/history/dineout/
// products/family listeners that errored once (token race at
// boot, iOS suspending the PWA, a dropped socket) stayed dead
// until a manual reload — recorded items simply never appeared
// on that phone. Any listener error now revalidates the token
// and restarts all subscriptions with capped backoff; a server
// snapshot resets the backoff. Simultaneous phone + PC use is
// normal Firestore behaviour and needs no lock.
let listenerRetryTimer = null;
let listenerRetryAttempts = 0;
let lastSessionCheckAt = 0;
function noteServerSnapshot(name) {
  state.lastSyncAt = Date.now();
  if (name) {
    state.sync[name] = { ...(state.sync[name] || {}),
      serverAt: Date.now(), fromCache: false };
  }
  listenerRetryAttempts = 0;
}
// v229: every tab's data must prove a SERVER snapshot landed.
// state.lastSyncAt alone was updated by ANY collection, so one
// live listener masked dead Grocery/Dine Out/Money listeners
// and PC updates never appeared on the phone.
function expectedSyncNames() {
  const names = ["family", "items", "history", "dineout"]; // v235 products cached
  if (isOwner()) names.push("money");
  return names;
}
function syncStaleNames(maxAgeMs = 45000) {
  const now = Date.now();
  return expectedSyncNames().filter((name) => {
    const at = Number(state.sync[name]?.serverAt || 0);
    return !at || now - at > maxAgeMs;
  });
}
function scheduleListenerRetry(name, err) {
  if (DEMO_MODE || !state.user || authSessionRevoked) return;
  if (noteQuotaError(err) || quotaBlocked()) return; // v235
  if (listenerRetryTimer || listenerRetryAttempts >= 3) return;
  const fid = state.familyId, uid = state.user.uid;
  // v235: max 3 restarts (30s/2m/5m). Each restart re-reads
  // every collection — the old 2s-doubling loop burned reads.
  const delay = [30000, 120000, 300000]
    [Math.min(listenerRetryAttempts++, 2)];
  console.warn("listener retry", name,
    (err && err.code) || err, "in", delay, "ms");
  listenerRetryTimer = setTimeout(async () => {
    listenerRetryTimer = null;
    if (!state.user || state.user.uid !== uid ||
        state.familyId !== fid || authSessionRevoked) return;
    await ensureAuthReady(state.user, true);
    if (!state.user || state.familyId !== fid) return;
    subscribeAll(true);
    render();
  }, delay);
}
// v229 FORCE SYNC REFRESH — PC updates not appearing on the
// phone in ANY tab (Grocery / Dine Out / Money). Root causes:
// (1) resume check was throttled 60s and only restarted when
//     the ANY-collection stamp was >45s old, so a phone that
//     had received one snapshot then had its socket killed by
//     iOS suspend looked "fresh" forever — a zombie Firestore
//     stream errors never, it just stops delivering;
// (2) restarting listeners on the same dead connection does
//     not revive it. Fix: EVERY resume (visible/pageshow/
//     focus), coming online, and tab switch force-refreshes
//     (deduped, min gap 12s): force token refresh, cycle
//     Firestore network off/on to kill the zombie socket,
//     restart ALL listeners (family/products/items/history/
//     dineout + owner money), replay the write journal, and
//     watchdog-check that server snapshots actually land —
//     one automatic retry, then an exact toast. A 30s server
//     probe while visible catches a socket dying mid-session.
let syncRefreshPromise = null;
let lastSyncRefreshAt = 0;
let syncProbeTimer = null;
async function forceSyncRefresh(reason = "resume", opts = {}) {
  // v235 QUOTA: listeners are live — restarting them re-reads
  // EVERY doc in every collection (products alone ~968).
  // That + 30s probe + watchdog retry = 177k reads/day.
  // Now: manual tap restarts once; resume only if no server
  // snapshot for 10+ min; tab switch never; no probe/watchdog.
  if (DEMO_MODE || !fb || !state.user || document.hidden ||
      authSessionRevoked) return false;
  if (!state.familyId || !state.role || state.workspaceError)
    return false;
  if (!navigator.onLine) { renderNet(); return false; }
  if (syncRefreshPromise) return syncRefreshPromise;
  const now = Date.now();
  const manual = reason === "manual" || opts.force;
  if (!manual && now - lastSyncRefreshAt < 300000) return false;
  if (!manual && !syncStaleNames(600000).length) {
    void journalReplay(false); // backoff/quota respected
    return true;
  }
  lastSyncRefreshAt = now;
  const fid = state.familyId, uid = state.user.uid;
  syncRefreshPromise = (async () => {
    syncRefreshing = true; renderNet();
    try {
      await ensureAuthReady(state.user, manual);
      if (!state.user || state.user.uid !== uid ||
          state.familyId !== fid || authSessionRevoked)
        return false;
      subscribeAll(true);
      render();
      void journalReplay(manual);
      return true;
    } finally {
      syncRefreshing = false; renderNet();
      syncRefreshPromise = null;
    }
  })();
  return syncRefreshPromise;
}
async function resumeSyncCheck(force = false, reason = "resume") {
  if (DEMO_MODE || !fb || !state.user || document.hidden) return;
  lastSessionCheckAt = Date.now();
  if (reason === "tab") return; // v235: tab taps cost nothing
  await forceSyncRefresh(force ? "online" : reason, {});
}
// v235: 30s server probe REMOVED (2,880 reads/day/device +
// force-refresh restarts on failure). Live listeners only.
function startSyncProbe() { /* no-op v235 */ }
// v91: owner workspace fid, remembered per user once confirmed.
// On load the owner goes DIRECTLY to that fid (normal family +
// money snapshots confirm) instead of racing parallel probes
// that can strand them in the empty personal uid workspace.
const ownerWorkspaceKey = (uid) => "fgOwnerWorkspace:" + uid;
function rememberOwnerWorkspace(user, fid, role) {
  if (!user || !fid || fid === user.uid || role !== "owner") return;
  try { localStorage.setItem(ownerWorkspaceKey(user.uid), fid); }
  catch (e) {}
}
// v92: the known owner account is direct evidence for the
// owner workspace (our-family). The phone kept landing in the
// empty personal workspace (Bank "Set balance") because every
// stored-evidence path could be missing/stale on that device:
// no remembered fid, no our-family accounts backup, and a
// session "direct owner failed" marker from one slow load.
// Identity alone never grants data — Firestore rules still
// require real ownership/membership, and the family + money
// snapshots confirm the role and balances before anything is
// trusted or written.
function isKnownOwnerIdentity(user) {
  if (!user) return false;
  const email = String(user.email || "").trim().toLowerCase();
  const username = String(user.username ||
    email.split("@")[0] || "").trim().toLowerCase();
  return username === "swatchat4" &&
    (email === "swatchat4@gmail.com" ||
     email === "swatchat4@family.local" || !email);
}
function knownOwnerWorkspace(user) {
  if (!user) return null;
  if (isKnownOwnerIdentity(user) &&
      DEFAULT_FAMILY_ID !== user.uid) {
    // Clear stale failure marker / personal pointer traps and
    // remember the owner fid for the next cold start.
    try {
      sessionStorage.removeItem(
        "fgDirectOwnerFailed:" + user.uid);
      if (sessionStorage.getItem(
          "fgExplicitWorkspace:" + user.uid) === user.uid)
        sessionStorage.removeItem(
          "fgExplicitWorkspace:" + user.uid);
      localStorage.setItem(
        ownerWorkspaceKey(user.uid), DEFAULT_FAMILY_ID);
    } catch (e) {}
    return DEFAULT_FAMILY_ID;
  }
  let failed = null;
  try {
    failed = sessionStorage.getItem(
      "fgDirectOwnerFailed:" + user.uid);
  } catch (e) {}
  const ok = (fid) => fid && fid !== user.uid && fid !== failed
    ? fid : null;
  try {
    const stored = ok(localStorage.getItem(
      ownerWorkspaceKey(user.uid)));
    if (stored) return stored;
  } catch (e) {}
  const mem = (state.memberships || []).find((m) =>
    m.role === "owner" && m.familyId !== user.uid);
  if (mem && ok(mem.familyId)) return mem.familyId;
  if (lastKnownWorkspacePointer?.uid === user.uid &&
      ok(lastKnownWorkspacePointer.familyId) &&
      lastKnownWorkspacePointer.familyId === DEFAULT_FAMILY_ID)
    return DEFAULT_FAMILY_ID;
  // A bank-anchor backup for our-family only ever gets written
  // by the owner's Money subscription on this phone.
  if (ok(DEFAULT_FAMILY_ID) &&
      hasAccountsBackupFor(DEFAULT_FAMILY_ID))
    return DEFAULT_FAMILY_ID;
  return null;
}
// v81: the build version is shown to the owner only — never on the
// login screen (role unknown) and never to shared editors. Internal
// APP_VERSION / service-worker cache versioning is unchanged.
const versionBadgeHtml = () => ""; // v85: no version label
function syncVersionVisibility() {
  const show = false; // v85
  $$(".app-version").forEach((el) => {
    el.textContent = show ? APP_VERSION : "";
    el.hidden = !show;
  });
  const wrap = $("#header-version-wrap");
  if (wrap) wrap.hidden = !show;
}
// Snapshot churn guard: metadata-only snapshots (pending-write
// stamps) used to re-render constantly, replacing the DOM between
// finger-down and click — taps were lost ("all freeze"). Identical
// data now never re-renders, and real changes coalesce briefly.
const snapSigs = {};
function snapChanged(name, docs) {
  const sig = JSON.stringify(docs);
  if (snapSigs[name] === sig) return false;
  snapSigs[name] = sig;
  return true;
}
let renderTimer = null;
function scheduleRender() {
  if (renderTimer) return;
  renderTimer = setTimeout(() => { renderTimer = null; render(); }, 60);
}

// v235: catalogue (~968 docs) is NOT a live listener anymore
// — every listener restart re-read all of it. Cache on device
// 24h; one getDocs when stale/missing; own edits update cache.
const PRODUCTS_CACHE_MS = 24 * 3600 * 1000;
let productsLoadingFor = null;
function productsCacheKey(fid) { return "fgProductsCache:" + fid; }
function saveProductsCache(fid) {
  try {
    const docs = state.products.map((d) => ({ ...d }));
    if (state.seedVersion > 0) docs.push(
      { id: SEED_MARKER_ID, seedVersion: state.seedVersion });
    localStorage.setItem(productsCacheKey(fid),
      JSON.stringify({ at: Date.now(), docs }));
  } catch (e) { /* cache is best-effort */ }
}
function applyProductsDocs(fid, docs, fromServer) {
  const withOverlay = journalOverlayDocs("products", fid, docs);
  const marker = withOverlay.find((d) => d.id === SEED_MARKER_ID) ||
    withOverlay.find((d) => d.id === LEGACY_SEED_MARKER_ID);
  state.seedVersion = marker ? (Number(marker.seedVersion) || 0) : 0;
  state.products = dedupeProducts(withOverlay.filter((d) =>
    d.id !== SEED_MARKER_ID && d.id !== LEGACY_SEED_MARKER_ID));
  state.productsLoaded = true;
  if (fromServer) state.productsFromServer = true;
  segregateGroceries();
  scheduleRender();
}
async function loadProducts(fid) {
  if (DEMO_MODE || !fb || !fid || productsLoadingFor === fid)
    return;
  let cached = null;
  try {
    cached = JSON.parse(localStorage.getItem(
      productsCacheKey(fid)) || "null");
  } catch (e) {}
  if (cached?.docs?.length &&
      Date.now() - Number(cached.at || 0) < PRODUCTS_CACHE_MS) {
    applyProductsDocs(fid, cached.docs, false);
    return; // zero reads
  }
  if (quotaBlocked()) {
    if (cached?.docs?.length)
      applyProductsDocs(fid, cached.docs, false);
    return;
  }
  productsLoadingFor = fid;
  try {
    const snap = await fb.fsMod.getDocs(colRef("products", fid));
    if (fid !== state.familyId) return;
    const docs = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    noteServerSnapshot("products");
    applyProductsDocs(fid, docs, true);
    saveProductsCache(fid);
    maybeMergeSeed(); // only after a real server fetch
  } catch (err) {
    console.error("products", err);
    if (!noteQuotaError(err))
      toastExactError("Catalogue load failed:", err);
    if (cached?.docs?.length)
      applyProductsDocs(fid, cached.docs, false);
  } finally {
    if (productsLoadingFor === fid) productsLoadingFor = null;
  }
}
function subscribeAll(force = false) {
  loadUndoStacks();
  if (DEMO_MODE) {
    const data = demoStore.load();
    state.products = dedupeProducts(data.products || []);
    state.items = data.items || [];
    state.history = data.history || [];
    state.dineout = data.dineout || [];
    state.money = data.money || [];
    state.budgets = data.budgets || {};
    state.monthPlans = data.monthPlans || {};
    state.moneyTemplates = data.moneyTemplates || null;
    state.accounts = data.accounts || null;
    state.splitwiseRolloverMonth = data.splitwiseRolloverMonth || null;
    state.slBaseRate = Number(data.slBaseRate) || 80;
    state.categories = data.categories || null;
    state.budget = data.budget ?? null;
    state.groceryBudget = data.groceryBudget ?? null;
    state.dineoutBudget = data.dineoutBudget ?? null;
    state.foodPool = data.foodPool || null;
    state.historyLoaded = true; state.dineoutLoaded = true;
    state.moneyLoaded = true; state.accountsLoaded = true;
    state.familyId = "demo"; state.role = "owner";
    loadUndoStacks();
    state.ownerUid = "demo"; state.members = ["demo"];
    state.memberProfiles = { demo: { username: state.user?.username || "demo" } };
    state.seedVersion = Number(data.seedVersion) || 0;
    state.familyDocLoaded = true;
    state.productsLoaded = true;
    segregateGroceries(); // auto-sort Produce/Other items by name
    maybeMergeSeed();     // add new daily essentials once
    maybeFoodBaselineAndMirror();
    maybeSplitwiseRollover();
    render();
    return;
  }
  if (!state.familyId) return; // no workspace resolved yet
  // v235: already subscribed to this workspace = ZERO new
  // reads. Only manual/stale/error restart passes force.
  if (!force && state.subscribedFamilyId === state.familyId &&
      unsubscribers.length) {
    ensureMoneySubscription();
    void loadProducts(state.familyId);
    return;
  }
  stopSubscriptions(); // never stack duplicate listeners
  const fid = state.familyId;
  state.subscribedFamilyId = fid;
  const stale = () => fid !== state.familyId;
  const { onSnapshot, query, orderBy } = fb.fsMod;
  const stampSync = (name, snap) => {
    const prev = state.sync[name] || {};
    state.sync[name] = { at: Date.now(),
      fromCache: !!snap.metadata?.fromCache,
      pending: !!snap.metadata?.hasPendingWrites,
      serverAt: !snap.metadata?.fromCache
        ? Date.now() : (prev.serverAt || 0) };
    if (!snap.metadata?.fromCache) noteServerSnapshot(name);
  };
  const watch = (name, key, sortFn) => {
    unsubscribers.push(onSnapshot(colRef(name, fid),
      (snap) => {
      if (stale()) return;
      stampSync(name, snap);
      const docs = journalOverlayDocs(name, fid,
        snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      if (!snapChanged(name, docs) && state[key].length) return;
      state[key] = docs;
      if (sortFn) state[key].sort(sortFn);
      if (name === "history") state.historyLoaded = true;
      if (name === "dineout") state.dineoutLoaded = true;
      segregateGroceries();
      maybeFoodBaselineAndMirror();
      scheduleRender();
    }, (err) => {
      console.error(name, err);
      if (!listenerRetryAttempts)
        toast("Reconnecting " + name + "…");
      scheduleListenerRetry(name, err);
    }));
  };
  // Monthly budget lives on the family document (shared by everyone).
  // If a budget could not be saved to Firestore yet (old rules), a
  // pending copy on this phone wins until it syncs.
  unsubscribers.push(onSnapshot(
    fb.fsMod.doc(fb.db, "families", fid),
    (snap) => {
    if (stale()) return;
    stampSync("family", snap);
    // Role-flip guard: a cached/empty family snapshot (doc not in
    // cache yet, or members not yet visible) must NEVER demote the
    // resolved owner to "Shared workspace Editor" — that flip also
    // churned listeners/renders and ate taps. Keep the role that
    // resolveFamily/adoptFamily established until a snapshot that
    // actually contains this user arrives.
    if (!snap.exists() ||
        !(snap.data().members || []).includes(state.user?.uid)) {
      // A server snapshot proving a fallback workspace is not ours
      // must surface retry UI, not sit on "Loading workspace…".
      if (state.workspaceUnconfirmed && !snap.metadata?.fromCache) {
        failUnconfirmedWorkspace(fid);
        return;
      }
      if (!state.role) scheduleRender(); // "loading workspace" badge
      return;
    }
    const data = snap.data();
    const wasUnconfirmed = state.workspaceUnconfirmed;
    const familyChanged = snapChanged("family", data);
    state.ownerUid = data.ownerUid || null;
    state.members = Array.isArray(data.members) ? data.members : [];
    state.memberProfiles = data.memberProfiles || {};
    // Legacy family (Aafir's) may have no ownerUid yet: the sole
    // member is the owner (claim writes it; rules allow that once).
    state.role = (state.ownerUid && state.user &&
                    state.ownerUid === state.user.uid) ||
                   (!state.ownerUid && state.members.length === 1 &&
                    state.user && state.members[0] === state.user.uid)
      ? "owner" : "editor";
    // Keep the stored membership label/role in step with the live
    // family doc (owner profile may arrive after joining), and
    // persist the correction so next login starts clear too.
    if (state.user) {
      const before = JSON.stringify((state.memberships || [])
        .find((m) => m.familyId === fid) || null);
      rememberMembership(fid, data, state.user);
      const after = JSON.stringify((state.memberships || [])
        .find((m) => m.familyId === fid) || null);
      if (before !== after || wasUnconfirmed)
        persistUserPointer(state.user, { memberships:
          state.workspaceConfirmPersistMemberships !== false });
    }
    if (data.groceryBudget != null)
      state.groceryBudget = Number(data.groceryBudget) || null;
    if (data.dineoutBudget != null)
      state.dineoutBudget = Number(data.dineoutBudget) || null;
    if (data.foodPool && typeof data.foodPool === "object")
      state.foodPool = data.foodPool;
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
    if (state.role === "owner")
      rememberOwnerWorkspace(state.user, fid, state.role);
    state.familyDocLoaded = true;
    state.workspaceLoading = false;
    state.workspaceUnconfirmed = false;
    state.workspaceError = null;
    clearWorkspaceWatchdog();
    ensureMoneySubscription();
    segregateGroceries();
    maybeMergeSeed();
    maybeFoodBaselineAndMirror();
    if (familyChanged) scheduleRender();
  }, (err) => {
    console.error("family doc", err);
    if (stale()) return;
    if (state.workspaceUnconfirmed)
      failUnconfirmedWorkspace(fid);
    else scheduleListenerRetry("family", err);
  }));
  void loadProducts(fid); // v235 cached catalogue, no listener
  watch("items", "items", (a, b) => (a.createdAt || 0) - (b.createdAt || 0));
  watch("history", "history", (a, b) => (b.date || 0) - (a.date || 0));
  watch("dineout", "dineout", (a, b) => (b.date || 0) - (a.date || 0));
  ensureMoneySubscription();
  // v232: replay pending entries as soon as workspace+auth are
  // known (pageshow/focus fired before login and did nothing).
  void journalReplay(false); // v235 backoff/quota respected
  void query; void orderBy;
}
// Money is OWNER-ONLY (Firestore rules enforce it too): invited
// editors never subscribe, so they never receive financial data.
// Started/stopped dynamically when the family-doc snapshot sets
// the role (previously checked once at subscribe time, before the
// role was known, so Money could silently never load / editors
// could keep a stale listener after a workspace switch).
// v91: Bank balances load from the NORMAL money snapshot
// (cache first, then live server updates — Firestore retries
// internally), plus one normal getDoc for __accounts__ and this
// phone's backup for instant paint. NO server-only reads: on
// the phone getDocFromServer timed out / was denied while auth
// and workspace were still settling, so Bank showed "Couldn't
// load balances" for balances that exist. The snapshot stays
// live after any error card, so balances appear the moment it
// delivers — no Retry tap needed. NEVER writes accounts here.
let accountsServerMissingFor = null; // fid snapshot-confirmed missing
let accountsFetchInFlightFor = null;
let accountsFetchTimer = null;
let accountsLoadGen = 0;
let moneyServerSnapshotFor = null; // fid with a server money snap
let lastAccountsErrorCode = null;
// v95: the owner's phone can keep showing balances "missing"
// even though the server doc is loaded elsewhere: a corrupt
// Firestore persistence layer / stale pending-write overlay on
// that one device masks __accounts__. When the known owner in
// our-family settles as missing while online, clear ONLY
// Firestore's IndexedDB persistence once (terminate first, as
// the SDK requires), then reload so balances re-fetch from the
// server. Firebase Auth persistence is a separate store and is
// deliberately untouched, so the login survives. A per-user
// localStorage marker makes this strictly one-time for v95 —
// if balances are genuinely missing afterwards, no reload loop.
// v208: v95 auto-clear of Firestore persistence REMOVED —
// with memory cache there is nothing to clear, and clearing
// could destroy un-acked writes. Kept as a no-op for callers.
async function maybeClearCorruptFirestorePersistence() { return; }
function applyAccountsData(data, fid, fromServer) {
  if (!data || !hasAccountAnchors(data.accounts)) return false;
  const merged = mergeAccountsWithBackup(data.accounts,
    readAccountsBackupFor(fid)?.accounts);
  state.accounts = merged.accounts;
  if (Number(data.slBaseRate) > 0)
    state.slBaseRate = Number(data.slBaseRate);
  if (data.splitwiseRolloverMonth)
    state.splitwiseRolloverMonth = data.splitwiseRolloverMonth;
  state.accountsLoaded = true;
  state.accountsLoadError = null;
  lastAccountsErrorCode = null;
  if (fromServer) {
    accountsServerMissingFor = null;
    backupAccounts(); // fresh backup from server anchors
  }
  scheduleRender();
  return true;
}
function applyAccountsBackup(fid) {
  const bak = readAccountsBackupFor(fid);
  if (!bak) return false;
  return applyAccountsData(bak, fid, false);
}
async function loadAccounts(fid, attempt = 0) {
  if (DEMO_MODE || !fb || !fid || fid !== state.familyId ||
      !isOwner()) return;
  if (attempt === 0 && accountsFetchInFlightFor === fid) return;
  const gen = ++accountsLoadGen;
  accountsFetchInFlightFor = fid;
  clearTimeout(accountsFetchTimer);
  if (attempt > 0) state.accountsLoadError = null;
  if (hasAccountAnchors(state.accounts))
    state.accountsLoaded = true;
  // Instant paint from this phone's backup.
  if (!hasAccountAnchors(state.accounts)) applyAccountsBackup(fid);
  // Watchdog: settle into missing/error only if the normal
  // snapshot has not delivered anchors in good time. The
  // snapshot listener itself stays live either way.
  accountsFetchTimer = setTimeout(() => {
    if (gen !== accountsLoadGen || fid !== state.familyId ||
        !isOwner() || hasAccountAnchors(state.accounts)) return;
    state.accountsLoaded = true;
    if (moneyServerSnapshotFor === fid) {
      accountsServerMissingFor = fid; // truly missing: Set balance
      state.accountsLoadError = null;
      void maybeClearCorruptFirestorePersistence(fid);
    } else {
      state.accountsLoadError = lastAccountsErrorCode ||
        state.authErrorCode || "snapshot-timeout";
    }
    scheduleRender();
  }, 9000);
  // v235: NO extra accounts getDoc — the money listener
  // already delivers sys-accounts. Watchdog above settles.
  if (accountsFetchInFlightFor === fid)
    accountsFetchInFlightFor = null;
}
// v222: one-time migration of reserved-ID system docs to
// sys-* IDs. Runs only on a SERVER money snapshot, owner-only.
// Accounts: if sys-accounts has no anchors on the server but
// this device knows them (legacy doc in the snapshot,
// in-memory anchors, or this device's backup — the PC that
// imported them), write them to sys-accounts once so the phone
// loads balances from the server instead of "Set balance".
// Templates/budgets migrate only from a legacy doc actually
// present in the snapshot (never invent/overwrite). A device
// with no anchors writes nothing. Failure shows the exact
// error and retries after 30s; success is confirmed by the
// next snapshot carrying sys-accounts.
const systemDocMigrationDone = new Set();
async function maybeMigrateSystemDocs(fid, docs) {
  if (DEMO_MODE || !fb || !fid || fid !== state.familyId ||
      !isOwner()) return;
  const byId = (id) => docs.find((d) => d.id === id);
  const write = async (kind, id, payload) => {
    const key = fid + ":" + kind;
    if (systemDocMigrationDone.has(key)) return;
    systemDocMigrationDone.add(key);
    try {
      await fb.fsMod.setDoc(fb.fsMod.doc(fb.db, "families",
        fid, "money", id), payload, { merge: true });
      if (kind === "accounts")
        toast("Bank balances synced to server \u2713 " +
          "phone will load them now");
    } catch (e) {
      console.warn("system doc migration", kind, e);
      toastExactError("Bank sync failed:", e);
      setTimeout(() => systemDocMigrationDone.delete(key), 30000);
    }
  };
  const sysAcct = byId(ACCOUNTS_DOC_ID);
  if (!sysAcct || !hasAccountAnchors(sysAcct.accounts)) {
    const legacy = byId(LEGACY_ACCOUNTS_DOC_ID);
    const backup = readAccountsBackupFor(fid);
    const source = hasAccountAnchors(legacy?.accounts) ? legacy
      : hasAccountAnchors(state.accounts)
        ? { accounts: state.accounts,
            slBaseRate: state.slBaseRate,
            splitwiseRolloverMonth:
              state.splitwiseRolloverMonth }
        : backup;
    if (source && hasAccountAnchors(source.accounts)) {
      const merged = mergeAccountsWithBackup(
        sysAcct?.accounts || source.accounts,
        source.accounts).accounts;
      const accounts = hasAccountAnchors(merged)
        ? merged : source.accounts;
      await write("accounts", ACCOUNTS_DOC_ID,
        sanitizeAccountsPayload(accounts,
          Number(source.slBaseRate) > 0
            ? Number(source.slBaseRate) : state.slBaseRate,
          source.splitwiseRolloverMonth ||
            state.splitwiseRolloverMonth));
    }
  }
  const legacyTpl = byId(LEGACY_TEMPLATES_DOC_ID);
  if (!byId(TEMPLATES_DOC_ID) && legacyTpl?.templates)
    await write("templates", TEMPLATES_DOC_ID,
      { templates: legacyTpl.templates });
  const legacyBud = byId(LEGACY_BUDGETS_MARKER_ID);
  if (!byId(BUDGETS_MARKER_ID) && legacyBud?.budgets)
    await write("budgets", BUDGETS_MARKER_ID,
      { budgets: legacyBud.budgets });
}
function ensureMoneySubscription() {
  if (DEMO_MODE || !fb) return;
  if (!isOwner()) {
    if (moneyUnsub) { try { moneyUnsub(); } catch (e) {} moneyUnsub = null; }
    return;
  }
  if (moneyUnsub && moneyFamilyId === state.familyId) return;
  if (moneyUnsub) { try { moneyUnsub(); } catch (e) {} moneyUnsub = null; }
  const fid = state.familyId;
  if (moneyFamilyId && moneyFamilyId !== fid) {
    // Workspace SWITCH: previous workspace's Money/accounts must
    // never show (or be saved) here, and loaded flags restart.
    // A same-workspace restart after a snapshot error
    // (moneyFamilyId null) must NOT wipe painted balances.
    state.moneyLoaded = false; state.accountsLoaded = false;
    state.accountsLoadError = null;
    moneyServerSnapshotFor = null;
    state.accounts = null; state.moneyTemplates = null;
    state.splitwiseRolloverMonth = null;
    delete snapSigs["money:" + fid];
    if (accountsServerMissingFor !== fid)
      accountsServerMissingFor = null;
    clearTimeout(accountsFetchTimer);
    accountsFetchInFlightFor = null;
  }
  moneyFamilyId = fid;
  const { onSnapshot } = fb.fsMod;
  moneyUnsub = onSnapshot(colRef("money", fid),
    (snap) => {
    if (fid !== state.familyId) return;
    state.sync.money = { at: Date.now(),
      fromCache: !!snap.metadata?.fromCache,
      pending: !!snap.metadata?.hasPendingWrites,
      serverAt: !snap.metadata?.fromCache
        ? Date.now() : (state.sync.money?.serverAt || 0) };
    if (!snap.metadata?.fromCache) {
      noteServerSnapshot("money");
      moneyServerSnapshotFor = fid; // normal snapshot reached server
    }
    const docs = journalOverlayDocs("money", fid,
      snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    // A server snapshot with no __accounts__ anchors and no
    // backup is a definitive "missing" (Set balance), even if
    // the docs are unchanged from the cache snapshot.
    if (!snap.metadata?.fromCache &&
        !hasAccountAnchors(state.accounts) &&
        !hasAccountsBackupFor(fid)) {
      const acctDoc = docs.find((d) => d.id === ACCOUNTS_DOC_ID) ||
        docs.find((d) => d.id === LEGACY_ACCOUNTS_DOC_ID);
      if (!acctDoc || !hasAccountAnchors(acctDoc.accounts)) {
        accountsServerMissingFor = fid;
        state.accountsLoadError = null;
        state.accountsLoaded = true;
        void maybeClearCorruptFirestorePersistence(fid);
      }
    }
    // Dedupe is keyed by workspace, and never drops a snapshot
    // while accounts are still unconfirmed: a first cache snapshot
    // can carry plans without __accounts__, and the follow-up that
    // carries accounts must always be applied.
    // v92: never dedupe away a snapshot that carries account
    // anchors while memory has none (accountsLoaded settled as
    // "missing" from an earlier empty snapshot, or in-memory
    // accounts reset while the signature lived on) — balances
    // come from this snapshot.
    const snapHasAnchors = docs.some((d) =>
      (d.id === ACCOUNTS_DOC_ID ||
       d.id === LEGACY_ACCOUNTS_DOC_ID) &&
      hasAccountAnchors(d.accounts));
    if (!snapChanged("money:" + fid, docs) &&
        state.moneyLoaded && state.accountsLoaded &&
        (hasAccountAnchors(state.accounts) || !snapHasAnchors))
      return;
    const marker = docs.find((d) => d.id === BUDGETS_MARKER_ID) ||
      docs.find((d) => d.id === LEGACY_BUDGETS_MARKER_ID);
    if (marker && marker.budgets && typeof marker.budgets === "object")
      state.budgets = marker.budgets;
    state.monthPlans = {};
    for (const d of docs) {
      if (d.id.startsWith(PLAN_DOC_PREFIX) && d.plan && d.plan.month)
        state.monthPlans[d.plan.month] = d.plan;
    }
    const tpl = docs.find((d) => d.id === TEMPLATES_DOC_ID) ||
      docs.find((d) => d.id === LEGACY_TEMPLATES_DOC_ID);
    if (tpl && tpl.templates)
      state.moneyTemplates = normalizeTemplates(tpl.templates);
    const acct = docs.find((d) => d.id === ACCOUNTS_DOC_ID) ||
      docs.find((d) => d.id === LEGACY_ACCOUNTS_DOC_ID);
    // v222 migration: server snapshot has NO sys-accounts doc
    // with anchors, but this device knows the balances (legacy
    // doc in snapshot, in-memory anchors, or this device's
    // backup — e.g. the PC that imported them). Write them to
    // sys-accounts ONCE so every device (phone) loads them from
    // the server. Never overwrites an existing sys-accounts.
    if (!snap.metadata?.fromCache)
      void maybeMigrateSystemDocs(fid, docs);
    if (acct && hasAccountAnchors(acct.accounts)) {
      // Fill any missing/invalid anchor from this phone's backup
      // (partial wipe) without overwriting a real server anchor,
      // a rename, or a deleted-account tombstone.
      const merged = mergeAccountsWithBackup(acct.accounts,
        readAccountsBackup()?.accounts);
      state.accounts = merged.accounts;
      if (Number(acct.slBaseRate) > 0) state.slBaseRate = Number(acct.slBaseRate);
      state.accountsLoadError = null;
      accountsServerMissingFor = null;
      backupAccounts();
      // filled anchors display only; never overwrite server
    } else if (hasAccountAnchors(state.accounts)) {
      // Server doc arrived empty/null (an old app version on
      // another phone can still stamp accounts:null): keep the
      // real anchors in memory; the live snapshot confirms
      // the true server doc — never overwrite it from cache.
    } else if (acct || !snap.metadata?.fromCache) {
      // Reload after a wipe: restore anchors from this phone's
      // backup (same device that imported/set them) and heal.
      // No month-plan gate: an owner workspace whose plans have
      // not arrived (or were never imported) still gets its
      // balances back instead of a false "Set balance".
      const bak = readAccountsBackup();
      if (bak) {
        state.accounts = bak.accounts;
        if (Number(bak.slBaseRate) > 0)
          state.slBaseRate = Number(bak.slBaseRate);
        if (!state.splitwiseRolloverMonth && bak.splitwiseRolloverMonth)
          state.splitwiseRolloverMonth = bak.splitwiseRolloverMonth;
        // display only until the snapshot confirms; no write
      }
    }
    if (acct && acct.splitwiseRolloverMonth)
      state.splitwiseRolloverMonth = acct.splitwiseRolloverMonth;
    // v91: balances, a snapshot-confirmed missing answer, or a
    // clear load error all settle the card — never stuck Loading
    // and never a false "Set balance" from a stale cache.
    if (hasAccountAnchors(state.accounts) ||
        accountsServerMissingFor === fid ||
        state.accountsLoadError) {
      state.accountsLoaded = true; // balances, missing, or clear error
    } else if (!state.accountsLoaded) {
      void loadAccounts(fid); // normal snapshot load
    }
    state.money = docs.filter((d) => !SYSTEM_DOC_IDS.has(d.id) &&
        !d.id.startsWith(PLAN_DOC_PREFIX))
      .sort((a, b) => (b.date || 0) - (a.date || 0));
    state.moneyLoaded = true;
    maybeFoodBaselineAndMirror();
    maybeSplitwiseRollover();
    scheduleRender();
  }, (err) => {
    console.error("money", err);
    moneyUnsub = null; moneyFamilyId = null;
    // Small owner-only error code on the Bank card (e.g.
    // permission-denied) instead of a misleading toast; painted
    // balances stay, and the subscription retries by itself.
    lastAccountsErrorCode = (err && err.code) || "money-snapshot";
    if (!hasAccountAnchors(state.accounts)) {
      state.accountsLoadError = lastAccountsErrorCode;
      state.accountsLoaded = true;
    }
    scheduleRender();
    // v211: token revalidate + full listener restart (backoff),
    // not a blind 5s money-only loop against a dead session.
    scheduleListenerRetry("money", err);
  });
  // v91: backup paint + normal getDoc; snapshot is authority.
  void loadAccounts(fid);
}

function stopSubscriptions() {
  for (const k of Object.keys(snapSigs)) delete snapSigs[k];
  unsubscribers.forEach((u) => { try { u(); } catch (e) {} });
  unsubscribers = [];
  if (moneyUnsub) { try { moneyUnsub(); } catch (e) {} moneyUnsub = null; }
  moneyFamilyId = null;
  state.subscribedFamilyId = null;
}
function ownerDisplayName() {
  if (isOwner() && state.user) return state.user.username || "";
  const ownerProf = state.memberProfiles[state.ownerUid] || {};
  return ownerProf.username ||
    (ownerProf.email || "").split("@")[0] || "";
}
function workspaceLabel() {
  // Live role/owner wins over any stored membership label: a stale
  // "My workspace" label must never make an editor look like the
  // owner (that read as "2 owners" on the two phones).
  if (isOwner()) return "My workspace";
  if (state.role === "editor") {
    const ownerName = ownerDisplayName();
    if (ownerName) return ownerName + "'s workspace";
    const m = (state.memberships || []).find(
      (x) => x.familyId === state.familyId);
    if (m && m.label && m.label !== "My workspace") return m.label;
    return "Shared workspace";
  }
  const m = (state.memberships || []).find(
    (x) => x.familyId === state.familyId);
  return (m && m.label) || "Workspace";
}
function membershipButtonLabel(m) {
  if (m.role === "owner") return "🏠 My workspace (Owner)";
  const label = m.label && m.label !== "My workspace"
    ? m.label : "Shared workspace";
  return "👥 " + label + " (Editor)";
}
// If this phone is sitting in its OWN workspace while it also
// belongs to a shared one, say so loudly with a one-tap switch —
// otherwise both phones show "My workspace 👑 Owner" and neither
// sees the other's list.
function sharedWorkspaceBannerHtml() {
  if (state.workspaceNotice) return `<div class="card" role="status">
    <strong>🏠 ${esc(state.workspaceNotice)}</strong>
    <div class="form-row" style="margin-top:8px">
      <button type="button" class="btn btn-small btn-ghost"
        data-dismiss-workspace-notice>OK</button></div></div>`;
  if (DEMO_MODE || !isOwner()) return "";
  const shared = (state.memberships || []).find(
    (m) => m.role === "editor" && m.familyId !== state.familyId);
  if (!shared) return "";
  return `<div class="card" role="status">
    <strong>👥 You also belong to ${esc(
      shared.label && shared.label !== "My workspace"
        ? shared.label : "a shared workspace")}</strong>
    
    <button type="button" class="btn btn-primary"
      data-switch-workspace="${esc(shared.familyId)}">
      Switch to ${esc(membershipButtonLabel(shared))}</button></div>`;
}
// Live-sharing indicator: workspace + role + last server snapshot.
function liveBadgeHtml() { return ""; } // v85: no sync/owner/version label

// Generic create/update/remove that works in both modes.
async function createDoc(collection, data) {
  data = { ...data, updatedAt: Date.now(),
           updatedBy: state.user ? state.user.username : "" };
  return withSaveIndicator(async () => {
    if (DEMO_MODE) {
      const doc = { id: uid(), ...data };
      state[collection].push(doc);
      demoStore.save(); render();
      return doc;
    }
    const ref = await fb.fsMod.addDoc(colRef(collection), data);
    const doc = { id: ref.id, ...data };
    if (collection === "products") { // v235 no listener
      state.products = dedupeProducts([...state.products, doc]);
      saveProductsCache(state.familyId);
    }
    return doc;
  });
}
// Optimistic create (v29): the doc appears locally with a
// client-generated id and the caller can push its undo entry
// IMMEDIATELY — it must not wait for the Firestore write ack,
// which can hang (live bug: petrol quick-add left "Saving…"
// stuck and Undo disabled because pushUndoEntry sat behind
// `await addDoc`). The write runs in the background; if Undo
// deletes the doc before the write lands, the create is marked
// cancelled and deleted again once it lands, so it cannot
// resurrect.
const pendingDocWrites = new Map(); // "col/id" -> {cancelled}
function createDocOptimistic(collection, data) {
  data = { ...data, updatedAt: Date.now(),
           updatedBy: state.user ? state.user.username : "" };
  const doc = { id: uid(), ...data };
  state[collection] = [...(state[collection] || []), doc];
  if (DEMO_MODE) {
    demoStore.save(); render();
    return { doc, promise: Promise.resolve(doc) };
  }
  const key = collection + "/" + doc.id;
  const rec = { cancelled: false };
  pendingDocWrites.set(key, rec);
  const { id: _id, ...rest } = doc;
  const promise = withSaveIndicator(async () => {
    await fb.fsMod.setDoc(docRef(collection, doc.id), rest);
    if (rec.cancelled) {
      try { await fb.fsMod.deleteDoc(docRef(collection, doc.id)); }
      catch (e) { /* already gone */ }
    }
    return doc;
  }).catch((err) => {
    console.error(err);
    if (!rec.cancelled)
      toast("⚠️ Not synced yet — will retry automatically.");
    return doc;
  }).finally(() => pendingDocWrites.delete(key));
  render();
  return { doc, promise };
}
const RESERVED_DOC_IDS = SYSTEM_DOC_IDS;
function isReservedDocId(collection, id) {
  return RESERVED_DOC_IDS.has(id) ||
    (collection === "money" && String(id).startsWith(PLAN_DOC_PREFIX));
}
async function updateDocById(collection, id, patch) {
  // Reserved system docs (accounts/templates/budgets/plans) have
  // their own guarded writers — generic entry edit/delete must
  // NEVER touch them (a stray id here could wipe bank balances).
  if (isReservedDocId(collection, id))
    throw new Error("Reserved document: " + id);
  patch = { ...patch, updatedAt: Date.now(),
            updatedBy: state.user ? state.user.username : "" };
  await withSaveIndicator(async () => {
    if (DEMO_MODE) {
      const doc = state[collection].find((d) => d.id === id);
      if (doc) Object.assign(doc, patch);
      demoStore.save(); render();
      return;
    }
    await fb.fsMod.updateDoc(docRef(collection, id), patch);
    if (collection === "products") { // v235 no listener
      const doc = state.products.find((d) => d.id === id);
      if (doc) Object.assign(doc, patch);
      saveProductsCache(state.familyId);
    }
  });
}
async function deleteDocById(collection, id) {
  // v218: catalogue deletes blocked (rules deny them too) so
  // no old/new client can shrink Products again.
  if (collection === "products")
    throw Object.assign(new Error(
      "Catalogue items cannot be deleted (protected)."),
      { code: "permission-denied" });
  if (isReservedDocId(collection, id))
    throw new Error("Reserved document: " + id);
  await withSaveIndicator(async () => {
    if (DEMO_MODE) {
      state[collection] = state[collection].filter((d) => d.id !== id);
      demoStore.save(); render();
      return;
    }
    await fb.fsMod.deleteDoc(docRef(collection, id));
  });
}

// ============================================================
//  Auth
// ============================================================
function showLogin() {
  syncVersionVisibility(); // role unknown here: version stays hidden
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
  const hu = $("#header-user"); if (hu) hu.textContent = "";
  syncVersionVisibility();
  renderNet();
  render();
}

// ---------- workspaces, sharing & roles ----------
// Every user has a users/{uid} doc pointing at their current
// family workspace. Aafir's existing workspace is DEFAULT_FAMILY_ID
// (our-family). A new sign-up gets a fresh family doc (id = uid)
// with empty lists and their own Money. An invited editor joins
// the owner's workspace for Groceries + Dine Out only; Money is
// owner-only in the UI and in Firestore rules.
function resetWorkspaceData() {
  lastRenderSig = null;
  workspaceResolveAttempt++; // stale resolves must not adopt
  clearWorkspaceWatchdog();
  stopSubscriptions();
  state.products = []; state.items = []; state.history = [];
  state.dineout = []; state.money = []; state.budgets = {};
  state.monthPlans = {}; state.moneyMonth = null; state.foodMonth = null;
  state.categories = null; state.budget = null;
  state.groceryBudget = null; state.dineoutBudget = null;
  state.foodPool = null;
  state.historyLoaded = false; state.dineoutLoaded = false;
  state.moneyLoaded = false; state.accountsLoaded = false;
  state.accountsLoadError = null;
  state.accounts = null; state.moneyTemplates = null;
  state.slBaseRate = 80; state.splitwiseRolloverMonth = null;
  state.familyDocLoaded = false; state.productsLoaded = false;
  state.productsFromServer = false;
  state.seedVersion = 0; seedMergeAttempted = false;
  state.inviteCode = "";
  state.newItemDraft = null;
  state.workspaceLoading = false;
  state.workspaceUnconfirmed = false;
  state.workspaceError = null;
  undoStack = []; redoStack = []; undoLoadedFor = null;
}
function roleForFamilyData(data, user) {
  const ownerUid = (data && data.ownerUid) || null;
  const members = (data && data.members) || [];
  return ownerUid === user.uid ||
    (!ownerUid && members.length === 1 && members[0] === user.uid)
    ? "owner" : "editor";
}
// Explicit workspace choice for THIS browser session only. Set
// ONLY when the user taps a workspace switcher (or joins with a
// code); never written by automatic resolution. Without it, load
// resolution is deterministic owner-first (see resolveFamily), so
// a stored pointer left pointing at a shared Editor workspace
// can never strand the owner there with Money hidden.
const explicitWorkspaceKey = (uid) => "fgExplicitWorkspace:" + uid;
function getExplicitWorkspace(uid) {
  try { return sessionStorage.getItem(explicitWorkspaceKey(uid)); }
  catch (e) { return null; }
}
function setExplicitWorkspace(uid, fid) {
  try {
    if (fid) sessionStorage.setItem(explicitWorkspaceKey(uid), fid);
    else sessionStorage.removeItem(explicitWorkspaceKey(uid));
  } catch (e) {}
}
function rememberMembership(familyId, data, user) {
  const ownerUid = data.ownerUid || null;
  const role = roleForFamilyData(data, user);
  const ownerProf = (data.memberProfiles || {})[ownerUid] || {};
  const ownerName = ownerProf.username ||
    (ownerProf.email || "").split("@")[0];
  const prev = (state.memberships || []).find(
    (m) => m.familyId === familyId);
  const label = role === "owner" ? "My workspace"
    : (ownerName ? ownerName + "'s workspace"
       : (prev && prev.label && prev.label !== "My workspace"
           ? prev.label : "Shared workspace"));
  const rest = (state.memberships || [])
    .filter((m) => m.familyId !== familyId);
  state.memberships = [...rest, { familyId, label, role }];
  return role;
}
// ---------- bounded workspace resolution (v28) ----------
// v27 probed candidates sequentially with unbounded getDoc calls:
// one hanging candidate (permission-denied/non-existent doc, a
// stalled network read) left the app on "Loading workspace…" with
// no Money forever. Every read/write below is time-boxed, probes
// run in parallel, and a watchdog guarantees error + retry UI.
const WORKSPACE_PROBE_TIMEOUT_MS = 3000;
const WORKSPACE_USER_TIMEOUT_MS = 1500;
const WORKSPACE_LOADING_TIMEOUT_MS = 5000;
const WORKSPACE_WRITE_TIMEOUT_MS = 3000;
let workspaceMembershipsUid = null;
let lastKnownWorkspacePointer = null; // {uid, familyId}

function withTimeout(promise, ms, label = "operation") {
  const limit = Number(ms);
  if (!Number.isFinite(limit) || limit <= 0) {
    const err = new Error(label + " timed out");
    err.code = "workspace-timeout";
    return Promise.reject(err);
  }
  let timer = null;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => {
      const err = new Error(label + " timed out");
      err.code = "workspace-timeout";
      reject(err);
    }, limit);
  });
  // Promise.race subscribes to the underlying promise, so a late
  // rejection after the timeout is handled, never unhandled.
  return Promise.race([Promise.resolve(promise), timeout])
    .finally(() => clearTimeout(timer));
}
function clearWorkspaceWatchdog() {
  if (workspaceWatchdog) clearTimeout(workspaceWatchdog);
  workspaceWatchdog = null;
}
function failWorkspaceLoading(attempt) {
  if (attempt !== workspaceResolveAttempt) return;
  // Invalidate the still-running resolve: a late probe/write must
  // not adopt a workspace after the user has been shown retry UI.
  workspaceResolveAttempt++;
  clearWorkspaceWatchdog();
  stopSubscriptions();
  state.familyId = null;
  state.role = null;
  state.workspaceLoading = false;
  state.workspaceUnconfirmed = false;
  state.workspaceError =
    "Could not load your workspace. Check connection, then tap Try again.";
  render();
  toast(state.workspaceError);
}
function armWorkspaceWatchdog(attempt, user, ms) {
  clearWorkspaceWatchdog();
  workspaceWatchdog = setTimeout(() => {
    workspaceWatchdog = null;
    if (attempt !== workspaceResolveAttempt) return;
    if (!state.user || state.user.uid !== user.uid) return;
    if (state.workspaceUnconfirmed &&
        (state.familyDocLoaded || state.moneyLoaded)) {
      state.workspaceUnconfirmed = false;
      state.workspaceLoading = false;
      return;
    }
    if (state.familyId && state.role && !state.workspaceUnconfirmed) {
      state.workspaceLoading = false;
      return;
    }
    failWorkspaceLoading(attempt);
  }, ms);
}
function failUnconfirmedWorkspace(fid) {
  if (fid !== state.familyId) return;
  try {
    if (state.user) sessionStorage.setItem(
      "fgDirectOwnerFailed:" + state.user.uid, fid);
  } catch (e) {}
  workspaceResolveAttempt++;
  clearWorkspaceWatchdog();
  stopSubscriptions();
  state.familyId = null;
  state.role = null;
  state.workspaceLoading = false;
  state.workspaceUnconfirmed = false;
  state.workspaceError =
    "Could not load your workspace. Check connection, then tap Try again.";
  render();
  toast(state.workspaceError);
}
async function persistUserPointer(user, options = {}) {
  const attempt = options.attempt ?? null;
  if (attempt !== null && attempt !== workspaceResolveAttempt) return;
  if (quotaBlocked()) return; // v235
  const payload = { familyId: state.familyId,
    email: user.email || "", username: user.username,
    updatedAt: Date.now() };
  // When the users doc itself timed out, update only the pointer
  // (merge) and preserve whatever memberships are stored server-
  // side instead of overwriting them with a partial local list.
  if (options.memberships !== false)
    payload.memberships = state.memberships;
  // v235: write pointer only when it actually changed
  // (was: every adopt/family snapshot = write burn).
  const sig = JSON.stringify({ ...payload, updatedAt: 0 });
  const sigKey = "fgPointerSig:" + user.uid;
  try {
    if (localStorage.getItem(sigKey) === sig) return;
  } catch (e) {}
  try {
    await withTimeout(fb.fsMod.setDoc(
      fb.fsMod.doc(fb.db, "users", user.uid), payload,
      { merge: true }), WORKSPACE_WRITE_TIMEOUT_MS, "users doc");
    try { localStorage.setItem(sigKey, sig); } catch (e) {}
  } catch (e) { noteQuotaError(e); console.warn("users doc", e); }
}
async function adoptFamily(familyId, data, user, options = {}) {
  const attempt = options.attempt ?? null;
  if (attempt !== null && attempt !== workspaceResolveAttempt)
    return false;
  state.familyId = familyId;
  state.workspaceError = null;
  state.workspaceLoading = false;
  state.workspaceUnconfirmed = !!options.unconfirmed;
  state.workspaceConfirmPersistMemberships =
    options.persistMemberships !== false;
  state.ownerUid = data.ownerUid || null;
  state.members = Array.isArray(data.members) ? data.members : [];
  state.memberProfiles = data.memberProfiles || {};
  state.role = rememberMembership(familyId, data, user);
  if (options.role) {
    state.role = options.role;
    state.memberships = state.memberships.map((m) =>
      m.familyId === familyId ? { ...m, role: options.role } : m);
  }
  workspaceMembershipsUid = user.uid;
  if (!options.unconfirmed)
    rememberOwnerWorkspace(user, familyId, state.role);
  // Legacy claim + pointer persistence run in the BACKGROUND,
  // time-boxed: a hanging write must never delay subscribeAll()
  // (that is what loads Money for the owner).
  void (async () => {
    const { doc, updateDoc } = fb.fsMod;
    // One-time legacy claim: sole member becomes recorded owner.
    if (!data.ownerUid && state.role === "owner" &&
        !options.unconfirmed) {
      try {
        await withTimeout(updateDoc(doc(fb.db, "families", familyId), {
          ownerUid: user.uid,
          ["memberProfiles." + user.uid]: {
            username: user.username, email: user.email || "",
            joinedAt: Date.now() } }),
          WORKSPACE_WRITE_TIMEOUT_MS, "owner claim");
        if (state.familyId === familyId &&
            (attempt === null || attempt === workspaceResolveAttempt))
          state.ownerUid = user.uid;
      } catch (e) { console.warn("owner claim", e); }
    }
    if (state.familyId !== familyId) return;
    if (attempt !== null && attempt !== workspaceResolveAttempt) return;
    await persistUserPointer(user, { attempt,
      memberships: options.persistMemberships !== false &&
        !options.unconfirmed });
  })();
  return true;
}
// Probe a family doc we believe we belong to. Distinguishes
// found / missing-or-denied (definitive) / timeout-or-error
// (unknown — eligible for stored-pointer fallback).
// NOTE: reading a NON-EXISTENT family doc is permission-denied by
// rules (read = member only), so callers must not read-before-create
// for a brand-new workspace — that was an earlier root bug: new
// editors threw here, fell back to the owner's workspace as
// non-members, got no live data, and join said "already in this
// workspace" without adding them.
async function probeFamily(fid, user,
    timeoutMs = WORKSPACE_PROBE_TIMEOUT_MS) {
  try {
    // v91: NORMAL getDoc (cache, then server) — never
    // server-only. Server-only probes timed out / were denied
    // on the phone while auth was settling and stranded the
    // owner in the empty personal workspace. The live family
    // snapshot confirms/corrects whatever the probe saw.
    const snap = await withTimeout(fb.fsMod.getDoc(
      fb.fsMod.doc(fb.db, "families", fid)), timeoutMs,
      "workspace probe");
    if (snap.exists() &&
        (snap.data().members || []).includes(user.uid))
      return { fid, status: "found", data: snap.data() };
    return { fid, status: "missing" };
  } catch (e) {
    const denied = e && (e.code === "permission-denied" ||
      e.code === "not-found");
    return { fid, status: e && e.code === "workspace-timeout"
      ? "timeout" : denied ? "denied" : "error", error: e };
  }
}
async function readFamilyIfMember(fid, user,
    timeoutMs = WORKSPACE_PROBE_TIMEOUT_MS) {
  const probe = await probeFamily(fid, user, timeoutMs);
  return probe.status === "found" ? probe.data : null;
}
async function ensureOwnWorkspace(user, options = {}) {
  const attempt = options.attempt ?? null;
  const deadline = options.deadline ?? (Date.now() + 5000);
  const remaining = () => Math.max(0, deadline - Date.now());
  const stale = () => attempt !== null &&
    attempt !== workspaceResolveAttempt;
  const ownId = user.uid;
  if (!options.knownStatus) {
    const existing = await probeFamily(ownId, user,
      Math.min(WORKSPACE_PROBE_TIMEOUT_MS, remaining()));
    if (stale()) return false;
    if (existing.status === "found")
      return adoptFamily(ownId, existing.data, user, options);
    // Unknown (timeout/network): never setDoc over a workspace
    // that may already exist — surface retry instead.
    if (existing.status === "timeout" || existing.status === "error")
      return false;
  } else if (options.knownStatus === "timeout" ||
             options.knownStatus === "error") {
    return false;
  }
  const fresh = {
    ownerUid: user.uid, members: [user.uid],
    memberProfiles: { [user.uid]: { username: user.username,
      email: user.email || "", joinedAt: Date.now() } },
    categories: DEFAULT_CATEGORY_DEFS.map((c) =>
      ({ name: c.name, emoji: c.emoji })),
    monthlyBudget: 0, groceryBudget: 0, dineoutBudget: 0,
    foodPool: null, createdAt: Date.now() };
  try {
    // Create directly — no read first (see note above). If it
    // already exists this becomes an update and rules reject the
    // extra fields; then it is readable and we adopt it.
    await withTimeout(fb.fsMod.setDoc(
      fb.fsMod.doc(fb.db, "families", ownId), fresh),
      Math.max(250, remaining() - 500), "create workspace");
    if (stale()) return false;
    const adopted = await adoptFamily(ownId, fresh, user, options);
    if (adopted) toast("Welcome! Your own fresh workspace is ready 🎉");
    return adopted;
  } catch (e) {
    if (stale()) return false;
    const again = await probeFamily(ownId, user,
      Math.min(WORKSPACE_PROBE_TIMEOUT_MS, remaining()));
    if (stale()) return false;
    if (again.status === "found")
      return adoptFamily(ownId, again.data, user, options);
    console.error("ensureOwnWorkspace", e);
    return false;
  }
}
function chooseProbedWorkspace(found, ctx) {
  const pick = (fid) => (fid && found.has(fid)) ? fid : null;
  const ownedShared = [DEFAULT_FAMILY_ID, ...ctx.storedOrder]
    .filter((fid, i, a) => a.indexOf(fid) === i)
    .find((fid) => fid !== ctx.user.uid &&
      found.get(fid)?.role === "owner");
  // 1. Explicit switch this session wins — except an explicit
  //    personal uid workspace (sign-up / "My workspace" tap on an
  //    empty new workspace) must not strand the owner away from
  //    the workspace they own (our-family, with Money/Bank).
  //    A brand-new user owns no shared workspace, so their own
  //    new empty budget still opens exactly as before.
  let chosen = ctx.explicit && ctx.explicit !== ctx.user.uid
    ? pick(ctx.explicit) : null;
  // 2. A workspace this user OWNS that is not just their personal
  //    uid workspace (Aafir's our-family) beats any Editor
  //    pointer — the owner is primary, Money must load. Prefer
  //    the legacy default, then stored order.
  if (!chosen) chosen = pick(ownedShared);
  if (!chosen) chosen = pick(ctx.explicit);
  // 3. Stored pointer (editor-only users stay in the shared
  //    workspace; their personal uid workspace does not steal
  //    them), then any Editor membership, then personal own.
  if (!chosen) chosen = pick(ctx.candidate);
  if (!chosen)
    chosen = ctx.storedOrder.find((fid) =>
      found.get(fid)?.role === "editor") || null;
  if (!chosen) chosen = pick(ctx.user.uid);
  if (!chosen) chosen = [...found.keys()][0] || null;
  return chosen;
}
// When every relevant probe timed out / errored (unknown, not
// denied), fall back to the stored pointer / owner claim path
// instead of hanging: adopt tentatively, subscribe, and let the
// family snapshot confirm (or the watchdog show retry UI).
// Requires stored evidence — never blindly adopt our-family.
function fallbackWorkspaceChoice(ctx) {
  const memberships = ctx.memberships || [];
  const byId = new Map(memberships.map((m) => [m.familyId, m]));
  const eligible = (fid) => !!fid && ctx.unknown.has(fid);
  const ordered = [];
  const push = (fid, role) => {
    if (eligible(fid) && !ordered.some((x) => x.familyId === fid))
      ordered.push({ familyId: fid, role });
  };
  const roleFor = (fid) => byId.get(fid)?.role ||
    (fid === DEFAULT_FAMILY_ID || fid === ctx.user.uid
      ? "owner" : "editor");
  // Explicit shared/editor choice wins; explicit personal uid
  // does not beat owner evidence below (empty new workspace).
  if (ctx.explicit && ctx.explicit !== ctx.user.uid)
    push(ctx.explicit, roleFor(ctx.explicit));
  // Owner claim path: stored pointer / membership says this user
  // owns our-family, but its probe never answered. A bank-anchor
  // backup for our-family on this phone is owner evidence too
  // (only the owner's Money subscription ever writes it).
  if (ctx.candidate === DEFAULT_FAMILY_ID ||
      byId.get(DEFAULT_FAMILY_ID)?.role === "owner" ||
      ctx.hasDefaultAccountsBackup ||
      // v89: sitting in an empty personal workspace while the
      // owner workspace probe never answered (and this is not a
      // brand-new sign-up) must not strand the owner without
      // Money/Bank — adopt our-family tentatively; the family
      // snapshot confirms role or shows retry, never writes.
      (ctx.explicit === ctx.user.uid && !ctx.justSignedUp))
    push(DEFAULT_FAMILY_ID, "owner");
  if (ctx.explicit) push(ctx.explicit, roleFor(ctx.explicit));
  if (ctx.candidate) push(ctx.candidate, roleFor(ctx.candidate));
  for (const m of memberships)
    if (m.role === "owner" && m.familyId !== ctx.user.uid)
      push(m.familyId, "owner");
  for (const m of memberships)
    if (m.role === "editor") push(m.familyId, "editor");
  if (byId.get(ctx.user.uid)?.role === "owner")
    push(ctx.user.uid, "owner");
  const choice = ordered[0] || null;
  if (!choice) return null;
  const profile = { username: ctx.user.username,
    email: ctx.user.email || "", joinedAt: Date.now() };
  choice.data = choice.role === "owner"
    ? { // Legacy our-family: ownerUid null + sole member triggers
        // the claim write in adoptFamily once it can land.
        ownerUid: choice.familyId === DEFAULT_FAMILY_ID
          ? null : ctx.user.uid,
        members: [ctx.user.uid],
        memberProfiles: { [ctx.user.uid]: profile } }
    : { ownerUid: "__unknown_owner__", members: [ctx.user.uid],
        memberProfiles: { [ctx.user.uid]: profile } };
  return choice;
}
async function resolveFamily(user, options = {}) {
  if (DEMO_MODE) {
    state.familyId = "demo"; state.role = "owner";
    state.workspaceLoading = false;
    return true;
  }
  const probeTimeoutMs = options.probeTimeoutMs ??
    WORKSPACE_PROBE_TIMEOUT_MS;
  const userTimeoutMs = options.userTimeoutMs ??
    WORKSPACE_USER_TIMEOUT_MS;
  const loadingTimeoutMs = options.loadingTimeoutMs ??
    WORKSPACE_LOADING_TIMEOUT_MS;
  const attempt = ++workspaceResolveAttempt;
  const deadline = Date.now() + loadingTimeoutMs;
  const stale = () => attempt !== workspaceResolveAttempt;
  state.workspaceLoading = true;
  state.workspaceError = null;
  state.workspaceUnconfirmed = false;
  if (workspaceMembershipsUid !== user.uid) state.memberships = [];
  render();
  armWorkspaceWatchdog(attempt, user, loadingTimeoutMs);

  const explicit = getExplicitWorkspace(user.uid);
  let candidate = lastKnownWorkspacePointer?.uid === user.uid
    ? lastKnownWorkspacePointer.familyId : null;
  let usersKnown = false;

  // v91: owner fid DIRECT. Known owner (remembered fid, owner
  // membership/pointer, or our-family bank backup on this
  // phone) opens that workspace immediately; the normal family
  // + money snapshots confirm role and balances. No probe race
  // that can land the owner in the empty personal workspace.
  // An explicit shared-workspace switch still wins, and a
  // brand-new sign-up still gets their own empty budget.
  // v93: known owner is never a brand-new sign-up; a stale
  // just-signed-up flag must not strand them in uid workspace.
  if (isKnownOwnerIdentity(user)) {
    try { sessionStorage.removeItem(
      "fgJustSignedUp:" + user.uid); } catch (e) {}
  }
  const justSignedUp = !isKnownOwnerIdentity(user) &&
    (() => { try { return !!sessionStorage
    .getItem("fgJustSignedUp:" + user.uid); }
    catch (e) { return false; } })();
  const directOwnerFid = (!explicit || explicit === user.uid ||
      explicit === DEFAULT_FAMILY_ID) &&
      !justSignedUp ? knownOwnerWorkspace(user) : null;
  if (directOwnerFid) {
    const profile = { username: user.username,
      email: user.email || "", joinedAt: Date.now() };
    const adopted = await adoptFamily(directOwnerFid,
      { ownerUid: user.uid, members: [user.uid],
        memberProfiles: { [user.uid]: profile } },
      user, { attempt, role: "owner", unconfirmed: true,
        persistMemberships: false });
    if (adopted && !stale())
      // Snapshot confirms; generous window for slow phone data.
      armWorkspaceWatchdog(attempt, user, 20000);
    return adopted;
  }

  // Start the always-relevant probes immediately, in parallel
  // with the users-doc read — a hanging candidate can no longer
  // block the owner doc (or vice versa).
  const probePromises = new Map();
  const startProbe = (fid, timeoutMs = probeTimeoutMs) => {
    if (fid && !probePromises.has(fid))
      probePromises.set(fid, probeFamily(fid, user, timeoutMs));
  };
  // Owner workspace probe (normal getDoc, one retry on
  // timeout/error) in parallel with everything else. If this
  // user owns it, it wins over an empty personal workspace /
  // stale pointer (chooseProbed).
  const startOwnerProbe = () => {
    if (probePromises.has(DEFAULT_FAMILY_ID)) return;
    probePromises.set(DEFAULT_FAMILY_ID, (async () => {
      let probe = await probeFamily(DEFAULT_FAMILY_ID, user,
        probeTimeoutMs);
      if (probe.status === "timeout" || probe.status === "error")
        probe = await probeFamily(DEFAULT_FAMILY_ID, user,
          Math.max(1500, Math.min(probeTimeoutMs,
            deadline - Date.now())));
      return probe;
    })());
  };
  startProbe(explicit);
  startOwnerProbe();
  startProbe(user.uid);
  startProbe(candidate);
  for (const m of state.memberships) startProbe(m.familyId);

  try {
    const u = await withTimeout(fb.fsMod.getDoc(
        fb.fsMod.doc(fb.db, "users", user.uid)), userTimeoutMs,
      "users doc");
    if (stale()) return false;
    usersKnown = true;
    if (u.exists()) {
      candidate = u.data().familyId || null;
      state.memberships = Array.isArray(u.data().memberships)
        ? u.data().memberships.filter((m) => m && m.familyId) : [];
    } else {
      candidate = null;
      state.memberships = [];
    }
    workspaceMembershipsUid = user.uid;
    lastKnownWorkspacePointer = { uid: user.uid, familyId: candidate };
  } catch (e) {
    if (stale()) return false;
    // Keep last-known pointer/memberships for fallback; the
    // parallel family probes may still resolve the owner.
    console.warn("users read", e);
  }
  const storedOrder = [...new Set([candidate,
    ...state.memberships.map((m) => m.familyId)].filter(Boolean))];
  // Additional candidates get the same per-probe budget, capped
  // by the overall loading deadline.
  const extraTimeout = Math.min(probeTimeoutMs,
    Math.max(250, deadline - Date.now() - 250));
  startProbe(candidate, extraTimeout);
  for (const fid of storedOrder) startProbe(fid, extraTimeout);

  const settled = await Promise.allSettled(
    [...probePromises.values()]);
  if (stale()) return false;
  const found = new Map();   // fid -> {data, role}
  const unknown = new Set(); // timeout/error: fallback-eligible
  const statuses = new Map();
  for (const result of settled) {
    if (result.status !== "fulfilled" || !result.value) continue;
    const probe = result.value;
    statuses.set(probe.fid, probe.status);
    if (probe.status === "found") {
      found.set(probe.fid, { data: probe.data,
        role: roleForFamilyData(probe.data, user) });
      rememberMembership(probe.fid, probe.data, user);
    } else if (probe.status === "timeout" ||
               probe.status === "error") {
      unknown.add(probe.fid);
    } else if (probe.fid !== DEFAULT_FAMILY_ID &&
               probe.fid !== user.uid) {
      // Definitively missing/denied: stale membership, forget it.
      state.memberships = state.memberships
        .filter((m) => m.familyId !== probe.fid);
    }
  }
  workspaceMembershipsUid = user.uid;

  const chosen = chooseProbedWorkspace(found,
    { explicit, candidate, storedOrder, user });
  const fallback = fallbackWorkspaceChoice(
    { explicit, candidate, memberships: state.memberships,
      user, unknown,
      hasDefaultAccountsBackup:
        hasAccountsBackupFor(DEFAULT_FAMILY_ID),
      justSignedUp: (() => { try { return !!sessionStorage
        .getItem("fgJustSignedUp:" + user.uid); }
        catch (e) { return false; } })() });
  // Owner-first even when the owner doc itself timed out: a
  // found Editor/personal workspace must not strand the owner
  // without Money if stored evidence says they own a workspace
  // whose probe never answered. An explicit shared choice wins;
  // an explicit empty personal workspace does not.
  const preferOwnerFallback =
    (!explicit || explicit === user.uid) && fallback &&
    fallback.role === "owner" && chosen !== fallback.familyId;
  if (chosen && !preferOwnerFallback) {
    const cand = candidate && found.get(candidate);
    if (!explicit && cand && cand.role === "editor" &&
        chosen !== candidate &&
        found.get(chosen).role === "owner") {
      state.workspaceNotice =
        "Back in My workspace (Owner) — Money is here. " +
        "You were pointed at a shared Editor workspace.";
    }
    const adopted = await adoptFamily(chosen,
      found.get(chosen).data, user,
      { attempt, persistMemberships: usersKnown });
    if (adopted && !stale()) clearWorkspaceWatchdog();
    return adopted;
  }

  if (fallback) {
    const adopted = await adoptFamily(fallback.familyId,
      fallback.data, user,
      { attempt, role: fallback.role, unconfirmed: true,
        persistMemberships: usersKnown });
    if (adopted && !stale())
      // Snapshot must confirm within one loading window, else
      // error + retry — never an infinite loading state.
      armWorkspaceWatchdog(attempt, user, loadingTimeoutMs);
    return adopted;
  }

  // Brand-new user (own doc definitively absent/denied): create
  // their workspace, still inside the loading deadline.
  const ownStatus = statuses.get(user.uid);
  if (ownStatus === "missing" || ownStatus === "denied") {
    const created = await ensureOwnWorkspace(user,
      { attempt, deadline, knownStatus: ownStatus,
        persistMemberships: usersKnown });
    if (stale()) return false;
    if (created) { clearWorkspaceWatchdog(); return true; }
  }

  if (stale()) return false;
  clearWorkspaceWatchdog();
  state.familyId = null; state.role = null;
  state.workspaceLoading = false;
  state.workspaceUnconfirmed = false;
  state.workspaceError =
    "Could not load your workspace. Check connection, then tap Try again.";
  render();
  toast(state.workspaceError);
  return false;
}
async function enterApp(user) {
  state.user = user;
  showApp();
  if (!DEMO_MODE) {
    // v91 token before probes; v211 force-refresh so a session
    // revoked by the password reset goes to login, not empty Bank.
    await ensureAuthReady(user, true);
    if (authSessionRevoked || !state.user) return;
    lastSessionCheckAt = Date.now();
    await resolveFamily(user);
  }
  else { state.familyId = "demo"; state.role = "owner"; }
  subscribeAll();
  render();
  setTimeout(() => maybeBackupReminder(), 1800);
}
function makeInviteCode() {
  const chars = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  let code = "";
  const buf = new Uint8Array(8);
  (window.crypto || {}).getRandomValues
    ? window.crypto.getRandomValues(buf)
    : buf.forEach((_, i) => buf[i] = Math.random() * 256);
  for (const b of buf) code += chars[b % chars.length];
  return code;
}
async function createInvite() {
  if (DEMO_MODE) { toast("Sharing works in the live app, not demo."); return; }
  if (!isOwner()) { toast("Only the owner can invite people."); return; }
  const code = makeInviteCode();
  await fb.fsMod.setDoc(fb.fsMod.doc(fb.db, "invites", code), {
    familyId: activeFamilyId(), ownerUid: state.user.uid,
    createdBy: state.user.uid, createdAt: Date.now(),
    expiresAt: Date.now() + 30 * 24 * 3600 * 1000, active: true });
  state.inviteCode = code;
  render();
  toast("Invite code created — share it with your family member");
}
async function switchWorkspace(fid) {
  if (!fid) return;
  // "My workspace" for the owner of our-family IS our-family
  // (Money/Bank live there) — never the empty personal uid
  // workspace. Normal-probe before allowing uid.
  if (fid === state.user?.uid && fid !== DEFAULT_FAMILY_ID &&
      !DEMO_MODE && fb) {
    const probe = await probeFamily(DEFAULT_FAMILY_ID,
      state.user, WORKSPACE_PROBE_TIMEOUT_MS);
    if (probe.status === "found" &&
        roleForFamilyData(probe.data, state.user) === "owner")
      fid = DEFAULT_FAMILY_ID;
  }
  // A user tap is the ONLY thing that records an explicit
  // session choice; automatic resolution never does.
  if (state.user) setExplicitWorkspace(state.user.uid, fid);
  state.workspaceNotice = null;
  if (fid === state.familyId) return;
  resetWorkspaceData();
  state.section = "groceries"; state.showShare = false;
  if (fid === state.user.uid) {
    if (!await ensureOwnWorkspace(state.user))
      state.workspaceError = "Could not open your workspace.";
  } else {
    const data = await readFamilyIfMember(fid, state.user);
    if (data) await adoptFamily(fid, data, state.user);
    else {
      state.memberships = state.memberships
        .filter((m) => m.familyId !== fid);
      toast("You are no longer a member of that workspace.");
      setExplicitWorkspace(state.user.uid, null);
      await resolveFamily(state.user);
    }
  }
  subscribeAll(); render();
  if (state.familyId)
    toast("Now in " + workspaceLabel() + " — live updates on ✓");
}
async function joinWithCode(rawCode) {
  const code = String(rawCode || "").trim().toUpperCase();
  if (!code) { toast("Enter the invite code"); return; }
  if (DEMO_MODE) { toast("Sharing works in the live app, not demo."); return; }
  const { doc, getDoc, updateDoc, arrayUnion } = fb.fsMod;
  const snap = await getDoc(doc(fb.db, "invites", code));
  if (!snap.exists()) { toast("That invite code was not found."); return; }
  const inv = snap.data();
  if (!inv.active || (inv.expiresAt && inv.expiresAt < Date.now())) {
    toast("That invite code has expired — ask for a new one."); return;
  }
  // Only "already in" if we are truly a MEMBER there — merely
  // pointing at that familyId (old fallback bug) must still join.
  if (inv.familyId === state.familyId &&
      state.members.includes(state.user.uid)) {
    toast("You are already in " + workspaceLabel() + "."); return;
  }
  await updateDoc(doc(fb.db, "families", inv.familyId), {
    members: arrayUnion(state.user.uid),
    ["memberProfiles." + state.user.uid]: {
      username: state.user.username, email: state.user.email || "",
      joinedAt: Date.now() },
    lastJoinCode: code });
  const data = await readFamilyIfMember(inv.familyId, state.user);
  if (!data) throw new Error("join-not-visible");
  resetWorkspaceData();
  state.section = "groceries"; state.showShare = false;
  setExplicitWorkspace(state.user.uid, inv.familyId);
  state.workspaceNotice = null;
  await adoptFamily(inv.familyId, data, state.user);
  subscribeAll(); render();
  toast("Joined " + workspaceLabel() +
        "! Groceries + Dine Out now update live 🎉");
}
async function removeMember(uidToRemove) {
  const { updateDoc, arrayRemove, deleteField } = fb.fsMod;
  await updateDoc(familyDocRef(), {
    members: arrayRemove(uidToRemove),
    ["memberProfiles." + uidToRemove]: deleteField() });
  toast("Member removed");
}
async function leaveWorkspace() {
  const leaving = state.familyId;
  const { updateDoc, arrayRemove, deleteField } = fb.fsMod;
  await updateDoc(familyDocRef(), {
    members: arrayRemove(state.user.uid),
    ["memberProfiles." + state.user.uid]: deleteField() });
  state.memberships = state.memberships
    .filter((m) => m.familyId !== leaving);
  setExplicitWorkspace(state.user.uid, null);
  state.workspaceNotice = null;
  resetWorkspaceData();
  state.familyId = null;
  if (!await ensureOwnWorkspace(state.user))
    await resolveFamily(state.user);
  state.section = "groceries"; state.showShare = false;
  subscribeAll(); render();
  toast("You are back in your own workspace");
}
async function switchToOwnWorkspace() {
  await switchWorkspace(state.user.uid);
}
function sharePanelHtml() {
  if (!state.showShare) return "";
  const owner = isOwner();
  const memberRows = state.members.map((uid) => {
    const prof = state.memberProfiles[uid] || {};
    const label = prof.username || prof.email || uid.slice(0, 8) + "…";
    const isSelf = state.user && uid === state.user.uid;
    const isFamOwner = uid === state.ownerUid ||
      (!state.ownerUid && state.members.length === 1);
    return `<div class="money-sub-row">
      <span class="money-sub-name">${esc(label)}${isSelf ? " (you)" : ""}
        <small class="money-area">${isFamOwner ? "👑 Owner" : "✏️ Editor"}</small></span>
      ${owner && !isSelf ? `<button type="button" class="btn btn-small btn-ghost"
        data-remove-member="${esc(uid)}">Remove</button>` : ""}
    </div>`;
  }).join("");
  // Current workspace entry always reflects the LIVE role/label,
  // never a stale stored one.
  const known = (state.memberships || []).map((m) =>
    m.familyId === state.familyId && state.role
      ? { ...m, role: state.role, label: workspaceLabel() } : m);
  // v89: only offer the personal uid workspace when the user
  // does not already own a real (non-uid) workspace — offering
  // both as "My workspace" let the owner land in the empty
  // one with no Bank balances.
  const ownsRealWorkspace = known.some((m) =>
    m.role === "owner" && m.familyId !== state.user?.uid) ||
    (isOwner() && state.familyId &&
     state.familyId !== state.user?.uid);
  if (state.user && !ownsRealWorkspace &&
      !known.some((m) => m.familyId === state.user.uid))
    known.push({ familyId: state.user.uid, label: "My workspace",
                 role: "owner" });
  const switcher = known.length > 1 ? `<div class="form-row"
      style="flex-wrap:wrap">${known.map((m) =>
      `<button type="button" class="btn btn-small ${
        m.familyId === state.familyId ? "" : "btn-ghost"}"
        data-switch-workspace="${esc(m.familyId)}"
        ${m.familyId === state.familyId ? "disabled" : ""}>
        ${m.familyId === state.familyId ? "● " : ""}${esc(membershipButtonLabel(m))}</button>`).join("")}</div>` : "";
  return `<div class="card form-grid share-panel">
    <div class="section-label" style="margin:0">Sharing</div>
    
    ${switcher}
    
    <div>${memberRows || `<p class="hint">Loading members…</p>`}</div>
    ${owner ? `<div class="form-row">
        <button type="button" class="btn btn-small" data-create-invite>
          🔗 Invite</button>
        ${state.inviteCode ? `<span class="invite-code">${esc(state.inviteCode)}</span>` : ""}
      </div>
      ${state.inviteCode ? `` : ""}` : ""}
    <form id="join-form" class="form-row">
      <label class="field">Join code
        <input id="join-code" autocomplete="off" autocapitalize="characters"
          placeholder="e.g. ABCD2345"></label>
      <button type="submit" class="btn btn-small" style="align-self:end">Join</button>
    </form>
    ${!owner ? `<div class="form-row">
        <button type="button" class="btn btn-small btn-ghost" data-leave-workspace>
          Leave</button>
        <button type="button" class="btn btn-small btn-ghost" data-own-workspace>
          My workspace</button></div>`
      : (state.familyId !== state.user?.uid ? `<div class="form-row">
        <button type="button" class="btn btn-small btn-ghost" data-own-workspace>
          My workspace</button></div>` : "")}
  </div>`;
}
function bindSharePanel() {
  const ci = $("[data-create-invite]");
  if (ci) ci.onclick = async () => {
    try { await createInvite(); }
    catch (e) { console.error(e); toast("Could not create invite — publish the updated Firestore rules."); }
  };
  const jf = $("#join-form");
  if (jf) jf.addEventListener("submit", async (e) => {
    e.preventDefault();
    try { await joinWithCode($("#join-code").value); }
    catch (err) { console.error(err);
      toast("Could not join (" + (err.code || err.message || "error") +
            ") — check the code, then tap ↻ Refresh."); }
  });
  $$("[data-remove-member]").forEach((b) => b.onclick = async () => {
    if (await confirmDialog("Remove this member? They will lose access " +
        "to Groceries + Dine Out here (their own workspace stays).", "Remove")) {
      try { await removeMember(b.dataset.removeMember); }
      catch (e) { console.error(e); toast("Could not remove member."); }
    }
  });
  const lv = $("[data-leave-workspace]");
  if (lv) lv.onclick = async () => {
    if (await confirmDialog("Leave this shared workspace?", "Leave")) {
      try { await leaveWorkspace(); }
      catch (e) { console.error(e); toast("Could not leave."); }
    }
  };
  $$("[data-switch-workspace]").forEach((b) => b.onclick = async () => {
    try { await switchWorkspace(b.dataset.switchWorkspace); }
    catch (e) { console.error(e); toast("Could not switch workspace."); }
  });
  const ow = $("[data-own-workspace]");
  if (ow) ow.onclick = async () => {
    try { await switchToOwnWorkspace(); }
    catch (e) { console.error(e); toast("Could not switch workspace."); }
  };
}


// ---------- v228 Backup: share fallback + presentable Excel ----------
// v228: Share failed on phone with no way forward. Likely
// causes: iOS drops the tap's user-activation while the backup
// is collected from Firestore (navigator.share then rejects
// NotAllowedError), and some share targets reject a 2-file
// JSON+XLSX share even when canShare() said yes. Fix: try
// [JSON+Excel] -> [JSON] -> [Excel]; if every share attempt
// fails (not a user cancel), DOWNLOAD both files and toast
// the EXACT share error + that the files were saved instead,
// so a backup always lands somewhere. Excel rebuilt as a
// presentable workbook: one clear tab per section, title +
// subtitle, styled heading table (green header, banded rows,
// borders, money formats, totals), column widths, frozen
// headings, filters, print setup and tab colours — curated
// readable columns instead of raw field dumps.
// ---------- v227 Backup: JSON + Excel download, share, restore ----------
// Aafir asked "time to time how can i back the things" + Excel
// .xlsx + auto backup to Gmail/Drive if possible, else
// share/save. Silent Gmail/Drive upload is NOT possible from
// this PWA alone (no backend, no Google OAuth/Drive scope is
// configured), so the honest equivalent is: one-tap Share
// (phone share sheet -> Gmail / Drive / Files) + JSON and
// Excel downloads + restore-from-JSON + an auto REMINDER
// (weekly/monthly, per device) when a backup is due.
// JSON is the restorable full backup (raw Firestore docs:
// family fields + products/items/history/dineout/money incl.
// month plans, accounts, templates, budgets). Excel is a
// readable copy (sheets per section) — restore uses JSON.
const BACKUP_COLLECTIONS = ["products", "items", "history",
  "dineout", "money"];
const BACKUP_LAST_KEY = "fgLastBackupAt";
const BDG_LAST_KEY = "fgBdgLastImportAt"; // v236 Excel-main
const BACKUP_REMINDER_KEY = "fgBackupReminder"; // off|weekly|monthly
const BACKUP_SNOOZE_KEY = "fgBackupReminderSnoozeUntil";
let backupBusy = false;
let backupReminderShownFor = null;

function downloadFile(filename, content, type = "application/json") {
  const blob = content instanceof Blob ? content
    : new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
const backupStamp = () => {
  const d = new Date();
  const p = (n) => String(n).padStart(2, "0");
  return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" +
    p(d.getDate()) + "-" + p(d.getHours()) + p(d.getMinutes());
};
function backupReminderChoice() {
  try {
    const v = localStorage.getItem(BACKUP_REMINDER_KEY);
    return ["off", "weekly", "monthly"].includes(v) ? v : "weekly";
  } catch (e) { return "weekly"; }
}
function lastBackupAt() {
  try {
    const v = Number(localStorage.getItem(BACKUP_LAST_KEY));
    return Number.isFinite(v) && v > 0 ? v : 0;
  } catch (e) { return 0; }
}
function markBackupDone() {
  try {
    localStorage.setItem(BACKUP_LAST_KEY, String(Date.now()));
    localStorage.removeItem(BACKUP_SNOOZE_KEY);
  } catch (e) {}
  updateBackupSettingsUi();
}
function backupDue() {
  const choice = backupReminderChoice();
  if (choice === "off" || !state.user || !isOwner()) return false;
  try {
    if (Date.now() < Number(localStorage.getItem(
        BACKUP_SNOOZE_KEY) || 0)) return false;
  } catch (e) {}
  const last = lastBackupAt();
  if (!last) return true;
  const days = choice === "monthly" ? 30 : 7;
  return Date.now() - last >= days * 24 * 3600 * 1000;
}
function updateBackupSettingsUi() {
  const status = $("#backup-status");
  if (status) {
    const last = lastBackupAt();
    status.textContent = !isOwner() && state.user
      ? "Owner only (includes Money/Bank)"
      : last ? "Last backup " +
          new Date(last).toLocaleDateString(undefined,
            { day: "numeric", month: "short", year: "numeric" }) +
          (backupDue() ? " · due now" : "")
        : "No backup yet on this device";
  }
  $$("[data-backup-reminder]").forEach((b) => {
    const on = b.dataset.backupReminder === backupReminderChoice();
    b.classList.toggle("active", on);
    b.setAttribute("aria-pressed", on ? "true" : "false");
  });
  const bdgStatus = $("#bdg-status");
  if (bdgStatus) {
    let last = 0;
    try { last = Number(localStorage.getItem(BDG_LAST_KEY)) || 0; }
    catch (e) {}
    bdgStatus.textContent = !isOwner() && state.user
      ? "Owner only"
      : last ? "Last Excel import " +
          new Date(last).toLocaleDateString(undefined,
            { day: "numeric", month: "short", year: "numeric" })
        : "Money + Loan from BDG.xlsx";
  }
  const dis = backupBusy || (!!state.user && !isOwner());
  ["#backup-json-button", "#backup-excel-button",
   "#backup-share-button", "#backup-restore-button",
   "#bdg-import-button", "#bdg-export-button"]
    .forEach((sel) => { const el = $(sel); if (el) el.disabled = dis; });
}
async function maybeBackupReminder(attempt = 0) {
  if (!state.user || backupBusy) return;
  if (!state.familyId || !state.role) {
    if (attempt < 6)
      setTimeout(() => maybeBackupReminder(attempt + 1), 1500);
    return;
  }
  if (!backupDue()) return;
  const key = state.user.uid + ":" + state.familyId;
  if (backupReminderShownFor === key) return;
  backupReminderShownFor = key;
  const ok = await confirmDialog(
    "⏰ Backup due. Save a backup now? " +
    "Share/save it to Gmail, Drive or Files — keep it private 🔒",
    "Share / save backup");
  if (ok) {
    await shareBackup();
  } else {
    try {
      localStorage.setItem(BACKUP_SNOOZE_KEY,
        String(Date.now() + 24 * 3600 * 1000));
    } catch (e) {}
    toast("Backup reminder tomorrow ⏰");
  }
}
function backupGuard() {
  if (!state.user) { toast("Sign in first"); return false; }
  if (!isOwner()) {
    toast("Backup is owner only (includes Money/Bank)");
    return false;
  }
  if (backupBusy) return false;
  if (!DEMO_MODE && journalPendingCount()) {
    toast("Syncing… wait for Live, then backup");
    return false;
  }
  return true;
}
async function collectBackupData() {
  const base = {
    app: "Our Family Basket",
    backupVersion: 1,
    appVersion: APP_VERSION,
    exportedAt: new Date().toISOString(),
    familyId: state.familyId || null,
    collections: {}
  };
  if (DEMO_MODE) {
    const d = demoStore.load();
    base.family = {
      monthlyBudget: d.budget ?? null,
      groceryBudget: d.groceryBudget ?? null,
      dineoutBudget: d.dineoutBudget ?? null,
      foodPool: d.foodPool || null,
      categories: d.categories || null
    };
    const strip = (rows) => (rows || []).map((r) => {
      const { id, ...data } = r || {};
      return { id: String(id || uid()), data };
    });
    base.collections.products = strip(d.products);
    base.collections.items = strip(d.items);
    base.collections.history = strip(d.history);
    base.collections.dineout = strip(d.dineout);
    base.collections.money = strip(d.money);
    for (const [ym, plan] of Object.entries(d.monthPlans || {}))
      base.collections.money.push(
        { id: PLAN_DOC_PREFIX + ym, data: { plan } });
    if (d.budgets) base.collections.money.push(
      { id: BUDGETS_MARKER_ID, data: { budgets: d.budgets } });
    if (d.accounts) base.collections.money.push({
      id: ACCOUNTS_DOC_ID,
      data: { accounts: d.accounts, slBaseRate: d.slBaseRate || 80,
        splitwiseRolloverMonth: d.splitwiseRolloverMonth || null } });
    if (d.moneyTemplates) base.collections.money.push(
      { id: TEMPLATES_DOC_ID,
        data: { templates: d.moneyTemplates } });
    if (Number(d.seedVersion) > 0) base.collections.products.push(
      { id: SEED_MARKER_ID,
        data: { seedVersion: Number(d.seedVersion) } });
    return base;
  }
  if (!state.familyId)
    throw new Error("Workspace not loaded yet");
  // v235: backup from already-loaded state — ZERO Firestore
  // reads (was getDoc + getDocs every collection incl. ~968
  // products). Money system docs rebuilt from state.
  base.family = {
    monthlyBudget: state.budget ?? null,
    groceryBudget: state.groceryBudget ?? null,
    dineoutBudget: state.dineoutBudget ?? null,
    foodPool: state.foodPool || null,
    categories: state.categories || null,
    members: state.members || [],
    memberProfiles: state.memberProfiles || {},
    ownerUid: state.ownerUid || null
  };
  const strip = (rows) => (rows || []).map((r) => {
    const { id, ...data } = r || {};
    return { id: String(id || uid()),
      data: JSON.parse(JSON.stringify(data)) };
  });
  base.collections.products = strip(state.products);
  base.collections.items = strip(state.items);
  base.collections.history = strip(state.history);
  base.collections.dineout = strip(state.dineout);
  base.collections.money = strip(state.money);
  for (const [ym, plan] of Object.entries(state.monthPlans || {}))
    base.collections.money.push(
      { id: PLAN_DOC_PREFIX + ym, data: { plan } });
  if (state.budgets && Object.keys(state.budgets).length)
    base.collections.money.push(
      { id: BUDGETS_MARKER_ID, data: { budgets: state.budgets } });
  if (state.accounts) base.collections.money.push({
    id: ACCOUNTS_DOC_ID,
    data: { accounts: state.accounts,
      slBaseRate: state.slBaseRate || 80,
      splitwiseRolloverMonth:
        state.splitwiseRolloverMonth || null } });
  if (state.moneyTemplates) base.collections.money.push(
    { id: TEMPLATES_DOC_ID,
      data: { templates: state.moneyTemplates } });
  if (Number(state.seedVersion) > 0)
    base.collections.products.push(
      { id: SEED_MARKER_ID,
        data: { seedVersion: Number(state.seedVersion) } });
  return base;
}
const backupCountsText = (b) => BACKUP_COLLECTIONS
  .map((n) => n + " " + ((b.collections?.[n] || []).length))
  .join(" · ");
async function downloadBackupJson() {
  if (!backupGuard()) return;
  backupBusy = true; updateBackupSettingsUi();
  try {
    const data = await collectBackupData();
    downloadFile("our-family-basket-backup-" + backupStamp() +
      ".json", JSON.stringify(data, null, 2), "application/json");
    markBackupDone();
    toast("Backup downloaded — keep it private 🔒");
  } catch (err) {
    console.error(err);
    toastExactError("Backup failed:", err);
  } finally {
    backupBusy = false; updateBackupSettingsUi();
  }
}
// --- Excel .xlsx, generated natively (OOXML zip, stored) ---
const xmlEsc = (s) => String(s ?? "")
  .replace(/&/g, "&amp;").replace(/</g, "&lt;")
  .replace(/>/g, "&gt;").replace(/"/g, "&quot;")
  .replace(/'/g, "&apos;")
  .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, "");
function xlsxColName(n) {
  let s = "";
  for (n++; n > 0; n = Math.floor((n - 1) / 26))
    s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
  return s;
}
// Presentable sheet: title row, subtitle row, blank row,
// styled heading row (row 4), banded data rows, optional
// totals row. Style indexes match XLSX_STYLES_XML below.
function xlsxSheetXml(sheet) {
  const cols = sheet.columns;
  const lastCol = xlsxColName(cols.length - 1);
  const styleFor = (col, band, bold) => {
    if (bold) return col.format === "money" ? 14
      : col.format === "int" || col.format === "qty" ? 15
      : col.format === "center" ? 16 : 13;
    const base = col.format === "money" ? 8
      : col.format === "int" || col.format === "qty" ? 10
      : col.format === "center" ? 6
      : col.format === "wrap" ? 18 : 4;
    return base + band;
  };
  const cell = (v, c, r, style) => {
    if (v === null || v === undefined || v === "") return "";
    const ref = xlsxColName(c) + r;
    if (typeof v === "number" && Number.isFinite(v))
      return `<c r="${ref}" s="${style}"><v>${v}</v></c>`;
    return `<c r="${ref}" s="${style}" t="inlineStr"><is><t xml:space="preserve">${xmlEsc(v)}</t></is></c>`;
  };
  const rowsXml = [];
  rowsXml.push(`<row r="1" ht="30" customHeight="1">${cell(sheet.title, 0, 1, 1)}</row>`);
  rowsXml.push(`<row r="2" ht="21" customHeight="1">${cell(sheet.subtitle || "", 0, 2, 2)}</row>`);
  rowsXml.push(`<row r="3" ht="7" customHeight="1"></row>`);
  rowsXml.push(`<row r="4" ht="32" customHeight="1">${cols.map((col, c) =>
    cell(col.label, c, 4, 3)).join("")}</row>`);
  let r = 5;
  if (!sheet.rows.length) {
    rowsXml.push(`<row r="${r}" ht="20" customHeight="1">${cell("No records in this backup.", 0, r, 17)}</row>`);
    r++;
  }
  sheet.rows.forEach((row, i) => {
    const bold = !Array.isArray(row) && !!row.bold;
    const cells = Array.isArray(row) ? row : row.cells;
    rowsXml.push(`<row r="${r}" ht="18" customHeight="1">${cols.map((col, c) =>
      cell(cells[c], c, r, styleFor(col, i % 2, bold))).join("")}</row>`);
    r++;
  });
  if (sheet.total) {
    rowsXml.push(`<row r="${r}" ht="22" customHeight="1">${cols.map((col, c) =>
      cell(sheet.total[c], c, r, styleFor(col, 0, true))).join("")}</row>`);
    r++;
  }
  const merges = cols.length > 1
    ? `<mergeCells count="2"><mergeCell ref="A1:${lastCol}1"/><mergeCell ref="A2:${lastCol}2"/></mergeCells>`
    : "";
  const filter = sheet.rows.length
    ? `<autoFilter ref="A4:${lastCol}${4 + sheet.rows.length}"/>` : "";
  const landscape = cols.length > 5;
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n` +
    `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
    `<sheetPr><tabColor rgb="${sheet.color || "15803D"}"/><pageSetUpPr fitToPage="1"/></sheetPr>` +
    `<dimension ref="A1:${lastCol}${r - 1}"/>` +
    `<sheetViews><sheetView workbookViewId="0" showGridLines="0">` +
    `<pane ySplit="4" topLeftCell="A5" activePane="bottomLeft" state="frozen"/>` +
    `<selection pane="bottomLeft" activeCell="A5" sqref="A5"/></sheetView></sheetViews>` +
    `<sheetFormatPr defaultRowHeight="18"/>` +
    `<cols>${cols.map((col, c) =>
      `<col min="${c + 1}" max="${c + 1}" width="${col.width}" customWidth="1"/>`).join("")}</cols>` +
    `<sheetData>${rowsXml.join("")}</sheetData>${filter}${merges}` +
    `<printOptions horizontalCentered="1"/>` +
    `<pageMargins left="0.35" right="0.35" top="0.5" bottom="0.5" header="0.25" footer="0.25"/>` +
    `<pageSetup paperSize="9" orientation="${landscape ? "landscape" : "portrait"}" fitToWidth="1" fitToHeight="0"/>` +
    `<headerFooter><oddFooter><C>Our Family Basket backup — private &amp;P / &amp;N</C></oddFooter></headerFooter>` +
    `</worksheet>`;
}
const XLSX_STYLES_XML = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n` +
  `<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
  `<numFmts count="2">` +
  `<numFmt numFmtId="164" formatCode="#,##0.00;[Red]-#,##0.00"/>` +
  `<numFmt numFmtId="165" formatCode="#,##0.##"/>` +
  `</numFmts>` +
  `<fonts count="6">` +
  `<font><sz val="11"/><name val="Calibri"/><color rgb="1F2937"/></font>` +
  `<font><b/><sz val="16"/><name val="Calibri"/><color rgb="FFFFFF"/></font>` +
  `<font><i/><sz val="10"/><name val="Calibri"/><color rgb="475569"/></font>` +
  `<font><b/><sz val="11"/><name val="Calibri"/><color rgb="FFFFFF"/></font>` +
  `<font><b/><sz val="11"/><name val="Calibri"/><color rgb="14532D"/></font>` +
  `<font><i/><sz val="11"/><name val="Calibri"/><color rgb="64748B"/></font>` +
  `</fonts>` +
  `<fills count="8">` +
  `<fill><patternFill patternType="none"/></fill>` +
  `<fill><patternFill patternType="gray125"/></fill>` +
  `<fill><patternFill patternType="solid"><fgColor rgb="166534"/></patternFill></fill>` +
  `<fill><patternFill patternType="solid"><fgColor rgb="EAF4EC"/></patternFill></fill>` +
  `<fill><patternFill patternType="solid"><fgColor rgb="15803D"/></patternFill></fill>` +
  `<fill><patternFill patternType="solid"><fgColor rgb="FFFFFF"/></patternFill></fill>` +
  `<fill><patternFill patternType="solid"><fgColor rgb="F3F8F4"/></patternFill></fill>` +
  `<fill><patternFill patternType="solid"><fgColor rgb="DCFCE7"/></patternFill></fill>` +
  `</fills>` +
  `<borders count="4">` +
  `<border/>` +
  `<border><left style="thin"><color rgb="D9E2DC"/></left><right style="thin"><color rgb="D9E2DC"/></right><top style="thin"><color rgb="D9E2DC"/></top><bottom style="thin"><color rgb="D9E2DC"/></bottom></border>` +
  `<border><left style="thin"><color rgb="14532D"/></left><right style="thin"><color rgb="14532D"/></right><top style="thin"><color rgb="14532D"/></top><bottom style="medium"><color rgb="14532D"/></bottom></border>` +
  `<border><left style="thin"><color rgb="D9E2DC"/></left><right style="thin"><color rgb="D9E2DC"/></right><top style="medium"><color rgb="15803D"/></top><bottom style="double"><color rgb="15803D"/></bottom></border>` +
  `</borders>` +
  `<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>` +
  `<cellXfs count="20">` +
  // 0 default, 1 title, 2 subtitle, 3 heading
  `<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>` +
  `<xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"><alignment vertical="center"/></xf>` +
  `<xf numFmtId="0" fontId="2" fillId="3" borderId="0" xfId="0" applyFont="1" applyFill="1"><alignment vertical="center" wrapText="1"/></xf>` +
  `<xf numFmtId="0" fontId="3" fillId="4" borderId="2" xfId="0" applyFont="1" applyFill="1" applyBorder="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>` +
  // 4/5 text, 6/7 centre, 8/9 money, 10/11 qty, 12 spare
  [5, 6].map((f) => `<xf numFmtId="0" fontId="0" fillId="${f}" borderId="1" xfId="0" applyFill="1" applyBorder="1"><alignment vertical="center"/></xf>`).join("") +
  [5, 6].map((f) => `<xf numFmtId="0" fontId="0" fillId="${f}" borderId="1" xfId="0" applyFill="1" applyBorder="1"><alignment horizontal="center" vertical="center"/></xf>`).join("") +
  [5, 6].map((f) => `<xf numFmtId="164" fontId="0" fillId="${f}" borderId="1" xfId="0" applyNumberFormat="1" applyFill="1" applyBorder="1"><alignment vertical="center"/></xf>`).join("") +
  [5, 6].map((f) => `<xf numFmtId="165" fontId="0" fillId="${f}" borderId="1" xfId="0" applyNumberFormat="1" applyFill="1" applyBorder="1"><alignment horizontal="center" vertical="center"/></xf>`).join("") +
  `<xf numFmtId="0" fontId="0" fillId="5" borderId="1" xfId="0" applyFill="1" applyBorder="1"><alignment vertical="center"/></xf>` +
  // 13 total text, 14 total money, 15 total qty, 16 total centre, 17 empty note
  `<xf numFmtId="0" fontId="4" fillId="7" borderId="3" xfId="0" applyFont="1" applyFill="1" applyBorder="1"><alignment vertical="center"/></xf>` +
  `<xf numFmtId="164" fontId="4" fillId="7" borderId="3" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1"><alignment vertical="center"/></xf>` +
  `<xf numFmtId="165" fontId="4" fillId="7" borderId="3" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1"><alignment horizontal="center" vertical="center"/></xf>` +
  `<xf numFmtId="0" fontId="4" fillId="7" borderId="3" xfId="0" applyFont="1" applyFill="1" applyBorder="1"><alignment horizontal="center" vertical="center"/></xf>` +
  `<xf numFmtId="0" fontId="5" fillId="5" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1"><alignment vertical="center"/></xf>` +
  // 18/19 wrapped text
  [5, 6].map((f) => `<xf numFmtId="0" fontId="0" fillId="${f}" borderId="1" xfId="0" applyFill="1" applyBorder="1"><alignment vertical="center" wrapText="1"/></xf>`).join("") +
  `</cellXfs>` +
  `<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>` +
  `</styleSheet>`;
const CRC_TABLE = (() => {
  const t = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++)
      c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c;
  }
  return t;
})();
function crc32(bytes) {
  let c = -1;
  for (let i = 0; i < bytes.length; i++)
    c = (c >>> 8) ^ CRC_TABLE[(c ^ bytes[i]) & 0xFF];
  return (c ^ -1) >>> 0;
}
function zipStoredBlob(files) {
  // files: [{name, text}] — uncompressed ZIP (valid .xlsx).
  const enc = new TextEncoder();
  const chunks = [], central = [];
  let offset = 0;
  const u16 = (v) => [v & 255, (v >> 8) & 255];
  const u32 = (v) => [v & 255, (v >> 8) & 255,
    (v >> 16) & 255, (v >> 24) & 255];
  for (const f of files) {
    const name = enc.encode(f.name);
    const data = typeof f.text === "string"
      ? enc.encode(f.text) : f.text;
    const crc = crc32(data);
    const local = new Uint8Array([].concat(
      u32(0x04034b50), u16(20), u16(0x0800), u16(0),
      u16(0), u16(0x21), u32(crc), u32(data.length),
      u32(data.length), u16(name.length), u16(0)));
    chunks.push(local, name, data);
    central.push(new Uint8Array([].concat(
      u32(0x02014b50), u16(20), u16(20), u16(0x0800), u16(0),
      u16(0), u16(0x21), u32(crc), u32(data.length),
      u32(data.length), u16(name.length), u16(0), u16(0),
      u16(0), u16(0), u32(0), u32(offset))), name);
    offset += local.length + name.length + data.length;
  }
  let centralSize = 0;
  central.forEach((c) => { centralSize += c.length; });
  const end = new Uint8Array([].concat(
    u32(0x06054b50), u16(0), u16(0), u16(files.length),
    u16(files.length), u32(centralSize), u32(offset), u16(0)));
  return new Blob([...chunks, ...central, end],
    { type: "application/vnd.openxmlformats-officedocument." +
      "spreadsheetml.sheet" });
}
function buildBackupXlsx(backup) {
  const docs = (name) => (backup.collections?.[name] || [])
    .map((d) => ({ id: d.id, ...(d.data || {}) }));
  const money = docs("money");
  const plans = money.filter((d) =>
    String(d.id).startsWith(PLAN_DOC_PREFIX) && d.plan)
    .sort((a, b) => String(a.plan.month)
      .localeCompare(String(b.plan.month)));
  const entries = money.filter((d) =>
    !SYSTEM_DOC_IDS.has(d.id) &&
    !String(d.id).startsWith(PLAN_DOC_PREFIX));
  const accountsDoc = money.find((d) => d.id === ACCOUNTS_DOC_ID) ||
    money.find((d) => d.id === LEGACY_ACCOUNTS_DOC_ID);
  const templatesDoc = money.find((d) => d.id === TEMPLATES_DOC_ID) ||
    money.find((d) => d.id === LEGACY_TEMPLATES_DOC_ID);
  const rate = Number(accountsDoc?.slBaseRate) > 0
    ? Number(accountsDoc.slBaseRate) : 80;
  const num = (v) => {
    const n = Number(String(v ?? "").replace(/,/g, ""));
    return Number.isFinite(n) ? n : 0;
  };
  const hasNum = (v) => v !== null && v !== undefined &&
    v !== "" && Number.isFinite(Number(String(v).replace(/,/g, "")));
  const txt = (v) => v === null || v === undefined ? ""
    : typeof v === "object" ? "" : String(v);
  const pick = (o, keys) => {
    for (const k of keys)
      if (o?.[k] !== null && o?.[k] !== undefined && o?.[k] !== "")
        return o[k];
    return "";
  };
  const dateText = (v) => {
    if (v && typeof v === "object") { // Firestore timestamp JSON
      const sec = Number(v.seconds ?? v._seconds);
      if (Number.isFinite(sec) && sec > 0)
        return new Date(sec * 1000).toISOString().slice(0, 10);
      return "";
    }
    const n = Number(v);
    if (Number.isFinite(n) && n > 100000000000)
      return new Date(n).toISOString().slice(0, 10);
    const t = txt(v);
    return /^\d{4}-\d{2}-\d{2}/.test(t) ? t.slice(0, 10) : t;
  };
  const monthText = (ym) => {
    const m = /^(\d{4})-(\d{2})$/.exec(txt(ym));
    if (!m) return txt(ym);
    return new Date(Date.UTC(+m[1], +m[2] - 1, 1))
      .toLocaleDateString("en-GB",
        { month: "short", year: "numeric", timeZone: "UTC" });
  };
  const entryDate = (e) => dateText(pick(e,
    ["date", "createdAt", "updatedAt", "month"]));
  const byDateDesc = (a, b) =>
    entryDate(b).localeCompare(entryDate(a));
  const exported = backup.exportedAt
    ? new Date(backup.exportedAt).toLocaleString("en-GB") : "";
  const sub = (what) => what + "  ·  Exported " + exported +
    "  ·  " + (backup.appVersion || "") +
    "  ·  Restore uses the JSON backup — keep private 🔒";
  const C = (label, width, format) => ({ label, width, format });

  // --- Money: one row per month, then every plan line ---
  const monthlyRows = plans.map((d) => {
    const p = d.plan;
    const frozen = Number(p.freezeExplicitAt) ||
      Number(p.confirmedAt) || 0;
    return [monthText(p.month), txt(p.month),
      txt(p.label), txt(p.kind) || "—",
      (p.lines || []).length,
      frozen ? "🔒 " + dateText(frozen) : "Open"];
  });
  const planRows = [];
  for (const d of plans)
    for (const l of (d.plan.lines || [])) {
      const budget = num(l.budget), actual = num(l.actual);
      const row = [monthText(d.plan.month),
        txt(l.groupName || l.group), txt(l.sub || l.name),
        txt(l.type), budget, actual, budget - actual];
      planRows.push(/subtotal|total/i.test(txt(l.type))
        ? { cells: row, bold: true } : row);
    }

  // --- Money entries, split into understandable tabs ---
  const entryRow = (e) => [
    entryDate(e), monthText(pick(e, ["month"]) ||
      entryDate(e).slice(0, 7)),
    txt(pick(e, ["groupName", "group", "category"])),
    txt(pick(e, ["sub", "person", "name", "item"])),
    txt(e.type), num(pick(e, ["amount", "value", "sarAmount"])),
    txt(pick(e, ["note", "description"]))];
  const plainEntries = entries.filter((e) =>
    e.type !== "loanDetail" && e.type !== "loan" &&
    e.type !== "transfer" && !e.fromAccount && !e.toAccount &&
    !/petrol/i.test(txt(e.sub)) && e.type !== "petrol")
    .sort(byDateDesc);
  const loanEntries = entries.filter((e) =>
    e.type === "loan" || e.type === "loanDetail")
    .sort(byDateDesc);
  const petrolEntries = entries.filter((e) =>
    /petrol/i.test(txt(e.sub)) || e.type === "petrol")
    .sort(byDateDesc);
  const transferEntries = entries.filter((e) =>
    e.type === "transfer" || e.fromAccount || e.toAccount)
    .sort(byDateDesc);
  const accountName = (id) => txt((accountsDoc?.accounts || [])
    .find((a) => a.id === id)?.name) || txt(id);

  // --- Bank: current balance = anchor + transfer movements
  // (same rule as the app; imported ledger-only rows excluded)
  const movement = (acctId) => {
    let move = 0;
    for (const e of entries) {
      if (e.type !== "transfer" || e.ledgerOnly ||
          e.pendingAccountLink) continue;
      if (e.fromAccount === acctId)
        move -= num(e.amount) + num(e.charges);
      if (e.toAccount === acctId)
        move += num(e.receivedAmount ?? e.amount);
    }
    return Math.round(move * 100) / 100;
  };
  const accountRows = (accountsDoc?.accounts || []).map((a) => {
    const bal = Math.round((num(a.anchorBalance) +
      movement(a.id)) * 100) / 100;
    const sar = /lkr/i.test(txt(a.currency))
      ? Math.round(bal / rate * 100) / 100 : bal;
    return { cells: [txt(a.emoji) + " " + txt(a.name || a.id),
      txt(a.currency) || "SAR", bal, sar,
      dateText(a.anchorDate),
      a.deleted ? "Deleted (history kept)" : "Active"],
      sar: a.deleted ? 0 : sar };
  });
  const bankTotalSar = Math.round(accountRows
    .reduce((t, r) => t + r.sar, 0) * 100) / 100;

  // --- Templates: Single vs Family side by side ---
  const tpl = templatesDoc?.templates || {};
  const tplLabels = [...new Set([
    ...Object.keys(tpl.single || {}),
    ...Object.keys(tpl.family || {})])];
  const tplRows = tplLabels.map((label) => [
    label,
    hasNum(tpl.single?.[label]) ? num(tpl.single[label]) : "",
    hasNum(tpl.family?.[label]) ? num(tpl.family[label]) : "",
    hasNum(tpl.lkr?.single?.[label])
      ? num(tpl.lkr.single[label]) : "",
    hasNum(tpl.lkr?.family?.[label])
      ? num(tpl.lkr.family[label]) : "",
    txt(tpl.items?.[label]?.group)]);

  // --- Groceries / Dine Out / Products ---
  const shopRows = docs("items").map((i) => {
    const qty = num(i.quantity) || 1;
    const price = hasNum(i.price) ? num(i.price) : "";
    return [txt(i.name), txt(i.category), qty,
      txt(i.unit), price,
      price === "" ? "" : Math.round(qty * price * 100) / 100,
      i.checked ? "✓ In basket" : "To buy",
      txt(pick(i, ["shop", "store"])), txt(i.note)];
  }).sort((a, b) => a[1].localeCompare(b[1]) ||
    a[0].localeCompare(b[0]));
  const historyRows = docs("history").sort(byDateDesc)
    .map((t) => {
      const items = Array.isArray(t.items) ? t.items : [];
      return [dateText(pick(t, ["date", "createdAt"])),
        monthText(dateText(pick(t, ["date", "createdAt"]))
          .slice(0, 7)),
        txt(pick(t, ["shop", "store", "place"])),
        items.length,
        num(pick(t, ["total", "amount", "paid"])),
        items.map((i) => txt(i.name) +
          (num(i.quantity) > 1 ? " ×" + num(i.quantity) : ""))
          .filter(Boolean).join(", ")];
    });
  const dineRows = docs("dineout").sort(byDateDesc).map((e) => [
    dateText(pick(e, ["date", "createdAt"])),
    monthText(dateText(pick(e, ["date", "createdAt"])).slice(0, 7)),
    txt(pick(e, ["place", "name", "item"])),
    num(pick(e, ["amount", "total"])), txt(e.note)]);
  const productRows = docs("products").filter((d) =>
    d.id !== SEED_MARKER_ID && d.id !== LEGACY_SEED_MARKER_ID)
    .map((p) => [txt(p.name), txt(p.category), txt(p.unit),
      hasNum(p.price) ? num(p.price) : "",
      txt(pick(p, ["shop", "store"])),
      num(pick(p, ["boughtCount", "count", "timesBought"]))])
    .sort((a, b) => a[1].localeCompare(b[1]) ||
      a[0].localeCompare(b[0]));
  const sumCol = (rows, idx) => Math.round(rows.reduce((t, r) => {
    const cells = Array.isArray(r) ? r : r.cells;
    return t + (typeof cells[idx] === "number" ? cells[idx] : 0);
  }, 0) * 100) / 100;

  const sheets = [
    { name: "Summary", color: "166534",
      title: "🧺 Our Family Basket — Backup Summary",
      subtitle: sub("One tab per section below"),
      columns: [C("Section (tab)", 26), C("Records", 14, "int"),
        C("What is inside", 62, "wrap")],
      rows: [
        ["Money Monthly", monthlyRows.length,
          "Every month: budget / actual / forecast"],
        ["Money Plans", planRows.length,
          "Budget vs Actual for every Money item, month by month"],
        ["Money Entries", plainEntries.length,
          "Dated entries added on top of the monthly plans"],
        ["Loan", loanEntries.length,
          "Taken / give-back records per person"],
        ["Petrol", petrolEntries.length, "Petrol fills"],
        ["Transfers", transferEntries.length,
          "Bank transfers between accounts / to Sri Lanka"],
        ["Bank Accounts", accountRows.length,
          "Current balances (SAR equivalent at 1 SAR = " +
            rate + " LKR)"],
        ["Templates", tplRows.length,
          "Single / Family monthly template amounts"],
        ["Groceries Shop", shopRows.length,
          "Current shopping list"],
        ["Grocery History", historyRows.length,
          "Finished shopping trips and totals paid"],
        ["Dine Out", dineRows.length, "Dine-out entries"],
        ["Products", productRows.length,
          "Saved product catalogue"]
      ] },
    { name: "Money Monthly", color: "15803D",
      title: "📅 Money — Months",
      subtitle: sub("Budget / actual / forecast months in this backup"),
      columns: [C("Month", 16, "center"), C("Key", 12, "center"),
        C("Label", 22), C("Kind", 14, "center"),
        C("Items", 10, "int"), C("Frozen / Confirmed", 22, "center")],
      rows: monthlyRows },
    { name: "Money Plans", color: "15803D",
      title: "💰 Money — Budget vs Actual (every item)",
      subtitle: sub("Balance = Budget − Actual · amounts in SAR"),
      columns: [C("Month", 15, "center"), C("Section", 24),
        C("Item", 34), C("Type", 14, "center"),
        C("Budget (SAR)", 16, "money"),
        C("Actual (SAR)", 16, "money"),
        C("Balance (SAR)", 16, "money")],
      rows: planRows },
    { name: "Money Entries", color: "0E7490",
      title: "🧾 Money — Dated Entries",
      subtitle: sub("Entries added on top of the monthly plans"),
      columns: [C("Date", 13, "center"), C("Month", 14, "center"),
        C("Section", 22), C("Item / Person", 30),
        C("Type", 15, "center"), C("Amount (SAR)", 16, "money"),
        C("Note", 36, "wrap")],
      rows: plainEntries.map(entryRow) },
    { name: "Loan", color: "B45309",
      title: "🤝 Loan — Taken / Give Back",
      subtitle: sub("Loan records per person"),
      columns: [C("Date", 13, "center"), C("Month", 14, "center"),
        C("Section", 18), C("Person", 28),
        C("Type", 15, "center"), C("Amount (SAR)", 16, "money"),
        C("Note", 36, "wrap")],
      rows: loanEntries.map(entryRow) },
    { name: "Petrol", color: "7C3AED",
      title: "⛽ Petrol — Fills",
      subtitle: sub("Petrol entries (also inside Money)"),
      columns: [C("Date", 13, "center"), C("Month", 14, "center"),
        C("Section", 18), C("Item", 24),
        C("Type", 14, "center"), C("Amount (SAR)", 16, "money"),
        C("Note", 40, "wrap")],
      rows: petrolEntries.map(entryRow),
      total: petrolEntries.length
        ? ["", "", "", "TOTAL PETROL", "",
           sumCol(petrolEntries.map(entryRow), 5), ""] : null },
    { name: "Transfers", color: "0369A1",
      title: "🏦 Bank Transfers",
      subtitle: sub("From → To, amount, rate and charges"),
      columns: [C("Date", 13, "center"), C("From", 24),
        C("To", 24), C("Amount", 15, "money"),
        C("Received", 15, "money"), C("Rate (LKR/SAR)", 16, "qty"),
        C("Charges", 13, "money"), C("Note", 32, "wrap")],
      rows: transferEntries.map((e) => [
        entryDate(e), accountName(e.fromAccount),
        accountName(e.toAccount), num(e.amount),
        hasNum(e.receivedAmount) ? num(e.receivedAmount) : "",
        hasNum(pick(e, ["rate", "exchangeRate"]))
          ? num(pick(e, ["rate", "exchangeRate"])) : "",
        hasNum(e.charges) ? num(e.charges) : "", txt(e.note)]) },
    { name: "Bank Accounts", color: "166534",
      title: "🏦 Bank — Account Balances",
      subtitle: sub("Current balance incl. transfers · 1 SAR = " +
        rate + " LKR"),
      columns: [C("Account", 34), C("Currency", 13, "center"),
        C("Balance", 18, "money"),
        C("Balance (SAR)", 18, "money"),
        C("Balance set on", 16, "center"), C("Status", 26)],
      rows: accountRows.map((r) => r.cells),
      total: accountRows.length
        ? ["TOTAL (active accounts, SAR)", "", "",
           bankTotalSar, "", ""] : null },
    { name: "Templates", color: "0F766E",
      title: "🧩 Templates — Single / Family",
      subtitle: sub("Monthly template amounts (SAR; LKR where linked)"),
      columns: [C("Item", 36),
        C("Single (SAR)", 16, "money"),
        C("Family (SAR)", 16, "money"),
        C("Single (LKR)", 16, "money"),
        C("Family (LKR)", 16, "money"), C("Section", 20)],
      rows: tplRows },
    { name: "Groceries Shop", color: "65A30D",
      title: "🛒 Groceries — Shopping List",
      subtitle: sub("Current list, grouped by category"),
      columns: [C("Item", 34), C("Category", 20),
        C("Qty", 9, "qty"), C("Unit", 11, "center"),
        C("Price (SAR)", 14, "money"),
        C("Total (SAR)", 14, "money"), C("Status", 14, "center"),
        C("Shop", 20), C("Note", 28, "wrap")],
      rows: shopRows,
      total: shopRows.length
        ? ["TOTAL", "", "", "", "", sumCol(shopRows, 5),
           "", "", ""] : null },
    { name: "Grocery History", color: "65A30D",
      title: "🧺 Groceries — Shopping History",
      subtitle: sub("Finished trips and total paid"),
      columns: [C("Date", 13, "center"), C("Month", 14, "center"),
        C("Shop", 22), C("Items", 10, "int"),
        C("Total Paid (SAR)", 18, "money"),
        C("Items Bought", 72, "wrap")],
      rows: historyRows,
      total: historyRows.length
        ? ["", "", "TOTAL PAID", "", sumCol(historyRows, 4),
           ""] : null },
    { name: "Dine Out", color: "DB2777",
      title: "🍽️ Dine Out",
      subtitle: sub("Dine-out entries by date"),
      columns: [C("Date", 13, "center"), C("Month", 14, "center"),
        C("Place / Item", 36), C("Amount (SAR)", 16, "money"),
        C("Note", 40, "wrap")],
      rows: dineRows,
      total: dineRows.length
        ? ["", "", "TOTAL DINE OUT", sumCol(dineRows, 3),
           ""] : null },
    { name: "Products", color: "475569",
      title: "📦 Products — Saved Catalogue",
      subtitle: sub("All saved grocery products by category"),
      columns: [C("Item", 38), C("Category", 22),
        C("Unit", 12, "center"), C("Price (SAR)", 14, "money"),
        C("Shop", 22), C("Times Bought", 15, "int")],
      rows: productRows }
  ].map((sheet) => ({
    ...sheet,
    name: String(sheet.name).replace(/[\\/?*[\]:]/g, " ")
      .slice(0, 31)
  }));
  const files = [
    { name: "[Content_Types].xml", text:
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((sh, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("")}</Types>` },
    { name: "_rels/.rels", text:
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>` },
    { name: "xl/workbook.xml", text:
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><bookViews><workbookView activeTab="0"/></bookViews><sheets>${sheets.map((sh, i) => `<sheet name="${xmlEsc(sh.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("")}</sheets><definedNames>${sheets.map((sh, i) => `<definedName name="_xlnm.Print_Titles" localSheetId="${i}">'${sh.name.replace(/'/g, "''")}'!$1:$4</definedName>`).join("")}</definedNames></workbook>` },
    { name: "xl/_rels/workbook.xml.rels", text:
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((sh, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("")}<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>` },
    { name: "xl/styles.xml", text: XLSX_STYLES_XML },
    ...sheets.map((sh, i) => ({
      name: `xl/worksheets/sheet${i + 1}.xml`,
      text: xlsxSheetXml(sh)
    }))
  ];
  return zipStoredBlob(files);
}
async function downloadBackupExcel() {
  if (!backupGuard()) return;
  backupBusy = true; updateBackupSettingsUi();
  try {
    const data = await collectBackupData();
    downloadFile("our-family-basket-backup-" + backupStamp() +
      ".xlsx", buildBackupXlsx(data));
    markBackupDone();
    toast("Excel backup downloaded — keep it private 🔒");
  } catch (err) {
    console.error(err);
    toastExactError("Excel backup failed:", err);
  } finally {
    backupBusy = false; updateBackupSettingsUi();
  }
}
async function shareBackup() {
  if (!backupGuard()) return;
  backupBusy = true; updateBackupSettingsUi();
  try {
    const data = await collectBackupData();
    const stamp = backupStamp();
    const jsonFile = new File(
      [JSON.stringify(data, null, 2)],
      "our-family-basket-backup-" + stamp + ".json",
      { type: "application/json" });
    const xlsxFile = new File([buildBackupXlsx(data)],
      "our-family-basket-backup-" + stamp + ".xlsx",
      { type: "application/vnd.openxmlformats-officedocument." +
        "spreadsheetml.sheet" });
    const base = {
      title: "Our Family Basket backup",
      text: "Our Family Basket backup " + stamp +
        " — keep private 🔒"
    };
    // v228: canShare() saying yes is not a guarantee — iOS can
    // still reject the share (tap activation lost while the
    // backup was collected, or the target refuses 2 files /
    // the .xlsx type). Try both files, then JSON only, then
    // Excel only; a user cancel stops everything. If every
    // share attempt fails, download both files and show the
    // EXACT error so the backup is never just "failed".
    const canShareFiles = (files) => {
      try {
        return !!(navigator.share && navigator.canShare &&
          navigator.canShare({ ...base, files }));
      } catch (e) { return false; }
    };
    let firstShareError = null;
    let shared = false;
    for (const files of [[jsonFile, xlsxFile], [jsonFile],
        [xlsxFile]]) {
      if (!canShareFiles(files)) continue;
      try {
        await navigator.share({ ...base, files });
        shared = true;
        break;
      } catch (err) {
        if (err?.name === "AbortError") {
          toast("Backup share cancelled");
          return;
        }
        if (!firstShareError) firstShareError = err;
        console.error(err);
      }
    }
    if (shared) {
      markBackupDone();
      toast("Backup shared ✓");
      return;
    }
    // Exact fallback: save both files on this device.
    downloadFile(jsonFile.name, jsonFile);
    setTimeout(() => downloadFile(xlsxFile.name, xlsxFile), 600);
    markBackupDone();
    if (firstShareError) {
      toast("Share failed " + exactErr(firstShareError) +
        " — JSON + Excel saved on this device instead. " +
        "Move them to Gmail/Drive 🔒", 8000);
    } else {
      toast("Share not available here — JSON + Excel saved. " +
        "Move them to Gmail/Drive 🔒", 6000);
    }
  } catch (err) {
    console.error(err);
    toastExactError("Backup share failed:", err);
  } finally {
    backupBusy = false; updateBackupSettingsUi();
  }
}
function normalizeBackup(raw) {
  if (!raw || typeof raw !== "object") return null;
  if (raw.collections && typeof raw.collections === "object") {
    const out = { ...raw, collections: {} };
    let total = 0;
    for (const name of BACKUP_COLLECTIONS) {
      const rows = raw.collections[name];
      if (!Array.isArray(rows)) return null;
      out.collections[name] = rows.map((r) => {
        if (!r || typeof r !== "object") return null;
        const id = String(r.id || "");
        const data = r.data;
        if (!id || id.includes("/") || id.length > 200 ||
            isFirestoreReservedId(id) ||
            !data || typeof data !== "object" ||
            Array.isArray(data)) return null;
        const clean = { ...data };
        if (clean.id === id) delete clean.id;
        return { id, data: clean };
      });
      if (out.collections[name].some((r) => !r)) return null;
      // Duplicate ids: last wins.
      out.collections[name] = [...new Map(
        out.collections[name].map((r) => [r.id, r])).values()];
      total += out.collections[name].length;
    }
    if (total > 30000) return null;
    return out;
  }
  // Legacy Money "Backup (JSON)" export shape.
  if (raw.monthPlans || raw.money || raw.products) {
    const strip = (rows) => (rows || []).map((r) => {
      const { id, ...data } = r || {};
      return { id: String(id || uid()), data };
    });
    const collections = {
      products: strip(raw.products), items: strip(raw.items),
      history: strip(raw.history), dineout: strip(raw.dineout),
      money: strip(raw.money)
    };
    for (const [ym, plan] of Object.entries(raw.monthPlans || {}))
      collections.money.push(
        { id: PLAN_DOC_PREFIX + ym, data: { plan } });
    if (raw.budgets) collections.money.push(
      { id: BUDGETS_MARKER_ID, data: { budgets: raw.budgets } });
    if (raw.accounts) collections.money.push(
      { id: ACCOUNTS_DOC_ID, data: { accounts: raw.accounts } });
    if (raw.moneyTemplates) collections.money.push(
      { id: TEMPLATES_DOC_ID,
        data: { templates: raw.moneyTemplates } });
    return normalizeBackup({
      app: "Our Family Basket", backupVersion: 0,
      exportedAt: raw.exportedAt || null,
      familyId: null, family: null, collections
    });
  }
  return null;
}
async function restoreBackupFile(file) {
  if (!file || !backupGuard()) return;
  if (file.size > 25 * 1024 * 1024) {
    toast("Backup file too large (max 25 MB)");
    return;
  }
  let backup = null;
  try {
    backup = normalizeBackup(JSON.parse(await file.text()));
  } catch (e) { backup = null; }
  if (!backup) {
    toast("Not a valid Our Family Basket JSON backup");
    return;
  }
  const when = backup.exportedAt
    ? new Date(backup.exportedAt).toLocaleString() : "unknown date";
  const ok = await confirmDialog(
    "Restore backup from " + when + "?\n" +
    backupCountsText(backup) + "\n\n" +
    "This REPLACES current Groceries, Dine Out, Petrol, " +
    "Money, Loan and Bank data in this workspace. " +
    "Members/sharing stay as they are. Extra catalogue " +
    "products cannot be deleted, so they stay. " +
    "A safety backup of current data downloads first.",
    "Restore backup");
  if (!ok) return;
  backupBusy = true; updateBackupSettingsUi();
  try {
    // Safety copy of CURRENT data before replacing anything.
    const current = await collectBackupData();
    downloadFile("our-family-basket-before-restore-" +
      backupStamp() + ".json",
      JSON.stringify(current, null, 2), "application/json");
    markBackupDone();
    if (DEMO_MODE) {
      const docs = (name) => backup.collections[name]
        .map((d) => ({ id: d.id, ...(d.data || {}) }));
      const money = docs("money");
      const byId = (id) => money.find((d) => d.id === id);
      const demo = {
        products: docs("products").filter((d) =>
          d.id !== SEED_MARKER_ID &&
          d.id !== LEGACY_SEED_MARKER_ID),
        items: docs("items"), history: docs("history"),
        dineout: docs("dineout"),
        money: money.filter((d) => !SYSTEM_DOC_IDS.has(d.id) &&
          !String(d.id).startsWith(PLAN_DOC_PREFIX)),
        budgets: byId(BUDGETS_MARKER_ID)?.budgets ||
          byId(LEGACY_BUDGETS_MARKER_ID)?.budgets || {},
        monthPlans: Object.fromEntries(money
          .filter((d) => String(d.id).startsWith(PLAN_DOC_PREFIX) &&
            d.plan?.month)
          .map((d) => [d.plan.month, d.plan])),
        moneyTemplates: byId(TEMPLATES_DOC_ID)?.templates ||
          byId(LEGACY_TEMPLATES_DOC_ID)?.templates || null,
        accounts: byId(ACCOUNTS_DOC_ID)?.accounts ||
          byId(LEGACY_ACCOUNTS_DOC_ID)?.accounts || null,
        slBaseRate: byId(ACCOUNTS_DOC_ID)?.slBaseRate || 80,
        splitwiseRolloverMonth:
          byId(ACCOUNTS_DOC_ID)?.splitwiseRolloverMonth || null,
        categories: backup.family?.categories || null,
        budget: backup.family?.monthlyBudget ?? null,
        groceryBudget: backup.family?.groceryBudget ?? null,
        dineoutBudget: backup.family?.dineoutBudget ?? null,
        foodPool: backup.family?.foodPool || null,
        seedVersion: docs("products")
          .find((d) => d.id === SEED_MARKER_ID)?.seedVersion || 0
      };
      localStorage.setItem(demoStore.key, JSON.stringify(demo));
      subscribeAll(); render();
      toast("Backup restored ✓");
      return;
    }
    if (!navigator.onLine) {
      toast("Restore needs internet — connect, then try again");
      return;
    }
    const fid = state.familyId;
    // Explicit online restore: write directly (not through the
    // sync journal — thousands of journaled ops would overflow
    // localStorage). Batches of 400 are atomic each.
    const rawBatch = journalRaw?.writeBatch || fb.fsMod.writeBatch;
    const ops = [];
    for (const name of BACKUP_COLLECTIONS) {
      const keep = new Set(backup.collections[name]
        .map((d) => d.id));
      const snap = await fb.fsMod.getDocs(colRef(name, fid));
      for (const d of snap.docs)
        if (!keep.has(d.id) && name !== "products")
          ops.push(["delete", d.ref, null]);
      for (const d of backup.collections[name])
        ops.push(["set",
          fb.fsMod.doc(fb.db, "families", fid, name, d.id),
          d.data]);
    }
    let done = 0;
    for (let i = 0; i < ops.length; i += 400) {
      const batch = rawBatch(fb.db);
      for (const [kind, ref, data] of ops.slice(i, i + 400)) {
        if (kind === "delete") batch.delete(ref);
        else batch.set(ref, data);
      }
      await batch.commit();
      done += Math.min(400, ops.length - i);
      toast("Restoring… " + done + "/" + ops.length);
    }
    // Family fields the owner may change; members/owner stay.
    if (backup.family && typeof backup.family === "object") {
      const patch = {};
      for (const k of ["monthlyBudget", "groceryBudget",
          "dineoutBudget", "foodPool", "categories"])
        if (k in backup.family) patch[k] = backup.family[k];
      if (Object.keys(patch).length) {
        const rawUpdate = journalRaw?.updateDoc ||
          fb.fsMod.updateDoc;
        await rawUpdate(familyDocRef(), patch);
      }
    }
    try { localStorage.removeItem(productsCacheKey(fid)); }
    catch (e) {} // v235 restored catalogue re-fetches once
    toast("Backup restored ✓ — live sync will refresh all devices");
    render();
  } catch (err) {
    console.error(err);
    toastExactError("Restore failed (safety backup was " +
      "downloaded first):", err);
  } finally {
    backupBusy = false; updateBackupSettingsUi();
  }
}
function bindBackupSettings() {
  $("#backup-json-button")?.addEventListener("click",
    downloadBackupJson);
  $("#backup-excel-button")?.addEventListener("click",
    downloadBackupExcel);
  $("#backup-share-button")?.addEventListener("click",
    shareBackup);
  const restoreBtn = $("#backup-restore-button");
  const restoreFile = $("#backup-restore-file");
  restoreBtn?.addEventListener("click", () =>
    restoreFile?.click());
  restoreFile?.addEventListener("change", async () => {
    const file = restoreFile.files?.[0];
    restoreFile.value = "";
    $("#settings-dialog")?.close();
    await restoreBackupFile(file);
  });
  $$("[data-backup-reminder]").forEach((b) =>
    b.addEventListener("click", () => {
      try {
        localStorage.setItem(BACKUP_REMINDER_KEY,
          b.dataset.backupReminder);
        localStorage.removeItem(BACKUP_SNOOZE_KEY);
      } catch (e) {}
      backupReminderShownFor = null;
      updateBackupSettingsUi();
      toast(b.dataset.backupReminder === "off"
        ? "Backup reminder off"
        : "Backup reminder " + b.dataset.backupReminder + " ✓");
    }));
  updateBackupSettingsUi();
}

// ---------- v236 Excel-main bridge (BDG.xlsx, OneDrive) ----------
// Aafir: Money/Loan entry in the app is complicated; his Excel
// (BDG.xlsx in OneDrive, main tabs Budget + Actual Expense) is
// MAIN. True automatic OneDrive sync is NOT possible from this
// static PWA: reading/writing a OneDrive file needs Microsoft
// sign-in + a registered Azure app (Graph Files.ReadWrite) —
// there is no backend and no such registration, and a share
// link cannot be fetched/written by the page. Honest bridge:
//   1) Import BDG.xlsx — download/share the file from OneDrive
//      to this device, pick it here. Budget sheet -> Money
//      Budget + Loan planned, Actual Expense -> Money Actual +
//      Loan actual, row-for-row (same sheet rows the app was
//      built from). Excel wins for sheet rows; app custom items,
//      Groceries/Dine Out/Petrol/Bank entries and accounts are
//      NOT touched. Preview + confirm first, frozen months
//      skipped, only CHANGED months are written (quota-safe),
//      one Undo restores everything.
//   2) Export for Excel — app Money/Loan values in the same
//      BDG layout (Budget / Actual Expense, month columns) to
//      copy back into BDG.xlsx. It is NOT a replacement file:
//      his other sheets/formulas stay in his original.
// XLSX is read natively (zip + sheet XML, cached formula
// values — the values Excel last calculated/saved). If he
// edits BDG and never opens/saves it in Excel, cached values
// can be stale: open + save in Excel/OneDrive before import.
async function unzipXlsx(buf) {
  const dv = new DataView(buf);
  const u8 = new Uint8Array(buf);
  let eocd = -1;
  for (let i = buf.byteLength - 22; i >= 0 && i > buf.byteLength - 66000; i--)
    if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error("Not an .xlsx file (no zip directory)");
  const count = dv.getUint16(eocd + 10, true);
  let off = dv.getUint32(eocd + 16, true);
  const dec = new TextDecoder();
  const files = {};
  for (let n = 0; n < count; n++) {
    if (dv.getUint32(off, true) !== 0x02014b50) break;
    const method = dv.getUint16(off + 10, true);
    const compSize = dv.getUint32(off + 20, true);
    const nameLen = dv.getUint16(off + 28, true);
    const extraLen = dv.getUint16(off + 30, true);
    const commentLen = dv.getUint16(off + 32, true);
    const localOff = dv.getUint32(off + 42, true);
    const name = dec.decode(u8.subarray(off + 46, off + 46 + nameLen));
    const lNameLen = dv.getUint16(localOff + 26, true);
    const lExtraLen = dv.getUint16(localOff + 28, true);
    const dataStart = localOff + 30 + lNameLen + lExtraLen;
    const comp = u8.subarray(dataStart, dataStart + compSize);
    if (method === 0) files[name] = comp.slice();
    else if (method === 8) {
      if (typeof DecompressionStream === "undefined")
        throw new Error("This browser cannot unzip .xlsx — " +
          "try Chrome/Edge/Safari latest");
      const stream = new Blob([comp]).stream()
        .pipeThrough(new DecompressionStream("deflate-raw"));
      files[name] = new Uint8Array(
        await new Response(stream).arrayBuffer());
    } else throw new Error("Unsupported zip method " + method);
    off += 46 + nameLen + extraLen + commentLen;
  }
  return files;
}
function xlsxXml(files, name) {
  if (!files[name]) return null;
  const doc = new DOMParser().parseFromString(
    new TextDecoder().decode(files[name]), "application/xml");
  if (doc.getElementsByTagName("parsererror").length)
    throw new Error("Bad XML in " + name);
  return doc;
}
const xlsxEls = (doc, tag) =>
  doc ? [...doc.getElementsByTagNameNS("*", tag)] : [];
function xlsxSheetCells(doc, shared) {
  const cells = {};
  for (const c of xlsxEls(doc, "c")) {
    const ref = c.getAttribute("r");
    if (!ref) continue;
    const t = c.getAttribute("t");
    let v = null;
    if (t === "inlineStr") {
      v = xlsxEls(c, "t").map((x) => x.textContent).join("");
    } else {
      const vEl = xlsxEls(c, "v")[0];
      if (vEl) {
        v = vEl.textContent;
        if (t === "s") v = shared[Number(v)] ?? "";
        else if (t !== "str" && t !== "b") {
          const num = Number(v);
          v = Number.isFinite(num) ? num : v;
        }
      }
    }
    if (v !== null && v !== "") cells[ref] = v;
  }
  return cells;
}
const xlsxColIndex = (letters) => {
  let n = 0;
  for (const ch of letters) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n; // 1-based
};
async function parseBdgWorkbook(file) {
  if (file.size > 25 * 1024 * 1024)
    throw new Error("File too large (max 25 MB)");
  const files = await unzipXlsx(await file.arrayBuffer());
  const sharedDoc = xlsxXml(files, "xl/sharedStrings.xml");
  const shared = xlsxEls(sharedDoc, "si").map((si) =>
    xlsxEls(si, "t").map((x) => x.textContent).join(""));
  const wbDoc = xlsxXml(files, "xl/workbook.xml");
  const relsDoc = xlsxXml(files, "xl/_rels/workbook.xml.rels");
  if (!wbDoc) throw new Error("Not an Excel workbook");
  const rels = {};
  for (const r of xlsxEls(relsDoc, "Relationship"))
    rels[r.getAttribute("Id")] = r.getAttribute("Target") || "";
  const sheets = {};
  for (const sh of xlsxEls(wbDoc, "sheet")) {
    const name = sh.getAttribute("name") || "";
    const rid = sh.getAttribute("r:id") ||
      sh.getAttributeNS(
        "http://schemas.openxmlformats.org/officeDocument/2006/relationships",
        "id");
    let target = rels[rid] || "";
    if (target.startsWith("/")) target = target.slice(1);
    else if (!target.startsWith("xl/")) target = "xl/" + target;
    const doc = xlsxXml(files, target);
    if (doc) sheets[name] = xlsxSheetCells(doc, shared);
  }
  const budget = sheets["Budget"], actual = sheets["Actual Expense"];
  if (!budget || !actual)
    throw new Error("BDG tabs not found — need sheets named " +
      "Budget and Actual Expense (found: " +
      Object.keys(sheets).join(", ") + ")");
  // Month columns: row 1 month-end dates (Excel serials).
  const months = [];
  const seen = new Set();
  for (const cells of [actual, budget]) {
    for (const [ref, v] of Object.entries(cells)) {
      const m = ref.match(/^([A-Z]+)1$/);
      if (!m || typeof v !== "number" || v < 30000 || v > 80000)
        continue;
      const col = xlsxColIndex(m[1]);
      if (col < 5) continue;
      const d = new Date(Date.UTC(1899, 11, 30) + v * 86400000);
      const ym = d.getUTCFullYear() + "-" +
        String(d.getUTCMonth() + 1).padStart(2, "0");
      if (seen.has(ym)) continue;
      seen.add(ym);
      months.push({ ym, col: m[1] });
    }
  }
  months.sort((a, b) => a.ym.localeCompare(b.ym));
  if (!months.length)
    throw new Error("No month columns found in row 1");
  const numAt = (cells, col, row) => {
    const v = cells[col + row];
    return typeof v === "number" && Number.isFinite(v) ? v : null;
  };
  const labels = {};
  for (let row = 2; row <= 165; row++) {
    const label = budget["C" + row] || budget["D" + row] ||
      actual["C" + row] || actual["D" + row];
    if (typeof label === "string" && label.trim())
      labels[row] = label.trim();
  }
  return { months: months.map(({ ym, col }) => {
    const rows = {};
    for (let row = 2; row <= 165; row++) {
      const b = numAt(budget, col, row);
      const a = numAt(actual, col, row);
      if (b !== null || a !== null) rows[row] = { budget: b, actual: a };
    }
    const living = budget[col + "7"];
    return { ym, col, rows,
      livingWith: typeof living === "string" ? living.trim() : "" };
  }), labels, sheetNames: Object.keys(sheets) };
}
function bdgPlanChanges(parsed) {
  const changed = [], frozen = [], unchanged = [];
  for (const m of parsed.months) {
    const plan = state.monthPlans[m.ym];
    if (plan && typeof isMonthFrozen === "function" &&
        isMonthFrozen(m.ym)) { frozen.push(m.ym); continue; }
    let diff = !plan;
    if (plan) {
      const byRow = {};
      for (const l of plan.lines || []) if (l.row) byRow[l.row] = l;
      for (const [rowStr, vals] of Object.entries(m.rows)) {
        const line = byRow[rowStr];
        if (!line) { diff = true; break; }
        if (Math.abs((Number(line.budget) || 0) -
              (vals.budget ?? 0)) > 0.005 ||
            Math.abs((Number(line.actual) || 0) -
              (vals.actual ?? 0)) > 0.005) { diff = true; break; }
      }
    }
    (diff ? changed : unchanged).push(m);
  }
  return { changed, frozen, unchanged };
}
async function importBdgFile(file) {
  if (!file || !backupGuard()) return;
  backupBusy = true; updateBackupSettingsUi();
  try {
    const parsed = await parseBdgWorkbook(file);
    const { changed, frozen, unchanged } = bdgPlanChanges(parsed);
    const first = parsed.months[0], last =
      parsed.months[parsed.months.length - 1];
    const cur = parsed.months.find((m) => m.ym === currentMonthKey()) ||
      parsed.months.filter((m) => m.ym <= currentMonthKey()).pop();
    const endText = cur
      ? "\n" + planLabel(cur.ym) + " End: Budget " +
        mny(cur.rows[5]?.budget ?? 0) + " · Actual " +
        mny(cur.rows[5]?.actual ?? 0) : "";
    if (!changed.length) {
      toast("Excel already matches app — nothing to import ✓");
      return;
    }
    const ok = await confirmDialog(
      "📊 Excel is MAIN — import " + file.name + "?\n" +
      planLabel(first.ym) + " → " + planLabel(last.ym) +
      " (" + parsed.months.length + " months)" + endText + "\n" +
      changed.length + " month(s) will update Money + Loan " +
      "from Excel" +
      (frozen.length ? "; " + frozen.length +
        " frozen month(s) kept" : "") +
      (unchanged.length ? "; " + unchanged.length +
        " already same" : "") +
      ".\nGroceries, Dine Out, Petrol, Bank accounts and app " +
      "custom items stay. App Money entries already recorded " +
      "still add on top — do not enter the same amount in " +
      "both places.\n↩ Undo can recall this import.",
      "Import Excel");
    if (!ok) { toast("Excel import cancelled"); return; }
    const templatePlan = Object.values(state.monthPlans)
      .filter((p) => Array.isArray(p.lines) && p.lines.length)
      .sort((a, b) => String(a.month).localeCompare(String(b.month)))
      .pop();
    await withMoneyUndo("Excel BDG import (" + changed.length +
        " months)", { plans: changed.map((m) => m.ym) }, async () => {
      for (const m of changed) {
        let plan = state.monthPlans[m.ym];
        if (!plan) {
          plan = { month: m.ym, label: planLabel(m.ym),
            kind: m.ym > currentMonthKey() ? "forecast" : "current",
            lines: templatePlan
              ? cloneData(templatePlan.lines).filter((l) => !l.custom)
              : [], autoFood: true };
          state.monthPlans[m.ym] = plan;
        }
        if (!Array.isArray(plan.lines)) plan.lines = [];
        const byRow = {};
        for (const l of plan.lines) if (l.row && !l.custom) byRow[l.row] = l;
        for (const [rowStr, vals] of Object.entries(m.rows)) {
          const row = Number(rowStr);
          let line = byRow[row];
          if (!line) {
            const label = parsed.labels[row] || ("Row " + row);
            line = { row, label, sub: label,
              type: row >= 24 && row <= 47 ? "loan" : "expense",
              group: row >= 24 && row <= 47 ? "loan" : "other",
              groupName: row >= 24 && row <= 47 ? "Loan" : "Other",
              budget: 0, actual: 0 };
            plan.lines.push(line);
            byRow[row] = line;
          }
          line.budget = vals.budget ?? 0;
          line.actual = vals.actual ?? 0;
          line.budgetBlank = vals.budget === null;
          line.actualBlank = vals.actual === null;
          delete line.deltaB; delete line.deltaA;
        }
        plan.lines.sort((a, b) => (a.row || 999) - (b.row || 999));
        plan.label = planLabel(m.ym);
        plan.kind = m.ym > currentMonthKey() ? "forecast"
          : m.ym === currentMonthKey() ? "current" : "past";
        if (m.livingWith) plan.livingWith = m.livingWith;
        plan.overallBudget = m.rows[4]?.budget ?? plan.overallBudget ?? 0;
        plan.sheetBudgetExpenses = m.rows[4]?.budget ?? null;
        plan.sheetActualExpenses = m.rows[4]?.actual ?? null;
        plan.sheetBudgetEndBalance = m.rows[5]?.budget ?? null;
        plan.sheetActualEndBalance = m.rows[5]?.actual ?? null;
        delete plan.adjustmentOverride;
        delete plan.startingOverride;
        plan.deltasReady = false;
        ensurePlanDeltas(plan);
        plan.importedAt = Date.now();
        plan.excelMainAt = Date.now();
        if (isCurrentOrFutureMonth(m.ym)) {
          const food = foodBreakdown(m.ym);
          plan.foodBaseline = {
            sheetBase: Number(m.rows[57]?.actual) || 0,
            groceriesBaseline: food.groceries,
            dineoutBaseline: food.dineout,
            importedAt: plan.importedAt, capturedAt: Date.now() };
          foodBaselineAttempted.add(m.ym);
        }
        await saveMonthPlan(m.ym);
      }
    });
    try { localStorage.setItem(BDG_LAST_KEY, String(Date.now())); }
    catch (e) {}
    syncFoodPoolMirror();
    render();
    toast("📊 Excel imported ✓ " + changed.length +
      " month(s) — Money + Loan now match BDG.xlsx");
  } catch (err) {
    console.error(err);
    toastExactError("Excel import failed:", err);
  } finally {
    backupBusy = false; updateBackupSettingsUi();
  }
}
function buildBdgExportXlsx() {
  const plans = Object.values(state.monthPlans)
    .filter((p) => /^\d{4}-\d{2}$/.test(p.month || ""))
    .sort((a, b) => a.month.localeCompare(b.month));
  if (!plans.length) throw new Error("No Money months to export");
  const rowSet = new Set();
  const labelByRow = {};
  for (const p of plans) for (const l of p.lines || []) {
    if (!l.row || l.custom) continue;
    rowSet.add(l.row);
    if (!labelByRow[l.row])
      labelByRow[l.row] = { label: l.label || l.sub || ("Row " + l.row),
        group: l.groupName || "", sub: l.sub || "" };
  }
  const rows = [...rowSet].sort((a, b) => a - b);
  const serial = (ym) => {
    const [y, mo] = ym.split("-").map(Number);
    return Math.round((Date.UTC(y, mo, 0) -
      Date.UTC(1899, 11, 30)) / 86400000);
  };
  const cellXml = (ref, v, style) => {
    if (v === null || v === undefined || v === "") return "";
    if (typeof v === "number" && Number.isFinite(v))
      return `<c r="${ref}" s="${style}"><v>${v}</v></c>`;
    return `<c r="${ref}" s="${style}" t="inlineStr"><is><t xml:space="preserve">${xmlEsc(v)}</t></is></c>`;
  };
  const sheetXml = (field) => {
    const out = [];
    const head = [cellXml("A7", "Category", 3),
      cellXml("B7", "Sub Category", 3), cellXml("C7", "Item", 3),
      cellXml("D7", field === "budget" ? "LIVING WITH" : "Variance", 3)];
    plans.forEach((p, i) => {
      const col = xlsxColName(4 + i);
      head.push(cellXml(col + "1", serial(p.month), 6));
      head.push(cellXml(col + "7", p.livingWith || "", 6));
    });
    out.push(`<row r="1">${head.filter((h) => h.includes('r="') &&
      /1"/.test(h)).join("")}</row>`);
    out.push(`<row r="7">${head.filter((h) => /7"/.test(h)).join("")}</row>`);
    for (const row of rows) {
      if (row === 7) continue;
      const meta = labelByRow[row];
      const cells = [cellXml("A" + row, meta.group, 4),
        cellXml("B" + row, meta.group, 4),
        cellXml("C" + row, meta.sub, 4),
        cellXml("D" + row, meta.label, 4)];
      plans.forEach((p, i) => {
        const line = (p.lines || []).find((l) =>
          l.row === row && !l.custom);
        if (line) cells.push(cellXml(
          xlsxColName(4 + i) + row, Number(line[field]) || 0, 8));
      });
      out.push(`<row r="${row}">${cells.join("")}</row>`);
    }
    const lastCol = xlsxColName(4 + plans.length - 1);
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n` +
      `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
      `<sheetViews><sheetView workbookViewId="0">` +
      `<pane xSplit="4" ySplit="7" topLeftCell="E8" activePane="bottomRight" state="frozen"/>` +
      `</sheetView></sheetViews>` +
      `<cols><col min="1" max="2" width="22" customWidth="1"/>` +
      `<col min="3" max="4" width="30" customWidth="1"/>` +
      `<col min="5" max="${4 + plans.length}" width="14" customWidth="1"/></cols>` +
      `<sheetData>${out.join("")}</sheetData></worksheet>`;
  };
  const noteSheet = {
    name: "README", color: "166534",
    title: "📊 App values for BDG.xlsx — do NOT replace your file",
    subtitle: "Copy Budget / Actual Expense values into your " +
      "OneDrive BDG.xlsx same rows/months. Your other sheets " +
      "and formulas stay in your original. Exported " +
      new Date().toLocaleString(),
    columns: [{ label: "How to use", width: 90 }],
    rows: [["1. Keep BDG.xlsx in OneDrive as MAIN."],
      ["2. In the app: Settings → Excel main (BDG) → " +
       "Import BDG.xlsx after editing Excel."],
      ["3. If you edited Money/Loan in the app, use this " +
       "export and copy the changed month column back " +
       "into BDG.xlsx."],
      ["4. Do not enter the same amount in both Excel " +
       "and app Money entries."]]
  };
  const sheets = [
    { name: "Budget", xml: sheetXml("budget") },
    { name: "Actual Expense", xml: sheetXml("actual") },
    { name: "README", xml: xlsxSheetXml(noteSheet) }
  ];
  const files = [
    { name: "[Content_Types].xml", text:
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((sh, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("")}</Types>` },
    { name: "_rels/.rels", text:
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>` },
    { name: "xl/workbook.xml", text:
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${sheets.map((sh, i) => `<sheet name="${xmlEsc(sh.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("")}</sheets></workbook>` },
    { name: "xl/_rels/workbook.xml.rels", text:
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/relationships">${sheets.map((sh, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("")}<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>` },
    { name: "xl/styles.xml", text: XLSX_STYLES_XML },
    ...sheets.map((sh, i) => ({
      name: `xl/worksheets/sheet${i + 1}.xml`, text: sh.xml }))
  ];
  return zipStoredBlob(files);
}
async function exportBdgExcel() {
  if (!backupGuard()) return;
  backupBusy = true; updateBackupSettingsUi();
  try {
    downloadFile("BDG-app-values-" + backupStamp() + ".xlsx",
      buildBdgExportXlsx());
    toast("📊 Excel values downloaded — copy into BDG.xlsx, " +
      "do not replace your file");
  } catch (err) {
    console.error(err);
    toastExactError("Excel export failed:", err);
  } finally {
    backupBusy = false; updateBackupSettingsUi();
  }
}
function bindBdgSettings() {
  const importBtn = $("#bdg-import-button");
  const importFile = $("#bdg-import-file");
  importBtn?.addEventListener("click", () => importFile?.click());
  importFile?.addEventListener("change", async () => {
    const file = importFile.files?.[0];
    importFile.value = "";
    $("#settings-dialog")?.close();
    await importBdgFile(file);
  });
  $("#bdg-export-button")?.addEventListener("click", exportBdgExcel);
}

// ---------- v87 Settings: theme, display, start tab, password ----------
const THEME_KEY = "fgTheme";
function themeChoice() {
  try { const t = localStorage.getItem(THEME_KEY);
    return ["dark","light","system"].includes(t) ? t : "system";
  } catch (e) { return "system"; }
}
function applyTheme(choice) {
  const c = ["dark","light","system"].includes(choice) ? choice : "system";
  const dark = c === "dark" || (c === "system" &&
    window.matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  document.documentElement.dataset.themeChoice = c;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = dark ? "#101418" : "#ffffff";
  $$("[data-theme-choice]").forEach((b) => {
    const on = b.dataset.themeChoice === c;
    b.classList.toggle("active", on);
    b.setAttribute("aria-pressed", on ? "true" : "false");
  });
}
function setTheme(choice) {
  try { localStorage.setItem(THEME_KEY, choice); } catch (e) {}
  applyTheme(choice);
}
async function handleChangePassword(event) {
  event.preventDefault();
  const prev = $("#cp-previous").value;
  const next = $("#cp-new").value;
  const confirm = $("#cp-confirm").value;
  const err = $("#cp-error"), btn = $("#cp-button");
  const fail = (msg) => { err.textContent = msg; err.hidden = false; };
  err.hidden = true;
  if (!prev) return fail("Enter previous password.");
  if (next.length < 6) return fail("New password must be at least 6 characters.");
  if (next !== confirm) return fail("New passwords do not match.");
  if (next === prev) return fail("New password must be different.");
  if (DEMO_MODE || !fb.auth?.currentUser)
    return fail("Change password is not available in demo mode.");
  btn.disabled = true; btn.textContent = "Changing…";
  try {
    const user = fb.auth.currentUser;
    const cred = fb.authMod.EmailAuthProvider.credential(user.email, prev);
    await fb.authMod.reauthenticateWithCredential(user, cred);
    await fb.authMod.updatePassword(user, next);
    setChangePasswordOpen(false);
    $("#settings-dialog")?.close();
    toast("Password changed ✓");
  } catch (e) {
    console.error(e);
    fail(e.code === "auth/wrong-password" ||
         e.code === "auth/invalid-credential"
      ? "Previous password is wrong."
      : e.code === "auth/weak-password"
      ? "New password is too weak (at least 6 characters)."
      : e.code === "auth/too-many-requests"
      ? "Too many tries. Wait, then try again."
      : "Could not change password. Check connection and try again.");
  } finally {
    btn.disabled = false; btn.textContent = "Change password";
  }
}
function applySettingsChoices() {
  applyTheme(themeChoice());
  let textSize = "normal";
  try { textSize = localStorage.getItem("fgTextSize") === "large"
    ? "large" : "normal"; } catch (e) {}
  document.documentElement.dataset.textSize = textSize;
  $$("[data-text-size]").forEach((b) => {
    const on = b.dataset.textSize === textSize;
    b.classList.toggle("active", on);
    b.setAttribute("aria-pressed", on ? "true" : "false");
  });
  $$("[data-amount-decimals]").forEach((b) => {
    const on = Number(b.dataset.amountDecimals) === amountDecimals;
    b.classList.toggle("active", on);
    b.setAttribute("aria-pressed", on ? "true" : "false");
  });
  $$("[data-start-tab]").forEach((b) => {
    const on = b.dataset.startTab === startTabChoice();
    b.classList.toggle("active", on);
    b.setAttribute("aria-pressed", on ? "true" : "false");
  });
  const nBtn = $("#notification-button"), nStatus = $("#notification-status");
  if (nBtn && nStatus) {
    if (!("Notification" in window)) {
      nBtn.hidden = true; nStatus.textContent = "Not available here";
    } else {
      nBtn.hidden = false;
      nBtn.textContent = Notification.permission === "granted"
        ? "Test" : "Enable";
      nStatus.textContent = Notification.permission === "granted"
        ? "On" : Notification.permission === "denied"
        ? "Blocked in phone/browser settings" : "Off";
    }
  }
}
function setChangePasswordOpen(open) {
  const form = $("#change-password-form");
  const toggle = $("#change-password-toggle");
  if (!form || !toggle) return;
  form.hidden = !open;
  toggle.setAttribute("aria-expanded", open ? "true" : "false");
  toggle.classList.toggle("open", open);
  if (open) $("#cp-previous")?.focus();
  else {
    form.reset();
    const err = $("#cp-error"); if (err) err.hidden = true;
  }
}
function bindSettings() {
  applySettingsChoices();
  bindBackupSettings();
  bindBdgSettings();
  try {
    window.matchMedia("(prefers-color-scheme: dark)")
      .addEventListener("change", () => {
        if (themeChoice() === "system") applyTheme("system");
      });
  } catch (e) {}
  $$("[data-theme-choice]").forEach((b) =>
    b.addEventListener("click", () => setTheme(b.dataset.themeChoice)));
  $$("[data-text-size]").forEach((b) =>
    b.addEventListener("click", () => {
      try { localStorage.setItem("fgTextSize", b.dataset.textSize); } catch (e) {}
      applySettingsChoices();
    }));
  $$("[data-amount-decimals]").forEach((b) =>
    b.addEventListener("click", () => {
      amountDecimals = Number(b.dataset.amountDecimals) === 0 ? 0 : 2;
      try { localStorage.setItem("fgAmountDecimals",
        String(amountDecimals)); } catch (e) {}
      applySettingsChoices(); render();
    }));
  $$("[data-start-tab]").forEach((b) =>
    b.addEventListener("click", () => {
      try { localStorage.setItem("fgStartTab", b.dataset.startTab); } catch (e) {}
      applySettingsChoices();
      toast("Start tab saved ✓");
    }));
  $("#notification-button")?.addEventListener("click", async () => {
    if (!("Notification" in window)) return;
    try {
      const permission = Notification.permission === "granted"
        ? "granted" : await Notification.requestPermission();
      applySettingsChoices();
      if (permission === "granted") {
        const reg = await navigator.serviceWorker?.getRegistration();
        if (reg?.showNotification)
          await reg.showNotification("Our Family Basket",
            { body: "Notifications are on ✓", icon: "icons/icon-192.png" });
        else new Notification("Our Family Basket",
          { body: "Notifications are on ✓" });
      } else if (permission === "denied")
        toast("Notifications blocked in phone/browser settings");
    } catch (e) { toast("Could not enable notifications here"); }
  });
  $("#change-password-toggle")?.addEventListener("click", () =>
    setChangePasswordOpen($("#change-password-form")?.hidden));
  $("#settings-button")?.addEventListener("click", () => {
    applySettingsChoices();
    // v211: which account/workspace THIS device is in — phone
    // and PC must match (same email + our-family + owner) or
    // Bank/recorded items will differ between them.
    const acct = $("#settings-account");
    if (acct) acct.textContent = state.user
      ? (state.user.email || state.user.username || "") +
        " · " + (state.familyId || "—") +
        " · " + (state.role || "—") + " · " + APP_VERSION +
        (journalPendingCount()
          ? " · Syncing (" + journalPendingCount() + ")" +
            (lastSyncErrorText
              ? " · " + lastSyncErrorText : "")
          : "")
      : "Not signed in · " + APP_VERSION;
    setChangePasswordOpen(false);
    updateBackupSettingsUi();
    const d = $("#settings-dialog");
    if (d && !d.open) d.showModal();
  });
  $("#settings-close")?.addEventListener("click", () => {
    setChangePasswordOpen(false);
    $("#settings-dialog")?.close();
  });
  $("#change-password-form")?.addEventListener("submit",
    handleChangePassword);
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
  button.textContent = state.authMode === "signup"
    ? "Signing up…" : "Signing in…";
  try {
    // If boot-time SDK import/init failed, Sign-in itself is
    // the retry — never dereference a null fb or blame the
    // password for a connection/startup failure.
    await ensureFirebaseReady();
    // Accept either a full email address (used as-is) or a friendly
    // username, which maps to a synthetic username@family.local email.
    const cleaned = username.replace(/\s+/g, "");
    const email = cleaned.includes("@") ? cleaned : cleaned + "@family.local";
    if (state.authMode === "signup") {
      if (password.length < 6) {
        errorEl.textContent = "Password must be at least 6 characters.";
        errorEl.hidden = false; return;
      }
      if ($("#signup-confirm").value !== password) {
        errorEl.textContent = "Passwords do not match.";
        errorEl.hidden = false; return;
      }
      const cred = await fb.authMod.createUserWithEmailAndPassword(
        fb.auth, email, password);
      // v86: a new sign-up opens THEIR OWN new empty budget /
      // workspace (families/{their uid}), never the owner's.
      if (cred?.user?.uid) {
        setExplicitWorkspace(cred.user.uid, cred.user.uid);
        try { sessionStorage.setItem(
          "fgJustSignedUp:" + cred.user.uid, "1"); } catch (e) {}
      }
      toast("Account created — your own new budget is ready");
    } else {
      await fb.authMod.signInWithEmailAndPassword(fb.auth, email, password);
    }
    // onAuthStateChanged takes it from here.
  } catch (err) {
    console.error(err);
    const code = String(err?.code || "");
    const credentialError = [
      "auth/invalid-credential", "auth/wrong-password",
      "auth/user-not-found", "auth/invalid-email"
    ].includes(code);
    if (state.authMode !== "signup" && credentialError) {
      errorEl.textContent =
        "Sign-in failed. Check the username and password. " +
        "New here? Tap “Sign up” below. [" + code + "]";
    } else if (state.authMode === "signup" &&
        code === "auth/email-already-in-use") {
      errorEl.textContent =
        "Could not sign up — that email/username already " +
        "exists. Try signing in instead. [" + code + "]";
    } else {
      // Network, SDK import, config, rate-limit and every
      // other failure: show the exact stage/code/message.
      errorEl.textContent = firebaseErrorText(
        err, state.authMode === "signup"
          ? "Sign-up" : "Sign-in");
    }
    errorEl.hidden = false;
  } finally {
    button.disabled = false;
    button.textContent = state.authMode === "signup"
      ? "Sign up" : "Sign in";
  }
}

async function handleLogout() {
  lastRenderSig = null;
  pendingNavRestore = loadNavState(); lastNavSaved = "";
  workspaceResolveAttempt++;
  clearWorkspaceWatchdog();
  stopSubscriptions();
  if (state.user) setExplicitWorkspace(state.user.uid, null);
  state.workspaceNotice = null;
  state.user = null;
  state.products = []; state.items = []; state.history = [];
  state.dineout = []; state.money = []; state.budgets = {}; state.monthPlans = {};
  state.moneyMonth = null; state.foodMonth = null; state.expandedMoneyId = null;
  state.categories = null;
  state.budget = null; state.groceryBudget = null;
  state.dineoutBudget = null; state.foodPool = null;
  state.historyLoaded = false; state.dineoutLoaded = false;
  state.moneyLoaded = false; state.accountsLoaded = false;
  state.accountsLoadError = null;
  state.accounts = null; state.moneyTemplates = null;
  state.splitwiseRolloverMonth = null;
  state.familyId = null;
  state.role = null; state.ownerUid = null; state.members = [];
  state.memberProfiles = {}; state.showShare = false;
  state.memberships = []; state.workspaceError = null;
  state.workspaceLoading = false; state.workspaceUnconfirmed = false;
  workspaceMembershipsUid = null; lastKnownWorkspacePointer = null;
  state.familyDocLoaded = false;
  state.productsLoaded = false; state.productsFromServer = false;
  state.seedVersion = 0;
  seedMergeAttempted = false;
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
  const push = (name, emoji, keyOverride) => {
    const key = keyOverride || catKey(name);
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
    for (const c of DEFAULT_CATEGORY_DEFS) push(c.name, c.emoji, c.key);
  }
  // Categories found on data but not in the list still show up,
  // known ones in shop order (Vegetables/Fruits early).
  const extra = [];
  for (const x of [...state.products, ...state.items]) {
    if (x.category && !seen.has(catKey(x.category)) &&
        !extra.some((k) => k === catKey(x.category)))
      extra.push(catKey(x.category));
  }
  extra.sort((a, b) => {
    const ia = DEFAULT_CATEGORIES.indexOf(a);
    const ib = DEFAULT_CATEGORIES.indexOf(b);
    return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
  });
  for (const key of extra) {
    const def = DEFAULT_CATEGORY_DEFS.find((c) => c.key === key);
    push(def ? def.name : cap(key), CATEGORY_EMOJI[key], key);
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
  if (DEMO_MODE) { demoStore.save(); setSaveIndicator("✓ Saved", "saved", 1800); return true; }
  beginSave();
  try {
    await fb.fsMod.updateDoc(familyDocRef(), { categories: list });
    endSave(true);
    localStorage.removeItem("fgCategoriesPending");
    return true;
  } catch (err) {
    endSave(false);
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
//  Auto-segregation — every grocery in its proper category.
//  Vegetables and Fruits are separate; the old combined "Produce"
//  (and blank/Other) items are re-sorted by name on load, and new
//  items get their category suggested from their name. A specific
//  category the family deliberately set is never overridden.
// ============================================================
// Ordered rules: specific compounds first (chilli powder -> Spices,
// orange juice -> Drinks, banana chips -> Snacks, coconut milk ->
// Pantry), then the plain item. Matching is whole-word/phrase,
// case-insensitive, and plural-forgiving.
const CATEGORY_RULES = [
  ["baby & kids", ["baby", "diaper", "diapers", "nappy", "nappies",
    "pull up", "pull ups", "pullup", "baby wipes", "wet wipes",
    "wipes", "feeding bottle", "baby bottle", "pacifier", "kids",
    "children", "infant", "formula"]],
  ["frozen", ["frozen", "ice cream", "icecream", "sorbet", "gelato",
    "popsicle", "ice lolly", "french fries", "fries", "nuggets",
    "fish fillet", "fish fillets"]],
  ["electronics", ["cable", "charging cable", "usb c cable", "micro usb cable",
    "phone charger", "fast charger", "charger adapter", "car charger",
    "power bank", "aa batteries", "aaa batteries", "rechargeable batteries",
    "coin cell batteries", "batteries", "battery", "earphones",
    "wireless earbuds", "earbuds", "headphones", "bluetooth speaker",
    "hdmi cable", "aux cable", "extension cord", "power strip",
    "plug adapter", "travel adapter", "led bulb", "light bulb",
    "tube light", "torch", "flashlight", "usb flash drive",
    "memory card", "phone case", "screen protector", "phone holder",
    "computer mouse", "keyboard", "electric kettle", "blender",
    "hair dryer", "hair trimmer", "electric toothbrush",
    "weighing scale", "kitchen scale", "table fan", "electronics"]],
  ["household", ["dish soap", "dishwashing", "laundry", "detergent",
    "washing powder", "fabric softener", "toilet paper", "toilet roll",
    "trash bag", "garbage bag", "bin bag", "bleach", "disinfectant",
    "floor cleaner", "glass cleaner", "bathroom cleaner",
    "kitchen cleaner", "paper towel", "kitchen towel", "tissue paper",
    "aluminium foil", "aluminum foil", "cling film", "cling wrap",
    "baking paper", "batteries", "battery", "light bulb", "matches",
    "candle", "sponge", "mop", "broom", "air freshener",
    "insecticide", "mosquito coil", "mosquito spray", "cleaning",
    "toilet cleaner", "kitchen roll", "tissue", "tissues",
    "stain remover", "drain cleaner", "scrub brush", "gloves",
    "plastic wrap", "zip bag", "zip bags", "dustbin",
    "washing liquid", "dish liquid"]],
  ["personal care", ["shampoo", "conditioner", "toothpaste",
    "toothbrush", "body wash", "shower gel", "deodorant", "perfume",
    "body lotion", "lotion", "moisturizer", "moisturiser", "razor",
    "shaving", "sanitary pad", "sanitary", "face wash", "hand wash",
    "hand soap", "body soap", "cotton wool", "cotton buds",
    "cotton pads", "cotton balls", "bandage", "plaster",
    "mouthwash", "hair oil", "sunscreen", "nail cutter", "hair gel",
    "face cream", "hand cream", "body spray", "lip balm",
    "after shave", "aftershave", "soap"]],
  ["spices", ["chilli powder", "chili powder", "chilli flakes",
    "chili flakes", "dried chilli", "dried chili", "curry powder",
    "turmeric", "cumin", "coriander powder", "coriander seed",
    "mustard seed", "fennel", "fenugreek", "cardamom", "cloves",
    "clove", "cinnamon", "nutmeg", "black pepper", "pepper powder",
    "white pepper", "garam masala", "masala", "paprika", "saffron",
    "bay leaf", "bay leaves", "maldive fish", "umbalakada",
    "star anise", "asafoetida", "hing", "stock cube", "soup cube",
    "seasoning", "spice", "spices", "curry paste", "chilli paste",
    "sambol", "pol sambol", "seeni sambol"]],
  ["drinks", ["coconut water", "king coconut", "orange juice",
    "apple juice", "mango juice", "fruit juice", "juice", "soda",
    "cola", "coke", "pepsi", "sprite", "fanta", "lemonade",
    "soft drink", "mineral water", "drinking water", "energy drink",
    "chocolate milk", "milkshake", "lassi", "faluda", "iced tea", "water"]],
  ["pantry", ["coconut milk", "coconut cream", "coconut oil",
    "olive oil", "cooking oil", "vegetable oil", "sunflower oil",
    "sesame oil", "mustard oil", "peanut butter", "tomato paste",
    "tomato sauce", "tomato puree", "baked beans", "soy sauce",
    "soya sauce", "fish sauce", "oyster sauce", "chilli sauce",
    "hot sauce", "ketchup", "mayonnaise", "mustard sauce", "vinegar",
    "tamarind paste", "canned", "tinned", "dried fish", "sprats",
    "rice", "basmati", "flour", "atta", "sugar", "jaggery", "salt",
    "pasta", "spaghetti", "macaroni", "noodles", "noodle",
    "vermicelli", "string hoppers", "oats", "oatmeal", "cereal",
    "cornflakes", "lentils", "lentil", "dhal", "dal", "chickpeas",
    "chickpea", "kadala", "kidney beans", "black beans", "soya meat",
    "soya chunks", "tea", "coffee", "cocoa", "baking powder",
    "baking soda", "yeast", "semolina", "couscous", "quinoa",
    "olives", "olive", "honey", "jam", "marmalade", "nutella", "oil", "ghee",
    "coconut powder", "desiccated coconut", "milk powder",
    "powdered milk", "condensed milk"]],
  ["snacks", ["banana chips", "potato chips", "chips", "crisps",
    "biscuits", "biscuit", "cookies", "cookie", "crackers", "cracker",
    "chocolate", "candy", "candies", "sweets", "toffee", "popcorn",
    "cashew", "cashews", "peanuts", "peanut", "almonds", "almond",
    "walnuts", "walnut", "pistachio", "mixed nuts", "nuts",
    "chewing gum", "snack", "murukku", "mixture", "vadai", "vade",
    "raisins", "raisin", "dried fruit", "dried fruits"]],
  ["bakery", ["bread", "buns", "bun", "cake", "pastry", "pastries",
    "croissant", "muffin", "muffins", "donut", "doughnut", "bagel",
    "tortilla", "pita", "roti", "paratha", "naan", "rusk", "rusks",
    "sandwich", "pie", "tart", "bakery", "samoli", "khubz", "kuboos"]],
  ["meat", ["chicken", "beef", "mutton", "lamb", "pork", "bacon",
    "ham", "sausage", "sausages", "meatballs", "meatball",
    "minced meat", "mince", "turkey", "duck", "fish", "tuna",
    "salmon", "sardines", "sardine", "mackerel", "prawns", "prawn",
    "shrimps", "shrimp", "crab", "lobster", "squid", "cuttlefish",
    "octopus", "anchovy", "anchovies", "seafood", "meat"]],
  ["dairy", ["milk", "cheese", "yogurt", "yoghurt", "curd", "butter",
    "margarine", "cream", "eggs", "egg", "paneer", "whey", "laban",
    "labneh", "mozzarella"]],
  ["vegetables", ["banana blossom", "banana heart", "banana leaves",
    "banana leaf", "lemon grass", "lemongrass", "curry leaves",
    "curry leaf", "coriander leaves", "coriander leaf", "mint leaves",
    "mint leaf", "pandan leaves", "rampe", "ash plantain", "plantain",
    "breadfruit", "sweet potato", "sweet potatoes", "green beans",
    "long beans", "yard long beans", "winged beans", "winged bean",
    "cluster beans", "french beans", "broad beans", "snow peas",
    "green peas", "baby corn", "sweet corn", "bell pepper",
    "capsicum", "green chilli", "green chili", "red chilli",
    "red chili", "chillies", "chilies", "chilli", "chili",
    "ladies fingers", "lady fingers", "ladys fingers", "okra",
    "bitter gourd", "snake gourd", "ash gourd", "bottle gourd",
    "ridge gourd", "drumstick", "drumsticks", "murunga",
    "spring onions", "spring onion", "tomatoes", "tomato", "onions",
    "onion", "shallots", "shallot", "potatoes", "potato", "garlic",
    "ginger", "carrots", "carrot", "cucumber", "cabbage",
    "cauliflower", "broccoli", "pumpkin", "beans", "bean", "peas",
    "pea", "corn", "brinjal", "brinjals", "eggplant", "aubergine",
    "leeks", "leek", "beetroot", "beet", "radish", "celery",
    "lettuce", "spinach", "kale", "mushrooms", "mushroom",
    "zucchini", "courgette", "squash", "yam", "manioc", "cassava",
    "kohila", "gotukola", "mukunuwenna", "kankun", "moringa",
    "parsley", "basil", "mint", "coriander", "turnip", "parsnip", "artichoke",
    "asparagus", "lotus root", "taro", "colocasia", "arrowroot",
    "jackfruit seeds", "vegetables", "vegetable", "veggies"]],
  ["fruits", ["passion fruit", "dragon fruit", "star fruit",
    "wood apple", "mango", "mangoes", "banana", "bananas", "papaya",
    "pineapple", "watermelon", "melon", "grapes", "grape", "orange",
    "oranges", "apple", "apples", "lemon", "lemons", "lime", "limes",
    "pear", "pears", "peach", "peaches", "plum", "plums", "cherry",
    "cherries", "strawberry", "strawberries", "blueberry",
    "blueberries", "raspberry", "raspberries", "blackberry",
    "blackberries", "kiwi", "avocado", "coconut", "coconuts",
    "jackfruit", "rambutan", "mangosteen", "durian", "guava",
    "pomegranate", "fig", "figs", "dates", "apricot", "apricots",
    "nectarine", "tangerine", "mandarin", "grapefruit", "lychee",
    "litchi", "longan", "carambola", "ambarella", "nelli",
    "gooseberry", "tamarind", "king coconut", "fruits", "fruit"]]
];

// If the family renamed a category (e.g. Vegetables -> "Veg"), new
// segregated items should land in their renamed category, not a
// duplicate. Map each standard key to names that mean the same.
const CATEGORY_ALIASES = {
  vegetables: ["vegetables", "vegetable", "veg", "veggies", "veggie"],
  fruits: ["fruits", "fruit"],
  dairy: ["dairy", "dairy & eggs", "dairy and eggs", "eggs & dairy"],
  meat: ["meat", "meat & seafood", "meat and seafood",
         "seafood & meat", "meat & fish"],
  bakery: ["bakery", "bread & bakery"],
  pantry: ["pantry", "dry goods", "pantry / dry goods",
           "pantry & dry goods"],
  spices: ["spices", "spice"],
  snacks: ["snacks", "snack"],
  frozen: ["frozen", "freezer"],
  drinks: ["drinks", "drink", "beverages", "beverage"],
  "baby & kids": ["baby & kids", "baby and kids", "baby", "kids",
                  "baby care", "children", "kids & baby"],
  household: ["household", "home", "cleaning"],
  "personal care": ["personal care", "personal", "toiletries",
                    "bathroom"],
  electronics: ["electronics", "electronic", "electrical",
                "gadgets", "appliances"],
  other: ["other"]
};

function normalizeItemName(name) {
  const irregular = { chillies: "chilli", chilies: "chili",
    tomatoes: "tomato", potatoes: "potato", mangoes: "mango",
    leaves: "leaf", ladies: "lady", loaves: "loaf",
    sweets: "sweets" }; // keep plural: sweet potato is a vegetable
  return String(name || "").toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim().split(/\s+/).filter(Boolean)
    .map((w) => {
      if (irregular[w]) return irregular[w];
      if (w.length > 3 && w.endsWith("ies")) return w.slice(0, -3) + "y";
      if (w.length > 3 && w.endsWith("oes")) return w.slice(0, -2);
      if (/(ses|xes|zes|ches|shes)$/.test(w)) return w.slice(0, -2);
      if (w.length > 2 && w.endsWith("s") && !w.endsWith("ss"))
        return w.slice(0, -1);
      return w;
    }).join(" ");
}

// Best category key for an item name, or null if unrecognized.
function guessCategory(name) {
  const padded = " " + normalizeItemName(name) + " ";
  if (padded.trim().length < 2) return null;
  // "Baby" vegetables are vegetables, not Baby & Kids.
  if (/ baby (corn|spinach|potato|carrot|onion|leek|beetroot) /.test(padded))
    return "vegetables";
  for (const [category, keywords] of CATEGORY_RULES) {
    for (const kw of keywords) {
      if (padded.includes(" " + normalizeItemName(kw) + " "))
        return category;
    }
  }
  return null;
}

// Resolve a standard key to the family's actual category key,
// honouring renames (Vegetables -> "Veg" keeps receiving vegetables).
function resolveCategoryKey(standardKey) {
  const aliases = CATEGORY_ALIASES[standardKey] || [standardKey];
  const existing = (Array.isArray(state.categories) &&
                    state.categories.length)
    ? state.categories.map((c) => catKey(typeof c === "string" ? c : c.name))
    : DEFAULT_CATEGORIES;
  return aliases.find((a) => existing.includes(a)) || standardKey;
}

const isAutoSegregatable = (category) => {
  const key = String(category || "").trim().toLowerCase();
  return COMBINED_CATEGORIES.has(key) || GENERIC_CATEGORIES.has(key);
};

// Build the updated shared category list: Produce split into
// Vegetables + Fruits (kept only if unrecognized items remain in
// it), Spices/Snacks ensured, family renames and order preserved.
function segregatedCategoryList(keepProduce) {
  const current = (Array.isArray(state.categories) &&
                   state.categories.length)
    ? state.categories.map((c) => typeof c === "string"
        ? { name: c, emoji: CATEGORY_EMOJI[catKey(c)] || "🛒" }
        : { name: c.name, emoji: c.emoji || "🛒" })
    : DEFAULT_CATEGORY_DEFS.map((c) => ({ name: c.name, emoji: c.emoji }));
  const list = [];
  const seen = new Set();
  const pushEntry = (name, emoji) => {
    const key = catKey(name);
    if (!key || seen.has(key)) return;
    seen.add(key);
    list.push({ name, emoji: emoji || CATEGORY_EMOJI[key] || "🛒" });
  };
  const pushDef = (key) => {
    const def = DEFAULT_CATEGORY_DEFS.find((c) => c.key === key);
    // Don't duplicate a renamed equivalent (e.g. "Veg").
    if ((CATEGORY_ALIASES[key] || [key]).some((a) => seen.has(a))) return;
    if (def) pushEntry(def.name, def.emoji);
  };
  for (const entry of current) {
    if (COMBINED_CATEGORIES.has(catKey(entry.name))) {
      pushDef("vegetables");
      pushDef("fruits");
      if (keepProduce) pushEntry(entry.name, entry.emoji);
    } else {
      pushEntry(entry.name, entry.emoji);
    }
  }
  // Ensure the segregated categories exist, in shop order.
  for (const key of ["vegetables", "fruits", "spices", "snacks",
                     "baby & kids", "electronics"]) {
    if ((CATEGORY_ALIASES[key] || [key]).some((a) => seen.has(a)))
      continue;
    const def = DEFAULT_CATEGORY_DEFS.find((c) => c.key === key);
    const order = DEFAULT_CATEGORIES.indexOf(key);
    let at = list.findIndex((c) => {
      const idx = DEFAULT_CATEGORIES.indexOf(catKey(c.name));
      return idx !== -1 && idx > order;
    });
    if (at === -1) at = list.length;
    list.splice(at, 0, { name: def.name, emoji: def.emoji });
    seen.add(key);
  }
  return list;
}

let segregating = false;
let segregationQueued = false;

// Re-sort existing products/items/history that sit in the old
// combined Produce or a generic category into their proper
// category by name, persist the changes, and update the shared
// category list. Idempotent; safe to call on every snapshot.
const segregatedAttempted = new Set(); // v235
async function segregateGroceries() {
  if (!DEMO_MODE && quotaBlocked()) return; // v235
  if (!state.user || !state.familyDocLoaded) return;
  if (!DEMO_MODE && !state.members.includes(state.user.uid)) return;
  if (segregating) { segregationQueued = true; return; }
  segregating = true;
  try {
    const updates = []; // [collection, id, patch]
    const plan = (doc, collection) => {
      if (!isAutoSegregatable(doc.category)) return;
      const guessed = guessCategory(doc.name);
      if (!guessed) return;
      const target = resolveCategoryKey(guessed);
      if (catKey(doc.category) === target) return;
      doc.category = target; // optimistic; snapshot confirms
      const k = collection + "/" + doc.id;
      if (segregatedAttempted.has(k)) return; // v235 once
      segregatedAttempted.add(k);
      updates.push([collection, doc.id, { category: target }]);
    };
    for (const p of state.products) plan(p, "products");
    for (const i of state.items) plan(i, "items");
    for (const trip of state.history) {
      let changed = false;
      for (const i of trip.items || []) {
        if (!isAutoSegregatable(i.category)) continue;
        const guessed = guessCategory(i.name);
        if (!guessed) continue;
        const target = resolveCategoryKey(guessed);
        if (catKey(i.category) !== target) {
          i.category = target;
          changed = true;
        }
      }
      if (changed && !segregatedAttempted.has("history/" + trip.id)) {
        segregatedAttempted.add("history/" + trip.id);
        updates.push(["history", trip.id, { items: trip.items }]);
      }
    }

    // Produce stays only if something unrecognized still sits in it.
    const keepProduce = [...state.products, ...state.items]
      .some((x) => COMBINED_CATEGORIES.has(
        String(x.category || "").trim().toLowerCase()));
    const newList = segregatedCategoryList(keepProduce);
    const listChanged = JSON.stringify(newList) !==
      JSON.stringify((Array.isArray(state.categories) &&
                      state.categories.length)
        ? state.categories.map((c) => typeof c === "string"
            ? { name: c, emoji: CATEGORY_EMOJI[catKey(c)] || "🛒" }
            : { name: c.name, emoji: c.emoji || "🛒" })
        : DEFAULT_CATEGORY_DEFS.map(
            (c) => ({ name: c.name, emoji: c.emoji })));

    if (!updates.length && !listChanged) return;

    if (DEMO_MODE) {
      if (listChanged) state.categories = newList;
      demoStore.save();
      render();
      return;
    }
    for (let n = 0; n < updates.length; n += 400) {
      const batch = fb.fsMod.writeBatch(fb.db);
      for (const [col, id, patch] of updates.slice(n, n + 400))
        batch.update(docRef(col, id), patch);
      await batch.commit();
    }
    if (listChanged) await saveCategories(newList);
    if (updates.length) render();
  } catch (err) {
    noteQuotaError(err);
    console.error("segregateGroceries", err);
  } finally {
    segregating = false;
    if (segregationQueued) {
      segregationQueued = false;
      segregateGroceries();
    }
  }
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
  const inputType = "text";
  const step = type === "text" ? ` autocomplete="off"`
    : ` inputmode="decimal" autocomplete="off" data-amount-input`;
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
  // Safety: a stuck editor must never block live updates forever.
  const stuckTimer = setTimeout(() => finish(false), 60000);
  const finish = async (save) => {
    clearTimeout(stuckTimer);
    if (finished) return;
    finished = true;
    inlineEditing = false;
    if (save && input.value.trim() !== String(currentValue ?? "").trim()) {
      try { await onSave(input.value.trim()); }
      catch (err) { console.error(err); toast("Could not save — try again."); }
    }
    renderPending = false;
    lastRenderSig = null; // editor mutated DOM; always repaint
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
  if ((collection === "dineout" || collection === "history") &&
      doc.date && !guardFoodMonthOpen(monthKeyOf(doc.date))) return;
  openInlineEditor(el, doc[field] ?? "", type || "text", async (raw) => {
    let value;
    if (type === "price") {
      if (raw === "") value = "";
      else {
        value = parseAmountInput(raw);
        if (!Number.isFinite(value) || value < 0) {
          toast("Please enter a valid price"); return;
        }
        value = Math.round(value * 100) / 100;
      }
    } else if (type === "number") {
      value = parseAmountInput(raw);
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
      if (!value && field !== "note") {
        toast("Name can't be empty"); return;
      }
    }
    const patch = { [field]: value };
    const undoLabel = (collection === "money" ? "Money entry edit"
      : collection === "dineout" ? "Dine-out edit"
      : collection === "history" ? "Trip edit" : "Edit") +
      (doc.name || doc.sub ? " — " + (doc.name || doc.sub) : "");
    const beforePatch = captureUndoPatch(
      { docs: { [collection]: [id] } });
    // Editing a transfer amount keeps every linked field in
    // sync (received, SAR sent, LKR received, charges SAR), so
    // both account balances, Money rows and the SL ledger move
    // together — and undo/delete reverses them exactly.
    if (collection === "money" && field === "amount" &&
        doc.type === "transfer") {
      const derived = transferDerived(doc.fromAccount,
        doc.toAccount, value, doc.rate, doc.charges);
      if (derived) Object.assign(patch, derived);
    }
    await updateDocById(collection, id, patch);
    pushUndoEntry(undoLabel, beforePatch);
    // Renamed to something recognizable while sitting in Produce/
    // Other? Re-segregate it into its proper category.
    if (field === "name" &&
        (collection === "products" || collection === "items") &&
        isAutoSegregatable(doc.category) && guessCategory(value)) {
      await updateDocById(collection, id,
        { category: resolveCategoryKey(guessCategory(value)) });
    }
    toast("Saved ✓ auto-saved");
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
//  Money structure — Aafir's own finance categories.
//  Every group (and every item in it) can have its own separate
//  monthly budget, plus one overall monthly budget (monthlyBudget
//  on the family doc, shared with the Groceries/Dine Out card).
// ============================================================
const MONEY_STRUCTURE = [
  { type: "income", groups: [
    { key: "income", name: "Income", emoji: "💵", subs: [
      "Salary", "Item Sold", "Selma's Income", "Loan-Rate Change",
      "Gift", "Settlement"] } ] },
  { type: "expense", groups: [
    { key: "home", name: "Home", emoji: "🏠", area: "Living Country", subs: [
      "Rent", "Other Room Related"] },
    { key: "daily-living", name: "Daily Living", emoji: "🛒",
      area: "Living Country", subs: [
      "Food/Living Expense", "Phone", "Out Door", "Clothing", "Barber",
      "Selma (Requirement)", "My Children"] },
    { key: "transportation", name: "Transportation", emoji: "🚗",
      area: "Living Country", subs: [
      "Metro", "Taxi", "Car", "Petrol", "Car Maintenance", "Isthimara",
      "Traffic Violation", "License", "Travelling"] },
    { key: "entertainment", name: "Entertainment", emoji: "🎬",
      area: "Living Country", subs: [
      "Netflix", "Other Entertainment", "Family Entertainment",
      "Badminton"] },
    { key: "misc", name: "Misc Expense", emoji: "🧾",
      area: "Living Country", subs: [
      "Medical (Own)", "Family Visit (Visa & Ticket)",
      "Family Visit Renewal", "Family Medical", "Umrah/Haj",
      "Phone/iWatch", "Friends & Family Treat etc", "Office",
      "Saudi Work Visa & Travelling", "Purchased Personal Item", "Internal Bank Charge"] },
    { key: "wedding", name: "Wedding", emoji: "💍",
      area: "Living Country", subs: ["Total Wedding Expenses"] },
    { key: "travel-sl", name: "Travel to SL", emoji: "✈️", area: "Other",
      subs: ["Airfare & Exit Re-entry", "Vacation Expense", "Purchasing",
      "SL Transportation/Expense", "Airport to AKP (Both Way)"] },
    { key: "sl-expenses", name: "SL Expenses", emoji: "🇱🇰", area: "Other",
      subs: ["To Home", "Family (Other Expense)", "Festival",
      "Friends (Sri Lanka)", "SLT", "To Baby", "To Selma"] },
    { key: "education", name: "Education", emoji: "🎓", area: "Other",
      subs: ["Degree", "Professional (MRICS & etc)"] },
    { key: "other", name: "Other", emoji: "🤲", area: "Other",
      subs: ["Sathka / Zakath"] } ] },
  { type: "loan", groups: [
    { key: "loan", name: "Loan", emoji: "🤝", subs: [
      "Dheen", "Safnas", "Hafik", "Rasad", "Rayees", "Mufazir",
      "Abdullah", "Short Term (Splitwise)", "Rasad SL", "Dheen (other)",
      "Mufazir SL", "Father", "Ashri", "Saheer bro", "Selma", "Asam",
      "Fahad", "Abi", "Nafi", "Hafrath", "Mujees",
      "Rusana Aunty", "Deposit", "Other"] } ] },
  { type: "investment", groups: [
    { key: "investment", name: "Investment", emoji: "📈", subs: [
      "Real Estate", "Vellamai"] } ] },
  { type: "transfer", groups: [
    { key: "transfer", name: "Transfer", emoji: "🔁", subs: [
      "To SL", "From SL", "Between accounts", "SL Bank Charge"] } ] }
];
const MONEY_TYPES = { income: "Income", expense: "Expense",
                      loan: "Loan", investment: "Investment",
                      transfer: "Transfer 🔁" };
const moneyGroups = (type) =>
  (MONEY_STRUCTURE.find((t) => t.type === type) || { groups: [] }).groups;
const allMoneyGroups = () =>
  MONEY_STRUCTURE.flatMap((t) => t.groups.map((g) => ({ ...g, type: t.type })));
const moneyGroupByKey = (key) => allMoneyGroups().find((g) => g.key === key);
const subSlug = (sub) => String(sub || "").toLowerCase()
  .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const budgetKey = (groupKey, sub) =>
  sub ? groupKey + "/" + subSlug(sub) : groupKey;

// ---------- month helpers ----------
function monthKeyOf(dateMs) {
  const d = new Date(dateMs);
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0");
}
const currentMonthKey = () => monthKeyOf(Date.now());
// "previous-1/2" are pre-2023 aggregates, NOT future months —
// never compare month keys lexicographically without this guard.
const isFutureMonth = (ym) =>
  /^\d{4}-\d{2}$/.test(ym) && ym > currentMonthKey();
const isCurrentOrFutureMonth = (ym) =>
  /^\d{4}-\d{2}$/.test(ym) && ym >= currentMonthKey();
const inMonth = (dateMs, ym) => monthKeyOf(dateMs) === ym;
function shiftMonth(ym, delta) {
  const [y, m] = ym.split("-").map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return monthKeyOf(d.getTime());
}
function monthLabel(ym) {
  const [y, m] = ym.split("-").map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString(undefined,
    { month: "long", year: "numeric" });
}
function inCurrentMonth(dateMs) { return inMonth(dateMs, currentMonthKey()); }
function planLabel(ym) {
  const plan = state.monthPlans[ym];
  if (plan && plan.label && plan.label !== ym) return plan.label;
  if (/^\d{4}-\d{2}$/.test(ym)) return monthLabel(ym);
  return ym;
}
function availableMoneyMonths() {
  const set = new Set([currentMonthKey(),
    shiftMonth(currentMonthKey(), 1), ...Object.keys(state.monthPlans)]);
  for (const e of state.money) if (e.date) set.add(monthKeyOf(e.date));
  return [...set].sort((a, b) => {
    const rank = (k) => k === "previous-1" ? 0 : k === "previous-2" ? 1 : 2;
    return rank(a) - rank(b) || a.localeCompare(b);
  });
}

// ---------- Month freeze / confirm close (v34, unified v43) ----------
// ONE freeze for the whole month: Confirm & Freeze / Unfreeze
// buttons live ONLY in the Money tab (v48); other tabs show a
// small frozen/open status with no button. Money freeze freezes
// EVERYTHING for that
// month — Money budget + actual + entries + Budget Adjustment,
// template apply / forecast budget edits, Petrol records, and
// Groceries & Dine Out (incl. their shared budget pool). Past
// months auto-freeze 7 days after month end (budget too).
// 🔓 Unfreeze opens everything again for 7 days. Budget
// Adjustment stays PENDING (not in next month starting) until
// Confirm & Freeze. The SAR/LKR rate is stamped on the plan at
// freeze (frozenSlRate) so a later rate edit never moves a
// frozen month's linked SL budget; open forecast months keep
// following the live rate.
// v214: a month stays OPEN through its own month AND the first
// 7 days of the next month, then auto-freezes — unless the owner
// explicitly tapped Confirm & Freeze earlier. Root cause of
// "December freezes every refresh": a stale legacy confirmedAt
// (30 Dec incident) survived in the plan / foodPool mirror, was
// checked BEFORE the current-month/grace rule, and
// syncFoodPoolMirror kept re-stamping it from the old mirror
// forever — so Unfreeze + re-import looked open once, then every
// refresh froze again. Now only an explicit Confirm & Freeze
// (freezeExplicitAt, set by setMonthFreeze from v214) freezes a
// current/grace month early; legacy confirmedAt on a month that
// is still current or in its 7-day grace is ignored and cleaned
// (healStaleCurrentFreeze). Older past months keep legacy
// confirmed = frozen, so history/adjustment chains never move.
function freezeExplicitAt(ym) {
  const plan = state.monthPlans[ym] || {};
  const mir = (typeof foodPoolMirrorEntry === "function")
    ? (foodPoolMirrorEntry(ym) || {}) : {};
  return Math.max(Number(plan.freezeExplicitAt) || 0,
    Number(mir.foodFreezeExplicitAt) || 0);
}
function monthAutoFreezeAt(ym) {
  if (!/^\d{4}-\d{2}$/.test(ym)) return 0;
  const [y,m]=ym.split("-").map(Number);
  return new Date(y,m,8).getTime(); // 00:00 on the 8th of next month
}
function monthFreezeInfo(ym) {
  const plan = state.monthPlans[ym] || {};
  const mir = (typeof foodPoolMirrorEntry === "function")
    ? (foodPoolMirrorEntry(ym) || {}) : {};
  if (!/^\d{4}-\d{2}$/.test(ym))
    return { frozen:true, confirmed:false, reason:"history" };
  const unfrozenUntil = Math.max(Number(plan.unfrozenUntil) || 0,
    Number(plan.foodUnfrozenUntil) || 0,
    Number(mir.foodUnfrozenUntil) || 0);
  const explicitAt = freezeExplicitAt(ym);
  const legacyAt = Math.max(Number(plan.confirmedAt) || 0,
    Number(plan.foodConfirmedAt) || 0,
    Number(mir.foodConfirmedAt) || 0);
  const freezeAt = monthAutoFreezeAt(ym);
  const inGraceOrCurrent = Date.now() < freezeAt;
  // Explicit Confirm & Freeze freezes early, any month.
  // Legacy confirmed only counts once the grace has passed.
  const confirmedAt = explicitAt ||
    (inGraceOrCurrent ? 0 : legacyAt);
  if (confirmedAt && !(unfrozenUntil > confirmedAt &&
      Date.now() < unfrozenUntil))
    return { frozen:true, confirmed:true, reason:"confirmed",
             freezeAt };
  if (ym >= currentMonthKey())
    return { frozen:false, confirmed:false, reason:"open",
             freezeAt };
  if (unfrozenUntil && Date.now() < unfrozenUntil)
    return { frozen:false, confirmed:false, reason:"unfrozen",
             until:unfrozenUntil, freezeAt };
  return { frozen: Date.now()>=freezeAt, confirmed:false,
    reason: Date.now()>=freezeAt ? "auto" : "grace", freezeAt };
}
// Budget Adjustment is confirmed only by explicit Confirm &
// Freeze while the month is current/in grace; a stale legacy
// adjustmentConfirmedAt must not push it into next month
// starting. Past months (grace over) keep the legacy chain.
function isAdjustmentConfirmed(ym) {
  const plan = state.monthPlans[ym] || {};
  if (!plan.adjustmentConfirmedAt) return false;
  if (freezeExplicitAt(ym)) return true;
  return Date.now() >= monthAutoFreezeAt(ym);
}
// One-time cleanup: strip stale legacy freeze/adjustment stamps
// from the CURRENT month plan (owner only, entries untouched) so
// December cannot re-freeze on refresh, and cannot turn
// "confirmed" by itself when January starts. The mirror is
// rewritten from the plan by syncFoodPoolMirror (v214: plan is
// the only freeze truth, old mirror never resurrects it).
const staleFreezeHealAttempted = new Set();
function healStaleCurrentFreeze() {
  if ((!isOwner() && !DEMO_MODE) || !state.moneyLoaded) return;
  const ym = currentMonthKey();
  const plan = state.monthPlans[ym];
  if (!plan || plan.freezeExplicitAt ||
      staleFreezeHealAttempted.has(ym)) return;
  const stale = ["confirmedAt","foodConfirmedAt",
    "adjustmentConfirmedAt","frozenSlRate"]
    .filter((k) => plan[k] != null);
  if (!stale.length) return;
  staleFreezeHealAttempted.add(ym);
  for (const k of stale) delete plan[k];
  Promise.resolve(saveMonthPlan(ym)).catch((e) =>
    console.warn("stale freeze heal", e));
}
const isMonthFrozen=(ym)=>monthFreezeInfo(ym).frozen;
// Groceries & Dine Out share the SAME month freeze as Money.
const foodFreezeInfo = (ym) => monthFreezeInfo(ym);
const isFoodMonthFrozen = (ym) => monthFreezeInfo(ym).frozen;
// Rate that applies to a month: frozen months keep the rate
// stamped at freeze; open months follow the live editable rate.
function monthSlRate(ym) {
  const plan = state.monthPlans[ym] || {};
  if (isMonthFrozen(ym) && Number(plan.frozenSlRate) > 0)
    return Number(plan.frozenSlRate);
  return slRate();
}
function guardMonthOpen(ym){
  if(!isMonthFrozen(ym)) return true;
  toast(`🔒 ${planLabel(ym)} is frozen (budget + actual + ` +
    `Groceries/Dine Out + Petrol) — 🔓 Unfreeze in Money tab to edit`);
  return false;
}
function guardFoodMonthOpen(ym) {
  if (!isFoodMonthFrozen(ym)) return true;
  toast(`🔒 ${monthLabel(ym)} is frozen (budget + actual + ` +
    `Groceries/Dine Out + Petrol)` +
    (isOwner() ? " — 🔓 Unfreeze in Money tab to edit"
               : " — ask the owner to unfreeze"));
  return false;
}
async function setMonthFreeze(ym, action){
  const now = Date.now();
  const plan=state.monthPlans[ym] ||
    (state.monthPlans[ym]={month:ym,label:planLabel(ym),
                           kind:"current",lines:[]});
  if(action==="unfreeze"){
    delete plan.confirmedAt; delete plan.adjustmentConfirmedAt;
    delete plan.foodConfirmedAt; delete plan.frozenSlRate;
    delete plan.freezeExplicitAt;
    plan.unfrozenUntil=now+7*864e5;
    plan.foodUnfrozenUntil=plan.unfrozenUntil;
  } else {
    plan.confirmedAt=now; plan.foodConfirmedAt=now;
    plan.freezeExplicitAt=now; // v214: explicit Confirm & Freeze
    if(action==="confirm") plan.adjustmentConfirmedAt=now;
    plan.frozenSlRate=slRate();
    delete plan.unfrozenUntil; delete plan.foodUnfrozenUntil;
  }
  plan.edited=true;
  // v49: show frozen/open IMMEDIATELY (optimistic) — waiting for
  // the Firestore ack made Confirm & Freeze look not working.
  render();
  const planSave = saveMonthPlan(ym).catch((e)=>{
    console.error(e); toast("Freeze saved on this phone — will sync when online"); });
  // Mirror the freeze on the family doc so shared editors see
  // the same frozen Groceries & Dine Out month.
  const pool = state.foodPool && typeof state.foodPool === "object"
    ? state.foodPool : { month: currentMonthKey(), months: {} };
  pool.months = pool.months || {};
  const entry = { ...(pool.months[ym] || {}) };
  if (action === "unfreeze") {
    delete entry.foodConfirmedAt;
    delete entry.foodFreezeExplicitAt;
    entry.foodUnfrozenUntil = plan.foodUnfrozenUntil;
  } else {
    entry.foodConfirmedAt = now;
    entry.foodFreezeExplicitAt = now;
    delete entry.foodUnfrozenUntil;
  }
  pool.months[ym] = entry;
  state.foodPool = pool;
  if (DEMO_MODE) demoStore.save();
  else {
    fb.fsMod.updateDoc(familyDocRef(), { foodPool: pool })
      .catch((e)=>{ console.warn("freeze mirror", e); });
  }
  await planSave;
  toast(action === "unfreeze"
    ? `🔓 ${planLabel(ym)} unfrozen for 7 days — budget, actual, ` +
      `Groceries/Dine Out & Petrol open`
    : `✓ ${planLabel(ym)} confirmed & frozen — budget, actual, ` +
      `Groceries/Dine Out & Petrol all frozen`);
  render();
}
// Groceries & Dine Out: small frozen/open status only (v48) —
// Confirm & Freeze / Unfreeze buttons are ONLY in Money tab.
// The Money freeze still freezes this tab for that month.
function foodFreezeBarHtml(ym) { return ""; } // v85: budget shown once, in budget card only
// ---------- Short month picker (v25) ----------
// Separate Year pills + Jan–Dec grid (no long dropdown list).
// Custom gradient pill + compact popover.
// Past = slate blue, current = green/teal, forecast = violet/amber.
function monthKind(ym) {
  if (!/^\d{4}-\d{2}$/.test(ym)) return "past";
  if (ym === currentMonthKey()) return "current";
  return ym > currentMonthKey() ? "forecast" : "past";
}
const MONTH_KIND_TAG = { past: "🗂️ Past", current: "📍 Now",
  forecast: "🔮 Forecast" };
function monthPickerHtml(kind, months, selected, labelFn) {
  const open = state.monthPicker === kind;
  const selKind = monthKind(selected);
  const dated = months.filter((k) => /^\d{4}-\d{2}$/.test(k));
  const special = months.filter((k) => !/^\d{4}-\d{2}$/.test(k));
  const selectedYear = /^\d{4}-\d{2}$/.test(selected)
    ? Number(selected.slice(0, 4)) : new Date().getFullYear();
  const pickerYear = state.monthPickerYear || selectedYear;
  const years = [...new Set([
    ...dated.map((k) => Number(k.slice(0, 4))),
    selectedYear, pickerYear,
    new Date().getFullYear()])].sort((a, b) => a - b);
  const hasData = new Set(dated);
  const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun",
    "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const pop = open ? `<div class="month-popover month-popover-short"
      role="dialog" aria-label="Choose month">
    <button type="button" class="month-now-btn"
      data-month-pick="${kind}|${currentMonthKey()}"
      aria-current="${selected === currentMonthKey()}">
      📍 Current month · ${esc(monthLabel(currentMonthKey()))}</button>
    <div class="month-year-row">
      <button type="button" class="month-year-arrow"
        data-month-year="${kind}|${pickerYear - 1}"
        aria-label="Previous year">‹</button>
      <div class="month-year-pills" role="group" aria-label="Year">
        ${years.map((y) => `<button type="button"
          class="month-year-pill ${y === pickerYear ? "selected" : ""}"
          data-month-year="${kind}|${y}"
          aria-pressed="${y === pickerYear}">${y}</button>`).join("")}
      </div>
      <button type="button" class="month-year-arrow"
        data-month-year="${kind}|${pickerYear + 1}"
        aria-label="Next year">›</button>
    </div>
    <div class="month-grid-short" role="listbox"
      aria-label="Month in ${pickerYear}">
      ${monthNames.map((name, i) => {
        const k = pickerYear + "-" + String(i + 1).padStart(2, "0");
        const mk = monthKind(k);
        return `<button type="button" role="option"
          aria-selected="${k === selected}"
          class="month-short ${mk} ${k === selected ? "selected" : ""} ${
            hasData.has(k) ? "has-data" : "no-data"}"
          data-month-pick="${kind}|${k}"
          title="${esc(monthLabel(k))}${hasData.has(k) ? "" : " — new view"}">
          <span>${name}</span>${k === selected
            ? '<span class="month-short-check">✓</span>'
            : hasData.has(k)
              ? '<span class="month-short-dot" aria-hidden="true"></span>'
              : ""}
        </button>`; }).join("")}
    </div>
    <div class="month-popover-legend month-legend-short">
      <span class="mk past">● Past</span>
      <span class="mk current">● This month</span>
      <span class="mk forecast">● Forecast</span>
      <span class="mk dot-key">• has data</span></div>
    ${special.length ? `<div class="month-special-row">${
      special.map((k) => `<button type="button"
        class="month-special ${k === selected ? "selected" : ""}"
        data-month-pick="${kind}|${esc(k)}">${esc(labelFn(k))}${
          k === selected ? " ✓" : ""}</button>`).join("")}</div>` : ""}
  </div>` : "";
  return `<div class="month-picker-wrap">
    <button type="button" class="month-pill ${selKind}"
      data-month-picker="${kind}" aria-haspopup="dialog"
      aria-expanded="${open}">
      <span class="month-pill-name">${esc(labelFn(selected))}</span>
      <span class="month-pill-tag">${MONTH_KIND_TAG[selKind]}</span>
      <span class="month-pill-caret">▾</span></button>${pop}</div>`;
}

// Groceries + dine out for a month. These auto-count ONCE as
// Daily Living → Food/Living Expense in Money (never also as
// manual transactions), so nothing is double counted.
function foodBreakdown(ym) {
  const groceries = state.history
    .filter((t) => inMonth(t.date, ym))
    .reduce((sum, t) => sum + (Number(t.total) || 0), 0);
  const dineout = state.dineout
    .filter((e) => inMonth(e.date, ym))
    .reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
  return { groceries, dineout, total: groceries + dineout };
}
function monthSpentBreakdown() { return foodBreakdown(currentMonthKey()); }

// ---------- Monthly Groceries + Dine Out ----------
// One shared selected month for Groceries and Dine Out (null =
// current, so a new calendar month starts fresh automatically
// while the shopping list itself carries over). Spending buckets
// by trip/entry date month, and each month connects to that
// month's Money Food/Living row.
const selectedFoodMonth = () => state.foodMonth || currentMonthKey();
function availableFoodMonths() {
  const set = new Set([currentMonthKey(), selectedFoodMonth()]);
  for (const t of state.history) if (t.date) set.add(monthKeyOf(t.date));
  for (const e of state.dineout) if (e.date) set.add(monthKeyOf(e.date));
  for (const ym of Object.keys(state.monthPlans))
    if (/^\d{4}-\d{2}$/.test(ym)) set.add(ym);
  const m = state.foodPool;
  if (m?.months) for (const ym of Object.keys(m.months)) set.add(ym);
  if (m?.month) set.add(m.month);
  return [...set].sort().reverse();
}
// Editor mirror entry for one month. New shape:
// foodPool {month, budget, ..., months: {ym: {budget, sheetBase,
// groceriesBaseline, dineoutBaseline, manual}}} — nested map is
// ONE top-level key, so the rules foodPool.size() <= 10 still
// passes. Old single-month mirrors keep working.
function foodPoolMirrorEntry(ym) {
  const m = state.foodPool;
  if (!m || typeof m !== "object") return null;
  if (m.months && m.months[ym]) return m.months[ym];
  if (m.month === ym) return m;
  return null;
}
function foodMonthSelectorHtml() {
  const ym = selectedFoodMonth(), cur = currentMonthKey();
  return `<div class="food-month-bar">
    <button type="button" class="month-arrow"
      data-food-month="-1" aria-label="Previous month">‹</button>
    ${monthPickerHtml("food", availableFoodMonths(), ym, monthLabel)}
    <button type="button" class="month-arrow"
      data-food-month="1" aria-label="Next month">›</button>
    ${ym !== cur ? `<button type="button" class="month-today"
      data-food-month="0" title="Back to current month">📍 Now</button>` : ""}
  </div>`;
}
// Last-6-months grocery vs dine-out summary strip; tap a month
// to view it.
function monthlyFoodStripHtml() {
  const cur = currentMonthKey(), sel = selectedFoodMonth();
  const chips = [];
  for (let i = 5; i >= 0; i--) {
    const ym = shiftMonth(cur, -i);
    const f = foodSplitDisplay(ym);
    chips.push(`<button type="button"
      class="month-chip ${ym === sel ? "selected" : ""}"
      data-food-month-set="${ym}">
      <span class="month-chip-name">${esc(monthLabel(ym).replace(/ (\d{4})$/, " ’$1").replace(/(\w{3})\w*/, "$1"))}</span>
      ${f.splitUnavailable ? `<span>🛒🍽️ split n/a</span>`
        : `<span>🛒 ${money(f.groceries)}</span>
      <span>🍽️ ${money(f.dineout)}</span>`}
      <strong>${money(f.combined)}</strong></button>`);
  }
  return `<div class="month-strip" aria-label="Last 6 months">${chips.join("")}</div>`;
}

// ---------- ONE shared Food/Living budget pool ----------
// Groceries and Dine Out share ONE budget pool: Money Daily
// Living -> Food/Living Expense (sheet row 57). The plan row 57
// budget for the month is the source of truth; the same pool card
// shows in Groceries and Dine Out, editable from either place or
// from Money. Expenses recorded in Groceries (finish-shopping
// totals) and Dine Out automatically record into Food/Living
// actual in Money, live.
//
// No double counting with the imported sheet: at import time (or
// first load after this update) each current/future imported
// month captures a baseline {sheetBase = sheet Food actual,
// groceriesBaseline / dineoutBaseline = app totals at that
// moment}. Food actual = sheetBase + NEW groceries since baseline
// + NEW dine out since baseline + manual Food entries. So the
// sheet figures stay exact right after import, and only spending
// recorded in the app afterwards adds on top. Past imported
// months never change. App-created months (no sheet) simply use
// groceries + dine out + manual entries.
//
// Editors cannot read Money (owner-only rules), so the owner
// mirrors the current month's pool {month, budget, sheetBase,
// baselines, manual} onto the family doc (foodPool), which
// editors can read; they combine it with the live Groceries /
// Dine Out collections to see the same pool card.
const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
// Pre-pool split budgets: their sum becomes the initial pool when
// the plan has no Food budget row yet (migration).
function legacyFoodBudgetTotal() {
  return (state.groceryBudget == null && state.dineoutBudget == null)
    ? null
    : (Number(state.groceryBudget) || 0) +
      (Number(state.dineoutBudget) || 0);
}
function manualFoodTotal(ym, entries) {
  return (entries || state.money.filter((e) => inMonth(e.date, ym)))
    .filter((e) => e.type !== "transfer" && !e.customKey &&
      (e.row === 57 || SUB_ROW[e.sub] === 57))
    .reduce((t, e) => t + (Number(e.amount) || 0), 0);
}
function foodBaselineFor(plan, ym, food) {
  if (!plan || !isCurrentOrFutureMonth(ym)) return null;
  if (plan.foodBaseline) return {
    sheetBase: Number(plan.foodBaseline.sheetBase) || 0,
    groceriesBaseline: Number(plan.foodBaseline.groceriesBaseline) || 0,
    dineoutBaseline: Number(plan.foodBaseline.dineoutBaseline) || 0 };
  if (plan.importedAt) {
    // Imported before baselines existed: treat app spending so
    // far as already inside the sheet actual (delta 0 today);
    // maybeFoodBaselineAndMirror() persists this baseline.
    const line57 = (plan.lines || []).find((l) => l.row === 57);
    return { sheetBase: Number(line57?.actual) || 0,
             groceriesBaseline: food.groceries,
             dineoutBaseline: food.dineout };
  }
  return null;
}

// ---------- Sheet-exact Money engine ----------
// Mirrors Aafir's workbook (Budget + Actual Expense grids) row for
// row and equation for equation. Row numbers are the sheet's.
//   Total Income (3)   = Income TOTAL (20) + signed Loan TOTAL (49)
//   Total Expenses (4) = Living Country (95) + Other (124)
//                        + Wedding (97) + Bank Transfer expense (141:
//                        SL transfer net + ALL bank charges)
//                        Budget sheet also + Investment (131)
//                        + Budget Adjustment (148)
//   End Balance (5)    = Starting (2) + Total Income - Total Expenses
//   Starting (2)       = previous month End (5), same sheet
//                        (Actual future months gated to 0 in sheet)
// Loan is signed: positive = received, negative = paid.
// Early Budget subtotals in the sheet are pasted constants that do
// not equal their item rows (offsetting reclassifications). Each
// imported subtotal therefore carries a delta (sheet subtotal minus
// equation sum at import) so display matches the sheet exactly,
// while editing an item still moves the subtotal live.
const SHEET_EQ = {
  20: [13,14,15,16,17,18],
  49: Array.from({length: 24}, (_, i) => 24 + i),
  55: [53,54], 64: [57,58,59,60,61,62,63],
  75: [66,67,68,69,70,71,72,73,74], 81: [77,78,79,80],
  93: [83,84,85,86,87,88,89,90,91,92], 95: [55,64,75,81,93],
  106: [101,102,103,104,105], 115: [108,109,110,111,112,113,114],
  119: [117,118], 122: [121], 124: [106,115,119,122],
  131: [128,129], 137: [135,136], 140: [139], 141: [137,140]
};
const SUBTOTAL_GROUP = { 20:"income", 49:"loan", 55:"home",
  64:"daily-living", 75:"transportation", 81:"entertainment",
  93:"misc", 95:"living-country", 106:"travel-sl",
  115:"sl-expenses", 119:"education", 122:"other",
  124:"other-expenses", 131:"investment", 137:"transfer-to-sl",
  140:"sl-accounts", 141:"transfer", 148:"budget-adjustment" };
const SUB_ROW = { "Salary":13,"Item Sold":14,"Selma's Income":15,
  "Loan-Rate Change":16,"Gift":17,"Settlement":18,
  "Rent":53,"Other Room Related":54,"Food/Living Expense":57,
  "Phone":58,"Out Door":59,"Clothing":60,"Barber":61,
  "Selma (Requirement)":62,"My Children":63,"Metro":66,"Taxi":67,
  "Car":68,"Petrol":69,"Car Maintenance":70,"Isthimara":71,
  "Traffic Violation":72,"License":73,"Travelling":74,"Netflix":77,
  "Other Entertainment":78,"Family Entertainment":79,"Badminton":80,
  "Medical (Own)":83,"Family Visit (Visa & Ticket)":84,
  "Family Visit Renewal":85,"Family Medical":86,"Umrah/Haj":87,
  "Phone/iWatch":88,"Friends & Family Treat etc":89,"Office":90,
  "Saudi Work Visa & Travelling":91,"Purchased Personal Item":92,
  "Total Wedding Expenses":97,"Airfare & Exit Re-entry":101,
  "Vacation Expense":102,"Purchasing":103,
  "SL Transportation/Expense":104,"Airport to AKP (Both Way)":105,
  "To Home":108,"Family (Other Expense)":109,"Festival":110,
  "Friends (Sri Lanka)":111,"SLT":112,"To Baby":113,"To Selma":114,
  "Degree":117,"Professional (MRICS & etc)":118,"Sathka / Zakath":121,
  "Real Estate":128,"Vellamai":129 };
const LOAN_ROW_START = 24;
// Sheet loan rows 24-47 in order (Father is row 35, not 32 —
// the short person list must never be index-mapped blindly).
const LOAN_SHEET_ROWS = { "Dheen":24, "Safnas":25, "Hafik":26,
  "Rasad":27, "Rayees":28, "Mufazir":29, "Abdullah":30,
  "Short Term (Splitwise)":31, "Rasad SL":32, "Dheen (other)":33,
  "Mufazir SL":34, "Father":35, "Ashri":36, "Saheer bro":37,
  "Selma":38, "Asam":39, "Fahad":40, "Abi":41, "Nafi":42,
  "Hafrath":43, "Mujees":44, "Rusana Aunty":45, "Deposit":46,
  "Other":47 };
function loanSheetRow(sub) {
  const hit = Object.entries(LOAN_SHEET_ROWS).find(([n]) =>
    n.toLowerCase() === String(sub || "").toLowerCase());
  return hit ? hit[1] : null;
}
function eqSum(rows, field, comp) {
  return (SHEET_EQ[rows] || []).reduce((t, r) => {
    let v = comp[r] ? (Number(comp[r][field]) || 0) : 0;
    if (rows === 131 && field === "actual") v = v / 2; // sheet quirk
    return t + v;
  }, 0);
}
// Materialise subtotal deltas once (at import / first edit) so
// later item edits move subtotals instead of being absorbed.
function ensurePlanDeltas(plan) {
  if (!plan || !Array.isArray(plan.lines) || plan.deltasReady) return;
  const byRow = {};
  for (const l of plan.lines) if (l.row) byRow[l.row] = l;
  for (const l of plan.lines) {
    if (l.row === 148) { l.deltaB = 0; l.deltaA = 0; continue; }
    if (!l.isSubtotal || !SHEET_EQ[l.row]) continue;
    const comp = {};
    for (const r of SHEET_EQ[l.row])
      comp[r] = byRow[r] || { budget: 0, actual: 0 };
    // 95/124 equations use subtotal rows: use their stored values.
    l.deltaB = Math.round(((Number(l.budget) || 0) -
      eqSum(l.row, "budget", comp)) * 1e6) / 1e6;
    l.deltaA = Math.round(((Number(l.actual) || 0) -
      eqSum(l.row, "actual", comp)) * 1e6) / 1e6;
  }
  plan.deltasReady = true;
}
// Sheet row 145 Emergency Balance:
// IFS(146<=0, 144, 146>144, 0, 146>=0, 144-146)
function emergencyBalance(comp) {
  const alloc = comp[144]?.budget || 0;
  const saving = comp[146]?.budget || 0;
  if (saving <= 0) return alloc;
  if (saving > alloc) return 0;
  return alloc - saving;
}
// Splitwise balance (sheet Actual BQ4 = Long + Short + Qatar*1.03;
// Sri Lanka component is blank/excluded in the sheet formula).
// Stored as the "splitwise" bank account; negative = he owes.
function splitwiseBalance() {
  const a = accountList().find((x) => x.id === "splitwise");
  return a && a.hasAnchor ? accountBalance(a) : null;
}
// ---- SAR/LKR (sheet Budget!BQ4 RATE, Actual BQ2 =Budget!BQ4) ----
// 1 SAR = slBaseRate LKR, editable. Excel SL template amounts are
// LKR divided by that rate: To Selma 50000/BQ4, SLT 7188/BQ4,
// Sathka 30000/BQ4, To Home 150000/BQ4 (side table BW:BY).
// Forecast budget for those rows stays LINKED to the rate;
// actuals are stored in SAR at the rate when recorded, so a
// completed month never moves when the rate later changes.
const SL_LKR_BASE = { 108: 150000, 112: 7188, 114: 50000, 121: 30000 };
const slRate = () => Number(state.slBaseRate) > 0 ? Number(state.slBaseRate) : 80;
const isSlGroup = (g) => ["travel-sl","sl-expenses"].includes(g);
const isSlItem = (it) => !!it && (isSlGroup(it.group) ||
  [32,34,108,109,110,111,112,113,114,121].includes(Number(it.row)) ||
  /\bSL\b|Sri Lanka|Sathka|Zakath/i.test(it.name || it.sub || ""));
const lkrToSar = (lkr, rate = slRate()) => Math.round((Number(lkr)||0)/rate*100)/100;
async function setSlRate(value) {
  const rate = Number(value);
  if (!(rate > 0)) { toast("Enter a valid rate — 1 SAR = ? LKR"); return; }
  if (undoTxnDepth === 0 && !applyingUndo)
    return withMoneyUndo("SAR/LKR rate edit", { accounts: true },
      () => setSlRate(rate));
  state.slBaseRate = Math.round(rate * 10000) / 10000;
  await saveAccounts();
  toast(`Rate saved ✓ 1 SAR = ${state.slBaseRate} LKR — forecast + template SL linked, past actual fixed`);
  render();
  if (state.showTemplatePopup) renderTemplatePopup();
}
// Manual Budget Adjustment (Aafir updates it when he checks his
// balance: saving + / overrun -). The entered carry is placed in
// sheet row 146 (the plug inside row 148 Budget Adjustment, in
// Budget Total Expenses) so Budget End = Actual End - carry and
// next month's Budget starting moves by exactly that amount.
// No override = auto sheet equation, unchanged.
function applyAdjustmentOverride(c, ym) {
  const ov = c.plan?.adjustmentOverride;
  if (!ov || ov.carry == null || !Number.isFinite(Number(ov.carry)))
    return false;
  const comp = c.comp;
  const carry = Math.round(Number(ov.carry) * 100) / 100;
  const expNoAdj = (comp[95]?.budget || 0) + (comp[124]?.budget || 0) +
    (comp[97]?.budget || 0) + (comp[131]?.budget || 0) +
    (comp[141]?.budget || 0);
  const targetBudgetEnd = (comp[5]?.actual || 0) - carry;
  const needed148 = (comp[2]?.budget || 0) + (comp[3]?.budget || 0) -
    expNoAdj - targetBudgetEnd;
  // Row 148 = row146 + row147 (+ emergency 145 in current month,
  // itself a function of 146) — iterate to the fixed point.
  let r146 = needed148 - (comp[147]?.budget || 0);
  for (let i = 0; i < 5; i++) {
    comp[146] = { budget: r146, actual: comp[146]?.actual || 0 };
    const emerg = ym === currentMonthKey() ? emergencyBalance(comp) : 0;
    r146 = needed148 - (comp[147]?.budget || 0) - emerg;
  }
  comp[146] = { budget: r146, actual: comp[146]?.actual || 0 };
  comp[148] = { budget: needed148, actual: 0 };
  comp[4].budget = expNoAdj + needed148;
  comp[5].budget = targetBudgetEnd;
  comp[6] = { budget: 0,
    actual: !isFutureMonth(ym) ? comp[5].budget : 0 };
  comp[7] = { budget: 0, actual: comp[5].actual - comp[6].actual };
  return true;
}
// Compute one month's sheet rows. prevEnd = {budget, actual} of the
// previous month (for the Starting chain) or null.
function computePlanRows(ym, prevEnd, ctx = {}) {
  const plan = state.monthPlans[ym] || null;
  const lines = plan && Array.isArray(plan.lines) ? plan.lines : [];
  const comp = {};   // row -> {budget, actual}
  const lineByRow = {};
  for (const l of lines) {
    if (l.row) {
      lineByRow[l.row] = l;
      comp[l.row] = { budget: Number(l.budget) || 0,
                      actual: Number(l.actual) || 0 };
    }
  }
  // Virtual rows for months without an imported plan: budgets from
  // separate budgets, actuals from entries/food below.
  if (!plan) {
    for (const g of allMoneyGroups())
      for (const sub of g.subs) {
        const r = SUB_ROW[sub] ||
          (g.key === "loan" ? loanSheetRow(sub) : null);
        if (r && !comp[r]) comp[r] = {
          budget: Number(state.budgets[budgetKey(g.key, sub)]) || 0,
          actual: 0 };
      }
  }
  const entries = state.money.filter((e) => inMonth(e.date, ym) && !e.ledgerOnly);
  // Forecast SL budget linked to editable rate (Excel LKR/BQ4).
  // Only rows whose imported budget matches the LKR base at the
  // sheet rate, or lines carrying slLkr from the import; a manual
  // SAR edit (slManual) breaks the link for that line.
  if (isFutureMonth(ym)) for (const [rowStr, baseLkr] of Object.entries(SL_LKR_BASE)) {
    const r = Number(rowStr), line = lineByRow[r];
    if (!line || line.slManual || !comp[r]) continue;
    const lkr = Number(line.slLkr) > 0 ? Number(line.slLkr)
      : (Math.abs((Number(line.budget)||0) - baseLkr/80) < 0.02 ? baseLkr : 0);
    if (lkr > 0) comp[r].budget = lkrToSar(lkr, monthSlRate(ym));
  }
  const food = foodBreakdown(ym);
  const manualFood = manualFoodTotal(ym, entries);
  comp[57] = comp[57] || { budget: 0, actual: 0 };
  // ONE shared pool: the plan row 57 budget IS the Food/Living
  // budget for Groceries + Dine Out together. Only when the plan
  // has no Food row yet do we fall back to the migrated legacy
  // split sum, then the family-doc pool mirror, then a separate
  // category budget.
  if (!lineByRow[57]) {
    const legacy = isCurrentOrFutureMonth(ym)
      ? legacyFoodBudgetTotal() : null;
    const mirrorEntry = foodPoolMirrorEntry(ym);
    if (legacy != null) comp[57].budget = legacy;
    else if (mirrorEntry && mirrorEntry.budget != null)
      comp[57].budget = Number(mirrorEntry.budget) || 0;
  }
  // Food actual recorded from the app (see baseline notes above):
  // imported current/future = sheet base + new app spending;
  // app-created/no-plan = groceries + dine out; past imported
  // months stay exactly as the sheet. Manual Food entries add on
  // top in the entries loop below.
  const baseline = foodBaselineFor(plan, ym, food);
  let sheetBase = 0, groceriesNew = 0, dineoutNew = 0;
  let autoFoodCounted = false;
  if (baseline) {
    sheetBase = baseline.sheetBase;
    groceriesNew = round2(food.groceries - baseline.groceriesBaseline);
    dineoutNew = round2(food.dineout - baseline.dineoutBaseline);
    comp[57].actual = round2(sheetBase + groceriesNew + dineoutNew);
    autoFoodCounted = true;
  } else if (!plan || plan.autoFood ||
             (ym === currentMonthKey() && !plan.importedAt)) {
    groceriesNew = food.groceries;
    dineoutNew = food.dineout;
    comp[57].actual = food.total;
    autoFoodCounted = true;
  } else {
    sheetBase = Number(lineByRow[57]?.actual) || 0;
    comp[57].actual = sheetBase;
  }
  const foodDetail = { month: ym, budget: comp[57].budget,
    sheetBase, groceries: food.groceries, dineout: food.dineout,
    groceriesNew, dineoutNew, manual: manualFood,
    groceriesBaseline: baseline ? baseline.groceriesBaseline : 0,
    dineoutBaseline: baseline ? baseline.dineoutBaseline : 0,
    actual: round2(comp[57].actual + manualFood),
    hasBaseline: !!baseline };
  // Manual Money entries add onto the matching sheet row actual
  // (signed for loan), so equations include them exactly once.
  const customByGroup = {};
  // v59: Bank Transfer expense (row 141) captures every bank
  // transfer cost: SL net (135+136+139) plus internal charges
  // and charges on account-to-account transfers (previously
  // Misc). Moving them keeps Total Expenses unchanged.
  let bankTransferCharges = 0;
  // v63: Bank Transfer split into two Money lines whose sum is
  // exactly row 141 (no double count, tally unchanged):
  //  (Manual) entries typed manually in Money — new manual
  //    expense entries, existing manualMoneyRow/pending entries
  //    and Internal Bank Charge entries;
  //  (Linked) everything else derived from the Bank transfer
  //    section (sheet row 141 net + linked transfer charges).
  let bankTransferManualActual = 0;
  for (const e of entries) {
    // amount is SAR (converted at recording rate); amountOriginal
    // + currency + rateUsed keep the LKR record. Past = frozen.
    const amt = Number(e.amountSar ?? e.amount) || 0;
    if (e.type === "transfer") {
      // Sheet Transfer rows: 135 to SL (SAR sent), 136 SL Bank
      // Charge, 139 From Qatar = -(LKR received / manual rate).
      // The Saudi account is deducted sent + charges and SL Bank
      // is credited the LKR (accountBalance), so Total in hand
      // and End Balance move by the same amount and Variance
      // stays correct with no offset. KSA->KSA transfers move
      // both balances; their charges are an Internal Bank Charge
      // Bank Transfer expense (row 141) so Variance tallies.
      const toSl = e.toAccount === "sl-bank";
      const fromSl = e.fromAccount === "sl-bank";
      const manual = monthSlRate(ym);
      const chargesSar = Number(e.chargesSar ??
        (fromSl ? (Number(e.charges) || 0) / manual
                : Number(e.charges) || 0)) || 0;
      const addRow = (r, v) => {
        comp[r] = comp[r] || { budget: 0, actual: 0 };
        comp[r].actual += v;
      };
      let contribution141 = 0;
      if (toSl && !fromSl) {
        const lkr = Number(e.lkrReceived ?? e.receivedAmount) || 0;
        addRow(135, amt);
        addRow(136, chargesSar);
        addRow(139, -(lkr / manual));
        contribution141 = amt + chargesSar - lkr / manual;
      } else if (fromSl && !toSl) {
        // Reverse: SAR received back from SL.
        const sar = Number(e.receivedAmount) || 0;
        const lkr = Math.abs(Number(e.lkrReceived ?? amt) || 0);
        addRow(135, -sar);
        addRow(136, chargesSar);
        addRow(139, lkr / manual);
        contribution141 = -sar + chargesSar + lkr / manual;
      } else if (chargesSar) {
        bankTransferCharges += chargesSar;
        contribution141 = chargesSar;
      }
      // Existing entries typed manually in Money (v56/v61
      // manualMoneyRow / pending account link) classify Manual;
      // account-linked Bank transfers classify Linked.
      if (e.manualMoneyRow || e.pendingAccountLink)
        bankTransferManualActual += contribution141;
      continue;
    }
    // Splitwise is driven by the bank-account balance (sheet
    // equation), not manual entries — never double-count it.
    if (e.type === "loan" && /splitwise/i.test(e.sub || "")) continue;
    const signed = e.type === "loan"
      ? (e.direction === "borrowed" ? Math.abs(amt) : -Math.abs(amt)) : amt;
    // Quick-add entries carry their exact target: a sheet row, or
    // a custom item key (so a custom "Petrol" never lands on the
    // sheet Petrol row). Older entries fall back to name lookup.
    if (e.customKey === INTERNAL_CHARGE_KEY) {
      bankTransferCharges += signed;
      bankTransferManualActual += signed; // typed manually
      continue;
    }
    if (e.customKey === BANK_TRANSFER_MANUAL_KEY)
      bankTransferManualActual += signed;
    if (e.customKey) {
      customByGroup[e.group] = (customByGroup[e.group] || 0) + signed;
      continue;
    }
    let r = e.row || SUB_ROW[e.sub];
    if (!r && e.group === "loan") {
      const loanLine = lines.find((l) => l.group === "loan" &&
        l.sub.toLowerCase() === String(e.sub).toLowerCase());
      r = loanLine ? loanLine.row : null;
    }
    if (r) {
      comp[r] = comp[r] || { budget: 0, actual: 0 };
      comp[r].actual += signed;
    } else {
      customByGroup[e.group] = (customByGroup[e.group] || 0) + signed;
    }
  }
  // Custom plan lines (no sheet row) feed their group subtotal.
  for (const l of lines) {
    if (!l.row && l.custom) {
      const g = l.group;
      customByGroup[g] = (customByGroup[g] || 0) + (Number(l.actual) || 0);
      // v65: LKR template item budget stays linked to the manual
      // rate in forecast months (actual/past fixed in SAR).
      const custBudget = isFutureMonth(ym) &&
          l.templateCurrency === "LKR" &&
          Number(l.templateLkrBudget) > 0
        ? lkrToSar(Number(l.templateLkrBudget), monthSlRate(ym))
        : (Number(l.budget) || 0);
      customByGroup[g + ":budget"] =
        (customByGroup[g + ":budget"] || 0) + custBudget;
    }
  }
  // Subtotals in dependency order (groups, then 95/124/141).
  const order = [20,49,55,64,75,81,93,106,115,119,122,131,137,140,
                 95,124,141,148,152,153];
  for (const r of order) {
    const line = lineByRow[r];
    const grp = SUBTOTAL_GROUP[r];
    if (r === 148) {
      // Budget Adjustment TOTAL (sheet row 148) is DERIVED, never
      // typed: =SUM(145:147) in the current month, otherwise
      // =SUM(145:147)-145 = row146+row147. Row 146 is the plug
      // that makes Budget End = Actual End in completed months;
      // for past months we derive that plug live (below, once
      // Actual End is known) so it stays linked to the budget.
      comp[148] = { budget: (comp[146]?.budget || 0) +
                      (comp[147]?.budget || 0) +
                      (ym === currentMonthKey()
                        ? emergencyBalance(comp) : 0),
                    actual: 0 };
      continue;
    }
    if (r === 152 || r === 153) {
      const sign = r === 152 ? 1 : -1;
      const base = r === 152 ? (comp[95]?.budget || 0)
                             : (comp[124]?.budget || 0);
      const travel = [101,102,103].reduce(
        (t, x) => t + (comp[x]?.budget || 0), 0);
      comp[r] = { budget: line && plan?.importedAt && !plan?.edited
        ? (Number(line.budget) || 0) : base + sign * travel, actual: 0 };
      continue;
    }
    comp[r] = {
      budget: eqSum(r, "budget", comp) + (Number(line?.deltaB) || 0) +
        (customByGroup[grp + ":budget"] || 0),
      actual: eqSum(r, "actual", comp) + (Number(line?.deltaA) || 0) +
        (customByGroup[grp] || 0) };
  }
  comp[141] = comp[141] || { budget: 0, actual: 0 };
  // v62: keep FULL precision in calculation (sheet row 141 is
  // -88.13526 in Dec 2026; rounding it to -88.14 before Total
  // Expenses/End Balance shifted End by +0.00474 and made the
  // Variance tally show -0.01). Display (mny/money) rounds only.
  comp[141].actual = comp[141].actual + bankTransferCharges;
  // v63 two lines: Manual budget is its own plan field; Linked
  // budget is the sheet row-141 budget (To SL + charge + 139).
  // Manual actual already reaches row 141 above (custom group
  // "transfer" entries + internal/manual charges), so adding
  // only the manual BUDGET here keeps Total Expenses = Manual
  // + Linked exactly, with no double count.
  const bankTransferManualBudget =
    Number(plan?.bankTransferManualBudget) || 0;
  comp[141].budget += bankTransferManualBudget;
  const bankTransferManual = { budget: bankTransferManualBudget,
    actual: bankTransferManualActual };
  const bankTransferLinked = {
    budget: comp[141].budget - bankTransferManualBudget,
    actual: comp[141].actual - bankTransferManualActual };
  // Custom Wedding items feed row 97 directly (it is an item
  // row in Total Expenses, not a group subtotal).
  if (customByGroup.wedding || customByGroup["wedding:budget"]) {
    comp[97] = comp[97] || { budget: 0, actual: 0 };
    comp[97].budget += customByGroup["wedding:budget"] || 0;
    comp[97].actual += customByGroup.wedding || 0;
  }
  // Header equations.
  const starting = { budget: 0, actual: 0 };
  if (plan?.startingOverride) {
    starting.budget = Number(plan.startingOverride.budget) || 0;
    starting.actual = Number(plan.startingOverride.actual) || 0;
  } else if (prevEnd) {
    starting.budget = prevEnd.budget;
    // Sheet gates Actual starting to 0 for future imported months.
    starting.actual = (isFutureMonth(ym) && plan?.importedAt &&
                       !plan?.autoFood) ? 0 : prevEnd.actual;
  } else if (plan) {
    starting.budget = Number(plan.startingBalance?.budget ??
      comp[2]?.budget) || 0;
    starting.actual = Number(plan.startingBalance?.actual ??
      comp[2]?.actual) || 0;
  }
  comp[2] = starting;
  comp[3] = { budget: (comp[20]?.budget || 0) + (comp[49]?.budget || 0),
              actual: (comp[20]?.actual || 0) + (comp[49]?.actual || 0) };
  comp[4] = {
    budget: (comp[95]?.budget || 0) + (comp[124]?.budget || 0) +
      (comp[97]?.budget || 0) + (comp[131]?.budget || 0) +
      (comp[141]?.budget || 0) + (comp[148]?.budget || 0),
    actual: (comp[95]?.actual || 0) + (comp[124]?.actual || 0) +
      (comp[97]?.actual || 0) + (comp[141]?.actual || 0) };
  comp[5] = { budget: starting.budget + comp[3].budget - comp[4].budget,
              actual: starting.actual + comp[3].actual - comp[4].actual };
  comp[6] = { budget: 0,
              actual: !isFutureMonth(ym) ? comp[5].budget : 0 };
  comp[7] = { budget: 0, actual: comp[5].actual - comp[6].actual };
  // Completed months: Budget Adjustment (148) is the live plug
  // row146 that forces Budget End = Actual End (sheet behaviour:
  // 49/63 months have equal ends). Derived here so editing any
  // budget/actual item keeps it linked — it is not an amount the
  // user types, and it is hidden from the main table.
  const isPast = /^\d{4}-\d{2}$/.test(ym)
    ? ym < currentMonthKey() : true; // previous-1/2 are completed
  if (isPast && plan?.importedAt) {
    const expNoAdj = (comp[95]?.budget || 0) + (comp[124]?.budget || 0) +
      (comp[97]?.budget || 0) + (comp[131]?.budget || 0) +
      (comp[141]?.budget || 0);
    comp[148] = { budget: starting.budget + comp[3].budget - expNoAdj -
                    comp[5].actual, actual: 0 };
    comp[146] = { budget: comp[148].budget, actual: comp[146]?.actual || 0 };
    comp[4].budget = expNoAdj + comp[148].budget;
    comp[5].budget = comp[5].actual;
    comp[6].actual = comp[5].budget;
    comp[7].actual = comp[5].actual - comp[6].actual;
  }
  applyAdjustmentOverride({ comp, plan }, ym);
  comp[145] = { budget: emergencyBalance(comp),
                actual: comp[145]?.actual || 0 };
  comp[149] = { budget: (ym === currentMonthKey()
                  ? comp[145].budget : 0) - comp[7].actual,
                actual: 0 };
  return { plan, lines, comp, lineByRow, entries, food, foodDetail,
           autoFoodCounted, customByGroup, bankTransferCharges,
           bankTransferManual, bankTransferLinked };
}
// All months computed in order so the Starting chain is live:
// editing a month moves every later month's starting/end.
function computeAllMonths() {
  const months = availableMoneyMonths();
  const out = {};
  let prevEnd = null, prevYm = null;
  // Splitwise sheet equations (row 31):
  //  Actual current month = -SplitwiseBalance (BQ4)
  //  Budget month m = Actual row31(m) - SUM(Budget row31 before m)
  //  => next month Budget = -current Actual (settles to zero).
  const swBal = splitwiseBalance();
  const cur = currentMonthKey(), next = shiftMonth(cur, 1);
  let priorBudgetCum31 = 0, curActual31 = null;
  for (const ym of months) {
    // Adjustment gate (v36): a current/past month's Budget
    // Adjustment reaches next month starting ONLY after Confirm
    // & Freeze. Before confirm next starting = budget end only
    // (both columns; future actual stays sheet-gated in
    // computePlanRows). After confirm next starting = actual end
    // (budget end + adjustment). Forecast->forecast chain is
    // untouched (budget chain, as in the sheet).
    let effPrevEnd = prevEnd;
    if (prevEnd && prevYm && !isFutureMonth(prevYm)) {
      const confirmed = isAdjustmentConfirmed(prevYm);
      effPrevEnd = confirmed
        ? { budget: prevEnd.actual, actual: prevEnd.actual }
        : { budget: prevEnd.budget, actual: prevEnd.budget };
    }
    const c = computePlanRows(ym, effPrevEnd);
    // v70 Splitwise rule: ONLY current month Actual+Budget and
    // next month Budget (settle). Imported sheet drift in later
    // forecast months (e.g. Jul/Aug 2027 row 31) is removed —
    // zeroed here so Loan schedule/totals and those months' End
    // Balances never carry a Splitwise record.
    const swDrift = /^\d{4}-\d{2}$/.test(ym) && ym > next;
    if ((swBal != null && (ym === cur || ym === next)) || swDrift) {
      c.comp[31] = c.comp[31] || { budget: 0, actual: 0 };
      if (ym === cur) {
        c.comp[31].actual = -swBal;
        c.comp[31].budget = c.comp[31].actual - priorBudgetCum31;
        curActual31 = c.comp[31].actual;
      } else if (ym === next) {
        // Next month: Actual gated 0 in sheet; Budget settles the
        // cumulative Budget row31 back to the Actual amount.
        c.comp[31].actual = 0;
        c.comp[31].budget = (curActual31 ?? c.comp[31].actual) -
          (priorBudgetCum31 + (out[cur]?.comp[31]?.budget || 0));
      } else {
        c.comp[31] = { budget: 0, actual: 0 }; // drift removed
      }
      // Re-derive loan total / income / end with the forced row31.
      const loanRows = SHEET_EQ[49];
      const delta = c.comp[49] || { budget: 0, actual: 0 };
      c.comp[49] = {
        budget: loanRows.reduce((t, r) => t + (c.comp[r]?.budget || 0), 0) +
          (c.lineByRow[49]?.deltaB || 0) +
          (c.customByGroup?.["loan:budget"] || 0),
        actual: loanRows.reduce((t, r) => t + (c.comp[r]?.actual || 0), 0) +
          (c.lineByRow[49]?.deltaA || 0) +
          (c.customByGroup?.loan || 0) };
      void delta;
      c.comp[3] = { budget: (c.comp[20]?.budget || 0) + c.comp[49].budget,
                    actual: (c.comp[20]?.actual || 0) + c.comp[49].actual };
      c.comp[5] = { budget: c.comp[2].budget + c.comp[3].budget - c.comp[4].budget,
                    actual: c.comp[2].actual + c.comp[3].actual - c.comp[4].actual };
      c.comp[6] = { budget: 0,
        actual: !isFutureMonth(ym) ? c.comp[5].budget : 0 };
      c.comp[7] = { budget: 0, actual: c.comp[5].actual - c.comp[6].actual };
      applyAdjustmentOverride(c, ym);
    }
    priorBudgetCum31 += c.comp[31]?.budget || 0;
    out[ym] = c;
    prevEnd = c.comp[5];
    prevYm = ym;
  }
  return out;
}
function moneySummary(ym) {
  const all = computeAllMonths();
  const c = all[ym] || computePlanRows(ym, null);
  const comp = c.comp;
  const plan = c.plan;
  const loanLines = c.lines.filter((l) => l.group === "loan" && !l.isSubtotal);
  let loanPaid = 0, loanBorrowed = 0;
  for (const l of loanLines) {
    const v = comp[l.row]?.actual || 0;
    if (v < 0) loanPaid += -v; else loanBorrowed += v;
  }
  if (!plan) {
    for (const e of c.entries.filter((x) => x.type === "loan")) {
      if (e.direction === "borrowed") loanBorrowed += Number(e.amount) || 0;
      else loanPaid += Number(e.amount) || 0;
    }
  }
  const groupSpent = {}, subSpent = {}, groupBudget = {}, subBudget = {};
  for (const [row, grp] of Object.entries(SUBTOTAL_GROUP)) {
    groupBudget[grp] = comp[row]?.budget || 0;
    groupSpent[grp] = comp[row]?.actual || 0;
  }
  for (const l of c.lines) {
    if (!l.row || l.isSubtotal || l.isHeader) continue;
    const k = budgetKey(l.group, l.sub);
    subBudget[k] = comp[l.row]?.budget || 0;
    subSpent[k] = comp[l.row]?.actual || 0;
  }
  const overallBudget = plan ? (comp[4]?.budget || 0)
    : (state.budget || comp[4]?.budget || 0);
  return { entries: c.entries, plan, comp, lines: c.lines,
    starting: comp[2], totalIncome: comp[3], totalExpenses: comp[4],
    endBalance: comp[5], variance: comp[7]?.actual || 0,
    income: comp[3]?.actual || 0, incomeBudget: comp[3]?.budget || 0,
    expenses: comp[4]?.actual || 0, expensesBudget: comp[4]?.budget || 0,
    manualExpenses: 0, food: c.food, foodDetail: c.foodDetail,
    autoFoodCounted: c.autoFoodCounted,
    loanPaid, loanBorrowed, loanNet: comp[49]?.actual || 0,
    investment: comp[131]?.actual || 0,
    transferNet: comp[141]?.actual || 0,
    bankTransferExpense: comp[141]?.actual || 0,
    bankTransferManual: c.bankTransferManual ||
      { budget: 0, actual: 0 },
    bankTransferLinked: c.bankTransferLinked ||
      { budget: comp[141]?.budget || 0, actual: comp[141]?.actual || 0 },
    bankTransferCharges: c.bankTransferCharges || 0,
    overallSpent: comp[4]?.actual || 0,
    balance: comp[5]?.actual || 0,
    groupSpent, subSpent, groupBudget, subBudget,
    overallBudget, overallBudgetSpent: comp[4]?.actual || 0,
    // Budget Adjustment, visible: balance/over-budget this month
    // adjusts next month's starting balance (sheet chain row2 =
    // previous row5 on each sheet; row148/149 are the plugs).
    adjustment: {
      manual: plan?.adjustmentOverride?.carry != null,
      sheet148: comp[148]?.budget || 0,
      sheet149: comp[149]?.budget || 0,
      variance: comp[7]?.actual || 0,
      carry: (comp[5]?.actual || 0) - (comp[5]?.budget || 0),
      nextMonth: /^\d{4}-\d{2}$/.test(ym) ? shiftMonth(ym, 1) : null,
      budgetEnd: comp[5]?.budget || 0,
      actualEnd: comp[5]?.actual || 0,
      // Effective next starting: budget end only while pending,
      // actual end (incl. adjustment) once confirmed (v36 gate
      // in computeAllMonths). Never expose the pending actual
      // starting amount for display in the next month.
      nextStartingBudget: all[shiftMonth(ym, 1)]?.comp[2]?.budget
        ?? (comp[5]?.budget || 0),
      nextStartingActual: isAdjustmentConfirmed(ym)
        ? (all[shiftMonth(ym, 1)]?.comp[2]?.budget
           ?? (comp[5]?.actual || 0)) : null,
      pending: !isAdjustmentConfirmed(ym) && !isFutureMonth(ym),
      confirmed: isAdjustmentConfirmed(ym) },
    // Adjustment arriving FROM previous month into this month's
    // starting: pending (hidden, budget-only starting) until the
    // previous month is Confirm & Frozen.
    adjustmentFromPrev: (() => {
      if (!/^\d{4}-\d{2}$/.test(ym)) return null;
      const prev = shiftMonth(ym, -1);
      if (isFutureMonth(prev) || !all[prev]) return null;
      const pe = all[prev].comp[5] || { budget: 0, actual: 0 };
      const confirmed = isAdjustmentConfirmed(prev);
      return { prevMonth: prev, confirmed, pending: !confirmed,
        budgetEnd: pe.budget || 0, actualEnd: pe.actual || 0,
        carry: (pe.actual || 0) - (pe.budget || 0) };
    })() };
}
// Overall-budget spent this month = ALL money out (expenses incl.
// groceries/dine out + loan paid + investment).
function monthSpent() { return moneySummary(currentMonthKey()).overallSpent; }

async function saveBudget(value) {
  if (!applyingUndo && !guardMonthOpen(currentMonthKey())) return;
  if (undoTxnDepth === 0 && !applyingUndo)
    return withMoneyUndo("Overall budget edit",
      { familyBudget: true }, () => saveBudget(value));
  // value: number > 0, or null to clear.
  state.budget = value;
  localStorage.setItem("fgBudgetLocal", value === null ? "" : String(value));
  render();
  if (DEMO_MODE) { demoStore.save(); setSaveIndicator("✓ Saved", "saved", 1800); return; }
  beginSave();
  try {
    await fb.fsMod.updateDoc(familyDocRef(),
      { monthlyBudget: value === null ? 0 : value });
    endSave(true);
    localStorage.removeItem("fgBudgetPending");
    toast(value === null ? "Budget cleared" : "Monthly budget saved");
  } catch (err) {
    endSave(false);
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

// ---------- Shared Food/Living pool: card, edit, mirror ----------
// Current-month pool status. Owner (and demo) compute it from the
// Money plan; editors combine the family-doc mirror with the live
// Groceries/Dine Out collections — same card, same numbers.
function foodPoolStatus(ym = selectedFoodMonth()) {
  const food = foodBreakdown(ym);
  if (isOwner() && state.moneyLoaded) {
    const c = computePlanRows(ym, null);
    return { ...c.foodDetail, spent: c.foodDetail.actual,
             remaining: c.foodDetail.budget - c.foodDetail.actual };
  }
  const m = foodPoolMirrorEntry(ym);
  if (m) {
    const groceriesNew = round2(food.groceries -
      (Number(m.groceriesBaseline) || 0));
    const dineoutNew = round2(food.dineout -
      (Number(m.dineoutBaseline) || 0));
    const sheetBase = Number(m.sheetBase) || 0;
    const manual = Number(m.manual) || 0;
    const spent = round2(sheetBase + groceriesNew + dineoutNew + manual);
    const budget = Number(m.budget) || 0;
    return { month: ym, budget, sheetBase, manual,
             groceries: food.groceries, dineout: food.dineout,
             groceriesNew, dineoutNew, spent,
             remaining: budget - spent, hasBaseline: true };
  }
  // No mirror for this month yet (owner has not opened the app
  // this month, or no budget set): show app spending; a legacy
  // split sum, if present, is the initial pool.
  const budget = (ym === currentMonthKey()
    ? legacyFoodBudgetTotal() : null) || 0;
  return { month: ym, budget, sheetBase: 0, manual: 0,
           groceries: food.groceries, dineout: food.dineout,
           groceriesNew: food.groceries, dineoutNew: food.dineout,
           spent: food.total, remaining: budget - food.total,
           hasBaseline: false, staleMirror: !!(state.foodPool && !m) };
}
// Display split for graph/pool card (v44). App trips/dine-out
// records are the known split; the imported sheet base is a
// COMBINED Food/Living actual with no split. When one side is
// recorded in the app (e.g. Dec dine out 100) and the combined
// sheet total is known, the remainder is the other side
// (Dec groceries 2,773.52 - 100 = 2,673.52). When neither side
// is recorded, do NOT show misleading 0 / 0 — split unavailable,
// combined only. Manual Food entries stay unallocated.
function foodSplitDisplay(ym, st = foodPoolStatus(ym)) {
  const knownG = round2(st.groceries || 0);
  const knownD = round2(st.dineout || 0);
  const manual = round2(st.manual || 0);
  const combined = round2(st.spent ?? st.actual ?? 0);
  const remainder = round2(combined - manual - knownG - knownD);
  let groceries = knownG, dineout = knownD;
  let unallocated = remainder, splitKnown = Math.abs(remainder) <= 0.005;
  let derived = "";
  if (remainder > 0.005 && knownD > 0 && knownG === 0) {
    groceries = round2(knownG + remainder); unallocated = 0;
    splitKnown = true; derived = "groceries = combined − recorded dine out";
  } else if (remainder > 0.005 && knownG > 0 && knownD === 0 &&
             ym >= currentMonthKey()) {
    // Current/future: sheet base remainder after recorded
    // groceries is dine out not yet entered in the app.
    dineout = round2(knownD + remainder); unallocated = 0;
    splitKnown = true; derived = "dine out = combined − recorded groceries";
  }
  if (manual) { splitKnown = splitKnown && false; unallocated = round2(unallocated + manual); }
  return { groceries, dineout, combined, manual,
           unallocated, splitKnown, derived,
           splitUnavailable: !splitKnown && knownG === 0 && knownD === 0 && combined !== 0 };
}
let foodMirrorWriting = false;
const foodBaselineAttempted = new Set();
// Capture baselines for imported current/future plans that lack
// one, then keep the family-doc pool mirror in sync (owner only).
// Waits until history/dineout/money snapshots have arrived so the
// baseline app totals are complete.
function maybeFoodBaselineAndMirror() {
  if (!isOwner() && !DEMO_MODE) return;
  if (!state.historyLoaded || !state.dineoutLoaded ||
      !state.moneyLoaded) return;
  // v232: never capture a food baseline while entries are still
  // pending or snapshots are stale — it would absorb un-synced
  // trips into the baseline and food actual would never move.
  if (!DEMO_MODE && journalPendingCount()) return;
  healStaleCurrentFreeze(); // v214: current month stays open
  for (const [ym, plan] of Object.entries(state.monthPlans)) {
    if (!plan?.importedAt || plan.foodBaseline ||
        !isCurrentOrFutureMonth(ym) || isMonthFrozen(ym) ||
        foodBaselineAttempted.has(ym)) continue;
    foodBaselineAttempted.add(ym);
    const food = foodBreakdown(ym);
    const line57 = (plan.lines || []).find((l) => l.row === 57);
    plan.foodBaseline = {
      sheetBase: Number(line57?.actual) || 0,
      groceriesBaseline: food.groceries,
      dineoutBaseline: food.dineout,
      importedAt: plan.importedAt, capturedAt: Date.now() };
    // Persist; the money snapshot that follows re-runs the mirror.
    Promise.resolve(saveMonthPlan(ym)).catch((e) =>
      console.warn("food baseline save", e));
  }
  syncFoodPoolMirror();
}
let lastFoodMirrorSig = "";
function syncFoodPoolMirror() {
  if ((!isOwner() && !DEMO_MODE) || foodMirrorWriting) return;
  if (!DEMO_MODE && quotaBlocked()) return; // v235
  if (!state.moneyLoaded || !state.historyLoaded ||
      !state.dineoutLoaded) return;
  // v231: a stale device must not overwrite the shared mirror
  // (or revert PC food totals): only mirror from fresh server
  // snapshots with no pending journal writes.
  if (!DEMO_MODE && (journalPendingCount() ||
      ["money","history","dineout"].some((n) =>
        Date.now() - Number(state.sync[n]?.serverAt || 0) > 90000)))
    return;
  // Mirror EVERY month with data so editors can view past months'
  // pool too, not only the current month.
  const months = {};
  for (const ym of availableFoodMonths()) {
    const d = computePlanRows(ym, null).foodDetail;
    const past = ym < currentMonthKey();
    const oldMir = foodPoolMirrorEntry(ym) || {};
    const planF = state.monthPlans[ym] || {};
    const freezeFields = {};
    // v214: plan is the ONLY freeze truth. The old mirror must
    // never resurrect a stale confirmed stamp (that re-froze
    // December on every refresh). Legacy stamps mirror only
    // once the month's 7-day grace has passed.
    void oldMir;
    const explicitAt = Number(planF.freezeExplicitAt) || 0;
    const legacyAt = Math.max(Number(planF.confirmedAt)||0,
      Number(planF.foodConfirmedAt)||0);
    const fcAt = explicitAt ||
      (Date.now() >= monthAutoFreezeAt(ym) ? legacyAt : 0);
    const fuUntil = Math.max(Number(planF.unfrozenUntil) || 0,
      Number(planF.foodUnfrozenUntil) || 0);
    if (fcAt) freezeFields.foodConfirmedAt = fcAt;
    if (explicitAt) freezeFields.foodFreezeExplicitAt = explicitAt;
    if (fuUntil) freezeFields.foodUnfrozenUntil = fuUntil;
    months[ym] = { ...freezeFields, budget: d.budget, sheetBase: d.sheetBase,
      // Past imported months: sheet actual is authoritative, so
      // baseline = app totals (delta 0) and spent = sheet+manual.
      groceriesBaseline: past ? d.groceries : d.groceriesBaseline,
      dineoutBaseline: past ? d.dineout : d.dineoutBaseline,
      manual: d.manual };
  }
  const cur = months[currentMonthKey()];
  const mirror = { month: currentMonthKey(), budget: cur.budget,
    sheetBase: cur.sheetBase,
    groceriesBaseline: cur.groceriesBaseline,
    dineoutBaseline: cur.dineoutBaseline, manual: cur.manual,
    months };
  const mirrorSig = JSON.stringify(mirror);
  if (mirrorSig === JSON.stringify(state.foodPool) ||
      mirrorSig === lastFoodMirrorSig) return; // v235 no loop
  lastFoodMirrorSig = mirrorSig;
  state.foodPool = mirror;
  // Legacy fields double as a fallback mirror for older app
  // versions / un-published rules: groceryBudget = pool budget.
  state.groceryBudget = mirror.budget || null;
  state.dineoutBudget = null;
  if (DEMO_MODE) { demoStore.save(); return; }
  foodMirrorWriting = true;
  fb.fsMod.updateDoc(familyDocRef(), {
      foodPool: mirror, groceryBudget: mirror.budget || 0,
      dineoutBudget: 0 })
    .catch(() => fb.fsMod.updateDoc(familyDocRef(), {
      groceryBudget: mirror.budget || 0, dineoutBudget: 0 }))
    .catch((e) => { noteQuotaError(e); console.warn("food pool mirror", e); })
    .finally(() => { foodMirrorWriting = false; });
}
async function editFoodPoolBudget() {
  const ym = selectedFoodMonth();
  if (!guardFoodMonthOpen(ym)) return;
  const status = foodPoolStatus(ym);
  const entered = await amountDialog({
    title: "🛒 Groceries & Dine Out Budget — " + monthLabel(ym),
    message: "One shared budget pool for Groceries + Dine Out " +
      "together. This is the Daily Living → Food/Living Expense " +
      "budget in Money — editing it here or in Money changes the " +
      "same amount.",
    value: status.budget ? String(status.budget) : "",
    okLabel: "Save budget",
    hint: "Leave empty (or 0) to remove the budget."
  });
  if (entered === null) return;
  const n = parseAmountInput(entered);
  if (entered !== "" && (!Number.isFinite(n) || n < 0)) {
    toast("Please enter a valid amount"); return;
  }
  const value = !entered || n === 0 ? 0 : round2(n);
  try {
    if (state.monthPlans[ym] || ym !== currentMonthKey()) {
      await setPlanRowAmount(ym, 57, "budget", value);
    } else {
      // No plan this month yet: the mirror IS the pool until a
      // plan/import creates row 57.
      state.foodPool = { month: ym, budget: value, sheetBase: 0,
        groceriesBaseline: 0, dineoutBaseline: 0, manual: 0,
        months: { ...(state.foodPool?.months || {}),
          [ym]: { budget: value, sheetBase: 0,
            groceriesBaseline: 0, dineoutBaseline: 0, manual: 0 } } };
      state.groceryBudget = value || null;
      state.dineoutBudget = null;
      if (DEMO_MODE) demoStore.save();
      else {
        try {
          await fb.fsMod.updateDoc(familyDocRef(), {
            foodPool: state.foodPool, groceryBudget: value,
            dineoutBudget: 0 });
        } catch (e) {
          await fb.fsMod.updateDoc(familyDocRef(), {
            groceryBudget: value, dineoutBudget: 0 });
        }
      }
      render();
    }
    toast(value ? "Groceries & Dine Out budget saved ✓" : "Groceries & Dine Out budget cleared");
  } catch (err) {
    console.error(err);
    toast("Could not save budget — only the owner can set budgets.");
  }
}
// Graph like Petrol (v43): last 6 months, budget vs actual.
// Combined budget is the ONE shared pool; Groceries and Dine
// Out actuals are shown separately plus combined vs budget.
// Tap a month to view it.
function foodHistoryChartHtml() {
  // v52: graph back DOWN at the bottom as before (History tab:
  // graph at the top of History) — one line per month.
  const cur = currentMonthKey(), sel = selectedFoodMonth();
  const rows = [];
  for (let i = 5; i >= 0; i--) {
    const ym = shiftMonth(cur, -i);
    const st = foodPoolStatus(ym);
    const f = foodSplitDisplay(ym, st);
    rows.push({ ym, budget: st.budget || 0, spent: st.spent || 0,
                groceries: f.groceries, dineout: f.dineout,
                splitUnavailable: f.splitUnavailable });
  }
  const max = Math.max(1, ...rows.flatMap((r) => [r.budget, r.spent]));
  return `<div class="card food-top-graph food-bottom-graph" aria-label="Groceries and Dine Out last 6 months">
    <div class="food-top-head"><span>📊 History</span>
      </div>
    ${rows.map((r) => `<button type="button"
      class="food-mini-row ${r.ym === sel ? "selected" : ""}"
      data-food-month-set="${r.ym}">
      <span class="food-mini-month">${esc(monthLabel(r.ym).replace(/ (\d{4})$/, " ’$1").replace(/(\w{3})\w*/, "$1"))}</span>
      <span class="food-mini-track">
        <span class="petrol-bar budget" style="width:${Math.round(r.budget / max * 100)}%"></span>
        <span class="petrol-bar actual${r.spent > r.budget && r.budget ? " over" : ""}" style="width:${Math.round(r.spent / max * 100)}%"></span>
      </span>
      <span class="food-mini-val">${money(r.spent)}${r.budget ? " / " + money(r.budget) : ""}${
        r.splitUnavailable ? "" : ` <small>🛒${money(r.groceries)} 🍽️${money(r.dineout)}</small>`}</span>
    </button>`).join("")}
  </div>`;
}
function foodPoolCardHtml() {
  // v50 compact top budget: one small line + thin progress.
  const ym = selectedFoodMonth();
  const st = foodPoolStatus(ym);
  const split = foodSplitDisplay(ym, st);
  const pct = st.budget ? Math.min(100, Math.round(st.spent / st.budget * 100)) : 0;
  return `<div class="card budget-card food-top-budget">
    <div class="food-top-budget-row">
      <span class="food-top-budget-title">${isFoodMonthFrozen(ym) ? "🔒 " : ""}Budget</span>
      <strong class="${st.remaining < 0 ? "neg" : ""}">${
        st.budget ? mnySigned(st.remaining) + " left" : "no budget"}</strong>
      ${isFoodMonthFrozen(ym) ? ""
        : isOwner() ? `<button type="button" class="btn btn-small btn-ghost"
        data-edit-food-pool>${st.budget ? "Edit" : "Set"}</button>` : ""}
    </div>
    ${st.budget ? `<div class="progress-wrap food-top-progress"><div class="progress-bar ${st.remaining < 0 ? "over" : ""}" style="width:${pct}%"></div></div>` : ""}
    <div class="food-top-budget-nums">
      <span>Spent <strong>${money(st.spent)}</strong>${st.budget ? " / " + money(st.budget) + " (" + pct + "%)" : ""}</span>
      ${split.splitUnavailable ? `<span>split not recorded</span>`
        : `<span>🛒 ${money(split.groceries)} · 🍽️ ${money(split.dineout)}</span>`}
    </div>
  </div>`;
}
async function editBudget() {
  const entered = await amountDialog({
    title: "Overall monthly budget",
    message: "Your overall monthly budget — everything together: " +
             "groceries, dine out, all expenses, loan payments and " +
             "investment. Separate category budgets live in 💰 Money.",
    value: state.budget ? String(state.budget) : "",
    okLabel: "Save budget",
    hint: "Leave empty (or 0) to remove the budget."
  });
  if (entered === null) return;
  const n = parseAmountInput(entered);
  if (entered !== "" && (!Number.isFinite(n) || n < 0)) {
    toast("Please enter a valid amount");
    return;
  }
  await saveBudget(!entered || n === 0 ? null : Math.round(n * 100) / 100);
}

function budgetCardHtml() {
  const s = moneySummary(currentMonthKey());
  const spent = s.overallBudgetSpent;
  const overallBudget = s.overallBudget;
  const other = spent - s.food.total;
  const breakdown = `🛒 Groceries ${money(s.food.groceries)} · ` +
                    `🍽️ Dine out ${money(s.food.dineout)}` +
                    (other > 0 ? ` · 💰 Other ${money(other)}` : "");
  if (!overallBudget) {
    return `<div class="card budget-card">
      <div class="budget-head"><span>💰 Budget</span>
        <button type="button" class="btn btn-small" data-edit-budget>
          Set budget</button></div>
      <p class="hint" style="margin:4px 0 0">Spent:
        <strong>${money(spent)}</strong> (${breakdown}).</p></div>`;
  }
  const remaining = overallBudget - spent;
  const pct = Math.min(100, Math.round(spent / overallBudget * 100));
  const over = remaining < 0;
  return `<div class="card budget-card">
    <div class="budget-head"><span>💰 Budget</span>
      <button type="button" class="btn btn-small btn-ghost" data-edit-budget>
        Edit</button></div>
    <div class="budget-remaining ${over ? "over" : ""}">
      ${over ? money(-remaining) + " over budget"
             : money(remaining) + " remaining"}</div>
    <div class="progress-wrap"><div class="progress-bar ${over ? "over" : ""}"
      style="width:${pct}%"></div></div>
    <p class="hint" style="margin:6px 0 0">Spent <strong>${money(spent)}</strong>
      of ${money(overallBudget)} (${pct}%).<br>${breakdown}</p></div>`;
}

// v221: Groceries | Dine Out is ONLY a modern FIXED bottom
// tab bar (floating pill, always visible while scrolling
// either inner tab; style.css .food-bottom-nav) — nothing
// hangs at the top. It renders into #food-bottom-slot, a
// direct child of #app-screen, NOT inside the sticky budget
// slot: that slot's backdrop-filter makes it the containing
// block for position:fixed descendants, which trapped the
// bar at the top in v219/v220. Shown only in the Groceries/
// Dine Out section, never on Petrol/Money/Loan/Bank.
// Add | Shop | History stay under the grocery budget
// (groceryTabsHtml below).
function foodInnerSwitchHtml() {
  const inner = state.section === "dineout" ? "dineout" : "groceries";
  return `<nav class="food-inner-switch food-bottom-nav" role="tablist"
      aria-label="Groceries & Dine Out">
    <button type="button" role="tab" aria-selected="${inner === "groceries"}"
      class="${inner === "groceries" ? "active" : ""}"
      data-food-inner="groceries"><span class="food-bottom-icon">🛒</span>Groceries</button>
    <button type="button" role="tab" aria-selected="${inner === "dineout"}"
      class="${inner === "dineout" ? "active" : ""}"
      data-food-inner="dineout"><span class="food-bottom-icon">🍽️</span>Dine Out</button>
  </nav>`;
}
// v210: Add | Shop | History tabs sit UNDER the grocery budget
// (inside the frozen budget slot), not in a bottom bar. The bar
// drags/scrolls horizontally (mouse drag, wheel, touch swipe —
// see DRAG_SCROLL_SELECTOR) like the other tab rows.
function groceryTabsHtml() {
  const open = state.items.filter((i) => !i.checked).length;
  const tab = (key, icon, label, badge) => `
    <button type="button" role="tab"
      aria-selected="${state.tab === key}"
      class="${state.tab === key ? "active" : ""}"
      data-grocery-tab="${key}"><span class="tab-icon">${icon}</span>${label}${
        badge ? ` <span class="grocery-tab-badge">${badge}</span>` : ""}</button>`;
  return `<nav class="grocery-tabs" role="tablist"
      aria-label="Groceries">${tab("add", "➕", "Add", 0)}${
      tab("shop", "🛒", "Shop", open)}${
      tab("history", "🧾", "History", 0)}</nav>`;
}
// v220: Add item input lives INSIDE the frozen top pane
// (#budget-slot.food-sticky-slot) on the Groceries Add tab, so
// it stays visible while scrolling the item boxes. Category
// tabs remain in the view and stick below the frozen pane.
function groceryAddInputHtml() {
  return `<div class="add-freeze-input">
      <label class="sr-only" for="add-search">Add item</label>
      <span class="add-input-row">
        <input id="add-search" aria-label="Add item"
               placeholder="Add item — e.g. Cable"
               value="${esc(state.addSearch)}" autocomplete="off"
               enterkeyhint="done">
        <button type="button" class="btn btn-primary add-input-btn"
                id="add-input-btn">＋ Add</button>
      </span>
    </div>`;
}
function bindBudget() {
  $$("[data-food-inner]").forEach((b) => b.onclick = () => {
    state.section = b.dataset.foodInner;
    state.foodInner = state.section;
    render();
    void resumeSyncCheck(false, "tab"); // v229
  });
  $$("[data-edit-budget]").forEach((b) => b.onclick = editBudget);
  $$("[data-edit-food-pool]").forEach((b) => b.onclick =
    editFoodPoolBudget);
  $$("[data-pool-money]").forEach((b) => b.onclick = () => {
    const ym = b.dataset.poolMoney;
    state.moneyMonth = ym === currentMonthKey() ? null : ym;
    state.section = "money";
    render();
  });
}

// ============================================================
//  Rendering
// ============================================================
function render(opts) {
  syncVersionVisibility(); // owner sees the version, editors never
  if (!state.user) return;
  // Don't yank an in-place editor out from under the user's fingers
  // when a sync snapshot arrives; re-render when editing finishes.
  if (inlineEditing) { renderPending = true; return; }
  // Fast typing in a Money amount/search field: queue the render
  // instead of replacing the input under the user's fingers.
  // Explicit forced renders (debounced search) still preserve
  // value + caret below.
  if (!opts?.force && isMoneyTypingField(document.activeElement) &&
      Date.now() - lastTypingAt < 900) {
    queueDeferredRender(); return;
  }
  // v64: restore saved tab/month once role is known (editor-safe),
  // before the editor guard below.
  applyPendingNavRestore();
  // Editors never see Petrol/Money (Money rules enforce it
  // server-side too; Petrol records live in Money).
  if (!isOwner() && (state.section === "money" ||
      state.section === "petrol" || state.section === "bank" ||
      state.section === "loan"))
    state.section = "groceries";
  // v50: List/Products tabs removed — old state lands on Add.
  if (state.tab === "list" || state.tab === "products")
    state.tab = "add";
  const viewKey = scrollViewKey();
  const viewChanged = lastScrollKey !== null && viewKey !== lastScrollKey;
  if (viewChanged) scrollPositions[lastScrollKey] = window.scrollY;
  const targetScrollY = viewChanged
    ? (scrollPositions[viewKey] || 0) : window.scrollY;
  if (state.section === "groceries" || state.section === "dineout")
    state.foodInner = state.section;
  persistNavState(); // v64: refresh returns to this tab + month
  const topSection = (state.section === "groceries" ||
    state.section === "dineout") ? "food" : state.section;
  $$("[data-section]").forEach((b) => {
    b.hidden = (b.dataset.section === "money" ||
      b.dataset.section === "petrol" ||
      b.dataset.section === "bank" ||
      b.dataset.section === "loan") && !isOwner();
    b.classList.toggle("active", b.dataset.section === topSection);
  });
  const switcher = $(".section-switcher");
  if (switcher && lastTopSectionScrolled !== topSection) {
    lastTopSectionScrolled = topSection;
    switcher.querySelector("button.active")?.scrollIntoView(
      { block: "nearest", inline: "nearest" });
  }
  document.body.classList.toggle("dineout-section",
    state.section === "dineout" || state.section === "money" ||
    state.section === "petrol" || state.section === "bank" ||
    state.section === "loan");

  // ONE shared Food/Living pool card in Groceries and Dine Out
  // (same budget, same spent/remaining in both). Money has its
  // own End Balance hero; no duplicate budget card there.
  // v54: inside Groceries & Dine Out the top part is
  // frozen/sticky under the app header while scrolling BOTH
  // inner tabs: month selector + budget card + Add/Shop/
  // History (Groceries) + freeze pane. v221: the Groceries |
  // Dine Out switch is NOT in this slot at all — it is fixed
  // at the BOTTOM via #food-bottom-slot (see foodBottomHtml),
  // so nothing hangs at the top and it adds nothing to the
  // sticky height.
  // The sticky element
  // is #budget-slot itself (a direct child of #app-screen, so
  // it can travel the full page height — a wrapper inside the
  // slot would stop at the slot's own height). Compact CSS
  // in style.css (.budget-slot.food-sticky-slot).
  const slotHtml = (state.section === "money" ||
      state.section === "petrol" || state.section === "bank" ||
      state.section === "loan") ? "" :
    foodMonthSelectorHtml() +
    foodPoolCardHtml() +
    (state.section === "groceries" ? groceryTabsHtml() : "") +
    (state.section === "groceries" && state.tab === "add"
      ? groceryAddInputHtml() : "") +
    foodFreezeBarHtml(selectedFoodMonth());
  // v221: bottom-fixed Groceries | Dine Out only (empty on
  // Petrol/Money/Loan/Bank, so the bar never shows there).
  const foodBottomHtml = (state.section === "groceries" ||
      state.section === "dineout") ? foodInnerSwitchHtml() : "";

  // Compose the WHOLE view first, set innerHTML ONCE, then bind.
  // The old order bound handlers and THEN prepended the live
  // badge / share panel with `view.innerHTML = x + view.innerHTML`,
  // which re-parses the DOM and silently destroys every handler
  // just bound — Add/List/Shop/Finish taps were dead for owner
  // and editor alike. Never touch innerHTML after binding.
  const shareHtml = sharePanelHtml();
  const bannerHtml = sharedWorkspaceBannerHtml();
  const liveHtml = state.workspaceError
    ? `<div class="card empty">⚠️ ${esc(state.workspaceError)}<br><br>
       <button type="button" class="btn btn-primary"
         data-refresh-sync>↻ Try again</button></div>`
    : liveBadgeHtml();
  let contentHtml = "";
  let binder = null;
  if (state.section === "dineout") {
    contentHtml = dineoutView(); binder = bindDineout;
  } else if (state.section === "petrol") {
    contentHtml = petrolView(); binder = bindPetrol;
  } else if (state.section === "money") {
    contentHtml = moneyView(); binder = bindMoney;
  } else if (state.section === "bank") {
    contentHtml = bankView(); binder = bindBank;
  } else if (state.section === "loan") {
    contentHtml = loanView(); binder = bindLoan;
  } else if (state.tab === "shop") {
    contentHtml = shopView(); binder = bindShop;
  } else if (state.tab === "history") {
    contentHtml = historyView(); binder = bindHistory;
  } else {
    contentHtml = addView(); binder = bindAdd;
  }
  // v52: compact budget stays small at TOP (slotHtml); graph
  // back DOWN at the bottom of Groceries/Dine Out, except the
  // History tab where the graph is at the TOP of History
  // (historyView puts it first — see there).
  const isFoodSection = state.section === "groceries" ||
    state.section === "dineout";
  const graphBottom = isFoodSection &&
    !(state.section === "groceries" && state.tab === "history")
    ? foodHistoryChartHtml() : "";
  const viewHtml = shareHtml + bannerHtml + liveHtml +
    contentHtml + graphBottom;

  // Metadata-only snapshots (sync stamps, badge clock) must not
  // replace the DOM under the user's finger mid-tap. If the
  // visible HTML is unchanged apart from the badge time, keep
  // the existing nodes (and their handlers/focus/scroll).
  const sig = (slotHtml + "\n" + foodBottomHtml + "\n" + viewHtml)
    .replace(/updated [^<·]+/g, "updated ");
  if (sig === lastRenderSig && $("#view").innerHTML) {
    markDragScrollable();
    renderTemplatePopup();
    renderExpenseWindow();
    lastScrollKey = viewKey;
    if (viewChanged && window.scrollY !== targetScrollY)
      window.scrollTo({ top: targetScrollY });
    return;
  }
  lastRenderSig = sig;

  // Preserve scroll (or restore this view's remembered scroll)
  // + focused field across a real re-render.
  const scrollY = targetScrollY;
  const active = document.activeElement;
  const activeId = active && active.id &&
    ($("#view").contains(active) ||
     $("#budget-slot")?.contains(active)) ? active.id : null;
  const activeForm = !activeId && active?.closest
    ? active.closest("form") : null;
  const activeFormKey = activeForm
    ? Object.entries(activeForm.dataset || {})
        .map(([k, v]) => `[data-${k.replace(/[A-Z]/g,
          (c) => "-" + c.toLowerCase())}="${v}"]`).join("")
    : null;
  const activeName = activeForm && active.name ? active.name : null;
  const activeValue = (activeId || activeName) && "value" in active
    ? active.value : null;
  const selStart = (activeId || activeName) &&
    active.selectionStart != null ? active.selectionStart : null;
  const selEnd = (activeId || activeName) &&
    active.selectionEnd != null ? active.selectionEnd : null;

  const slot = $("#budget-slot");
  if (slot) {
    slot.innerHTML = slotHtml;
    slot.classList.toggle("food-sticky-slot", !!slotHtml);
    // Publish the frozen top's real height so the grocery
    // category tabs stick BELOW it, not hidden behind it.
    if (slotHtml)
      document.documentElement.style.setProperty(
        "--food-sticky-h", slot.offsetHeight + "px");
  }
  // v221: bottom bar lives outside the sticky slot (see
  // foodInnerSwitchHtml) so position:fixed means the screen
  // bottom, not the top pane. Bind after both are in place.
  const foodBottom = $("#food-bottom-slot");
  if (foodBottom) foodBottom.innerHTML = foodBottomHtml;
  bindBudget();
  const view = $("#view");
  view.innerHTML = viewHtml;
  if (binder) binder();
  markDragScrollable();
  bindSharePanel(); // share panel + shared-workspace banner buttons
  bindInlineEdits(view);
  renderTemplatePopup();
  renderExpenseWindow();

  if (activeId || (activeFormKey && activeName)) {
    const el = activeId ? document.getElementById(activeId)
      : document.querySelector(
          `form${activeFormKey} [name="${activeName}"]`);
    if (el) {
      if (activeValue !== null && "value" in el &&
          el.value !== activeValue) el.value = activeValue;
      el.dataset.restoringFocus = "1";
      el.focus({ preventScroll: true });
      delete el.dataset.restoringFocus;
      if (selStart !== null && el.setSelectionRange) {
        try { el.setSelectionRange(selStart, selEnd); } catch (e) {}
      }
    }
  }
  lastScrollKey = viewKey;
  if (window.scrollY !== scrollY)
    window.scrollTo({ top: scrollY });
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


function groceryFreq() {
  const stats = new Map();
  for (const trip of state.history || [])
    for (const i of trip.items || []) {
      const key = String(i.name || "").trim().toLowerCase();
      if (!key) continue;
      const s = stats.get(key) || { name: i.name, count: 0, last: 0,
        emoji: i.emoji || "🛒", category: i.category || "other",
        unit: i.unit || "pcs", price: i.price ?? "" };
      s.count++; s.last = Math.max(s.last, Number(trip.date) || 0);
      stats.set(key, s);
    }
  return stats;
}
function productRowHtml(prod, freq) {
  const onList = onListItem(prod);
  return `<div class="row grocery-box">
    <button type="button" class="row-tap" data-add-preset="${esc(prod.id)}"
            aria-label="Add ${esc(prod.name)} to Shop">
      <span class="emoji">${esc(prod.emoji || "🛒")}</span>
      <span class="main"><span class="name">${esc(prod.name)}</span>
        <span class="meta">per ${esc(prod.unit || "pcs")} ·
          <span data-inline="products:${esc(prod.id)}:price:price">${
            Number(prod.price) > 0 ? money(prod.price) : "+ price"}</span>
          ${freq ? ` · bought ×${freq.count}` : ""}
          ${prod.shop ? " · " + esc(prod.shop) : ""}
          ${onList ? ` · <strong>in Shop × ${esc(onList.quantity)}</strong>` : ""}
        </span></span>
    </button>
    ${onList ? `<div class="stepper">
      <button type="button" data-preset-dec="${esc(prod.id)}" aria-label="Less">−</button>
      <span class="qty" data-inline="items:${esc(onList.id)}:quantity:number">${esc(onList.quantity)}</span>
      <button type="button" data-preset-inc="${esc(prod.id)}" aria-label="More">+</button>
    </div>` : `<button type="button" class="icon-btn add-btn"
      data-add-preset="${esc(prod.id)}"
      aria-label="Add ${esc(prod.name)} to Shop">＋</button>`}
  </div>`;
}
function addResultsHtml() {
  const q = state.addSearch.trim();
  const freq = groceryFreq();
  const boost = (prod) => {
    const s = freq.get(String(prod.name).trim().toLowerCase());
    return s ? Math.min(15, s.count * 3) : 0;
  };
  let html = "";
  if (q) {
    // Type -> ranked suggestions (fuzzy, frequent first), tap or
    // Enter selects. History-only names are offered too.
    const ranked = rankSuggestions(state.products, q,
      (x) => x.name, boost, 30);
    const productNames = new Set(state.products.map(
      (x) => x.name.trim().toLowerCase()));
    const histOnly = rankSuggestions(
      [...freq.values()].filter(
        (s) => !productNames.has(s.name.trim().toLowerCase())),
      q, (x) => x.name, (x) => Math.min(15, x.count * 3), 6);
    if (ranked.length || histOnly.length) {
      html += `<div class="group-title">🔎 Suggestions</div>`;
      html += `<div class="grocery-grid">` + ranked.map((prod) =>
        productRowHtml(prod,
        freq.get(prod.name.trim().toLowerCase()))).join("");
      html += histOnly.map((s) => `<div class="row grocery-box">
        <button type="button" class="row-tap"
          data-add-history="${esc(s.name)}">
          <span class="emoji">${esc(s.emoji)}</span>
          <span class="main"><span class="name">${esc(s.name)}</span>
          <span class="meta">bought before ×${s.count}</span></span>
        </button>
        <button type="button" class="icon-btn add-btn"
          data-add-history="${esc(s.name)}" aria-label="Add ${esc(s.name)}">＋</button>
      </div>`).join("") + `</div>`;
    } else {
      html += `<div class="card empty"><span class="big">🔍</span>
        No product matches “${esc(q)}”.</div>`;
    }
  } else {
    const frequent = rankSuggestions(state.products, "",
      (x) => x.name, boost, 100)
      .filter((prod) => freq.has(prod.name.trim().toLowerCase()))
      .slice(0, 8);
    if (frequent.length)
      html += `<div class="group-title">⭐ Recent</div>` +
        `<div class="grocery-grid">` +
        frequent.map((prod) => productRowHtml(prod,
          freq.get(prod.name.trim().toLowerCase()))).join("") + `</div>`;
    const visible = state.products.filter((prod) =>
      state.addCategory === "all" ||
      catKey(prod.category) === state.addCategory);
    if (!state.products.length) {
      html += `<div class="card empty"><span class="big">🥦</span>
        No products yet.<br><br>
        <button type="button" class="btn btn-primary" id="add-seed-import">
          Import essentials (${(window.SEED_PRODUCTS || []).length})</button>
        </div>`;
    } else if (!visible.length) {
      html += `<div class="card empty"><span class="big">🔍</span>
        No products in ${esc(categoryLabel(state.addCategory))}.</div>`;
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
        html += `<div class="grocery-grid">`;
        for (const prod of groups.get(cat).sort(byName))
          html += productRowHtml(prod, null);
        html += `</div>`;
      }
    }
  }
  const term = q;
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
      <div class="section-label" style="margin:0">➕ New</div>
      <label class="field">Name
        <input id="new-name" required placeholder="e.g. Coconut milk"
               value="${esc(state.newProductName)}" autocomplete="off">
      </label>
      <div class="form-row-3">
        <label class="field">Quantity
          <input id="new-qty" type="text" inputmode="decimal" data-amount-input value="1">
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
            // Auto-segregate from the name (banana -> Fruits) unless
            // a specific category tab was chosen; still editable.
            guessCategory(state.newProductName)
              ? resolveCategoryKey(guessCategory(state.newProductName))
              : (state.addCategory === "all" ? "other"
                 : state.addCategory))}</select>
        </label>
        <label class="field">Price each
          <input id="new-price" type="text" inputmode="decimal" data-amount-input placeholder="0.00 or 2.5k">
        </label>
      </div>
      <button class="btn btn-primary btn-block" type="submit">
        Save &amp; add</button>
      <button class="btn btn-ghost btn-block" type="button" id="new-cancel">
        Cancel</button>
      
    </form>`;
}

// v55: no big summary in Grocery Add. Only a compact
// need-to-buy strip (tap -> Shop), then search + categories.
// The small budget stays in the sticky top slot (render()).
function addView() {
  // v213: ONE clear input. Type an item (e.g. Cable) -> tap ＋ Add
  // or Enter: existing item goes to Shop, new name is saved and
  // added in its guessed/selected category. No second form.
  // v220: the Add item input itself is in the frozen pane
  // (groceryAddInputHtml in render's slot); only the category
  // tabs + results scroll here, tabs sticking below the pane.
  return `
    ${categoryTabsHtml(state.addCategory, "add-cat")}
    <div id="add-results">${addResultsHtml()}</div>`;
}

// v213 one-input add: exact/first match -> Shop; new name -> save
// as product (guessed category, else selected tab, else Other)
// and add to Shop. Clears the input ready for the next item.
async function addFromOneInput() {
  const search = $("#add-search");
  const term = (search ? search.value : state.addSearch).trim();
  if (!term) { if (search) search.focus(); return; }
  const exact = findProductByName(term);
  if (exact) {
    await addPreset(exact, 1);
  } else {
    const first = $("#add-results [data-add-preset], " +
      "#add-results [data-add-history]");
    const rankedFirst = first && normalizeItemName(term).length >= 3 &&
      first.textContent.toLowerCase()
        .includes(term.toLowerCase().split(" ")[0]);
    if (rankedFirst && first.dataset.addPreset) {
      const prod = state.products.find(
        (x) => x.id === first.dataset.addPreset);
      if (prod) await addPreset(prod, 1);
    } else {
      const category = guessCategory(term)
        ? resolveCategoryKey(guessCategory(term))
        : (state.addCategory === "all" ? "other"
           : state.addCategory);
      await addItem({ name: term, emoji: categoryEmoji(category),
        category, unit: "pcs", shop: "", price: "",
        quantity: 1, note: "" });
      toast(term + " saved and added to Shop");
    }
  }
  state.addSearch = "";
  state.showNewProduct = false;
  render();
  const box = $("#add-search");
  if (box) box.focus();
}

// Tap-to-add using the preset; if already on the list, quantity goes up.
async function addPreset(product, delta = 1) {
  const existing = onListItem(product);
  if (existing) {
    const qty = Math.round(((Number(existing.quantity) || 0) + delta) * 100) / 100;
    // Optimistic: show it NOW, persist after. A slow/hung write
    // must never look like a dead tap.
    if (qty <= 0) {
      state.items = state.items.filter((i) => i.id !== existing.id);
      toast(product.name + " removed from Shop"); render();
      try { await deleteDocById("items", existing.id); }
      catch (err) { console.error(err); toast("Could not remove — check connection."); render(); }
    } else {
      existing.quantity = qty;
      toast(product.name + " × " + qty + " in Shop"); render();
      try { await updateDocById("items", existing.id, { quantity: qty }); }
      catch (err) { console.error(err); toast("Could not save — check connection."); }
    }
    return;
  }
  if (delta < 0) return;
  if (DEMO_MODE) {
    await addItem({
      productId: product.id, name: product.name,
      emoji: product.emoji || "🛒", category: product.category || "other",
      quantity: 1, unit: product.unit || "pcs", shop: product.shop || "",
      price: product.price ?? "", note: ""
    });
    toast(product.name + " added to Shop");
    return;
  }
  const temp = { id: "tmp-" + uid(), productId: product.id,
    name: product.name, emoji: product.emoji || "🛒",
    category: product.category || "other", quantity: 1,
    unit: product.unit || "pcs", shop: product.shop || "",
    price: product.price ?? "", note: "", checked: false,
    createdAt: Date.now(),
    createdBy: state.user ? state.user.username : "" };
  state.items.push(temp);
  toast(product.name + " added to Shop"); render();
  try {
    const { id: _tempId, ...tempData } = temp;
    const saved = await createDoc("items", tempData);
    const row = state.items.find((i) => i.id === temp.id);
    if (row) row.id = saved.id;
  } catch (err) {
    console.error(err);
    state.items = state.items.filter((i) => i.id !== temp.id);
    toast("Could not add — check connection, then tap again.");
    render();
  }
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
  // Preset taps are handled by document delegation (bindGlobalTaps)
  // so they survive every re-render; nothing to bind here.
  $$("[data-add-history]").forEach((b) => b.onclick = async () => {
    const s = groceryFreq().get(b.dataset.addHistory.trim().toLowerCase());
    if (!s) return;
    await addItem({ name: s.name, emoji: s.emoji, category: s.category,
      quantity: 1, unit: s.unit, shop: "", price: s.price ?? "", note: "" });
    toast(s.name + " added to Shop ✓");
    render();
  });
  $$("[data-add-new]").forEach((b) => b.onclick = async () => {
    state.addSearch = b.dataset.addNew;
    await addFromOneInput();
  });
  const seed = $("#add-seed-import");
  if (seed) seed.onclick = async () => { await importSeed(); refresh(); };
}

function bindAdd() {
  $$("[data-need-buy-shop]").forEach((b) => b.onclick = () => {
    state.tab = "shop"; render();
  });
  const search = $("#add-search");
  search.addEventListener("keydown", async (e) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    await addFromOneInput();
  });
  const addBtn = $("#add-input-btn");
  if (addBtn) addBtn.onclick = () => addFromOneInput();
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
    // Category follows the name (auto-segregation) until the user
    // picks a category themselves.
    const catSelect = $("#new-category");
    catSelect.addEventListener("change", () =>
      catSelect.dataset.touched = "1");
    $("#new-name").addEventListener("input", (e) => {
      if (catSelect.dataset.touched) return;
      const guessed = guessCategory(e.target.value);
      if (guessed) catSelect.value = resolveCategoryKey(guessed);
    });
    $("#new-cancel").onclick = () => { state.showNewProduct = false; render(); };
    newForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      const name = $("#new-name").value.trim();
      if (!name) return;
      let category = $("#new-category").value;
      if (!$("#new-category").dataset.touched &&
          isAutoSegregatable(category) && guessCategory(name))
        category = resolveCategoryKey(guessCategory(name));
      const data = {
        name,
        emoji: $("#new-emoji").value.trim() || categoryEmoji(category),
        category,
        unit: $("#new-unit").value,
        shop: "",
        price: $("#new-price").value === "" ? "" : (parseAmountInput($("#new-price").value) || ""),
        quantity: Math.max(0, parseAmountInput($("#new-qty").value) || 1)
      };
      try {
        // addItem saves it to the Products catalogue (or reuses the
        // existing preset) and puts it on the list.
        const existing = findProductByName(name);
        if (existing && onListItem(existing)) {
          await addPreset(existing, data.quantity);
        } else {
          await addItem({ ...data, note: "" });
          toast(name + " saved and added to Shop");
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
  // Auto-segregate: a preset's specific category wins; otherwise a
  // Produce/blank/Other category is sorted by name (banana -> Fruits).
  const guessed = guessCategory(data.name);
  let category = data.category;
  if (product && !isAutoSegregatable(product.category)) {
    category = product.category;
  } else if (isAutoSegregatable(category) && guessed) {
    category = resolveCategoryKey(guessed);
  } else if (product && isAutoSegregatable(category) &&
             !isAutoSegregatable(product.category)) {
    category = product.category;
  }
  if (!product) {
    product = await createDoc("products", {
      name: data.name, emoji: data.emoji, category,
      unit: data.unit, shop: data.shop || "",
      price: data.price ?? "", boughtCount: 0
    });
  } else if (isAutoSegregatable(product.category) &&
             !isAutoSegregatable(category)) {
    product.category = category;
    await updateDocById("products", product.id, { category });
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
    if (isAutoSegregatable(existing.category) &&
        !isAutoSegregatable(category))
      patch.category = category;
    if (!existing.productId) patch.productId = product.id;
    await updateDocById("items", existing.id, patch);
    return { ...existing, ...patch };
  }
  return createDoc("items", {
    productId: product.id, name: data.name, emoji: data.emoji,
    category, quantity: data.quantity, unit: data.unit,
    shop: data.shop || "", price: data.price ?? "", note: data.note || "",
    checked: false, createdAt: Date.now(),
    createdBy: state.user ? state.user.username : ""
  });
}

// ---------- List tab ----------
function listView() {
  if (!state.items.length) {
    return `<h2>📝 List</h2>` + `
      <div class="card empty"><span class="big">🧺</span>
        Empty.</div>`;
  }
  const groups = new Map();
  for (const item of state.items) {
    const key = (item.shop || "").trim() || "Any shop";
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(item);
  }
  const total = state.items.reduce((sum, i) => sum + itemTotal(i), 0);
  const priced = state.items.some((i) => Number(i.price) > 0);

  let html = `<h2>📝 List</h2>`;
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
        <label class="field">Note
          <input name="note" value="${esc(i.note || "")}" placeholder="e.g. low fat"></label>
        ${autoSaveHintHtml}
        <div class="confirm-actions">
          <button type="button" class="btn btn-primary" data-details-cancel>Done</button>
        </div>
      </form>` : ""}`;
    }
  }
  if (priced) {
    html += `<div class="total-bar"><span>Estimated total</span>
      <span class="amount">${money(total)}</span></div>`;
  }
  html += ``;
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
  void step; // inc/dec/edit/remove: document delegation (bindGlobalTaps)
  $$("[data-item-details]").forEach((form) => {
    const get = (n) => form.querySelector(`[name="${n}"]`).value;
    const flush = bindAutoSaveForm(form, () => ({
        category: get("category"), unit: get("unit"),
        shop: get("shop").trim(), note: get("note").trim(),
        emoji: get("emoji").trim() || categoryEmoji(get("category"))
      }), async (patch) => {
        const before = captureUndoPatch(
          { docs: { items: [form.dataset.itemDetails] } });
        await updateDocById("items", form.dataset.itemDetails, patch);
        pushUndoEntry("Grocery item edit", before);
      });
    form.querySelector("[data-details-cancel]").onclick = async () => {
      await flush();
      state.expandedItemId = null; render();
    };
  });
  // (remove: document delegation)
}

// ---------- Shop tab ----------
function shopView() {
  if (!state.items.length) {
    return `
      <div class="card empty"><span class="big">🛒</span>
        Nothing.</div>`;
  }
  const done = state.items.filter((i) => i.checked);
  const pct = Math.round(done.length / state.items.length * 100);
  const basket = done.reduce((sum, i) => sum + itemTotal(i), 0);

  // Group under category headings, in a sensible shop order.
  const groups = new Map();
  for (const item of state.items) {
    const key = catKey(item.category);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(item);
  }
  const orderedCats = [...categoryKeys().filter((c) => groups.has(c)),
                       ...[...groups.keys()].filter((c) => !categoryKeys().includes(c))];

  let html = `
    <div class="card">
      <p class="progress-text">${done.length}/${state.items.length} · ${pct}%</p>
      <div class="progress-wrap"><div class="progress-bar" style="width:${pct}%"></div></div>
      ${undoStack.length ? `<button type="button" class="btn btn-small btn-ghost" data-shop-undo>↩ Undo</button>` : ""}
      ${basket > 0 ? `` : ""}
    </div>`;

  for (const cat of orderedCats) {
    const items = groups.get(cat).sort((a, b) =>
      Number(a.checked) - Number(b.checked) || byName(a, b));
    const catDone = items.filter((i) => i.checked).length;
    html += groupTitleHtml(cat,
      ` <span class="group-count">${catDone}/${items.length}</span>`);
    html += `<div class="grocery-grid">`;
    for (const i of items) {
      html += `
      <div class="row shop-row grocery-box ${i.checked ? "done" : ""}" data-toggle="${esc(i.id)}"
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
        <button type="button" class="shop-delete" data-shop-delete="${esc(i.id)}"
          aria-label="Delete ${esc(i.name)}" title="Delete item">🗑️</button>
      </div>`;
    }
    html += `</div>`;
  }

  html += `
    <button id="finish-shopping" class="btn btn-primary btn-block" type="button"
      ${done.length ? "" : "disabled"}>
      Finish (${done.length} item${done.length === 1 ? "" : "s"})
    </button>
    `;
  return html;
}

function bindShop() {
  // Check-off + Finish: document delegation (bindGlobalTaps), so a
  // live re-render can never leave the Shop rows dead.
}
async function toggleShopItem(id) {
  const item = state.items.find((i) => i.id === id);
  if (!item) return;
  item.checked = !item.checked; // optimistic, persist after
  render();
  try { await updateDocById("items", id, { checked: item.checked }); }
  catch (err) {
    console.error(err);
    item.checked = !item.checked;
    toast("Could not save — check connection.");
    render();
  }
}

async function deleteShopItem(id) {
  const item = state.items.find((i) => i.id === id);
  if (!item) return;
  if (!await confirmDialog(`Delete ${item.name} from Shop?`, "Delete")) return;
  const before = captureUndoPatch({ docs: { items: [id] } });
  state.items = state.items.filter((i) => i.id !== id);
  pushUndoEntry("Delete grocery item — " + item.name, before);
  toast(item.name + " deleted · ↩ Undo restores");
  render();
  try { await deleteDocById("items", id); }
  catch (err) {
    console.error(err);
    if (!state.items.some((i) => i.id === id)) state.items.push(item);
    toast("Could not delete — check connection.");
    render();
  }
}

async function finishShopping() {
  if (!guardFoodMonthOpen(currentMonthKey())) return;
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
    title: "Finish",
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
    const n = parseAmountInput(entered);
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

  const poolBefore = foodPoolStatus();
  const remainingAfter = poolBefore.budget
    ? poolBefore.budget - poolBefore.spent - total : null;
  try {
    if (DEMO_MODE) {
      state.history.unshift({ id: uid(), ...trip });
      state.items = state.items.filter((i) => !i.checked);
      for (const i of bought) bumpBoughtCount(i, false);
      demoStore.save();
    } else {
      // v231 optimistic: show trip + clear checked NOW; the
      // journal guarantees delivery. Before, a hung batch
      // showed "Could not finish" while journal entries were
      // still pending, so entries looked lost / were re-entered.
      const tripId = uid();
      state.history.unshift({ id: tripId, ...trip });
      state.items = state.items.filter((i) => !i.checked);
      const { writeBatch, increment } = fb.fsMod;
      const batch = writeBatch(fb.db);
      batch.set(docRef("history", tripId), trip);
      for (const i of done) batch.delete(docRef("items", i.id));
      // v232: boughtCount increment OUTSIDE the atomic batch —
      // one missing product doc rejected the WHOLE batch, so
      // the trip (cable/chicken/bread) never recorded. It is
      // best-effort only, after the trip itself is sent.
      // v235: boughtCount increment writes REMOVED (one
      // write per item per trip, pure quota burn).
      void bought; void increment;
      // v233: await the commit (journal verifies on server
      // read-back). Toast below says Saved only when this
      // actually landed; otherwise Syncing, entry kept safe.
      try { await batch.commit(); }
      catch (err) {
        console.warn("finish shopping sync", err);
        toast("🛒 Syncing… not confirmed on server yet — " +
          "kept safe, do not re-enter.");
        void journalReplay(false);
        state.tab = "history";
        state.foodMonth = null;
        render();
        return;
      }
    }
    if (remainingAfter != null) {
      toast(remainingAfter >= 0
        ? `Saved 🎉 Groceries & Dine Out budget: ${money(remainingAfter)} remaining`
        : `Saved 🎉 Groceries & Dine Out budget: ${money(-remainingAfter)} over budget`);
    } else {
      toast("Shopping saved to History 🎉 recorded in Money");
    }
    state.tab = "history";
    state.foodMonth = null; // trip is in the current month
    render();
  } catch (err) {
    console.error(err);
    toast("Saved on this device — will sync automatically.");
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

  return `<h2>🥦 Products</h2>
    
    <form id="product-form" class="card form-grid">
      <div class="section-label" style="margin:0">➕ New</div>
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
        <label class="field">Usual shop
          <input id="prod-shop"></label>
      </div>
      <label class="field">Usual price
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
        Import essentials (${(window.SEED_PRODUCTS || []).length})
      </button>
    </div>

    ${visible.length === 0 ? `<div class="card empty">
      <span class="big">🥦</span>No products match.</div>` : ""}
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
                    aria-label="Add to list" title="Add to list">＋</button>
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
            <label class="field">Usual shop
              <input name="shop" value="${esc(p.shop || "")}"></label>
            <label class="field">Emoji
              <input name="emoji" maxlength="4" value="${esc(p.emoji || "")}"></label>
          </div>
          ${autoSaveHintHtml}
          <div class="confirm-actions">
            <button type="button" class="btn btn-primary" data-details-cancel>Done</button>
          </div>
        </form>` : ""}`;
      }).join("")).join("")}`;
}

function bindProducts() {
  // Category follows the name (auto-segregation) until the user
  // picks a category themselves.
  const prodCat = $("#prod-category");
  prodCat.addEventListener("change", () => prodCat.dataset.touched = "1");
  $("#prod-name").addEventListener("input", (e) => {
    if (prodCat.dataset.touched) return;
    const guessed = guessCategory(e.target.value);
    if (guessed) prodCat.value = resolveCategoryKey(guessed);
  });
  $("#product-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    let category = $("#prod-category").value;
    const prodName = $("#prod-name").value.trim();
    if (!$("#prod-category").dataset.touched &&
        isAutoSegregatable(category) && guessCategory(prodName))
      category = resolveCategoryKey(guessCategory(prodName));
    const data = {
      name: prodName,
      emoji: $("#prod-emoji").value.trim() || categoryEmoji(category),
      unit: $("#prod-unit").value,
      category,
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
    const get = (n) => form.querySelector(`[name="${n}"]`).value;
    const flush = bindAutoSaveForm(form, () => ({
        category: get("category"), unit: get("unit"),
        shop: get("shop").trim(),
        emoji: get("emoji").trim() || categoryEmoji(get("category"))
      }), async (patch) => {
        const before = captureUndoPatch(
          { docs: { products: [form.dataset.productDetails] } });
        await updateDocById("products", form.dataset.productDetails, patch);
        pushUndoEntry("Product edit", before);
      });
    form.querySelector("[data-details-cancel]").onclick = async () => {
      await flush();
      state.expandedProductId = null; render();
    };
  });
  $$("[data-del-prod]").forEach((b) => b.onclick = async () => {
    const p = state.products.find((x) => x.id === b.dataset.delProd);
    if (p && await confirmDialog(
      `Delete product “${p.name}”? Items already on the list stay.`, "Delete")) {
      try {
        await deleteDocById("products", p.id);
        toast(p.name + " deleted");
      } catch (err) { toastExactError("Delete failed:", err); }
    }
  });
}

// v224 catalogue dedupe: older random-id seed imports plus the
// deterministic seed_<name> restore left duplicate rows for the
// same item (All 968 vs 767 seed + customs). Display/restore use
// one canonical row per normalized name. Custom items with their
// own names are always kept; among duplicates the row carrying
// family edits (price/shop/bought count, non-seed id) wins, so
// no custom data is hidden. Server docs are not deleted (rules
// block product deletes); this is display + restore dedupe.
function dedupeProducts(list) {
  const score = (p) =>
    (Number(p.price) > 0 ? 4 : 0) +
    (String(p.shop || "").trim() ? 2 : 0) +
    (Number(p.boughtCount) > 0 ? 2 : 0) +
    (!String(p.id || "").startsWith("seed_") ? 3 : 0) +
    (String(p.id || "").startsWith("seed_") ? 1 : 0);
  const byKey = new Map();
  for (const prod of list || []) {
    const key = normalizeItemName(prod.name);
    if (!key) continue;
    const prev = byKey.get(key);
    if (!prev || score(prod) > score(prev) ||
        (score(prod) === score(prev) &&
         (Number(prod.updatedAt) || 0) > (Number(prev.updatedAt) || 0)))
      byKey.set(key, prod);
  }
  return [...byKey.values()].sort(byName);
}

// Seed items missing from the catalogue, by normalized name, so
// existing products (and the family's edits/prices) are untouched.
function missingSeedProducts(minSeedVersion = 0) {
  const existing = new Set(state.products.map(
    (p) => normalizeItemName(p.name)));
  // Honour renamed categories (Vegetables -> "Veg") on import.
  // Auto-merge passes the family's previous seed version, so only
  // items introduced after it are added: an older item the family
  // deleted is never brought back by an update.
  return (window.SEED_PRODUCTS || [])
    .filter((p) => (Number(p.seedVersion) || 1) > minSeedVersion)
    .filter((p) => !existing.has(normalizeItemName(p.name)))
    .map((p) => ({ ...p, category: resolveCategoryKey(p.category) }));
}

// Add missing seed items; optionally stamp the seed version so the
// auto-merge never re-adds items the family later deletes. The
// marker is a hidden doc in the products collection — members may
// write products under the current rules, so no rules change and
// no family-doc field is needed.
async function addMissingSeed(markVersion, minSeedVersion = 0) {
  const fresh = missingSeedProducts(minSeedVersion);
  if (DEMO_MODE) {
    for (const p of fresh)
      state.products.push({ id: uid(), shop: "", price: "",
                            boughtCount: 0, ...p });
    if (markVersion) state.seedVersion = SEED_VERSION;
    demoStore.save();
    return fresh.length;
  }
  if (!state.familyId || !state.members.includes(state.user?.uid))
    throw Object.assign(new Error("not-a-member"),
      { code: "not-a-member" });
  // Products only — every write here is member-allowed, so an
  // invited editor can import. No family-doc/budget/money writes
  // in this path (those are owner-only and used to poison batches
  // in older builds when combined). Chunked under batch limits;
  // the version marker is best-effort AFTER items land, so a
  // marker hiccup can never fail the whole import.
  // v215 deterministic restore: sanitized stable IDs, small
  // batches, no undefined fields (Firestore rejects a whole
  // batch for one undefined value), per-doc fallback if a
  // batch fails, and optimistic local rows so the catalogue
  // is complete immediately while the snapshot catches up.
  const seedDoc = (p) => ({
    id: "seed_" + normalizeItemName(p.name)
      .replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, ""),
    data: { shop: "", price: "", boughtCount: 0, ...p,
      updatedAt: Date.now(),
      updatedBy: state.user.username || state.user.email ||
        state.user.uid || "" }
  });
  const docs = fresh.map(seedDoc);
  for (let i = 0; i < docs.length; i += 100) {
    const chunk = docs.slice(i, i + 100);
    try {
      const batch = fb.fsMod.writeBatch(fb.db);
      for (const d of chunk)
        batch.set(docRef("products", d.id), d.data);
      await batch.commit();
    } catch (batchErr) {
      // v235: NO per-doc fallback storm on failure/quota.
      noteQuotaError(batchErr);
      throw batchErr;
    }
    for (const d of chunk)
      if (!state.products.some((x) => x.id === d.id ||
          normalizeItemName(x.name) ===
            normalizeItemName(d.data.name)))
        state.products.push({ id: d.id, ...d.data });
    state.products.sort(byName);
  }
  if (markVersion) {
    try {
      await fb.fsMod.setDoc(docRef("products", SEED_MARKER_ID),
        { seedVersion: SEED_VERSION, hidden: true });
      state.seedVersion = SEED_VERSION;
    } catch (e) {
      console.warn("seed marker", e);
      toastExactError("Catalogue marker failed:", e);
    }
  }
  return fresh.length;
}

let seedMerging = false;
let seedMergeAttempted = false;
let seedRetryAt = 0;

// v217 catalogue restore — audit of 551 -> 301 shrink:
//  * the old broken check only fired when a WHOLE category was 0,
//    so a catalogue missing hundreds of items (but >=1 per
//    category) never restored;
//  * seedMergeAttempted latched true after one "successful" run
//    even if the server snapshot then showed items still missing;
//  * merge could run off a partial CACHE snapshot;
//  * stale journaled/undo product deletes could replay.
// Now: on every SERVER products snapshot, any missing seed item
// (767 total, Electronics 48 incl. Cable) is restored with
// deterministic ids, retrying until the snapshot shows none
// missing. Custom items are untouched; existing seed rows keep
// the family's price/shop edits (matched by normalized name).
let seedMergeDone235 = false;
async function maybeMergeSeed() {
  if (seedMergeDone235 || quotaBlocked()) return; // v235 once
  if (!state.user || !state.familyDocLoaded || !state.productsLoaded)
    return;
  if (!DEMO_MODE && !state.members.includes(state.user.uid)) return;
  if (!DEMO_MODE && !state.productsFromServer) return;
  if (seedMerging || Date.now() < seedRetryAt) return;
  const missing = missingSeedProducts(0);
  if (!missing.length) {
    if (state.seedVersion < SEED_VERSION && !DEMO_MODE) {
      seedMerging = true;
      try { await addMissingSeed(true, 0); }
      catch (e) {
        console.warn("seed marker", e);
        toastExactError("Catalogue restore failed:", e);
      }
      finally { seedMerging = false; }
    }
    return;
  }
  seedMerging = true;
  seedMergeAttempted = true;
  try {
    const hadCatalogue = state.products.length > 0;
    const added = await addMissingSeed(true, 0);
    if (added > 0) {
      toast(hadCatalogue
        ? added + " catalogue items restored 🛒"
        : "Daily essentials catalogue ready (" + added + " items)");
      render();
    }
    seedMergeDone235 = true; // v235: no 5s retry loop
    saveProductsCache(state.familyId);
  } catch (err) {
    console.error("maybeMergeSeed", err);
    toastExactError("Catalogue restore failed:", err);
    seedMergeDone235 = true; // v235: stop, quota/error shown
  } finally {
    seedMerging = false;
    seedMergeAttempted = false;
  }
}

async function importSeed() {
  if (!DEMO_MODE && !state.productsLoaded) {
    toast("Still loading products — wait a second, then import.");
    return;
  }
  try {
    const added = await addMissingSeed(true);
    toast(added > 0
      ? added + " daily essentials imported ✓"
      : "Daily essentials are already here ✓ nothing to add");
    render();
  } catch (err) {
    console.error(err);
    toast(err.code === "not-a-member"
      ? "Import failed: you are not in this workspace yet — " +
        "tap 👥 and join with the invite code first."
      : err.code === "permission-denied"
        ? "Import failed: permission denied — tap 👥 to check " +
          "you joined the shared workspace, then ↻ Refresh."
        : "Import failed: " + exactErr(err));
  }
}

// ---------- History tab ----------
function historyView() {
  const ym = selectedFoodMonth();
  const trips = state.history.filter((t) => inMonth(t.date, ym));
  const monthTotal = trips.reduce((sum, t) =>
    sum + (Number(t.total) || 0), 0);
  const head = foodHistoryChartHtml() +
    `` +
    `<div class="total-bar"><span>🛒 Groceries ` +
    `(${trips.length} trip${trips.length === 1 ? "" : "s"})</span>` +
    `<span class="amount">${money(monthTotal)}</span></div>`;
  if (!trips.length) {
    return head + `
      <div class="card empty"><span class="big">🧾</span>
        No trips.</div>`;
  }
  return head + trips.map((trip) => {
      const d = new Date(trip.date);
      const label = d.toLocaleDateString(undefined,
        { weekday: "short", day: "numeric", month: "short", year: "numeric" }) +
        " · " + d.toLocaleTimeString(undefined,
          { hour: "numeric", minute: "2-digit" });
      const expanded = state.expandedTripId === trip.id;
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
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button type="button" class="btn btn-small" data-buy-again="${esc(trip.id)}">
            🔁 Again</button>
          <button type="button" class="btn btn-small btn-ghost" data-edit-trip="${esc(trip.id)}">
            ✏️ Edit</button>
          <button type="button" class="btn btn-small btn-ghost" data-del-trip="${esc(trip.id)}">
            Delete trip</button>
        </div>
        ${expanded ? `
        <form class="details-form" data-trip-details="${esc(trip.id)}"
              style="margin-top:10px">
          <div class="form-row">
            <label class="field">Date
              <input name="date" type="date"
                value="${esc(dateInputValue(trip.date))}"></label>
            <label class="field">Total paid
              <input name="total" type="number" min="0" step="any"
                inputmode="decimal" value="${esc(trip.total ?? "")}"></label>
          </div>
          
          <div class="confirm-actions">
            <button type="button" class="btn btn-primary" data-trip-cancel>Done</button>
          </div>
        </form>` : ""}
      </div>`;
    }).join("");
}

function bindHistory() {
  // (buy again: document delegation)
  $$("[data-edit-trip]").forEach((b) => b.onclick = () => {
    state.expandedTripId = state.expandedTripId === b.dataset.editTrip
      ? null : b.dataset.editTrip;
    render();
  });
  $$("[data-trip-details]").forEach((form) => {
    const trip = state.history.find(
      (t) => t.id === form.dataset.tripDetails);
    if (!trip) return;
    const flush = bindAutoSaveForm(form, () => {
        const dateVal = form.querySelector('[name="date"]').value;
        const total = Number(form.querySelector('[name="total"]').value);
        return { date: dateVal
            ? new Date(dateVal + "T12:00:00").getTime() : trip.date,
          total: Number.isFinite(total) && total >= 0
            ? Math.round(total * 100) / 100 : trip.total };
      }, async (patch) => {
        if (!guardFoodMonthOpen(monthKeyOf(trip.date)) ||
            !guardFoodMonthOpen(monthKeyOf(patch.date)))
          throw new Error("Groceries & Dine Out month frozen");
        const before = captureUndoPatch(
          { docs: { history: [trip.id] } });
        await updateDocById("history", trip.id, patch);
        pushUndoEntry("Trip edit — Money month updated", before);
      });
    form.querySelector("[data-trip-cancel]").onclick = async () => {
      await flush();
      const t2 = state.history.find((t) => t.id === trip.id);
      state.expandedTripId = null;
      if (t2) state.foodMonth =
        monthKeyOf(t2.date) === currentMonthKey()
          ? null : monthKeyOf(t2.date);
      render();
    };
  });
  $$("[data-del-trip]").forEach((b) => b.onclick = async () => {
    const trip = state.history.find((t) => t.id === b.dataset.delTrip);
    if (trip && !guardFoodMonthOpen(monthKeyOf(trip.date))) return;
    if (await confirmDialog(
      `Delete this trip (${money(trip?.total || 0)}) from ` +
      `${monthLabel(monthKeyOf(trip?.date || Date.now()))} History? ` +
      "That month's Money total will reduce.", "Delete")) {
      await deleteDocById("history", b.dataset.delTrip);
      toast("Trip deleted");
    }
  });
}


// ---------- Dine Out (top-level section) ----------
// Eating out is recorded with what/where + amount, and counts into
// the same monthly budget as groceries.
function dineoutView() {
  const ym = selectedFoodMonth();
  const { dineout: monthTotal } = foodBreakdown(ym);
  const today = new Date();
  const todayStr = dateInputValue(today.getTime());
  // Default new entries into the viewed month (backdating a past
  // month is one tap); current month defaults to today.
  const defaultDate = ym === currentMonthKey()
    ? todayStr : ym + "-15";
  const sorted = [...state.dineout].sort((a, b) => (b.date || 0) - (a.date || 0));
  const thisMonth = sorted.filter((e) => inMonth(e.date, ym));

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
        <label class="field">Note
          <input name="note" value="${esc(e.note || "")}"
                 placeholder="e.g. family dinner"></label>
      </div>
      ${autoSaveHintHtml}
      <div class="confirm-actions">
        <button type="button" class="btn btn-primary" data-details-cancel>Done</button>
      </div>
    </form>` : ""}`;
  };

  return `
    <form id="dineout-form" class="card form-grid">
      <div class="section-label" style="margin:0">🍽️ Add</div>
      <label class="field">Place
        <input id="dineout-name" required autocomplete="off"
               placeholder="Place"></label>
      <div id="dineout-suggest"></div>
      <div class="form-row">
        <label class="field">Amount
          <input id="dineout-amount" type="text"
                 inputmode="decimal" data-amount-input required
                 placeholder="0.00 or 1.5k"></label>
        <label class="field">Date
          <input id="dineout-date" type="date" value="${defaultDate}"></label>
      </div>
      <div class="quick-amounts" aria-label="Quick amounts">
        ${[20, 50, 100, 200].map((v) => `<button type="button"
          class="btn btn-small btn-ghost" data-quick-amount="${v}">${v}</button>`).join("")}
      </div>
      <label class="field">Note
        <input id="dineout-note" placeholder="e.g. with family"></label>
      <button class="btn btn-primary btn-block" type="submit">
        Add</button>
      
    </form>
    <div class="total-bar"><span>🍽️ Dine Out</span>
      <span class="amount">${money(monthTotal)}</span></div>
    ${!thisMonth.length ? `<div class="card empty" style="margin-top:14px">
      <span class="big">🍽️</span>No entries.</div>` : ""}
    ${thisMonth.length ? `<div class="group-title">${esc(monthLabel(ym))}</div>` +
      thisMonth.map(entryHtml).join("") : ""}`;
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
  if (!guardFoodMonthOpen(monthKeyOf(entry.date))) return null;
  return createDoc("dineout", entry);
}

function bindDineout() {
  const nameEl = $("#dineout-name"), amtEl = $("#dineout-amount"),
        sugBox = $("#dineout-suggest");
  const dineSuggestions = () => {
    const byNameMap = new Map();
    for (const e of [...state.dineout].sort((a, b) => (b.date || 0) - (a.date || 0))) {
      const key = String(e.name || "").trim().toLowerCase();
      if (!key) continue;
      const s = byNameMap.get(key) ||
        { name: e.name, amount: e.amount, count: 0, last: e.date || 0 };
      s.count++; byNameMap.set(key, s);
    }
    return rankSuggestions([...byNameMap.values()], nameEl?.value || "",
      (x) => x.name, (x) => Math.min(15, x.count * 3), 6);
  };
  const paintDineSuggest = () => {
    if (!sugBox) return;
    const items = nameEl.value.trim() ? dineSuggestions() : [];
    sugBox.innerHTML = suggestHtml(items,
      (it) => `data-dine-suggest="${esc(it.name)}" data-dine-amount="${esc(it.amount)}"`,
      (it) => "🍽️ " + it.name,
      (it) => `×${it.count} · last ${money(it.amount)}`);
    $$("[data-dine-suggest]", sugBox).forEach((b) => b.onclick = () => {
      nameEl.value = b.dataset.dineSuggest;
      if (!amtEl.value) amtEl.value = b.dataset.dineAmount;
      sugBox.innerHTML = "";
      amtEl.focus(); amtEl.select?.();
    });
  };
  if (nameEl) {
    nameEl.addEventListener("input", paintDineSuggest);
    nameEl.addEventListener("keydown", (e) => {
      if (e.key !== "Enter") return;
      const first = sugBox?.querySelector("[data-dine-suggest]");
      if (first && nameEl.value.trim().toLowerCase() !==
          first.dataset.dineSuggest.trim().toLowerCase()) {
        e.preventDefault(); first.click();
      }
    });
  }
  $$("[data-quick-amount]").forEach((b) => b.onclick = () => {
    amtEl.value = b.dataset.quickAmount; amtEl.focus();
  });
  const form = $("#dineout-form");
  if (form) form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const name = $("#dineout-name").value.trim();
    const amount = parseAmountInput($("#dineout-amount").value);
    if (!name) { toast("What / where is required"); return; }
    if (!Number.isFinite(amount) || amount <= 0) {
      toast("Please enter the amount paid"); return;
    }
    const dateVal = $("#dineout-date").value;
    const date = dateVal
      ? new Date(dateVal + "T12:00:00").getTime() : Date.now();
    const poolBefore = foodPoolStatus(monthKeyOf(date));
    try {
      await addDineout({ name, amount, date,
                         note: $("#dineout-note").value });
      state.foodMonth = monthKeyOf(date) === currentMonthKey()
        ? null : monthKeyOf(date);
      toast(poolBefore.budget
        ? `Dine out recorded 🍽️ Groceries & Dine Out budget: ${
            poolBefore.remaining - amount >= 0
              ? money(poolBefore.remaining - amount) + " remaining"
              : money(amount - poolBefore.remaining) + " over budget"}`
        : "Dine out recorded 🍽️ in Money");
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
    const get = (n) => form.querySelector(`[name="${n}"]`).value;
    const flush = bindAutoSaveForm(form, () => {
        const dateVal = get("date");
        const cur = state.dineout.find(
          (x) => x.id === form.dataset.dineoutDetails);
        return { note: get("note").trim(),
          date: dateVal ? new Date(dateVal + "T12:00:00").getTime()
                        : (cur?.date || Date.now()) };
      }, async (patch) => {
        const curE = state.dineout.find(
          (x) => x.id === form.dataset.dineoutDetails);
        if ((curE && !guardFoodMonthOpen(monthKeyOf(curE.date))) ||
            !guardFoodMonthOpen(monthKeyOf(patch.date)))
          throw new Error("Groceries & Dine Out month frozen");
        const before = captureUndoPatch(
          { docs: { dineout: [form.dataset.dineoutDetails] } });
        await updateDocById("dineout", form.dataset.dineoutDetails, patch);
        pushUndoEntry("Dine-out edit — Money month updated", before);
      });
    form.querySelector("[data-details-cancel]").onclick = async () => {
      await flush();
      const e2 = state.dineout.find(
        (x) => x.id === form.dataset.dineoutDetails);
      state.expandedDineoutId = null;
      if (e2) state.foodMonth =
        monthKeyOf(e2.date) === currentMonthKey()
          ? null : monthKeyOf(e2.date);
      render();
    };
  });
  $$("[data-del-dineout]").forEach((b) => b.onclick = async () => {
    const e = state.dineout.find((x) => x.id === b.dataset.delDineout);
    if (e && !guardFoodMonthOpen(monthKeyOf(e.date))) return;
    if (e && await confirmDialog(
      `Delete dine-out entry “${e.name}” (${money(e.amount)})?`, "Delete")) {
      await deleteDocById("dineout", e.id);
      toast("Entry deleted");
    }
  });
}


// ---------- Petrol (top-level section, owner only) ----------
// Linked to Money Transportation -> Petrol (sheet row 69):
// budget/actual/balance come from the Money plan row, and each
// petrol record is a dated Money entry on row 69, so Money
// Petrol actual + Transportation subtotal + End Balance move
// live. Owner-only like Money (entries live in the owner-only
// money collection; editors see Food only). Same month
// freeze/confirm procedure as Money.
const PETROL_ROW = 69;
const selectedPetrolMonth = () => state.petrolMonth || currentMonthKey();
function petrolEntries(ym) {
  return state.money
    .filter((e) => inMonth(e.date, ym) && e.type === "expense" &&
      !e.customKey && (e.row === PETROL_ROW ||
        (e.group === "transportation" && e.sub === "Petrol")))
    .sort((a, b) => (b.date || 0) - (a.date || 0));
}
function petrolStatus(ym) {
  const comp = computePlanRows(ym, null).comp[PETROL_ROW] ||
    { budget: 0, actual: 0 };
  const entries = petrolEntries(ym);
  const litres = entries.reduce((t, e) =>
    t + (Number(e.litres) || 0), 0);
  const recorded = entries.reduce((t, e) =>
    t + (Number(e.amountSar ?? e.amount) || 0), 0);
  return { budget: comp.budget || 0, actual: comp.actual || 0,
    balance: round2((comp.budget || 0) - (comp.actual || 0)),
    entries, litres: Math.round(litres * 100) / 100,
    fills: entries.length, recorded: round2(recorded),
    avgPrice: litres > 0 ? round2(recorded / litres) : null };
}
async function addPetrolEntry({ amount, date, litres, station, note }) {
  const ym = monthKeyOf(Number(date) || Date.now());
  if (!guardMonthOpen(ym)) return null;
  const amt = round2(amount);
  if (!(amt > 0)) { toast("Please enter the petrol amount"); return null; }
  const entry = {
    type: "expense", group: "transportation", sub: "Petrol",
    row: PETROL_ROW, direction: "",
    amount: amt, amountSar: amt, currency: "SAR",
    amountOriginal: amt, rateUsed: null,
    date: Number(date) || Date.now(),
    litres: Number(litres) > 0 ? Math.round(Number(litres) * 100) / 100 : null,
    station: String(station || "").trim(),
    note: String(note || "").trim(),
    petrol: true,
    addedBy: state.user ? state.user.username : "",
    createdAt: Date.now()
  };
  const { doc: saved } = createDocOptimistic("money", entry);
  pushUndoEntry(`Petrol record — ${money(amt)} (${planLabel(ym)})`,
    { docs: { money: { [saved.id]: null } } });
  toast(`⛽ Petrol ${money(amt)} recorded — Money Petrol updated ✓`);
  render();
  return saved;
}
function petrolMonthSelectorHtml() {
  const ym = selectedPetrolMonth(), cur = currentMonthKey();
  const months = availableMoneyMonths()
    .filter((k) => /^\d{4}-\d{2}$/.test(k));
  return `<div class="food-month-bar">
    <button type="button" class="month-arrow"
      data-petrol-month="-1" aria-label="Previous month">‹</button>
    ${monthPickerHtml("petrol", months, ym, monthLabel)}
    <button type="button" class="month-arrow"
      data-petrol-month="1" aria-label="Next month">›</button>
    ${ym !== cur ? `<button type="button" class="month-today"
      data-petrol-month="0" title="Back to current month">📍 Now</button>` : ""}
  </div>`;
}
function petrolFreezeBarHtml(ym) {
  return monthFreezeInfo(ym).frozen
    ? `<div class="card freeze-bar freeze-status">🔒 Frozen · Unfreeze in Money</div>` : "";
}
function petrolHistoryChartHtml() {
  const cur = currentMonthKey(), sel = selectedPetrolMonth();
  const rows = [];
  for (let i = 5; i >= 0; i--) {
    const ym = shiftMonth(cur, -i);
    const st = petrolStatus(ym);
    rows.push({ ym, ...st });
  }
  const max = Math.max(1, ...rows.map((r) =>
    Math.max(r.budget, r.actual)));
  return `<div class="card">
    <div class="section-label" style="margin:0">History</div>
    ${rows.map((r) => `<button type="button"
      class="petrol-chart-row ${r.ym === sel ? "selected" : ""}"
      data-petrol-month-set="${r.ym}">
      <span class="petrol-chart-name">${esc(monthLabel(r.ym).replace(/ (\d{4})$/, " ’$1").replace(/(\w{3})\w*/, "$1"))}</span>
      <span class="petrol-chart-bars">
        <span class="petrol-bar budget" style="width:${Math.round(r.budget / max * 100)}%"></span>
        <span class="petrol-bar actual ${r.actual > r.budget && r.budget ? "over" : ""}" style="width:${Math.round(r.actual / max * 100)}%"></span>
      </span>
      <span class="petrol-chart-val">${money(r.actual)}${r.budget ? " / " + money(r.budget) : ""}</span>
    </button>`).join("")}
    
  </div>`;
}
function petrolView() {
  const ym = selectedPetrolMonth();
  const st = petrolStatus(ym);
  const frozen = isMonthFrozen(ym);
  const pct = st.budget > 0
    ? Math.min(100, Math.round(st.actual / st.budget * 100)) : 0;
  const defaultDate = ym === currentMonthKey()
    ? dateInputValue(Date.now()) : ym + "-15";
  const stations = [...new Set(state.money
    .filter((e) => e.petrol && e.station)
    .map((e) => e.station))].slice(0, 8);
  const entryHtml = (e) => {
    const d = new Date(e.date);
    const label = d.toLocaleDateString(undefined,
      { weekday: "short", day: "numeric", month: "short", year: "numeric" });
    const expanded = state.expandedPetrolId === e.id;
    const meta = [label,
      e.litres ? e.litres + " L" : "",
      e.litres && e.amount ? money(e.amount / e.litres) + "/L" : "",
      e.station || "", e.note || ""].filter(Boolean).join(" · ");
    return `<div class="row">
      <div class="emoji">⛽</div>
      <div class="main"><div class="name">Petrol</div>
        <div class="meta">${esc(meta)}</div></div>
      <div class="dineout-amount">${money(e.amountSar ?? e.amount)}</div>
      <div class="row-actions">
        <button type="button" class="icon-btn" data-edit-petrol="${esc(e.id)}"
          aria-label="Edit petrol record" aria-expanded="${expanded}">✏️</button>
        <button type="button" class="icon-btn" data-del-petrol="${esc(e.id)}"
          aria-label="Delete petrol record">🗑️</button>
      </div>
    </div>
    ${expanded ? `<form class="card details-form" data-petrol-details="${esc(e.id)}">
      <div class="form-row">
        <label class="field">Date
          <input name="date" type="date" value="${esc(dateInputValue(e.date))}"></label>
        <label class="field">${future ? "Budget amount (SAR)" : "Actual amount (SAR)"}
          <input name="amount" type="text" data-amount-input
            inputmode="decimal" value="${esc(e.amountSar ?? e.amount ?? "")}"></label>
      </div>
      <div class="form-row">
        <label class="field">Litres
          <input name="litres" type="text" inputmode="decimal"
            value="${esc(e.litres ?? "")}" placeholder="e.g. 40"></label>
        <label class="field">Station
          <input name="station" value="${esc(e.station || "")}"
            placeholder="e.g. Aldrees"></label>
      </div>
      <label class="field">Note
        <input name="note" value="${esc(e.note || "")}"></label>
      ${autoSaveHintHtml}
      <div class="confirm-actions">
        <button type="button" class="btn btn-primary" data-petrol-cancel>Done</button>
      </div>
    </form>` : ""}`;
  };
  return `
    ${petrolMonthSelectorHtml()}
    ${petrolFreezeBarHtml(ym)}
    <div class="card budget-card">
      <div class="budget-head"><span>Budget</span>
        <button type="button" class="btn btn-small btn-ghost"
          data-petrol-money>💰 Money</button></div>
      <div class="budget-remaining ${st.balance < 0 ? "over" : ""}">${
        st.balance < 0 ? mnySigned(st.balance) + " remaining"
                       : money(st.balance) + " remaining"}</div>
      ${st.budget ? `<div class="progress-wrap"><div class="progress-bar ${
        st.actual > st.budget ? "over" : ""}" style="width:${pct}%"></div></div>` : ""}
      <div class="pool-numbers">
        <span>Budget <strong>${money(st.budget)}</strong></span>
        <span>Actual <strong>${money(st.actual)}</strong></span>
      </div>
      <div class="pool-numbers">
        <span>⛽ ${st.fills} fill${st.fills === 1 ? "" : "s"}</span>
        <span>${st.litres ? st.litres + " L" : "— L"}</span>
        <span>${st.avgPrice ? money(st.avgPrice) + " /L avg" : "— /L"}</span>
      </div>
      
    </div>
    <form id="petrol-form" class="card form-grid">
      <div class="section-label" style="margin:0">Add</div>
      <div class="form-row">
        <label class="field">Amount (SAR)
          <input id="petrol-amount" type="text" data-amount-input
            inputmode="decimal" required placeholder="0.00"
            ${frozen ? "disabled" : ""}></label>
        <label class="field">Date
          <input id="petrol-date" type="date" value="${defaultDate}"
            ${frozen ? "disabled" : ""}></label>
      </div>
      <div class="form-row">
        <label class="field">Litres
          <input id="petrol-litres" type="text" inputmode="decimal"
            placeholder="e.g. 40" ${frozen ? "disabled" : ""}></label>
        <label class="field">Station
          <input id="petrol-station" list="petrol-stations"
            placeholder="e.g. Aldrees" ${frozen ? "disabled" : ""}>
          <datalist id="petrol-stations">${stations.map((s) =>
            `<option value="${esc(s)}"></option>`).join("")}</datalist></label>
      </div>
      <label class="field">Note
        <input id="petrol-note" placeholder="e.g. full tank"
          ${frozen ? "disabled" : ""}></label>
      <button class="btn btn-primary btn-block" type="submit"
        ${frozen ? "disabled" : ""}>⛽ Add</button>
      ${frozen ? `<p class="hint" style="margin:0">🔒 Frozen</p>` : ""}
    </form>
    ${petrolHistoryChartHtml()}
    <div class="section-label">Records</div>
    ${!st.entries.length ? `<div class="card empty">
      <span class="big">⛽</span>No records.</div>`
      : st.entries.map(entryHtml).join("")}`;
}
function bindPetrol() {
  $$("[data-petrol-month]").forEach((b) => b.onclick = () => {
    const delta = Number(b.dataset.petrolMonth);
    const target = delta === 0 ? currentMonthKey()
      : shiftMonth(selectedPetrolMonth(), delta);
    state.petrolMonth = target === currentMonthKey() ? null : target;
    render();
  });
  $$("[data-petrol-month-set]").forEach((b) => b.onclick = () => {
    const target = b.dataset.petrolMonthSet;
    state.petrolMonth = target === currentMonthKey() ? null : target;
    render();
  });
  $$("[data-petrol-money]").forEach((b) => b.onclick = () => {
    const ym = selectedPetrolMonth();
    state.moneyMonth = ym === currentMonthKey() ? null : ym;
    state.section = "money";
    render();
  });
  const form = $("#petrol-form");
  if (form) form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const amount = parseAmountInput($("#petrol-amount").value);
    if (!Number.isFinite(amount) || amount <= 0) {
      toast("Please enter the petrol amount"); return;
    }
    const dateVal = $("#petrol-date").value;
    const date = dateVal
      ? new Date(dateVal + "T12:00:00").getTime() : Date.now();
    const saved = await addPetrolEntry({ amount, date,
      litres: parseAmountInput($("#petrol-litres").value),
      station: $("#petrol-station").value,
      note: $("#petrol-note").value });
    if (saved) {
      state.petrolMonth = monthKeyOf(date) === currentMonthKey()
        ? null : monthKeyOf(date);
      render();
    }
  });
  $$("[data-edit-petrol]").forEach((b) => b.onclick = () => {
    state.expandedPetrolId =
      state.expandedPetrolId === b.dataset.editPetrol
        ? null : b.dataset.editPetrol;
    render();
  });
  $$("[data-petrol-details]").forEach((form) => {
    const get = (n) => form.querySelector(`[name="${n}"]`).value;
    const flush = bindAutoSaveForm(form, () => {
        const cur = state.money.find(
          (x) => x.id === form.dataset.petrolDetails);
        const dateVal = get("date");
        const amount = parseAmountInput(get("amount"));
        const litres = parseAmountInput(get("litres"));
        const amt = Number.isFinite(amount) && amount > 0
          ? round2(amount) : (cur?.amount ?? 0);
        return { date: dateVal
            ? new Date(dateVal + "T12:00:00").getTime()
            : (cur?.date || Date.now()),
          amount: amt, amountSar: amt, amountOriginal: amt,
          litres: Number.isFinite(litres) && litres > 0
            ? Math.round(litres * 100) / 100 : null,
          station: get("station").trim(), note: get("note").trim() };
      }, async (patch) => {
        const cur = state.money.find(
          (x) => x.id === form.dataset.petrolDetails);
        if ((cur && !guardMonthOpen(monthKeyOf(cur.date))) ||
            !guardMonthOpen(monthKeyOf(patch.date)))
          throw new Error("Month frozen");
        const before = captureUndoPatch(
          { docs: { money: [form.dataset.petrolDetails] } });
        await updateDocById("money", form.dataset.petrolDetails, patch);
        pushUndoEntry("Petrol record edit — Money updated", before);
      });
    form.querySelector("[data-petrol-cancel]").onclick = async () => {
      await flush();
      state.expandedPetrolId = null;
      render();
    };
  });
  $$("[data-del-petrol]").forEach((b) => b.onclick = async () => {
    const e = state.money.find((x) => x.id === b.dataset.delPetrol);
    if (!e || !guardMonthOpen(monthKeyOf(e.date))) return;
    if (await confirmDialog(
        `Delete petrol record ${money(e.amountSar ?? e.amount)} ` +
        `(${monthLabel(monthKeyOf(e.date))})? Money Petrol actual ` +
        "will reduce.", "Delete")) {
      const before = captureUndoPatch({ docs: { money: [e.id] } });
      await deleteDocById("money", e.id);
      state.money = state.money.filter((x) => x.id !== e.id);
      pushUndoEntry("Petrol record delete — Money updated", before);
      toast("Petrol record deleted — ↩ Undo brings it back");
      render();
    }
  });
}

// ---------- Money (top-level section) ----------
// Income / Expense / Loan / Investment with Aafir's full structure.
// Separate monthly budget per group AND per item, plus the overall
// budget (monthlyBudget). Groceries + dine out auto-count once as
// Daily Living → Food/Living Expense; they are not transactions.
async function saveBudgets() {
  if (DEMO_MODE) { demoStore.save(); render(); setSaveIndicator("✓ Saved", "saved", 1800); return; }
  beginSave();
  try {
    await fb.fsMod.setDoc(docRef("money", BUDGETS_MARKER_ID),
      { budgets: state.budgets }, { merge: true });
    endSave(true);
  } catch (err) {
    endSave(false);
    console.error(err);
    toast("Budget kept on this phone — publish the updated " +
          "Firestore rules to share it.");
  }
  render();
}

// ---------- Month plans: Budget vs Actual vs Forecast ----------
// One plan doc per month in the money collection
// (__plan_YYYY-MM), imported from the user's private budget file
// or created as a forecast month. Amounts are NEVER in app code.
const isPlanMonthKey = (ym) =>
  /^(\d{4}-\d{2}|previous-[12])$/.test(String(ym || ""));
async function saveMonthPlan(ym) {
  if (!isPlanMonthKey(ym)) throw new Error("Bad plan month: " + ym);
  await withSaveIndicator(async () => {
    if (DEMO_MODE) { demoStore.save(); render(); return; }
    await fb.fsMod.setDoc(docRef("money", PLAN_DOC_PREFIX + ym),
      { plan: state.monthPlans[ym] });
    render();
  });
}
async function deleteMonthPlan(ym) {
  if (!isPlanMonthKey(ym)) throw new Error("Bad plan month: " + ym);
  if (!applyingUndo && !guardMonthOpen(ym)) return;
  if (undoTxnDepth === 0 && !applyingUndo)
    return withMoneyUndo("Delete forecast month " + planLabel(ym),
      { plans: [ym] }, () => deleteMonthPlan(ym));
  delete state.monthPlans[ym];
  await withSaveIndicator(async () => {
    if (DEMO_MODE) { demoStore.save(); render(); return; }
    await fb.fsMod.deleteDoc(docRef("money", PLAN_DOC_PREFIX + ym));
    render();
  });
}
function planLine(ym, group, sub) {
  const plan = state.monthPlans[ym];
  if (!plan || !Array.isArray(plan.lines)) return null;
  return plan.lines.find((l) => l.group === group && l.sub === sub) || null;
}
async function setPlanLineAmount(ym, group, sub, type, groupName, field, value) {
  if (!guardMonthOpen(ym)) return;
  if (undoTxnDepth === 0 && !applyingUndo)
    return withMoneyUndo(
      `Money edit — ${sub} ${field} (${planLabel(ym)})`,
      { plans: [ym] },
      () => setPlanLineAmount(ym, group, sub, type, groupName, field, value));
  // Food/Living is the shared pool (row 57): same handling as
  // editing it in the sheet table, wherever it is edited from.
  if (group === "daily-living" && sub === "Food/Living Expense")
    return setPlanRowAmount(ym, 57, field, value);
  let plan = state.monthPlans[ym];
  if (!plan) {
    plan = { month: ym, label: planLabel(ym),
             kind: ym > currentMonthKey() ? "forecast" : "current",
             lines: [] };
    state.monthPlans[ym] = plan;
  }
  if (!Array.isArray(plan.lines)) plan.lines = [];
  let line = plan.lines.find((l) => l.group === group && l.sub === sub);
  if (!line) {
    line = { type, group, groupName, sub, budget: 0, actual: 0 };
    plan.lines.push(line);
  }
  ensurePlanDeltas(plan);
  line[field] = Math.round((Number(value) || 0) * 100) / 100;
  plan.edited = true;
  await saveMonthPlan(ym);
}
async function setPlanRowAmount(ym, row, field, value) {
  if (!guardMonthOpen(ym)) return;
  // v56 transfer linking: manual Transfer actual in Money is a
  // linked Bank ledger entry, never a bare plan-line change.
  if (field === "actual" && (row === 135 || row === 136))
    return setManualTransferActual(ym, row, value);
  if (field === "actual" && [138, 139, 144, 145, 146, 147].includes(row)) {
    toast("🔁 Edit in 🏦 Bank");
    render(); return;
  }
  if (undoTxnDepth === 0 && !applyingUndo)
    return withMoneyUndo(
      `Money edit — row ${row} ${field} (${planLabel(ym)})`,
      { plans: [ym] }, () => setPlanRowAmount(ym, row, field, value));
  let plan = state.monthPlans[ym];
  if (!plan) {
    plan = { month: ym, label: planLabel(ym),
             kind: ym > currentMonthKey() ? "forecast" : "current",
             lines: [], autoFood: true };
    state.monthPlans[ym] = plan;
  }
  if (!Array.isArray(plan.lines)) plan.lines = [];
  ensurePlanDeltas(plan);
  if (row === 2) { // Starting Balance override breaks the chain here
    const cur = moneySummary(ym).starting;
    plan.startingOverride = { budget: cur.budget, actual: cur.actual,
      [field]: Math.round((Number(value) || 0) * 100) / 100 };
    plan.edited = true;
    await saveMonthPlan(ym);
    return;
  }
  let line = plan.lines.find((l) => l.row === row);
  if (!line) {
    // Find the structure item for this row to label the new line.
    let found = null;
    for (const g of allMoneyGroups())
      for (const sub of g.subs) {
        const r = SUB_ROW[sub] ||
          (g.key === "loan" ? loanSheetRow(sub) : null);
        if (r === row) found = { type: g.type, group: g.key,
                                 groupName: g.name, sub };
      }
    line = { row, ...(found || { type: "expense", group: "other",
             groupName: "Other", sub: "Row " + row }),
             budget: 0, actual: 0 };
    plan.lines.push(line);
    plan.lines.sort((a, b) => (a.row || 999) - (b.row || 999));
  }
  if (row === 57 && field === "actual" &&
      isCurrentOrFutureMonth(ym)) {
    // Food actual is derived (sheet base + new app spending +
    // manual). Editing the total adjusts the sheet base so the
    // entered total sticks and future app spending still adds.
    const food = foodBreakdown(ym);
    const base = foodBaselineFor(plan, ym, food) || {
      sheetBase: 0, groceriesBaseline: food.groceries,
      dineoutBaseline: food.dineout };
    const appDelta = (food.groceries - base.groceriesBaseline) +
      (food.dineout - base.dineoutBaseline);
    const sheetBase = round2((Number(value) || 0) - appDelta -
      manualFoodTotal(ym));
    plan.foodBaseline = { sheetBase,
      groceriesBaseline: base.groceriesBaseline,
      dineoutBaseline: base.dineoutBaseline,
      importedAt: plan.importedAt || null, capturedAt: Date.now() };
    plan.autoFood = false;
    line.actual = sheetBase;
  } else {
    line[field] = Math.round((Number(value) || 0) * 100) / 100;
    // A manual SAR budget edit breaks the LKR rate link for
    // this line (template Apply re-links it).
    if (field === "budget" && SL_LKR_BASE[row]) line.slManual = true;
  }
  plan.edited = true;
  await saveMonthPlan(ym);
  // Editing the Food budget (the pool) in Money updates the pool
  // card in Groceries/Dine Out (and editors) via the mirror.
  if (row === 57) syncFoodPoolMirror();
}
async function importBudgetData(data) {
  if (!data || data.format !== "our-family-basket-budget-import" ||
      !Array.isArray(data.months))
    throw new Error("Not a budget import file");
  if (undoTxnDepth === 0 && !applyingUndo)
    return withMoneyUndo("Budget import (" + data.months.length +
      " months)", { plans: data.months.map((m) => m.month)
        .filter(isPlanMonthKey), accounts: true, templates: true },
      () => withSaveIndicator(() => importBudgetData(data)));
  let count = 0, skippedFrozen = 0;
  for (const m of data.months) {
    if (!isPlanMonthKey(m.month) || !Array.isArray(m.lines)) continue;
    // A frozen month is never overwritten by an import.
    if (state.monthPlans[m.month] && isMonthFrozen(m.month)) {
      skippedFrozen++; continue;
    }
    const plan = { ...m, overallBudget:
      Number(m.overallBudget ?? m.sheetBudgetExpenses) || 0,
      importedAt: Date.now() };
    if (Array.isArray(plan.lines))
      plan.lines = plan.lines.map((l) => {
        const { budgetFormulaPattern, actualFormulaPattern, ...rest } = l;
        void budgetFormulaPattern; void actualFormulaPattern;
        return rest;
      });
    ensurePlanDeltas(plan);
    // Food baseline: sheet Food actual is the base; app spending
    // already recorded is the offset, so only NEW groceries /
    // dine out after this import add to Food actual in Money.
    if (isCurrentOrFutureMonth(m.month)) {
      const food = foodBreakdown(m.month);
      const line57 = (plan.lines || []).find((l) => l.row === 57);
      plan.foodBaseline = {
        sheetBase: Number(line57?.actual) || 0,
        groceriesBaseline: food.groceries,
        dineoutBaseline: food.dineout,
        importedAt: plan.importedAt, capturedAt: Date.now() };
      foodBaselineAttempted.add(m.month);
    } else {
      delete plan.foodBaseline;
    }
    state.monthPlans[m.month] = plan;
    count++;
    if (!DEMO_MODE)
      await fb.fsMod.setDoc(docRef("money", PLAN_DOC_PREFIX + m.month),
        { plan });
  }
  if (Array.isArray(data.parameters?.accounts)) {
    if (!hasAccountAnchors(data.parameters.accounts)) {
      // An import file with empty/null balances must never
      // overwrite real anchors already saved.
      toast("Import file had no bank balances — accounts unchanged");
    } else {
      state.accounts = data.parameters.accounts;
      state.accountsLoaded = true;
      if (Number(data.parameters.slRate) > 0)
        state.slBaseRate = Number(data.parameters.slRate);
      backupAccounts();
      if (!DEMO_MODE) {
        // Merge-only, and omit a null marker so an existing
        // rollover marker is never cleared by an import.
        const payload = sanitizeAccountsPayload(state.accounts,
          state.slBaseRate, state.splitwiseRolloverMonth);
        await fb.fsMod.setDoc(docRef("money", ACCOUNTS_DOC_ID),
          payload, { merge: true });
      }
    }
  }
  if (Array.isArray(data.parameters?.slTransferLedger)) {
    for (const t of data.parameters.slTransferLedger) {
      const id = "import-sl-" + t.month;
      // Upsert (never skip): a stale/partial entry from an older
      // import must be refreshed to the file's values.
      state.money = state.money.filter((e) => e.id !== id);
      const entry = { id, month: t.month, type: "transfer", group: "transfer",
        sub: "To SL", fromAccount: "sab", toAccount: "sl-bank",
        amount: Number(t.sarSent) || 0, sarSent: Number(t.sarSent) || 0,
        rate: Number(t.rate) || 0,
        receivedAmount: Number(t.lkrReceived) ||
          (Number(t.sarSent)||0) * (Number(t.rate)||0),
        lkrReceived: Number(t.lkrReceived) ||
          (Number(t.sarSent)||0) * (Number(t.rate)||0),
        charges: Number(t.charges) || 0, slLedger: true,
        ledgerOnly: true, // already in plan rows 135/139 — display only
        date: new Date(t.month + "-15T12:00:00").getTime(),
        note: "Excel rows 144-147", createdAt: Date.now() };
      state.money.push(entry);
      if (!DEMO_MODE) await fb.fsMod.setDoc(docRef("money", id), entry);
    }
  }
  if (data.parameters?.templates) {
    const tpl = normalizeTemplates(data.parameters.templates);
    if (tpl) {
      if (!tpl.aliases && state.moneyTemplates?.aliases)
        tpl.aliases = state.moneyTemplates.aliases;
      state.moneyTemplates = tpl;
      if (!DEMO_MODE) {
        try { await fb.fsMod.setDoc(docRef("money", TEMPLATES_DOC_ID),
          { templates: tpl }, { merge: true }); } catch (e) {}
      }
    }
  }
  if (DEMO_MODE) demoStore.save();
  if (skippedFrozen) toast(`🔒 ${skippedFrozen} frozen month(s) ` +
    "kept as-is — unfreeze to re-import them");
  syncFoodPoolMirror();
  render();
  return count;
}
function nextForecastMonthKey() {
  const months = availableMoneyMonths()
    .filter((k) => /^\d{4}-\d{2}$/.test(k));
  const base = months[months.length - 1] || currentMonthKey();
  return shiftMonth(base > currentMonthKey() ? base : currentMonthKey(), 1);
}
async function addForecastMonth(which = null) {
  const months = availableMoneyMonths()
    .filter((k) => /^\d{4}-\d{2}$/.test(k));
  const base = months[months.length - 1] || currentMonthKey();
  const next = nextForecastMonthKey();
  if (state.monthPlans[next]) {
    state.moneyMonth = next; render(); return next;
  }
  const src = state.monthPlans[base];
  const lines = src && Array.isArray(src.lines)
    ? src.lines.map((l) => ({ ...l, actual: 0 }))
    : allMoneyGroups().flatMap((g) => g.subs.map((sub) => ({
        type: g.type, group: g.key, groupName: g.name, sub,
        budget: Number(state.budgets[budgetKey(g.key, sub)]) || 0,
        actual: 0 }))).filter((l) => l.budget);
  const beforeForecast = captureUndoPatch({ plans: [next] });
  state.monthPlans[next] = { month: next, label: monthLabel(next),
    kind: "forecast", lines, autoFood: true,
    livingWith: src?.livingWith || "",
    deltasReady: !!src?.deltasReady,
    overallBudget: src ? (Number(src.overallBudget) || 0) : (state.budget || 0),
    createdAt: Date.now() };
  let applied = 0;
  if (which === "single" || which === "family")
    applied = applyTemplateToPlan(state.monthPlans[next], which, next);
  await saveMonthPlan(next);
  pushUndoEntry("Add forecast month " + monthLabel(next) +
    (applied ? " + apply " + which.toUpperCase() + " template" : ""),
    beforeForecast);
  state.moneyMonth = next;
  state.templateMonth = next;
  toast("Forecast month added: " + monthLabel(next) +
        (applied
          ? " ✓ " + which.toUpperCase() + " template applied (" +
            applied + " items) — ↩ Undo / Ctrl+Z recalls it"
          : " (copied previous budget — tap amounts to edit)"));
  render();
  return next;
}
// Budget vs Actual table for the selected month: every group/item,
// budget (forecast) vs actual vs balance, tap an amount to edit it
// in place. Bars compare budget (light) vs actual (solid).
// Budget Adjustment — VISIBLE, per sheet rows 143-149 + chain:
// row148 (in Budget Total Expenses) is the derived plug; row149 =
// -variance (current month + emergency balance). In plain words:
// under budget -> positive balance carries INTO next month's
// starting balance; over budget -> negative, next starting drops.
// v36 chain gate kept; v39: no next-month adjustment trace
// text/rows in summary/freeze bar/hero — simple pending/
// confirmed label only, before and after Confirm & Freeze.
function budgetAdjustmentHtml(ym, s) {
  const a = s.adjustment || {};
  const carry = a.carry || 0;
  // v51: Variance (Actual End - Budget End) display removed.
  // v39: no next-month adjustment trace row/text anywhere.
  // Simple pending/confirmed label only; chain logic unchanged.
  if (isFutureMonth(ym)) {
    const from = s.adjustmentFromPrev;
    if (!from) return "";
    return `<div class="bva-row bva-adjustment">
      <span class="bva-name">⚖️ ${moneyNameHtml("Budget Adjustment", { row: 148, ym })}</span>
      <span class="bva-cell"></span>
      <span class="bva-cell">${from.confirmed ? "✓ confirmed" : "⏳ pending"}</span>
      <span class="bva-cell"></span></div>
`;
  }
  return `<div class="bva-row bva-adjustment">
      <span class="bva-name">⚖️ ${moneyNameHtml("Budget Adjustment", { row: 148, ym })}
        <small class="money-area">${a.confirmed ? "✓ confirmed" : "⏳ pending"}</small></span>
      <span class="bva-cell">${mny(a.sheet148 || 0)}</span>
      <span class="bva-cell ${carry < 0 ? "money-over" : ""}">
        <span class="bva-amt" data-edit-adjustment="${esc(ym)}"
          title="Tap to update when you check your balance">${
mnySigned(carry)}</span>
        <small class="money-area">${a.manual
          ? "✏️ your update · tap to change"
          : "auto · tap to update"}</small></span>
      <span class="bva-cell">${a.manual
        ? `<button type="button" class="btn btn-small btn-ghost"
             data-reset-adjustment="${esc(ym)}">↺ auto</button>` : ""}</span></div>
`;
}

// ---------- ＋ New item in Money (custom item per group) ----------
// A custom item lives in that month's plan lines (custom:true,
// customId) and feeds its group subtotal -> Total Expenses /
// Total Income / End Balance through the same sheet equations.
// Fields auto-save on blur/change/Enter (no Save button); the
// undo snapshot is taken before the auto-save.
function customLineKey(l) {
  return l.customId || ("legacy:" + l.group + ":" + l.sub);
}
function findCustomLine(ym, key) {
  const plan = state.monthPlans[ym];
  return (plan?.lines || []).find(
    (l) => l.custom && customLineKey(l) === key) || null;
}
// v75: Money item names — plain click-to-edit everywhere (Money
// table, search, End Balance window, Template). Sheet/custom
// names stay the stored truth (equations, entries, template
// Apply never break); the edited name is a persistent alias in
// the templates doc (undoable), shown in search / End / Template.
// Custom/template items also rename their plan lines (non-frozen).
// --- v75 money name aliases start ---
function moneyNameAliases() {
  const a = state.moneyTemplates?.aliases;
  return a && typeof a === "object" && !Array.isArray(a) ? a : {};
}
function templateLabelRow(label) {
  for (const [row, l] of Object.entries(
      typeof TEMPLATE_ROWS !== "undefined" ? TEMPLATE_ROWS : {}))
    if (l === label) return Number(row);
  if (label === "Family Visit renewel") return 85;
  if (label === "Family Medicle") return 86;
  const sub = typeof templateLabelToSub === "function"
    ? templateLabelToSub(label) : label;
  return SUB_ROW[sub] || null;
}
function moneyDisplayName(name, opts = {}) {
  const a = moneyNameAliases();
  if (opts.customKey && a["custom:" + opts.customKey])
    return a["custom:" + opts.customKey];
  if (opts.row && a["row:" + opts.row]) return a["row:" + opts.row];
  if (opts.template) {
    if (a["label:" + name]) return a["label:" + name];
    const row = templateLabelRow(name);
    if (row && a["row:" + row]) return a["row:" + row];
  }
  if (a["name:" + name]) return a["name:" + name];
  // A template-label alias also shows on the Money row it maps to.
  for (const [k, v] of Object.entries(a)) {
    if (!k.startsWith("label:")) continue;
    const label = k.slice(6);
    const sub = typeof templateLabelToSub === "function"
      ? templateLabelToSub(label) : label;
    if (sub === name) return v;
    if (opts.row && templateLabelRow(label) === opts.row) return v;
  }
  return name;
}
function moneyNameHtml(name, opts = {}) {
  const spec = { name, row: opts.row || null,
    customKey: opts.customKey || null,
    template: !!opts.template, ym: opts.ym || null };
  return `<span class="plain-text-edit" data-money-name="${
    esc(encodeURIComponent(JSON.stringify(spec)))}"
    title="Tap to edit name" role="button" tabindex="0">${
    esc(moneyDisplayName(name, opts))}</span>`;
}
async function renameMoneyItem(spec, rawName) {
  const clean = String(rawName || "").trim().replace(/\s+/g, " ");
  if (!clean) { toast("Name can't be empty"); return false; }
  if (!state.moneyLoaded && !DEMO_MODE) {
    toast("Money still loading — try again in a moment"); return false;
  }
  const tpl0 = ensureTemplates();
  // Template-added item (by custom key or template label): the
  // template label itself renames; the stable customKey is kept
  // so recorded entries stay attached.
  let tplLabel = null;
  if (spec.customKey && String(spec.customKey).startsWith("tpl:")) {
    const hit = Object.entries(tpl0.items || {}).find(([label, meta]) =>
      (meta.key || templateItemKey(meta.group, label)) ===
        spec.customKey ||
      moneyNameAliases()["custom:" + spec.customKey] === label);
    if (hit) tplLabel = hit[0];
  }
  if (spec.template && tpl0.items?.[spec.name]) tplLabel = spec.name;
  if (tplLabel && clean.toLowerCase() !== tplLabel.toLowerCase()) {
    const clash = [tpl0.single, tpl0.family].some((col) =>
      Object.keys(col || {}).some((l) =>
        l.toLowerCase() === clean.toLowerCase())) ||
      (typeof TEMPLATE_ORDER !== "undefined" &&
        TEMPLATE_ORDER.some((l) =>
          l.toLowerCase() === clean.toLowerCase()));
    if (clash) {
      toast("“" + clean + "” is already in the template — " +
            "choose another name."); return false;
    }
  }
  const touchedPlans = [];
  if (spec.customKey)
    for (const [ym, plan] of Object.entries(state.monthPlans || {}))
      if (!isMonthFrozen(ym) && (plan?.lines || []).some((l) =>
          l.custom && customLineKey(l) === spec.customKey))
        touchedPlans.push(ym);
  await withMoneyUndo(
    `Rename item — ${spec.name} → ${clean}`,
    { templates: true, plans: touchedPlans }, async () => {
      const tpl = ensureTemplates();
      tpl.aliases = { ...(tpl.aliases || {}) };
      const a = tpl.aliases;
      if (tplLabel && clean !== tplLabel) {
        for (const col of [tpl.single, tpl.family,
                           tpl.lkr?.single, tpl.lkr?.family])
          if (col && tplLabel in col) {
            col[clean] = col[tplLabel]; delete col[tplLabel];
          }
        if (tpl.items?.[tplLabel]) {
          tpl.items[clean] = { ...tpl.items[tplLabel],
            key: tpl.items[tplLabel].key || spec.customKey ||
              templateItemKey(tpl.items[tplLabel].group, tplLabel) };
          delete tpl.items[tplLabel];
        }
        delete a["label:" + tplLabel];
      }
      if (spec.customKey) a["custom:" + spec.customKey] = clean;
      else if (spec.template) {
        a["label:" + spec.name] = clean;
        const row = templateLabelRow(spec.name);
        if (row) a["row:" + row] = clean;
      }
      else if (spec.row) a["row:" + spec.row] = clean;
      else a["name:" + spec.name] = clean;
      // Typing the original name back clears the alias.
      if (clean === spec.name && !tplLabel) {
        if (spec.customKey) delete a["custom:" + spec.customKey];
        if (spec.row) delete a["row:" + spec.row];
        if (spec.template) delete a["label:" + spec.name];
        delete a["name:" + spec.name];
      }
      state.moneyTemplates = tpl;
      await saveTemplatesWhole();
      for (const ym of touchedPlans) {
        for (const l of state.monthPlans[ym].lines || [])
          if (l.custom && customLineKey(l) === spec.customKey)
            l.sub = clean;
        state.monthPlans[ym].edited = true;
        await saveMonthPlan(ym);
      }
    });
  toast("✓ Name saved — " + clean + " (↩ Undo recalls it)");
  return true;
}
function bindMoneyNameEdits(root) {
  $$("[data-money-name]", root).forEach((el) => {
    el.classList.add("plain-text-edit");
    el.onclick = (e) => {
      e.stopPropagation(); e.preventDefault();
      let spec = null;
      try { spec = JSON.parse(
        decodeURIComponent(el.dataset.moneyName)); } catch (err) {}
      if (!spec) return;
      openInlineEditor(el,
        moneyDisplayName(spec.name, spec), "text", async (raw) => {
          await renameMoneyItem(spec, raw);
          if (typeof expenseWindowSig !== "undefined")
            expenseWindowSig = null;
          if (state.showTemplatePopup) renderTemplatePopup();
          render();
        });
    };
    el.onkeydown = (e) => {
      if (e.target !== el) return;
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault(); el.click();
      }
    };
  });
}
// --- v75 money name aliases end ---

// Entries recorded against a custom item (quick-add) add on top
// of the line's own actual — the displayed actual is the total.
function customEntriesTotal(ym, key) {
  return round2(state.money
    .filter((e) => e.customKey === key && inMonth(e.date, ym))
    .reduce((t, e) => t + (e.type === "loan"
      ? (e.direction === "borrowed" ? Math.abs(Number(e.amount) || 0)
                                    : -Math.abs(Number(e.amount) || 0))
      : (Number(e.amount) || 0)), 0));
}
function customActualTotal(ym, line) {
  return round2((Number(line.actual) || 0) +
    customEntriesTotal(ym, customLineKey(line)));
}
function ensurePlanForCustom(ym) {
  let plan = state.monthPlans[ym];
  if (!plan) {
    plan = { month: ym, label: planLabel(ym),
             kind: isFutureMonth(ym) ? "forecast" : "current",
             lines: [], autoFood: true };
    state.monthPlans[ym] = plan;
  }
  if (!Array.isArray(plan.lines)) plan.lines = [];
  ensurePlanDeltas(plan);
  return plan;
}
function futurePlanMonths(ym) {
  return availableMoneyMonths().filter(
    (k) => /^\d{4}-\d{2}$/.test(k) && k > ym && state.monthPlans[k]);
}
async function commitNewItemDraft() {
  const d = state.newItemDraft;
  if (!d) return false;
  const name = String(d.name || "").trim();
  if (!name) return false;
  const cur = d.currency === "LKR" ? "LKR" : "SAR";
  const useRate = Number(d.rate) > 0 ? Number(d.rate) : slRate();
  const conv = (v) => v === "" || v == null ? 0
    : cur === "LKR" ? lkrToSar(parseAmountInput(v), useRate)
                    : parseAmountInput(v);
  const budget = conv(d.budget);
  const actual = conv(d.actual);
  if (!Number.isFinite(budget) || !Number.isFinite(actual)) {
    toast("Please enter valid amounts"); return false;
  }
  const g = moneyGroupByKey(d.group);
  if (!g || g.type === "transfer" || g.key === "loan") {
    // v75: loan persons live in the Loan tab only — a "new item"
    // loan line in Money duplicated the one Loan line.
    toast(g?.key === "loan"
      ? "Loan persons are added in the 🤝 Loan tab — Money keeps one Loan line."
      : "Choose a category for the new item"); return false;
  }
  const ym = d.ym;
  if (!guardMonthOpen(ym)) return false;
  const plan0 = state.monthPlans[ym];
  const dup = (plan0?.lines || []).some((l) =>
    l.group === g.key &&
    String(l.sub).toLowerCase() === name.toLowerCase() &&
    customLineKey(l) !== d.customId);
  if (dup) {
    toast("“" + name + "” already exists in " + g.name +
          " this month — edit that row instead.");
    return false;
  }
  const future = (d.future ? futurePlanMonths(ym) : [])
    .filter((fym) => !isMonthFrozen(fym));
  const scopeMonths = [ym, ...future];
  const isNew = !d.customId || !findCustomLine(ym, d.customId);
  await withMoneyUndo(
    (isNew ? "New item — " : "New item edit — ") + name +
      " (" + g.name + ", " + planLabel(ym) + ")",
    { plans: scopeMonths }, async () => {
      if (!d.customId) d.customId = uid();
      const plan = ensurePlanForCustom(ym);
      let line = plan.lines.find(
        (l) => l.custom && customLineKey(l) === d.customId);
      if (!line) {
        line = { custom: true, customId: d.customId, type: g.type,
                 group: g.key, groupName: g.name, sub: name,
                 budget: 0, actual: 0 };
        plan.lines.push(line);
      }
      line.type = g.type; line.group = g.key;
      line.groupName = g.name; line.sub = name;
      line.budget = budget; line.actual = actual;
      line.currency = cur; line.rateUsed = cur === "LKR" ? useRate : null;
      line.budgetOriginal = d.budget === "" ? null : parseAmountInput(d.budget);
      line.actualOriginal = d.actual === "" ? null : parseAmountInput(d.actual);
      plan.edited = true;
      await saveMonthPlan(ym);
      // Also copy the BUDGET to future forecast months (actual
      // starts 0 there); editing later is per-month.
      for (const fym of future) {
        const fplan = ensurePlanForCustom(fym);
        let fline = fplan.lines.find(
          (l) => l.custom && customLineKey(l) === d.customId);
        if (!fline) {
          fline = { custom: true, customId: d.customId, type: g.type,
                    group: g.key, groupName: g.name, sub: name,
                    budget: 0, actual: 0 };
          fplan.lines.push(fline);
        }
        fline.type = g.type; fline.group = g.key;
        fline.groupName = g.name; fline.sub = name;
        fline.budget = budget;
        fplan.edited = true;
        await saveMonthPlan(fym);
      }
    });
  d.savedName = name;
  if (isNew) toast("✓ Saved — “" + name + "” in " + g.name +
        (future.length
          ? " (+ budget copied to " + future.length +
            " future month" + (future.length === 1 ? "" : "s") + ")"
          : "") + " · ↩ Undo / Ctrl+Z to recall");
  return true;
}
async function updateCustomLine(ym, key, field, value) {
  if (!guardMonthOpen(ym)) return;
  let line = findCustomLine(ym, key);
  if (!line && String(key).startsWith("tpl:")) {
    // v65: editing a template item from search in a month with
    // no line yet creates the Money line there first.
    const entry = Object.entries(state.moneyTemplates?.items || {})
      .find(([label, meta]) =>
        (meta.key || templateItemKey(meta.group, label)) === key);
    if (entry) {
      const plan = ensurePlanForCustom(ym);
      const which = /single/i.test(plan.livingWith || "")
        ? "single" : "family";
      line = ensureTemplateItemLine(plan, entry[0], entry[1],
        which, ym)?.line || null;
    }
  }
  if (!line) return;
  await withMoneyUndo(
    `Money edit — ${line.sub} ${field} (${planLabel(ym)})`,
    { plans: [ym] }, async () => {
      if (field === "sub") line.sub = String(value).trim();
      else if (field === "actual")
        // The editor shows the total (line + recorded entries);
        // store the remainder on the line so total = entered.
        line.actual = round2((Number(value) || 0) -
          customEntriesTotal(ym, key));
      else line[field] =
        Math.round((Number(value) || 0) * 100) / 100;
      state.monthPlans[ym].edited = true;
      await saveMonthPlan(ym);
    });
}
async function deleteCustomLine(ym, key) {
  if (!guardMonthOpen(ym)) return;
  const line = findCustomLine(ym, key);
  if (!line) return;
  if (!await confirmDialog(
      `Remove “${line.sub}” from ${planLabel(ym)}? ` +
      "↩ Undo available.", "Remove")) return;
  await withMoneyUndo(
    `Remove item — ${line.sub} (${planLabel(ym)})`,
    { plans: [ym] }, async () => {
      const plan = state.monthPlans[ym];
      plan.lines = plan.lines.filter(
        (l) => !(l.custom && customLineKey(l) === key));
      plan.edited = true;
      await saveMonthPlan(ym);
    });
  if (state.newItemDraft?.customId === key)
    state.newItemDraft = null;
  toast("Item removed — ↩ Undo brings it back");
  render();
}

function moneyItemCatalogue() {
  const map = new Map();
  const add = (name, groupKey, opts = {}) => {
    const g = moneyGroupByKey(groupKey);
    // v75: no loan persons/items here — Loan tab only, Money
    // keeps one Loan line (no duplicate "new item" loan).
    if (!g || g.type === "transfer" || g.key === "loan" || !name) return;
    const key = g.key + "|" + String(name).trim().toLowerCase();
    if (!map.has(key)) map.set(key,
      { name: String(name).trim(),
        displayName: moneyDisplayName(String(name).trim(),
          { row: opts.row || SUB_ROW[String(name).trim()] || null,
            customKey: opts.customKey || null }),
        group: g.key, groupName: g.name,
        emoji: g.emoji, type: g.type });
  };
  for (const g of allMoneyGroups()) for (const sub of g.subs) add(sub, g.key);
  for (const plan of Object.values(state.monthPlans || {}))
    for (const l of plan.lines || [])
      if (!l.isHeader && !l.isSubtotal)
        add(l.sub, l.group, { row: l.row || null,
          customKey: l.custom ? customLineKey(l) : null });
  for (const e of state.money || []) add(e.sub, e.group);
  // v65: items added in the Template appear in the Money
  // dropdown / Add Entry search even before a plan line exists.
  for (const [label, meta] of Object.entries(
      state.moneyTemplates?.items || {}))
    if (meta?.group) add(label, meta.group,
      { customKey: meta.key || templateItemKey(meta.group, label) });
  // v63: two Bank Transfer lines, both searchable in Add Entry.
  // Manual opens the Money manual-expense form; Linked opens
  // the Bank tab Record Transfer form.
  map.set("transfer|bank transfer (manual)",
    { name: "Bank Transfer (Manual)", group: "transfer",
      groupName: "Bank Transfer", emoji: "🏦", type: "bt-manual" });
  map.set("transfer|bank transfer (linked)",
    { name: "Bank Transfer (Linked)", group: "transfer",
      groupName: "Bank Transfer", emoji: "🔗", type: "bt-linked" });
  return [...map.values()];
}
function openNewItemDraft(ym, groupKey) {
  if (!guardMonthOpen(ym)) return;
  const g = moneyGroupByKey(groupKey) ||
    moneyGroupByKey("daily-living");
  state.newItemDraft = { ym, group: g.key, name: "", budget: "",
                         actual: "", future: false, customId: null,
                         currency: "SAR", rate: "" };
  state.moneyMonth = ym === currentMonthKey() ? null : ym;
  render();
  setTimeout(() => $("#new-item-name")?.focus(), 60);
}
function newItemDraftHtml(ym) {
  const d = state.newItemDraft;
  if (!d || d.ym !== ym) return "";
  const futureCount = futurePlanMonths(ym).length;
  return `<form id="new-item-form" class="new-item-form">
    <div class="section-label" style="margin:0">＋ New item — ${
      esc(planLabel(ym))}</div>
    <div class="form-row">
      <label class="field">Category
        <select id="new-item-group">${allMoneyGroups()
          .filter((g) => g.type !== "transfer" && g.key !== "loan").map((g) =>
          `<option value="${esc(g.key)}" ${
            g.key === d.group ? "selected" : ""}>${g.emoji} ${
            esc(g.name)}</option>`).join("")}</select></label>
      <label class="field">Item name
        <input id="new-item-name" autocomplete="off"
          placeholder="Type name — suggestions fill category"
          value="${esc(d.name)}"></label>
    </div>
    <div id="new-item-suggest"></div>
    <div class="quick-mode" role="group" aria-label="Currency">
      <button type="button" data-new-item-currency="SAR"
        class="${d.currency !== "LKR" ? "active" : ""}">SAR</button>
      <button type="button" data-new-item-currency="LKR"
        class="${d.currency === "LKR" ? "active" : ""}">LKR</button>
      ${d.currency === "LKR" ? `<label class="quick-rate">1 SAR =
        <input id="new-item-rate" type="text" data-amount-input
          inputmode="decimal" value="${esc(d.rate || slRate())}"
          aria-label="LKR per 1 SAR"> LKR</label>` : ""}
    </div>
    <div class="form-row">
      <label class="field">Budget (${d.currency === "LKR" ? "LKR" : "SAR"})
        <input id="new-item-budget" type="text" data-amount-input
          inputmode="decimal" placeholder="0.00 or 2.5k"
          value="${esc(d.budget)}"></label>
      <label class="field">Actual (${d.currency === "LKR" ? "LKR" : "SAR"})
        <input id="new-item-actual" type="text" data-amount-input
          inputmode="decimal" placeholder="0.00"
          value="${esc(d.actual)}"></label>
    </div>
    ${d.currency === "LKR" ? `` : ""}
    <label class="new-item-future">
      <input id="new-item-future" type="checkbox" ${
        d.future ? "checked" : ""}>
      Also copy budget to future forecast months${
        futureCount ? " (" + futureCount + ")" : " (none yet)"}
    </label>
    
    <div class="confirm-actions">
      <button type="button" class="btn btn-ghost"
        data-close-new-item>Close</button>
      <button type="submit" class="btn btn-primary">✓ Done</button>
    </div>
  </form>`;
}


// Money category tabs (v23): All + income/expense categories.
// Living Country = its area groups; Travel/SL combines both SL
// groups; Sathka is the "other" group. Selected tab is remembered
// for the session; search filters within the tab.
const MONEY_CAT_TABS = [
  { key: "all", label: "All", groups: null },
  { key: "income", label: "💵 Income", groups: ["income"] },
  { key: "loan", label: "🤝 Loan", groups: ["loan"] },
  { key: "living-country", label: "🏙️ Living Country",
    groups: ["home", "daily-living", "transportation",
             "entertainment", "misc", "wedding"] },
  { key: "home", label: "🏠 Home", groups: ["home"] },
  { key: "daily-living", label: "🛒 Daily Living", groups: ["daily-living"] },
  { key: "transportation", label: "🚗 Transportation", groups: ["transportation"] },
  { key: "entertainment", label: "🎬 Entertainment", groups: ["entertainment"] },
  { key: "misc", label: "🧾 Misc", groups: ["misc"] },
  { key: "wedding", label: "💍 Wedding", groups: ["wedding"] },
  { key: "travel-sl", label: "✈️ Travel / SL", groups: ["travel-sl", "sl-expenses"] },
  { key: "education", label: "🎓 Education", groups: ["education"] },
  { key: "other", label: "🤲 Sathka / Zakath", groups: ["other"] },
  { key: "investment", label: "📈 Investment", groups: ["investment"] },
  { key: "transfer", label: "🏦 Bank Transfer", groups: ["transfer"] }
];
const moneyCatTab = () => MONEY_CAT_TABS.find(
  (t) => t.key === state.moneyCatTab) || MONEY_CAT_TABS[0];
const groupInMoneyTab = (groupKey) => {
  const t = moneyCatTab();
  return !t.groups || t.groups.includes(groupKey);
};
function moneyCatTabsHtml(ym, s, part = "both") {
  const t = moneyCatTab();
  // v212: no separate total box/bar above the sections — every
  // total is a plain TOTAL row under its particular section.
  let summary = "";
  if (false && t.groups) {
    let budget = 0, actual = 0;
    const plan = s.plan;
    if (plan?.lines?.some((l) => l.row)) {
      for (const l of plan.lines) {
        if (l.isHeader || l.isSubtotal || l.row >= 143) continue;
        if (!groupInMoneyTab(l.group)) continue;
      if (l.group === "transfer" || l.group === "transfer-info" ||
          [135,136,138,139].includes(l.row)) continue; // Bank tab only
        const v = l.row ? (s.comp[l.row] || { budget: 0, actual: 0 })
          : { budget: Number(l.budget) || 0, actual: Number(l.actual) || 0 };
        budget += v.budget; actual += v.actual;
      }
    } else {
      for (const g of allMoneyGroups().filter((g) => groupInMoneyTab(g.key)))
        for (const sub of g.subs) {
          const r = SUB_ROW[sub];
          const v = r ? (s.comp[r] || { budget: 0, actual: 0 })
            : { budget: 0, actual: 0 };
          budget += v.budget; actual += v.actual;
        }
    }
    if (t.key === "transfer") { // Money calculation line only
      budget = s.comp[141]?.budget || 0;
      actual = s.comp[141]?.actual || 0;
    }
    const bal = budget - actual;
    summary = `<div class="total-bar money-cat-summary">
      <span>${esc(t.label)} — ${esc(planLabel(ym))}</span>
      <span class="amount">Budget ${mny(budget)} · Actual ${mny(actual)} ·
        Bal ${mnySigned(bal)}</span></div>`;
  }
  const tabs = `<div class="cat-tabs money-cat-tabs" role="tablist"
      aria-label="Money categories">${MONEY_CAT_TABS.map((tab) => `
    <button type="button" role="tab"
      class="cat-tab ${t.key === tab.key ? "selected" : ""}"
      data-money-cat="${esc(tab.key)}">${esc(tab.label)}</button>`).join("")}
    </div>`;
  if (part === "tabs") return tabs;
  if (part === "summary") return summary;
  return tabs + summary;
}
// ---------- Quick-add from Money search (v26) ----------
// Type "petrol" -> the item appears below the search with its
// current actual. Enter an amount and tap ＋ Add: the amount is
// added ON TOP of the existing actual (existing + new amount) and
// recorded as a dated entry, so every addition has a record.
// "Set" mode sets the total instead (the difference is recorded
// as the entry, so the log still explains the change). Works for
// every Money item — expense, income, loan, investment, custom.
// Undo (↩ / Ctrl+Z) removes the recorded entry and the actual
// drops back. Totals / End Balance update via the sheet engine.
function quickItemEntries(ym, item) {
  return state.money
    .filter((e) => inMonth(e.date, ym) && e.type !== "transfer" &&
      (item.customKey
        ? e.customKey === item.customKey
        : item.row && !e.customKey &&
          (e.row === item.row ||
           (!e.row && SUB_ROW[e.sub] === item.row))))
    .sort((a, b) => (b.date || 0) - (a.date || 0));
}
function quickEntrySigned(e) {
  const amt = Number(e.amount) || 0;
  return e.type === "loan"
    ? (e.direction === "borrowed" ? Math.abs(amt) : -Math.abs(amt))
    : amt;
}
async function quickAddMoneyItem({ ym, name, group, type, row,
                                   customKey, currentActual,
                                   amount, mode, note, currency, rate }) {
  if (!guardMonthOpen(ym)) return null;
  const cur = currency === "LKR" ? "LKR" : "SAR";
  const useRate = Number(rate) > 0 ? Number(rate) : slRate();
  const amt = cur === "LKR" ? lkrToSar(amount, useRate) : round2(amount);
  if (!Number.isFinite(amt)) { toast("Please enter a valid amount"); return null; }
  if (!/^\d{4}-\d{2}$/.test(ym)) {
    toast("Quick-add works in a calendar month — open that month first.");
    return null;
  }
  const delta = mode === "set" ? round2(amt - (Number(currentActual) || 0))
                               : amt;
  if (!delta) {
    toast(mode === "set" ? "Actual is already " + money(amt)
                         : "Enter an amount to add");
    return null;
  }
  if (row === 136) {
    const saved = manualTransferDeltaEntry(ym, 136, delta, note);
    state.moneyQuickDraft = null;
    if (document.activeElement?.blur) document.activeElement.blur();
    render();
    return saved;
  }
  const g = moneyGroupByKey(group);
  const entryType = type || g?.type || "expense";
  // Date inside the viewed month so it counts there: today for
  // the current month, same day-of-month for past/forecast.
  const now = new Date();
  const date = ym === currentMonthKey() ? Date.now()
    : new Date(ym + "-" + String(Math.min(now.getDate(), 28))
        .padStart(2, "0") + "T12:00:00").getTime();
  const entry = {
    type: entryType, group, sub: name,
    direction: entryType === "loan"
      ? (delta >= 0 ? "borrowed" : "paid") : "",
    amount: entryType === "loan" ? Math.abs(delta) : delta,
    amountSar: entryType === "loan" ? Math.abs(delta) : delta,
    currency: cur, amountOriginal: round2(amount),
    rateUsed: cur === "LKR" ? useRate : null,
    date, note: String(note || "").trim(),
    quickAdd: true, quickMode: mode === "set" ? "set" : "add",
    addedBy: state.user ? state.user.username : "",
    createdAt: Date.now()
  };
  if (row) entry.row = row;
  if (customKey) entry.customKey = customKey;
  // Optimistic: entry + undo entry exist NOW, before the write
  // completes, so ↩ Undo is enabled immediately and Ctrl+Z works
  // even while Firestore is still syncing.
  const { doc: saved } = createDocOptimistic("money", entry);
  pushUndoEntry(
    `Quick ${mode === "set" ? "set" : "add"} — ${name} ` +
    `${delta >= 0 ? "+" : "−"}${money(Math.abs(delta))} (${planLabel(ym)})`,
    { docs: { money: { [saved.id]: null } } });
  state.moneyQuickDraft = null;
  // Blur the amount field so Ctrl+Z reaches the app undo handler
  // instead of the input's native text undo.
  if (document.activeElement?.blur) document.activeElement.blur();
  toast(`✓ ${name}: ${money(currentActual)} ` +
    `${delta >= 0 ? "+" : "−"} ${money(Math.abs(delta))} = ` +
    `${money(round2((Number(currentActual) || 0) + delta))} ` +
    (journalPendingCount() ? "syncing…" : "recorded"));
  render();
  return saved;
}

// Shared quick-add panel (v29): used by Money search results AND
// by direct click on any Money table item (name or Actual).
// Add on top / Set total, amount, note, entry records — same
// panel everywhere, not only from search.
const quickItemKey = (it) => it.customKey ? "c:" + it.customKey
                                          : "r:" + (it.row || it.name);
function decorateQuickItem(it, ym) {
  const g = moneyGroupByKey(it.group);
  it.type = it.type || g?.type || "expense";
  it.groupName = it.groupName || g?.name || it.group;
  it.key = quickItemKey(it);
  if (/bank charge/i.test(it.name)) it.type = "expense";
  it.quick = !it.isSubtotal && (it.type !== "transfer" || /bank charge/i.test(it.name)) &&
    it.row !== 31 && !/splitwise/i.test(it.name) &&
    /^\d{4}-\d{2}$/.test(ym);
  it.hint = it.row === 31 || /splitwise/i.test(it.name)
    ? "Splitwise follows its bank-account balance below"
    : it.type === "transfer"
      ? "Linked with 🏦 Bank transfer section — ＋ on the Linked line opens Record Transfer in Bank" : "";
  return it;
}
const quickOpenAttrs = (ym, it) =>
  `data-quick-open="${esc(it.key)}" data-qo-ym="${esc(ym)}" ` +
  `title="Tap to add / update — ＋ Add on top or Set total" ` +
  `role="button" tabindex="0"`;
function quickPanelHtml(ym, it, opts = {}) {
  const mode = state.moneyQuickMode === "set" ? "set" : "add";
  const entries = quickItemEntries(ym, it);
  const logOpen = state.moneyQuickLog === it.key;
  const draft = state.moneyQuickDraft?.key === it.key
    ? state.moneyQuickDraft : { amount: "", note: "" };
  const bal = it.budget - it.actual;
  const editAttrs = it.isSubtotal || it.virtual ? null : (f) => it.customKey
    ? `data-custom-amt="${esc(ym)}|${esc(it.customKey)}|${f}"`
    : `data-plan-row="${esc(ym)}|${it.row}|${f}"`;
  const cell = (field, value) => editAttrs
    ? `<span class="bva-amt" ${editAttrs(field)}
         title="Tap to edit — auto-saves">${mny(value)}</span>`
    : mny(value);
  const header = opts.header ? `<div class="bva-row search-result-row">
      <span class="bva-name">${moneyNameHtml(it.name,
        { row: it.row || null, ym,
          customKey: it.virtual ? null : (it.customKey || null) })}
        <small class="money-area">${esc(it.groupName)} · Budget / Actual / Bal — tap Budget to edit</small></span>
      <span class="bva-cell">${cell("budget", it.budget)}</span>
      <span class="bva-cell">${cell("actual", it.actual)}</span>
      <span class="bva-cell ${bal < 0 ? "money-over" : ""}">${mny(bal)}</span>
    </div>` : "";
  const log = logOpen ? `<div class="quick-log">
      ${entries.length ? entries.map((e) => `
        <div class="quick-log-row">
          <span>${esc(new Date(e.date).toLocaleDateString(undefined,
            { day: "numeric", month: "short" }))}${
            e.note ? " · " + esc(e.note) : ""}${
            e.quickAdd ? " · ⚡ quick" : ""}</span>
          <strong class="${quickEntrySigned(e) < 0 ? "neg" : ""}">${
            mnySigned(quickEntrySigned(e))}</strong>
          <button type="button" class="icon-btn"
            data-del-money="${esc(e.id)}"
            aria-label="Delete this record">🗑️</button>
        </div>`).join("")
      : `<div class="search-more">No entries recorded for
           ${esc(it.name)} in ${esc(planLabel(ym))} yet — the
           actual above is the sheet / opening amount.</div>`}
    </div>` : "";
  const quick = it.quick ? `
    <form class="quick-add" data-quick-form="${esc(it.key)}"
      data-quick-ym="${esc(ym)}" data-quick-name="${esc(it.name)}"
      data-quick-group="${esc(it.group)}" data-quick-type="${esc(it.type)}"
      data-quick-row="${it.row || ""}"
      data-quick-custom="${esc(it.customKey || "")}"
      data-quick-actual="${it.actual}">
      <div class="quick-mode" role="group" aria-label="Add or set">
        <button type="button" data-quick-mode="add"
          class="${mode === "add" ? "active" : ""}">＋ Add</button>
        <button type="button" data-quick-mode="set"
          class="${mode === "set" ? "active" : ""}">Set total</button>
      </div>
      <input class="quick-amount" name="amount" type="text" data-amount-input
        inputmode="decimal" autocomplete="off"
        placeholder="${mode === "set" ? "New total" : "Amount"}"
        value="${esc(draft.amount)}"
        aria-label="${mode === "set" ? "Set" : "Add"} amount for ${esc(it.name)}">
      <div class="quick-mode" role="group" aria-label="Currency">
        <button type="button" data-quick-currency="SAR" class="${state.moneyQuickCurrency!=="LKR"?"active":""}">SAR</button>
        <button type="button" data-quick-currency="LKR" class="${state.moneyQuickCurrency==="LKR"?"active":""}">LKR</button>
        ${state.moneyQuickCurrency==="LKR" ? `<label class="quick-rate">1 SAR = <input class="quick-rate-input" name="rate" type="text" data-amount-input inputmode="decimal" value="${esc(draft.rate || state.moneyQuickRate || slRate())}" aria-label="LKR per 1 SAR"> LKR</label>` : ""}
      </div>
      <input class="quick-note" name="note" type="text" autocomplete="off"
        placeholder="Note" value="${esc(draft.note)}"
        aria-label="Note for ${esc(it.name)}">
      <button type="submit" class="btn btn-primary quick-btn">${
        mode === "set" ? "Set" : "＋ Add"}</button>
      <button type="button" class="btn btn-small btn-ghost quick-log-btn"
        data-quick-log="${esc(it.key)}" aria-expanded="${logOpen}">
        🧾 ${entries.length} record${entries.length === 1 ? "" : "s"}</button>
      ${opts.close ? `<button type="button" class="btn btn-small btn-ghost"
        data-quick-close aria-label="Close update panel">✕</button>` : ""}
      ${isFutureMonth(ym) && !it.isSubtotal ? `<button type="button" class="btn btn-small btn-ghost" data-delete-forecast-amount="${esc(ym)}|${it.row||""}|${esc(it.customKey||"")}|${esc(it.name)}">🗑️ Delete forecast amount</button>` : ""}
    </form>
    <div class="quick-preview">${mode === "set"
      ? `Set actual total — now ${mny(it.actual)}`
      : `Adds on top — now ${mny(it.actual)}, new = ${mny(it.actual)} + amount${state.moneyQuickCurrency==="LKR" ? " (LKR ÷ rate = SAR, recorded with rate)" : ""}`}
    </div>` : (it.hint
      ? `<div class="quick-preview">${esc(it.hint)}</div>` : "");
  return header + quick + log;
}
function moneySearchResultsHtml(ym, s) {
  const q = (state.moneySearch || "").trim().toLowerCase();
  if (!q) return "";
  const comp = s.comp || {};
  const items = [];
  const seenRows = new Set();
  const plan = s.plan;
  const addItem = (it) => { items.push(decorateQuickItem(it, ym)); };
  if (plan?.lines?.some((l) => l.row)) {
    for (const l of plan.lines) {
      if (l.isHeader || l.group === "sheet-header" || l.row >= 143)
        continue;
      if (!groupInMoneyTab(l.group)) continue;
      if (l.group === "loan") continue; // one Loan line below
      if (!String(l.sub).toLowerCase().includes(q) &&
          !moneyDisplayName(l.sub, { row: l.row || null,
            customKey: l.custom ? customLineKey(l) : null })
            .toLowerCase().includes(q) &&
          !String(l.groupName || "").toLowerCase().includes(q)) continue;
      if (l.custom && !l.row) {
        addItem({ name: l.sub, group: l.group, groupName: l.groupName,
          type: l.type, customKey: customLineKey(l),
          budget: Number(l.budget) || 0,
          actual: customActualTotal(ym, l) });
      } else if (l.row && !seenRows.has(l.row)) {
        seenRows.add(l.row);
        const v = comp[l.row] || { budget: 0, actual: 0 };
        addItem({ name: l.row === 136 ? "SL Bank Charge" : l.sub,
          group: l.group, groupName: l.groupName,
          type: l.type, row: l.row, isSubtotal: !!l.isSubtotal,
          budget: v.budget, actual: v.actual });
      }
    }
  } else {
    for (const g of allMoneyGroups()) {
      if (!groupInMoneyTab(g.key)) continue;
      for (const sub of g.subs) {
        if (g.type === "transfer" || g.key === "loan" ||
            sub === "Internal Bank Charge") continue;
        if (!sub.toLowerCase().includes(q) &&
            !moneyDisplayName(sub, { row: SUB_ROW[sub] || null })
              .toLowerCase().includes(q)) continue;
        const r = SUB_ROW[sub] ||
          (g.key === "loan" ? loanSheetRow(sub) : null);
        if (!r || seenRows.has(r)) continue;
        seenRows.add(r);
        const v = comp[r] || { budget: 0, actual: 0 };
        addItem({ name: sub, group: g.key, groupName: g.name,
          type: g.type, row: r, budget: v.budget, actual: v.actual });
      }
    }
    for (const l of (plan?.lines || [])) {
      if (!l.custom || l.row || l.group === "loan" ||
          !groupInMoneyTab(l.group)) continue;
      if (!String(l.sub).toLowerCase().includes(q) &&
          !moneyDisplayName(l.sub, { customKey: customLineKey(l) })
            .toLowerCase().includes(q)) continue;
      addItem({ name: l.sub, group: l.group,
        groupName: moneyGroupByKey(l.group)?.name || l.group,
        type: l.type, customKey: customLineKey(l),
        budget: Number(l.budget) || 0,
        actual: customActualTotal(ym, l) });
    }
  }
  // v65: template-added items are searchable in every month,
  // even before Apply created the line there.
  for (const [label, meta] of Object.entries(
      state.moneyTemplates?.items || {})) {
    if (!meta?.group || meta.group === "loan" ||
        !groupInMoneyTab(meta.group)) continue;
    if (!label.toLowerCase().includes(q) &&
        !moneyDisplayName(label,
          { customKey: meta.key || templateItemKey(meta.group, label) })
          .toLowerCase().includes(q)) continue;
    if (items.some((it) => it.group === meta.group &&
        it.name.toLowerCase() === label.toLowerCase())) continue;
    const g = moneyGroupByKey(meta.group);
    if (!g) continue;
    const key = meta.key || templateItemKey(meta.group, label);
    const which = /single/i.test(plan?.livingWith || "")
      ? "single" : "family";
    addItem({ name: label, group: meta.group, groupName: g.name,
      type: g.type, customKey: key,
      budget: templateEffectiveValue(ensureTemplates(), which, label),
      actual: customEntriesTotal(ym, key) });
  }
  // v75: exactly one Loan line in Money search (persons are in
  // the Loan tab; a loan "new item" must not duplicate it).
  if (groupInMoneyTab("loan") &&
      ("loan".includes(q) ||
       moneyDisplayName("Loan", { row: 49 }).toLowerCase().includes(q)))
    addItem({ name: "Loan", group: "loan", groupName: "Loan",
      type: "loan", row: 49, isSubtotal: true,
      budget: comp[49]?.budget || 0, actual: comp[49]?.actual || 0 });
  // v63: the two Bank Transfer lines are searchable too.
  if (groupInMoneyTab("transfer") &&
      ("bank transfer manual".includes(q) ||
       "bank transfer linked".includes(q) || q === "bank" ||
       "bank transfer".includes(q))) {
    if ("bank transfer (manual)".includes(q) || q.length <= 13)
      addItem({ name: "Bank Transfer (Manual)", group: "transfer",
        groupName: "Bank Transfer", type: "expense", virtual: true,
        customKey: BANK_TRANSFER_MANUAL_KEY,
        budget: s.bankTransferManual?.budget || 0,
        actual: s.bankTransferManual?.actual || 0 });
    if ("bank transfer (linked)".includes(q) || q.length <= 13)
      addItem({ name: "Bank Transfer (Linked)", group: "transfer",
        groupName: "Bank Transfer", type: "transfer", virtual: true,
        budget: s.bankTransferLinked?.budget || 0,
        actual: s.bankTransferLinked?.actual || 0 });
  }
  // Internal/SL bank charges: Bank tab only (v56).
  const rowHtml = (it) => {
    const bal = it.budget - it.actual;
    const editAttrs = it.isSubtotal || it.virtual ? null : (f) => it.customKey
      ? `data-custom-amt="${esc(ym)}|${esc(it.customKey)}|${f}"`
      : `data-plan-row="${esc(ym)}|${it.row}|${f}"`;
    const cell = (field, value) => editAttrs
      ? `<span class="bva-amt" ${editAttrs(field)}
           title="Tap to edit — auto-saves">${mny(value)}</span>`
      : mny(value);
    const quick = quickPanelHtml(ym, it);
    const log = "";
    return `<div class="search-result-item">
      <div class="bva-row search-result-row">
        <span class="bva-name">${moneyNameHtml(it.name,
          { row: it.row || null, ym,
            customKey: it.virtual ? null : (it.customKey || null) })}
          <small class="money-area">${esc(it.groupName)}</small></span>
        <span class="bva-cell">${cell("budget", it.budget)}</span>
        <span class="bva-cell">${cell("actual", it.actual)}</span>
        <span class="bva-cell ${bal < 0 ? "money-over" : ""}">${mny(bal)}</span>
      </div>${quick}${log}</div>`;
  };
  const shown = items.slice(0, 15);
  return `<div class="money-search-results" role="region"
      aria-label="Search results">
    <div class="search-results-head">${items.length}</div>
    ${items.length ? `<div class="bva-row bva-head search-head">
        <span class="bva-name">Item</span><span class="bva-cell">Budget</span>
        <span class="bva-cell">Actual</span><span class="bva-cell">Bal</span>
      </div>${shown.map(rowHtml).join("")}${
        items.length > shown.length
          ? `<div class="search-more">+ ${items.length - shown.length} more below in the table</div>`
          : ""}`
      : `<div class="search-more">No item matches — try another name,
          or ＋ New item.</div>`}
  </div>`;
}
const INTERNAL_CHARGE_KEY = "bank-charge:internal";
const BANK_TRANSFER_MANUAL_KEY = "bank-transfer:manual";
function internalChargeItem(ym) {
  // Plus charges on account-to-account (non-SL) transfers,
  // which feed Bank Transfer expense (row 141) the same way.
  const transferCharges = round2(state.money
    .filter((e) => e.type === "transfer" && !e.ledgerOnly &&
      e.toAccount !== "sl-bank" && e.fromAccount !== "sl-bank" &&
      inMonth(e.date, ym))
    .reduce((t, e) => t + (Number(e.chargesSar ?? e.charges) || 0), 0));
  return decorateQuickItem({ name: "Internal Bank Charge",
    group: "misc", groupName: "Misc Expense", type: "expense",
    customKey: INTERNAL_CHARGE_KEY, virtual: true, budget: 0,
    actual: round2(customEntriesTotal(ym, INTERNAL_CHARGE_KEY) +
      transferCharges) }, ym);
}
function budgetVsActualHtml(ym, s) {
  const plan = s.plan;
  const comp = s.comp || {};
  const q = (state.moneySearch || "").trim().toLowerCase();
  const amt = (row, field, value, editable) => editable
    ? `<span class="bva-amt" data-plan-row="${esc(ym)}|${row}|${field}"
         title="Tap to edit — auto-saves">${mny(value)}</span>`
    : mny(value);
  const rowHtml = (label, row, opts = {}) => {
    const v = comp[row] || { budget: 0, actual: 0 };
    const bal = v.budget - v.actual;
    // Direct click (v29): tapping the item name or its Actual
    // opens the same quick-add panel as search (Add on top /
    // Set total / note / records). Budget tap-edit stays.
    const it = opts.item && !opts.item.isSubtotal
      ? decorateQuickItem({ ...opts.item, row,
          budget: v.budget, actual: v.actual }, ym) : null;
    const open = it && state.moneyQuickOpen === it.key;
    const nameHtml = it
      ? `<span class="bva-name">${moneyNameHtml(label, { row, ym })}${
          opts.extra || ""}<button type="button" class="quick-plus-btn"
          ${quickOpenAttrs(ym, it)}
          aria-label="Add expense to ${esc(label)}"
          title="＋ Add expense to ${esc(label)}">＋</button></span>`
      : `<span class="bva-name">${moneyNameHtml(label, { row, ym })}${
          opts.extra || ""}</span>`;
    const actualHtml = it
      ? `<span class="bva-cell bva-clickable" ${quickOpenAttrs(ym, it)}>${
          mny(v.actual)}</span>`
      : `<span class="bva-cell">${amt(row, "actual", v.actual, opts.editable)}</span>`;
    return `<div class="bva-row ${opts.cls || ""} ${open ? "bva-open" : ""}">
      ${nameHtml}
      <span class="bva-cell">${amt(row, "budget", v.budget, opts.editable)}</span>
      ${actualHtml}
      <span class="bva-cell ${bal < 0 ? "money-over" : ""}">${mny(bal)}</span>
    </div>` + (open
      ? `<div class="direct-quick-panel">${quickPanelHtml(ym, it,
          { header: true, close: true })}</div>` : "");
  };
  const head = `<div class="bva-row bva-head"><span class="bva-name">Item</span>
    <span class="bva-cell">Budget</span><span class="bva-cell">Actual</span>
    <span class="bva-cell">Bal</span></div>`;
  // Custom (new) items: editable name/budget/actual in place,
  // deletable, included in the group subtotal by the engine.
  const customRowHtml = (l) => {
    const key = customLineKey(l);
    const actualTotal = customActualTotal(ym, l);
    const bal = (Number(l.budget) || 0) - actualTotal;
    const cell = (field, value) =>
      `<span class="bva-amt" title="Tap to edit — auto-saves"
        data-custom-amt="${esc(ym)}|${esc(key)}|${field}">${
        mny(value)}</span>`;
    const it = decorateQuickItem({ name: l.sub, group: l.group,
      groupName: l.groupName, type: l.type, customKey: key,
      budget: Number(l.budget) || 0, actual: actualTotal }, ym);
    const open = state.moneyQuickOpen === it.key;
    return `<div class="bva-row bva-custom ${open ? "bva-open" : ""}">
      <span class="bva-name">${moneyNameHtml(l.sub,
        { customKey: key, ym })}
        <button type="button" class="quick-plus-btn"
          ${quickOpenAttrs(ym, it)}
          aria-label="Add expense to ${esc(l.sub)}"
          title="＋ Add expense to ${esc(l.sub)}">＋</button>
        
        <button type="button" class="icon-btn"
          data-del-custom="${esc(ym)}|${esc(key)}"
          aria-label="Remove ${esc(l.sub)}">🗑️</button></span>
      <span class="bva-cell">${cell("budget", l.budget)}</span>
      <span class="bva-cell bva-clickable" ${quickOpenAttrs(ym, it)}>${
        mny(actualTotal)}</span>
      <span class="bva-cell ${bal < 0 ? "money-over" : ""}">${mny(bal)}</span>
    </div>` + (open
      ? `<div class="direct-quick-panel">${quickPanelHtml(ym, it,
          { header: true, close: true })}</div>` : "");
  };
  const customsFor = (groupKey) => groupKey === "loan" ? []
    : (plan?.lines || []).filter(
    (l) => l.custom && !l.row && l.group === groupKey &&
      (!q || String(l.sub).toLowerCase().includes(q) ||
       moneyDisplayName(l.sub, { customKey: customLineKey(l) })
         .toLowerCase().includes(q)));
  // v212: TOTAL row under its particular section — plain row,
  // never a separate box and never an input.
  const totalRow = (label, v, cls = "") => {
    const b = Number(v?.budget) || 0, a = Number(v?.actual) || 0;
    const bal = b - a;
    return `<div class="bva-row bva-subtotal bva-total-under ${cls}">
      <span class="bva-name">${esc(label)}</span>
      <span class="bva-cell">${mny(b)}</span>
      <span class="bva-cell">${mny(a)}</span>
      <span class="bva-cell ${bal < 0 ? "money-over" : ""}">${mny(bal)}</span>
    </div>`;
  };
  const customsHtml = (g) => !g || g.type === "transfer" ? ""
    : customsFor(g.key).map(customRowHtml).join("");
  const customsTotal = (g) => !g ? null : customsFor(g.key).reduce(
    (t, l) => ({ budget: t.budget + (Number(l.budget) || 0),
                 actual: t.actual + customActualTotal(ym, l) }),
    { budget: 0, actual: 0 });
  const newItemBtn = (g) => {
    if (!g || g.type === "transfer") return "";
    const draftHere = state.newItemDraft?.ym === ym &&
      state.newItemDraft?.group === g.key;
    return (draftHere ? newItemDraftHtml(ym) : "") +
      `<div class="new-item-row">
        <button type="button" class="btn btn-small btn-ghost"
          data-new-item="${esc(g.key)}">＋ New</button>
      </div>`;
  };
  const allTab = moneyCatTab().key === "all" && !q;
  // Grand totals live under their last component section:
  // Total Income under Loan (Income + Loan), Total Expenses +
  // End Balance under Bank Transfer; In hand/Tally at top (v230).
  const grandIncomeHtml = () => allTab
    ? totalRow("TOTAL — Total Income", comp[3], "bva-grand-total") : "";
  // v230: In hand + Tally moved to the TOP of Money (frozen
  // header, moneyTallyTopHtml) — no longer under Bank Transfer.
  const grandExpensesHtml = () => {
    if (!allTab) return "";
    return budgetAdjustmentHtml(ym, s) +
      totalRow("TOTAL — Total Expenses", comp[4], "bva-grand-total") +
      `<button type="button" class="bva-row bva-subtotal bva-total-under bva-grand-total bva-total-click"
        data-end-balance-month="${esc(ym)}"
        title="Tap: Total Expenses breakdown">
        <span class="bva-name">End Balance ›</span>
        <span class="bva-cell">${mny(comp[5]?.budget || 0)}</span>
        <span class="bva-cell">${mny(comp[5]?.actual || 0)}</span>
        <span class="bva-cell">${mny((comp[5]?.budget || 0) -
          (comp[5]?.actual || 0))}</span></button>`;
  };
  const groupCard = (title, g, rows, totals = "") =>
    `<div class="card money-budget-card">
      <div class="budget-head"><span>${esc(title)}</span></div>
      ${head}${rows}${customsHtml(g)}${totals}${newItemBtn(g)}</div>`;

  let html = "";
  const shownGroups = new Set();
  if (plan && Array.isArray(plan.lines) &&
      plan.lines.some((l) => l.row)) {
    // Every sheet row, in sheet order, grouped as in the sheet.
    let currentGroup = null, currentKey = null, rows = "", totals = "";
    const flush = () => {
      if (currentGroup && (rows || totals) && groupInMoneyTab(currentKey)) {
        const g = currentKey === "loan" ? null
          : moneyGroupByKey(currentKey) ||
          allMoneyGroups().find((x) => x.name === currentGroup);
        if (g) shownGroups.add(g.key);
        // v212: section TOTAL under its items (+ customs), then
        // grand total under its last component section.
        let t = totals;
        if (!t && g && !q) {
          const sr = Object.entries(SUBTOTAL_GROUP)
            .find(([, grp]) => grp === g.key)?.[0];
          if (sr) t = totalRow("TOTAL — " + g.name, comp[sr]);
          else if (g.key === "wedding")
            t = totalRow("TOTAL — Wedding", comp[97]);
          else if (customsFor(g.key).length)
            t = totalRow("TOTAL — " + g.name, customsTotal(g));
        }
        if (currentKey === "loan")
          t = totalRow("TOTAL — Loan", comp[49]) + grandIncomeHtml();
        if (currentKey === "transfer")
          t = totalRow("TOTAL — Bank Transfer", comp[141]) +
            grandExpensesHtml();
        const startRow = currentKey === "income" && allTab
          ? totalRow("Starting", comp[2], "bva-starting-row") : "";
        html += groupCard(currentGroup, g, startRow + rows, t);
      }
      rows = ""; totals = "";
    };
    let loanLineInserted = false;
    let transferLineInserted = false;
    for (const l of plan.lines) {
      if (l.isHeader || l.group === "sheet-header") continue;
      if (l.row >= 143) continue; // derived plugs, see summary
      // v50: Loan detail lives in Loan tab — Money one line only.
      if (l.group === "loan") {
        if (!loanLineInserted && groupInMoneyTab("loan")) {
          if ("Loan" !== currentGroup) {
            flush(); currentGroup = "Loan"; currentKey = "loan";
          }
          rows += loanOneLineHtml(ym, s);
          loanLineInserted = true;
        }
        continue;
      }
      // v56: transfer detail + bank charges live in Bank tab;
      // Money keeps the two Bank Transfer lines (Manual + Linked, under Expenses).
      if (l.group === "transfer" || l.group === "transfer-info" ||
          l.group === "subtotal-transfer" ||
          l.group === "subtotal-transfer-to-sl" ||
          l.group === "subtotal-sl-accounts" ||
          [135,136,137,138,139,140,141].includes(l.row)) {
        if (!transferLineInserted && groupInMoneyTab("transfer") &&
            (!q || "bank transfer (manual) (linked)".includes(q) ||
             "transfer".includes(q))) {
          if ("Bank Transfer" !== currentGroup) {
            flush(); currentGroup = "Bank Transfer"; currentKey = "transfer";
          }
          rows += transferOneLineHtml(ym, s);
          transferLineInserted = true;
        }
        continue;
      }
      if (q && !l.isSubtotal && !String(l.sub).toLowerCase().includes(q) &&
          !moneyDisplayName(l.sub, { row: l.row || null,
            customKey: l.custom ? customLineKey(l) : null })
            .toLowerCase().includes(q) &&
          !String(l.groupName || "").toLowerCase().includes(q)) continue;
      const gName = l.groupName || l.group;
      if (false && l.row === 93 && currentKey === "misc" &&
          groupInMoneyTab("misc") &&
          (!q || "internal bank charge".includes(q))) {
        const it = internalChargeItem(ym);
        const open = state.moneyQuickOpen === it.key;
        rows += `<div class="bva-row ${open ? "bva-open" : ""}">
          <span class="bva-name"><span class="bva-clickable"
            ${quickOpenAttrs(ym, it)}>Internal Bank Charge</span>
            <button type="button" class="quick-plus-btn"
              ${quickOpenAttrs(ym, it)}
              aria-label="Add Internal Bank Charge"
              title="＋ Add Internal Bank Charge">＋</button></span>
          <span class="bva-cell">${mny(0)}</span>
          <span class="bva-cell bva-clickable"
            ${quickOpenAttrs(ym, it)}>${mny(it.actual)}</span>
          <span class="bva-cell ${-it.actual < 0 ? "money-over" : ""}">${
            mny(-it.actual)}</span></div>` + (open
          ? `<div class="direct-quick-panel">${quickPanelHtml(ym, it,
              { header: true, close: true })}</div>` : "");
      }
      if (gName !== currentGroup) {
        flush(); currentGroup = gName; currentKey = l.group;
      }
      const editable = !l.isSubtotal;
      let extra = "";
      if (l.row === 57 && isCurrentOrFutureMonth(ym) && s.foodDetail)
        extra = ` <small class="money-area">🛒 ${mny(s.foodDetail.groceries)} · 🍽️ ${mny(s.foodDetail.dineout)}</small>`;
      if (l.custom)
        extra += ` <button type="button" class="icon-btn"
          data-del-plan-line="${esc(ym)}|${esc(l.group)}|${esc(l.sub)}"
          aria-label="Remove item">🗑️</button>`;
      const dispName = l.row === 136 ? "SL Bank Charge" : l.sub;
      if (l.isSubtotal) {
        // Held back so the TOTAL sits under every item + custom
        // item of this section, not above the custom items.
        totals += totalRow(/^total/i.test(dispName) ? dispName
          : "TOTAL — " + dispName, comp[l.row]);
      } else rows += rowHtml(dispName, l.row,
        { cls: "", editable, extra,
          item: { name: dispName, group: l.group,
            groupName: l.groupName, type: l.type } });
    }
    flush();
    // Groups with custom items / an open draft but no sheet card
    // this month still get their card + ＋ New item button.
    for (const g of allMoneyGroups()) {
      if (!groupInMoneyTab(g.key)) continue;
      // v75: never a second Loan card from custom loan lines.
      if (g.type === "transfer" || g.key === "loan" ||
          shownGroups.has(g.key)) continue;
      if (customsFor(g.key).length ||
          (state.newItemDraft?.ym === ym &&
           state.newItemDraft?.group === g.key)) {
        shownGroups.add(g.key);
        html += groupCard(g.emoji + " " + g.name, g, "",
          customsFor(g.key).length
            ? totalRow("TOTAL — " + g.name, customsTotal(g)) : "");
      }
    }
    // One clear ＋ New item entry point under the table too.
    if (moneyCatTab().key !== "all" && !shownGroups.size)
      html += `<div class="card empty">No items in
        ${esc(moneyCatTab().label)} for ${esc(planLabel(ym))}` +
        (q ? ` matching “${esc(state.moneySearch.trim())}”` : "") + `.</div>`;
    html += `<button type="button" class="btn btn-primary btn-block"
      data-new-item="daily-living" style="margin:4px 0 14px">
      ＋ New item in Money</button>`;
    return html;
  }
  // No imported plan: full structure with separate budgets,
  // custom items and ＋ New item per group.
  for (const g of allMoneyGroups()) {
    if (!groupInMoneyTab(g.key)) continue;
    if (g.key === "loan") {
      html += groupCard(g.emoji + " " + g.name, null,
        loanOneLineHtml(ym, s),
        totalRow("TOTAL — Loan", comp[49]) + grandIncomeHtml());
      continue;
    }
    if (g.type === "transfer") {
      if (groupInMoneyTab("transfer"))
        html += groupCard(g.emoji + " " + g.name, null,
          transferOneLineHtml(ym, s),
          totalRow("TOTAL — Bank Transfer", comp[141]) +
            grandExpensesHtml());
      continue;
    }
    const subs = g.subs.filter((sub) =>
      !q || sub.toLowerCase().includes(q));
    if (!subs.length && !customsFor(g.key).length &&
        state.newItemDraft?.group !== g.key) continue;
    const sr = Object.entries(SUBTOTAL_GROUP)
      .find(([, grp]) => grp === g.key)?.[0];
    const secTotal = sr ? totalRow("TOTAL — " + g.name, comp[sr])
      : g.key === "wedding" ? totalRow("TOTAL — Wedding", comp[97])
      : customsFor(g.key).length
        ? totalRow("TOTAL — " + g.name, customsTotal(g)) : "";
    const startRow = g.key === "income" && allTab
      ? totalRow("Starting", comp[2], "bva-starting-row") : "";
    html += groupCard(g.emoji + " " + g.name, g, startRow +
      subs.map((sub) => {
        if (sub === "Internal Bank Charge") { if (true) return "";
          const it = internalChargeItem(ym);
          const open = state.moneyQuickOpen === it.key;
          return `<div class="bva-row ${open ? "bva-open" : ""}">
            <span class="bva-name"><span class="bva-clickable"
              ${quickOpenAttrs(ym, it)}>Internal Bank Charge</span>
              <button type="button" class="quick-plus-btn"
                ${quickOpenAttrs(ym, it)}
                aria-label="Add Internal Bank Charge">＋</button></span>
            <span class="bva-cell">${mny(0)}</span>
            <span class="bva-cell bva-clickable"
              ${quickOpenAttrs(ym, it)}>${mny(it.actual)}</span>
            <span class="bva-cell ${-it.actual < 0 ? "money-over" : ""}">${
              mny(-it.actual)}</span></div>` + (open
            ? `<div class="direct-quick-panel">${quickPanelHtml(ym, it,
                { header: true, close: true })}</div>` : "");
        }
        const r = sub === "SL Bank Charge" ? 136 : (SUB_ROW[sub] ||
          (g.key === "loan" ? loanSheetRow(sub) : null));
        return r ? rowHtml(sub, r, { editable: true,
          item: { name: sub, group: g.key, groupName: g.name,
                  type: g.type } }) : "";
      }).join(""), secTotal);
  }
  return html;
}

// Loan cumulative balances, end-balance chart, export, templates.
function loanCumulativeHtml(ym) {
  const months = availableMoneyMonths().filter((k) => k <= ym || ym.startsWith("previous"));
  const totals = {};
  for (const k of availableMoneyMonths()) {
    if (k > ym && !ym.startsWith("previous")) break;
    const plan = state.monthPlans[k];
    if (!plan?.lines) continue;
    for (const l of plan.lines)
      if (l.group === "loan" && !l.isSubtotal)
        totals[l.sub] = (totals[l.sub] || 0) + (Number(l.actual) || 0);
    if (k === ym) break;
  }
  void months;
  const rows = Object.entries(totals).filter(([, v]) => Math.abs(v) > 0.005)
    .sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]));
  if (!rows.length) return "";
  return `<div class="card money-budget-card">
    <div class="budget-head"><span>🤝 Loan</span></div>
    ` +
    rows.map(([name, v]) => `<div class="money-sub-row">
      <span class="money-sub-name">${esc(name)}</span>
      <span class="money-sub-spent ${v < 0 ? "money-over" : "money-in"}">${mny(v)}</span>
    </div>`).join("") + `</div>`;
}
function endBalanceChartHtml() {
  const all = computeAllMonths();
  const keys = availableMoneyMonths()
    .filter((k) => /^\d{4}-\d{2}$/.test(k)).slice(-12);
  if (keys.length < 2) return `<div class="forecast-strip">
    <div class="forecast-strip-head">
      <span class="forecast-strip-title">End Balance — forecast</span>
    </div>
    <button type="button" class="forecast-chip forecast-add"
      data-add-forecast>
      <span class="fc-month">＋ Add forecast month</span>
      <span class="fc-end">${esc(monthLabel(nextForecastMonthKey()))}</span>
    </button></div>`;
  const vals = keys.map((k) => all[k]?.comp[5]?.actual || 0);
  const max = Math.max(...vals.map(Math.abs), 1);
  return `<div class="card money-budget-card">
    <div class="budget-head"><span>📈 End Balance</span></div>
    <div class="end-chart">${keys.map((k, i) => `
      <button type="button" class="end-bar-wrap end-bar-click" data-end-balance-month="${esc(k)}" title="${esc(planLabel(k))}: ${money(vals[i])} — tap: Total Expenses">
        <div class="end-bar ${vals[i] < 0 ? "over" : ""}"
          style="height:${Math.max(4, Math.round(Math.abs(vals[i]) / max * 64))}px"></div>
        <small>${esc(k.slice(2))}</small></button>`).join("")}
    </div></div>`;
}
// ---------- Bank accounts & transfers ----------
// Account names are from the sheet's Actual Expense account area
// (SAB / SNB / Al Rajhi / Barq / STC Bank / On hand KSA / SL Bank).
// Balances are NEVER in code: they come from the private import
// (anchor) or the owner typing them. Balance = anchor (opening)
// balance + EVERY app transfer movement (v67, any date); imported
// Excel transfers are ledgerOnly so history is not double-counted.
// Editing a balance stores typed value minus existing movements.
// Stored in money/sys-accounts (owner-only by rules).
const DEFAULT_ACCOUNTS = [
  { id: "sab", name: "SAB", currency: "SAR", emoji: "🏦" },
  { id: "snb", name: "SNB", currency: "SAR", emoji: "🏦" },
  { id: "al-rajhi", name: "Al Rajhi", currency: "SAR", emoji: "🏦" },
  { id: "barq", name: "Barq", currency: "SAR", emoji: "📱" },
  { id: "stc-bank", name: "STC Bank", currency: "SAR", emoji: "📱" },
  { id: "on-hand", name: "On Hand (KSA)", currency: "SAR", emoji: "💵" },
  { id: "others", name: "Others / with me or others", currency: "SAR", emoji: "👛" },
  { id: "splitwise", name: "Splitwise", currency: "SAR", emoji: "🧾" },
  { id: "sl-bank", name: "SL Bank", currency: "LKR", emoji: "🇱🇰" }
];
// Sheet in-hand total (Actual BQ8) = KSA Bank (BQ5: SAB+SNB+
// Al Rajhi+Barq+Others+STC) + On Hand (BQ6) + SL Bank SAR value
// (BQ7 = -BQ140, LKR/base rate). Splitwise (BQ4) is a loan
// balance, NOT in-hand cash — it feeds Loan row 31 instead.
// Real anchor? Only a genuine finite number counts. Blank "",
// null, booleans, NaN and junk strings are MISSING — never a
// false 0.00 balance. A stored numeric string ("0", "8726.60")
// is real, including a true zero anchor.
function validAnchorValue(v) {
  if (typeof v === "number") return Number.isFinite(v);
  if (typeof v === "string" && v.trim() !== "")
    return Number.isFinite(Number(v.replace(/,/g, "")));
  return false;
}
const anchorNumber = (v) =>
  validAnchorValue(v) ? Number(String(v).replace(/,/g, "")) : 0;
// Any real anchor present? An accounts doc that exists but
// carries accounts:null/[] (wiped by an old app version) is NOT
// ready: totals/variance must show —, never a false 0 / −tally.
// A deleted tombstone's kept anchor does not count.
function hasAccountAnchors(list) {
  return Array.isArray(list) && list.some((a) => a &&
    !a.deleted && validAnchorValue(a.anchorBalance));
}
function accountsReady() {
  // Totals are ready only when EVERY live account has a real
  // anchor; one missing balance would silently count as 0 in
  // Total in hand / Tally. Partial anchors still display their
  // real balances (see accountsHtml) with totals as —.
  if (!state.accountsLoaded) return false;
  const live = accountList();
  return live.length > 0 && live.every((a) => a.hasAnchor);
}
// v94: Firestore rejects ANY undefined field value with
// invalid-argument ("Unsupported field value: undefined").
// Account entries are built by spreading defaults/saved/backup
// objects, so a missing anchorDate/emoji/slBaseRate could ride
// along as undefined and kill Restore/saveAccounts. Every
// sys-accounts write now goes through this whitelist sanitizer:
// only known fields, only defined finite values, no hasAnchor
// or other in-memory-only keys.
function sanitizeAccountForWrite(a) {
  if (!a || !a.id) return null;
  const out = {
    id: String(a.id),
    name: String(a.name || a.id),
    currency: String(a.currency || "SAR"),
    emoji: String(a.emoji || "🏦")
  };
  if (validAnchorValue(a.anchorBalance))
    out.anchorBalance = anchorNumber(a.anchorBalance);
  const anchorDate = Number(a.anchorDate);
  if (Number.isFinite(anchorDate) && anchorDate > 0)
    out.anchorDate = anchorDate;
  if (a.deleted) {
    out.deleted = true;
    const deletedAt = Number(a.deletedAt);
    if (Number.isFinite(deletedAt) && deletedAt > 0)
      out.deletedAt = deletedAt;
  }
  return out;
}
function sanitizeAccountsForWrite(list) {
  const byId = new Map();
  for (const a of Array.isArray(list) ? list : []) {
    const clean = sanitizeAccountForWrite(a);
    if (clean) byId.set(clean.id, clean);
  }
  return [...byId.values()];
}
function sanitizeAccountsPayload(accounts, slBaseRate, marker) {
  const payload = { accounts: sanitizeAccountsForWrite(accounts) };
  const rate = Number(slBaseRate);
  if (Number.isFinite(rate) && rate > 0) payload.slBaseRate = rate;
  // Explicit null clears the marker (Undo); undefined omits it
  // so a merge write can never fail or clear it by accident.
  if (marker === null) payload.splitwiseRolloverMonth = null;
  else if (typeof marker === "string" && marker)
    payload.splitwiseRolloverMonth = marker;
  return payload;
}
// Fill missing/invalid anchors from a backup list. Server names,
// currencies and deleted tombstones always win; only the anchor
// (and its date) is restored where the server value is missing.
function mergeAccountsWithBackup(serverList, backupList) {
  const server = Array.isArray(serverList) ? serverList : [];
  if (!hasAccountAnchors(backupList))
    return { accounts: server, filled: false };
  const bakById = new Map(backupList
    .filter((a) => a && a.id && !a.deleted &&
      validAnchorValue(a.anchorBalance))
    .map((a) => [a.id, a]));
  let filled = false;
  const accounts = server.map((a) => {
    if (!a || a.deleted || validAnchorValue(a.anchorBalance))
      return a;
    const bak = bakById.get(a.id);
    if (!bak) return a;
    filled = true;
    return { ...a, anchorBalance: anchorNumber(bak.anchorBalance),
      anchorDate: Number(bak.anchorDate) || a.anchorDate || 0 };
  });
  // Backup accounts absent from the server list entirely
  // (partial wipe dropped the entry) come back too.
  for (const bak of bakById.values()) {
    if (!accounts.some((a) => a && a.id === bak.id)) {
      accounts.push({ ...bak,
        anchorBalance: anchorNumber(bak.anchorBalance) });
      filled = true;
    }
  }
  return { accounts, filled };
}
// This-phone backup of the anchors (owner device only, keyed by
// workspace) so a server-side wipe can self-heal on next load
// instead of showing "Set balance" until a manual re-import.
function accountsBackupKey(fid = state.familyId) {
  return "fgAccountsBackup:" + (fid || "");
}
function readAccountsBackupFor(fid) {
  if (DEMO_MODE || !fid) return null;
  try {
    const bak = JSON.parse(
      localStorage.getItem(accountsBackupKey(fid)) || "null");
    return bak && hasAccountAnchors(bak.accounts) ? bak : null;
  } catch (e) { return null; }
}
function hasAccountsBackupFor(fid) {
  return !!readAccountsBackupFor(fid);
}
function readAccountsBackup() {
  return readAccountsBackupFor(state.familyId);
}
function backupAccounts() {
  if (DEMO_MODE || !state.familyId ||
      !hasAccountAnchors(state.accounts)) return;
  try {
    // Never downgrade a fuller backup: a partial in-memory list
    // (one balance just set, snapshot still incomplete) merges
    // over the old backup instead of replacing it, so the other
    // anchors survive for restore. Current valid anchors and
    // deleted tombstones win.
    const prev = readAccountsBackup();
    const merged = mergeAccountsWithBackup(state.accounts,
      prev?.accounts).accounts;
    localStorage.setItem(accountsBackupKey(), JSON.stringify({
      accounts: sanitizeAccountsForWrite(merged),
      slBaseRate: Number(state.slBaseRate) > 0
        ? Number(state.slBaseRate) : 80,
      splitwiseRolloverMonth: state.splitwiseRolloverMonth ||
        prev?.splitwiseRolloverMonth || null,
      savedAt: Date.now() }));
  } catch (e) { /* storage full/blocked: backup is best-effort */ }
}
let accountsHealKey = null;
async function maybeHealAccounts() {
  if (DEMO_MODE || !isOwner() ||
      !hasAccountAnchors(state.accounts)) return;
  const key = state.familyId + ":" +
    JSON.stringify(state.accounts).length + ":" +
    state.accounts.reduce((t, a) =>
      t + anchorNumber(a?.anchorBalance), 0);
  if (accountsHealKey === key) return; // once per session/anchors
  accountsHealKey = key;
  try {
    const payload = sanitizeAccountsPayload(state.accounts,
      state.slBaseRate, state.splitwiseRolloverMonth);
    await fb.fsMod.setDoc(docRef("money", ACCOUNTS_DOC_ID),
      payload, { merge: true });
    console.warn("accounts doc was empty — healed from backup");
  } catch (e) { console.warn("accounts heal", e); }
}
// v38: SL transfer / SL Bank SAR conversion ALSO uses the
// manual rate (1 SAR = 80 LKR, Excel BQ4/BQ7): SL Bank SAR =
// LKR / manual rate (80,005.04 / 80 = 1,000.06), so Total in
// hand (10,095.92) and Variance (0) match the sheet naturally.
// The weighted average transfer rate (88.09) is information
// only, shown in the Transfer tab ledger.
function slSarEquivalent(lkr){ return lkrToSar(lkr, slRate()); }
// Saudi (KSA) accounts an SL transfer can come from / go to.
const SAUDI_ACCOUNT_IDS = ["sab", "snb", "al-rajhi", "barq",
  "stc-bank", "on-hand", "others"];
// First live Saudi account (SAB may have been deleted/renamed).
const saudiFallback = (accts) =>
  (accts || accountList()).find((a) =>
    SAUDI_ACCOUNT_IDS.includes(a.id))?.id || "sab";
// One source of truth for a transfer's linked amounts (v41).
// amount = sent in the From currency; charges are also in the
// From currency and deduct from that same account. Rate is
// always LKR per 1 SAR for SL transfers. Returns the derived
// fields stored on the entry, or null if invalid (same account,
// SL transfer without a Saudi side, cross-currency without a
// rate). Balances/rows/ledger all derive from these fields, so
// editing or deleting the entry reverses every account exactly.
function transferDerived(fromId, toId, amount, rate, charges) {
  const from = accountById(fromId), to = accountById(toId);
  const amt = Math.round((Number(amount) || 0) * 100) / 100;
  const chg = Number.isFinite(Number(charges))
    ? Math.round(Number(charges) * 100) / 100 : 0;
  if (!from || !to || from.id === to.id || !(amt > 0) || chg < 0)
    return null;
  const toSl = to.id === "sl-bank", fromSl = from.id === "sl-bank";
  if ((toSl && !SAUDI_ACCOUNT_IDS.includes(from.id)) ||
      (fromSl && !SAUDI_ACCOUNT_IDS.includes(to.id))) return null;
  let r = Number(rate) || 0;
  if (r > 0 && r < 1) r = 1 / r; // legacy SL->SAR rate was SAR/LKR
  let received;
  if (from.currency === to.currency) received = amt;
  else if (!(r > 0)) return null;
  else received = toSl ? Math.round(amt * r * 100) / 100
                       : Math.round(amt / r * 100) / 100;
  // LKR charges convert at the manual rate (his conversion
  // rule), so Total in hand and End Balance move together.
  const chargesSar = from.currency === "LKR"
    ? Math.round(chg / slRate() * 100) / 100 : chg;
  return {
    sub: toSl ? "To SL" : fromSl ? "From SL" : "Between accounts",
    amount: amt, receivedAmount: received,
    sarSent: toSl ? amt : fromSl ? -received : null,
    lkrReceived: toSl ? received : fromSl ? -amt : null,
    slLedger: toSl || fromSl,
    rate: from.currency === to.currency ? null
      : Math.round(r * 10000) / 10000,
    charges: chg, chargesSar,
    chargesCurrency: from.currency };
}

// v56: a Transfer amount typed manually in Money (row 135 To SL
// / row 136 SL Bank Charge actual) becomes ONE linked transfer
// entry — the same entry shown in Bank -> SL Transfer Ledger.
// The plan line is NOT also changed, so Money rows, ledger and
// (once From account is selected in Bank) both bank balances
// move from this single entry: no double count. Until the From
// Saudi account is selected the entry is pendingAccountLink:
// it counts in Money + ledger, accounts do not move yet, and
// Bank prompts to select the account.
function manualTransferDeltaEntry(ym, row, delta, note) {
  const d = round2(delta);
  if (!d) return null;
  const now = new Date();
  const date = ym === currentMonthKey() ? Date.now()
    : new Date(ym + "-" + String(Math.min(now.getDate(), 28))
        .padStart(2, "0") + "T12:00:00").getTime();
  const rate = slRate();
  const entry = row === 136 ? {
      type: "transfer", group: "transfer", sub: "SL Bank Charge",
      amount: 0, receivedAmount: 0, sarSent: 0, lkrReceived: 0,
      rate, charges: d, chargesSar: d, chargesCurrency: "SAR",
      fromAccount: null, toAccount: "sl-bank", slLedger: true,
      pendingAccountLink: true, manualMoneyRow: 136 }
    : {
      type: "transfer", group: "transfer", sub: "To SL",
      amount: d, receivedAmount: round2(d * rate),
      sarSent: d, lkrReceived: round2(d * rate),
      rate, charges: 0, chargesSar: 0, chargesCurrency: "SAR",
      fromAccount: null, toAccount: "sl-bank", slLedger: true,
      pendingAccountLink: true, manualMoneyRow: 135 };
  entry.direction = ""; entry.date = date;
  entry.note = String(note || "Manual in Money — select From account in Bank").trim();
  entry.addedBy = state.user ? state.user.username : "";
  entry.createdAt = Date.now();
  const { doc: saved } = createDocOptimistic("money", entry);
  pushUndoEntry(
    `Manual transfer ${row === 136 ? "charge" : "To SL"} ${d >= 0 ? "+" : "−"}${money(Math.abs(d))} (${planLabel(ym)}) — linked in Bank`,
    { docs: { money: { [saved.id]: null } } });
  toast("🔁 Recorded in Money + Bank ledger — select From account in 🏦 Bank to adjust balances");
  return saved;
}
async function setManualTransferActual(ym, row, value) {
  const cur = moneySummary(ym).comp[row]?.actual || 0;
  const delta = round2((Number(value) || 0) - cur);
  if (!delta) { toast("Transfer actual is already " + money(cur)); return; }
  manualTransferDeltaEntry(ym, row, delta);
  render();
}
// v63: Bank Transfer (Manual) — plain expense entries typed in
// Money only. They do NOT move bank accounts or the Bank
// ledger (that is the Linked line); they count once in Total
// Expenses via row 141 (custom group "transfer" in the engine).
async function setBankTransferManualBudget(ym, value) {
  if (!guardMonthOpen(ym)) return;
  if (undoTxnDepth === 0 && !applyingUndo)
    return withMoneyUndo(
      `Bank Transfer (Manual) budget (${planLabel(ym)})`,
      { plans: [ym] }, () => setBankTransferManualBudget(ym, value));
  const plan = ensurePlanForCustom(ym);
  plan.bankTransferManualBudget =
    Math.round((Number(value) || 0) * 100) / 100;
  plan.edited = true;
  await saveMonthPlan(ym);
}
function addBankTransferManualEntry({ ym, amount, date, note }) {
  const amt = round2(amount);
  if (!amt || !Number.isFinite(amt)) return null;
  const when = Number(date) || Date.now();
  if (!guardMonthOpen(monthKeyOf(when))) return null;
  const entry = { type: "expense", group: "transfer",
    sub: "Bank Transfer (Manual)",
    customKey: BANK_TRANSFER_MANUAL_KEY, direction: "",
    amount: amt, amountSar: amt, currency: "SAR",
    amountOriginal: amt, rateUsed: null,
    date: when, note: String(note || "").trim(),
    manualBankTransfer: true,
    addedBy: state.user ? state.user.username : "",
    createdAt: Date.now() };
  const { doc: saved } = createDocOptimistic("money", entry);
  pushUndoEntry(
    `Bank Transfer (Manual) ${amt >= 0 ? "+" : "−"}${money(Math.abs(amt))} (${planLabel(ym || monthKeyOf(when))})`,
    { docs: { money: { [saved.id]: null } } });
  return saved;
}
// Set the Manual actual TOTAL via a dated delta record, so the
// entry log still explains the change (like quick-add Set).
function setBankTransferManualActualTotal(ym, value) {
  const cur = moneySummary(ym).bankTransferManual.actual;
  const delta = round2((Number(value) || 0) - cur);
  if (!delta) { toast("Bank Transfer (Manual) actual is already " +
    money(cur)); return null; }
  const now = new Date();
  const date = ym === currentMonthKey() ? Date.now()
    : new Date(ym + "-" + String(Math.min(now.getDate(), 28))
        .padStart(2, "0") + "T12:00:00").getTime();
  return addBankTransferManualEntry({ ym, amount: delta, date,
    note: "Set total" });
}
function inHandTotal() {
  if (!accountsReady()) return null;
  let total = 0;
  for (const a of accountList()) {
    if (a.id === "splitwise") continue;
    const bal = accountBalance(a);
    total += a.currency === "LKR" ? slSarEquivalent(bal) : bal;
  }
  return Math.round(total * 100) / 100;
}
// Sheet Tally (Actual row 8, current month):
//   = Total Balance in hand (BQ8) - SUM(Actual End current..future)
// Zero when every expense/income is recorded. Negative = money
// left the accounts without a recorded expense; positive =
// money arrived without a recorded income.
function tallyVariance() {
  if (!accountsReady()) return null;
  const all = computeAllMonths();
  const cur = currentMonthKey();
  let ends = 0;
  for (const k of availableMoneyMonths())
    if (/^\d{4}-\d{2}$/.test(k) && k >= cur)
      ends += all[k]?.comp[5]?.actual || 0;
  // Transfers adjust both bank accounts AND the Money rows by
  // the same amount (v41), so Variance is naturally 0 when
  // balances match the sheet/import — no offset needed. Only
  // genuinely unrecorded income/expense moves it.
  return Math.round((inHandTotal() - ends) * 100) / 100;
}
// v71: an account can be renamed (tap its name) or deleted
// (🗑️, confirm + Undo). Delete keeps a tombstone entry
// (deleted:true, name/currency/anchor kept) so transfer
// history still shows the old name and edits/deletes of old
// transfers still reverse exactly; the account leaves every
// list, selector, Total in hand and Variance.
function mergedAccounts() {
  const saved = Array.isArray(state.accounts) ? state.accounts : [];
  const normalize = (a) => ({ ...a,
    anchorBalance: anchorNumber(a.anchorBalance),
    anchorDate: Number(a.anchorDate) || 0,
    // Strict: ""/null/NaN is missing, a real 0 is an anchor.
    hasAnchor: validAnchorValue(a.anchorBalance) });
  return DEFAULT_ACCOUNTS.map((d) => {
    const s = saved.find((a) => a && a.id === d.id) || {};
    return normalize({ ...d, ...s });
  }).concat(saved
    .filter((a) => a && a.id &&
      !DEFAULT_ACCOUNTS.some((d) => d.id === a.id))
    .map(normalize));
}
function accountList() {
  return mergedAccounts().filter((a) => !a.deleted);
}
// Includes deleted accounts — history/ledger names + editing an
// old transfer must keep working after its account is deleted.
const accountById = (id) => mergedAccounts().find((a) => a.id === id);
// Selector options for editing an existing transfer: include its
// (possibly deleted) account so the route never silently changes.
function accountOptionsWith(list, id) {
  if (!id || list.some((a) => a.id === id)) return list;
  const a = accountById(id);
  return a ? [...list, { ...a, name: a.name + " (deleted)" }] : list;
}
async function renameAccount(id, name) {
  const clean = String(name || "").trim();
  const acct = accountById(id);
  if (!acct || acct.deleted) return;
  if (!clean) { toast("Enter the bank / account name"); render(); return; }
  if (clean === acct.name) { render(); return; }
  if (accountList().some((a) => a.id !== id &&
      a.name.toLowerCase() === clean.toLowerCase())) {
    toast("Another account already has that name"); render(); return;
  }
  if (undoTxnDepth === 0 && !applyingUndo)
    return withMoneyUndo(`Account rename — ${acct.name} → ${clean}`,
      { accounts: true }, () => renameAccount(id, clean));
  const saved = Array.isArray(state.accounts) ? state.accounts : [];
  const meta = DEFAULT_ACCOUNTS.find((a) => a.id === id) || {};
  const prev = saved.find((a) => a.id === id) || {};
  const edited = { ...meta, ...prev, id, name: clean,
    currency: prev.currency || meta.currency || acct.currency || "SAR",
    emoji: prev.emoji || meta.emoji || acct.emoji || "🏦" };
  delete edited.deleted;
  state.accounts = [...saved.filter((a) => a.id !== id), edited];
  state.accountsLoaded = true;
  await saveAccounts();
  toast(`🏦 Renamed to ${clean} ✓ — transfer history follows`);
}
async function deleteAccount(id) {
  const acct = accountById(id);
  if (!acct || acct.deleted) return;
  if (accountList().length <= 1) {
    toast("Keep at least one bank account"); return;
  }
  // Wrap first so the confirm below shows exactly once.
  if (undoTxnDepth === 0 && !applyingUndo)
    return withMoneyUndo(`Account delete — ${acct.name}`,
      { accounts: true }, () => deleteAccount(id));
  const bal = accountBalance(acct);
  const special = id === "splitwise"
    ? " Splitwise will stop updating Loan until you Undo or re-import."
    : id === "sl-bank"
      ? " SL transfers will have no SL account until you Undo or re-import."
      : "";
  if (!await confirmDialog(
    `Delete bank account “${acct.name}” (balance ${money(bal)} ${acct.currency})? ` +
    `It leaves the account list, transfer selectors, Total in hand and Variance.${special} ` +
    "Transfer history is kept (old entries still show this name and can be edited/deleted). " +
    "↩ Undo brings the account back exactly.", "Delete account")) return;
  const saved = Array.isArray(state.accounts) ? state.accounts : [];
  const meta = DEFAULT_ACCOUNTS.find((a) => a.id === id) || {};
  const prev = saved.find((a) => a.id === id) || {};
  // Tombstone: keep name/currency/anchor for history + Undo.
  const tomb = { ...meta, ...prev, id,
    name: prev.name || meta.name || acct.name,
    currency: prev.currency || meta.currency || acct.currency || "SAR",
    emoji: prev.emoji || meta.emoji || acct.emoji || "🏦",
    deleted: true, deletedAt: Date.now() };
  state.accounts = [...saved.filter((a) => a.id !== id), tomb];
  state.accountsLoaded = true;
  // Transfer form must not keep pointing at a deleted account.
  const live = accountList();
  if (!live.some((a) => a.id === state.moneyForm.fromAccount))
    state.moneyForm.fromAccount = live[0]?.id || "sab";
  if (!live.some((a) => a.id === state.moneyForm.toAccount) ||
      state.moneyForm.toAccount === state.moneyForm.fromAccount)
    state.moneyForm.toAccount =
      live.find((a) => a.id !== state.moneyForm.fromAccount)?.id ||
      state.moneyForm.fromAccount;
  await saveAccounts();
  toast(`🏦 ${acct.name} deleted — history kept · ↩ Undo restores`);
}
// Net movement of every app-recorded transfer on one account:
// From deducted amount + charges, To credited received amount.
function transferMovementTotal(acctId) {
  let move = 0;
  for (const e of state.money) {
    if (e.type !== "transfer" || e.ledgerOnly ||
        e.pendingAccountLink) continue;
    if (e.fromAccount === acctId)
      move -= (Number(e.amount) || 0) + (Number(e.charges) || 0);
    if (e.toAccount === acctId)
      move += Number(e.receivedAmount ?? e.amount) || 0;
  }
  return Math.round(move * 100) / 100;
}
function accountBalance(acct) {
  // v67: EVERY app transfer adjusts BOTH accounts immediately,
  // whatever its date — SAB -> SL deducts SAB and adds SL Bank.
  // The old gate (only transfers dated after anchorDate) broke
  // this: the Excel import anchor is dated 31 Dec 2026, so a
  // transfer recorded on 29 Dec never moved either balance.
  // Imported Excel transfers are ledgerOnly (already inside the
  // anchor) and stay excluded, so history never double-counts.
  // anchorBalance is the opening balance; tapping a balance to
  // set it stores value minus existing movements (see
  // setAccountBalance), so the typed balance shows exactly and
  // later transfer edits/deletes still reverse exactly.
  const bal = anchorNumber(acct.anchorBalance) +
    transferMovementTotal(acct.id);
  return Math.round(bal * 100) / 100;
}
async function saveAccounts() {
  if (DEMO_MODE) { demoStore.save(); render(); setSaveIndicator("✓ Saved", "saved", 1800); return; }
  // NEVER write empty/null accounts, and always merge: an early
  // cache snapshot (plans, no accounts doc yet) used to trigger
  // the Splitwise marker stamp, which overwrote the real
  // balances with accounts:null — card showed "Set balance"
  // everywhere and Variance = -End Balance tally.
  if (!hasAccountAnchors(state.accounts)) return;
  // Keep in-memory entries clean too, so undefined fields can
  // never re-enter a later write/backup/undo snapshot.
  state.accounts = sanitizeAccountsForWrite(state.accounts);
  backupAccounts();
  beginSave();
  try {
    const payload = sanitizeAccountsPayload(state.accounts,
      state.slBaseRate, state.splitwiseRolloverMonth);
    await fb.fsMod.setDoc(docRef("money", ACCOUNTS_DOC_ID),
      payload, { merge: true });
    endSave(true);
  } catch (err) {
    endSave(false);
    console.error(err);
    toastExactError("Accounts not synced:", err);
  }
  render();
}
// Marker-only writer: merge {splitwiseRolloverMonth} and NOTHING
// else, so stamping the rollover can never touch the balances,
// even before the accounts doc has loaded.
async function saveAccountsMeta() {
  if (DEMO_MODE) { demoStore.save(); return; }
  if (!state.splitwiseRolloverMonth) return;
  try {
    await fb.fsMod.setDoc(docRef("money", ACCOUNTS_DOC_ID),
      { splitwiseRolloverMonth: state.splitwiseRolloverMonth },
      { merge: true });
  } catch (err) { console.warn("accounts marker", err); }
}
async function setAccountBalance(id, value) {
  if (undoTxnDepth === 0 && !applyingUndo)
    return withMoneyUndo("Account balance edit — " +
      (accountById(id)?.name || id), { accounts: true },
      () => setAccountBalance(id, value));
  // Preserve every saved entry exactly; only the tapped account
  // is re-anchored. Defaults without anchors are not persisted,
  // so one manual set can never blank the other balances.
  const saved = Array.isArray(state.accounts) ? state.accounts : [];
  const meta = DEFAULT_ACCOUNTS.find((a) => a.id === id) || {};
  const prev = saved.find((a) => a.id === id) || {};
  const edited = { ...meta, ...prev, id,
    name: prev.name || meta.name || id,
    currency: prev.currency || meta.currency || "SAR",
    emoji: prev.emoji || meta.emoji || "🏦",
    // Store opening anchor so displayed balance = typed value
    // exactly, with existing transfers still counted on top.
    anchorBalance: Math.round(((Number(value) || 0) -
      transferMovementTotal(id)) * 100) / 100,
    anchorDate: Date.now() };
  state.accounts = [...saved.filter((a) => a.id !== id), edited];
  state.accountsLoaded = true;
  await saveAccounts();
  toast(id === "splitwise"
    ? "Splitwise saved ✓ Loan updated this month + next month budget"
    : "Balance saved ✓");
}
// Splitwise month rollover (sheet row 31): when the calendar
// moves to a new month, the Splitwise amount MOVES with it —
// the month that just ended is cleared to 0 (Actual + Budget),
// the new current month gets Actual = -balance and Budget =
// Actual - SUM(prior Budget) (= +amount once prior is cleared),
// and next month Budget settles it back (-amount). The current/
// next amounts are derived live in computeAllMonths(); this
// rollover persists the zeroing of the ended month(s) once, on
// load, owner-only, idempotent via a marker month stored with
// the accounts. Historical months before the marker are never
// touched. First run only stamps the marker (no zeroing).
let splitwiseRolloverRunning = false;
async function maybeSplitwiseRollover() {
  if (splitwiseRolloverRunning || !state.moneyLoaded ||
      !state.accountsLoaded) return;
  if (!DEMO_MODE && !isOwner()) return;
  const cur = currentMonthKey();
  const marker = state.splitwiseRolloverMonth;
  if (!marker) {
    state.splitwiseRolloverMonth = cur;
    if (DEMO_MODE) demoStore.save(); else saveAccountsMeta();
    return;
  }
  if (marker >= cur) return;
  splitwiseRolloverRunning = true;
  try {
    const cleared = [];
    let m = marker;
    for (let guard = 0; guard < 24 && m < cur; guard++) {
      const plan = state.monthPlans[m];
      const line = isMonthFrozen(m) ? null
        : plan?.lines?.find((l) => l.row === 31);
      if (line && (Number(line.budget) || Number(line.actual))) {
        ensurePlanDeltas(plan);
        line.budget = 0;
        line.actual = 0;
        plan.edited = true;
        cleared.push(m);
        if (!DEMO_MODE)
          await fb.fsMod.setDoc(
            docRef("money", PLAN_DOC_PREFIX + m), { plan });
      }
      m = shiftMonth(m, 1);
    }
    state.splitwiseRolloverMonth = cur;
    if (DEMO_MODE) demoStore.save(); else await saveAccountsMeta();
    if (cleared.length)
      toast(`🧾 Splitwise moved to ${planLabel(cur)} — ` +
            `${cleared.map(planLabel).join(", ")} cleared to 0`);
    render();
  } catch (err) {
    console.error("splitwise rollover", err);
  } finally {
    splitwiseRolloverRunning = false;
  }
}
// SL transfer ledger — Excel Actual rows 144-147: Amount Sent
// (SAR) per month, Exchange Rate, % = sent/total sent,
// Exchange Rate % = rate x %, BQ144 Total Sent = SUM(144),
// BQ147 Average Exchange Rate = SUM(147) (weighted average).
// Row 135 to SL = final transfer amount, row 138 = average rate,
// row 139 = -135*138/baseRate, SL Bank SAR = -SUM(139).
function slTransferLedger(ym) {
  // Imported Excel ledger (Actual rows 144 Amount Sent / 145
  // Exchange Rate) is derived from the month plans themselves:
  // the plans are already imported, so the card works even if
  // the display-only import entries never landed / were cleaned
  // up, and no re-import is needed. Imported entry docs for a
  // month with plan rows are the SAME transfer — excluded here
  // so nothing double-counts. Real app transfers always count.
  const planRows = [];
  for (const [m, plan] of Object.entries(state.monthPlans || {})) {
    if (!/^\d{4}-\d{2}$/.test(m) || !plan || !Array.isArray(plan.lines))
      continue;
    const l144 = plan.lines.find((l) => l.row === 144);
    const l145 = plan.lines.find((l) => l.row === 145);
    const sar = Number(l144?.actual) || 0;
    const rate = Number(l145?.actual) || 0;
    if (!sar && !rate) continue;
    planRows.push({ e: { id: "plan-sl-" + m, month: m,
        date: new Date(m + "-15T12:00:00").getTime(),
        note: "Excel rows 144-147", ledgerOnly: true },
      ym: m, sar, rate, lkr: sar * rate, charges: 0,
      out: sar < 0, imported: true });
  }
  const planMonths = new Set(planRows.map((r) => r.ym));
  const rows = state.money.filter((e) =>
    (e.type === "transfer" || e.slLedger || e.ledgerOnly ||
     String(e.id || "").startsWith("import-sl-")) &&
    (e.toAccount === "sl-bank" || e.fromAccount === "sl-bank" ||
     e.slLedger || e.ledgerOnly ||
     String(e.id || "").startsWith("import-sl-")))
    .sort((a,b)=>(a.date||0)-(b.date||0));
  const entryRows = rows.map((e) => {
    const out = e.fromAccount === "sl-bank";
    const sar = Number(e.sarSent ?? e.amountSent ??
      (out ? -(Number(e.receivedAmount)||0) : e.amount)) || 0;
    const rate = Number(e.rate ?? e.exchangeRate) ||
      (sar && (e.lkrReceived ?? e.receivedAmount)
        ? Math.abs((e.lkrReceived ?? e.receivedAmount)/sar) : 0);
    const lkr = Number(e.lkrReceived ?? e.receivedAmount ??
      (sar*rate)) || 0;
    const m = /^\d{4}-\d{2}$/.test(e.month || "") ? e.month
      : monthKeyOf(e.date);
    return { e, ym: m, sar, rate,
      lkr: out ? -Math.abs(lkr) : lkr,
      charges: Number(e.chargesSar ?? e.charges)||0, out,
      imported: !!(e.ledgerOnly ||
        String(e.id || "").startsWith("import-sl-")) };
  }).filter((r) => !(r.imported && planMonths.has(r.ym)));
  const norm = [...planRows, ...entryRows]
    .sort((a,b)=>(a.e.date||0)-(b.e.date||0));
  const sum = (list) => list.reduce((t,r)=>({sar:t.sar+r.sar,lkr:t.lkr+r.lkr,
    charges:t.charges+r.charges, weighted:t.weighted+r.sar*r.rate}),{sar:0,lkr:0,charges:0,weighted:0});
  const month = norm.filter((r)=>r.ym===ym), all = sum(norm), m = sum(month);
  const avg = (x)=> x.sar ? x.weighted/x.sar : 0;
  const sl = accountById("sl-bank");
  return { rows: month, allRows: norm, month: m, all,
    monthAvg: avg(m), avgRate: avg(all),
    finalSlLkr: sl && sl.hasAnchor ? accountBalance(sl) : null };
}
// v65: EVERY transfer entry is visible in the Bank ledger —
// manual (Money-typed + Bank Transfer Manual expense), linked
// (SL and KSA<->KSA account transfers) and imported Excel rows.
// Previously only SL transfers of the viewed month showed, so
// KSA transfers, manual entries and other months looked missing.
function transferLedgerAllRows() {
  const L = slTransferLedger(currentMonthKey());
  const seen = new Set();
  const rows = [];
  const push = (r) => {
    const id = r.e?.id;
    if (id && seen.has(id)) return;
    if (id) seen.add(id);
    rows.push(r);
  };
  for (const r of L.allRows)
    push({ ...r, kind: r.imported ? "Imported"
      : (r.e.manualMoneyRow || r.e.pendingAccountLink)
        ? "Manual" : "Linked" });
  for (const e of state.money) {
    const isManualExpense =
      e.customKey === BANK_TRANSFER_MANUAL_KEY ||
      e.customKey === INTERNAL_CHARGE_KEY;
    if (e.type !== "transfer" && !isManualExpense) continue;
    if (seen.has(e.id)) continue;
    const validDate = Number(e.date) > 0 &&
      Number.isFinite(new Date(e.date).getTime());
    const m = validDate ? monthKeyOf(e.date)
      : (/^\d{4}-\d{2}$/.test(e.month || "") ? e.month : null);
    push({ e, ym: m, sar: Number(e.amountSar ?? e.amount) || 0,
      rate: Number(e.rate) || 0, lkr: 0,
      charges: Number(e.chargesSar ?? e.charges) || 0,
      out: false, imported: !!e.ledgerOnly,
      kind: isManualExpense ? "Manual"
        : (e.manualMoneyRow || e.pendingAccountLink)
          ? "Manual" : "Linked",
      manualExpense: isManualExpense, undated: !validDate });
  }
  return rows.sort((a, b) =>
    (Number(b.e.date) || 0) - (Number(a.e.date) || 0));
}
function slTransferLedgerHtml(ym) {
  const L = slTransferLedger(ym);
  if (state.section !== "bank") return ""; // Bank tab only
  const saudi = accountList().filter((a) => SAUDI_ACCOUNT_IDS.includes(a.id));
  const allRows = transferLedgerAllRows();
  const showAll = !!state.ledgerShowAll;
  // Undated entries are never hidden: they show in month view too.
  const visible = showAll ? allRows
    : allRows.filter((r) => r.ym === ym || r.undated || !r.ym);
  const acctName = (id) => accountById(id)?.name || id || "?";
  const row = (r) => {
    const e = r.e;
    const entryYm = r.ym || ym;
    const editable = !r.imported && e.id &&
      !String(e.id).startsWith("plan-sl-") &&
      !String(e.id).startsWith("import-sl-") &&
      !isMonthFrozen(entryYm);
    const open = editable && state.expandedTransferId === e.id;
    const isSl = e.toAccount === "sl-bank" ||
      e.fromAccount === "sl-bank" || e.slLedger || r.imported;
    const route = r.manualExpense
      ? (e.customKey === INTERNAL_CHARGE_KEY
          ? "Internal Charge"
          : "Bank Transfer (Manual)")
      : isSl
        ? (r.out ? "🇱🇰 SL → SAR" : "SAR → 🇱🇰 SL")
        : `${acctName(e.fromAccount)} → ${acctName(e.toAccount)}`;
    const amountText = r.manualExpense
      ? mny(r.sar, " SAR")
      : isSl
        ? `${mny(r.sar, " SAR")} × ${r.rate ? r.rate.toFixed(2) : "—"} = ${mny(r.lkr, " LKR")}${r.charges ? ` · charges ${mny(r.charges, " SAR")}` : ""}`
        : `${mny(r.sar, " SAR")}${r.charges ? ` · charges ${mny(r.charges, " SAR")}` : ""}`;
    const dateText = r.undated ? "⚠️ No date"
      : new Date(e.date).toLocaleDateString(undefined,
          { day: "numeric", month: "short", year: "numeric" });
    const head = `<div class="account-row${editable ? " transfer-ledger-row" : ""}"${editable ? ` data-transfer-toggle="${esc(e.id)}" role="button" tabindex="0" aria-expanded="${open}" title="Tap to edit this entry"` : ""}><span class="account-name">${esc(dateText)} · ${esc(route)} <small class="ledger-kind ledger-${r.kind.toLowerCase()}">${esc(r.kind)}</small>${showAll && r.ym ? ` <small class="money-area">${esc(planLabel(r.ym))}</small>` : ""}${e.note ? " · " + esc(e.note) : ""}${e.pendingAccountLink ? ' <strong class="money-over">⚠️ select From account</strong>' : ""}${editable ? ` <span class="transfer-ledger-chevron">${open ? "▾" : "▸"}</span>` : ""}</span>
    <span class="account-bal">${amountText}</span></div>`;
    if (!open) return head;
    if (r.manualExpense)
      return head + `<div class="transfer-edit" data-manual-ledger-row="${esc(e.id)}">
      <label>Amount (SAR) <input data-manual-ledger-field="amount" data-amount-input inputmode="decimal" value="${esc(e.amount ?? "")}"></label>
      <label>Date <input data-manual-ledger-field="date" type="date" value="${esc(Number(e.date) ? dateInputValue(e.date) : "")}"></label>
      <label>Note <input data-manual-ledger-field="note" value="${esc(e.note || "")}"></label>
      <button type="button" class="icon-btn" data-del-transfer="${esc(e.id)}" aria-label="Delete entry">🗑️</button>
    </div>`;
    const fromSel = e.fromAccount || "";
    const toSel = e.toAccount || "sl-bank";
    const opts = (sel, list, blank) =>
      (blank ? `<option value="" ${sel ? "" : "selected"}>Select account…</option>` : "") +
      list.map((a) => `<option value="${esc(a.id)}" ${a.id === sel ? "selected" : ""}>${a.emoji || "🏦"} ${esc(a.name)}</option>`).join("");
    return head + `<div class="transfer-edit" data-transfer-row="${esc(e.id)}">
      <label>From <select data-transfer-field="fromAccount">${opts(fromSel, accountOptionsWith(toSel === "sl-bank" ? saudi : accountList(), fromSel), true)}</select></label>
      <label>To <select data-transfer-field="toAccount">${opts(toSel, accountOptionsWith(fromSel === "sl-bank" ? saudi : accountList(), toSel), false)}</select></label>
      <label>Amount <input data-transfer-field="amount" data-amount-input inputmode="decimal" value="${esc(e.amount ?? "")}"></label>
      <label>Rate <input data-transfer-field="rate" data-amount-input inputmode="decimal" value="${esc(e.rate ?? slRate())}"></label>
      <label>Charges <input data-transfer-field="charges" data-amount-input inputmode="decimal" value="${esc(e.charges ?? 0)}"></label>
      <label>Date <input data-transfer-field="date" type="date" value="${esc(Number(e.date) ? dateInputValue(e.date) : "")}"></label>
      <button type="button" class="icon-btn" data-del-transfer="${esc(e.id)}" aria-label="Delete transfer">🗑️</button>
    </div>`;
  };
  return `<div class="card accounts-card sl-ledger">
    <div class="budget-head"><span>🔁 Ledger (${visible.length})</span>
    <span class="meta">Avg ${L.avgRate ? L.avgRate.toFixed(2) : "—"} · Rate ${slRate()}</span></div>
    <div class="living-toggle ledger-scope" role="group" aria-label="Ledger scope">
      <button type="button" data-ledger-scope="month" class="${showAll ? "" : "active"}">📅 Month (${allRows.filter((r) => r.ym === ym || r.undated || !r.ym).length})</button>
      <button type="button" data-ledger-scope="all" class="${showAll ? "active" : ""}">🧾 All (${allRows.length})</button>
    </div>
    
    ${visible.length ? visible.map(row).join("") : ``}
    <div class="account-row account-total"><span class="account-name">SL month</span>
      <span class="account-bal">${mny(L.month.sar, " SAR")} · ${mny(L.month.lkr, " LKR")} · ${L.monthAvg ? L.monthAvg.toFixed(2) : "—"}</span></div>
    <div class="account-row account-total"><span class="account-name">SL final / Avg</span>
      <span class="account-bal">${mny(L.all.sar, " SAR")} · ${L.avgRate ? L.avgRate.toFixed(2) : "—"} LKR/SAR</span></div>
    <div class="account-row"><span class="account-name">SL balance</span>
      <span class="account-bal">${mny(L.all.lkr, " LKR")} · balance ${L.finalSlLkr == null ? "—" : mny(L.finalSlLkr, " LKR") + " ≈ " + mny(slSarEquivalent(L.finalSlLkr), " SAR at manual rate " + slRate())}</span></div>
  </div>`;
}

// v93: phone still showed "Set balance" while server balances
// in our-family were correct. Small owner diagnostic + a
// Restore balances button. Restore writes the KNOWN anchors
// (read from our-family __accounts__ / this phone's our-family
// backup; Excel file fallback) back to our-family ONLY, after
// confirm, then forces our-family. Private amounts are never
// hardcoded in this public code.
function accountsDiagnosticHtml() {
  if (!isOwner() && !isKnownOwnerIdentity(state.user)) return "";
  const acctState = state.accountsLoadError
    ? "error:" + state.accountsLoadError
    : !state.accountsLoaded ? "loading"
    : accountsReady() ? "loaded" : "missing";
  return `<p class="hint" style="margin:4px 0 8px"><small>` +
    `${esc(APP_VERSION)} · workspace ${esc(state.familyId || "—")} · ` +
    `${esc(state.role || "—")} · ${esc(state.user?.username || "—")} · ` +
    `accounts ${esc(acctState)}</small></p>`;
}
function restoreBalancesButtonHtml() {
  if (DEMO_MODE || !isKnownOwnerIdentity(state.user)) return "";
  return `<button type="button" class="btn btn-small"
    data-restore-balances>Restore balances</button>`;
}
async function forceOurFamilyWorkspace() {
  if (!state.user || DEMO_MODE) return false;
  try {
    sessionStorage.removeItem("fgJustSignedUp:" + state.user.uid);
    sessionStorage.removeItem(
      "fgDirectOwnerFailed:" + state.user.uid);
  } catch (e) {}
  setExplicitWorkspace(state.user.uid, DEFAULT_FAMILY_ID);
  if (state.familyId === DEFAULT_FAMILY_ID && isOwner())
    return true;
  stopSubscriptions();
  resetWorkspaceData();
  state.section = "bank";
  await resolveFamily(state.user);
  subscribeAll(); render();
  return state.familyId === DEFAULT_FAMILY_ID;
}
async function restoreKnownBalances() {
  if (DEMO_MODE || !fb || !state.user ||
      !isKnownOwnerIdentity(state.user)) {
    toast("Restore balances is owner-only"); return;
  }
  if (!await confirmDialog(
      "Restore known bank balances to your owner workspace " +
      "(our-family) only? Month plans and templates will not " +
      "change.", "Restore balances")) return;
  await ensureAuthReady(state.user);
  const ref = fb.fsMod.doc(fb.db, "families",
    DEFAULT_FAMILY_ID, "money", ACCOUNTS_DOC_ID);
  let server = null, readError = null;
  try {
    const snap = await withTimeout(fb.fsMod.getDoc(ref),
      9000, "restore balances read");
    if (snap.exists()) server = snap.data();
  } catch (e) {
    readError = (e && e.code) || "read-failed";
    console.warn("restore balances read", e);
    // v94: a pending/corrupt local cache entry can make the
    // normal getDoc throw invalid-argument even though the
    // server doc is fine. One direct server read as fallback
    // (Restore is an explicit owner tap, not the load path).
    if (fb.fsMod.getDocFromServer) {
      try {
        const snap = await withTimeout(
          fb.fsMod.getDocFromServer(ref), 9000,
          "restore balances server read");
        if (snap.exists()) { server = snap.data(); readError = null; }
      } catch (e2) {
        readError = (e2 && e2.code) || readError;
        console.warn("restore balances server read", e2);
      }
    }
  }
  const backup = readAccountsBackupFor(DEFAULT_FAMILY_ID);
  const source = hasAccountAnchors(server?.accounts)
    ? server : backup;
  if (!source || !hasAccountAnchors(source.accounts)) {
    toast(readError
      ? "Could not read balances (" + readError +
        ") — tap Excel and choose budget-import.json"
      : "Balances not found — tap Excel and choose " +
        "budget-import.json");
    await forceOurFamilyWorkspace();
    return;
  }
  const merged = sanitizeAccountsForWrite(
    mergeAccountsWithBackup(source.accounts,
      backup?.accounts).accounts);
  const marker = source.splitwiseRolloverMonth ||
    backup?.splitwiseRolloverMonth;
  const payload = sanitizeAccountsPayload(merged,
    Number(source.slBaseRate) > 0
      ? Number(source.slBaseRate) : 80, marker);
  try {
    await withTimeout(fb.fsMod.setDoc(ref, payload,
      { merge: true }), 9000, "restore balances write");
  } catch (e) {
    console.error("restore balances write", e);
    toast("Restore failed (" +
      ((e && e.code) || "write-failed") + ")");
    return;
  }
  // Paint + backup under our-family, then force that workspace.
  try {
    localStorage.setItem(accountsBackupKey(DEFAULT_FAMILY_ID),
      JSON.stringify({ ...payload, savedAt: Date.now() }));
  } catch (e) {}
  accountsServerMissingFor = null;
  state.accountsLoadError = null;
  await forceOurFamilyWorkspace();
  if (state.familyId === DEFAULT_FAMILY_ID) {
    state.accounts = merged;
    state.slBaseRate = payload.slBaseRate;
    if (marker) state.splitwiseRolloverMonth = marker;
    state.accountsLoaded = true;
    backupAccounts();
  }
  render();
  toast("Balances restored ✓");
}
function accountsHtml() {
  if (state.accountsLoadError &&
      !hasAccountAnchors(state.accounts)) {
    return `<div class="card accounts-card">
    <div class="budget-head"><span>Accounts</span></div>
    ${accountsDiagnosticHtml()}
    <div class="account-row"><span class="account-name">⚠️ Couldn't load balances${isOwner() && state.accountsLoadError ? ` <small class="money-area">${esc(state.accountsLoadError)}</small>` : ""}</span>
      <span class="account-bal"><button type="button"
        class="btn btn-small btn-ghost" data-accounts-retry>↻ Retry</button>
        ${restoreBalancesButtonHtml()}</span></div>
    <div class="account-row account-total inhand-total">
      <span class="account-name">💵 In hand</span>
      <span class="account-bal">—</span></div>
    <div class="account-row tally-row">
      <span class="account-name">⚖️ Tally</span>
      <span class="account-bal">—</span></div>
  </div>`;
  }
  if (!state.accountsLoaded) {
    return `<div class="card accounts-card">
    <div class="budget-head"><span>Accounts</span><span>${restoreBalancesButtonHtml()} <label class="btn btn-small btn-ghost" style="text-align:center">↺ Excel<input type="file" accept=".json,application/json" hidden data-accounts-reset-file></label></span></div>
    ${accountsDiagnosticHtml()}
    <div class="account-row"><span class="account-name">Loading…</span>
      <span class="account-bal"><button type="button"
        class="btn btn-small btn-ghost" data-accounts-retry>↻ Retry</button></span></div>
    <div class="account-row account-total inhand-total">
      <span class="account-name">💵 In hand</span>
      <span class="account-bal">—</span></div>
    <div class="account-row tally-row">
      <span class="account-name">⚖️ Tally</span>
      <span class="account-bal">—</span></div>
  </div>`;
  }
  if (!accountsReady()) {
    // Doc confirmed but some/all balances missing (wiped, or
    // never imported): clear exactly which are missing. Real
    // anchored balances still show; only missing rows say
    // "Set balance". Totals/Tally are —, never false 0.00.
    const accts0 = accountList();
    const missing = accts0.filter((a) => !a.hasAnchor);
    const row0 = (a) => {
      const bal = a.hasAnchor ? accountBalance(a) : null;
      return `<div class="account-row">
      <span class="account-name plain-text-edit" data-account-name="${esc(a.id)}"
        title="Tap to edit bank / account name">${a.emoji || "🏦"} ${esc(a.name)}
        <small class="money-area">${esc(a.currency)}</small></span>
      <span class="account-bal ${bal != null && bal < 0 ? "money-over" : ""}"
        data-account-bal="${esc(a.id)}"
        title="Tap to set balance">${bal == null
          ? "Set balance" : mny(bal)}</span>
      <button type="button" class="icon-btn account-del-btn"
        data-del-account="${esc(a.id)}"
        aria-label="Delete account ${esc(a.name)}"
        title="Delete account">🗑️</button></div>`;
    };
    return `<div class="card accounts-card">
    <div class="budget-head"><span>Accounts</span><span>${restoreBalancesButtonHtml()} <label class="btn btn-small btn-ghost" style="text-align:center">↺ Excel<input type="file" accept=".json,application/json" hidden data-accounts-reset-file></label></span></div>
    ${accountsDiagnosticHtml()}
    <p class="hint" style="margin:4px 0 8px">⚠️ Balances missing: ${
      esc(missing.map((a) => a.name).join(", ") || "—")}
      <button type="button" class="btn btn-small btn-ghost"
        data-accounts-retry>↻ Retry</button></p>
    ${accts0.map(row0).join("")}
    <div class="account-row account-total inhand-total">
      <span class="account-name">💵 In hand</span>
      <span class="account-bal">—</span></div>
    <div class="account-row tally-row">
      <span class="account-name">⚖️ Tally</span>
      <span class="account-bal">—</span></div>
  </div>`;
  }
  const accts = accountList();
  const ksa = accts.filter((a) => a.currency === "SAR" && a.id !== "splitwise");
  const sl = accts.filter((a) => a.currency !== "SAR");
  const sw = accts.find((a) => a.id === "splitwise");
  const ksaTotal = ksa.reduce((t, a) => t + accountBalance(a), 0);
  const inHand = inHandTotal();
  const tally = tallyVariance();
  const base = slRate();
  const row = (a) => {
    const bal = accountBalance(a);
    const sarEq = a.currency === "LKR"
      ? ` <small class="money-area">≈ ${mny(bal / base, " SAR")} <small class="money-area">manual rate ${base}</small></small>` : "";
    return `<div class="account-row">
      <span class="account-name plain-text-edit" data-account-name="${esc(a.id)}"
        title="Tap to edit bank / account name">${a.emoji || "🏦"} ${esc(a.name)}
        <small class="money-area">${esc(a.currency)}</small></span>
      <span class="account-bal ${bal < 0 ? "money-over" : ""}"
        data-account-bal="${esc(a.id)}" title="Tap to set balance">${
        a.hasAnchor ? mny(bal) : "Set balance"}</span>${a.hasAnchor ? sarEq : ""}
      <button type="button" class="icon-btn account-del-btn"
        data-del-account="${esc(a.id)}"
        aria-label="Delete account ${esc(a.name)}"
        title="Delete account">🗑️</button>
    </div>`;
  };
  return `<div class="card accounts-card">
    <div class="budget-head"><span>Accounts</span>
      <span><label class="btn btn-small btn-ghost" style="text-align:center">↺ Excel<input type="file" accept=".json,application/json" hidden data-accounts-reset-file></label>
      <button type="button" class="btn btn-small" data-new-transfer>
        🔁 Transfer</button></span></div>
    ${accountsDiagnosticHtml()}
    ${ksa.map(row).join("")}
    <div class="account-row account-total">
      <span class="account-name">Total in KSA</span>
      <span class="account-bal">${mny(ksaTotal, " SAR")}</span></div>
    ${sl.map(row).join("")}
    ${sw ? row(sw) : ""}
    <div class="account-row account-total inhand-total">
      <span class="account-name">💵 In hand</span>
      <span class="account-bal">${mny(inHand, " SAR")}</span></div>
    <div class="account-row tally-row ${Math.abs(tally) > 0.005
        ? (tally < 0 ? "tally-neg" : "tally-pos") : ""}">
      <span class="account-name">⚖️ Tally${Math.abs(tally) <= 0.005 ? " ✓" : ""}</span>
      <span class="account-bal ${tally < 0 ? "money-over" : tally > 0 ? "money-in" : ""}">${
mnySigned(tally, " SAR")}</span></div>
    
  </div>`;
}

// ---------- SINGLE / FAMILY forecast templates ----------
// Template tables from the sheet side area (Budget BW:BY). Labels
// keep sheet spelling; aliases map them to plan rows. Editing a
// template + Apply updates ONLY future forecast months, each by
// its own Single/Family status — past/current never change.
const TEMPLATE_ALIASES = {
  "Other Entertaintment": "Other Entertainment",
  "Car Maintanace": "Car Maintenance",
  "Family Visit renewel": "Family Visit Renewal",
  "Family Medicle": "Family Medical",
  "Sathka/ Sakath": "Sathka / Zakath"
};
const templateLabelToSub = (label) => TEMPLATE_ALIASES[label] || label;
// SL template items are LKR amounts in Excel (50000/BQ4 etc.):
// LKR is the stored truth, SAR = LKR / manual rate (80), so a
// rate edit moves template SAR + forecast apply together.
const SL_TEMPLATE_LKR = { "To Selma": 50000, "SLT": 7188,
  "Sathka/ Sakath": 30000, "To Home": 150000 };
function templateSlLkr(tpl, which, label) {
  // v65: user-added template items with currency LKR store the
  // LKR amount as truth, exactly like the Excel SL items.
  if (tpl?.items?.[label]?.currency === "LKR") {
    const stored = tpl?.lkr?.[which]?.[label];
    if (stored != null) return Number(stored);
    const sar = tpl?.[which]?.[label];
    return sar == null ? null : Math.round(Number(sar) * 80 * 100) / 100;
  }
  if (!(label in SL_TEMPLATE_LKR)) return null;
  const stored = tpl?.lkr?.[which]?.[label];
  if (stored != null) return Number(stored);
  const sar = tpl?.[which]?.[label];
  if (sar == null) return null;
  const base = SL_TEMPLATE_LKR[label];
  return Math.abs(Number(sar) - base / 80) < 0.02 ? base
    : Math.round(Number(sar) * 80 * 100) / 100;
}
function templateEffectiveValue(tpl, which, label) {
  const lkr = templateSlLkr(tpl, which, label);
  if (lkr != null) return lkrToSar(lkr);
  const v = tpl?.[which]?.[label];
  return v == null ? 0 : Number(v) || 0;
}
// --- Template integrity -------------------------------------------
// Single and Family are INDEPENDENT columns. Nothing may copy one
// into the other: an earlier fallback did exactly that and the
// stored template ended up with identical columns. Every load /
// import deep-clones each column separately, edits write only the
// edited cell, and Apply never writes templates at all. Template
// amounts live only in the owner's private import file + Firestore,
// never in this public code.
function cloneTemplateColumn(col) {
  const out = {};
  if (!col || typeof col !== "object" || Array.isArray(col)) return out;
  for (const [label, v] of Object.entries(col)) {
    if (v == null) out[label] = null; // blank in Excel = applies as 0
    else if (Number.isFinite(Number(v)))
      out[label] = Math.round(Number(v) * 100) / 100;
  }
  return out;
}
function normalizeTemplates(raw) {
  if (!raw || typeof raw !== "object") return null;
  if (!raw.single && !raw.family) return null;
  const out = { single: cloneTemplateColumn(raw.single),
           family: cloneTemplateColumn(raw.family) };
  if (raw.lkr && (raw.lkr.single || raw.lkr.family))
    out.lkr = { single: cloneTemplateColumn(raw.lkr.single),
                family: cloneTemplateColumn(raw.lkr.family) };
  // v75: Money item name aliases (plain click-to-edit names).
  if (raw.aliases && typeof raw.aliases === "object" &&
      !Array.isArray(raw.aliases)) {
    out.aliases = {};
    for (const [k, v] of Object.entries(raw.aliases))
      if (typeof v === "string" && v.trim()) out.aliases[k] = v.trim();
  }
  // v65: user-added template items {label:{group,currency}}.
  if (raw.items && typeof raw.items === "object" &&
      !Array.isArray(raw.items)) {
    out.items = {};
    for (const [label, meta] of Object.entries(raw.items))
      if (meta && typeof meta === "object" && meta.group)
        out.items[label] = { group: String(meta.group),
          currency: meta.currency === "LKR" ? "LKR" : "SAR",
          ...(meta.key ? { key: String(meta.key) } : {}) };
  }
  return out;
}
// Corruption signature: every row identical across Single/Family.
function templatesLookCorrupted(tpl) {
  const t = tpl || state.moneyTemplates;
  if (!t?.single || !t?.family) return false;
  const labels = [...new Set([...Object.keys(t.single),
    ...Object.keys(t.family)])];
  if (labels.length < 3) return false;
  const val = (col, l) => col[l] == null ? null : Number(col[l]);
  return labels.every((l) => val(t.single, l) === val(t.family, l));
}
function ensureTemplates() {
  const existing = normalizeTemplates(state.moneyTemplates);
  if (existing &&
      (Object.keys(existing.single).length ||
       Object.keys(existing.family).length)) {
    state.moneyTemplates = existing;
    return existing;
  }
  // No stored template yet: derive each column from ITS OWN latest
  // forecast month (Single month -> Single, Family month -> Family).
  // Never copy one column into the other.
  const future = availableMoneyMonths().filter(isFutureMonth);
  const derive = (which) => {
    const months = future.filter((ym) => which === "single"
      ? /single/i.test(state.monthPlans[ym]?.livingWith || "")
      : !/single/i.test(state.monthPlans[ym]?.livingWith || ""));
    const src = months.length
      ? state.monthPlans[months[months.length - 1]] : null;
    const col = {};
    if (src?.lines) for (const l of src.lines)
      if (!l.isSubtotal && !l.isHeader && l.row && Number(l.budget))
        col[l.label || l.sub] = Number(l.budget);
    return col;
  };
  state.moneyTemplates = { single: derive("single"),
                           family: derive("family"),
    ...(state.moneyTemplates?.aliases
      ? { aliases: state.moneyTemplates.aliases } : {}) };
  return state.moneyTemplates;
}
// Write ONLY the edited cell (templates.<which>.<label>), so an
// edit can never rewrite or copy the other column. Blank = null.
async function saveTemplateCell(which, label, value, lkrValue) {
  if (undoTxnDepth === 0 && !applyingUndo)
    return withMoneyUndo(`Template edit — ${label} (${which})`,
      { templates: true },
      () => saveTemplateCell(which, label, value, lkrValue));
  const tpl = ensureTemplates();
  tpl[which] = { ...tpl[which], [label]: value };
  if (lkrValue !== undefined) {
    tpl.lkr = tpl.lkr || { single: {}, family: {} };
    tpl.lkr[which] = { ...(tpl.lkr[which] || {}), [label]: lkrValue };
  }
  state.moneyTemplates = tpl;
  if (DEMO_MODE) { demoStore.save(); render(); setSaveIndicator("✓ Saved", "saved", 1800); return; }
  beginSave();
  const ref = docRef("money", TEMPLATES_DOC_ID);
  const _journalEntry = journalAdd("update",
    ["families", state.familyId, "money", TEMPLATES_DOC_ID],
    { templates: tpl }, true);
  try {
    const { updateDoc, FieldPath } = fb.fsMod;
    if (updateDoc && FieldPath) {
      if (lkrValue !== undefined)
        await updateDoc(ref,
          new FieldPath("templates", which, label), value,
          new FieldPath("templates", "lkr", which, label), lkrValue);
      else
        await updateDoc(ref, new FieldPath("templates", which, label),
          value);
    }
    else throw new Error("FieldPath unavailable");
    journalAck(_journalEntry?.id);
  } catch (err) {
    // Doc may not exist yet (first save): create it with the
    // current independent columns.
    try {
      await fb.fsMod.setDoc(ref, { templates: tpl },
        { merge: true });
    } catch (e2) {
      console.error(e2); toast("Could not save template.");
    }
  }
  endSave(true);
  render();
}
// Extract ONLY the templates from a private budget-import file
// (or a backup). Months/accounts in the file are ignored here.
function extractTemplatesFromImport(data) {
  const raw = data?.parameters?.templates || data?.templates ||
    data?.moneyTemplates || null;
  const tpl = normalizeTemplates(raw);
  if (!tpl || (!Object.keys(tpl.single).length &&
               !Object.keys(tpl.family).length))
    throw new Error("No templates in that file");
  if (templatesLookCorrupted(tpl))
    throw new Error("Templates in that file are identical too");
  return tpl;
}
// Templates-only reset: writes ONLY money/sys-templates. Month
// plans, accounts and everything else stay exactly as they are.
async function importTemplatesOnly(data) {
  if (undoTxnDepth === 0 && !applyingUndo)
    return withMoneyUndo("Template reset from Excel file",
      { templates: true },
      () => withSaveIndicator(() => importTemplatesOnly(data)));
  const tpl = extractTemplatesFromImport(data);
  if (!tpl.aliases && state.moneyTemplates?.aliases)
    tpl.aliases = state.moneyTemplates.aliases;
  state.moneyTemplates = tpl;
  if (DEMO_MODE) demoStore.save();
  else await fb.fsMod.setDoc(docRef("money", TEMPLATES_DOC_ID),
    { templates: tpl }, { merge: true });
  render();
  renderTemplatePopup();
  return tpl;
}
async function handleTemplateResetFile(file) {
  if (!file) return;
  if (!await confirmDialog(
      "Reset Single/Family template from your Excel import file? " +
      "Months and accounts will not change. You can undo with " +
      "↩ Undo / Ctrl+Z.", "Reset template")) return;
  try {
    const data = JSON.parse(await file.text());
    await importTemplatesOnly(data);
    toast("Template reset from your Excel import file ✓ " +
      "Single and Family restored. Plans & accounts untouched.");
  } catch (err) {
    console.error(err);
    toast(err?.message === "Templates in that file are identical too"
      ? "That file's Single/Family are identical too — template not changed."
      : "Could not reset template — choose your budget-import.json file.");
  }
}
// Accounts-only reset from the private Excel import file:
// writes ONLY money/sys-accounts (anchors + SL rate, preserving
// the Splitwise rollover marker). Plans/templates untouched.
function extractAccountsFromImport(data) {
  const raw = data?.parameters?.accounts || data?.accounts || null;
  if (!Array.isArray(raw) || !hasAccountAnchors(raw))
    throw new Error("No bank balances in that file");
  const accounts = raw.filter((a) => a && a.id && !a.deleted &&
    validAnchorValue(a.anchorBalance)).map((a) => ({
      id: String(a.id), name: String(a.name || a.id),
      currency: String(a.currency || "SAR"),
      emoji: String(a.emoji || "🏦"),
      anchorBalance: Math.round(anchorNumber(a.anchorBalance) * 100) / 100,
      anchorDate: Number(a.anchorDate) || Date.now() }));
  if (!accounts.length) throw new Error("No bank balances in that file");
  const slRate = Number(data?.parameters?.slRate) || 0;
  return { accounts, slRate };
}
async function importAccountsOnly(data) {
  // v93: known owner — Excel anchors write to our-family ONLY,
  // never the empty personal workspace the phone may sit in.
  const knownOwner = !DEMO_MODE &&
    isKnownOwnerIdentity(state.user);
  if (!knownOwner && undoTxnDepth === 0 && !applyingUndo)
    return withMoneyUndo("Bank accounts reset from Excel file",
      { accounts: true },
      () => withSaveIndicator(() => importAccountsOnly(data)));
  const { accounts, slRate } = extractAccountsFromImport(data);
  const payload = sanitizeAccountsPayload(accounts,
    slRate > 0 ? slRate : state.slBaseRate,
    state.splitwiseRolloverMonth);
  if (DEMO_MODE) {
    state.accounts = accounts; state.accountsLoaded = true;
    if (slRate > 0) state.slBaseRate = slRate;
    demoStore.save();
  } else if (knownOwner) {
    await ensureAuthReady(state.user);
    await withTimeout(fb.fsMod.setDoc(
      fb.fsMod.doc(fb.db, "families", DEFAULT_FAMILY_ID,
        "money", ACCOUNTS_DOC_ID), payload, { merge: true }),
      9000, "accounts restore write");
    try {
      localStorage.setItem(
        accountsBackupKey(DEFAULT_FAMILY_ID),
        JSON.stringify({ ...payload, savedAt: Date.now() }));
    } catch (e) {}
    accountsServerMissingFor = null;
    state.accountsLoadError = null;
    await forceOurFamilyWorkspace();
    if (state.familyId === DEFAULT_FAMILY_ID) {
      state.accounts = payload.accounts;
      state.accountsLoaded = true;
      if (payload.slBaseRate) state.slBaseRate = payload.slBaseRate;
      backupAccounts();
    }
  } else {
    state.accounts = accounts;
    state.accountsLoaded = true;
    if (slRate > 0) state.slBaseRate = slRate;
    backupAccounts();
    await fb.fsMod.setDoc(docRef("money", ACCOUNTS_DOC_ID),
      payload, { merge: true });
  }
  render();
  return accounts;
}
async function handleAccountsResetFile(file) {
  if (!file) return;
  if (!await confirmDialog(
      "Reset bank account balances from your Excel import file? " +
      "Only bank accounts change — months and templates stay. " +
      "↩ Undo available.", "Reset accounts")) return;
  try {
    const data = JSON.parse(await file.text());
    const accts = await importAccountsOnly(data);
    toast(`Bank accounts reset from Excel ✓ ${accts.length} accounts. ` +
      "Plans & templates untouched.");
  } catch (err) {
    console.error(err);
    toast("Could not reset accounts — choose your budget-import.json file.");
  }
}
// Sheet forecast Budget formulas are ROW-specific (not every item
// with a template label): only these rows XLOOKUP the side table.
// Blank template cell = 0 (stale values must clear). To Home,
// Basic, Badminton, Family Qatar Visit etc. are in the side table
// but have NO forecast formula — applying must never touch them
// (that was the "template totally wrong" bug: To Home was being
// overwritten to the template amount every forecast month).
const TEMPLATE_ROWS = {
  13: "Salary", 53: "Rent", 57: "Food/Living Expense", 58: "Phone",
  61: "Barber", 62: "Selma (Requirement)", 63: "My Children",
  66: "Metro", 67: "Taxi", 69: "Petrol", 70: "Car Maintanace",
  77: "Netflix", 78: "Other Entertaintment", 112: "SLT",
  113: "To Baby", 114: "To Selma", 121: "Sathka/ Sakath"
};
// Special sheet formulas:
//  84 Family Visit: =IF(AND(BQ8=FAMILY, month=SINGLE), FamilyTpl, 0)
//     BQ8 is the account-total cell in the sheet, so in practice
//     this is 0 in the imported forecast (Apr 2027 2,000 is a
//     typed constant) — never overwrite row 84 from template.
//  85 Renewal: Family months only, every 3rd month of the Family
//     run (MOD formula), amount = Family template.
//  86 Family Medical: =IF(month=FAMILY, FamilyTpl, 0)
function templateValue(tpl, label) {
  if (!tpl) return 0;
  const v = tpl[label] ??
    Object.entries(tpl).find(([k]) =>
      templateLabelToSub(k) === templateLabelToSub(label))?.[1];
  return v == null ? 0 : Number(v) || 0;
}
// v65: user-added template item -> a real Money custom line in
// its category (so it shows in the Money dropdown list, search
// and category card, and counts in totals). Stable customId per
// group+name; Apply rewrites only its forecast BUDGET.
const templateItemKey = (group, label) =>
  "tpl:" + group + ":" + subSlug(label);
function ensureTemplateItemLine(plan, label, meta, which, ym) {
  if (!plan || !meta?.group) return null;
  const g = moneyGroupByKey(meta.group);
  if (!g || g.type === "transfer" || g.key === "loan") return null;
  if (!Array.isArray(plan.lines)) plan.lines = [];
  const key = meta.key || templateItemKey(g.key, label);
  let line = plan.lines.find((l) => l.custom &&
    customLineKey(l) === key) ||
    plan.lines.find((l) => l.custom && !l.row &&
      l.group === g.key &&
      String(l.sub).toLowerCase() === String(label).toLowerCase());
  if (!line) {
    line = { custom: true, customId: key, type: g.type,
             group: g.key, groupName: g.name, sub: label,
             budget: 0, actual: 0 };
    plan.lines.push(line);
  }
  line.templateItem = true;
  line.templateCurrency = meta.currency === "LKR" ? "LKR" : "SAR";
  const tplAll = ensureTemplates();
  const lkr = templateSlLkr(tplAll, which, label);
  const sar = templateEffectiveValue(tplAll, which, label);
  if (line.templateCurrency === "LKR" && lkr != null)
    line.templateLkrBudget = lkr;
  else delete line.templateLkrBudget;
  const changed = Number(line.budget) !== sar;
  line.budget = sar;
  return { line, changed };
}
async function saveTemplatesWhole() {
  if (DEMO_MODE) { demoStore.save(); return; }
  await fb.fsMod.setDoc(docRef("money", TEMPLATES_DOC_ID),
    { templates: state.moneyTemplates }, { merge: true });
}
// Add a NEW item in the Template: name + Money category +
// Single/Family amounts (SAR or LKR). It is saved in the
// template AND created as a Money item (current month + every
// forecast month, budget by that month's Single/Family status),
// so it appears in the Money dropdown/search/category at once.
// Template Apply later updates its forecast budget like the rest.
async function addTemplateItem({ name, group, currency,
                                 single, family }) {
  const label = String(name || "").trim();
  const g = moneyGroupByKey(group);
  if (!label || !g || g.type === "transfer" || g.key === "loan") {
    toast(g?.key === "loan"
      ? "Loan persons are added in the 🤝 Loan tab — Money keeps one Loan line."
      : "Enter item name and choose a Money category"); return false;
  }
  const cur = currency === "LKR" ? "LKR" : "SAR";
  const vals = { single, family };
  for (const k of ["single", "family"])
    if (vals[k] != null && !Number.isFinite(vals[k])) {
      toast("Please enter valid Single / Family amounts");
      return false;
    }
  const tpl0 = ensureTemplates();
  const exists = [tpl0.single, tpl0.family].some((col) =>
    Object.keys(col || {}).some((l) =>
      l.toLowerCase() === label.toLowerCase())) ||
    TEMPLATE_ORDER.some((l) => l.toLowerCase() === label.toLowerCase());
  if (exists) {
    toast("\u201c" + label + "\u201d is already in the template \u2014 edit its Single / Family amounts in the list.");
    return false;
  }
  const curYm = currentMonthKey();
  const months = [curYm, ...availableMoneyMonths()
    .filter((ym) => isFutureMonth(ym) && state.monthPlans[ym])]
    .filter((ym, i, a) => a.indexOf(ym) === i)
    .filter((ym) => !isMonthFrozen(ym));
  await withMoneyUndo("Template new item \u2014 " + label +
      " (" + g.name + ")",
    { templates: true, plans: months }, async () => {
      const tpl = ensureTemplates();
      tpl.items = tpl.items || {};
      tpl.items[label] = { group: g.key, currency: cur,
        key: templateItemKey(g.key, label) };
      for (const which of ["single", "family"]) {
        const v = vals[which];
        tpl[which] = { ...tpl[which],
          [label]: v == null ? null
            : cur === "LKR" ? lkrToSar(v) : round2(v) };
        if (cur === "LKR") {
          tpl.lkr = tpl.lkr || { single: {}, family: {} };
          tpl.lkr[which] = { ...(tpl.lkr[which] || {}),
            [label]: v == null ? null : round2(v) };
        }
      }
      state.moneyTemplates = tpl;
      await saveTemplatesWhole();
      for (const ym of months) {
        const plan = ensurePlanForCustom(ym);
        const which = isFutureMonth(ym)
          ? (/single/i.test(plan.livingWith || "")
              ? "single" : "family")
          : (/single/i.test(plan.livingWith || "")
              ? "single" : "family");
        ensureTemplateItemLine(plan, label, tpl.items[label],
          which, ym);
        plan.edited = true;
        await saveMonthPlan(ym);
      }
    });
  toast("\u2713 \u201c" + label + "\u201d added to Template + Money (" +
    g.name + ") \u2014 in the dropdown, search and category list. " +
    "Apply updates its forecast budget. \u21a9 Undo recalls it.");
  render();
  renderTemplatePopup();
  return true;
}
function applyTemplateToPlan(plan, which, ym) {
  const tplAll = ensureTemplates();
  const tpl = tplAll[which];
  if (!tpl || !plan) return 0;
  ensurePlanDeltas(plan);
  let changed = 0;
  const setRow = (row, value) => {
    let l = (plan.lines || []).find((x) => x.row === row);
    if (!l) {
      l = { row, type: "expense", group: "other", groupName: "Other",
            sub: templateLabelToSub(TEMPLATE_ROWS[row] || ("Row " + row)),
            label: TEMPLATE_ROWS[row] || "", budget: 0, actual: 0 };
      plan.lines = plan.lines || [];
      plan.lines.push(l);
      plan.lines.sort((a, b) => (a.row || 999) - (b.row || 999));
    }
    let v = Number(value);
    const rowLabel = TEMPLATE_ROWS[row];
    const tplLkr = rowLabel ? templateSlLkr(tplAll, which, rowLabel) : null;
    if (tplLkr != null && v) { l.slLkr = tplLkr; delete l.slManual; v = lkrToSar(tplLkr); }
    else if (SL_LKR_BASE[row] && v) { l.slLkr = SL_LKR_BASE[row]; delete l.slManual; v = lkrToSar(SL_LKR_BASE[row]); }
    if (Number(l.budget) !== v) { l.budget = v; changed++; }
  };
  for (const [rowStr, label] of Object.entries(TEMPLATE_ROWS))
    setRow(Number(rowStr), templateEffectiveValue(tplAll, which, label));
  // Row 86 Family Medical, row 85 Renewal (family, every 3rd).
  setRow(86, which === "family"
    ? templateValue(tplAll.family, "Family Medicle") : 0);
  let renewal = 0;
  if (which === "family" && ym) {
    // Count consecutive Family months ending at ym (sheet MOD
    // formula over the Living-With row): renewal lands on the
    // 3rd, 6th, ... month of a Family run. Feb 2027 is the 3rd
    // Family month (Dec, Jan, Feb) and carries it in the sheet.
    const months = availableMoneyMonths()
      .filter((k) => /^\d{4}-\d{2}$/.test(k) && k <= ym);
    let run = 0;
    for (let i = months.length - 1; i >= 0; i--) {
      const lw = months[i] === ym ? which
        : (/single/i.test(state.monthPlans[months[i]]?.livingWith || "")
            ? "single" : "family");
      if (lw !== "family") break;
      run++;
    }
    if (run > 0 && run % 3 === 0)
      renewal = templateValue(tplAll.family, "Family Visit renewel");
  }
  setRow(85, renewal);
  // v65: user-added template items apply to forecast too — the
  // Money custom line is created/updated in its category.
  for (const [label, meta] of Object.entries(tplAll.items || {})) {
    const r = ensureTemplateItemLine(plan, label, meta, which, ym);
    if (r?.changed) changed++;
  }
  plan.livingWith = which === "single" ? "Single" : "Family";
  plan.edited = true;
  return changed;
}
async function applyTemplate(ym, which) {
  const plan = state.monthPlans[ym];
  if (!plan || !isFutureMonth(ym)) return;
  if (!guardMonthOpen(ym)) return;
  if (undoTxnDepth === 0 && !applyingUndo)
    return withMoneyUndo(
      `Apply ${which.toUpperCase()} template to ${planLabel(ym)}`,
      { plans: [ym] }, () => applyTemplate(ym, which));
  const changed = applyTemplateToPlan(plan, which, ym);
  await saveMonthPlan(ym);
  toast(`Template ${which.toUpperCase()} applied to ${planLabel(ym)} ` +
        `(${changed} items) ✓`);
  render();
}
// Apply writes forecast PLANS only — it must never write templates.
async function applyTemplatesToForecast(chosen = null) {
  const allFuture = availableMoneyMonths().filter(isFutureMonth)
    .filter((ym) => state.monthPlans[ym]);
  const future = allFuture.filter((ym) => !isMonthFrozen(ym));
  const skippedFrozen = allFuture.length - future.length;
  if (undoTxnDepth === 0 && !applyingUndo && future.length)
    return withMoneyUndo(
      chosen ? "Apply " + chosen.toUpperCase() +
                 " template to ALL forecast months"
             : "Apply templates to ALL forecast months",
      { plans: future },
      () => withSaveIndicator(() => applyTemplatesToForecast(chosen)));
  let months = 0, items = 0;
  for (const ym of future) {
    const plan = state.monthPlans[ym];
    const which = chosen ||
      (/single/i.test(plan.livingWith || "") ? "single" : "family");
    items += applyTemplateToPlan(plan, which, ym);
    months++;
    if (DEMO_MODE) continue;
    await fb.fsMod.setDoc(docRef("money", PLAN_DOC_PREFIX + ym), { plan });
  }
  if (DEMO_MODE) demoStore.save();
  toast(months
    ? `Forecast updated: ${months} month(s), ${items} item(s) ✓ ` +
      `Past & current untouched.` +
      (skippedFrozen ? ` 🔒 ${skippedFrozen} frozen month(s) skipped.` : "") +
      ` ↩ Undo / Ctrl+Z recalls it.`
    : skippedFrozen
      ? "🔒 All forecast months are frozen — unfreeze to apply."
      : "No forecast months yet — add one first.");
  render();
}
// Excel side-table order (Budget BW66:BW96), exact sheet labels.
const TEMPLATE_ORDER = [
  "Salary", "Basic", "Rent", "Phone", "Food/Living Expense",
  "Barber", "Metro", "Taxi", "Other Entertaintment", "Netflix",
  "Badminton", "Petrol", "Car Maintanace", "My Children",
  "Selma (Requirement)", "Family Visit (Visa & Ticket)",
  "Family Visit renewel", "Family Medicle", "To Baby", "To Selma",
  "SLT", "Sathka/ Sakath", "Family Qtar Visit", "To Home"
];
// In the Excel table but with no forecast formula: shown for
// reference, Apply never overwrites these plan rows.
const TEMPLATE_REFERENCE_ONLY = ["Basic", "Badminton",
  "Family Visit (Visa & Ticket)", "Family Qtar Visit", "To Home"];
function templatesEditorHtml(ym) {
  const tpl = ensureTemplates();
  const extras = [...new Set([...Object.keys(tpl.single || {}),
    ...Object.keys(tpl.family || {})])]
    .filter((l) => !TEMPLATE_ORDER.includes(l));
  const labels = [...TEMPLATE_ORDER, ...extras];
  const cell = (which, label) => {
    const lkr = templateSlLkr(tpl, which, label);
    if (lkr != null)
      return `<span class="tpl-cell"><span class="bva-amt tpl-sl"
        data-template-edit="${which}|${esc(label)}"
        title="Tap to edit LKR — SAR = LKR ÷ ${slRate()}">${
        mny(lkr, " LKR")}<small class="tpl-sar">= ${
        mny(lkrToSar(lkr), " SAR")}</small></span></span>`;
    const v = tpl[which]?.[label];
    return `<span class="tpl-cell"><span class="bva-amt"
      data-template-edit="${which}|${esc(label)}" title="Tap to edit">${
      v == null ? "—" : mny(v)}</span></span>`;
  };
  const corrupted = templatesLookCorrupted(tpl);
  const futureMonths = availableMoneyMonths().filter(isFutureMonth)
    .filter((k) => state.monthPlans[k]);
  const selectedTarget = isFutureMonth(ym) && state.monthPlans[ym]
    ? ym : futureMonths[0] || null;
  const which = state.templateApplyWhich ||
    (/single/i.test(state.monthPlans[selectedTarget]?.livingWith || "")
      ? "single" : "family");
  state.templateApplyWhich = which;
  const nextNew = nextForecastMonthKey();
  const applyPanel = `<div class="tpl-apply-panel">
    <div class="section-label" style="margin:0">Apply</div>
    <div class="living-toggle" role="group"
      aria-label="Single or Family template">
      <button type="button" data-template-which="single"
        class="${which === "single" ? "active" : ""}">👤 Single</button>
      <button type="button" data-template-which="family"
        class="${which === "family" ? "active" : ""}">👨‍👩‍👧 Family</button>
    </div>
    <button type="button" class="btn btn-primary btn-block"
      data-apply-selected ${selectedTarget ? "" : "disabled"}>
      ✅ Apply ${which.toUpperCase()} to selected month${
        selectedTarget ? ": " + esc(planLabel(selectedTarget)) : ""}</button>
    <button type="button" class="btn btn-block"
      data-apply-all ${futureMonths.length ? "" : "disabled"}>
      🔮 Apply ${which.toUpperCase()} to ALL forecast months${
        futureMonths.length ? " (" + futureMonths.length + ")" : ""}</button>
    <button type="button" class="btn btn-block"
      data-add-forecast-apply>
      ＋ Add new forecast month (${esc(monthLabel(nextNew))}) +
      apply ${which.toUpperCase()}</button>
    
  </div>`;
  return `${corrupted ? `<div class="tpl-warning" role="alert">
      ⚠️ Template values look corrupted — Single and Family are
      identical on every row. Reset from your Excel import file
      below; your months and accounts will not change.</div>` : ""}
    
    <form id="tpl-new-item-form" class="tpl-new-item">
      <div class="section-label" style="margin:0">＋ New</div>
      <div class="form-row">
        <label class="field">Item name
          <input id="tpl-new-name" autocomplete="off"
            placeholder="e.g. Gym, School fees…"></label>
        <label class="field">Money category
          <select id="tpl-new-group">${allMoneyGroups()
            .filter((g) => g.type !== "transfer" && g.key !== "loan").map((g) =>
            `<option value="${esc(g.key)}">${g.emoji} ${esc(g.name)}</option>`).join("")}</select></label>
        <label class="field">Currency
          <select id="tpl-new-currency">
            <option value="SAR">SAR</option>
            <option value="LKR">LKR (÷ ${slRate()})</option>
          </select></label>
      </div>
      <div class="form-row">
        <label class="field">Single amount
          <input id="tpl-new-single" type="text" data-amount-input
            inputmode="decimal" placeholder="0.00"></label>
        <label class="field">Family amount
          <input id="tpl-new-family" type="text" data-amount-input
            inputmode="decimal" placeholder="0.00"></label>
      </div>
      <button type="submit" class="btn btn-primary btn-block">
        ＋ Add item to Template + Money</button>
      
    </form>
    ${applyPanel}
    <div class="tpl-row tpl-head"><span class="tpl-name">Item</span>
      <span class="tpl-cell">Single</span>
      <span class="tpl-cell">Family</span></div>
    ${labels.map((label) => `<div class="tpl-row">
      <span class="tpl-name">${moneyNameHtml(label, { template: true })}${
        TEMPLATE_REFERENCE_ONLY.includes(label)
          ? ' <small class="tpl-ref">ref</small>' : ""}${
        tpl.items?.[label] ? ` <small class="tpl-ref">${esc(moneyGroupByKey(tpl.items[label].group)?.name || tpl.items[label].group)}${tpl.items[label].currency === "LKR" ? " · LKR" : ""}</small>` : ""}</span>
      ${cell("single", label)}${cell("family", label)}</div>`).join("")}
    <label class="btn btn-block tpl-reset" style="text-align:center;margin-top:12px">
      ↺ Reset template from Excel import file
      <input type="file" accept=".json,application/json" hidden
        data-template-reset-file></label>
    
    `;
}
function moneyExtrasHtml(ym, s) {
  // Collapsed into ⚙️ More: chart, loan balances, export.
  // Templates open as a POPUP (button below), never always-visible.
  return `${endBalanceChartHtml()}
    <div class="form-row" style="margin-top:10px">
      <button type="button" class="btn btn-small" data-export-json>
        ⬇️ Backup (JSON)</button>
      <button type="button" class="btn btn-small" data-export-csv>
        ⬇️ This month (CSV)</button>
    </div>
    <button type="button" class="btn btn-primary btn-block"
      data-open-templates style="margin-top:10px">
      🧩 Single / Family Template</button>`;
}
// Template editor popup: hidden until the 🧩 button is clicked.
function renderTemplatePopup() {
  const dlg = $("#template-dialog");
  const body = $("#template-dialog-body");
  if (!dlg || !body) return;
  if (!state.showTemplatePopup) {
    if (dlg.open) dlg.close();
    return;
  }
  const ym = state.templateMonth || state.moneyMonth ||
    currentMonthKey();
  body.innerHTML = templatesEditorHtml(ym);
  bindTemplateControls(body, ym);
  if (!dlg.open) {
    if (typeof dlg.showModal === "function") dlg.showModal();
    else dlg.setAttribute("open", "");
  }
}
function openTemplatePopup(ym) {
  state.templateMonth = ym || state.moneyMonth || currentMonthKey();
  state.showTemplatePopup = true;
  renderTemplatePopup();
}
function closeTemplatePopup() {
  state.showTemplatePopup = false;
  renderTemplatePopup();
}
function bindTemplateControls(root, ymNow) {
  bindMoneyNameEdits(root);
  const newForm = root.querySelector("#tpl-new-item-form");
  if (newForm) newForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const amt = (id) => {
      const v = root.querySelector(id)?.value.trim();
      return v === "" || v == null ? null : parseAmountInput(v);
    };
    await addTemplateItem({
      name: root.querySelector("#tpl-new-name")?.value,
      group: root.querySelector("#tpl-new-group")?.value,
      currency: root.querySelector("#tpl-new-currency")?.value,
      single: amt("#tpl-new-single"),
      family: amt("#tpl-new-family") });
  });
  $$("[data-template-reset-file]", root).forEach((input) => {
    input.onchange = async () => {
      const file = input.files && input.files[0];
      input.value = "";
      await handleTemplateResetFile(file);
    };
  });
  $$("[data-template-edit]", root).forEach((el) => {
    el.onclick = (e) => {
      e.stopPropagation();
      const [which, label] = el.dataset.templateEdit.split("|");
      if (which !== "single" && which !== "family") return;
      const tplNow = ensureTemplates();
      const slLkr = templateSlLkr(tplNow, which, label);
      const current = slLkr != null ? slLkr
        : (tplNow[which]?.[label] ?? "");
      openInlineEditor(el, current, "signed", async (raw) => {
        const value = raw === "" ? null : parseAmountInput(raw);
        if (value !== null && !Number.isFinite(value)) {
          toast("Please enter a valid amount"); return;
        }
        // Only this cell/column is written — the other column is
        // never copied or rewritten by an edit. SL items edit the
        // LKR amount; SAR is derived at the manual rate.
        if (label in SL_TEMPLATE_LKR ||
            tplNow.items?.[label]?.currency === "LKR")
          await saveTemplateCell(which, label,
            value === null ? null : lkrToSar(value), value);
        else
          await saveTemplateCell(which, label,
            value === null ? null : Math.round(value * 100) / 100);
        toast("Template saved ✓ auto-saved — Apply to update forecast");
      });
    };
  });
  const futureMonths = availableMoneyMonths().filter(isFutureMonth)
    .filter((k) => state.monthPlans[k]);
  const selectedTarget = isFutureMonth(ymNow) && state.monthPlans[ymNow]
    ? ymNow : futureMonths[0] || null;
  const which = state.templateApplyWhich || "family";
  $$("[data-template-which]", root).forEach((b) => b.onclick = () => {
    state.templateApplyWhich = b.dataset.templateWhich;
    renderTemplatePopup();
  });
  $$("[data-apply-selected]", root).forEach((b) => b.onclick = async () => {
    if (!selectedTarget) return;
    if (await confirmDialog(
      `Apply ${which.toUpperCase()} template to selected month ` +
      `${planLabel(selectedTarget)}? Only that month changes. ` +
      "↩ Undo available.", "Apply to selected")) {
      try {
        await applyTemplate(selectedTarget, which);
        renderTemplatePopup();
      } catch (e) { console.error(e); toast("Could not apply template."); }
    }
  });
  $$("[data-apply-all]", root).forEach((b) => b.onclick = async () => {
    if (await confirmDialog(
      `Apply ${which.toUpperCase()} template to ALL ` +
      `${futureMonths.length} forecast months? Past and current ` +
      "months will not change. ↩ Undo available.",
      "Apply to ALL forecast")) {
      try {
        await applyTemplatesToForecast(which);
        renderTemplatePopup();
      } catch (e) { console.error(e); toast("Could not apply templates."); }
    }
  });
  $$("[data-add-forecast-apply]", root).forEach((b) =>
    b.onclick = async () => {
      const nextNew = nextForecastMonthKey();
      if (await confirmDialog(
        `Add new forecast month ${monthLabel(nextNew)} and apply ` +
        `${which.toUpperCase()} template to it? It will appear in ` +
        "the month selector and End Balance strip. You can undo " +
        "with ↩ Undo / Ctrl+Z.", "Add month + apply")) {
        try {
          await addForecastMonth(which);
          renderTemplatePopup();
        } catch (e) {
          console.error(e); toast("Could not add forecast month.");
        }
      }
    });
}
function bindTemplatePopupChrome() {
  const dlg = $("#template-dialog");
  if (!dlg || dlg.dataset.bound) return;
  dlg.dataset.bound = "1";
  $("#template-dialog-close")?.addEventListener("click",
    closeTemplatePopup);
  // Esc (native cancel) and tap-outside both close.
  dlg.addEventListener("cancel", () => {
    state.showTemplatePopup = false;
  });
  dlg.addEventListener("click", (e) => {
    if (e.target !== dlg) return;
    const r = dlg.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right ||
        e.clientY < r.top || e.clientY > r.bottom)
      closeTemplatePopup();
  });
}

// ---------- End Balance -> Total Expenses window (v45) ----------
// Clicking End Balance (hero, summary, forecast chip/list, chart
// bar) for ANY month opens a window with that month's Total
// Expenses breakdown: every expense item grouped as in the
// sheet, Budget (forecast) + Actual editable instantly
// (auto-save + undo, totals/End update live). Frozen months
// are read-only. Click outside / Esc / ✕ closes back to the UI.
function expenseWindowGroups(ym, s) {
  const comp = s.comp || {};
  const frozen = isMonthFrozen(ym);
  const item = (name, groupKey, opts = {}) => {
    const v = opts.values || comp[opts.row] || { budget: 0, actual: 0 };
    return { name, group: groupKey, row: opts.row || null,
      customKey: opts.customKey || null, internal: !!opts.internal,
      kind: opts.kind || null,
      budget: Number(v.budget) || 0, actual: Number(v.actual) || 0,
      budgetEditable: !frozen && opts.budgetEditable !== false,
      actualEditable: !frozen && opts.actualEditable !== false,
      note: opts.note || "" };
  };
  const groupItems = (g) => {
    const rows = [];
    for (const sub of g.subs) {
      if (sub === "Internal Bank Charge") continue; // Bank tab only
      const r = SUB_ROW[sub];
      if (r) rows.push(item(sub, g.key, { row: r }));
    }
    for (const l of (s.plan?.lines || []))
      if (l.custom && !l.row && l.group === g.key)
        rows.push(item(l.sub, g.key, { customKey: customLineKey(l),
          values: { budget: Number(l.budget) || 0,
                    actual: customActualTotal(ym, l) },
          note: "new item" }));
    return rows;
  };
  const byKey = (k) => moneyGroupByKey(k);
  const section = (title, subtotalRow, groupKeys, extra = []) => ({
    title, subtotalRow,
    subtotal: comp[subtotalRow] || { budget: 0, actual: 0 },
    groups: groupKeys.map((k) => ({ group: byKey(k),
      items: groupItems(byKey(k)) })).concat(extra) });
  return [
    section("🏠 Living Country Expenses", 95,
      ["home", "daily-living", "transportation", "entertainment", "misc"]),
    section("💍 Wedding", 97, ["wedding"]),
    section("🌏 Other Expenses", 124,
      ["travel-sl", "sl-expenses", "education", "other"]),
    section("📈 Investment (budget only in Total Expenses)", 131,
      ["investment"]),
    { title: "🏦 Bank Transfer", subtotalRow: 141,
      subtotal: comp[141] || { budget: 0, actual: 0 },
      groups: [{ group: byKey("transfer"), items: [
        item("Bank Transfer (Manual)", "transfer",
          { kind: "btmanual", values: s.bankTransferManual,
            note: "manual expense in Money" }),
        item("Bank Transfer (Linked)", "transfer",
          { values: s.bankTransferLinked,
            budgetEditable: false, actualEditable: false,
            note: "linked Bank transfer section · detail in 🏦 Bank tab" })
      ] }] },
    { title: "⚖️ Budget Adjustment (budget only, derived)",
      subtotalRow: 148, subtotal: comp[148] || { budget: 0, actual: 0 },
      groups: [{ group: null, items: [
        item("Budget Adjustment", "budget-adjustment", { row: 148,
          budgetEditable: false, actualEditable: false,
          note: "auto from sheet equation" }) ] }] }
  ];
}
function expenseWindowHtml(ym) {
  const s = moneySummary(ym);
  const frozen = isMonthFrozen(ym);
  const future = isFutureMonth(ym);
  const end = future ? s.endBalance.budget : s.endBalance.actual;
  const cell = (it, field) => {
    const editable = field === "budget" ? it.budgetEditable
                                       : it.actualEditable;
    const kind = it.kind || (it.internal ? "internal"
      : it.customKey ? "custom" : "row");
    const id = it.kind ? it.kind
      : it.internal ? INTERNAL_CHARGE_KEY
      : it.customKey || it.row;
    return editable
      ? `<input class="expense-amt" type="text" data-amount-input
           inputmode="decimal" value="${money(it[field]).replace(/,/g, "")}"
           data-expense-edit="${esc(ym)}|${kind}|${esc(id)}|${field}"
           aria-label="${esc(it.name)} ${field}">`
      : `<span class="expense-ro ${it[field] < 0 ? "neg" : ""}">${
          mny(it[field])}</span>`;
  };
  const rowHtml = (it) => {
    const bal = it.budget - it.actual;
    return `<div class="expense-row">
      <span class="expense-name">${moneyNameHtml(it.name,
        { row: it.row || null, ym,
          customKey: it.kind ? null : (it.customKey || null) })}${
        it.note ? ` <small class="money-area">${esc(it.note)}</small>` : ""}</span>
      <span class="expense-cell">${cell(it, "budget")}</span>
      <span class="expense-cell">${cell(it, "actual")}</span>
      <span class="expense-cell expense-bal ${bal < 0 ? "money-over" : ""}">${
        mny(bal)}</span>
    </div>`;
  };
  const allGroups = expenseWindowGroups(ym, s);
  const recorded = (it) => Math.abs(it.budget) > 0.004 ||
    Math.abs(it.actual) > 0.004;
  const sections = allGroups.map((sec) => ({...sec,
    groups: sec.groups.map((g)=>({...g,
      items:g.items.filter(recorded)}))
      .filter((g)=>g.items.length)}))
    .filter((sec)=>sec.groups.length).map((sec) => `
    <div class="expense-section">
      <div class="expense-section-head"><span>${esc(sec.title)}</span>
        <span>Budget ${mny(sec.subtotal.budget)} · Actual ${
          mny(sec.subtotal.actual)}</span></div>
      ${sec.groups.map((g) => `
        ${g.group && sec.groups.length > 1
          ? `<div class="expense-group-head">${g.group.emoji} ${
              esc(g.group.name)}</div>` : ""}
        ${g.items.map(rowHtml).join("")}`).join("")}
    </div>`).join("");
  const allMonths = computeAllMonths();
  const fcKeys = availableMoneyMonths()
    .filter((k) => k === currentMonthKey() || isFutureMonth(k));
  const fcStrip = `<div class="expense-fc-strip" aria-label="Forecast end balances">
    ${fcKeys.map((k) => {
      const c = allMonths[k]?.comp[5] || { budget: 0, actual: 0 };
      const endV = isFutureMonth(k) ? c.budget : c.actual;
      const short = new Date(k + "-15T12:00:00").toLocaleDateString(
        undefined, { month: "short", year: "2-digit" });
      return `<button type="button" class="expense-fc-chip ${k === ym ? "selected" : ""}"
        data-expense-month="${esc(k)}" title="${esc(planLabel(k))} End ${money(endV)} SAR">
        <span>${k === currentMonthKey() ? "📍" : "🔮"}${esc(short)}</span>
        <strong class="${endV < 0 ? "neg" : ""}">${mny(Math.round(endV))}</strong>
      </button>`;
    }).join("")}</div>`;
  const loanT = loanTotals(allMonths, ym);
  // v65: loan edits instantly here too — person Budget/Actual
  // inputs, tap a record for every field, ＋ Add loan below.
  const loanCell = (person, field, v) => loanAmountCellHtml(ym, person,
    field, v,
    frozen || isPastLoanMonth(ym) || /splitwise/i.test(person));
  const monthEnd = loanMonthEndBalance(allMonths, ym);
  // v223: Actual AND planned loans appear here — a person with
  // an actual balance, or a planned borrow/give-back from this
  // month onward, shows even when this month itself is 0/0.
  const loanPeopleShown = loanT.people.filter((pp) => {
    const mv = loanPersonMonth(pp.person, ym, allMonths);
    return Math.abs(mv.budget) > 0.004 || Math.abs(mv.actual) > 0.004 ||
      Math.abs(pp.cumulative) > 0.004 ||
      Math.abs(pp.forecastBorrow) > 0.004 ||
      Math.abs(pp.forecastRepay) > 0.004;
  });
  const loanRows = loanPeopleShown.map((pp) => {
    const mv = loanPersonMonth(pp.person, ym, allMonths);
    const sw = /splitwise/i.test(pp.person);
    return `<div class="loan-cf-row"><span class="expense-name">🤝 ${esc(pp.person)}<small class="loan-person-info">${loanRemainingHtml(pp)}</small></span>
      <span class="expense-cell">${loanCell(pp.person, "budget", mv.budget)}</span>
      <span class="expense-cell">${loanCell(pp.person, "actual", mv.actual)}</span>
      <span class="expense-cell ${monthEnd < 0 ? "neg" : ""}">${mny(monthEnd)}</span>
      <button type="button" class="loan-delete-btn"
        data-del-loan-sched="${esc(ym)}|${esc(pp.person)}"
        ${frozen || isPastLoanMonth(ym) || sw ? "disabled" : ""}
        aria-label="Delete ${esc(pp.person)} loan item ${esc(planLabel(ym))}"
        title="${sw ? "Splitwise follows its bank-account balance in 🏦 Bank" : frozen ? "🔒 Frozen month" : "🗑️ Delete (Money reversed, ↩ Undo recalls)"}">🗑️</button></div>`;
  }).join("");
  const loanDetails = loanDetailRecords()
    .filter((e) => (e.month || monthKeyOf(e.date || 0)) === ym);
  const loanSection = `<div class="expense-section expense-loan">
    <div class="expense-section-head"><span>🤝 Loan cash flow — ${esc(planLabel(ym))}</span>
      <span>End Balance ${mny(monthEnd)}</span></div>
    <div class="loan-cf-row loan-cf-head"><span>Person · Month</span>
      <span>Planned</span><span>Actual</span><span>End Bal</span><span></span></div>
    ${loanRows}
    <div class="loan-cf-row loan-cf-total"><span>Loan total · ${esc(planLabel(ym))}</span>
      <span>${mny(s.comp[49]?.budget || 0)}</span>
      <span>${mny(s.comp[49]?.actual || 0)}</span>
      <span class="${monthEnd < 0 ? "neg" : ""}">${mny(monthEnd)}</span><span></span></div>
    ${loanRemainingTotalHtml(loanPeopleShown)}
    ${loanDetails.length ? `<div class="section-label" style="margin:8px 0 2px">Records</div>
      ${loanDetails.slice().reverse().map(loanRecordRowHtml).join("")}` : ""}
    ${frozen || isPastLoanMonth(ym) ? "" : loanInstantAddHtml(ym)}
    </div>`;
  return `
    <div class="expense-top">
    <div class="expense-summary expense-summary-end-only">
      <div><span>${future ? "🔮 Projected End Balance" : "⚖️ End Balance"}</span>
        <strong class="${end < 0 ? "neg" : ""}">${mny(end)}</strong>
        <small>Budget end ${mny(s.endBalance.budget)} · Actual end ${
          mny(s.endBalance.actual)}</small></div>
    </div>
    ${fcStrip}
    </div>
    ${frozen ? `<p class="expense-frozen">🔒 ${esc(planLabel(ym))} is
      frozen — budget + actual are read-only. Tap 🔓 Unfreeze in
      Money to edit.</p>`
      : ""}
    <div class="expense-row expense-head"><span>Expense item</span>
      <span class="expense-cell">Budget</span>
      <span class="expense-cell">Actual</span>
      <span class="expense-cell">Bal</span></div>
    ${loanSection}
    <div class="expense-section"><div class="expense-section-head"><span>⚖️ End Balance — current & forecast</span></div>${endBalanceFullListHtml(allMonths, ym, "data-expense-month")}</div>
    ${sections || ``}
    ${frozen ? "" : `<div class="expense-add">
      <div class="section-label">＋ Add</div>
      <div class="form-row">
        <label class="field">Search item
          <input id="expense-add-search" autocomplete="off"
            placeholder="petrol, rent, groceries…"
            value="${esc(state.expenseAddSearch || "")}"></label>
        <label class="field">Budget
          <input id="expense-add-budget" data-amount-input
            inputmode="decimal" placeholder="0"></label>
        <label class="field">Actual
          <input id="expense-add-actual" data-amount-input
            inputmode="decimal" placeholder="0"></label>
      </div>
      <div id="expense-add-results"></div>
    </div>`}
    <div class="expense-total"><span>🧾 Total Expenses</span>
      <span>${mny(s.totalExpenses.budget)}</span>
      <span>${mny(s.totalExpenses.actual)}</span>
      <span class="${s.totalExpenses.budget - s.totalExpenses.actual < 0
        ? "money-over" : ""}">${
        mny(s.totalExpenses.budget - s.totalExpenses.actual)}</span></div>`;
}
async function setExpenseWindowAmount(ym, kind, id, field, value) {
  if (!guardMonthOpen(ym)) return;
  if (kind === "btmanual") {
    if (field === "budget")
      await setBankTransferManualBudget(ym, value);
    else setBankTransferManualActualTotal(ym, value);
    return;
  }
  if (kind === "custom") {
    await updateCustomLine(ym, id, field, value);
    return;
  }
  if (kind === "internal") {
    // Actual total set via a dated record (difference), like
    // quick-add Set total — charges stay identified.
    const cur = internalChargeItem(ym).actual;
    await quickAddMoneyItem({ ym, name: "Internal Bank Charge",
      group: "misc", type: "expense",
      customKey: INTERNAL_CHARGE_KEY, currentActual: cur,
      amount: value, mode: "set", note: "Set from Total Expenses window" });
    return;
  }
  const row = Number(id);
  if (field === "actual" && row !== 57) {
    // Displayed actual = sheet base + recorded entries on top.
    // Edit the TOTAL: adjust the base by the same difference so
    // entries are never double-counted.
    const s = moneySummary(ym);
    const line = (s.plan?.lines || []).find((l) => l.row === row);
    const additions = round2((s.comp[row]?.actual || 0) -
      (Number(line?.actual) || 0));
    await setPlanRowAmount(ym, row, field, round2(value - additions));
    return;
  }
  await setPlanRowAmount(ym, row, field, value);
}
let expenseWindowSig = null;
function renderExpenseWindow() {
  const dlg = $("#expense-dialog");
  const body = $("#expense-dialog-body");
  if (!dlg || !body) return;
  const ym = state.expenseWindowMonth;
  if (!ym) {
    expenseWindowSig = null;
    if (dlg.open) dlg.close();
    return;
  }
  const html = expenseWindowHtml(ym);
  loadUndoStacks();
  const undoBtn = $("#expense-undo"), redoBtn = $("#expense-redo");
  if (undoBtn) undoBtn.disabled = !undoStack.length;
  if (redoBtn) redoBtn.disabled = !redoStack.length;
  const title = $("#expense-dialog-title");
  if (title) title.textContent =
    "🧾 Total Expenses — " + planLabel(ym) +
    (isFutureMonth(ym) ? " (forecast)" : "");
  if (html !== expenseWindowSig) {
    expenseWindowSig = html;
    // Preserve window scroll + the field being edited across
    // the live refresh after an instant edit.
    const scrollTop = body.scrollTop;
    const active = document.activeElement;
    const activeKey = active?.dataset?.expenseEdit || null;
    const activeValue = activeKey ? active.value : null;
    const sel = activeKey && active.selectionStart != null
      ? [active.selectionStart, active.selectionEnd] : null;
    body.innerHTML = html;
    bindExpenseWindowControls(body);
    markDragScrollable(); // v69: End window month chips drag-scroll
    body.scrollTop = scrollTop;
    if (activeKey) {
      const el = body.querySelector(
        `[data-expense-edit="${CSS.escape(activeKey)}"]`);
      if (el) {
        if (activeValue !== null && el.value !== activeValue &&
            document.activeElement !== el) el.value = activeValue;
        el.dataset.restoringFocus = "1";
        el.focus({ preventScroll: true });
        delete el.dataset.restoringFocus;
        if (sel && el.setSelectionRange) {
          try { el.setSelectionRange(sel[0], sel[1]); } catch (e) {}
        }
      }
    }
  }
  if (!dlg.open) {
    if (typeof dlg.showModal === "function") dlg.showModal();
    else dlg.setAttribute("open", "");
  }
}
function bindExpenseWindowControls(root) {
  bindLoanEditControls(root);
  bindMoneyNameEdits(root);
  bindLoanInstantAdd(root, () => state.expenseWindowMonth);
  $$("[data-expense-month]", root).forEach((b) => b.onclick = () => {
    state.expenseWindowMonth = b.dataset.expenseMonth;
    expenseWindowSig = null;
    renderExpenseWindow();
  });
  const addSearch = root.querySelector("#expense-add-search");
  if (addSearch) {
    const ym = state.expenseWindowMonth;
    const renderAdd = () => {
      state.expenseAddSearch = addSearch.value;
      const q = addSearch.value.trim().toLowerCase();
      const box = root.querySelector("#expense-add-results");
      if (!box) return;
      if (!q) { box.innerHTML =
        ``; return; }
      const items = expenseWindowGroups(ym, moneySummary(ym))
        .flatMap((sec)=>sec.groups.flatMap((g)=>g.items))
        .filter((it)=>it.name.toLowerCase().includes(q) ||
          moneyDisplayName(it.name, { row: it.row || null,
            customKey: it.kind ? null : (it.customKey || null) })
            .toLowerCase().includes(q)).slice(0,12);
      box.innerHTML = items.length ? items.map((it)=>{
        const kind = it.kind || (it.internal ? "internal" : it.customKey ? "custom" : "row");
        const id = it.kind ? it.kind : it.internal ? INTERNAL_CHARGE_KEY : it.customKey || it.row;
        return `<button type="button" class="suggest-row"
          data-expense-add="${esc(kind)}|${esc(id)}|${esc(it.name)}">
          <span class="suggest-name">＋ ${esc(moneyDisplayName(it.name,
            { row: it.row || null,
              customKey: it.kind ? null : (it.customKey || null) }))}</span>
          <span class="suggest-meta">Budget ${mny(it.budget)} · Actual ${mny(it.actual)}</span>
        </button>`;}).join("")
        : ``;
      box.querySelectorAll("[data-expense-add]").forEach((b)=>
        b.onclick = async () => {
          const [kind,id,name] = b.dataset.expenseAdd.split("|");
          const bud = parseAmountInput(
            root.querySelector("#expense-add-budget")?.value || "");
          const act = parseAmountInput(
            root.querySelector("#expense-add-actual")?.value || "");
          if (!Number.isFinite(bud) && !Number.isFinite(act)) {
            toast("Enter Budget and/or Actual amount first"); return; }
          try {
            if (Number.isFinite(bud))
              await setExpenseWindowAmount(ym, kind, id, "budget", bud);
            if (Number.isFinite(act))
              await setExpenseWindowAmount(ym, kind, id, "actual", act);
            state.expenseAddSearch = "";
            toast("Added ✓ " + name);
          } catch(e){ console.error(e); toast("Could not add — try again."); }
          expenseWindowSig = null; render();
        });
    };
    addSearch.addEventListener("input", renderAdd);
    renderAdd();
  }
  $$("[data-expense-edit]", root).forEach((el) => {
    el.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { e.preventDefault(); el.blur(); }
    });
    el.addEventListener("change", async () => {
      const [ym, kind, id, field] = el.dataset.expenseEdit.split("|");
      const value = el.value.trim() === "" ? 0
        : parseAmountInput(el.value);
      if (!Number.isFinite(value)) {
        toast("Please enter a valid amount");
        expenseWindowSig = null; renderExpenseWindow();
        return;
      }
      try {
        await setExpenseWindowAmount(ym, kind, id, field, value);
        toast("Saved ✓ Total Expenses & End Balance updated");
      } catch (err) {
        console.error(err);
        toast("Could not save — try again.");
      }
      expenseWindowSig = null;
      render();
    });
  });
}
function openExpenseWindow(ym) {
  if (!isOwner()) return;
  state.expenseWindowMonth = ym;
  expenseWindowSig = null;
  renderExpenseWindow();
}
function closeExpenseWindow() {
  state.expenseWindowMonth = null;
  renderExpenseWindow();
}
function bindExpenseWindowChrome() {
  const dlg = $("#expense-dialog");
  if (!dlg || dlg.dataset.bound) return;
  dlg.dataset.bound = "1";
  $("#expense-dialog-close")?.addEventListener("click",
    closeExpenseWindow);
  // v68: visible Undo/Redo inside the End Balance window.
  $("#expense-undo")?.addEventListener("click", async () => {
    await undoMoneyChange();
    expenseWindowSig = null; render();
  });
  $("#expense-redo")?.addEventListener("click", async () => {
    await redoMoneyChange();
    expenseWindowSig = null; render();
  });
  dlg.addEventListener("cancel", () => {
    state.expenseWindowMonth = null;
    expenseWindowSig = null;
  });
  // Click outside the window hides it back to the UI.
  dlg.addEventListener("click", (e) => {
    if (e.target !== dlg) return;
    const r = dlg.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right ||
        e.clientY < r.top || e.clientY > r.bottom)
      closeExpenseWindow();
  });
}
// Frozen Money header: month + End Balance + search + tabs only,
// narrow and readable. The full summary is the spacious card
// below the frozen pane (previous layout), not a congested grid.
// v230: Tally at the TOP of Money — In hand + Variance tally in
// the frozen Money header (under End Balance, above search), so
// it is always visible without scrolling to Bank Transfer.
// Same tallyVariance()/inHandTotal() as Bank tab; tap -> Bank.
function moneyTallyTopHtml() {
  const inHand = inHandTotal(), tally = tallyVariance();
  return `<button type="button" class="money-tally-compact money-tally-top ${
      tally == null ? "" : Math.abs(tally) > 0.005
        ? (tally < 0 ? "tally-neg" : "tally-pos") : ""}"
      data-goto-bank title="Bank tab — accounts & balances"
      aria-label="In hand and tally — tap for Bank tab">
      <span>💵 In hand <strong>${inHand == null ? "—" :
        mny(inHand, " SAR")}</strong></span>
      <span>⚖️ Tally <strong class="${tally == null ? "" :
        tally < 0 ? "money-over" : tally > 0 ? "money-in" : ""}">${
        tally == null ? "—" : mnySigned(tally, " SAR")}</strong>
        ${tally != null && Math.abs(tally) <= 0.005
          ? "<small>✓</small>" : ""} ›</span></button>`;
}
function endBalanceHeroHtml(ym, s) {
  const future = isFutureMonth(ym);
  const main = future ? s.endBalance.budget : s.endBalance.actual;
  const mainLabel = "End Balance";
  const adj = s.adjustment || {};
  const cell = (label, valueHtml, cls = "") =>
    `<div class="endbar-cell"><span>${label}</span>
       <strong class="${cls}">${valueHtml}</strong></div>`;
  return `<div class="endbar" aria-label="End balance">
    <button type="button" class="endbar-main endbar-click"
      data-end-balance-month="${esc(ym)}"
      title="Tap: Total Expenses breakdown — identify & edit instantly">
      <span>${mainLabel} ›</span>
      <strong class="${main < 0 ? "neg" : ""}">${mny(main)}</strong>
    </button>
    ${future
      ? cell("Starting", mny(s.starting?.budget || 0))
      : cell("Budget end", mny(s.endBalance.budget))}
    ${future
      ? cell("Adjustment", s.adjustmentFromPrev?.confirmed
          ? "✓" : "⏳")
      : cell(adj.confirmed ? "Adjustment ✓" : "Adjustment ⏳", mnySigned(adj.carry || 0),
          (adj.carry || 0) < 0 ? "money-over" : "money-in")}
  </div>`;
}
// Spacious summary card (previous layout): roomy rows below the
// frozen header — Starting / Income / Expenses / End / Variance /
// Budget Adjustment pending/confirmed label / Total in hand +
// Variance tally (v60, compact, tap -> Bank).
function moneySummaryCardHtml(ym, s) {
  // v212: no separate Summary/total box. Starting sits in the
  // Income section, Total Income under Loan, Total Expenses /
  // End Balance under Bank Transfer, In hand+Tally at top (v230), and every
  // section TOTAL under its own items (budgetVsActualHtml).
  return "";
  if (moneyCatTab().key !== "all") return "";
  const future = isFutureMonth(ym);
  const main = future ? s.endBalance.budget : s.endBalance.actual;
  const stat = (label, v, clickable = false) => {
    const mainV = typeof v === "object" ? (future ? v.budget : v.actual) : v;
    const small = label === "Starting"
      ? (s.adjustmentFromPrev?.pending
          ? "⏳ pending"
          : s.adjustmentFromPrev?.confirmed
            ? "✓ confirmed" : "")
      : typeof v === "object"
        ? (future ? "Actual " + mny(v.actual) : "Budget " + mny(v.budget)) : "";
    const inner = `<span>${label}${clickable ? " ›" : ""}</span><strong class="${mainV<0?"neg":""}">${mny(mainV)}</strong><small>${small}</small>`;
    return clickable
      ? `<button type="button" class="summary-stat summary-stat-click" data-end-balance-month="${esc(ym)}" title="Tap: Total Expenses breakdown">${inner}</button>`
      : `<div class="summary-stat">${inner}</div>`;
  };
  // v60: Variance tally restored in Money summary (compact):
  // Total in hand (all bank accounts) vs End Balance tally.
  // Same tallyVariance() as Bank tab — both stay in sync.
  const inHand = inHandTotal();
  const tally = tallyVariance();
  const tallyHtml = `<button type="button"
      class="money-tally-compact ${tally == null ? "" :
        Math.abs(tally) > 0.005
          ? (tally < 0 ? "tally-neg" : "tally-pos") : ""}"
      data-goto-bank title="Bank tab — accounts & balances">
      <span>💵 In hand <strong>${inHand == null ? "—" :
        mny(inHand, " SAR")}</strong></span>
      <span>⚖️ Tally <strong class="${tally == null ? "" :
        tally < 0 ? "money-over" : tally > 0 ? "money-in" : ""}">${
        tally == null ? "—" : mnySigned(tally, " SAR")}</strong>
        ${tally != null && Math.abs(tally) <= 0.005 ? "<small>✓</small>" : ""} ›</span>
    </button>`;
  return `<div class="card summary-prev">
    <div class="summary-prev-head"><span>Summary</span></div>
    <div class="summary-stats">
      ${stat("Starting",s.starting)}${stat("Total Income",s.totalIncome)}
      ${stat("Total Expenses",s.totalExpenses,true)}${stat("End Balance",s.endBalance,true)}
    </div>
    ${tallyHtml}
    <div class="bva-row bva-head"><span class="bva-name">Item</span><span class="bva-cell">Budget</span><span class="bva-cell">Actual</span><span class="bva-cell">Bal</span></div>
    ${budgetAdjustmentHtml(ym,s)}
  </div>`;
}
function forecastStripHtml(ym) {
  const all = computeAllMonths();
  const keys = availableMoneyMonths()
    .filter((k) => k === currentMonthKey() || isFutureMonth(k));
  if (keys.length < 2) return "";
  let prev = null;
  const rows = keys.map((k) => {
    const c = all[k]?.comp[5] || { budget: 0, actual: 0 };
    const end = isFutureMonth(k) ? c.budget : c.actual;
    const delta = prev == null ? null : end - prev;
    prev = end;
    const short = new Date(k + "-15T12:00:00").toLocaleDateString(
      undefined, { month: "short", year: "2-digit" });
    const living = state.monthPlans[k]?.livingWith;
    return { k, end, delta, short, living };
  });
  // v46 narrow chips: 6 across x 2 rows = 12 months visible on
  // a phone (4 x 3 on very small phones). Amount rounded to
  // whole SAR so it stays readable; full amount in the title
  // and in the expense window a tap opens.
  const mny0 = (n) => {
    const v = Math.round(Number(n) || 0);
    const t = v.toLocaleString(undefined,
      { maximumFractionDigits: 0 });
    return v < 0 ? `<span class="neg">${t}</span>` : t;
  };
  const chip = (r) => `<button type="button" class="forecast-chip ${
        r.k === ym ? "selected" : ""}" data-end-balance-month="${esc(r.k)}"
      title="${esc(planLabel(r.k))} End Balance ${money(r.end)} SAR${
        r.living ? " · " + esc(r.living) : ""} — tap: expenses">
      <span class="fc-month">${r.k === currentMonthKey() ? "📍" : ""}${
        esc(r.short)}${r.living ? "·" + esc(String(r.living)[0]) : ""}</span>
      <span class="fc-end ${r.end < 0 ? "money-over" : ""}">${mny0(r.end)}</span>
      <span class="fc-delta ${r.delta == null ? "" :
        r.delta < 0 ? "money-over" : "money-in"}">${r.delta == null
        ? "now" : (r.delta >= 0 ? "▲" : "▼") +
          mny0(Math.abs(r.delta))}</span>
    </button>`;
  const list = state.showForecastList ? `<div class="forecast-list">
    ${rows.map((r) => `<button type="button" class="forecast-list-row ${
        r.k === ym ? "selected" : ""}" data-end-balance-month="${esc(r.k)}">
      <span>${r.k === currentMonthKey() ? "📍" : "🔮"} ${esc(planLabel(r.k))}${
        r.living ? " · " + esc(r.living) : ""}</span>
      <strong class="${r.end < 0 ? "money-over" : ""}">${mny(r.end)}</strong>
      <span class="${r.delta == null ? "" : r.delta < 0 ? "money-over" : "money-in"}">${
        r.delta == null ? "" : (r.delta >= 0 ? "▲ " : "▼ ") +
          mnySigned(r.delta)}</span>
    </button>`).join("")}</div>` : "";
  return `<div class="forecast-strip" aria-label="End balance by month">
    <div class="forecast-strip-head">
      <span class="forecast-strip-title">End Balance</span>
      <span class="forecast-nav">
        <button type="button" class="icon-btn" data-forecast-scroll="-1"
          aria-label="Scroll forecast back">‹</button>
        <button type="button" class="icon-btn" data-forecast-scroll="1"
          aria-label="Scroll forecast forward">›</button>
        <button type="button" class="btn btn-small btn-ghost" data-forecast-list>
          ${state.showForecastList ? "Chips" : "☰ All"}</button>
      </span></div>
    <div class="forecast-chips" id="forecast-chips">${rows.map(chip).join("")}
      <button type="button" class="forecast-chip forecast-add"
        data-add-forecast title="Add the next forecast month">
        <span class="fc-month">＋</span>
        <span class="fc-end fc-add-month">${esc(
          monthLabel(nextForecastMonthKey()).replace(/ (\d{4})$/,
            " ’$1").replace(/(\w{3})\w*/, "$1"))}</span>
        <span class="fc-delta"></span>
      </button></div>
    
    ${list}
    ${state.showForecastList ? `<button type="button"
      class="forecast-list-row forecast-add-row" data-add-forecast>
      <span>＋ Month</span>
      <strong>${esc(monthLabel(nextForecastMonthKey()))}</strong>
      <span></span></button>` : ""}</div>`;
}
// ---------- Loan tab (v50, owner-only, detailed) ----------
// Money keeps ONE Loan line; every person/schedule detail lives
// here. Sheet signs: borrowed/received +, repaid/given −
// (rows 24–47, subtotal row 49 inside Total Income). Forecast
// repayment = negative Budget in that future month; forecast
// borrowing = positive Budget. Detail records are money docs
// type:"loanDetail" ledgerOnly (never double-counted); when
// "post to Money" is on, actuals also create the signed loan
// entry and forecasts adjust the plan Budget — one undo for all.
// Rate change (borrowed in SL, returned at another rate): the
// SAR gain/loss = LKR/borrowRate − LKR/returnRate, recorded in
// Income → Loan-Rate Change (sheet row 16), actual or forecast.
function loanDetailRecords() {
  return state.money.filter((e) => e.type === "loanDetail")
    .sort((a, b) => (a.date || 0) - (b.date || 0));
}
function loanPersonRow(person) {
  const sheetRow = loanSheetRow(person);
  if (sheetRow) return sheetRow;
  for (const plan of Object.values(state.monthPlans))
    for (const l of plan?.lines || [])
      if (l.group === "loan" && l.row && !l.isSubtotal &&
          String(l.sub).toLowerCase() === String(person).toLowerCase())
        return l.row;
  return null;
}
function loanPersons() {
  const names = new Map();
  const add = (n) => { const t = String(n || "").trim();
    if (t && !names.has(t.toLowerCase())) names.set(t.toLowerCase(), t); };
  for (const sub of moneyGroups("loan")[0]?.subs || []) add(sub);
  for (const plan of Object.values(state.monthPlans))
    for (const l of plan?.lines || [])
      if (l.group === "loan" && !l.isSubtotal) add(l.sub);
  for (const e of state.money)
    if (e.type === "loan" || e.type === "loanDetail") add(e.sub || e.person);
  return [...names.values()];
}
// Budget/actual for one person in one month, from computed rows
// (plan base + posted entries exactly once; custom persons from
// their custom lines + entries).
function loanPersonMonth(person, ym, all) {
  const c = all[ym];
  if (!c) return { budget: 0, actual: 0 };
  const row = loanPersonRow(person);
  if (row) { const v = c.comp[row] || {};
    return { budget: round2(v.budget), actual: round2(v.actual) }; }
  let budget = 0, actual = 0;
  for (const l of c.lines || [])
    if (l.custom && l.group === "loan" &&
        String(l.sub).toLowerCase() === String(person).toLowerCase()) {
      budget += Number(l.budget) || 0; actual += Number(l.actual) || 0; }
  for (const e of c.entries || [])
    if (e.type === "loan" &&
        String(e.sub).toLowerCase() === String(person).toLowerCase())
      actual += (e.direction === "borrowed" ? 1 : -1) *
        Math.abs(Number(e.amountSar ?? e.amount) || 0);
  return { budget: round2(budget), actual: round2(actual) };
}
function loanPersonSummary(person, all, uptoYm) {
  const months = availableMoneyMonths();
  let borrowed = 0, repaid = 0, cumulative = 0;
  let forecastBorrow = 0, forecastRepay = 0;
  const schedule = [];
  for (const ym of months) {
    const v = loanPersonMonth(person, ym, all);
    if (!/^previous/.test(ym) && ym <= uptoYm) {
      if (v.actual > 0) borrowed += v.actual;
      else repaid += -v.actual;
      cumulative += v.actual;
    } else if (/^previous/.test(ym)) {
      cumulative += v.actual;
      if (v.actual > 0) borrowed += v.actual; else repaid += -v.actual;
    }
    // v70: Splitwise schedule/forecast = current + next only.
    // v79: Borrow/Settle plan is from the selected month onward
    // (never before the current month), so checking a forecast
    // month shows only the borrow/settle still ahead from there.
    const planFrom = /^\d{4}-\d{2}$/.test(uptoYm || "") &&
        uptoYm > currentMonthKey() ? uptoYm : currentMonthKey();
    const swOnly = /splitwise/i.test(person) &&
      ym !== currentMonthKey() &&
      ym !== shiftMonth(currentMonthKey(), 1);
    if (!swOnly && /^\d{4}-\d{2}$/.test(ym) &&
        ym >= planFrom) {
      if (v.budget > 0) forecastBorrow += v.budget;
      else forecastRepay += -v.budget;
      if (Math.abs(v.budget) > 0.004 || Math.abs(v.actual) > 0.004)
        schedule.push({ ym, ...v });
    }
  }
  return { person, borrowed: round2(borrowed), repaid: round2(repaid),
    // v79 plain names for the under-name line: actual money
    // Received (+) / Paid (−), Balance = Received − Paid.
    received: round2(borrowed), paid: round2(repaid),
    cumulative: round2(cumulative), balance: round2(cumulative),
    forecastBorrow: round2(forecastBorrow),
    forecastRepay: round2(forecastRepay), schedule };
}
function loanTotals(all, uptoYm) {
  const people = loanPersons().map((p) =>
    loanPersonSummary(p, all, uptoYm));
  const sum = (k) => round2(people.reduce((t, p) => t + p[k], 0));
  return { people, borrowed: sum("borrowed"), repaid: sum("repaid"),
    cumulative: sum("cumulative"),
    forecastBorrow: sum("forecastBorrow"),
    forecastRepay: sum("forecastRepay") };
}
// v226: remaining loan balances (End Balance window + Loan tab).
// Remaining to be paid = actual balance still owed (received
// minus paid, when positive). Remaining to be adjusted in
// expense = that amount not yet planned as give-back in the
// budget/expense from the selected month onward — so a planned
// settle already in the expense reduces it (Splitwise: balance
// 158.20, planned give-back 158.20 next month -> adjust 0).
function loanRemaining(p) {
  const toPay = Math.max(round2(p.cumulative || 0), 0);
  const planned = Math.max(round2(p.forecastRepay || 0), 0);
  return { toPay, planned,
    toAdjust: Math.max(round2(toPay - planned), 0) };
}
function loanRemainingHtml(p) {
  const r = loanRemaining(p);
  return `<span>Remaining to pay ${mny(r.toPay)} · To adjust in expense ${
    mny(r.toAdjust)}</span>`;
}
function loanRemainingTotalHtml(people) {
  const t = people.reduce((a, p) => {
    const r = loanRemaining(p);
    return { toPay: a.toPay + r.toPay, toAdjust: a.toAdjust + r.toAdjust };
  }, { toPay: 0, toAdjust: 0 });
  return `<div class="loan-remaining-total"><span>Remaining balance to be paid ${
    mny(round2(t.toPay))}</span><span>Remaining to adjust in expense ${
    mny(round2(t.toAdjust))}</span></div>`;
}
// v79: borrow/settle information under every loan person's
// name (Loan tab + End Balance window, same line):
//   Borrow +plan · Settle −plan   (Budget, selected month on)
//   Balance · Received · Paid     (Actual totals to selected)
// Signs follow the sheet: received/borrow +, paid/settle −.
function loanPersonInfoHtml(p) {
  return `<small class="loan-person-info"><span>Borrow ${
    mnySigned(p.forecastBorrow || 0)} · Settle ${
    mnySigned(-(p.forecastRepay || 0))}</span><span>Balance ${
    mny(p.cumulative || 0)} · Received ${mny(p.borrowed || 0)} · Paid ${
    mny(p.repaid || 0)}</span></small>`;
}
// v223: Loan tab ONLY, under the person's name — when taken,
// when to give back, paid, balance. Nothing else. Dates come
// from loan records when present, else from the plan months
// (sheet history has months, not days).
function loanTabInfoHtml(p, all, ym) {
  // v225: balance given/taken WITH amounts + dates, always
  // shown under the name in the Loan tab. Sources, in order:
  // loan records, plain loan entries (not linked to a record),
  // then plan months (sheet history has months, not days).
  const me = String(p.person).toLowerCase();
  const details = loanDetailRecords().filter((e) =>
    String(e.person || e.sub).toLowerCase() === me);
  const linkedIds = new Set(details.flatMap((e) =>
    [e.id, e.linkedEntryId].filter(Boolean)));
  const plain = state.money.filter((e) => e.type === "loan" &&
    String(e.sub || e.person).toLowerCase() === me &&
    !e.loanDetailId && !linkedIds.has(e.id))
    .sort((a, b) => (a.date || 0) - (b.date || 0));
  const fmtD = (t) => {
    const d = new Date(t);
    return isNaN(d) ? "" : d.toLocaleDateString(undefined,
      { day: "numeric", month: "short", year: "2-digit" });
  };
  const amtOf = (e) => Math.abs(Number(e.amountSar ?? e.amount) || 0);
  const planFrom = /^\d{4}-\d{2}$/.test(ym || "") &&
      ym > currentMonthKey() ? ym : currentMonthKey();
  let taken = "", give = "", paidDate = "";
  const takes = [
    ...details.filter((e) => e.kind === "borrowed" &&
      e.status !== "forecast")
      .map((e) => ({ date: e.date, amt: amtOf(e) })),
    ...plain.filter((e) => e.direction === "borrowed")
      .map((e) => ({ date: e.date, amt: amtOf(e) }))]
    .sort((a, b) => (a.date || 0) - (b.date || 0));
  if (takes.length) { const t = takes[takes.length - 1];
    taken = `${mny(t.amt)} · ${fmtD(t.date)}`; }
  const pays = [
    ...details.filter((e) => e.kind === "repayment" &&
      e.status !== "forecast")
      .map((e) => ({ date: e.date, amt: amtOf(e) })),
    ...plain.filter((e) => e.direction !== "borrowed")
      .map((e) => ({ date: e.date, amt: amtOf(e) }))]
    .sort((a, b) => (a.date || 0) - (b.date || 0));
  if (pays.length) paidDate = fmtD(pays[pays.length - 1].date);
  const plannedGives = details.filter((e) =>
    e.kind === "repayment" && e.status === "forecast" &&
    (e.month || monthKeyOf(e.date || 0)) >= planFrom);
  if (plannedGives.length) { const g = plannedGives[0];
    give = `${mny(amtOf(g))} · ${fmtD(g.date)}`; }
  if (!taken || !give || !paidDate) {
    for (const m of availableMoneyMonths()) {
      if (!/^\d{4}-\d{2}$/.test(m)) continue;
      const v = loanPersonMonth(p.person, m, all);
      if (!taken && m <= ym && v.actual > 0.004)
        taken = `${mny(v.actual)} · ${planLabel(m)}`;
      if (!paidDate && m <= ym && v.actual < -0.004)
        paidDate = planLabel(m);
      if (!give && m >= planFrom && v.budget < -0.004 &&
          !(/splitwise/i.test(p.person) &&
            m !== shiftMonth(currentMonthKey(), 1)))
        give = `${mny(-v.budget)} · ${planLabel(m)}`;
    }
  }
  if (!give && Math.abs(p.cumulative || 0) <= 0.004 &&
      (p.repaid || 0) > 0.004 && paidDate)
    give = `${mny(p.repaid)} · ${paidDate}`;
  return `<small class="loan-person-info"><span>Taken ${
    esc(taken || "—")} · Give back ${esc(give || "—")}</span><span>Paid ${
    mny(p.repaid || 0)}${paidDate ? " · " + esc(paidDate) : ""} · Balance ${
    mny(p.cumulative || 0)}</span>${loanRemainingHtml(p)}</small>`;
}
// v79: Budget/Actual cell — the amount input edits the TOTAL
// (type the full total); the ＋ beside it ADDS an amount to the
// current total (increment, never replaces). Both stay possible.
function loanAmountCellHtml(ym, person, field, val, locked, cls = "") {
  if (locked)
    return `<span class="${val < 0 ? "neg" : ""}">${mnySigned(val)}</span>`;
  return `<span class="loan-amt-wrap"><input class="expense-amt ${cls}" type="text"
      data-amount-input inputmode="decimal"
      value="${money(val).replace(/,/g, "")}"
      data-loan-person-amt="${esc(ym)}|${esc(person)}|${field}"
      aria-label="Edit total — ${esc(person)} loan ${field}"
      title="Edit total — type the full ${field} total"><button type="button"
      class="loan-add-amt-btn"
      data-loan-add-amt="${esc(ym)}|${esc(person)}|${field}|${Number(val) || 0}"
      aria-label="Add amount to ${esc(person)} ${field} total"
      title="＋ Add amount to the current ${field} total">＋</button></span>`;
}
// v70 Loan cash-flow: month End Balance shown with every loan
// person row (End Balance window + Loan tab, same layout).
function loanMonthEndBalance(all, ym) {
  const c = all?.[ym]?.comp[5] || { budget: 0, actual: 0 };
  return isFutureMonth(ym) ? c.budget : c.actual;
}
// v78: Loan / End Balance display is current + forecast ONLY.
// Past months are frozen history — never shown here, never
// updated from Loan. (Money history itself is untouched.)
function isPastLoanMonth(ym) {
  return /^\d{4}-\d{2}$/.test(ym || "") && ym < currentMonthKey();
}
function currentForecastMonths() {
  const cur = currentMonthKey();
  return availableMoneyMonths()
    .filter((k) => /^\d{4}-\d{2}$/.test(k) && k >= cur);
}
// v72: End Balance list — narrow rows, scrollable; tap a month
// to select it. v78: current + forecast months only, no past.
function endBalanceFullListHtml(all, selected, attr) {
  const rows = currentForecastMonths().map((k) => {
    const c = all?.[k]?.comp[5] || { budget: 0, actual: 0 };
    const endV = loanMonthEndBalance(all, k);
    return `<button type="button" class="end-full-row ${k === selected ? "selected" : ""}"
      ${attr}="${esc(k)}">
      <span>${k === currentMonthKey() ? "📍 " : ""}${esc(planLabel(k))}</span>
      <span class="${c.budget < 0 ? "neg" : ""}">${mny(c.budget)}</span>
      <span class="${c.actual < 0 ? "neg" : ""}">${isFutureMonth(k) ? "—" : mny(c.actual)}</span>
      <strong class="${endV < 0 ? "neg" : ""}">${mny(endV)}</strong></button>`;
  }).join("");
  return `<div class="end-full-list" aria-label="End Balance full list">
    <div class="end-full-row end-full-head"><span>Month</span><span>Budget</span><span>Actual</span><span>End Balance</span></div>
    <div class="end-full-scroll">${rows}</div></div>`;
}
// One-line Loan summary for Money (detail in Loan tab).
// v63: TWO Bank Transfer lines in Money → Expenses.
//  1) Bank Transfer (Manual): manual expense entries typed in
//     Money only (amount/date/note, own budget) — ＋ opens the
//     manual form below; records edit/delete here.
//  2) Bank Transfer (Linked): derived from the Bank transfer
//     section (row 141 net + linked charges) — tap opens Bank,
//     ＋ opens the Bank Record Transfer form.
// Manual + Linked = row 141 exactly (engine split), so Total
// Expenses / End Balance / Variance tally never double-count.
function bankTransferDefaultDate(ym) {
  if (!/^\d{4}-\d{2}$/.test(ym) || ym === currentMonthKey())
    return dateInputValue(Date.now());
  const day = Math.min(new Date().getDate(), 28);
  return ym + "-" + String(day).padStart(2, "0");
}
function openBankTransferManual(ym) {
  const month = /^\d{4}-\d{2}$/.test(ym || "") ? ym : currentMonthKey();
  state.bankTransferOpenYm = month;
  if (!state.bankTransferDraft || state.bankTransferDraft.ym !== month)
    state.bankTransferDraft = { ym: month, amount: "",
      date: bankTransferDefaultDate(month), note: "" };
  render();
  setTimeout(() => {
    $("#bank-transfer-amount")?.focus();
    $("#bank-transfer-panel")?.scrollIntoView(
      { behavior: "smooth", block: "nearest" });
  }, 60);
}
function openBankTransferLinked(ym) {
  // Linked ＋ opens the Bank transfer form (Record Transfer).
  const month = /^\d{4}-\d{2}$/.test(ym || "") ? ym : currentMonthKey();
  state.moneyMonth = month === currentMonthKey() ? null : month;
  state.moneyForm.type = "transfer";
  state.section = "bank";
  render();
  setTimeout(() => {
    $("#money-amount")?.focus();
    $("#money-form")?.scrollIntoView(
      { behavior: "smooth", block: "nearest" });
  }, 80);
}
// Expense contribution of one Manual-classified entry, matching
// the engine split exactly.
function manualBankTransferContribution(e, ym) {
  if (e.customKey === BANK_TRANSFER_MANUAL_KEY ||
      e.customKey === INTERNAL_CHARGE_KEY)
    return Number(e.amountSar ?? e.amount) || 0;
  if (e.type === "transfer") {
    const manual = monthSlRate(ym);
    const chargesSar = Number(e.chargesSar ??
      (e.fromAccount === "sl-bank"
        ? (Number(e.charges) || 0) / manual
        : Number(e.charges) || 0)) || 0;
    if (e.toAccount === "sl-bank" && e.fromAccount !== "sl-bank")
      return (Number(e.amountSar ?? e.amount) || 0) + chargesSar -
        (Number(e.lkrReceived ?? e.receivedAmount) || 0) / manual;
    if (e.fromAccount === "sl-bank" && e.toAccount !== "sl-bank")
      return -(Number(e.receivedAmount) || 0) + chargesSar +
        Math.abs(Number(e.lkrReceived ?? e.amount) || 0) / manual;
    return chargesSar;
  }
  return 0;
}
const isManualBankTransferEntry = (e) =>
  e.customKey === BANK_TRANSFER_MANUAL_KEY ||
  e.customKey === INTERNAL_CHARGE_KEY ||
  (e.type === "transfer" && !e.ledgerOnly &&
   (e.manualMoneyRow || e.pendingAccountLink));
function bankTransferManualRecordsHtml(ym) {
  const frozen = isMonthFrozen(ym);
  const list = state.money.filter((e) => !e.ledgerOnly &&
      inMonth(e.date, ym) && isManualBankTransferEntry(e))
    .sort((a, b) => (b.date || 0) - (a.date || 0));
  if (!list.length)
    return ``;
  const rows = list.map((e) => {
    const contrib = manualBankTransferContribution(e, ym);
    const label = e.customKey === INTERNAL_CHARGE_KEY
      ? "Internal Bank Charge"
      : e.type === "transfer"
        ? `${e.sub || "Transfer"} (manual in Money${e.pendingAccountLink ? " · ⚠️ select From in Bank" : ""})`
        : "Bank Transfer (Manual)";
    const editableAmt = !frozen &&
      (e.customKey === BANK_TRANSFER_MANUAL_KEY ||
       e.customKey === INTERNAL_CHARGE_KEY);
    return `<div class="account-row"><span class="account-name">${esc(new Date(e.date).toLocaleDateString(undefined, { day: "numeric", month: "short" }))} · ${esc(label)}${e.note ? " · " + esc(e.note) : ""}</span>
      <span class="account-bal">${editableAmt
        ? `<input class="expense-amt" type="text" data-amount-input inputmode="decimal" value="${esc(e.amount ?? "")}" data-bt-manual-amt="${esc(e.id)}" aria-label="Edit manual amount">`
        : mny(contrib)} SAR</span>
      ${frozen ? "" : `<button type="button" class="icon-btn" data-del-transfer="${esc(e.id)}" aria-label="Delete manual entry">🗑️</button>`}</div>`;
  }).join("");
  return `<div class="section-label" style="margin:10px 0 2px">Records (${list.length})</div>${rows}`;
}
function bankTransferManualHtml(ym) {
  if (state.bankTransferOpenYm !== ym) return "";
  const d = state.bankTransferDraft?.ym === ym
    ? state.bankTransferDraft
    : { ym, amount: "", date: bankTransferDefaultDate(ym), note: "" };
  const frozen = isMonthFrozen(ym);
  return `<div id="bank-transfer-panel" class="bank-transfer-panel">
    <form id="bank-transfer-form" class="form-grid">
      <div class="section-label" style="margin:0">🏦 Bank Transfer (Manual)</div>
      
      ${frozen ? `<p class="hint" style="margin:0">🔒 Frozen</p>` : ""}
      <div class="form-row">
        <label class="field">Amount (SAR)
          <input id="bank-transfer-amount" type="text" data-amount-input inputmode="decimal" placeholder="0.00" value="${esc(d.amount)}" ${frozen ? "disabled" : ""}></label>
        <label class="field">Date
          <input id="bank-transfer-date" type="date" value="${esc(d.date)}" ${frozen ? "disabled" : ""}></label>
      </div>
      <label class="field">Note
        <input id="bank-transfer-note" autocomplete="off" value="${esc(d.note)}" ${frozen ? "disabled" : ""}></label>
      <div class="confirm-actions">
        <button type="button" class="btn btn-ghost" data-bank-transfer-close>Close</button>
        <button type="submit" class="btn btn-primary" ${frozen ? "disabled" : ""}>＋ Add manual expense</button>
      </div>
    </form>
    ${bankTransferManualRecordsHtml(ym)}
  </div>`;
}
function transferOneLineHtml(ym, s) {
  const man = s.bankTransferManual || { budget: 0, actual: 0 };
  const lnk = s.bankTransferLinked ||
    { budget: s.comp[141]?.budget || 0, actual: s.comp[141]?.actual || 0 };
  const open = state.bankTransferOpenYm === ym;
  const frozen = isMonthFrozen(ym);
  return `<div class="bank-transfer-line">
    <div class="loan-one-line bank-transfer-main" data-bank-transfer-add="${esc(ym)}" aria-expanded="${open}" role="button" tabindex="0"
      title="Manual Bank Transfer expense — tap to add/edit in Money"><span>🏦 ${moneyNameHtml("Bank Transfer (Manual)", { ym })}</span><span>Budget ${frozen ? mny(man.budget) : `<span class="bva-amt" data-bt-manual-budget="${esc(ym)}" title="Tap to edit Manual budget">${mny(man.budget)}</span>`} · Actual ${mny(man.actual)} SAR</span></div>
    <button type="button" class="quick-plus-btn bank-transfer-plus"
      data-bank-transfer-add="${esc(ym)}" aria-expanded="${open}"
      aria-label="Add Bank Transfer (Manual) expense"
      title="＋ Add manual Bank Transfer expense">＋</button>
  </div>` + bankTransferManualHtml(ym) + `<div class="bank-transfer-line">
    <button type="button" class="loan-one-line bank-transfer-main" data-goto-bank
      title="Bank tab — linked transfer detail"><span>🔗 ${moneyNameHtml("Bank Transfer (Linked)", { ym })}</span><span>Budget ${mny(lnk.budget)} · Actual ${mny(lnk.actual)} SAR ›</span></button>
    <button type="button" class="quick-plus-btn bank-transfer-plus"
      data-bank-transfer-linked-add="${esc(ym)}"
      aria-label="Add linked Bank Transfer in Bank tab"
      title="＋ Record transfer in 🏦 Bank (linked)">＋</button>
  </div>`;
}
function loanOneLineHtml(ym, s) {
  const all = computeAllMonths();
  const t = loanTotals(all, ym);
  const bal = t.cumulative;
  return `<div class="loan-one-line"><span>🤝 ${
    moneyNameHtml("Loan", { row: 49, ym })}</span><button type="button"
    class="loan-one-line-go" data-goto-loan title="Loan tab">${
    mny(bal)} SAR ›</button></div>`;
}
function loanRateGain(lkr, borrowRate, returnRate) {
  if (!(lkr > 0) || !(borrowRate > 0) || !(returnRate > 0)) return null;
  return round2(lkr / borrowRate - lkr / returnRate);
}
// ---------- v65: loan instant edit (Loan tab + End window) ----------
// Tap a loan record -> every field edits in place and auto-saves
// (person/kind/status/month-date/amount/currency/rate/borrowed+
// return rates/note/post-to-Money/delete). The Money posting is
// reversed and re-posted from the edited values, one Undo covers
// detail + linked entry + forecast plan(s).
function loanDetailEditHtml(e) {
  const frozen = isMonthFrozen(e.month || monthKeyOf(e.date || Date.now())) ||
    isPastLoanMonth(e.month || monthKeyOf(e.date || Date.now()));
  const persons = loanPersons();
  const cur = e.person || e.sub || "";
  const sel = (name, opts, val) => `<select data-loan-field="${name}" ${frozen ? "disabled" : ""}>${opts.map(([v, l]) =>
    `<option value="${esc(v)}" ${v === val ? "selected" : ""}>${esc(l)}</option>`).join("")}</select>`;
  return `<div class="loan-edit" data-loan-edit-row="${esc(e.id)}">
    ${frozen ? `<p class="hint" style="margin:0">🔒 Frozen</p>` : ""}
    <div class="form-row">
      <label class="field">Person ${sel("person",
        [...persons.map((p) => [p, p]), ["__new__", "＋ New person…"]],
        persons.some((p) => p.toLowerCase() === cur.toLowerCase()) ? cur : "__new__")}</label>
      <label class="field">New person
        <input data-loan-field="newPerson" autocomplete="off"
          value="${persons.some((p) => p.toLowerCase() === cur.toLowerCase()) ? "" : esc(cur)}" ${frozen ? "disabled" : ""}></label>
      <label class="field">Kind ${sel("kind",
        [["borrowed", "Borrow (+)"], ["repayment", "Repay (−)"],
         ["rate-change", "⚖️ Rate change"]], e.kind || "borrowed")}</label>
      <label class="field">Status ${sel("status",
        [["actual", "Actual"], ["forecast", "Budget"]],
        e.status || "actual")}</label>
    </div>
    <div class="form-row">
      <label class="field">Date / month
        <input data-loan-field="date" type="date"
          value="${esc(Number(e.date) ? dateInputValue(e.date) : "")}" ${frozen ? "disabled" : ""}></label>
      <label class="field">Amount
        <input data-loan-field="amount" type="text" data-amount-input
          inputmode="decimal" value="${esc(e.amountOriginal ?? Math.abs(e.amountSar || 0))}" ${frozen ? "disabled" : ""}></label>
      <label class="field">Currency ${sel("currency",
        [["SAR", "SAR"], ["LKR", "LKR"]],
        e.kind === "rate-change" ? "LKR" : (e.currency || "SAR"))}</label>
      <label class="field">Rate 1 SAR = LKR
        <input data-loan-field="rate" type="text" data-amount-input
          inputmode="decimal" value="${esc(e.rateUsed ?? slRate())}" ${frozen ? "disabled" : ""}></label>
    </div>
    <div class="form-row">
      <label class="field">Borrowed rate
        <input data-loan-field="borrowRate" type="text" data-amount-input
          inputmode="decimal" value="${esc(e.borrowRate ?? "")}" placeholder="rate-change only" ${frozen ? "disabled" : ""}></label>
      <label class="field">Return rate
        <input data-loan-field="returnRate" type="text" data-amount-input
          inputmode="decimal" value="${esc(e.returnRate ?? "")}" placeholder="rate-change only" ${frozen ? "disabled" : ""}></label>
      <label class="field">Note
        <input data-loan-field="note" autocomplete="off"
          value="${esc(e.note || "")}" ${frozen ? "disabled" : ""}></label>
    </div>
    <div class="loan-edit-actions">
      <label class="loan-post-check"><input type="checkbox"
        data-loan-field="post" ${e.posted ? "checked" : ""} ${frozen ? "disabled" : ""}>
        Post to Money</label>
      ${frozen ? "" : `<button type="button" class="btn btn-small btn-ghost"
        data-del-loan-detail="${esc(e.id)}">🗑️ Delete</button>`}
    </div>
  </div>`;
}
function loanRecordRowHtml(e) {
  const d = new Date(e.date || Date.now());
  const kindLabel = e.kind === "rate-change" ? "⚖️ Rate change"
    : e.kind === "repayment" ? "↩️ Repay" : "🤝 Borrow";
  const open = state.expandedLoanDetailId === e.id;
  const frozen = isMonthFrozen(e.month || monthKeyOf(e.date || Date.now())) ||
    isPastLoanMonth(e.month || monthKeyOf(e.date || Date.now()));
  return `<div class="row loan-detail-row" data-loan-toggle="${esc(e.id)}"
      role="button" tabindex="0" aria-expanded="${open}"
      title="Tap to edit instantly">
    <div class="main">
      <div class="name">${esc(e.person || e.sub)} · ${kindLabel}
        <small class="money-area">${e.status === "forecast" ? "🔮 Budget" : "actual"}${e.posted ? "" : " · detail only"}</small>
        <span class="transfer-ledger-chevron">${open ? "▾" : "▸"}</span></div>
      <div class="meta">${esc(d.toLocaleDateString(undefined,
        { day: "numeric", month: "short", year: "numeric" }))}
        ${e.currency === "LKR" || e.kind === "rate-change"
          ? ` · ${mny(e.amountOriginal, " LKR")}` : ""}
        ${e.note ? " · " + esc(e.note) : ""}</div></div>
    <div class="dineout-amount loan-quick-amt ${Number(e.amountSar) < 0 ? "neg" : "money-in"}">${
      frozen ? mnySigned(e.amountSar, " SAR")
        : `<span class="loan-quick-sign">${Number(e.amountSar) < 0 ? "−" : "+"}</span><input class="expense-amt loan-quick-input" type="text"
            data-amount-input inputmode="decimal"
            value="${esc(e.amountOriginal ?? Math.abs(e.amountSar || 0))}"
            data-loan-quick-amt="${esc(e.id)}"
            aria-label="Edit ${esc(e.person || e.sub)} loan amount (${esc(e.kind === "rate-change" ? "LKR" : (e.currency || "SAR"))})"
            title="Edit"><small>${esc(e.kind === "rate-change" ? "LKR" : (e.currency || "SAR"))}</small>`}</div>
    <button type="button" class="loan-delete-btn"
      data-del-loan-detail="${esc(e.id)}" ${frozen ? "disabled" : ""}
      aria-label="Delete loan record ${esc(e.person || e.sub)}"
      title="${frozen ? "🔒 Frozen month — unfreeze in Money to delete" : "🗑️ Delete this loan record (Money posting reversed, ↩ Undo recalls)"}">🗑️</button>
  </div>${open ? loanDetailEditHtml(e) : ""}`;
}

// v76: every Money "main entry" a loan record posted — linked
// by id, by loanDetailId, or (legacy records whose link was
// lost) one unlinked entry matching person/month/signed amount.
// Deleting/editing a record removes ALL of these, so no main
// entry is left orphaned in Money.
function loanDetailMainEntries(detail) {
  const ym = detail.month || monthKeyOf(detail.date || Date.now());
  const person = String(detail.person || detail.sub || "").toLowerCase();
  const signed = round2(Number(detail.amountSar) || 0);
  const found = state.money.filter((e) => e.id !== detail.id &&
    (e.id === detail.linkedEntryId || e.loanDetailId === detail.id));
  if (!found.length && detail.posted && detail.status !== "forecast") {
    const cands = state.money.filter((e) => {
      if (e.id === detail.id || e.loanDetailId) return false;
      if (monthKeyOf(e.date || Date.now()) !== ym) return false;
      if (detail.kind === "rate-change")
        return e.type === "income" && e.sub === "Loan-Rate Change" &&
          Math.abs(round2(Number(e.amountSar ?? e.amount) || 0) - signed) < 0.005;
      if (e.type !== "loan") return false;
      if (String(e.sub || e.person || "").toLowerCase() !== person)
        return false;
      const v = (e.direction === "borrowed" ? 1 : -1) *
        Math.abs(Number(e.amountSar ?? e.amount) || 0);
      return Math.abs(round2(v) - signed) < 0.005;
    }).sort((a, b) => Math.abs((a.date || 0) - (detail.date || 0)) -
      Math.abs((b.date || 0) - (detail.date || 0)));
    if (cands[0]) found.push(cands[0]);
  }
  return found;
}
function loanForecastPosting(detail) {
  if (!detail.posted || detail.status !== "forecast") return null;
  const delta = Number(detail.forecastDelta) ||
    Number(detail.amountSar) || 0;
  if (!delta) return null;
  return { delta, row: detail.forecastRow ??
    (detail.kind === "rate-change" ? 16
      : loanPersonRow(detail.person || detail.sub)) };
}
async function updateLoanDetail(id, vals) {
  const detail = state.money.find((e) => e.id === id &&
    e.type === "loanDetail");
  if (!detail) return;
  const person = vals.person === "__new__"
    ? String(vals.newPerson || "").trim()
    : String(vals.person || "").trim();
  const kind = vals.kind || "borrowed";
  const status = vals.status || "actual";
  const date = new Date(String(vals.date) + "T12:00:00").getTime();
  const ym = monthKeyOf(date);
  const amount = parseAmountInput(vals.amount);
  const currency = kind === "rate-change" ? "LKR"
    : (vals.currency === "LKR" ? "LKR" : "SAR");
  const rate = parseAmountInput(vals.rate) || slRate();
  const borrowRate = parseAmountInput(vals.borrowRate);
  const returnRate = parseAmountInput(vals.returnRate);
  const post = !!vals.post;
  if (!person || !Number.isFinite(date) || !(amount > 0)) {
    toast("Enter person, date and a valid amount"); render(); return;
  }
  const oldYm = detail.month || monthKeyOf(detail.date || Date.now());
  if (!guardMonthOpen(oldYm) || !guardMonthOpen(ym)) { render(); return; }
  let amountSar, signedSar;
  if (kind === "rate-change") {
    amountSar = loanRateGain(amount, borrowRate, returnRate);
    if (amountSar == null || Math.abs(amountSar) < 0.004) {
      toast("Enter LKR principal + borrowed and return rates");
      render(); return;
    }
    signedSar = amountSar;
  } else {
    amountSar = currency === "LKR" ? lkrToSar(amount, rate)
      : round2(amount);
    signedSar = kind === "repayment" ? -amountSar : amountSar;
  }
  const beforePlans = {};
  for (const m of [oldYm, ym])
    beforePlans[m] = state.monthPlans[m]
      ? cloneData(state.monthPlans[m]) : null;
  const undoDocs = { [id]: cloneData(detail) };
  const oldMains = loanDetailMainEntries(detail);
  for (const m of oldMains) undoDocs[m.id] = cloneData(m);
  try {
    // Reverse the old Money posting exactly (plan Budget delta
    // and/or main entry — v76: no orphan main entry remains).
    const oldPosting = loanForecastPosting(detail);
    if (oldPosting)
      await adjustPlanBudgetDelta(oldYm, oldPosting.row,
        detail.person || detail.sub, -oldPosting.delta);
    if (oldMains.length) {
      const ids = new Set(oldMains.map((e) => e.id));
      state.money = state.money.filter((e) => !ids.has(e.id));
      for (const m of oldMains) await deleteDocById("money", m.id);
    }
    Object.assign(detail, {
      person, sub: person, kind, status, date, month: ym,
      amount: amountSar, amountSar: signedSar,
      amountOriginal: round2(amount), currency,
      rateUsed: currency === "LKR" && kind !== "rate-change" ? rate : null,
      borrowRate: kind === "rate-change" ? borrowRate : null,
      returnRate: kind === "rate-change" ? returnRate : null,
      note: String(vals.note || "").trim(),
      posted: post, linkedEntryId: null,
      forecastDelta: 0, forecastRow: null });
    if (post && status === "forecast") {
      const row = kind === "rate-change" ? 16 : loanPersonRow(person);
      await adjustPlanBudgetDelta(ym, row, person, signedSar);
      detail.forecastDelta = signedSar;
      detail.forecastRow = row;
    } else if (post) {
      const entry = kind === "rate-change"
        ? { type: "income", group: "income", sub: "Loan-Rate Change",
            row: 16, direction: "", amount: signedSar,
            amountSar: signedSar, currency: "LKR",
            amountOriginal: round2(amount), rateUsed: returnRate,
            date, note: `Loan rate change — ${person}` +
              (detail.note ? " · " + detail.note : ""),
            loanDetailId: id, createdAt: Date.now(),
            addedBy: detail.addedBy || "" }
        : { type: "loan", group: "loan", sub: person,
            direction: kind === "repayment" ? "paid" : "borrowed",
            amount: amountSar, amountSar, currency,
            amountOriginal: round2(amount),
            rateUsed: currency === "LKR" ? rate : null,
            date, note: detail.note, loanDetailId: id,
            createdAt: Date.now(), addedBy: detail.addedBy || "" };
      const { doc: savedEntry } = createDocOptimistic("money", entry);
      undoDocs[savedEntry.id] = null;
      detail.linkedEntryId = savedEntry.id;
    }
    const { id: _id, ...patch } = detail;
    await updateDocById("money", id, patch);
  } catch (err) {
    console.error(err);
    toast("Loan edit saved on this phone — will sync when online");
  }
  pushUndoEntry(`Loan edit — ${person} ${kind} ${money(Math.abs(signedSar))}`,
    { plans: beforePlans, docs: { money: undoDocs } });
  toast("✓ Loan saved — Money updated instantly");
  expenseWindowSig = null;
  render();
}
// Instant Budget/Actual edit for one loan person in one month
// (End Balance window rows + Loan tab schedule). Actual edits
// adjust the sheet base so recorded entries never double-count.
async function setLoanPersonAmount(ym, person, field, value) {
  if (isPastLoanMonth(ym)) { toast("🔒 Past month — frozen, no update"); render(); return; }
  if (!guardMonthOpen(ym)) return;
  if (/splitwise/i.test(person)) {
    toast("Splitwise follows its bank-account balance in 🏦 Bank");
    render(); return;
  }
  const row = loanPersonRow(person);
  if (row) {
    if (field === "actual") {
      const s = moneySummary(ym);
      const line = (s.plan?.lines || []).find((l) => l.row === row);
      const additions = round2((s.comp[row]?.actual || 0) -
        (Number(line?.actual) || 0));
      await setPlanRowAmount(ym, row, field, round2(value - additions));
    } else await setPlanRowAmount(ym, row, field, value);
  } else {
    const plan = ensurePlanForCustom(ym);
    let line = plan.lines.find((l) => l.custom && l.group === "loan" &&
      String(l.sub).toLowerCase() === String(person).toLowerCase());
    if (!line) {
      line = { custom: true, type: "loan", group: "loan",
               groupName: "Loan", sub: person, budget: 0, actual: 0 };
      plan.lines.push(line);
    }
    await updateCustomLine(ym, customLineKey(line), field, value);
  }
  expenseWindowSig = null;
  render();
}
// v79: ＋ Add amount — increments the person's CURRENT Budget
// or Actual total for the month; it never replaces the total
// (typing in the amount box still edits the full total). The
// addition is a normal loan record posted to Money (Budget ->
// forecast/Budget posting, Actual -> signed loan entry), so
// Borrow/Settle, Balance, Received/Paid all move with it and
// deleting the record reverses exactly this addition.
async function addToLoanPersonAmount(ym, person, field, current) {
  if (isPastLoanMonth(ym)) {
    toast("🔒 Past month — frozen, no update"); render(); return;
  }
  if (!guardMonthOpen(ym)) return;
  if (/splitwise/i.test(person)) {
    toast("Splitwise follows its bank-account balance in 🏦 Bank");
    render(); return;
  }
  const cur = round2(Number(current) || 0);
  const entered = await amountDialog({
    title: `＋ Add to ${person} — ${field}`,
    message: `Current ${field} total ${money(cur)} SAR (${planLabel(ym)}). ` +
      `Enter + borrow/received or − settle/paid — it adds to the ` +
      `current total, it does not replace it.`,
    okLabel: "＋ Add",
    hint: `New total = ${money(cur)} + entered amount` });
  if (entered === null) return;
  const delta = parseAmountInput(entered);
  if (!Number.isFinite(delta) || Math.abs(delta) < 0.004) {
    toast("Enter amount — + borrow/received, − settle/paid"); return;
  }
  const ok = await addLoanDetail(document.createElement("form"), {
    person, kind: delta < 0 ? "repayment" : "borrowed",
    status: field === "budget" ? "forecast" : "actual",
    date: loanDefaultDateStr(ym), amount: Math.abs(delta),
    currency: "SAR", post: "on", note: "" });
  if (ok) {
    state.loanExpandedPerson = person;
    expenseWindowSig = null;
    toast(`✓ Added ${delta > 0 ? "+" : "−"}${money(Math.abs(delta))} · ` +
      `${person} ${field} total now ${money(round2(cur + delta))} SAR`);
    render();
  }
}
function bindLoanEditControls(root) {
  $$("[data-loan-toggle]", root).forEach((el) => {
    const toggle = (ev) => {
      if (ev.target.closest("[data-loan-edit-row]") ||
          ev.target.closest("[data-loan-quick-amt]") ||
          ev.target.closest("[data-del-loan-detail]")) return;
      const id = el.dataset.loanToggle;
      state.expandedLoanDetailId =
        state.expandedLoanDetailId === id ? null : id;
      expenseWindowSig = null;
      render();
    };
    el.onclick = toggle;
    el.onkeydown = (ev) => {
      if (ev.key === "Enter" || ev.key === " ") {
        ev.preventDefault(); toggle(ev);
      }
    };
  });
  $$("[data-loan-field]", root).forEach((el) => {
    el.addEventListener("change", async () => {
      const rowEl = el.closest("[data-loan-edit-row]");
      if (!rowEl) return;
      const get = (n) => rowEl.querySelector(
        `[data-loan-field="${n}"]`);
      await updateLoanDetail(rowEl.dataset.loanEditRow, {
        person: get("person")?.value,
        newPerson: get("newPerson")?.value,
        kind: get("kind")?.value, status: get("status")?.value,
        date: get("date")?.value, amount: get("amount")?.value,
        currency: get("currency")?.value, rate: get("rate")?.value,
        borrowRate: get("borrowRate")?.value,
        returnRate: get("returnRate")?.value,
        note: get("note")?.value, post: get("post")?.checked });
    });
  });
  // Quick amount on the record row itself (no need to open the
  // full form): keeps person/kind/status/date/currency/rates.
  $$("[data-loan-quick-amt]", root).forEach((el) => {
    el.addEventListener("click", (e) => e.stopPropagation());
    el.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { e.preventDefault(); el.blur(); }
    });
    el.addEventListener("change", async () => {
      const d = state.money.find((x) =>
        x.id === el.dataset.loanQuickAmt && x.type === "loanDetail");
      if (!d) return;
      await updateLoanDetail(d.id, {
        person: d.person || d.sub, newPerson: "",
        kind: d.kind || "borrowed", status: d.status || "actual",
        date: dateInputValue(d.date || Date.now()),
        amount: el.value, currency: d.currency || "SAR",
        rate: d.rateUsed ?? slRate(), borrowRate: d.borrowRate ?? "",
        returnRate: d.returnRate ?? "", note: d.note || "",
        post: !!d.posted });
    });
  });
  $$("[data-loan-person-amt]", root).forEach((el) => {
    el.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { e.preventDefault(); el.blur(); }
    });
    el.addEventListener("change", async () => {
      const [ym, person, field] = el.dataset.loanPersonAmt.split("|");
      const value = el.value.trim() === "" ? 0
        : parseAmountInput(el.value);
      if (!Number.isFinite(value)) {
        toast("Please enter a valid amount");
        expenseWindowSig = null; render(); return;
      }
      await setLoanPersonAmount(ym, person, field, value);
      toast(`✓ ${person} ${field} total ${money(value)} saved — End Balance updated`);
    });
  });
  // v79: ＋ beside Budget/Actual adds to the current total.
  $$("[data-loan-add-amt]", root).forEach((b) => b.onclick =
    async (ev) => {
      ev.stopPropagation();
      const [ym, person, field, current] =
        b.dataset.loanAddAmt.split("|");
      await addToLoanPersonAmount(ym, person, field,
        parseAmountInput(current));
    });
  $$("[data-del-loan-detail]", root).forEach((b) => b.onclick =
    (ev) => { ev.stopPropagation();
      deleteLoanDetail(b.dataset.delLoanDetail); });
  $$("[data-del-loan-sched]", root).forEach((b) => b.onclick =
    (ev) => { ev.stopPropagation();
      const [ym, ...rest] = b.dataset.delLoanSched.split("|");
      deleteLoanScheduleItem(rest.join("|"), ym); });
  $$("[data-del-loan-person]", root).forEach((b) => b.onclick =
    (ev) => { ev.stopPropagation();
      deleteLoanPerson(b.dataset.delLoanPerson); });
}
function loanDefaultDateStr(ym) {
  return ym === currentMonthKey()
    ? dateInputValue(Date.now())
    : ym + "-" + String(Math.min(new Date().getDate(), 28)).padStart(2, "0");
}
// v68/v71: instant loan add — person + signed amount ONLY.
// In the End Balance window a NEW loan is recorded in the
// Budget column ONLY, under the selected window month (current
// month included) — Actual never moves from this form. In the
// Loan tab it keeps forecast month -> Budget, current -> Actual.
// + borrow / − repay. The record is a normal loanDetail posted
// to Money, so it appears in both places instantly.
function loanInstantAddHtml(ym, suffix = "window", presetPerson = "") {
  // v223: End Balance window — add a person + amount as Taken
  // or Give back, Actual or Planned (Budget). A new person
  // added here appears in the list above and in the Loan tab.
  const future = isFutureMonth(ym);
  return `<form id="loan-instant-form-${esc(suffix)}" class="loan-instant-form" data-loan-instant-ym="${esc(ym)}">
      <div class="section-label loan-add-label">＋ Loan</div>
      <div class="loan-instant-row loan-instant-row-window">
        <label class="field">Person
          <input name="person" list="loan-persons-${esc(suffix)}" autocomplete="off"
            placeholder="Person name" value="${esc(presetPerson)}" ${presetPerson ? "readonly" : ""} required></label>
        <datalist id="loan-persons-${esc(suffix)}">${loanPersons().map((p) =>
          `<option value="${esc(p)}"></option>`).join("")}</datalist>
        <label class="field">Amount (SAR)
          <input name="amount" type="text" data-amount-input
            inputmode="decimal" placeholder="500"
            title="Amount taken or given back" required></label>
        <label class="field">Type
          <select name="loanAction">
            ${future ? "" : `<option value="take-actual">Taken · Actual</option>
            <option value="give-actual">Give back · Actual</option>`}
            <option value="take-plan" ${future ? "selected" : ""}>Plan take · Budget</option>
            <option value="give-plan">Plan give back · Budget</option>
          </select></label>
        <button class="btn btn-primary" type="submit">＋ Add</button>
      </div>
    </form>`;
}
// v70: instant add binder shared by End window + Loan tab.
function bindLoanInstantAdd(root, ymOf) {
  root.querySelectorAll("[data-loan-instant-ym]").forEach((form) => {
    if (form.dataset.bound) return;
    form.dataset.bound = "1";
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const ym = form.querySelector('[name="month"]')?.value ||
        ymOf() || form.dataset.loanInstantYm;
      const rawPerson = String(
        form.querySelector('[name="person"]')?.value || "").trim();
      const action = form.querySelector('[name="loanAction"]')?.value || "";
      const rawAmt = parseAmountInput(
        form.querySelector('[name="amount"]')?.value);
      const signed = action
        ? (action.startsWith("give") ? -Math.abs(rawAmt) : Math.abs(rawAmt))
        : rawAmt;
      if (isPastLoanMonth(ym)) { toast("🔒 Past month — frozen, no update"); return; }
      if (!rawPerson) { toast("Enter the person name"); return; }
      if (/splitwise/i.test(rawPerson)) {
        toast("Splitwise follows its bank-account balance in 🏦 Bank");
        return; }
      if (!Number.isFinite(signed) || Math.abs(signed) < 0.004) {
        toast(action ? "Enter the amount" : "Enter amount — + borrow, − repay"); return; }
      const person = loanPersons().find((p) =>
        p.toLowerCase() === rawPerson.toLowerCase()) || rawPerson;
      const ok = await addLoanDetail(form, {
        person, kind: signed < 0 ? "repayment" : "borrowed",
        // v223 End Balance window: Actual or Planned as chosen.
        // Loan tab signed form: forecast Budget, current Actual.
        status: action
          ? (action.endsWith("plan") ? "forecast" : "actual")
          : (isFutureMonth(ym) ? "forecast" : "actual"),
        date: loanDefaultDateStr(ym), amount: Math.abs(signed),
        currency: "SAR", post: "on", note: "" });
      if (ok) { state.loanExpandedPerson = person;
        expenseWindowSig = null; render(); }
    });
  });
}

// v77: Loan add — person + amount only. Month is the month
// shown at the top (current month first); future month records
// Budget, current/past records Actual (binder decides).
function loanTopAddHtml(ym) {
  if (isMonthFrozen(ym)) return `<div class="loan-simple-frozen">🔒 Frozen</div>`;
  return `<form id="loan-instant-form-top" class="loan-simple-add"
      data-loan-instant-ym="${esc(ym)}">
    <input name="person" list="loan-persons-top" autocomplete="off"
      placeholder="Person" aria-label="Person" required>
    <datalist id="loan-persons-top">${loanPersons().map((p) =>
      `<option value="${esc(p)}"></option>`).join("")}</datalist>
    <input name="amount" type="text" data-amount-input
      inputmode="decimal" placeholder="Add +500 / −500"
      aria-label="Add amount SAR — adds to current total"
      title="Adds to the person's current total — does not replace it" required>
    <button class="btn btn-primary" type="submit"
      aria-label="Add loan amount to current total">＋</button>
  </form>`;
}
// Shared ＋ Add loan form (Loan tab).
function loanAddFormHtml(ym, sel, idSuffix = "") {
  const dateVal = loanDefaultDateStr(ym);
  return `<form id="loan-detail-form${idSuffix}" class="card form-grid loan-add-form">
      <div class="section-label" style="margin:0">＋ Add</div>
      <div class="form-row">
        <label class="field">Person
          <select name="person">${loanPersons().map((p) =>
            `<option value="${esc(p)}" ${sel && sel !== "all" &&
              p.toLowerCase() === String(sel).toLowerCase() ? "selected" : ""}>${esc(p)}</option>`).join("")}
            <option value="__new__">＋ New person…</option></select></label>
        <label class="field">New person
          <input name="newPerson" autocomplete="off"></label>
        <label class="field">Kind
          <select name="kind">
            <option value="borrowed">Borrow (+)</option>
            <option value="repayment">Repay (−)</option>
            <option value="rate-change">⚖️ Rate change</option>
          </select></label>
      </div>
      <div class="form-row">
        <label class="field">Date
          <input name="date" type="date" value="${esc(dateVal)}" required></label>
        <label class="field">Status
          <select name="status"><option value="actual">Actual</option>
            <option value="forecast" ${isFutureMonth(ym) ? "selected" : ""}>Budget (forecast)</option></select></label>
        <label class="field">Amount
          <input name="amount" type="text" data-amount-input inputmode="decimal"
            required placeholder="0.00"></label>
        <label class="field">Currency
          <select name="currency"><option value="SAR">SAR</option>
            <option value="LKR">LKR</option></select></label>
        <label class="field">Rate 1 SAR = LKR
          <input name="rate" type="text" data-amount-input inputmode="decimal"
            value="${slRate()}"></label>
      </div>
      <div class="form-row">
        <label class="field">Borrowed rate
          <input name="borrowRate" type="text" data-amount-input inputmode="decimal"
            placeholder="e.g. 88"></label>
        <label class="field">Return rate
          <input name="returnRate" type="text" data-amount-input inputmode="decimal"
            placeholder="e.g. 80"></label>
        <label class="field">Note
          <input name="note" autocomplete="off"></label>
      </div>
      <label class="loan-post-check"><input type="checkbox" name="post" checked>
        Post to Money</label>
      <button class="btn btn-primary btn-block" type="submit">Save loan</button>
    </form>`;
}
// v65 draggable Loan cards: drag the ⠿ handle (mouse or touch)
// to reorder; order persists per user on this device.
const loanCardOrderKey = () =>
  "fgLoanCardOrder:" + (state.user?.uid || state.familyId || "owner");
function loanOrderedIds(ids) {
  let saved = state.loanCardOrder;
  if (!Array.isArray(saved)) {
    try { saved = JSON.parse(
      localStorage.getItem(loanCardOrderKey()) || "[]"); }
    catch (e) { saved = []; }
    state.loanCardOrder = Array.isArray(saved) ? saved : [];
  }
  return [...state.loanCardOrder.filter((id) => ids.includes(id)),
          ...ids.filter((id) => !state.loanCardOrder.includes(id))];
}
function saveLoanCardOrder(ids) {
  state.loanCardOrder = ids;
  try { localStorage.setItem(loanCardOrderKey(),
    JSON.stringify(ids)); } catch (e) {}
}
const loanDragHandle = (label) =>
  `<span class="loan-drag-handle" data-loan-drag role="button"
     tabindex="0" aria-label="Drag to reorder ${esc(label)}"
     title="Drag to reorder">⠿</span>`;
function bindLoanDrag(root) {
  $$("[data-loan-drag]", root).forEach((handle) => {
    handle.addEventListener("pointerdown", (ev) => {
      const card = handle.closest("[data-loan-card]");
      if (!card) return;
      ev.preventDefault();
      card.classList.add("loan-card-dragging");
      try { handle.setPointerCapture(ev.pointerId); } catch (e) {}
      const move = (e2) => {
        const target = document.elementFromPoint(e2.clientX, e2.clientY)
          ?.closest?.("[data-loan-card]");
        if (!target || target === card ||
            target.parentElement !== card.parentElement) return;
        const r = target.getBoundingClientRect();
        const after = e2.clientY > r.top + r.height / 2;
        target.parentElement.insertBefore(card,
          after ? target.nextSibling : target);
      };
      const up = () => {
        handle.removeEventListener("pointermove", move);
        handle.removeEventListener("pointerup", up);
        handle.removeEventListener("pointercancel", up);
        card.classList.remove("loan-card-dragging");
        const ids = [...card.parentElement
          .querySelectorAll("[data-loan-card]")]
          .map((el) => el.dataset.loanCard);
        saveLoanCardOrder(ids);
        setSaveIndicator("✓ Card order saved", "saved", 1500);
      };
      handle.addEventListener("pointermove", move);
      handle.addEventListener("pointerup", up);
      handle.addEventListener("pointercancel", up);
    });
  });
}
// v77: Loan SIMPLE — current month first/fast, ONE list
// (Person · Budget · Actual · End), person + amount add,
// tap a person for that month's records (edit/delete),
// End Balances strip. No sections/cards/descriptions.
// All loan data/postings/deletes are the existing ones.
function loanView() {
  const cur = currentMonthKey();
  // v78: Loan is designed for current + forecast months only.
  // A saved past month is dropped back to today; past is
  // frozen and is never shown or updated here.
  if (!/^\d{4}-\d{2}$/.test(state.loanMonth || "") ||
      state.loanMonth < cur) state.loanMonth = null;
  const ym = state.loanMonth || cur;
  const all = computeAllMonths();
  const t = loanTotals(all, ym);
  const endV = loanMonthEndBalance(all, ym);
  const frozenMonth = isMonthFrozen(ym);
  // End strip, separate display: current month FIRST, then
  // forecast months only — no past months.
  const stripMonths = currentForecastMonths();
  const shortLabel = (k) => /^\d{4}-\d{2}$/.test(k)
    ? new Date(Number(k.slice(0, 4)), Number(k.slice(5)) - 1, 1)
        .toLocaleDateString(undefined,
          { month: "short", year: "2-digit" })
    : planLabel(k);
  const strip = `<div class="loan-end-strip" aria-label="End Balances">` +
    stripMonths.map((k) => {
      const v = loanMonthEndBalance(all, k);
      return `<button type="button" class="loan-end-chip ${k === ym ? "selected" : ""}"
        data-loan-end-month="${esc(k)}"><span>${k === cur ? "📍 " : ""}${esc(shortLabel(k))}</span>
        <strong class="${v < 0 ? "neg" : ""}">${mny(v)}</strong></button>`;
    }).join("") + `</div>`;
  // One list: persons with Budget/Actual this month, a balance,
  // or Borrow/Settle still planned from this month onward.
  const rowsData = t.people.map((p) => ({
      p, v: loanPersonMonth(p.person, ym, all) }))
    .filter(({ p, v }) => Math.abs(v.budget) > 0.004 ||
      Math.abs(v.actual) > 0.004 || Math.abs(p.cumulative) > 0.004 ||
      Math.abs(p.forecastBorrow) > 0.004 ||
      Math.abs(p.forecastRepay) > 0.004)
    .sort((a, b) =>
      (Math.abs(b.v.budget) + Math.abs(b.v.actual)) -
        (Math.abs(a.v.budget) + Math.abs(a.v.actual)) ||
      Math.abs(b.p.cumulative) - Math.abs(a.p.cumulative));
  const details = loanDetailRecords().filter((e) =>
    (e.month || monthKeyOf(e.date || Date.now())) === ym);
  let totBudget = 0, totActual = 0;
  const rows = rowsData.map(({ p, v }) => {
    totBudget += v.budget; totActual += v.actual;
    const locked = frozenMonth || /splitwise/i.test(p.person);
    const cell = (field, val) => loanAmountCellHtml(ym, p.person,
      field, val, locked, "loan-simple-amt");
    const mine = details.filter((e) =>
      String(e.person || e.sub).toLowerCase() ===
        p.person.toLowerCase());
    const open = state.loanExpandedPerson === p.person;
    return `<div class="loan-simple-row">
        <span class="loan-simple-person-wrap"><button type="button" class="loan-simple-person"
          data-loan-person-toggle="${esc(p.person)}"
          aria-expanded="${open}">${mine.length ? (open ? "▾ " : "▸ ") : ""}${esc(p.person)}</button>${loanTabInfoHtml(p, all, ym)}</span>
        <span class="expense-cell">${cell("budget", v.budget)}</span>
        <span class="expense-cell">${cell("actual", v.actual)}</span>
        <span class="expense-cell ${endV < 0 ? "neg" : ""}">${mny(endV)}</span>
        <button type="button" class="loan-delete-btn"
          data-del-loan-person="${esc(p.person)}"
          aria-label="Delete ${esc(p.person)}"
          title="Delete ${esc(p.person)} (all open months)">🗑️</button>
      </div>${open && mine.length ? `<div class="loan-simple-records">${
        mine.slice().reverse().map(loanRecordRowHtml).join("")}</div>` : ""}`;
  }).join("");
  return `<div class="money-sheet loan-sheet loan-simple">
    <div class="loan-simple-head">
      
      <div class="loan-simple-month">
        <button type="button" class="month-arrow" data-loan-month="-1"
          ${ym <= cur ? "disabled" : ""}
          aria-label="Previous month" title="${ym <= cur ? "Past months are frozen — not shown in Loan" : "Previous month"}">‹</button>
        <strong>${ym === cur ? "📍 " : ""}${esc(planLabel(ym))}</strong>
        <button type="button" class="month-arrow" data-loan-month="1" aria-label="Next month">›</button>
        ${ym !== cur ? `<button type="button" class="btn btn-small" data-loan-today class="month-today" title="Back to current month">📍 Now</button>` : ""}
      </div>
    </div>
    ${strip}
    ${loanTopAddHtml(ym)}
    <div class="loan-simple-list">
      <div class="loan-simple-row loan-simple-head-row">
        <span>Person</span><span>Budget</span><span>Actual</span><span>End</span><span></span>
      </div>
      ${rows}
      <div class="loan-simple-row loan-simple-total">
        <span>Total</span>
        <span class="expense-cell ${totBudget < 0 ? "neg" : ""}">${mnySigned(totBudget)}</span>
        <span class="expense-cell ${totActual < 0 ? "neg" : ""}">${mnySigned(totActual)}</span>
        <span class="expense-cell ${endV < 0 ? "neg" : ""}">${mny(endV)}</span>
        <span></span>
      </div>
      ${loanRemainingTotalHtml(rowsData.map(({ p }) => p))}
    </div>
  </div>`;
}
async function adjustPlanBudgetDelta(ym, row, person, delta) {
  let plan = state.monthPlans[ym];
  if (!plan) {
    plan = { month: ym, label: planLabel(ym),
      kind: isFutureMonth(ym) ? "forecast" : "current", lines: [] };
    state.monthPlans[ym] = plan;
  }
  if (!Array.isArray(plan.lines)) plan.lines = [];
  ensurePlanDeltas(plan);
  let line = row ? plan.lines.find((l) => l.row === row)
    : plan.lines.find((l) => l.custom && l.group === "loan" &&
        String(l.sub).toLowerCase() === String(person).toLowerCase());
  if (!line) {
    line = row === 16
      ? { row: 16, type: "income", group: "income",
          groupName: "Income", sub: "Loan-Rate Change",
          budget: 0, actual: 0 }
      : row ? { row, type: "loan", group: "loan", groupName: "Loan",
          sub: person, budget: 0, actual: 0 }
      : { custom: true, type: "loan", group: "loan",
          groupName: "Loan", sub: person, budget: 0, actual: 0 };
    plan.lines.push(line);
    plan.lines.sort((a, b) => (a.row || 999) - (b.row || 999));
  }
  line.budget = round2((Number(line.budget) || 0) + delta);
  plan.edited = true;
  await saveMonthPlan(ym);
}
async function addLoanDetail(form, overrides = null) {
  const fd = new FormData(form);
  const get = (k) => overrides && k in overrides ? overrides[k]
    : fd.get(k);
  const person = String(get("person")) === "__new__"
    ? String(get("newPerson") || "").trim()
    : String(get("person") || "").trim();
  const kind = String(get("kind") || "borrowed");
  const status = String(get("status") || "actual");
  const date = new Date(String(get("date")) + "T12:00:00").getTime();
  const ym = monthKeyOf(date);
  const amount = parseAmountInput(get("amount"));
  const currency = kind === "rate-change" ? "LKR"
    : String(get("currency") || "SAR");
  const rate = parseAmountInput(get("rate")) || slRate();
  const borrowRate = parseAmountInput(get("borrowRate"));
  const returnRate = parseAmountInput(get("returnRate"));
  const post = !!get("post");
  if (!person) { toast("Enter the person name"); return false; }
  if (!Number.isFinite(date) || !(amount > 0)) {
    toast("Enter date and a valid amount"); return false; }
  if (!guardMonthOpen(ym)) return false;
  let amountSar, signedSar;
  if (kind === "rate-change") {
    amountSar = loanRateGain(amount, borrowRate, returnRate);
    if (amountSar == null || Math.abs(amountSar) < 0.004) {
      toast("Enter LKR principal + borrowed and return rates (adjustment is not zero)");
      return false; }
    signedSar = amountSar;
  } else {
    amountSar = currency === "LKR" ? lkrToSar(amount, rate)
      : round2(amount);
    signedSar = kind === "repayment" ? -amountSar : amountSar;
  }
  const beforePlan = state.monthPlans[ym]
    ? cloneData(state.monthPlans[ym]) : null;
  const detail = {
    type: "loanDetail", ledgerOnly: true, group: "loan",
    person, sub: person, kind, status, date, month: ym,
    amount: amountSar, amountSar: signedSar,
    amountOriginal: round2(amount), currency,
    rateUsed: currency === "LKR" && kind !== "rate-change" ? rate : null,
    borrowRate: kind === "rate-change" ? borrowRate : null,
    returnRate: kind === "rate-change" ? returnRate : null,
    note: String(get("note") || "").trim(),
    posted: post, linkedEntryId: null, forecastDelta: 0,
    forecastRow: null, createdAt: Date.now(),
    addedBy: state.user ? state.user.username : "" };
  const { doc: savedDetail } = createDocOptimistic("money", detail);
  const undoDocs = { [savedDetail.id]: null };
  try {
    if (post && status === "forecast") {
      const row = kind === "rate-change" ? 16 : loanPersonRow(person);
      await adjustPlanBudgetDelta(ym, row, person, signedSar);
      const d = state.money.find((e) => e.id === savedDetail.id);
      if (d) { d.forecastDelta = signedSar; d.forecastRow = row; }
      await updateDocById("money", savedDetail.id,
        { forecastDelta: signedSar, forecastRow: row });
    } else if (post) {
      const entry = kind === "rate-change"
        ? { type: "income", group: "income", sub: "Loan-Rate Change",
            row: 16, direction: "", amount: signedSar,
            amountSar: signedSar, currency: "LKR",
            amountOriginal: round2(amount), rateUsed: returnRate,
            date, note: `Loan rate change — ${person}` +
              (detail.note ? " · " + detail.note : ""),
            loanDetailId: savedDetail.id, createdAt: Date.now(),
            addedBy: detail.addedBy }
        : { type: "loan", group: "loan", sub: person,
            direction: kind === "repayment" ? "paid" : "borrowed",
            amount: amountSar, amountSar, currency,
            amountOriginal: round2(amount),
            rateUsed: currency === "LKR" ? rate : null,
            date, note: detail.note, loanDetailId: savedDetail.id,
            createdAt: Date.now(), addedBy: detail.addedBy };
      const { doc: savedEntry } = createDocOptimistic("money", entry);
      undoDocs[savedEntry.id] = null;
      const d = state.money.find((e) => e.id === savedDetail.id);
      if (d) d.linkedEntryId = savedEntry.id;
      await updateDocById("money", savedDetail.id,
        { linkedEntryId: savedEntry.id });
    }
  } catch (err) {
    console.error(err);
    toast("Loan detail saved on this phone — will sync when online.");
  }
  pushUndoEntry(`Loan detail — ${person} ${kind} ${money(Math.abs(signedSar))}`,
    { plans: { [ym]: beforePlan }, docs: { money: undoDocs } });
  state.loanMonth = ym;
  state.loanPerson = person;
  toast(post
    ? `Loan detail saved ✓ Money Loan ${status === "forecast" ? "Budget" : "actual"} updated (${planLabel(ym)})`
    : "Loan detail saved ✓ (detail only)");
  render();
  return true;
}
async function deleteLoanDetail(id) {
  const detail = state.money.find((e) => e.id === id &&
    e.type === "loanDetail");
  if (!detail) return;
  const ym = detail.month || monthKeyOf(detail.date || Date.now());
  if (!guardMonthOpen(ym)) return;
  const mains = loanDetailMainEntries(detail);
  const posting = loanForecastPosting(detail);
  if (!await confirmDialog(
    `Delete this loan record (${detail.person || detail.sub}, ` +
    `${money(Math.abs(detail.amountSar || 0))} SAR)?` +
    (detail.posted
      ? " Its main Money entry / Budget posting is deleted too — nothing stays behind."
      : "") + " ↩ Undo brings it all back.",
    "Delete")) return;
  const beforePlan = state.monthPlans[ym]
    ? cloneData(state.monthPlans[ym]) : null;
  const undoDocs = { [id]: cloneData(detail) };
  for (const m of mains) undoDocs[m.id] = cloneData(m);
  const deleteIds = new Set([id, ...mains.map((e) => e.id)]);
  state.money = state.money.filter((e) => !deleteIds.has(e.id));
  if (state.expandedLoanDetailId === id)
    state.expandedLoanDetailId = null;
  expenseWindowSig = null;
  render();
  try {
    if (posting)
      await adjustPlanBudgetDelta(ym, posting.row,
        detail.person || detail.sub, -posting.delta);
    for (const did of deleteIds) await deleteDocById("money", did);
  } catch (err) { console.error(err); }
  // v76 verify: no orphan main entry for this record remains.
  const orphan = state.money.some((e) =>
    e.loanDetailId === id || e.id === detail.linkedEntryId);
  pushUndoEntry("Loan record delete — " + (detail.person || detail.sub),
    { plans: { [ym]: beforePlan }, docs: { money: undoDocs } });
  toast(orphan ? "⚠️ Loan record deleted — check Money"
    : "Loan record + main Money entry deleted ✓ ↩ Undo recalls");
  render();
}
// v66: visible 🗑️ on every Loan item — record, schedule month
// and person card. Deleting a schedule item zeroes that person's
// Budget/Actual plan line for the month AND deletes that month's
// loan records + plain loan entries for the person, so the Money
// posting (actual entry / forecast Budget delta) is reversed
// exactly once. One Undo snapshot (plans + docs) restores all.
// Frozen months and Splitwise (balance-driven) are never touched.
function loanMonthDocs(person, ym) {
  const me = String(person).toLowerCase();
  const details = loanDetailRecords().filter((e) =>
    String(e.person || e.sub).toLowerCase() === me &&
    (e.month || monthKeyOf(e.date || Date.now())) === ym);
  const detailIds = new Set(details.map((e) => e.id));
  const linkedIds = new Set(details.map((e) => e.linkedEntryId)
    .filter(Boolean));
  const linked = state.money.filter((e) => linkedIds.has(e.id) ||
    detailIds.has(e.loanDetailId));
  const linkedAll = new Set(linked.map((e) => e.id));
  const plain = state.money.filter((e) => !linkedAll.has(e.id) &&
    monthKeyOf(e.date || Date.now()) === ym &&
    ((e.type === "loan" &&
      String(e.sub || e.person).toLowerCase() === me) ||
     (e.type === "income" && e.sub === "Loan-Rate Change" &&
      String(e.note || "").toLowerCase().includes(me))));
  return { details, linked, plain };
}
async function deleteLoanItems(person, months, label) {
  if (/splitwise/i.test(person)) {
    toast("Splitwise follows its bank-account balance in 🏦 Bank");
    return;
  }
  const open = [...new Set(months)].filter((ym) =>
    /^\d{4}-\d{2}$/.test(ym) && !isMonthFrozen(ym));
  const frozenCount = [...new Set(months)].length - open.length;
  if (!open.length) {
    toast("🔒 Frozen month(s) — 🔓 Unfreeze in Money to delete");
    return;
  }
  const all = computeAllMonths();
  let budget = 0, actual = 0, recordCount = 0;
  for (const ym of open) {
    const v = loanPersonMonth(person, ym, all);
    budget += v.budget; actual += v.actual;
    const d = loanMonthDocs(person, ym);
    recordCount += d.details.length + d.plain.length;
  }
  if (!await confirmDialog(
    `Delete ${label} (${person})? Budget ${money(budget)} SAR · ` +
    `Actual ${money(actual)} SAR across ${open.length} month(s)` +
    (recordCount ? ` · ${recordCount} record(s)` : "") +
    ". Money posting will be reversed." +
    (frozenCount ? ` ${frozenCount} frozen month(s) stay untouched.` : "") +
    " ↩ Undo brings it back.", "Delete")) return;
  const beforePlans = {}, undoDocs = {}, deleteIds = [];
  for (const ym of open) {
    beforePlans[ym] = state.monthPlans[ym]
      ? cloneData(state.monthPlans[ym]) : null;
    const d = loanMonthDocs(person, ym);
    for (const e of [...d.details, ...d.linked, ...d.plain]) {
      undoDocs[e.id] = cloneData(e); deleteIds.push(e.id);
    }
  }
  const row = loanPersonRow(person);
  state.money = state.money.filter((e) => !deleteIds.includes(e.id));
  if (deleteIds.includes(state.expandedLoanDetailId))
    state.expandedLoanDetailId = null;
  render();
  try {
    for (const ym of open) {
      const plan = state.monthPlans[ym];
      if (!plan || !Array.isArray(plan.lines)) continue;
      let touched = false;
      for (const l of plan.lines) {
        const mine = row ? l.row === row
          : (l.custom && l.group === "loan" &&
             String(l.sub).toLowerCase() ===
               String(person).toLowerCase());
        if (mine && (Number(l.budget) || Number(l.actual))) {
          l.budget = 0; l.actual = 0; touched = true;
        }
      }
      if (touched) { plan.edited = true; await saveMonthPlan(ym); }
    }
    for (const id of deleteIds) await deleteDocById("money", id);
  } catch (err) { console.error(err); }
  pushUndoEntry(`Loan delete — ${person} (${label})`,
    { plans: beforePlans, docs: { money: undoDocs } });
  expenseWindowSig = null;
  toast("Loan item deleted — Money reversed ✓ ↩ Undo recalls");
  render();
}
function deleteLoanScheduleItem(person, ym) {
  return deleteLoanItems(person, [ym],
    `the ${planLabel(ym)} schedule item`);
}
function deleteLoanPerson(person) {
  const me = String(person).toLowerCase();
  const months = new Set();
  for (const ym of availableMoneyMonths()) {
    const plan = state.monthPlans[ym];
    if ((plan?.lines || []).some((l) => l.group === "loan" &&
        !l.isSubtotal &&
        String(l.sub).toLowerCase() === me &&
        (Number(l.budget) || Number(l.actual)))) months.add(ym);
  }
  for (const e of state.money)
    if ((e.type === "loanDetail" || e.type === "loan") &&
        String(e.person || e.sub).toLowerCase() === me)
      months.add(e.month || monthKeyOf(e.date || Date.now()));
  if (!months.size) {
    toast(`${person} — no loan items to delete`);
    return;
  }
  return deleteLoanItems(person, [...months],
    "ALL open-month loan items");
}
function bindLoan() {
  $$("[data-loan-month]").forEach((b) => b.onclick = () => {
    const cur = state.loanMonth || currentMonthKey();
    const next = shiftMonth(cur, Number(b.dataset.loanMonth));
    // v78: never step back into a past (frozen) month.
    if (next < currentMonthKey()) return;
    state.loanMonth = next === currentMonthKey() ? null : next;
    state.loanExpandedPerson = null;
    render();
  });
  $$("[data-loan-today]").forEach((b) => b.onclick = () => {
    state.loanMonth = null; state.loanExpandedPerson = null;
    render();
  });
  $$("[data-loan-end-month]").forEach((b) => b.onclick = () => {
    const k = b.dataset.loanEndMonth;
    if (!/^\d{4}-\d{2}$/.test(k) || k < currentMonthKey()) return;
    state.loanMonth = k === currentMonthKey() ? null : k;
    state.loanExpandedPerson = null;
    render();
  });
  $$("[data-loan-person-toggle]").forEach((b) => b.onclick = () => {
    const p = b.dataset.loanPersonToggle;
    state.loanExpandedPerson =
      state.loanExpandedPerson === p ? null : p;
    render();
  });
  bindLoanInstantAdd(document,
    () => state.loanMonth || currentMonthKey());
  bindLoanEditControls(document);
}

// ---------- Bank tab (v47, owner-only) ----------
// All bank details in one tab: accounts, Total in hand /
// Variance, transfer form + SL ledger, manual SL rate, charges.
// Data lives in the owner-only money collection (rules enforce).

function bankChargesHtml(ym) {
  const list = state.money.filter((e) => inMonth(e.date, ym) &&
    !e.ledgerOnly && (e.customKey === INTERNAL_CHARGE_KEY ||
      (e.type === "transfer" && (Number(e.chargesSar ?? e.charges) || 0))))
    .sort((a,b)=>(b.date||0)-(a.date||0));
  const rows = list.map((e) => {
    const internal = e.customKey === INTERNAL_CHARGE_KEY;
    const amt = internal ? Number(e.amount)||0
      : Number(e.chargesSar ?? e.charges)||0;
    return `<div class="account-row"><span class="account-name">${internal?"🧾 Internal Bank Charge":"🇱🇰 SL Bank Charge"} · ${esc(new Date(e.date).toLocaleDateString(undefined,{day:"numeric",month:"short"}))}${e.note?" · "+esc(e.note):""}</span>
      <span class="account-bal">${mny(amt," SAR")}</span>
      <button type="button" class="icon-btn" data-del-transfer="${esc(e.id)}" aria-label="Delete charge">🗑️</button></div>`;
  }).join("");
  return `<div class="card accounts-card"><div class="budget-head"><span>🧾 Charges</span></div>
    ${rows || ``}
    </div>`;
}
function transferBudgetHtml(ym) {
  const s = moneySummary(ym);
  const cell = (row) => `<span class="bva-amt" data-plan-row="${esc(ym)}|${row}|budget" title="Tap to edit budget — auto-saves">${mny(s.comp[row]?.budget||0)}</span>`;
  const frozen = isMonthFrozen(ym);
  return `<div class="card accounts-card"><div class="budget-head"><span>🔁 Transfer</span>
    <span class="meta">Money: Expenses → Bank Transfer</span></div>
    <div class="account-row"><span class="account-name">To SL budget</span><span class="account-bal">${frozen?mny(s.comp[135]?.budget||0):cell(135)}</span></div>
    <div class="account-row"><span class="account-name">SL Bank Charge budget</span><span class="account-bal">${frozen?mny(s.comp[136]?.budget||0):cell(136)}</span></div>
    <div class="account-row"><span class="account-name">🏦 Manual</span><span class="account-bal">Budget ${mny(s.bankTransferManual?.budget||0)} · Actual ${mny(s.bankTransferManual?.actual||0)}</span></div>
    <div class="account-row"><span class="account-name">🔗 Linked</span><span class="account-bal">Budget ${mny(s.bankTransferLinked?.budget||0)} · Actual ${mny(s.bankTransferLinked?.actual||0)}</span></div>
    <div class="account-row account-total"><span class="account-name">Total</span><span class="account-bal">Budget ${mny(s.comp[141]?.budget||0)} · Actual ${mny(s.comp[141]?.actual||0)}</span></div></div>`;
}
function bankView() {
  const ym = state.moneyMonth || currentMonthKey();
  const f = state.moneyForm;
  const accts = accountList();
  // v71: form must not point at a deleted account.
  if (!accts.some((a) => a.id === f.fromAccount))
    f.fromAccount = accts[0]?.id || "sab";
  if (!accts.some((a) => a.id === f.toAccount) ||
      f.toAccount === f.fromAccount)
    f.toAccount = accts.find((a) => a.id !== f.fromAccount)?.id ||
      f.fromAccount;
  if (f.toAccount === "sl-bank" &&
      !SAUDI_ACCOUNT_IDS.includes(f.fromAccount))
    f.fromAccount = saudiFallback(accts);
  if (f.fromAccount === "sl-bank" &&
      !SAUDI_ACCOUNT_IDS.includes(f.toAccount))
    f.toAccount = saudiFallback(accts);
  const fromAcct = accountById(f.fromAccount) || accts[0];
  const toAcct = accountById(f.toAccount) || accts[accts.length - 1];
  const saudiAccts = accts.filter((a) =>
    SAUDI_ACCOUNT_IDS.includes(a.id));
  const fromOptions = f.toAccount === "sl-bank" ? saudiAccts : accts;
  const toOptions = f.fromAccount === "sl-bank" ? saudiAccts : accts;
  const cross = fromAcct && toAcct &&
    fromAcct.currency !== toAcct.currency;
  const opts = (sel, list) => list.map((a) =>
    `<option value="${esc(a.id)}" ${a.id === sel ? "selected" : ""}>${
      a.emoji || "🏦"} ${esc(a.name)} (${esc(a.currency)})</option>`).join("");
  const monthsList = availableMoneyMonths();
  return `<div class="bank-sheet">
    <div class="money-month-nav">
      <button type="button" class="month-arrow" data-money-month="-1"
        aria-label="Previous month">‹</button>
      ${monthPickerHtml("money", monthsList, ym, planLabel)}
      <button type="button" class="month-arrow" data-money-month="1"
        aria-label="Next month">›</button>
      ${ym !== currentMonthKey()
        ? `<button type="button" class="month-today"
            data-money-month="0"
            title="Back to current month">📍 Now</button>` : ""}
      <button type="button" class="btn btn-small btn-ghost money-icon-btn"
        data-money-undo ${undoStack.length ? "" : "disabled"}
        aria-label="Undo">↩</button>
      <button type="button" class="btn btn-small btn-ghost money-icon-btn"
        data-money-redo ${redoStack.length ? "" : "disabled"}
        aria-label="Redo">↪</button>
    </div>
    ${accountsHtml()}
    <div class="card">
      <div class="budget-head"><span>Rate</span></div>
      <div class="account-row"><span class="account-name">1 SAR =</span>
        <span class="account-bal"><input class="sl-rate-input"
          data-sl-rate type="text" data-amount-input inputmode="decimal"
          value="${slRate()}" aria-label="LKR per 1 SAR"> LKR</span></div>
      
    </div>
    <form id="money-form" class="card form-grid">
      <div class="section-label" style="margin:0">Transfer</div>
      <div class="form-row">
        <label class="field">${f.toAccount === "sl-bank"
            ? "From" : "From"}
          <select id="money-from">${opts(f.fromAccount, fromOptions)}</select></label>
        <label class="field">${f.fromAccount === "sl-bank"
            ? "To" : "To"}
          <select id="money-to">${opts(f.toAccount, toOptions)}</select></label>
      </div>
      <div class="form-row">
        <label class="field">Amount (${esc(fromAcct?.currency || "")})
          <input id="money-amount" type="text" data-amount-input
                 inputmode="decimal" required placeholder="0.00"></label>
        <label class="field">Date
          <input id="money-date" type="date"
                 value="${dateInputValue(Date.now())}"></label>
      </div>
      ${cross ? `<div class="form-row">
        <label class="field">Rate (1 SAR = ? LKR)
          <input id="money-rate" type="text" data-amount-input
                 inputmode="decimal" value="${slRate()}"
                 aria-label="Exchange rate, LKR per 1 SAR"></label>
        <label class="field">${toAcct.id === "sl-bank"
            ? "SL Bank Charge" : "Bank charges"} (${esc(fromAcct.currency)})
          <input id="money-charges" type="text" data-amount-input
                 inputmode="decimal" placeholder="0.00"></label>
      </div>
      <p class="hint" id="transfer-preview" style="margin:0">${toAcct.id === "sl-bank"
        ? `1 SAR = ${slRate()} LKR`
        : `1 SAR = ${slRate()} LKR`}</p>`
      : `<label class="field">Bank charges (${esc(fromAcct.currency)},
          Internal Bank Charge)
          
          <input id="money-charges" type="text" data-amount-input
                 inputmode="decimal" placeholder="0.00"></label>`}
      <label class="field">Note
        <input id="money-note" autocomplete="off"></label>
      <button class="btn btn-primary btn-block" type="submit">
        🔁 Transfer</button>
    </form>
    ${slTransferLedgerHtml(ym)}
    ${bankChargesHtml(ym)}
    ${transferBudgetHtml(ym)}
    <label class="btn btn-block" style="text-align:center">↺ Accounts (Excel)
      <input id="accounts-import-file" type="file" accept=".json,application/json" hidden></label>
    <button type="button" class="btn btn-ghost btn-block"
      data-goto-money>💰 Money ›</button>
  </div>`;
}
function bindBank() {
  // Reuse Money bindings: accounts, rate, month nav, undo,
  // transfer form/preview/submit all share ids + state.
  state.moneyForm.type = "transfer";
  bindMoney();
  $$("[data-goto-money]").forEach((b) => b.onclick = () => {
    state.section = "money"; render();
  });
  // Transfer submit in Bank stays in Bank (bindMoney jumps month).
  const form = $("#money-form");
  if (form) form.addEventListener("submit", () => {
    setTimeout(() => { if (state.section === "money")
      state.section = "bank"; }, 0);
  }, true);
}
function moneyView() {
  if (state.moneyForm.type === "transfer") state.moneyForm.type = "expense";
  const ym = state.moneyMonth || currentMonthKey();
  const s = moneySummary(ym);
  const isCurrent = ym === currentMonthKey();
  const f = state.moneyForm;
  const groups = moneyGroups(f.type);
  if (!groups.some((g) => g.key === f.group)) f.group = groups[0].key;
  const group = groups.find((g) => g.key === f.group);
  const groupSubs = [...group.subs];
  if (s.plan?.lines) for (const l of s.plan.lines)
    if (l.group === group.key && !l.isSubtotal && !groupSubs.includes(l.sub))
      groupSubs.push(l.sub);
  if (!groupSubs.includes(f.sub)) f.sub = groupSubs[0];
  const todayStr = dateInputValue(Date.now());
  const accts = accountList();
  // v71: form must not point at a deleted account.
  if (!accts.some((a) => a.id === f.fromAccount))
    f.fromAccount = accts[0]?.id || "sab";
  if (!accts.some((a) => a.id === f.toAccount) ||
      f.toAccount === f.fromAccount)
    f.toAccount = accts.find((a) => a.id !== f.fromAccount)?.id ||
      f.fromAccount;
  // SL transfers must have a Saudi account on the other side.
  if (f.toAccount === "sl-bank" &&
      !SAUDI_ACCOUNT_IDS.includes(f.fromAccount))
    f.fromAccount = saudiFallback(accts);
  if (f.fromAccount === "sl-bank" &&
      !SAUDI_ACCOUNT_IDS.includes(f.toAccount))
    f.toAccount = saudiFallback(accts);
  const fromAcct = accountById(f.fromAccount) || accts[0];
  const toAcct = accountById(f.toAccount) || accts[accts.length - 1];
  const saudiAccts = accts.filter((a) =>
    SAUDI_ACCOUNT_IDS.includes(a.id));
  const fromOptions = f.toAccount === "sl-bank" ? saudiAccts : accts;
  const toOptions = f.fromAccount === "sl-bank" ? saudiAccts : accts;
  const crossCurrency = fromAcct && toAcct &&
    fromAcct.currency !== toAcct.currency;

  const entryHtml = (e) => {
    const g = moneyGroupByKey(e.group);
    const borrowed = e.type === "loan" && e.direction === "borrowed";
    const isTransfer = e.type === "transfer";
    const amtNum = Number(e.amount) || 0;
    const sign = (e.type === "income" || borrowed)
      ? (amtNum < 0 ? "−" : "+") : (amtNum < 0 ? "+" : "−");
    const expanded = state.expandedMoneyId === e.id;
    const dateLabel = new Date(e.date).toLocaleDateString(undefined,
      { day: "numeric", month: "short" });
    const title = isTransfer
      ? `${esc(accountById(e.fromAccount)?.name || e.fromAccount)} → ${
          esc(accountById(e.toAccount)?.name || e.toAccount)}`
      : esc(e.sub);
    const meta = isTransfer
      ? `${esc(dateLabel)} · 🔁 Transfer${
          e.receivedAmount != null
            ? ` · received ${mny(e.receivedAmount)} ${
                esc(accountById(e.toAccount)?.currency || "")}` : ""}${
          e.rate ? ` · rate ${esc(e.rate)}` : ""}${
          e.charges ? ` · charges ${mny(e.charges)}` : ""}`
      : `${esc(dateLabel)} · ${g ? esc(g.name) : esc(e.group)}${
          e.quickAdd ? " · ⚡ quick-add" : ""}${e.currency==="LKR" ? ` · ${mny(e.amountOriginal," LKR")} @ ${e.rateUsed}` : ""}`;
    return `<div class="row">
      <div class="emoji">${isTransfer ? "🔁" : g ? g.emoji : "💰"}</div>
      <div class="main">
        <div class="name">${title}${
          e.type === "loan" ? ` <small class="money-area">${
            borrowed ? "borrowed" : "paid"}</small>` : ""}</div>
        <div class="meta">${meta} ·
          <span data-inline="money:${esc(e.id)}:note:text">${
            e.note ? esc(e.note) : "＋ note"}</span></div>
      </div>
      <div class="dineout-amount ${sign === "+" ? "money-in" : "neg"}">${
        isTransfer ? "" : sign}<span
        data-inline="money:${esc(e.id)}:amount:number">${mny(Math.abs(amtNum))}</span></div>
      <div class="row-actions">
        <button type="button" class="icon-btn" data-edit-money="${esc(e.id)}"
                aria-label="More details" aria-expanded="${expanded}">✏️</button>
        <button type="button" class="icon-btn" data-del-money="${esc(e.id)}"
                aria-label="Delete entry">🗑️</button>
      </div>
    </div>
    ${expanded ? `<form class="card details-form" data-money-details="${esc(e.id)}">
      ${isTransfer ? `<div class="form-row">
        <label class="field">From account
          <select name="fromAccount">${acctOptions(e.fromAccount,
            accountOptionsWith(e.toAccount === "sl-bank" ? saudiAccts : accts, e.fromAccount))}</select></label>
        <label class="field">To account
          <select name="toAccount">${acctOptions(e.toAccount,
            accountOptionsWith(e.fromAccount === "sl-bank" ? saudiAccts : accts, e.toAccount))}</select></label>
      </div>
      <div class="form-row">
        <label class="field">Amount sent (${esc(accountById(e.fromAccount)?.currency || "")})
          <input name="amount" type="text" data-amount-input inputmode="decimal"
                 value="${esc(e.amount ?? "")}"></label>
        <label class="field">Exchange rate (1 SAR = ? LKR)
          <input name="rate" type="text" data-amount-input inputmode="decimal"
                 value="${esc(e.rate ?? (accountById(e.fromAccount)?.currency !== accountById(e.toAccount)?.currency ? slRate() : ""))}" placeholder="1 SAR = ? LKR"></label>
        <label class="field">Bank charges (${esc(e.chargesCurrency ||
            accountById(e.fromAccount)?.currency || "")})
          <input name="charges" type="text" data-amount-input inputmode="decimal"
                 value="${esc(e.charges ?? "")}" placeholder="0.00"></label>
      </div>
      ` : ""}
      <div class="form-row">
        <label class="field">Date
          <input name="date" type="date" value="${esc(dateInputValue(e.date))}"></label>
        <label class="field">Note
          <input name="note" value="${esc(e.note || "")}"></label>
      </div>
      ${autoSaveHintHtml}
      <div class="confirm-actions">
        <button type="button" class="btn btn-primary" data-details-cancel>Done</button>
      </div>
    </form>` : ""}`;
  };

  const typeSections = MONEY_STRUCTURE.map(({ type }) => {
    const list = s.entries.filter((e) => e.type === type &&
      e.type !== "transfer" && e.customKey !== INTERNAL_CHARGE_KEY &&
      e.customKey !== BANK_TRANSFER_MANUAL_KEY &&
      e.row !== 136 && groupInMoneyTab(e.group) &&
      (!(state.moneySearch || "").trim() ||
       String(e.sub || "").toLowerCase().includes(
         state.moneySearch.trim().toLowerCase())))
      .sort((a, b) => (b.date || 0) - (a.date || 0));
    if (!list.length) return "";
    return `<div class="group-title">${MONEY_TYPES[type]}</div>` +
      list.map(entryHtml).join("");
  }).join("");

  const monthsList = availableMoneyMonths();
  const kindLabel = s.plan
    ? (s.plan.kind === "forecast" || isFutureMonth(ym) ? "🔮 Forecast"
       : ym === currentMonthKey() ? "📍 Current" : "🗂️ History")
    : (isFutureMonth(ym) ? "🔮 Forecast" : "📍 Current");
  const living = /single/i.test(s.plan?.livingWith || "")
    ? "single" : "family";
  const livingToggle = isFutureMonth(ym) && s.plan ? `
    <div class="living-toggle" role="group" aria-label="Single or Family">
      <button type="button" data-living="single"
        class="${living === "single" ? "active" : ""}">👤 Single</button>
      <button type="button" data-living="family"
        class="${living === "family" ? "active" : ""}">👨‍👩‍👧 Family</button>
    </div>` : "";
  const acctOptions = (selected, list = accts) => list.map((a) =>
    `<option value="${esc(a.id)}" ${a.id === selected ? "selected" : ""}>${
      a.emoji || "🏦"} ${esc(a.name)} (${esc(a.currency)})</option>`).join("");

  return `<div class="money-sheet">
    <div class="money-sticky">
      <div class="money-month-nav">
        <button type="button" class="month-arrow" data-money-month="-1"
          aria-label="Previous month">‹</button>
        ${monthPickerHtml("money", monthsList, ym, planLabel)}
        <button type="button" class="month-arrow" data-money-month="1"
          aria-label="Next month">›</button>
        
        ${isCurrent ? "" : `<button type="button" class="month-today"
          data-money-month="0"
          title="Back to current month">📍 Now</button>`}
        <button type="button" class="btn btn-small btn-ghost money-icon-btn"
          data-money-undo ${undoStack.length ? "" : "disabled"}
          title="Undo last change (Ctrl+Z)${undoStack.length
            ? ": " + esc(undoStack[undoStack.length - 1].label) : ""}"
          aria-label="Undo">↩</button>
        <button type="button" class="btn btn-small btn-ghost money-icon-btn"
          data-money-redo ${redoStack.length ? "" : "disabled"}
          title="Redo (Ctrl+Shift+Z)" aria-label="Redo">↪</button>
        ${(() => { const fi=monthFreezeInfo(ym);
          return fi.frozen
            ? `<button type="button" class="btn btn-small freeze-month-btn" data-month-freeze="unfreeze" title="Unfreeze ${esc(planLabel(ym))}">🔓 Unfreeze</button>`
            : ym<=currentMonthKey()
              ? `<button type="button" class="btn btn-small btn-primary freeze-month-btn" data-month-freeze="confirm" title="Confirm &amp; freeze ${esc(planLabel(ym))}">✓ Freeze</button>`
              : ""; })()}
      </div>
      ${endBalanceHeroHtml(ym, s)}
      ${moneyTallyTopHtml()}
      <div class="money-freeze" aria-label="Money search and categories">
        <div class="money-searchbar">
          <span class="money-search-icon" aria-hidden="true">🔎</span>
          <input id="money-search" autocomplete="off"
            value="${esc(state.moneySearch)}"
            placeholder="🔎 Search"
            aria-label="Search Money items and quick-add">
          ${state.moneySearch ? `<button type="button"
            class="money-search-clear" data-clear-money-search
            aria-label="Clear search">✕</button>` : ""}
        </div>
        ${moneyCatTabsHtml(ym, s, "tabs")}
        ${moneySearchResultsHtml(ym, s)}
      </div>
    </div>
    <div class="money-actions">
      <button type="button" class="btn btn-small"
        data-new-item="daily-living"
        >＋ New</button>
      <button type="button" class="btn btn-small"
        data-add-forecast
        >＋ Month</button>
      <button type="button" class="btn btn-small btn-ghost"
        data-open-templates title="Single / Family Template">🧩 Template</button>
      <button type="button" class="btn btn-small ${state.showMoneyMore ? "" : "btn-ghost"}"
        data-money-more aria-expanded="${state.showMoneyMore}">⚙️ More</button>
      ${s.plan && isFutureMonth(ym) ? `<button type="button" class="btn btn-small btn-ghost" data-delete-forecast="${esc(ym)}">🗑️ Month</button>` : ""}
    </div>
    ${(() => { const fi=monthFreezeInfo(ym); const adj=s.adjustment||{};
      return `<div class="card freeze-bar money-freeze-bar">${fi.frozen
        ? `🔒 Frozen`
        : ym<=currentMonthKey() ? `Adjustment ${mnySigned(adj.carry||0)} ${adj.pending?"⏳":"✓"}`
        : `🔮 Forecast`}</div>`; })()}
    ${livingToggle}
    ${moneySummaryCardHtml(ym, s)}
    ${forecastStripHtml(ym)}
    ${state.showMoneyMore ? `<div class="card form-grid money-more">
      <div class="section-label" style="margin:0">⚙️ More</div>
      <div class="form-row">
        <label class="btn btn-small" style="text-align:center">📥 Import
          <input id="budget-import-file" type="file" accept=".json,application/json" hidden></label>
        <label class="btn btn-small" style="text-align:center">↺ Template
          <input id="template-import-file" type="file" accept=".json,application/json" hidden></label>
        <button type="button" class="btn btn-small" data-add-forecast>
          ＋ Month (${esc(monthLabel(nextForecastMonthKey()))})</button>
      </div>
      ${s.plan && isFutureMonth(ym) ? `<button type="button"
        class="btn btn-small btn-ghost" data-delete-forecast="${esc(ym)}">
        🗑️ Delete month</button>` : ""}
      ${moneyExtrasHtml(ym, s)}
      <button type="button" class="btn btn-primary btn-block"
        data-new-item="daily-living">＋ New</button>
      
    </div>` : ""}
    <button type="button" class="btn btn-primary btn-block add-entry-toggle"
      data-toggle-add-entry aria-expanded="${state.showAddEntry}">
      ${state.showAddEntry ? "− Close" : "＋ Add entry"}</button>
    ${state.showAddEntry ? `<form id="money-form" class="card form-grid">
      <label class="field">Item
        <input id="money-entry-search" autocomplete="off"
          placeholder="Search"></label>
      <div id="money-entry-suggest"></div>
      <div class="form-row">
        <label class="field">Type
          <select id="money-type">${Object.entries(MONEY_TYPES).filter(([v]) => v !== "transfer").map(([v, l]) =>
            `<option value="${v}" ${f.type === v ? "selected" : ""}>${l}</option>`
          ).join("")}</select></label>
        ${f.type === "transfer" ? `
        <label class="field">${f.toAccount === "sl-bank"
            ? "From" : "From"}
          <select id="money-from">${acctOptions(f.fromAccount, fromOptions)}</select></label>`
        : `<label class="field">Category
          <select id="money-group">${groups.map((g) =>
            `<option value="${esc(g.key)}" ${f.group === g.key ? "selected" : ""}>${
              g.emoji} ${esc(g.name)}</option>`).join("")}</select></label>`}
      </div>
      ${f.type === "transfer" ? `
      <label class="field">${f.fromAccount === "sl-bank"
          ? "To" : "To"}
        <select id="money-to">${acctOptions(f.toAccount, toOptions)}</select></label>`
      : `<label class="field">Item
        <select id="money-sub">${groupSubs.map((sub) =>
          `<option value="${esc(sub)}" ${f.sub === sub ? "selected" : ""}>${
            esc(f.type === "loan" ? sub
              : moneyDisplayName(sub, { row: SUB_ROW[sub] || null }))
            }</option>`).join("")}</select></label>`}
      ${f.type === "loan" ? `<label class="field">Direction
        <select id="money-direction">
          <option value="paid" ${f.direction === "paid" ? "selected" : ""}>
            Paid</option>
          <option value="borrowed" ${f.direction === "borrowed" ? "selected" : ""}>
            Borrowed</option>
        </select></label>` : ""}
      <div class="form-row">
        <label class="field">Amount${f.type === "transfer"
            ? ` sent (${esc(fromAcct?.currency || "")})` : ""}
          <input id="money-amount" type="text" data-amount-input
                 inputmode="decimal" required placeholder="0.00"></label>
        ${f.type !== "transfer" ? `<label class="field">Currency
          <select id="money-currency"><option value="SAR">SAR</option><option value="LKR">LKR</option></select></label>
        <label class="field">Rate (1 SAR = ? LKR)
          <input id="money-rate" type="text" data-amount-input inputmode="decimal" value="${slRate()}"></label>` : ""}
        <label class="field">Date
          <input id="money-date" type="date" value="${todayStr}"></label>
      </div>
      ${f.type === "transfer" && crossCurrency ? `<div class="form-row">
        <label class="field">Rate (1 SAR = ? LKR)
          <input id="money-rate" type="text" data-amount-input
                 inputmode="decimal" value="${slRate()}"
                 aria-label="Exchange rate, LKR per 1 SAR"></label>
        <label class="field">${toAcct.id === "sl-bank"
            ? "SL Bank Charge" : "Bank charges"} (${esc(fromAcct.currency)})
          <input id="money-charges" type="text" data-amount-input
                 inputmode="decimal" placeholder="0.00"></label>
      </div>
      <p class="hint" id="transfer-preview" style="margin:0">${toAcct.id === "sl-bank"
        ? `1 SAR = ${slRate()} LKR`
        : `1 SAR = ${slRate()} LKR`}</p>` : ""}
      ${f.type === "transfer" && !crossCurrency ? `<label class="field">
        Bank charges (${esc(fromAcct.currency)})
        
        <input id="money-charges" type="text" data-amount-input
               inputmode="decimal" placeholder="0.00"></label>` : ""}
      <label class="field">Note
        <input id="money-note" autocomplete="off" placeholder="e.g. June rent"></label>
      <button class="btn btn-primary btn-block" type="submit">${
        f.type === "transfer" ? "🔁 Transfer" : "Add entry"}</button>
    </form>` : ""}
    ${typeSections ? `<div class="section-label">Entries</div>
      ${typeSections}` : ""}
    <div class="section-label">Budget / Actual</div>
    ${moneyCatTabsHtml(ym, s, "summary")}
    ${budgetVsActualHtml(ym, s)}</div>`;
}

async function addMoneyEntry({ type, group, sub, direction, amount, date,
                               note, fromAccount, toAccount, rate, charges, currency }) {
  if (!guardMonthOpen(monthKeyOf(Number(date)||Date.now()))) return null;
  const cur = currency === "LKR" && type !== "transfer" ? "LKR" : "SAR";
  const useRate = Number(rate)>0 ? Number(rate) : slRate();
  const amt = cur === "LKR" ? lkrToSar(amount, useRate)
    : Math.round((Number(amount) || 0) * 100) / 100;
  if (!(amt > 0) || !MONEY_TYPES[type]) return null;
  if (type === "transfer") {
    const from = accountById(fromAccount), to = accountById(toAccount);
    const derived = transferDerived(fromAccount, toAccount,
      amount, rate, charges);
    if (!from || !to || !derived) return null;
    const { doc: savedTransfer } = createDocOptimistic("money", {
      type, group: "transfer", ...derived, direction: "",
      fromAccount: from.id, toAccount: to.id,
      date: Number(date) || Date.now(),
      note: String(note || "").trim(),
      addedBy: state.user ? state.user.username : "",
      createdAt: Date.now() });
    if (savedTransfer?.id) pushUndoEntry(
      `Transfer ${from.name} \u2192 ${to.name} ${money(derived.amount)}`,
      { docs: { money: { [savedTransfer.id]: null } } });
    return savedTransfer;
  }
  const entry = {
    type, group, sub,
    direction: type === "loan" ? (direction === "borrowed" ? "borrowed" : "paid") : "",
    amount: amt, amountSar: amt, currency: cur,
    amountOriginal: round2(amount), rateUsed: cur==="LKR"?useRate:null,
    date: Number(date) || Date.now(),
    note: String(note || "").trim(),
    addedBy: state.user ? state.user.username : "",
    createdAt: Date.now()
  };
  if (/^internal bank charge$/i.test(sub || ""))
    entry.customKey = INTERNAL_CHARGE_KEY;
  if (/^bank transfer \(manual\)$/i.test(sub || "")) {
    entry.customKey = BANK_TRANSFER_MANUAL_KEY;
    entry.group = "transfer";
    entry.manualBankTransfer = true;
  }
  if (/^sl bank charge$/i.test(sub || "") || /^bank charges$/i.test(sub || ""))
    return manualTransferDeltaEntry(monthKeyOf(Number(date) || Date.now()),
      136, amt, note);
  if (!moneyGroupByKey(group)) return null;
  const { doc: savedEntry } = createDocOptimistic("money", entry);
  if (savedEntry?.id) pushUndoEntry(
    `${type === "transfer" ? "Transfer" : "Money entry"} — ${sub} ${money(amt)}`,
    { docs: { money: { [savedEntry.id]: null } } });
  return savedEntry;
}

async function setAdjustmentOverride(ym, carry) {
  if (!guardMonthOpen(ym)) return;
  if (undoTxnDepth === 0 && !applyingUndo)
    return withMoneyUndo("Budget Adjustment edit (" + planLabel(ym) + ")",
      { plans: [ym] }, () => setAdjustmentOverride(ym, carry));
  let plan = state.monthPlans[ym];
  if (!plan) {
    plan = { month: ym, label: planLabel(ym),
             kind: ym > currentMonthKey() ? "forecast" : "current",
             lines: [], autoFood: true };
    state.monthPlans[ym] = plan;
  }
  if (carry == null) delete plan.adjustmentOverride;
  else plan.adjustmentOverride = {
    carry: Math.round(Number(carry) * 100) / 100, setAt: Date.now() };
  plan.edited = true;
  await saveMonthPlan(ym);
  toast(carry == null ? "Budget Adjustment back to auto ✓"
    : "Budget Adjustment updated ✓ ⏳ pending");
}
function bindMoney() {

  // v64: tap a ledger record to open its inline edit bar (only
  // one open at a time); tap again to close. No bar until tapped.
  // v65 ledger scope: this month | ALL entries (nothing hidden).
  $$("[data-ledger-scope]").forEach((b) => b.onclick = () => {
    state.ledgerShowAll = b.dataset.ledgerScope === "all";
    render();
  });
  // v65 manual ledger entry edit (amount/date/note, auto-save).
  $$("[data-manual-ledger-field]").forEach((el) => {
    el.addEventListener("change", async () => {
      const rowEl = el.closest("[data-manual-ledger-row]");
      const e = state.money.find(
        (x) => x.id === rowEl?.dataset.manualLedgerRow);
      if (!e) { render(); return; }
      const get = (n) => rowEl.querySelector(
        `[data-manual-ledger-field="${n}"]`)?.value;
      const amount = parseAmountInput(get("amount"));
      const dateVal = get("date");
      const newDate = dateVal
        ? new Date(dateVal + "T12:00:00").getTime() : e.date;
      if (!Number.isFinite(amount) || !Number.isFinite(newDate)) {
        toast("Enter a valid amount and date"); render(); return;
      }
      if (Number(e.date) > 0 &&
          !guardMonthOpen(monthKeyOf(e.date))) { render(); return; }
      if (!guardMonthOpen(monthKeyOf(newDate))) { render(); return; }
      const patch = { amount: round2(amount),
        amountSar: round2(amount), amountOriginal: round2(amount),
        date: newDate, note: String(get("note") || "").trim() };
      const before = captureUndoPatch({ docs: { money: [e.id] } });
      Object.assign(e, patch);
      pushUndoEntry("Manual ledger entry edit", before);
      render();
      try { await updateDocById("money", e.id, patch); }
      catch (err) { console.error(err);
        toast("Saved on this phone — will sync when online"); }
      toast("✓ Ledger entry saved — Money updated");
    });
  });
  $$("[data-transfer-toggle]").forEach((el) => {
    const toggle = () => {
      const id = el.dataset.transferToggle;
      state.expandedTransferId =
        state.expandedTransferId === id ? null : id;
      render();
    };
    el.onclick = toggle;
    el.onkeydown = (ev) => {
      if (ev.key === "Enter" || ev.key === " ") {
        ev.preventDefault(); toggle();
      }
    };
  });
  // v56 Bank ledger edit: same entry Money manual transfer
  // created — editing here updates Money rows + accounts.
  $$("[data-transfer-field]").forEach((el) => {
    el.addEventListener("change", async () => {
      const rowEl = el.closest("[data-transfer-row]");
      const e = state.money.find((x) => x.id === rowEl?.dataset.transferRow);
      if (!e || (Number(e.date) > 0 &&
          !guardMonthOpen(monthKeyOf(e.date)))) { render(); return; }
      const get = (n) => rowEl.querySelector(`[data-transfer-field="${n}"]`)?.value;
      const fromId = get("fromAccount") || null;
      const toId = get("toAccount") || "sl-bank";
      const amount = parseAmountInput(get("amount"));
      const rate = parseAmountInput(get("rate"));
      const charges = parseAmountInput(get("charges")) || 0;
      const dateVal = get("date");
      const newDate = dateVal
        ? new Date(dateVal + "T12:00:00").getTime() : e.date;
      if (!Number.isFinite(newDate) ||
          !guardMonthOpen(monthKeyOf(newDate))) { render(); return; }
      if (!Number.isFinite(amount) || amount < 0) { toast("Enter a valid amount"); render(); return; }
      let patch;
      if (fromId && amount > 0) {
        const derived = transferDerived(fromId, toId, amount, rate, charges);
        if (!derived) { toast("Check From / To accounts and rate"); render(); return; }
        patch = { ...derived, fromAccount: fromId, toAccount: toId,
                  pendingAccountLink: false };
      } else if (fromId && amount === 0) {
        // Charge-only: deduct charges from From, no credit.
        patch = { amount: 0, receivedAmount: 0, sarSent: 0,
          lkrReceived: 0, rate: rate || slRate(), charges,
          chargesSar: charges, chargesCurrency: "SAR",
          fromAccount: fromId, toAccount: toId,
          pendingAccountLink: false, sub: "SL Bank Charge" };
      } else {
        const r = rate > 0 ? rate : slRate();
        patch = { amount, receivedAmount: round2(amount * r),
          sarSent: amount, lkrReceived: round2(amount * r), rate: r,
          charges, chargesSar: charges, chargesCurrency: "SAR",
          fromAccount: null, toAccount: "sl-bank",
          pendingAccountLink: true };
      }
      patch.date = newDate;
      const before = captureUndoPatch({ docs: { money: [e.id] } });
      // Optimistic local update so balances move immediately.
      Object.assign(e, patch);
      pushUndoEntry("Transfer edit — Money + Bank updated", before);
      render();
      try { await updateDocById("money", e.id, patch); }
      catch (err) { console.error(err); toast("Saved on this phone — will sync when online"); }
      toast(patch.pendingAccountLink
        ? "Saved — select From account to adjust balances"
        : "✓ Transfer linked — accounts + Money updated");
    });
  });
  $$("[data-del-transfer]").forEach((b) => b.onclick = async () => {
    const e = state.money.find((x) => x.id === b.dataset.delTransfer);
    if (!e || (Number(e.date) > 0 &&
        !guardMonthOpen(monthKeyOf(e.date)))) return;
    if (!await confirmDialog("Delete this transfer/charge? Money rows and bank balances reverse. ↩ Undo restores.", "Delete")) return;
    const before = captureUndoPatch({ docs: { money: [e.id] } });
    state.money = state.money.filter((x) => x.id !== e.id);
    if (state.expandedTransferId === e.id) state.expandedTransferId = null;
    pushUndoEntry("Delete transfer — Money + Bank reversed", before);
    render();
    try { await deleteDocById("money", e.id); } catch (err) { console.error(err); }
  });
  // v63 Bank Transfer (Manual) in Money (＋ / tap the line):
  // plain manual expense form + records. Linked ＋ opens the
  // Bank Record Transfer form instead — separate forms.
  $$("[data-bank-transfer-add]").forEach((b) => b.onclick = (ev) => {
    if (ev.target.closest("[data-bt-manual-budget]")) return;
    const ym = b.dataset.bankTransferAdd;
    if (state.bankTransferOpenYm === ym &&
        b.classList.contains("bank-transfer-plus")) {
      state.bankTransferOpenYm = null; render(); return;
    }
    openBankTransferManual(ym);
  });
  $$("[data-bank-transfer-linked-add]").forEach((b) =>
    b.onclick = () => openBankTransferLinked(
      b.dataset.bankTransferLinkedAdd));
  $$("[data-bank-transfer-close]").forEach((b) => b.onclick = () => {
    state.bankTransferOpenYm = null; render();
  });
  $$("[data-bt-manual-budget]").forEach((el) => {
    el.classList.add("inline-editable");
    el.onclick = (ev) => {
      ev.stopPropagation();
      const ym = el.dataset.btManualBudget;
      if (!guardMonthOpen(ym)) return;
      const cur = moneySummary(ym).bankTransferManual.budget;
      openInlineEditor(el, cur, "signed", async (raw) => {
        const value = raw === "" ? 0 : parseAmountInput(raw);
        if (!Number.isFinite(value)) {
          toast("Please enter a valid amount"); return;
        }
        await setBankTransferManualBudget(ym, value);
        toast("✓ Bank Transfer (Manual) budget saved");
        render();
      });
    };
  });
  $$("[data-bt-manual-amt]").forEach((el) => {
    el.addEventListener("change", async () => {
      const e = state.money.find((x) => x.id === el.dataset.btManualAmt);
      if (!e || !guardMonthOpen(monthKeyOf(e.date))) { render(); return; }
      const value = parseAmountInput(el.value);
      if (!Number.isFinite(value)) {
        toast("Please enter a valid amount"); render(); return;
      }
      const before = captureUndoPatch({ docs: { money: [e.id] } });
      const patch = { amount: round2(value),
        amountSar: round2(value), amountOriginal: round2(value) };
      Object.assign(e, patch);
      pushUndoEntry("Bank Transfer (Manual) edit", before);
      render();
      try { await updateDocById("money", e.id, patch); }
      catch (err) { console.error(err);
        toast("Saved on this phone — will sync when online"); }
    });
  });
  const btForm = $("#bank-transfer-form");
  if (btForm) {
    const btSync = () => {
      const ym = state.bankTransferOpenYm ||
        state.moneyMonth || currentMonthKey();
      if (!state.bankTransferDraft ||
          state.bankTransferDraft.ym !== ym)
        state.bankTransferDraft = { ym, amount: "",
          date: bankTransferDefaultDate(ym), note: "" };
      const d = state.bankTransferDraft;
      d.amount = $("#bank-transfer-amount")?.value ?? d.amount;
      d.date = $("#bank-transfer-date")?.value || d.date;
      d.note = $("#bank-transfer-note")?.value ?? d.note;
      return d;
    };
    btForm.addEventListener("input", btSync);
    btForm.addEventListener("submit", (event) => {
      event.preventDefault();
      const d = btSync();
      const amount = parseAmountInput(d.amount);
      if (!Number.isFinite(amount) || !amount) {
        toast("Please enter the manual amount"); return;
      }
      const date = d.date
        ? new Date(d.date + "T12:00:00").getTime() : Date.now();
      const saved = addBankTransferManualEntry({
        ym: monthKeyOf(date), amount, date, note: d.note });
      if (!saved) return;
      const ym = monthKeyOf(date);
      state.moneyMonth = ym === currentMonthKey() ? null : ym;
      state.bankTransferOpenYm = ym;
      state.bankTransferDraft = { ym, amount: "",
        date: d.date, note: "" };
      toast("✓ Bank Transfer (Manual) expense recorded in Money");
      render();
    });
  }
  $$("[data-goto-loan]").forEach((b) => b.onclick = () => {
    const ym = state.moneyMonth || currentMonthKey();
    state.loanMonth = ym === currentMonthKey() ? null : ym;
    state.section = "loan"; render();
  });
  $$("[data-goto-bank]").forEach((b) => b.onclick = () => {
    state.section = "bank"; render();
  });
  $$("[data-sl-rate]").forEach((el) => {
    el.addEventListener("change", () => setSlRate(parseAmountInput(el.value)));
    el.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); el.blur(); } });
  });
  $$("[data-edit-adjustment]").forEach((el) => {
    el.classList.add("inline-editable");
    el.onclick = (e) => {
      e.stopPropagation();
      const ym = el.dataset.editAdjustment;
      const cur = moneySummary(ym).adjustment.carry;
      openInlineEditor(el, cur, "signed", async (raw) => {
        const value = raw === "" ? null : parseAmountInput(raw);
        if (value !== null && !Number.isFinite(value)) {
          toast("Please enter a valid amount (+ saving, − overrun)");
          return;
        }
        await setAdjustmentOverride(ym, value);
      });
    };
  });
  $$("[data-reset-adjustment]").forEach((b) => b.onclick = async () => {
    try { await setAdjustmentOverride(b.dataset.resetAdjustment, null); }
    catch (err) { console.error(err); toast("Could not reset."); }
  });
  const ymNow = state.moneyMonth || currentMonthKey();
  const chipsEl = $("#forecast-chips");
  if (chipsEl) {
    chipsEl.scrollTop = forecastScrollTop;
    chipsEl.addEventListener("scroll",
      () => { forecastScrollTop = chipsEl.scrollTop; },
      { passive: true });
    // Mouse drag-to-scroll: generic bindDragScroll() below.
  }
  $$("[data-forecast-scroll]").forEach((b) => b.onclick = () => {
    const el = $("#forecast-chips");
    if (el) el.scrollBy({ top: Number(b.dataset.forecastScroll) * 112,
                           behavior: "smooth" });
  });
  $$("[data-forecast-list]").forEach((b) => b.onclick = () => {
    state.showForecastList = !state.showForecastList; render();
  });
  $$("[data-end-balance-month]").forEach((b) => b.onclick = () =>
    openExpenseWindow(b.dataset.endBalanceMonth));
  bindExpenseWindowChrome();
  $$("[data-money-more]").forEach((b) => b.onclick = () => {
    state.showMoneyMore = !state.showMoneyMore; render();
  });
  $$("[data-open-templates]").forEach((b) => b.onclick = () =>
    openTemplatePopup(ymNow));
  bindTemplatePopupChrome();
  $$("[data-toggle-add-entry]").forEach((b) => b.onclick = () => {
    state.showAddEntry = !state.showAddEntry; render();
  });
  $$("[data-new-transfer]").forEach((b) => b.onclick = () => {
    state.moneyForm.type = "transfer";
    state.showAddEntry = true; render();
    $("#money-amount")?.focus();
  });
  $$("[data-account-name]").forEach((el) => {
    el.classList.add("plain-text-edit");
    el.onclick = () => {
      const acct = accountById(el.dataset.accountName);
      if (!acct) return;
      openInlineEditor(el, acct.name, "text", async (raw) => {
        await renameAccount(acct.id, raw);
      });
    };
  });
  $$("[data-del-account]").forEach((b) => b.onclick = (ev) => {
    ev.stopPropagation();
    deleteAccount(b.dataset.delAccount);
  });
  $$("[data-account-bal]").forEach((el) => {
    el.classList.add("plain-text-edit");
    el.onclick = () => {
      const acct = accountById(el.dataset.accountBal);
      openInlineEditor(el,
        acct.hasAnchor ? accountBalance(acct) : "",
        "signed", async (raw) => {
        const value = raw === "" ? 0 : parseAmountInput(raw);
        if (!Number.isFinite(value)) {
          toast("Please enter a valid balance"); return;
        }
        await setAccountBalance(acct.id, value);
      });
    };
  });
  $$("[data-living]").forEach((b) => b.onclick = async () => {
    const which = b.dataset.living;
    if (!isFutureMonth(ymNow)) return;
    if (await confirmDialog(
      `Set ${planLabel(ymNow)} to ${which.toUpperCase()} and apply ` +
      `that template to its budget?`, "Apply")) {
      try { await applyTemplate(ymNow, which); }
      catch (e) { console.error(e); toast("Could not apply template."); }
    }
  });
  $$("[data-money-month]").forEach((b) => b.onclick = () => {
    const delta = Number(b.dataset.moneyMonth);
    if (delta === 0) { state.moneyMonth = null; render(); return; }
    const list = availableMoneyMonths();
    const idx = list.indexOf(ymNow);
    const target = list[idx + delta];
    if (target) {
      state.moneyMonth = target === currentMonthKey() ? null : target;
    } else if (/^\d{4}-\d{2}$/.test(ymNow)) {
      state.moneyMonth = shiftMonth(ymNow, delta);
      if (state.moneyMonth === currentMonthKey()) state.moneyMonth = null;
    }
    render();
  });
  const importInput = $("#budget-import-file");
  if (importInput) importInput.onchange = async () => {
    const file = importInput.files && importInput.files[0];
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      if (!data || data.format !== "our-family-basket-budget-import" ||
          !Array.isArray(data.months)) {
        toast("That is not a budget import file"); return;
      }
      const first = data.months[0], last = data.months[data.months.length - 1];
      const lines = data.months.reduce((t, m) => t + (m.lines || []).length, 0);
      const ok = await confirmDialog(
        `Import ${data.months.length} months (${first.label || first.month} → ` +
        `${last.label || last.month}), ${lines} budget/actual lines? ` +
        `Existing plan months with the same month will be replaced. ` +
        `↩ Undo available.`,
        "Import");
      if (!ok) return;
      const n = await importBudgetData(data);
      toast(`Imported ${n} months ✓ History, current & forecast are in.`);
      render();
    } catch (err) {
      console.error(err);
      toast("Import failed — check the file / Firestore rules.");
    }
  };
  const tplImportInput = $("#template-import-file");
  if (tplImportInput) tplImportInput.onchange = async () => {
    const file = tplImportInput.files && tplImportInput.files[0];
    tplImportInput.value = "";
    await handleTemplateResetFile(file);
  };
  const acctImportInput = $("#accounts-import-file");
  if (acctImportInput) acctImportInput.onchange = async () => {
    const file = acctImportInput.files && acctImportInput.files[0];
    acctImportInput.value = "";
    await handleAccountsResetFile(file);
  };
  $$("[data-accounts-reset-file]").forEach((input) => {
    input.onchange = async () => {
      const file = input.files && input.files[0];
      input.value = "";
      await handleAccountsResetFile(file);
    };
  });
  $$("[data-add-forecast]").forEach((b) => b.onclick = async () => {
    try { await addForecastMonth(); }
    catch (err) { console.error(err); toast("Could not add forecast month."); }
  });
  // Confirm & Freeze handled by document delegation (v49).
  $$("[data-delete-forecast-amount]").forEach((b)=>b.onclick=async()=>{
    const [ym,row,customKey,name]=b.dataset.deleteForecastAmount.split("|");
    if(!guardMonthOpen(ym))return;
    if(!await confirmDialog(`Delete forecast amount for ${name} in ${planLabel(ym)}? Budget and actual become 0.`,"Delete"))return;
    await withMoneyUndo("Delete forecast amount "+name,{plans:[ym]},async()=>{
      const plan=state.monthPlans[ym]; if(!plan)return;
      for(const l of plan.lines||[]) if((row&&l.row===Number(row))||(customKey&&customLineKey(l)===customKey)){l.budget=0;l.actual=0;}
      plan.edited=true;
  // v49: show frozen/open IMMEDIATELY (optimistic) — waiting for
  // the Firestore ack made Confirm & Freeze look not working.
  render();
  const planSave = saveMonthPlan(ym).catch((e)=>{
    console.error(e); toast("Freeze saved on this phone — will sync when online"); });
    }); toast("Forecast amount deleted — ↩ Undo recalls it"); render();
  });
  $$("[data-delete-forecast]").forEach((b) => b.onclick = async () => {
    const ym = b.dataset.deleteForecast;
    if (await confirmDialog(`Delete forecast month ${planLabel(ym)}?`, "Delete")) {
      await deleteMonthPlan(ym);
      state.moneyMonth = null;
      toast("Forecast month deleted");
      render();
    }
  });
  $$("[data-plan-inline]").forEach((el) => {
    el.classList.add("inline-editable");
    el.title = "Tap to edit";
    el.onclick = (e) => {
      e.stopPropagation();
      const [ym, group, sub, type, groupName, field] =
        el.dataset.planInline.split("|");
      const line = planLine(ym, group, sub);
      const current = line ? (Number(line[field]) || 0)
        : field === "budget"
          ? (Number(state.budgets[budgetKey(group, sub)]) || 0) : 0;
      openInlineEditor(el, current, "signed", async (raw) => {
        const value = raw === "" ? 0 : parseAmountInput(raw);
        if (!Number.isFinite(value)) { toast("Please enter a valid amount"); return; }
        await setPlanLineAmount(ym, group, sub, type, groupName, field, value);
        toast("Saved ✓");
      });
    };
  });
  $$("[data-plan-row]").forEach((el) => {
    el.classList.add("inline-editable");
    el.onclick = (e) => {
      e.stopPropagation();
      const [ym, rowStr, field] = el.dataset.planRow.split("|");
      const row = Number(rowStr);
      const current = moneySummary(ym).comp[row]?.[field] || 0;
      openInlineEditor(el, current, "signed", async (raw) => {
        const value = raw === "" ? 0 : parseAmountInput(raw);
        if (!Number.isFinite(value)) {
          toast("Please enter a valid amount"); return;
        }
        await setPlanRowAmount(ym, row, field, value);
        toast("Saved ✓ totals & balances updated");
      });
    };
  });
  $$("[data-money-cat]").forEach((b) => b.onclick = () => {
    state.moneyCatTab = b.dataset.moneyCat;
    try { sessionStorage.setItem("fgMoneyCatTab", state.moneyCatTab); }
    catch (e) {}
    render();
  });
  $$("[data-clear-money-search]").forEach((b) => b.onclick = () => {
    state.moneySearch = ""; render();
    $("#money-search")?.focus();
  });
  const searchEl = $("#money-search");
  if (searchEl) searchEl.addEventListener("input", () => {
    state.moneySearch = searchEl.value; // optimistic local state
    // Debounce: fast typing must not re-render per keystroke.
    clearTimeout(searchEl._debounce);
    searchEl._debounce = setTimeout(() => {
      const pos = $("#money-search")?.selectionStart;
      render({ force: true });
      const again = $("#money-search");
      if (again && document.activeElement !== again) {
        again.dataset.restoringFocus = "1";
        again.focus({ preventScroll: true });
        delete again.dataset.restoringFocus;
        if (pos != null) again.setSelectionRange(pos, pos);
      }
    }, 220);
  });
  // ⚡ Quick-add from search: ＋ Add on top / Set total, with
  // per-item entry log. Draft survives snapshot re-renders.
  $$("[data-quick-open]").forEach((el) => {
    el.onclick = (e) => {
      e.stopPropagation();
      const key = el.dataset.quickOpen;
      state.moneyQuickOpen = state.moneyQuickOpen === key ? null : key;
      render();
      if (state.moneyQuickOpen)
        setTimeout(() => $(".direct-quick-panel .quick-amount")?.focus(), 60);
    };
    el.onkeydown = (e) => {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); el.click(); }
    };
  });
  $$("[data-quick-close]").forEach((b) => b.onclick = () => {
    state.moneyQuickOpen = null; render();
  });
  $$("[data-summary-toggle]").forEach((b) => b.onclick = () => {
    state.moneySummaryOpen = !state.moneySummaryOpen; render();
  });
  $$("[data-quick-currency]").forEach((b) => b.onclick = () => {
    state.moneyQuickCurrency = b.dataset.quickCurrency; render();
    ($(".direct-quick-panel .quick-amount") || $(".quick-amount"))?.focus();
  });
  $$("[data-quick-mode]").forEach((b) => b.onclick = () => {
    state.moneyQuickMode = b.dataset.quickMode; render();
    ($(".direct-quick-panel .quick-amount") || $(".quick-amount"))?.focus();
  });
  $$("[data-quick-log]").forEach((b) => b.onclick = () => {
    state.moneyQuickLog = state.moneyQuickLog === b.dataset.quickLog
      ? null : b.dataset.quickLog;
    render();
  });
  $$("[data-quick-form]").forEach((formEl) => {
    const syncDraft = () => {
      state.moneyQuickDraft = { key: formEl.dataset.quickForm,
        amount: formEl.querySelector(".quick-amount")?.value || "",
        rate: formEl.querySelector(".quick-rate-input")?.value || "",
        note: formEl.querySelector(".quick-note")?.value || "" };
    };
    formEl.addEventListener("input", syncDraft);
    formEl.addEventListener("submit", async (event) => {
      event.preventDefault();
      const amount = parseAmountInput(
        formEl.querySelector(".quick-amount")?.value);
      if (!Number.isFinite(amount)) {
        toast("Please enter the amount");
        formEl.querySelector(".quick-amount")?.focus();
        return;
      }
      try {
        await quickAddMoneyItem({
          ym: formEl.dataset.quickYm,
          name: formEl.dataset.quickName,
          group: formEl.dataset.quickGroup,
          type: formEl.dataset.quickType,
          row: Number(formEl.dataset.quickRow) || null,
          customKey: formEl.dataset.quickCustom || null,
          currentActual: Number(formEl.dataset.quickActual) || 0,
          amount, mode: state.moneyQuickMode,
          currency: state.moneyQuickCurrency,
          rate: parseAmountInput(formEl.querySelector(".quick-rate-input")?.value),
          note: formEl.querySelector(".quick-note")?.value || "" });
      } catch (err) {
        console.error(err);
        toast("Could not save — check connection / Firestore rules.");
      }
    });
  });
  const expJson = $("[data-export-json]");
  if (expJson) expJson.onclick = () => downloadBackupJson();
  const expCsv = $("[data-export-csv]");
  if (expCsv) expCsv.onclick = () => {
    const s = moneySummary(ymNow);
    const lines = (s.plan?.lines || []).filter((l) => l.row);
    const csv = ["Row,Item,Group,Budget,Actual,Bal"].concat(
      lines.map((l) => {
        const v = s.comp[l.row] || { budget: 0, actual: 0 };
        const q = (x) => '"' + String(x ?? "").replace(/"/g, '""') + '"';
        return [l.row, q(l.sub), q(l.groupName || l.group),
          v.budget.toFixed(2), v.actual.toFixed(2),
          (v.budget - v.actual).toFixed(2)].join(",");
      })).join("\n");
    downloadFile(`money-${ymNow}.csv`, csv, "text/csv");
    toast("CSV downloaded");
  };
  $$("[data-del-plan-line]").forEach((b) => b.onclick = async () => {
    const [ym, group, sub] = b.dataset.delPlanLine.split("|");
    if (!guardMonthOpen(ym)) return;
    const plan = state.monthPlans[ym];
    if (plan && await confirmDialog(
        `Remove “${sub}” from ${planLabel(ym)}? ` +
        "↩ Undo available.", "Remove")) {
      const before = captureUndoPatch({ plans: [ym] });
      plan.lines = plan.lines.filter((l) => !(l.group === group && l.sub === sub));
      await saveMonthPlan(ym);
      pushUndoEntry(`Remove item — ${sub} (${planLabel(ym)})`, before);
      toast("Item removed — ↩ Undo brings it back");
    }
  });
  // ↩ Undo / ↪ Redo / ＋ New item (also Ctrl+Z / Ctrl+Shift+Z)
  $$("[data-money-undo]").forEach((b) => b.onclick = () =>
    undoMoneyChange());
  $$("[data-money-redo]").forEach((b) => b.onclick = () =>
    redoMoneyChange());
  $$("[data-new-item]").forEach((b) => b.onclick = () =>
    openNewItemDraft(ymNow, b.dataset.newItem));
  $$("[data-close-new-item]").forEach((b) => b.onclick = async () => {
    await commitNewItemDraft(); // auto-save anything typed
    state.newItemDraft = null; render();
  });
  const draftForm = $("#new-item-form");
  if (draftForm && state.newItemDraft) {
    const d = state.newItemDraft;
    const syncDraft = () => {
      d.name = $("#new-item-name")?.value ?? d.name;
      d.budget = $("#new-item-budget")?.value ?? d.budget;
      d.actual = $("#new-item-actual")?.value ?? d.actual;
      d.future = !!$("#new-item-future")?.checked;
      d.rate = $("#new-item-rate")?.value ?? d.rate;
    };
    $$("[data-new-item-currency]", draftForm).forEach((b) =>
      b.onclick = () => { syncDraft();
        d.currency = b.dataset.newItemCurrency; render(); });
    const nameInput = $("#new-item-name"), sugBox = $("#new-item-suggest");
    const paintItemSuggest = () => {
      if (!sugBox || !nameInput) return;
      const q = nameInput.value.trim();
      const items = q ? rankSuggestions(moneyItemCatalogue(), q,
        (x) => (x.displayName || x.name) + " " + x.name, () => 0, 6) : [];
      sugBox.innerHTML = suggestHtml(items,
        (it) => `data-item-suggest="${esc(it.name)}" data-item-group="${esc(it.group)}"`,
        (it) => it.emoji + " " + (it.displayName || it.name), (it) => it.groupName);
      $$("[data-item-suggest]", sugBox).forEach((b) => b.onclick = () => {
        nameInput.value = b.dataset.itemSuggest;
        const sel = $("#new-item-group");
        if (sel) sel.value = b.dataset.itemGroup;
        d.group = b.dataset.itemGroup;
        syncDraft(); sugBox.innerHTML = "";
        $("#new-item-budget")?.focus();
        $("#new-item-budget")?.select?.();
      });
    };
    if (nameInput) {
      nameInput.addEventListener("input", paintItemSuggest);
      nameInput.addEventListener("keydown", (e) => {
        if (e.key !== "Enter") return;
        e.preventDefault();
        const first = sugBox?.querySelector("[data-item-suggest]");
        if (first && nameInput.value.trim().toLowerCase() !==
            first.dataset.itemSuggest.trim().toLowerCase()) first.click();
        else { $("#new-item-budget")?.focus(); $("#new-item-budget")?.select?.(); }
      });
    }
    // Enter in Actual = save + next item (same category).
    $("#new-item-actual")?.addEventListener("keydown", async (e) => {
      if (e.key !== "Enter") return;
      e.preventDefault(); syncDraft();
      if (!String(d.name || "").trim()) { nameInput?.focus(); return; }
      const group = d.group;
      if (await commitNewItemDraft()) {
        state.newItemDraft = null;
        openNewItemDraft(ymNow, group);
        toast("Saved ✓ next item");
      }
    });
    // Typing updates the draft silently (no re-render, no freeze);
    // blur / change / Enter auto-saves it as a real item.
    draftForm.addEventListener("input", syncDraft);
    draftForm.addEventListener("focusout", (e) => {
      // Moving inside the form (incl. tapping a suggestion) must
      // not auto-save a half-typed name first.
      if (e.relatedTarget && draftForm.contains(e.relatedTarget)) return;
      syncDraft(); commitNewItemDraft();
    });
    draftForm.addEventListener("change", (e) => {
      if (e.target.id === "new-item-group") {
        syncDraft();
        d.group = e.target.value;
        if (d.customId) commitNewItemDraft();
        render();
        setTimeout(() => $("#new-item-name")?.focus(), 60);
        return;
      }
      syncDraft(); commitNewItemDraft();
    });
    draftForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      syncDraft();
      if (!String(d.name || "").trim()) {
        toast("Please enter the item name");
        $("#new-item-name")?.focus();
        return;
      }
      await commitNewItemDraft();
      state.newItemDraft = null; render();
    });
  }
  // Custom item rows: tap name/amount to edit (auto-save on
  // blur/Enter via the inline editor), 🗑️ removes (undoable).
  $$("[data-custom-amt]").forEach((el) => {
    el.classList.add("inline-editable");
    el.onclick = (e) => {
      e.stopPropagation();
      const [ym, key, field] = el.dataset.customAmt.split("|");
      const line = findCustomLine(ym, key);
      if (!line) return;
      openInlineEditor(el,
        field === "actual" ? customActualTotal(ym, line)
                           : (line[field] ?? 0),
        "signed", async (raw) => {
        const value = raw === "" ? 0 : parseAmountInput(raw);
        if (!Number.isFinite(value)) {
          toast("Please enter a valid amount"); return;
        }
        await updateCustomLine(ym, key, field, value);
        toast("Saved ✓ auto-saved");
      });
    };
  });
  bindMoneyNameEdits();
  $$("[data-del-custom]").forEach((b) => b.onclick = () => {
    const [ym, key] = b.dataset.delCustom.split("|");
    deleteCustomLine(ym, key);
  });
  bindBudget(); // overall budget Edit button inside Money view

  const typeSel = $("#money-type"), groupSel = $("#money-group"),
        subSel = $("#money-sub"), dirSel = $("#money-direction"),
        fromSel = $("#money-from"), toSel = $("#money-to");
  if (fromSel) fromSel.onchange = () => {
    state.moneyForm.fromAccount = fromSel.value;
    if (fromSel.value === "sl-bank" &&
        state.moneyForm.toAccount === "sl-bank")
      state.moneyForm.toAccount = "sab";
    render();
  };
  if (toSel) toSel.onchange = () => {
    state.moneyForm.toAccount = toSel.value;
    if (toSel.value === "sl-bank" &&
        state.moneyForm.fromAccount === "sl-bank")
      state.moneyForm.fromAccount = "sab";
    render();
  };
  if (typeSel) typeSel.onchange = () => {
    state.moneyForm.type = typeSel.value;
    state.moneyForm.group = moneyGroups(typeSel.value)[0].key;
    state.moneyForm.sub = moneyGroups(typeSel.value)[0].subs[0];
    render();
  };
  if (groupSel) groupSel.onchange = () => {
    state.moneyForm.group = groupSel.value;
    const g = moneyGroupByKey(groupSel.value);
    state.moneyForm.sub = g ? g.subs[0] : "";
    render();
  };
  if (subSel) subSel.onchange = () => { state.moneyForm.sub = subSel.value; render(); };
  if (dirSel) dirSel.onchange = () => {
    state.moneyForm.direction = dirSel.value;
  };
  // Live transfer preview (v44): amount / rate / charges typed
  // in either direction (Saudi->SL or SL->Saudi) shows exactly
  // what each bank account will do before recording.
  const tpAmount = $("#money-amount"), tpRate = $("#money-rate"),
        tpCharges = $("#money-charges"), tpPreview = $("#transfer-preview");
  if (tpPreview && state.moneyForm.type === "transfer") {
    const updatePreview = () => {
      const from = accountById(state.moneyForm.fromAccount);
      const to = accountById(state.moneyForm.toAccount);
      const amt = parseAmountInput(tpAmount?.value || "") || 0;
      const rate = parseAmountInput(tpRate?.value || "") || slRate();
      const chg = parseAmountInput(tpCharges?.value || "") || 0;
      if (!from || !to || from.currency === to.currency) return;
      const derived = amt > 0
        ? transferDerived(from.id, to.id, amt, rate, chg) : null;
      tpPreview.textContent = derived
        ? `${from.name} −${money(amt + chg)} ${from.currency} ` +
          `(sent ${money(amt)} + charges ${money(chg)}) · ` +
          `${to.name} +${money(derived.receivedAmount)} ${to.currency} · ` +
          `rate 1 SAR = ${rate} LKR`
        : `Enter ${from.currency} amount — rate 1 SAR = ${rate} LKR` +
          (to.id === "sl-bank"
            ? `, LKR received = SAR × rate.`
            : `, SAR received = LKR ÷ rate.`);
    };
    [tpAmount, tpRate, tpCharges].forEach((el) =>
      el?.addEventListener("input", updatePreview));
    updatePreview();
  }

  const entrySearch = $("#money-entry-search"),
        entrySug = $("#money-entry-suggest");
  if (entrySearch && entrySug) {
    entrySearch.addEventListener("input", () => {
      const q = entrySearch.value.trim();
      const items = q ? rankSuggestions(moneyItemCatalogue(), q,
        (x) => (x.displayName || x.name) + " " + x.name, () => 0, 6) : [];
      entrySug.innerHTML = suggestHtml(items,
        (it) => `data-entry-suggest="${esc(it.name)}" data-entry-group="${esc(it.group)}" data-entry-type="${esc(it.type)}"`,
        (it) => it.emoji + " " + (it.displayName || it.name), (it) => it.groupName);
      $$("[data-entry-suggest]", entrySug).forEach((b) => b.onclick = () => {
        if (b.dataset.entryType === "bt-manual" ||
            b.dataset.entryType === "transfer") {
          state.showAddEntry = false;
          openBankTransferManual(
            state.moneyMonth || currentMonthKey());
          return;
        }
        if (b.dataset.entryType === "bt-linked") {
          state.showAddEntry = false;
          openBankTransferLinked(
            state.moneyMonth || currentMonthKey());
          return;
        }
        state.moneyForm.type = b.dataset.entryType;
        state.moneyForm.group = b.dataset.entryGroup;
        state.moneyForm.sub = b.dataset.entrySuggest;
        render();
        setTimeout(() => { $("#money-amount")?.focus();
          $("#money-amount")?.select?.(); }, 60);
      });
    });
    entrySearch.addEventListener("keydown", (e) => {
      if (e.key !== "Enter") return;
      e.preventDefault();
      entrySug.querySelector("[data-entry-suggest]")?.click();
    });
  }
  const form = $("#money-form");
  if (form) form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const amount = parseAmountInput($("#money-amount").value);
    if (!Number.isFinite(amount) || amount <= 0) {
      toast("Please enter the amount"); return;
    }
    const dateVal = $("#money-date").value;
    const date = dateVal
      ? new Date(dateVal + "T12:00:00").getTime() : Date.now();
    try {
      const saved = await addMoneyEntry({
        type: state.moneyForm.type, group: state.moneyForm.group,
        sub: state.moneyForm.sub, direction: state.moneyForm.direction,
        fromAccount: state.moneyForm.fromAccount,
        toAccount: state.moneyForm.toAccount,
        rate: $("#money-rate") ? parseAmountInput($("#money-rate").value) : null,
        charges: $("#money-charges")
          ? parseAmountInput($("#money-charges").value) : null,
        amount, date, note: $("#money-note").value,
        currency: $("#money-currency")?.value || "SAR" });
      if (!saved) {
        toast(state.moneyForm.type === "transfer"
          ? "Check accounts / exchange rate" : "Please check the entry");
        return;
      }
      state.showAddEntry = false;
      // Jump to the entry's month so it is visible straight away.
      const ym = monthKeyOf(date);
      state.moneyMonth = ym === currentMonthKey() ? null : ym;
      if (state.moneyForm.type === "transfer" && saved) {
        const fa = accountById(saved.fromAccount);
        const ta = accountById(saved.toAccount);
        toast(`🔁 ${fa?.name || "From"} −${money((Number(saved.amount)||0)+(Number(saved.charges)||0))} ${fa?.currency || ""} → balance ${fa ? money(accountBalance(fa)) : "—"} · ${ta?.name || "To"} +${money(saved.receivedAmount ?? saved.amount)} ${ta?.currency || ""} → balance ${ta ? money(accountBalance(ta)) : "—"}`);
      } else toast("Entry added 💰");
      render();
    } catch (err) {
      console.error(err);
      toast("Could not save — publish the updated Firestore rules " +
            "if this is the first Money entry.");
    }
  });

  $$("[data-edit-money]").forEach((b) => b.onclick = () => {
    state.expandedMoneyId =
      state.expandedMoneyId === b.dataset.editMoney
        ? null : b.dataset.editMoney;
    render();
  });
  $$("[data-money-details]").forEach((formEl) => {
    const get = (n) => formEl.querySelector(`[name="${n}"]`).value;
    const flush = bindAutoSaveForm(formEl, () => {
        const dateVal = get("date");
        const cur = state.money.find(
          (x) => x.id === formEl.dataset.moneyDetails);
        const patch = { note: get("note").trim(),
          date: dateVal ? new Date(dateVal + "T12:00:00").getTime()
                        : (cur?.date || Date.now()) };
        if (cur?.type === "transfer" &&
            formEl.querySelector('[name="fromAccount"]')) {
          const fromId = get("fromAccount"), toId = get("toAccount");
          const derived = transferDerived(fromId, toId,
            parseAmountInput(get("amount")),
            parseAmountInput(get("rate")),
            parseAmountInput(get("charges")));
          if (!derived) return null; // invalid — keep editing
          Object.assign(patch, derived,
            { fromAccount: fromId, toAccount: toId,
              pendingAccountLink: false });
        }
        return patch;
      }, async (patch) => {
        if (!patch) { toast("Check transfer accounts / rate"); return; }
        const curE = state.money.find(
          (x) => x.id === formEl.dataset.moneyDetails);
        if ((curE && !guardMonthOpen(monthKeyOf(curE.date))) ||
            !guardMonthOpen(monthKeyOf(patch.date)))
          throw new Error("Month frozen");
        const before = captureUndoPatch(
          { docs: { money: [formEl.dataset.moneyDetails] } });
        await updateDocById("money", formEl.dataset.moneyDetails, patch);
        pushUndoEntry("Money entry edit", before);
      });
    formEl.querySelector("[data-details-cancel]").onclick = async () => {
      await flush();
      state.expandedMoneyId = null; render();
    };
  });
  $$("[data-del-money]").forEach((b) => b.onclick = async () => {
    const e = state.money.find((x) => x.id === b.dataset.delMoney);
    if (e && !guardMonthOpen(monthKeyOf(e.date))) return;
    if (e && await confirmDialog(
      `Delete ${MONEY_TYPES[e.type] || ""} entry “${e.sub}” (${money(e.amount)})? ` +
      "↩ Undo available.",
      "Delete")) {
      const before = captureUndoPatch({ docs: { money: [e.id] } });
      await deleteDocById("money", e.id);
      pushUndoEntry(`Delete entry — ${e.sub} ${money(e.amount)}`, before);
      toast("Entry deleted — ↩ Undo brings it back");
    }
  });
}

// ============================================================
//  Boot
// ============================================================
// ---------- Generic mouse drag-to-scroll (all tab bars) ----------
// Click-drag horizontally scrollable bars with the mouse, not only
// wheel/swipe: Money category tabs, grocery category tabs, section
// switcher (when it overflows), forecast strip, Money month nav,
// year pills, bottom tab bar, last-6-months strip, end-balance
// chart and every other horizontal chip/tab row. Bound ONCE on
// document (delegation), so re-renders never kill it. Touch keeps
// native swipe. A real drag suppresses the click on release; a
// plain click still works. Dragging only engages when the bar
// actually overflows, so short bars keep normal button behaviour.
const DRAG_SCROLL_SELECTOR = ".cat-tabs, .section-switcher, " +
  ".forecast-chips, .money-month-nav, .month-year-pills, .grocery-tabs, " +
  ".month-strip, .end-chart, .quick-amounts, .chips, " +
  ".living-toggle, .month-special-row, .food-month-bar, " +
  ".expense-fc-strip, .loan-end-strip, .end-full-scroll, " +
  ".loan-budget-scroll";
let dragScrollBound = false;
function isVerticalDragEl(el) {
  return el.id === "forecast-chips" ||
    el.classList.contains("end-full-scroll") ||
    el.classList.contains("loan-budget-scroll");
}
let suppressDragClickUntil = 0;
function markDragScrollable() {
  $$(DRAG_SCROLL_SELECTOR).forEach((el) => {
    el.classList.toggle("drag-scrollable",
      isVerticalDragEl(el)
        ? el.scrollHeight > el.clientHeight + 1
        : el.scrollWidth > el.clientWidth + 1);
  });
}
function bindDragScroll() {
  if (dragScrollBound) return;
  dragScrollBound = true;
  let drag = null, touchDrag = null;
  document.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "touch") {
      // Native swipe scrolls; only remember it so the release
      // tap cannot accidentally select a tab after a swipe.
      const el = e.target.closest(DRAG_SCROLL_SELECTOR);
      touchDrag = el ? { el, x: e.clientX, y: e.clientY } : null;
      return;
    }
    if (e.button != null && e.button !== 0) return;
    if (e.target.closest("input, select, textarea, " +
        "[contenteditable], .inline-editor")) return;
    const el = e.target.closest(DRAG_SCROLL_SELECTOR);
    if (!el) return;
    const vertical = isVerticalDragEl(el);
    if (vertical ? el.scrollHeight <= el.clientHeight + 1
                 : el.scrollWidth <= el.clientWidth + 1) return;
    drag = { el, x: e.clientX, y: e.clientY, left: el.scrollLeft,
             top: el.scrollTop, vertical, moved: false };
  });
  document.addEventListener("pointermove", (e) => {
    if (touchDrag && Math.abs(e.clientX - touchDrag.x) > 8 &&
        Math.abs(e.clientX - touchDrag.x) >
          Math.abs(e.clientY - touchDrag.y))
      suppressDragClickUntil = Date.now() + 350;
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.moved && Math.abs(drag.vertical ? dy : dx) > 4) {
      drag.moved = true;
      drag.el.classList.add("dragging");
    }
    if (drag.moved) {
      e.preventDefault();
      if (drag.vertical) {
        drag.el.scrollTop = drag.top - dy;
        if (drag.el.id === "forecast-chips")
          forecastScrollTop = drag.el.scrollTop;
      } else drag.el.scrollLeft = drag.left - dx;
    }
  });
  const endDrag = () => {
    if (!drag) return;
    if (drag.moved) suppressDragClickUntil = Date.now() + 250;
    drag.el.classList.remove("dragging");
    drag = null;
  };
  document.addEventListener("pointerup", (e) => {
    touchDrag = null; endDrag();
  });
  document.addEventListener("pointercancel", () => {
    touchDrag = null; endDrag();
  });
  document.addEventListener("wheel", (e) => {
    const el = e.target.closest?.(
      ".section-switcher, .grocery-tabs, .cat-tabs");
    if (!el || el.scrollWidth <= el.clientWidth + 1) return;
    const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY)
      ? e.deltaX : e.deltaY;
    if (!delta) return;
    e.preventDefault();
    el.scrollLeft += delta;
  }, { passive: false });
  window.addEventListener("resize", () => {
    markDragScrollable();
    const slot = $("#budget-slot");
    if (slot && slot.classList.contains("food-sticky-slot"))
      document.documentElement.style.setProperty(
        "--food-sticky-h", slot.offsetHeight + "px");
  });
  // Capture phase: runs before delegated click handlers, so a
  // drag-release never also selects the tab/chip under the mouse.
  // Suppression is not limited to clicks inside the bar: releasing
  // outside it makes the click target a common ancestor instead.
  document.addEventListener("click", (e) => {
    if (Date.now() < suppressDragClickUntil) {
      e.preventDefault();
      e.stopPropagation();
    }
  }, true);
  document.addEventListener("dragstart", (e) => {
    if (e.target.closest(DRAG_SCROLL_SELECTOR)) e.preventDefault();
  });
}

// CRITICAL TAPS VIA DOCUMENT DELEGATION — bound once, never
// re-bound. Direct per-render bindings died whenever a snapshot
// re-render replaced the DOM (or an innerHTML prepend re-parsed
// it): Add/Shop/List looked frozen for owner and editor. Delegated
// handlers survive every render, signature skip and SW version mix.

// Click outside any open window/panel hides it back to the UI
// (v45); Esc does the same. Native <dialog> windows (template,
// Total Expenses, confirm, amount) close on backdrop click /
// Esc via their own handlers. Clicks inside a panel, or on the
// button that opens/toggles it, never close it.
const OPEN_PANEL_SELECTOR = ".month-picker-wrap, .share-panel, " +
  ".money-more, #money-form, .direct-quick-panel, " +
  ".money-search-results, .details-form, #new-item-form, " +
  ".bank-transfer-panel, .transfer-edit, " +
  "#new-product-form, .forecast-list, dialog, .inline-editor";
const PANEL_OPENER_SELECTOR = "#share-button, [data-money-more], " +
  "[data-toggle-add-entry], [data-quick-open], [data-new-item], " +
  "[data-edit], [data-edit-prod], [data-edit-trip], " +
  "[data-edit-dineout], [data-edit-petrol], [data-edit-money], " +
  "[data-month-picker], [data-forecast-list], " +
  "[data-open-templates], [data-end-balance-month], " +
  "[data-add-new], #add-new-btn, [data-new-transfer], " +
  "[data-bank-transfer-add], [data-bank-transfer-linked-add], " +
  "[data-transfer-toggle], " +
  "#money-search, .money-searchbar";
function closeOpenPanels() {
  const wasOpen = state.monthPicker || state.showShare ||
    state.showMoneyMore || state.showAddEntry ||
    state.moneyQuickOpen || state.moneyQuickLog ||
    state.expandedItemId || state.expandedProductId ||
    state.expandedTripId || state.expandedDineoutId ||
    state.expandedPetrolId || state.expandedMoneyId ||
    state.expandedTransferId ||
    state.newItemDraft || state.showNewProduct ||
    state.bankTransferOpenYm ||
    state.showForecastList || (state.moneySearch || "").trim();
  if (!wasOpen) return false;
  state.monthPicker = null; state.monthPickerYear = null;
  state.showShare = false;
  state.showMoneyMore = false;
  state.showAddEntry = false;
  state.moneyQuickOpen = null; state.moneyQuickLog = null;
  state.expandedItemId = null; state.expandedProductId = null;
  state.expandedTripId = null; state.expandedDineoutId = null;
  state.expandedPetrolId = null; state.expandedMoneyId = null;
  state.expandedTransferId = null;
  state.newItemDraft = null;
  state.bankTransferOpenYm = null;
  state.showNewProduct = false;
  state.showForecastList = false;
  state.moneySearch = "";
  render();
  return true;
}
let globalTapsBound = false;
function bindGlobalTaps() {
  if (globalTapsBound) return;
  globalTapsBound = true;
  bindDragScroll();
  document.addEventListener("click", async (e) => {
    if (!state.user) return;
    if (e.target.closest(".inline-editor")) return;
    const monthYear = e.target.closest("[data-month-year]");
    if (monthYear) {
      const [kind, year] = monthYear.dataset.monthYear.split("|");
      state.monthPicker = kind;
      state.monthPickerYear = Math.min(2100,
        Math.max(1900, Number(year) || new Date().getFullYear()));
      render();
      return;
    }
    const monthPick = e.target.closest("[data-month-pick]");
    if (monthPick) {
      const [kind, target] = monthPick.dataset.monthPick.split("|");
      state.monthPicker = null;
      state.monthPickerYear = null;
      if (kind === "money")
        state.moneyMonth = target === currentMonthKey() ? null : target;
      else if (kind === "petrol")
        state.petrolMonth = target === currentMonthKey() ? null : target;
      else if (kind === "loan")
        state.loanMonth = target === currentMonthKey() ? null : target;
      else
        state.foodMonth = target === currentMonthKey() ? null : target;
      render();
      return;
    }
    const monthToggle = e.target.closest("[data-month-picker]");
    if (monthToggle) {
      const kind = monthToggle.dataset.monthPicker;
      if (state.monthPicker === kind) {
        state.monthPicker = null;
        state.monthPickerYear = null;
      } else {
        state.monthPicker = kind;
        const sel = kind === "money"
          ? (state.moneyMonth || currentMonthKey())
          : kind === "petrol" ? selectedPetrolMonth()
          : kind === "loan" ? (state.loanMonth || currentMonthKey())
          : selectedFoodMonth();
        state.monthPickerYear = /^\d{4}-\d{2}$/.test(sel)
          ? Number(sel.slice(0, 4)) : new Date().getFullYear();
      }
      render();
      return;
    }
    if (state.monthPicker && !e.target.closest(".month-picker-wrap")) {
      state.monthPicker = null;
      state.monthPickerYear = null;
      render();
    }
    const freezeBtn = e.target.closest("[data-month-freeze]");
    if (freezeBtn) {
      const action = freezeBtn.dataset.monthFreeze;
      const ymF = state.moneyMonth || currentMonthKey();
      freezeBtn.disabled = true;
      try {
        const msg = action === "unfreeze"
          ? `Unfreeze ${planLabel(ymF)} for 7 days? Budget, actual, Groceries/Dine Out & Petrol will open.`
          : `Confirm ${planLabel(ymF)}? Budget Adjustment will be confirmed and EVERYTHING will freeze: budget + actual + Groceries/Dine Out + Petrol.`;
        if (await confirmDialog(msg,
            action === "unfreeze" ? "Unfreeze" : "Confirm & Freeze"))
          await setMonthFreeze(ymF, action);
        else render();
      } catch (err) {
        console.error(err);
        toast("Could not freeze — try again.");
        render();
      }
      return;
    }
    const preset = e.target.closest(
      "[data-add-preset],[data-preset-inc],[data-preset-dec]");
    if (preset && !e.target.closest("[data-inline]")) {
      const id = preset.dataset.addPreset || preset.dataset.presetInc ||
        preset.dataset.presetDec;
      const prod = state.products.find((x) => x.id === id);
      if (prod) {
        try { await addPreset(prod, preset.dataset.presetDec ? -1 : 1); }
        catch (err) { console.error(err); toast("Could not add — try again."); }
      }
      return;
    }
    if (e.target.closest("[data-shop-undo]")) { undoMoneyChange(); return; }
    const shopDelete = e.target.closest("[data-shop-delete]");
    if (shopDelete) { deleteShopItem(shopDelete.dataset.shopDelete); return; }
    const toggle = e.target.closest("[data-toggle]");
    if (toggle && !e.target.closest("[data-inline]")) {
      toggleShopItem(toggle.dataset.toggle);
      return;
    }
    if (e.target.closest("#finish-shopping")) { finishShopping(); return; }
    const inc = e.target.closest("[data-inc]");
    const dec = e.target.closest("[data-dec]");
    if (inc || dec) {
      const id = (inc || dec).dataset.inc || (inc || dec).dataset.dec;
      const item = state.items.find((i) => i.id === id);
      if (item) {
        const qty = Math.round(((Number(item.quantity) || 0) +
          (inc ? 1 : -1)) * 100) / 100;
        if (qty <= 0) {
          if (await confirmDialog(
              `Remove ${item.name} from the list?`, "Remove")) {
            state.items = state.items.filter((i) => i.id !== id);
            render();
            try { await deleteDocById("items", id); }
            catch (err) { console.error(err); toast("Could not remove."); }
          }
        } else {
          item.quantity = qty; render();
          try { await updateDocById("items", id, { quantity: qty }); }
          catch (err) { console.error(err); toast("Could not save."); }
        }
      }
      return;
    }
    const edit = e.target.closest("[data-edit]");
    if (edit) {
      state.expandedItemId =
        state.expandedItemId === edit.dataset.edit
          ? null : edit.dataset.edit;
      render();
      return;
    }
    const remove = e.target.closest("[data-remove]");
    if (remove) {
      const item = state.items.find((i) => i.id === remove.dataset.remove);
      if (item && await confirmDialog(
          `Remove ${item.name} from the list?`, "Remove")) {
        state.items = state.items.filter((i) => i.id !== item.id);
        toast(item.name + " removed"); render();
        try { await deleteDocById("items", item.id); }
        catch (err) { console.error(err); toast("Could not remove."); }
      }
      return;
    }
    const foodMonthBtn = e.target.closest("[data-food-month]");
    if (foodMonthBtn) {
      const delta = Number(foodMonthBtn.dataset.foodMonth);
      const target = delta === 0 ? currentMonthKey()
        : shiftMonth(selectedFoodMonth(), delta);
      state.foodMonth = target === currentMonthKey() ? null : target;
      render();
      return;
    }
    const foodMonthSet = e.target.closest("[data-food-month-set]");
    if (foodMonthSet) {
      const target = foodMonthSet.dataset.foodMonthSet;
      state.foodMonth = target === currentMonthKey() ? null : target;
      render();
      return;
    }
    const again = e.target.closest("[data-buy-again]");
    if (again) {
      const trip = state.history.find(
        (t) => t.id === again.dataset.buyAgain);
      if (!trip) return;
      for (const i of dedupeItems(trip.items || [])) {
        await addItem({
          productId: i.productId || "", name: i.name, emoji: i.emoji,
          category: i.category, quantity: i.quantity, unit: i.unit,
          shop: i.shop || "", price: i.price ?? "", note: i.note || ""
        });
      }
      toast("Trip items added back — see Shop tab");
      state.tab = "shop";
      render();
    }
  });
  document.addEventListener("click", (e) => {
    if (!state.user || inlineEditing) return;
    if (e.target.closest(OPEN_PANEL_SELECTOR)) return;
    if (e.target.closest(PANEL_OPENER_SELECTOR)) return;
    closeOpenPanels();
  });
  // Remember scroll for the current view as the user scrolls.
  window.addEventListener("scroll", () => {
    if (lastScrollKey) scrollPositions[lastScrollKey] = window.scrollY;
  }, { passive: true });
  document.addEventListener("input", (e) => {
    if (isMoneyTypingField(e.target)) lastTypingAt = Date.now();
  }, true);
  document.addEventListener("focusin", (e) => {
    // Select-all ONLY on a fresh user focus, and only if the user
    // has not already started typing (fast first digit must not
    // be selected and replaced by the second).
    if (e.target.matches?.("[data-amount-input]") &&
        !e.target.dataset.restoringFocus &&
        !e.target.dataset.amountSelected) {
      e.target.dataset.amountSelected = "1";
      const atFocus = e.target.value;
      setTimeout(() => { if (document.activeElement === e.target &&
        e.target.value === atFocus &&
        !e.target.dataset.restoringFocus) e.target.select?.(); }, 0);
    }
  });
  document.addEventListener("focusout", (e) => {
    if (e.target.matches?.("[data-amount-input]"))
      delete e.target.dataset.amountSelected;
    // Flush any render queued while typing, once focus leaves
    // Money fields (small delay so focus can land on next field).
    if (renderPending) setTimeout(() => {
      if (renderPending &&
          !isMoneyTypingField(document.activeElement)) {
        renderPending = false; render();
      }
    }, 60);
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !inlineEditing &&
        !document.querySelector("dialog[open]")) {
      if (closeOpenPanels()) return;
    }
    const mod = e.ctrlKey || e.metaKey;
    if (mod && !e.altKey &&
        ["z", "y"].includes(String(e.key).toLowerCase())) {
      const t = e.target;
      // v68: inside the End Balance window, Ctrl+Z recalls the
      // last saved change even while an amount field is focused
      // (plain text fields there keep native text undo).
      const inExpenseAmt = !!(state.expenseWindowMonth && t &&
        t.closest?.("#expense-dialog") &&
        t.dataset && "amountInput" in t.dataset);
      const typing = !inExpenseAmt && t && (t.tagName === "TEXTAREA" ||
        t.tagName === "SELECT" || t.isContentEditable ||
        (t.tagName === "INPUT" && String(t.value || "").trim() &&
         !t.classList?.contains("quick-amount")));
      if (!typing && state.user &&
          (state.section === "money" || state.section === "petrol" || state.section === "bank" || state.section === "loan" || state.showTemplatePopup || state.expenseWindowMonth ||
           undoStack.length || redoStack.length)) {
        e.preventDefault();
        if (String(e.key).toLowerCase() === "y" || e.shiftKey)
          redoMoneyChange();
        else undoMoneyChange();
        return;
      }
    }
    const row = e.target.closest?.("[data-toggle]");
    if (row && (e.key === "Enter" || e.key === " ")) {
      e.preventDefault();
      toggleShopItem(row.dataset.toggle);
    }
  });
}

async function boot() {
  renderNet();
  bindSettings();
  bindGlobalTaps();
  syncVersionVisibility();
  $("#login-form").addEventListener("submit", handleLogin);
  $("#demo-button").addEventListener("click", () => {
    localStorage.setItem("familyGroceriesDemoUser", "demo");
    enterApp({ uid: "demo", username: "demo" });
  });
  $("#logout-button").addEventListener("click", handleLogout);
  document.addEventListener("click", async (e) => {
    if (e.target.closest("[data-dismiss-workspace-notice]")) {
      state.workspaceNotice = null; render(); return;
    }
    if (e.target.closest("[data-restore-balances]")) {
      await restoreKnownBalances();
      return;
    }
    if (e.target.closest("[data-accounts-retry]")) {
      // v91: Retry re-checks auth, reloads balances via the
      // normal snapshot/getDoc, and checks the owner workspace
      // — balances on screen stay on screen.
      accountsServerMissingFor = null;
      accountsFetchInFlightFor = null;
      state.accountsLoadError = null;
      clearTimeout(accountsFetchTimer);
      if (state.familyId) delete snapSigs["money:" + state.familyId];
      if (hasAccountAnchors(state.accounts))
        state.accountsLoaded = true;
      render();
      if (state.user && !DEMO_MODE)
        await ensureAuthReady(state.user);
      const fid0 = state.familyId;
      // v92: known owner in the wrong (empty personal)
      // workspace: go DIRECT to our-family; family + money
      // snapshots confirm. No probe that can time out and
      // leave "Set balance" on screen.
      if (state.user && !DEMO_MODE &&
          isKnownOwnerIdentity(state.user) &&
          state.familyId !== DEFAULT_FAMILY_ID) {
        stopSubscriptions();
        resetWorkspaceData();
        await resolveFamily(state.user);
        subscribeAll(); render();
        return;
      }
      if (fid0) void loadAccounts(fid0, 1);
      // Restart the money listener so a fresh snapshot (cache,
      // then server) re-delivers __accounts__ anchors instead
      // of the settled "missing" state sticking.
      if (fid0 && isOwner()) {
        if (moneyUnsub) {
          try { moneyUnsub(); } catch (e) {}
          moneyUnsub = null; moneyFamilyId = null;
        }
        ensureMoneySubscription();
      }
      if (state.user && !DEMO_MODE) {
        const probe = await probeFamily(DEFAULT_FAMILY_ID,
          state.user, WORKSPACE_PROBE_TIMEOUT_MS);
        if (probe.status === "found" &&
            roleForFamilyData(probe.data, state.user) ===
              "owner" &&
            state.familyId !== DEFAULT_FAMILY_ID) {
          await switchWorkspace(DEFAULT_FAMILY_ID);
        }
      }
      return;
    }
    const rb = e.target.closest("[data-refresh-sync]");
    if (!rb) return;
    rb.disabled = true;
    try {
      if (state.user && !DEMO_MODE &&
          (!state.familyId || !state.role || state.workspaceError)) {
        // Error-card Try again: re-resolve from a clean slate
        // (bounded probes + watchdog, never infinite loading).
        stopSubscriptions();
        state.familyId = null; state.role = null;
        state.workspaceError = null;
        state.workspaceUnconfirmed = false;
        state.workspaceLoading = true;
        render();
        await resolveFamily(state.user);
      }
      subscribeAll(); render();
      if (state.familyId && state.role && !state.workspaceError)
        toast("Live updates reconnected ✓");
    } catch (err) { console.error(err); toast("Reconnect failed — check connection."); }
  });
  const shareBtn = $("#share-button");
  if (shareBtn) shareBtn.addEventListener("click", () => {
    state.showShare = !state.showShare; render();
  });
  const authToggle = $("#auth-toggle");
  if (authToggle) authToggle.addEventListener("click", () => {
    state.authMode = state.authMode === "signup" ? "login" : "signup";
    const signup = state.authMode === "signup";
    $("#login-button").textContent = signup ? "Sign up" : "Sign in";
    authToggle.textContent = signup
      ? "Already have an account? Sign in"
      : "Create account";
    const sub = $("#login-mode-sub");
    if (sub) sub.textContent = signup
      ? "Create your account — you get your own fresh workspace"
      : "Sign in with your family login";
    $("#login-password").autocomplete =
      signup ? "new-password" : "current-password";
  });
  $$("[data-section]").forEach((b) => b.addEventListener("click", () => {
    state.section = b.dataset.section === "food"
      ? (state.foodInner || "groceries") : b.dataset.section;
    // v77: Loan opens on today/current month first, fast.
    if (state.section === "loan") {
      state.loanMonth = null;
      state.loanExpandedPerson = null;
      state.expandedLoanDetailId = null;
    }
    render();
    void resumeSyncCheck(false, "tab"); // v229
  }));
  // v210: Add/Shop/History tabs live under the budget and are
  // re-rendered with the slot — document delegation survives it.
  document.addEventListener("click", (e) => {
    const b = e.target.closest?.("[data-grocery-tab]");
    if (!b) return;
    state.section = "groceries";
    state.foodInner = "groceries";
    state.tab = b.dataset.groceryTab;
    render();
    b.scrollIntoView?.({ block: "nearest", inline: "nearest" });
  });

  // v92: force update detection. A stale SW/workspace left
  // the phone on old code showing Bank "Set balance" while
  // server balances were fine. Clear stale app caches,
  // activate any waiting worker, auto-reload ONCE per version.
  const SW_CACHE = "family-groceries-" + APP_VERSION;
  let swReloading = false;
  const clearStaleAppCaches = async () => {
    if (!("caches" in window) || !navigator.onLine) return;
    try {
      const keys = await caches.keys();
      await Promise.all(keys
        .filter((k) => k.startsWith("family-groceries-") &&
          k !== SW_CACHE)
        .map((k) => caches.delete(k)));
    } catch (e) {}
  };
  const reloadOnceForUpdate = () => {
    if (swReloading) return;
    try {
      if (sessionStorage.getItem("fgSwReloaded") ===
          APP_VERSION) return;
      sessionStorage.setItem("fgSwReloaded", APP_VERSION);
    } catch (e) {}
    swReloading = true;
    toast(isOwner()
      ? "✨ App updated to " + APP_VERSION + " — reloading…"
      : "✨ App updated — reloading…");
    setTimeout(() => location.reload(), 350);
  };
  const activateWorker = (worker) => {
    if (!worker) return;
    try { worker.postMessage({ type: "SKIP_WAITING" }); }
    catch (e) {}
  };
  if ("serviceWorker" in navigator) {
    // New SW took control (skipWaiting + clients.claim):
    // reload once so no stale code keeps running.
    navigator.serviceWorker.addEventListener(
      "controllerchange", () => {
        void clearStaleAppCaches();
        reloadOnceForUpdate();
      });
  }
  if ("serviceWorker" in navigator &&
      (location.protocol === "https:" || location.hostname === "localhost")) {
    // Versioned SW script + updateViaCache:"none": the SW
    // script itself is never served from HTTP cache.
    navigator.serviceWorker.register(
      "sw.js?v=" + APP_VERSION.slice(1),
      { updateViaCache: "none" }).then((reg) => {
      void clearStaleAppCaches();
      if (reg.waiting && navigator.serviceWorker.controller) {
        activateWorker(reg.waiting);
        void clearStaleAppCaches().then(reloadOnceForUpdate);
      }
      reg.addEventListener("updatefound", () => {
        const nw = reg.installing;
        if (!nw) return;
        nw.addEventListener("statechange", () => {
          if ((nw.state === "installed" ||
               nw.state === "activated") &&
              navigator.serviceWorker.controller) {
            activateWorker(nw);
            void clearStaleAppCaches()
              .then(reloadOnceForUpdate);
          }
        });
      });
      // Check on boot / focus / visible / online / 5 min.
      let lastUpdateCheck = 0;
      const checkForUpdate = () => {
        const now = Date.now();
        if (now - lastUpdateCheck < 3600000) return; // v235 hourly
        lastUpdateCheck = now;
        reg.update().then(() => {
          if (reg.waiting &&
              navigator.serviceWorker.controller) {
            activateWorker(reg.waiting);
            void clearStaleAppCaches()
              .then(reloadOnceForUpdate);
          }
        }).catch(() => {});
      };
      checkForUpdate();
      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible")
          checkForUpdate();
      });
      window.addEventListener("focus", checkForUpdate);
      window.addEventListener("online", checkForUpdate);
      setInterval(checkForUpdate, 60 * 60 * 1000); // v235
    }).catch((e) =>
      console.warn("Service worker registration failed", e));
  }

  if (DEMO_MODE) {
    const saved = localStorage.getItem("familyGroceriesDemoUser");
    if (saved) enterApp({ uid: "demo", username: saved });
    else showLogin();
    return;
  }

  showLogin();
  const startFirebase = async () => {
    try {
      await ensureFirebaseReady();
      const errorEl = $("#login-error");
      if (errorEl && !state.user &&
          /Firebase|SDK import|Sign-in failed \[/.test(
            errorEl.textContent || "") &&
          firebaseInitError == null) {
        errorEl.hidden = true;
        errorEl.textContent = "";
      }
    } catch (err) {
      console.error(err);
      const errorEl = $("#login-error");
      if (errorEl && !state.user) {
        errorEl.textContent = firebaseErrorText(
          err, "Firebase connection") +
          " Tap Sign in to retry.";
        errorEl.hidden = false;
      }
    }
  };
  // Coming back online retries a failed boot automatically;
  // tapping Sign in retries too (see handleLogin).
  window.addEventListener("online", () => {
    if (!fb && !state.user) void startFirebase();
    else void resumeSyncCheck(true);
  });
  // v229: phone PWA resume / focus — force-refresh ALL tabs.
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) void resumeSyncCheck();
  });
  window.addEventListener("focus", () => void resumeSyncCheck());
  window.addEventListener("pageshow", () => void resumeSyncCheck());
  startSyncProbe();
  // Tap the connection dot = manual force sync refresh.
  const netBadge = $("#net-badge");
  if (netBadge) netBadge.addEventListener("click", async () => {
    const ok = await forceSyncRefresh("manual", { force: true });
    if (journalPendingCount()) await journalReplay(true);
    const pending = journalPendingCount();
    toast(quotaBlocked() ? quotaMessage()
      : !ok ? "Sync refresh unavailable — check connection/sign-in."
      : pending ? "↻ Syncing… (" + pending +
          " not confirmed on server yet — kept safe, retrying)" +
          (lastSyncErrorText ? " " + lastSyncErrorText : "")
      : "↻ Sync refreshed — latest from server");
  });
  await startFirebase();
}

boot();

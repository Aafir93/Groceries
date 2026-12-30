# Our Family Basket — v202 (fresh rebuild)

Clean rewrite, same appearance, same Firebase project and same
Firestore data — existing groceries, dine out, money plans, loan,
bank balances and sharing load unchanged. Old v106 code archived
outside this folder.

Tabs: Groceries & Dine Out (shared), Petrol, Money, Loan, Bank
(owner-only). One Groceries+Dine Out budget pool (Money row 57),
petrol row 69, Confirm & Freeze in Money, invite-code sharing,
theme Dark/White/System + change password in Settings.
Password fields are type=password with autocomplete
(current-password to sign in / previous, new-password to
sign up / confirm / change); sign-in shows no confirm field.

Sync: Firestore memory cache only (no IndexedDB layer to corrupt).
Every write is journaled in localStorage before sending and removed
only on server acknowledgement; un-acked writes replay on load,
online, focus and ⟳ Retry. Phone, PC and shared editor read/write
the same server documents — updates appear live on all devices.
Header shows ● Live only after server snapshots for all collections.

v202: hidden modal/login no longer block login fields
(`[hidden]` wins over flex layout); login is a scrollable
full-screen layer under modal/toast.

Publish: app.js, index.html, style.css, sw.js, README.md
(config.js, seed.js, manifest.json, icons, firestore.rules unchanged).

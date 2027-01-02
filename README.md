# Our Family Basket — v341 (add person temporary email fix)
> **v341:** **Add person (temporary email) with 📜 My Will — fixed.** The Will copy put in a person's grant had **20 keys** but the Firestore rules allowed only **19**, so adding any new person with My Will ticked failed with permission-denied (“Could not save access”) and Will copies never synced to access people (blank Will). The always-empty `fieldVisibility` key and the extra `empty` flag are removed from the copy (19 keys, works even before rules republish), rules limit corrected to 20 (**publish updated `firestore.rules` once**), no-tab-selected now says so instead of failing silently, and a save error shows its code. Amounts/equations unchanged.
> **v340:** **Workspace could not load — fixed (temporary/approved person).** A newly approved person (e.g. a temporary email given 📜 My Will) could get **“Could not load your workspace”** instead of their given tabs: the grant claim/join had **no timeout or retry** and ran before the auth token settled, then workspace resolution **re-probed** the family doc and raced the just-landed join on a slow phone, with a 5-second watchdog that could fire mid-probe. Now auth is ready first, the claim/join is **time-boxed with one retry**, an approved person opens the shared workspace **directly** (family snapshot confirms membership), loading bounds are **12s**, creating an own workspace gets a fresh deadline, **↻ Try again re-claims the grant**, a Will-only person's live grant listener is no longer killed by the Money subscription check, and the access-grant list rule matches email case-insensitively (**publish updated `firestore.rules` once**). Amounts/equations unchanged.
> **v339:** **📜 My Will blank for the access person — Bank/Loan "—" fixed.** Bank balances were read from the removed shared-Dashboard data (empty since v318), so every Will grant copy carried empty accounts; and the Will grant sync only ran on access-load/Will-save, so a copy written before Money loaded stayed blank, with a dedupe key that could skip a newly added person. Now bank is built directly from the accounts (null until ready, never blanking real balances), Money snapshots re-sync Will grants (in-flight guarded, hash-deduped), and the sync key includes who still needs the copy. Owner Will items are whatever the owner typed (0 items = nothing typed yet). Rules unchanged. Amounts/equations unchanged.
> **v338:** **📜 My Will vault — owner permission-denied fixed (rules).** The vault (`willvault/main`) required the family doc's recorded `ownerUid` to match the signed-in account, so the owner could be locked out of his own Will. Now the **swatchat4 owner-sheet email alone** (`swatchat4@gmail.com` / `swatchat4@family.local`) opens/writes the our-family vault — same owner rule as the app — while other workspaces keep recorded-owner access and a shared person still gets the vault only after **Confirmed passed away** release. **Publish updated `firestore.rules` once** — without that, My Will still shows permission-denied. Amounts/equations unchanged.
> **v337:** **📜 My Will could not load — fixed.** The vault read had **no timeout**: one stalled read left My Will on **Loading…** forever, and **Try again** only re-showed the same hung read. Now the read is **time-boxed (8s)**, **↻ Try again is always visible** and forces a fresh attempt (a hung read is abandoned, its late result ignored), a **live listener fallback** finishes the load by itself when the connection allows, opening Will before Firebase is ready loads once ready, and a workspace/role resolving mid-load chains into the right load. Load errors show their short code. Amounts/equations/rules unchanged.
> **v336:** **📜 My Will — Will document removed, first part fully customised.** Owner adds **any category** (type anything), renames/reorders/hides categories, and **＋ Add** anything under any category. **Hidden button on every typed line** — category, title, detail and password each have 🙈 Hidden / 👁 Show; hidden lines are withheld from the access person and show only after **Confirmed passed away** release (24 hours no deny, Selma immediate). Old Will document values move into custom lines, nothing lost. **Save fix:** old `sys-will` no longer overwrites typed Will on Money snapshots, vault never writes before it loads, giving Will access loads the vault first (no empty copy), owner phone/PC vault stays live, and the **access person sees Will/access changes live** in the app and on the shared link (shown lines appear, hidden lines show 🔒 Hidden). **Publish updated `firestore.rules` once** (`categories` in Will copy). Amounts/equations unchanged.
> **v335:** **🕊️ Confirmed passed away button — top of the shared user's 📜 My Will, always visible.** It was at the very bottom, only when hidden items existed, and never in the owner preview. Now: shared user sees the big button right under the Will hero (waiting countdown also at the top after tapping); no hidden items yet = button visible but disabled; owner sees the same button disabled at the top of his own 📜 My Will and in the 👥 Sharing preview, so he can see exactly where the user taps. Release rules unchanged (24 hours no deny, Selma immediate). Amounts/equations/rules unchanged.
> **v334:** **📜 My Will — one hidden icon on every field + separate presentable boxes.** Owner taps **🙈 Hidden / 👁 Show** on any item (even a document with no password), any Will document field, and the 🏦 Bank balance / 🤝 Loan sections; ＋ Add has the same icon. **Hidden fields are withheld from the shared copy entirely** (🔒 Hidden placeholder + count only) and show only after **Confirmed passed away** release (24 hours no deny, Selma immediate, or owner Release now). Shown items show detail, password still hidden until release. **Save info presentable:** every item/field/Name/Immediate confirm is its own neat box — tap **✏️ Edit** (or the title) to change it, **💾 Save** to keep it; ＋ Add item opens only when tapped. Existing items/fields stay shown until 🙈 is tapped. **Publish updated `firestore.rules` once** (`fieldVisibility` in Will copy). Amounts/equations unchanged.
> **v333:** **📜 My Will passwords — 24 hours, Selma immediate.** A person shared the Will tab taps **Confirmed passed away** → owner is notified and can **Deny — I am alive**; **no response in 24 hours → passwords open automatically** (countdown shows hours). **If Selma confirms, passwords open immediately** — for Selma herself and for anyone already waiting (owner sets/detects Selma's exact email under 📜 My Will → ⚡ Immediate confirm; it is saved in the vault so Firestore rules can check her confirmation). An old 10-minute pending request also waits the full 24 hours. Details/bank/loan still always visible, only passwords hidden. **Publish updated `firestore.rules` once.** Amounts/equations unchanged.
> **v332:** **📜 My Will — details visible all the time, password hidden.** Every item title/detail/category and 🏦 Bank balance fully / 🤝 Loan fully (incl. Selma gold) always show to a person given the Will tab; **only the password/PIN is hidden** — passwords stay only in the owner vault, never in a person's grant copy (detail + 🔒 Password hidden placeholder only), and show after **Confirmed passed away** + 10 minutes with no deny (or owner Release now), in the same item, no duplicates. No Always/Hidden choice any more. Old hidden items' details appear once the owner opens v332 once (grant copies re-sync without passwords). Amounts/equations/rules unchanged.
> **v331:** **🪙 Selma gold now shows in 📜 My Will** — 🤝 Loan — fully carries each person's gold separate from cash, with the same gold bar under the name (Taken grams/amount, Planned grams/amount at Malabar Qatar rate) in the owner Will, the always-show copy, and the released hidden Will. Same gold bar also under the person in the owner Loan copy. Cash Pending unchanged (gold never mixed in). Rules unchanged.
> **v330:** **📜 My Will — full modern tab, name on top (Aafir's Will).** Category cards: 🏦 Bank accounts, 💎 My assets, 📱 Phone, 🔑 Passwords, 📄 Important documents, 👨‍👩‍👧 Family & people, 📝 Wishes — add any item (title/detail/password) and owner decides per item **👁 Always** shows or **🔒 Hidden**. 🏦 Bank balance fully and 🤝 Loan fully are auto sections, each 🔒 Hidden / 👁 Always / Off as owner decides. Hidden items live only in the owner vault (`willvault/main`), never in a person's grant (grant copy = always items + locked category counts). A person shared the Will tab sees always items + locked hidden cards and a **Confirmed passed away** button: tapping notifies the owner in the app (alert + badge, Deny — I am alive / Release now in My Will; ✉️ Email owner button for the recipient). **No response in 10 minutes → Firestore rules let that exact email read the vault and all hidden items show** (bank/loan fully, phone/bank passwords). Will-only people no longer load/read the Money collection. **Publish updated `firestore.rules` once.** Amounts/equations unchanged.
> **v329:** **Name is 🤝 Loan only** — both Loan tabs under 🔗 Modified (one with Selma, one without Selma) are named just **🤝 Loan** everywhere: owner inner tabs, 👥 Sharing People & tabs rows, Sharing tab preview head, tab head, and the shared link. No “Modified”, no “Selma”, nothing added to the name. Access/amounts/equations/rules unchanged (first 🤝 Loan = with Selma, second 🤝 Loan = without Selma/Other).
> **v328:** **👥 Sharing window no longer jumps up** — clicking anything in Sharing (tab preview at the bottom, People & tabs, View/Edit) keeps the window exactly where it is; its scroll position is preserved across re-renders. **Two modified Loan tabs:** under 🔗 Modified, owner sees **🤝 Modified Loan · Selma** (Selma included) and **🤝 Modified Loan · No Selma** (Selma + Other hidden), each given per email with — / 👁 View / ✏️ Edit in 👥 Sharing. **Recipient name is 🤝 Loan for both** — “Modified”/Selma wording never shows to them; only the owner knows which is which. A No-Selma grant never receives the Selma copy. Existing Modified Loan access stays the with-Selma one. **Publish updated `firestore.rules` once.** Amounts/equations unchanged.
> **v327:** **👥 Sharing window — tab preview at the bottom.** People & tabs (added emails) and the shared link come first; the tab preview (original tabs + 🔗 Modified inner tabs) is now the last section in the window. **Added emails compact, small, phone-visible:** 👥 People list is first, each email card is small (inline Email field, smaller avatar/tab rows/buttons, status pill stays visible on phone, no sideways scroll, typed email stays 16px so iPhone does not zoom). Access/amounts/equations/rules unchanged.
> **v326:** **🤝 Modified Loan includes Selma** — same as the original 🤝 Loan tab, Selma's row (cash Pending/Taken/Given/To settle + separate gold bar) shows in the 🔗 Modified tab, the 👥 Sharing window and the shared link for emails given Modified Loan View/Edit. Only **Other** stays hidden in Modified Loan. Owner opening v326 once re-syncs the shared rows with Selma included. Amounts/equations/access/rules unchanged.
> **v325:** **Preview removed.** **Modified tabs go under one 🔗 Modified tab** — whatever is modified (🤝 Modified Loan, 📊 Modified Summary, future modified tabs) is inside it as inner tabs, in the main window, the 👥 Sharing window and the shared link. Owner sees **🔗 Modified** with the real inner names; recipient still never sees “Modified” (group/inner = **🤝 Loan / 📊 Summary**, only the tabs given to that email). **Tab drag change position:** long-press a top tab (or inner Modified tab), drag it to the new place, release — position saves on this device per user and stays after refresh; normal tap selects, normal drag scrolls. Access/amounts/equations/rules unchanged.
> **v324:** **Shared access ≠ own access.** **🏠 My own budget = full access** — every tab, modify all from the beginning. **🤝 Aafir shared tabs = only what is given** to that email (👁 View / ✏️ Edit per tab, nothing else). Shared tabs are named by the owner — **🤝 Aafir shared tabs** banner/title/switch — and **“Modified” never shows to the recipient**: Modified Loan shows as **🤝 Loan** (same name as original Loan; **original Loan = with Selma, shared Loan = without Selma/Other**) and Modified Summary as **📊 Summary**, in the top tab bar, tab heads, Preview and the shared link. **Only the owner knows the real Modified names** — they stay in his own top bar and 👥 Sharing window. Amounts/equations/rules unchanged.
> **v323:** **📊 Modified Summary — modern graph.** Gradient head with **% used ring**, **Budget / Expense / Left** cards, and a nice graph per item: paired **Budget (blue) / Expense (teal, red when over)** bars with % badge and Left/Over — same items, same amounts, same ＋ Add Money item. Shows the same in the main tab, 👥 Sharing window, 👁 Preview and the shared link, Dark and White. Amounts/equations/rules unchanged.
> **v322:** **All sharing tabs in one place, same as Groceries.** The sharing link opens the **main application window** — no summary-card window. Every tab given to that email is in the **top tab bar** (🛒 Groceries & Dine Out, ⛽ Petrol, 💰 Money, 🤝 Loan, 🤝 Modified Loan, 📊 Modified Summary, 🏦 Bank, 📜 My Will) and shows its **original view**; **👁 View** = original view with editing locked, **✏️ Edit** = original view and editing saves the original data (rules enforce both). Only the tabs selected for that email show; Dashboard/Preview stay owner-only. **🤝 Loan = with Selma (original), 🤝 Modified Loan = without Selma/Other.** **Publish updated `firestore.rules` once.**
> **v321:** **📊 Modified Summary — new modified sharing tab.** Budget vs Expense summary only (Item · Budget · Expense + Total) for the current month, starting with **Living, Petrol, Rent, Phone, Selma Requirement, Family Entertainment, Friends & Family**. In 👥 Sharing → 📊 Modified Summary (or 👁 Preview) the owner clicks **＋ Add Money item** to add any other Money expense item, **✕** removes one; the pick list saves owner-only and the summary copy syncs only to emails given Modified Summary View/Edit. **🤝 Modified Loan: Selma and Other are not visible** (original Loan tab keeps them). Publish updated `firestore.rules` once.
> **v320:** **👑 Owner original tabs + 🔗 Modified Loan.** In 👥 Sharing, under each email the owner gives **— / 👁 View / ✏️ Edit** for the **owner original tabs** (🛒 Groceries & Dine Out, ⛽ Petrol, 💰 Money, 🤝 Loan, 🏦 Bank, 📜 My Will), and separately for the **modified sharing tab 🤝 Modified Loan** (Pending Loan Summary format, its own name — not the original Loan tab). An old Loan approval becomes **Modified Loan only**; nobody gains the original Loan tab until the owner selects it. **🛒 Groceries is a tab in the same main/shared window** — no separate Shared Groceries button opening another window. Publish updated `firestore.rules` once.
> **v319:** **Same link — sharing link or app link.** An approved person opens the tabs selected for their email as before, and can also tap **🏠 My own budget** (on the shared link, or 👥 Sharing in the app) to create **their own budget from 0** — their own workspace (Money/Bank/Loan/Groceries/My Will all theirs, amounts start at 0, never Aafir's). **🤝 Shared tabs** switches back; the app link reopens where they last chose on that device, and the sharing link always shows the shared tabs. Owner sheet stays swatchat4 only. Amounts/equations/rules unchanged.
> **v318:** **Same tabs, View or Edit by permission.** The tabs he has are the tabs a person can **👁 View / ✏️ Edit** for their email in 👥 Sharing — no separate own-vs-sharing tab kinds in the Sharing window or Preview (one tab bar: Groceries & Dine Out, Petrol, Money, Loan, Bank, My Will). **Loan is modified for sharing** — Pending Loan Summary format on the link, Preview and Sharing window. **📊 Dashboard removed from sharing** (owner Dashboard tab unchanged; old Dashboard grants ignored, dashboard/bank totals no longer put in the shared doc). **Loan Note removed** — no Note in My Will, shared Loan, Preview or Sharing window, and the shared doc Note is cleared on next sync. Amounts/equations unchanged. Publish updated `firestore.rules` once.
> **v317:** **✍️ Note transferred to the 📜 My Will tab** — removed from the Sharing window; same click-to-edit, saves live to the bottom of the shared Loan/Dashboard copy. **Differentiate tabs:** 👑 **My own tabs** = owner's actual tabs (gold pills); 🔗 **Sharing link tabs** = the copy tabs on the shared link (teal tab bar). Both are now **in the 👥 Sharing window** (they were not there before), and the sharing tabs keep the **same format as the link — 🤝 Loan first, Aafir's Pending Loan Summary table + Note**; tap Dashboard/Petrol/Money/Bank/My Will there to see that copy. 👁 Preview card is labelled 🔗 Sharing copy, My Will 👑 My own tab. Amounts/equations/rules unchanged.
> **v316:** **No invite code in the 👥 Sharing window.** The 🔗 Invite code button/code and the Join code form are removed — access is by **approved email only** (People & tabs in the Sharing window, shared link, ✍️ Note and Preview unchanged). Existing members/editors (e.g. Selma) keep their access; nobody needs a code to join any more. **All owner tab sharing permission:** every owner tab — 📊 Dashboard, 🛒 Groceries & Dine Out, ⛽ Petrol, 💰 Money, 🤝 Loan, 🏦 Bank, 📜 My Will — has — / 👁 View / ✏️ Edit under each email (people, ＋ Add person and ⏳ Waiting approval), with one-tap **All 👁 View / All ✏️ Edit / Clear** per person, then Save tabs. Amounts/equations/rules unchanged.
>
> **v315:** **Loan tab has no sharing information.** Shared summary, people, approved link and ✍️ Note are removed from Loan; all sharing information lives in the **👥 Sharing window only** (People & tabs, shared link, Note, invite/join), with Preview unchanged. Sharing window is **compact and readable**: smaller head/cards/inputs/buttons, tab View/Edit rows two across, phone-narrow with no sideways scroll, Dark/White readable. Note still click-to-edit and saves live from the Sharing window. Amounts/equations/rules unchanged.
>
> **v314:** **All owner tabs sharing everywhere.** 👥 Sharing (labelled, header on every owner tab) selects — / 👁 View / ✏️ Edit under each email for **all** owner tabs: Dashboard, Groceries & Dine Out, Petrol, Money, Loan, Bank, My Will. Preview shows every selected copy. Petrol/Money/Bank copies (totals only, Edit = ✍️ Note) live only in that person's grant — never the owner sheet, never the shared doc. **Unwanted text hidden:** no version anywhere, no instruction/remark lines on login, Sharing, Preview or shared summary, Settings Account = email only, Bank diagnostic and updated/reloading text removed. Amounts/equations unchanged. Publish updated `firestore.rules` once.

> **v313:** **👁 Preview — new owner tab. Sharing is a window, no Sharing tab.** Two things, separate: **(1) owner actual tabs** — Dashboard / Groceries & Dine Out / Petrol / Money / Loan / Bank / My Will, owner only; **(2) sharing-purpose copies** — once the owner gives a person **👁 View or ✏️ Edit** for a tab, that person opens that shared copy (Edit = they can edit that copy: Groceries actual workspace, Loan/Dashboard Note, Will fields). **👥 Sharing opens a window** when clicked (people, email, View/Edit select per tab, shared link) — the Sharing top tab is removed. **👁 Preview tab** (owner only, after My Will): pick a person (or 👥 All) and see exactly how their shared tabs will be — only the tabs selected for them, each labelled 👁 View / ✏️ Edit, rendered the same as their link (Loan summary + Note, Dashboard + Bank inside with month selector, My Will copy, Groceries list); preview controls are disabled, nothing saves from Preview. A saved Sharing tab from before reopens on Preview. Amounts/equations/rules unchanged.

> **v312:** **👁 View or ✏️ Edit — select under each email, for each tab.** In 👥 Sharing → People & tabs (and Loan tab people, ＋ Add person, ⏳ Waiting approval) every tab row under the email now has **— / 👁 View / ✏️ Edit**: 🛒 Groceries View = look only (controls off, writes blocked in app + rules), Edit = actual workspace as before (Selma stays Edit until changed); 🤝 Loan / 📊 Dashboard View = shared copy, Edit = can also edit the ✍️ Note on that shared copy (totals stay derived, never typed over); 📜 My Will View = copy, Edit = can edit the Will fields and the owner's Will updates from it. Old grants keep their old meaning (Groceries Edit, others View) until the owner changes and Saves. **Owner sheet only swatchat4:** an approved email cannot access the owner's actual sheet/tabs and does not land in an own owner-style sheet — Groceries View/Edit opens only the owner's Groceries, Loan/Dashboard/Will-only sign-in opens only that shared copy. **Publish updated `firestore.rules` once** for modes + View/Edit + owner-sheet enforcement. Amounts/equations unchanged.
>
> **v311:** **Dark mode + White mode — all text and background change together by mode, every tab.** White is now pinned explicitly (not just the default) and Dark keeps slate page/lighter cards/white text; page, frozen panes, cards, headings, muted text, inputs (typed/placeholder/autofill/options), buttons, tabs/chips (selected = white on blue/teal in both modes), tables, Dashboard, Groceries, Money, Loan, Bank, Petrol, Sharing, My Will, shared summary, dialogs and toast all follow the mode. Fixed pairings that did not: shared-tab selected white-on-pale-blue in Dark, Bank tally row light background with white text in Dark, Sharing copy-tag dark-on-dark, inline OK/quick-plus/gold toggle/grocery add under 4.5:1, light-only month legend, and undefined colour variables. Amounts/equations/rules unchanged.

> **v310:** **Login font colour fixed — clearly visible in Dark and White.** The Email / Face ID / PIN selector was white text on a light grey background in Dark theme (undefined colour variable); now every login and lock-screen text is pinned with explicit high-contrast colours in both themes — title, labels, selector tabs (selected/unselected/disabled), typed email/password/PIN, placeholders, autofill, Sign up and error text, owner and shared alike. Amounts/equations/rules unchanged.

> **v309:** **Login — select ONE way, not all together.** Login page and lock screen (owner + shared) now have an **✉️ Email · Face ID · PIN** selector; only the selected panel shows. Face ID set up → Face panel selected and Face ID opens by itself (no passkey click); PIN only → PIN panel; neither → Email. Tapping another way switches panels; a tapped choice is never overridden. **No remarks/descriptions** on the login page, Settings quick login, Sharing tab/cards, People & tabs, My Will tab, Loan shared section or shared summary — labels, names, status and buttons only (short status/errors kept). Amounts/equations/rules unchanged.


> **v308:** **New 👥 Sharing tab — shared copies separate from actual tabs, view only.** Owner's top tabs now end 📜 My Will · **👥 Sharing** (👥 button opens this tab too; editors never see it). The Sharing tab identifies every shared copy as its own card — 🛒 Groceries **✏️ Edit** (actual workspace, e.g. Selma), 🤝 Loan / 📊 Dashboard / **📜 My Will 👁 View only** — with who can open each, plus 🔒 actual tabs not shared (Petrol/Money/Bank, Will editing). **Will and the other included tabs are transferred there**: the Will card shows a view-only preview of the Will reference. Selecting editing/viewing is in **People & tabs** in the same tab: tick a tab chip for that email (each chip now says ✏️ Edit or 👁 View only), then **Save tabs**. Ticking 📜 My Will gives that person a **My Will view-only tab on the same approved link**; the Will copy lives only inside that person's own access grant (owner + that exact email can read it — never in the Loan/Dashboard shared doc), updates when the owner edits My Will, and **nobody sees Will until the owner ticks it** (**publish updated `firestore.rules` once** for the Will tab in grants). Amounts/equations unchanged.

> **v307:** **3 login types — owner and shared alike, simple.** **1 · Email + password**, **2 · Face ID automatic** (direct, no passkey to click), **3 · PIN** (type it, it opens by itself). **Setting up a PIN stays where you are** (Settings / shared summary, still signed in, “PIN saved ✓” shown) — no more login page after entering the PIN. **Log out / Sign out with Face ID or PIN set up now locks to that Face ID/PIN login** so it logs back in directly (killing the session was why a correct PIN landed on the login page); “Use email + password instead” on the lock is the true sign-out. A correct PIN/Face also waits properly for the phone session to restore instead of giving up after 5 seconds; only if the session is truly gone on that phone does it ask for the password **once**, plainly, then Face ID/PIN is direct from then on. Amounts/equations/rules unchanged.

> **v306:** **Sharing window extra modern — select email + tabs per person.** 👥 Sharing opens a modern gradient window with the **actual owner row (👑 All tabs)** and **every actual editor already added** (e.g. Selma, even if she joined by invite code before email access): each person card shows avatar, name, **email field**, and big tap **🛒 Groceries / 🤝 Loan / 📊 Dashboard** tab chips — select, then **Save tabs**. Approved emails not joined yet merge into the same People list (no duplicates); correcting an editor's email moves the grant and drops the old email. **＋ Add person** card on top (email + tab chips), ⏳ Waiting approval cards with the same chips. Amounts/equations/rules unchanged.


> **v305:** **Login window opens Face ID automatically — owner and shared alike, no passkey to click.** The login field no longer asks the phone for passkey autofill (that was the passkey that had to be clicked), new Face ID setups are not discoverable passkeys, and opening the login/lock window asks this device's Face ID directly for the email set up on it — at once, and again when coming back to the app. If Face ID does not open: **PIN for that email** (if set up) is right there on the same window, or **Use email + password instead** with the email already filled. One honest limit: some phones/browsers still refuse to start Face ID until one tap — then the window says tap anywhere (any tap, not a passkey) or enter PIN. Amounts/equations/rules unchanged (v304 rules still apply).


> **v304:** **Shared link: one login with the approved email opens it — no Request access again inside.** The viewer's approval is now read from the owner's access grant itself (and **updated `firestore.rules` must be published once** so the grant itself allows reading the shared doc), not only from the copy of approved emails inside the shared doc that the owner's device had to sync — a stale copy was telling approved people “not approved” and showing Request access again after login. Inside, the shared summary shows **✓ Approved email: … · 🤝 Loan · 📊 Dashboard**; Request access now shows only to a person with no approval (or rejected) — never while checking, waiting, Groceries-only, or already approved (approved-but-still-opening re-checks by itself). Removing a grant closes the tabs at once. Owner side: adding/approving a person can no longer be overwritten by an access-list load that started before the save, and a failed approved-list push is no longer marked synced. Amounts/equations unchanged.

> **v303:** **Opening the login page opens Face ID automatically — owner and shared link alike.** If Face ID/PIN was set up on this device (including older v299–v302 setups, found automatically), the login page starts Face ID by itself at once, before the session even restores; success goes straight into the owner app or the shared Loan/Dashboard tabs. If the phone/browser refuses auto-start without a tap (a browser rule no page can bypass), the lock screen says **“Tap anywhere — Face ID will open”** and the first tap anywhere opens it — no button to hunt for; a **🔐 Face ID / PIN** button also sits on the login form. Signed out completely: Face ID success then tries the phone's saved password silently (Chrome/Android), else lands on the password box for Face ID Keychain fill — the app still stores no password, and true passwordless login would need a backend. Choosing **Use password instead** or logging out does not bounce straight back into Face ID in the same session. Amounts/equations/rules unchanged (v302 rules still apply).
>
> **v302:** **No verification email — approved access works.** The verification-email gate is removed everywhere: sign-up no longer sends a verification email and never shows “tap the link / Resend / I verified”, existing unverified accounts are not blocked, the shared Loan/Dashboard link and Groceries grant claim no longer check `emailVerified`, and **updated `firestore.rules` must be published once** (approved exact email in `allowedEmails` / access grant is enough — `email_verified` is no longer required for the shared link, Groceries self-join, or access requests). So a person the owner **already added** just signs up / signs in with that exact email and their own password and their approved tabs open. Amounts/equations unchanged.
>

> **v301:** **Approved shared access fixed.** A sync that ran before the access list loaded could wipe approved emails from the shared link (`allowedEmails=[]`) and nothing re-synced after — now approved emails are preserved on every sync, pushed to the same link as soon as the list loads / a person is added or approved (even if Money/link was not ready yet), and each approved row shows its tabs (e.g. **🛒 Groceries only** — Selma opens the app Groceries, not Loan/Dashboard; new access defaults to Groceries only). **Adding people in Loan tab** too (🔐 People who can open this link) as well as Sharing. **Sharing is a separate modern window** (👥, ✕/backdrop/Esc closes) with a waiting-approval badge on 👥; opening it re-checks requests. **Request access:** tap on the link → it arrives in the owner's 👥 Sharing → **⏳ Waiting approval** → owner approves there; the waiting page re-checks itself every 30s and has **↻ Check again**, shows exact status (waiting / approved / Groceries only / verify email), and re-request after rejection works (**publish updated `firestore.rules` once**). Shared viewers with an unverified email now get Resend / I verified instead of silent “not approved”. **Face ID/PIN automatic next time** for owner and shared viewer (Face ID starts by itself, PIN pad focuses; tap button if the phone wants a tap), and login uses proper email/password autofill so the phone can save the password (iCloud Keychain / Google Password Manager) — no password stored by the app. Amounts/equations unchanged.
>
> **v300:** **Access list fixed — no red rules message.** In 👥 Sharing → 🔐 Access by email, a failed access-list load no longer sticks as “Access list needs the updated Firestore rules published once” for the whole session: grants and waiting-approval requests now load independently (one failing cannot blank the other), a failure shows a plain “could not load yet — tap Retry” hint with a **Retry** button and auto-retries with backoff when Sharing is shown again (throttled, no quota loop), and an email the owner just added/removed shows in the list at once even if the reload is slow. Amounts/equations/rules unchanged (rules were published with v299).
>
> **v299:** **Face ID / PIN quick login** (Settings → Quick login; also on the shared summary): set up Face ID (device biometric) and/or a 4–6 digit PIN on each device — reopening the app unlocks with Face ID/PIN instead of typing the password; locks again after 5 minutes away or Lock now. No password is stored on the device; Log out still needs the password next time. **Sign-up in good format:** full name + real email + own password (8+), then **email verification** (link sent to that email; Resend / I verified — continue on the login screen). Existing accounts are not locked out. **Shared tabs by approved email:** owner adds a person's email in 👥 Sharing → **Access by email** and chooses **🛒 Groceries / 🤝 Loan / 📊 Dashboard** per person; they sign up with that exact email, set their own password, verify — only those tabs open (Groceries joins the workspace; Loan/Dashboard open on the same shared link, only the approved tab(s) shown). Anyone else opening the link must sign in and can **Request access**; owner approves/rejects with tab choices in Sharing. Old snapshot links no longer show data. **Publish updated `firestore.rules` once** — until then access list/shared link cannot save the approved emails. **📜 My Will** new owner-only tab: will reference/number, date, original/copy location, executor + contact, witnesses, lawyer, notes — auto-saves to the owner-only Money collection, never in the shared link, editors never see it. Amounts/equations unchanged.
>

> **v298:** **Loan removed from the shared Dashboard.** Same link, 🤝 Loan tab first / 📊 Dashboard second, view only, asks nothing. The Dashboard tab no longer shows the 🤝 Loan summary cards / Active / Projected list — it keeps the month selector same as owner Dashboard, Budget/Actual End hero with In hand/Tally/net, 💰 Money Budget → Actual cash-flow equation, End Balance · Budget monthly chips + Lowest forecast, and 🏦 Bank inside Dashboard. Loan summary data is no longer put in the shared doc, and the viewer strips it from an old doc. The 🤝 Loan tab (Aafir's Pending Loan Summary + ✍️ Note) and the owner Dashboard Loan summary are unchanged. Still no alerts, KPI cards, expense rows/items, graph, Groceries or Petrol in the shared Dashboard. Amounts/equations/rules unchanged.
>

> **v297:** **Shared link Dashboard trimmed + Month same as owner Dashboard.** Same link, Loan first / Dashboard second, view only, asks nothing. Dashboard top now has the **same month selector as his Dashboard**: **‹ month pill ›** (year pills + Jan–Dec grid, Past / This month / Forecast, has-data dots, ✓ selected) and **📍 Now** when another month shows; only shared months (previous, current, forecast) can be picked, other grid months disabled. **Removed from shared Dashboard: alerts** (Loan to adjust in expense, Forecast low, etc.), **Starting/Income/Expenses/End KPI cards**, **Expenses · Budget → Actual / Budget left / Budget Adjustment rows**, and the **Last 6 months graph** (graph/adjustment data no longer put in the shared doc). Kept: Budget/Actual End hero with In hand/Tally/net, 💰 Money Budget → Actual cash-flow equation (1 · Budget then 2 · Actual), End Balance · Budget monthly chips + Lowest forecast, 🤝 Loan, 🏦 Bank inside Dashboard. Still no expense items, no Groceries, no Petrol. Owner Dashboard unchanged. Amounts/equations/rules unchanged.
>

> **v296:** **Shared link Dashboard is now his SAME owner Dashboard.** Same link, Loan first / Dashboard second, view only, asks nothing. Dashboard tab presents the owner Dashboard the same way: Budget/Actual End hero with In hand / Tally / Budget net / Actual net, alerts, Starting/Income/Expenses/End KPIs (Budget with Actual under), 💰 Money — Budget → Actual cash flow (1 · Budget then 2 · Actual, Expenses Budget → Actual, Budget left, Budget Adjustment variance), 📈 Last 6 months · Budget → Actual same graph, End Balance · Budget monthly chips (tap changes shared month) + Lowest forecast, 🤝 Loan summary cards + Active/Projected, 🏦 Bank — where money sits (account bars, Total in hand, Tally, rate). **Not shown/shared: expense items** (no “Where money went” categories — totals only in the shared doc, viewer strips any detail), **no Groceries & Dine Out card, no Petrol card** (nor their alerts). An old shared doc shows what it has with “updating…” for the rest until the owner app opens once on v296 and re-syncs the same link. Amounts/equations/rules unchanged.

> **v295:** **Dashboard phone size everywhere — PC same as phone.** Owner Dashboard is one centred phone-width column (430px max) on PC and phone alike, with the pretty phone layout at every width: Budget/Actual hero with In hand/Tally/net panel, 2-column KPIs, cash-flow tag above the equation, stacked Groceries/Petrol, 2-column Loan cards, Last 6 months graph and 3-across End Balance Budget monthly chips — no wide PC layout, no sideways scroll. Shared link card is the same phone width. Amounts/equations/handlers/sync/rules unchanged.

> **v294:** **Shared link Dashboard now presents the owner dashboard in short form.** Same link, Loan first / Dashboard second. Dashboard tab: **1 · Budget End / 2 · Actual End** hero with Actual − Budget, **💰 Cash flow** 1 · Budget then 2 · Actual (Starting balance + Income − Expense = End Balance, totals only — still **no expense details**, no categories/items), **📈 Last 6 months · Budget → Actual** with the **same graph** as owner Dashboard (Actual Income/Expenses bars, Actual End line, B = Budget End / A = Actual End under each month), End Balance Budget monthly chips (B big, A under previous/current), **🤝 Loan** summary cards (same cards as owner Dashboard: Planned give/take, Planned balance, Actual to pay cash + 🪙 gold, Actual balance, To adjust, Next planned) + Active list, then 🏦 Bank inside Dashboard. Phone narrow, no sideways scroll. An old shared doc shows Budget + “updating…” until the owner app opens once on v294 and re-syncs the same link. Amounts/equations/rules unchanged.

> **v293:** **Owner edit now appears on the shared link, and the owner app comes back.** A Budget edit (Money / End Balance window) pushes Loan + Dashboard budget totals + Bank to the same shared link directly after saving; own pending-write snapshots sync too (the server-ack snapshot is metadata-only and could be deduped away, leaving Dashboard shared stale). Opening the share link on the owner's own device no longer traps him in the summary: a bare app open on a signed-in device goes to the owner app, the shared view has a clear **👑 Owner — open my app** button, and a viewer-only device still reopens the summary asking nothing. Shared Dashboard stays Budget-only totals, no expense details. Amounts/equations/rules unchanged.

> **v292:** **Shared link tabs reordered: 🤝 Loan first, 📊 Dashboard second — Bank inside Dashboard, no separate Bank tab.** The same view-only link opens on Loan (Aafir's Pending Loan Summary + ✍️ Note); Dashboard shows the Budget-only Shared Summary (Starting balance + Income − Expense = End Balance, End Balance Budget monthly) with 🏦 Bank account balances + Total in hand + rate below it in the same tab. No expense details shared. Amounts/equations/sync/rules unchanged.

> **v291:** **Shared link: Dashboard · Loan · Bank tabs.** The same view-only link already given for Loan now opens **Aafir's Shared Summary** with tabs on top — **📊 Dashboard | 🤝 Loan | 🏦 Bank** (no username/password, view only). Dashboard is **not** the full dashboard: **Shared Summary, Budget only** — Starting balance + Income − Expense = End Balance for the month, plus End Balance Budget monthly (previous, current, every forecast; tap a month). **No expense details** (no categories/items/Actual) are put in the shared doc. Loan tab is Aafir's Pending Loan Summary + ✍️ Note exactly as shared before. Bank tab shows account balances + Total in hand + rate. Same link updates live; publish updated `firestore.rules` once (new `shared` field) — until then Loan/Note stay live and Dashboard/Bank retry with a visible status. Amounts/equations unchanged.

> **v290:** **Dashboard month like Money tab + End Balance Budget monthly.** Dashboard top now has the same month selector as Money: **‹ month pill ›** with year pills + Jan–Dec grid (Past / This month / Forecast, has-data dots) and **📍 Now** when another month is shown; changing it sets every tab to that month. End Balance section shows **Budget monthly**: previous, current and every forecast month chip with **B = Budget End** big first and Actual End under it (Budget End only for forecast); tap a month to open Dashboard on it. Amounts, equations, sync and rules unchanged.
>
> **v289:** **Dashboard based on Budget, then Actual — cash flow clear.** Hero shows **1 · Budget End Balance** then **2 · Actual End Balance** with Actual − Budget, Budget net then Actual net. KPIs are Starting / Income / Expenses / End **Budget** with Actual under each. Money card is **Budget → Actual cash flow**: two equation rows, **1 · Budget** Starting + Income − Expenses = End, then **2 · Actual** same order, Actual − Budget End, Expenses Budget → Actual and Budget left. Where money went shows **Budget · Actual** per category; last 6 months shows **B Budget End** then **A Actual End**; Loan summary shows Budget planned cards before Actual cards. Amounts, equations, sync and rules unchanged.

> **v288:** **Selma gold Taken 0 / Planned wrong + Note missing — all shared things checked.** Gold record value no longer reads 0 when its fixed-rate field is missing: value = grams × fixed rate, else the SAR amount stored on the record (rate = value ÷ grams), so Selma 23.03g Taken shows its amount and cash Pending/Taken/Given/To settle exclude the gold part everywhere (Loan, End Balance, Dashboard, shared link); Planned = grams owed × actual current Malabar Qatar 22K rate × (1 + making %), Date not planned when no plan. “Already in loan amount” with a blank rate now derives the fixed rate from that month's loan amount for the person instead of recording rate 0. Shared link: a sync from a device whose Note has not loaded can no longer wipe the shared ✍️ Note (preserved and healed back to the owner doc; only an explicit clear in the Note editor empties it), creating/copying the link no longer overwrites the owner Note with empty, and old unmarked shared rows separate gold from Pending **and** Taken/Given in the viewer. Groceries invite/editor sharing, view-only link (no username/password), snapshot link and live update checked unchanged. Amounts/equations/rules unchanged.

> **v287:** **Shared Loan link updates + ✍️ Note really shared.** Root causes: sync only ran when Loan/Dashboard rendered (edits in End Balance/Money/gold left the same shared link stale); a write that failed WITH the Note silently retried WITHOUT it and was marked done in localStorage, so rows updated but the Note never reached viewers and the saved hash blocked re-sync; failed writes never retried. Now every server-confirmed Money/Loan change syncs the shared doc, the done-hash is memory-only, the Note is verified in the written doc (REST, then SDK, rows-only only as last resort with visible “Note not shared yet — retrying…”), failures retry with backoff, and “✓ Saved live” shows only once the Note is verified shared. The open shared view also re-reads the doc from the server every 45s while visible (dead-listener proof) without a Loading flicker. Amounts, equations and rules unchanged.

> **v286:** **Gold records same as money loan — simple.** The ＋ Loan form now starts with one choice: **💵 Money / 🪙 Gold**. Money shows only Budget + Actual; Gold shows only grams, rate (Malabar Qatar prefilled), making % (settle only), date and Equal month — no money boxes, no mixed fields. Gold Taken/Given, date and Equal month work exactly like money: current/past date records Taken/Given, future date or Equal month records **Planned** (that month shows as the date, none = Date not planned), cash loan stays separate and unchanged in display. Gold bar ＋ Gold taken / − Gold given / 📅 Plan give opens the form already in Gold. “Already in loan amount” (was Gold part only) only for gold already counted inside an existing loan amount. Amounts, equations and sync unchanged.
>
> **v285:** **Share link live update — forced.** A published update now reaches the share link by itself: newly copied links carry `&live=v285` (fresh URL, no stale WhatsApp/Safari/GitHub Pages cache serving the old username/password window), and the viewer checks the live `sw.js` with a unique no-store URL on open, on return to the tab, on reconnect and every minute while visible — a newer version forces one cache-busting reload keeping the token, and if old code still lands, app caches are deleted and the stale worker unregistered before retrying. Fixed the reload guard that was keyed to the running version and blocked a second update in one session. Rows also revive live after iOS suspends the tab (re-subscribe on visible/focus/online/pageshow, auto-retry on listener error, previous listener unsubscribed), and “updated” now shows date + time. Amounts, equations and sync unchanged.
>
> **v284:** **Share link username/password stuck — fixed.** First open was fine, then reopening stuck on the username window: reopening from the home-screen icon / browser restore drops `?loan=…#loan=…` and lands on the bare start_url = login. The share view is now remembered on that device, so a bare reopen returns straight to Aafir's Pending Loan Summary and asks nothing (no username, no password); the early page script marks it before paint so login never flashes. Share boot also registers/checks the service-worker update (it used to return before that code, leaving old cached code on share-only phones), back/forward-cache restores re-render the summary, and a small **Family Basket sign in** link at the bottom of the summary clears the remembered view so the owner is never trapped. Amounts, equations and sync unchanged.
>
> **v283:** **Gold repay add — gold completely separate from cash person.** Gold bar (owner) has **＋ Gold taken / − Gold given / 📅 Plan give** — one tap fills the ＋ Loan form with the person, enter grams + rate, Add records it separate from cash Taken/Given. **Gold part only** now follows Taken/Given (repay reduces gold, cash unchanged) and a future date records **Planned**. Future gold Budget is Planned only (no auto Actual now). Planned gold = forecast give still outstanding that month (a Given recorded today is never also Planned); planned month shows as the date, no planned record = **Planned amount · Date not planned**. Gold bar always shows Taken / Given / Planned, phone one view. Money equations unchanged.
>
> **v282:** **Shared Loan link asks nothing.** Opening Aafir's Pending Loan Summary link shows the summary view-only directly — no username, no password, no sign-in prompt: the login form is removed from the page before it can appear, and the link carries its token in both query and hash so either part surviving a redirect/app-open still opens it. Fixed: generated tokens are 18 characters but the viewer required 20+, rejecting every real live link; and the Note field was missing from `firestore.rules`, so live-link writes failed and fell back to a long snapshot link — rules now allow `note` (publish updated `firestore.rules` once), and the app retries without the note until then so the short live link always works. Amounts, equations and sync unchanged.
>
> **v281:** **Gold very simple — phone one view.** The gold bar under the person is no longer one long sideways-scrolling line. Under **🪙 Gold · Name** (settle month / Date not planned at the right) only: **Taken** grams = amount, **Given** only when some gold was given back, **Planned** grams = actual calculated amount at the current Malabar Qatar 22K rate, and one small calculation line `grams × SAR/g rate + making % · Malabar Qatar QAR/g` (tap rate to edit, ↻ updates, owner view). No variance/auto/date text. Same simple bar in Loan tab, End Balance window, Dashboard and Aafir's Pending Loan Summary shared link. Amounts, equations and sync unchanged.
>
> **v280:** **Clear unwanted Firebase reads.** Idle app no longer restarts all listeners on resume (was: no data change for 10 min = “stale” = full re-read of Money/History/Dine Out/Items/Family on ordinary phone resumes — main cause of ~15k reads/day); auto-restart only after 6h with no server snapshot, live listeners reconnect and deliver only changed docs, manual green-dot tap still forces a full refresh. Catalogue (~769 items) cache 24h → **7 days** (new seed catalogue or manual refresh refetches at once; own edits still update cache). Other workspaces' stale catalogue caches cleared on device. No data, entries, equations or rules changed.
>

> **v279:** **Gold separate for all persons.** Cash Pending / Taken / Given / To settle exclude the gold part everywhere (Loan tab, End Balance window, Dashboard, Aafir's Pending Loan Summary + shared link, whole history) — Selma book 6,227.72 − gold 5,096.00 = cash Pending/To settle **1,131.72** (Taken 1,158.15 − Given 26.43), gold only in its bar. Shared rows saved before separation are separated in the viewer too. **Gold = one line item:** `🪙 Gold · Name · Taken g = value · Given g = value · Planned g · month/Date not planned = value · Malabar Qatar 22K rate + making % · variance`, Planned calculated at the actual current rate.
>
> **v278:** **Loan shared summary → 👁️ Aafir's Pending Loan Summary.** The Loan tab section, shared view-only title and label now read **Aafir's Pending Loan Summary**. Same rows, gold bar, ✍️ Note and live view-only link; nothing else changed.
>

> **v277:** **Your description → ✍️ Note.** In the Loan shared summary, the click-to-edit live-save text at the bottom is now labelled **✍️ Note** (was Your description). Same text, same live save to the shared view-only link; nothing else changed.
>

> **v276:** **Gold fully separate from the name description; settle at the actual current rate.** Cash **Pending / Taken / Given / To settle** under the name (Loan tab Details, End Balance window, Dashboard My Loan summary, Loan shared summary) now **exclude the gold part** — gold Taken / Given / To settle show **only in the separate 🪙 gold bar under the person** (now also under the Loan tab and End Balance window rows, with tap-edit rate + ↻ update). Gold **settle amount = grams owed × actual current Malabar Qatar 22K rate (SAR) × (1 + making %)**, recalculated every time it shows: the fetched current rate wins over any stored rate (manual edit respected 24h), making % is the weighted % on the Taken gold (part Given back does not raise it), and the bar shows the planned settle month or **Date not planned**, rate date and variance. Example: cash Taken 30,000 incl. gold 22,000 → cash Pending/Taken 8,000, gold bar Taken 22g separate, To settle at today's Malabar Qatar rate + making %. Dashboard Actual to pay = cash + gold settle at current rate. Money amounts, Planned/Actual cells and equations unchanged (gold still posts at its fixed transaction rate).
>

> **v275:** **Description — click to edit, saves live.** In the Loan shared summary, **✍️ Your description** now shows as plain text (or **Tap to write** when empty). Click/tap it to edit; typing **saves live** (small **Saving… / ✓ Saved live** status) and the shared view-only link follows at once. **✓ Done** (or Esc) closes back to plain text. No always-open box.
>
> **v274:** **Gold is a separate item + Loan shared summary.** The gold part is **removed from the cash Taken / Given amounts** (Loan Details, Dashboard My Loan summary, shared summary, whole history) — gold shows only in its own **gold bar** with its own Taken / Given / To settle, so it is not counted inside Taken/Given and again in the bar. Only gold taken/given inside the same current cycle is removed from the cycle Taken/Given; cash-only remainder of zero shows **—**. Money amounts, pending total and equations are unchanged. **Current pending** is renamed **👁️ Loan shared summary** (Loan tab section, shared view title and label).
>
> **v273:** **Your own description at the bottom of the shared Loan.** In the Loan tab, under 👁️ Current pending, a **✍️ Your description** box — type your own text (auto-saves, up to 2000 characters). It shows at the **bottom** of the shared view-only link exactly as typed, line breaks kept, and updates live when changed; snapshot links carry it too. Empty = nothing shown. Stored owner-only with the share token and in the shared summary; clearing the box removes it from the shared view. Entries/equations/sync otherwise unchanged.
>
> **v272:** **Gold making charge only when settling + Malabar Qatar 22K + shared Taken/Given/To settle.** Amount included at Taken/Given time has **no making charge**: Budget = Actual = grams × fixed rate at that time. Making % (form label **Making % (settle)**) is considered only in the **to-settle value** = grams owed × Malabar Qatar 22K now × (1 + making %); **variance** = settle value − (Taken − Given amount), shown, not posted. Automatic rate is now **Malabar Qatar 22K** (Qatar row, QAR/g — 402.00 QAR/g on 01/01/2027) converted to SAR at his workbook Qatar rate **×1.03** (= 414.06 SAR/g) for loan amounts; both rates are shown. Shared summary columns are **Name · Pending | Taken | Given | To settle** (Given in the middle); with no planned given date, To settle shows the **balance amount · Date not planned**. Gold bar/Details show **Taken g = amount · Given g = amount · To settle g · Malabar Qatar 22K … +making % = settle value · variance**. Existing amounts are not rewritten; a gold amount typed in v271 with making included stays until that record is edited (edit now recalculates without making). Entries/equations/sync otherwise unchanged.
>

> **v271:** **Gold rate fixed at transaction time + making charge %.** Each gold Taken/Given record keeps its own **gold rate SAR/g at that time** — the automatic Malabar 22K rate never overwrites it and is used only to calculate the **current** value. New **Making charge %** in the ＋ Loan form and record edit: **Actual = grams × fixed rate × (1 + making %)** (Budget = grams × fixed rate), and current value = grams owed × Malabar now × (1 + making %). Details, gold bar (Dashboard + shared summary) and record rows show grams @ fixed rate + making % and Malabar now = current value with diff. Existing gold records keep their amounts (making 0% until edited). Entries/equations/sync otherwise unchanged.
>
> **v270:** **Previous Loan editable.** Every previous month's Loan can now be edited — not only last month: pick any previous month in the Loan tab (month select same as Money) and Planned/Actual cells, ＋ add, records (tap-edit/delete), person/schedule delete and the ＋ Loan form (any date; Budget + Equal month dropdowns list every month) all work, even when that month is frozen for expenses. Whole-history month rows are click-edit cells too, and the End Balance window Loan section edits in any month. Undo/Redo of a Loan edit works in a frozen month; Money/Groceries/Petrol freeze is unchanged (a Money new item still follows the freeze), Splitwise still follows its Bank balance, and the shared summary stays current pending only. Entries/equations/sync unchanged.

> **v269:** **Loan tab month select same as Money tab.** The Loan header now uses the same month selector as Money: **‹ › arrows** around the tap-to-open month pill (**January 2027 · 📍 Now ▾**) opening the same popover — **📍 Current month** button, year pills with ‹ ›, Jan–Dec grid with Past/This month/Forecast colours and has-data dots — plus **📍 Now** beside it when another month shows. Picking any previous/current/forecast month shows that month's Loan (previous all months, frozen/read-only except previous-month Loan editing, as before). Entries/equations/sync unchanged.
>
> **v268:** **Loan Taken/Given by typed sign + whole history.** In the ＋ Loan form type **+ = Taken**, **− = Given** in Budget and Actual — the typed sign records (an explicit + wins even while Given is selected; no sign typed uses the ＋ Taken / − Given toggle; gold-derived amount follows the toggle). Preview reads Budget/Actual Taken/Given. **Previous all months:** Loan month arrows go back through every previous month (same view, frozen/read-only except previous-month Loan), tapping a person opens their **whole history** — every month Planned/Actual/running Balance, Taken/Given/Balance totals and every record with its date — and a compact **🕘 History** person selector checks settled persons too. Main list and shared summary stay current pending/active only; entries/equations/sync unchanged.
>
> **v267:** **Loan input modern and easy.** The ＋ Loan form (Loan tab + End Balance window) is a clear card: **＋ Take / − Give** toggle (no minus to type), active-person chips to tap, Person / Budget / Actual (= Budget button) / Date / Budget month / Equal month / gold grams / Malabar rate / Gold part only in grouped rows, a live preview line (person · Budget · Equal · Actual · gold value) and a big ＋ Add loan button. Same Budget-first record, Equal month, Actual, gold and full-decimal save as before; entries/equations/sync unchanged.
>
> **v266:** **End Balance month select changes every tab.** Tapping a month in any End Balance strip/list — Money chips/☰ All, Loan End strip, Dashboard Forecast End Balance chips, or the End Balance window chips/list — sets Dashboard, Groceries & Dine Out, Petrol, Money, Loan and Bank all to that month (Dashboard now shows the selected month, not always current; Loan no longer resets to current on open). Money/window taps still open the expenses window for that month. **Previous loans section removed** from the Loan tab (main list and shared summary stay current pending/active only). Entries/equations/sync unchanged.
>
> **v265:** **Previous loans easy to check in the Loan tab.** Under Current pending there is a collapsed **🕘 Previous loans — Check all** button (owner only, never shared). Open it to search any person, settled included: Taken / Given / Balance for all previous months, tap a name for every month (Planned / Actual / running Balance) and every record with its date. The main Loan list and shared summary stay current pending/active only; nothing is posted or changed.
>
> **v264:** **Summary gold bar shows separately.** In the 📊 My Loan summary (Dashboard) and the 👁️ shared Current pending summary, gold is no longer inline text in the person's pending/active line — it is its own full-width **🪙 Gold bar** under that person: name · grams · Malabar rate/g = value · diff. Loan Details gold line, amounts, equations and sync unchanged.
>
> **v263:** **No descriptions.** The text under **🪙 Gold part only** ("already in loan — mention only, no amount change…") is gone — label + tick only — and "(return gold)" is removed from the Loan Details gold line, My Loan summary and shared summary. Descriptive helper text removed everywhere else too: "variance only / freeze when fixed" (now just ⏳ pending / ✓ frozen), "tap Budget to edit", "more below in the table", section-label suffixes (＋ Loan, 👁️ Current pending, 📊 My Loan summary, ⚖️ End Balance, Forecast End Balance, Where money went), descriptive placeholders ("gold only", "(gold: auto)", "e.g. Cable") and the page meta description. Labels, amounts, dates, status and warnings stay. Entries/equations/sync unchanged.
>
> **v262:** **Malabar 22K gold rate updates automatically.** The app fetches the Malabar retail gold-rate page (Saudi Arabia 22kt/gm SAR — 408.00 SAR/g on 01/01/2027) when a gold loan line shows and the cached rate is over 3 hours old, direct first then read-only proxies, with a sanity check (range + under 20% move) so a page change cannot write a wrong rate; only the public rate page is requested, no user data sent. A changed rate updates the latest gold record per person once (phone/PC + shared summary follow, unchanged = zero writes); the Loan Details line reads **Malabar 22K auto rate/g · date** with a ↻ update-now button, and the Loan add form prefills the auto rate. Tap-edit still works and is respected for 24 hours; if the fetch fails the last known rate stays with its date. Entries/equations/sync unchanged.
>
> **v261:** **Font colour + background contrast fixed on every tab.** The v256 dark palette sat on a near-black navy page with blue/indigo font, and older hardcoded colours leaked through (white surfaces in dark, dark text on dark, bright-cyan selected ends at 3.68:1). Dark page is now lifted slate (not black) with lighter cards, white ink and pale-slate muted text; light keeps white cards with dark navy ink; selected/active states are white on blue-700/teal-800 in both themes. Every surface + font pairing is re-pinned for Dashboard, Groceries & Dine Out, Petrol, Money, Loan, Bank, login, settings, dialogs and the loan share view; amount inputs stay distinct amber with readable text. Contrast-audited: dark ink 12.86:1, dark muted 8.66:1, light ink 16.27:1, light muted 7.58:1, selected white 6.70:1 — all text pairings >= 5.02:1. Layout/entries/equations/sync unchanged.
>
> **v260:** **Budget End Balance appears in every End Balance list, previous month included.** Money End Balance chips (◀ previous month first) show **B = Budget End** under the End amount and the ☰ All list has **Month | Budget End | Actual End** columns; the End Balance window strip and full list name **Budget End / Actual End** (previous month first); Loan tab End chips and Dashboard forecast chips (◀ previous month included) also show Budget End. **Loan summary active = any balance to settle, give or take** — Rayees/Father are no longer missing (the old filter kept only amount owed > 0): a negative balance (given more than taken) or a planned take/give ahead is active in the Loan list, 📊 My Loan summary (now listing every active person by name with Pending/Balance, Taken/Given month, and only the month(s) included to settle that balance) and the 👁️ shared summary (Planned column shows every settle month). Settled-to-zero with nothing planned stays hidden. **🪙 Gold part included with the loan:** tick **Gold part only** in the Loan add form with grams + Malabar rate to mention e.g. Selma's part gold without changing any loan amount (detail-only, nothing posted); Details, My Loan summary and shared summary all mention **part gold grams · Malabar rate = value (return gold)**. Entries/equations/sync unchanged.
>
> **v259:** **Loan description = current pending only.** Taken / Given amounts and dates, Budget balance and Planned balance in the Loan Details column, the 📊 My Loan summary and the 👁️ shared summary now count only the **current pending cycle** — from after the last month where both actual and budget balances settled back to zero. A previous settled loan never mixes in: e.g. **Rayees pending 1,500** shows Pending 1,500 · Taken 1,500 (its month/date) · Given — until he gives toward this loan, not the old settled taken/given amounts. Partial give toward the current loan shows as Given; Projected shows only planned amounts still outstanding ahead (this month's already-taken budget is not projected again; a planned give partly given shows the remainder), and Planned balance 0.00 ✓ when equalled; a forecast-only person reads “No pending · Planned ahead”, not Settled history. Net pending/actual balance, Money equations, entries and sync unchanged.
>
> **v258:** **Money Budget now visibly calculates with End Balance.** Starting · Income · Expenses · End Balance are together **small in the green balance header**, Budget **and** Actual for each (B/A), with Budget and Actual equation lines under it — a Budget input in Money or in the End Balance window moves Budget Income/Expenses and **Budget End** at once (before the big End was Actual only, so Budget looked stuck); End Balance window top also shows the Budget equation. **Loan share = current pending, active only:** one row per active person (actual still owed), columns **Name·Pending | Taken month+amount | Given month+amount | Planned month+amount** (e.g. Father Given month, Planned give month), view-only link, no End Balance/edit; settled/forecast-only persons are not shared. **🪙 Gold loan:** record grams + Malabar SAR/g in the Loan add form (SAR auto = grams × rate, Budget+Actual), or edit an existing record to 🪙 Gold g with grams/rate; Details shows grams @ borrow rate = borrow value, **Malabar now (tap to update rate)** = value now and diff — return is gold at the actual price then, not the old riyal; shared summary shows gold grams/Malabar value. Full-decimal calculation, 2-decimal display; entries/equations/sync unchanged.

> **v257:** **Total Income / Total Expenses clear summary in the Money header** (sticky, under End Balance/Starting, above In hand/Tally and search): 💵 Total Income and 🧾 Total Expenses cards — Actual first (Budget first in forecast), Budget, Bal in plain words (Still to receive / Received vs Budget; Budget left / Over budget), % received/used with progress bar — plus one equation line **Starting + Income − Expenses = End** with **Net saved/short**. Same comp[3]/comp[4] as the TOTAL rows, no copied totals. Tap Income → Income category, tap Expenses → Total Expenses breakdown. Entries/equations/sync unchanged.

> **v256:** **Advanced clear Dashboard + modern colours everywhere.** Dashboard now answers at a glance: hero End Balance vs Budget with month progress/days left, In hand, Tally and Net; attention pills only for real issues (tally, pending adjustment, food/petrol over or fast pace, loan to adjust, forecast dip) or ✓ All clear; KPI cards Starting/Income/Expenses/Budget left; 💰 cash-flow equation Starting + Income − Expenses = End, expenses-budget pace and top categories Actual vs Budget with left/over; 📈 last-6-months Income vs Expenses bars with End Balance line and forecast chips with lowest month; 🛒/🍽️ and ⛽ cards with remaining per day left; 🤝 Loan pending summary; 🏦 Bank accounts with share bars. **Colours changed everywhere:** modern navy/indigo + teal primary, amber warning, coral expense, violet forecast, soft blue-grey page/white cards in light theme and deep navy-slate in dark theme, clear contrast in both; amount inputs keep amber. Every figure still comes from its own tab source. Entries/equations/sync/share unchanged.

> **v255:** **Starting Balance now sits in the green Money header** itself — End Balance · Starting Balance · Budget end · Adjustment — for every month, not only down in the Income section (the Starting row stays there too). Current/past months show the Actual starting, forecast months the Budget starting, from the same comp[2] chain, so January Starting reads 10,676.59 in the green part once December is frozen. Entries/equations/sync unchanged.

> **v254:** Loan person modifications verified end to end and two gaps fixed. **Fixed position:** sheet persons keep sheet order and custom persons follow in name order — order no longer depends on amounts, plan-creation month or sync order, so changing an amount never moves a person. **Details column** (no End column in Loan rows, no description under the name) shows Pending, Planned balance (0.00 ✓ when take = give-back equalled) / Budget balance in the End Balance window, Actual balance (carries every month until settled), Remaining to pay · To adjust in expense, Taken amount + date, Given amount + date, and now **every Projected amount + date** (each planned month, exact record date when planned that way), not only the next one. Planned/Actual and record amounts are plain text — editor opens only on click, same Money inline input, full-decimal back-reading. Loan list/summary/share show pending amounts only; 👁️ share below the Loan list is Name · Month · Amount Taken/Given/Planned, view-only by link, no End Balance/balances/edit; Groceries & Dine Out sharing unchanged; 📊 Dashboard (owner only) holds the exclusive all-tab summary including My Loan summary. Money Entries stay at the bottom, Starting Balance stays in Money. Entries/equations/sync/rules unchanged.

> **v253:** New owner-only **📊 Dashboard** tab — one modern summary for every tab: hero End Balance / In hand / Tally, 💰 Money (Starting, Income, Expenses, End Balance, Budget Adjustment variance pending/frozen, forecast End Balance chips), 🛒 Groceries & 🍽️ Dine Out (one pool Budget/Spent/Remaining + split), ⛽ Petrol (Budget/Actual/Remaining, fills/litres/avg), 🤝 Loan and 🏦 Bank (every account, Total in hand, Tally, rate). Every figure comes from the same source as its own tab, never a copied total. Tap a card head to open that tab; forecast chips open that Money month. The **📊 My Loan summary moved here** from under the Loan tab (pending only, unchanged); the 👁️ view-only Loan share stays under Loan. Dashboard is owner-only — shared editors never see it (same guard as Money/Petrol/Loan/Bank) — and can be picked as Settings → Start tab. Entries/equations/sync/share unchanged.

> **v252:** No description under a Loan person's name — the name stands alone in the Loan tab and the End Balance window Loan rows. All information that sat under the name (Pending/Settled, Planned balance / Budget balance, Actual balance, Remaining to pay · To adjust in expense) moved into the dates column with Taken / Given / Projected, and that column is renamed **Dates → Details** because it now holds balances and remaining amounts, not only dates. The duplicate "bal" subtext under Actual is gone (Actual balance is in Details). Details column widened, name column narrowed. Entries/equations/sync/share unchanged.

> **v251:** Loan tab shows pending amounts only — not all persons. A person shows only while actual money is still to pay or a planned take/give-back is still ahead; settled and overpaid persons are hidden from the Loan list, the 📊 My Loan summary (pending only, no settled count, totals from pending persons) and the 👁️ share summary. Total row is Total pending; empty list shows “No pending loan amounts ✓”. The add form still accepts any name, so a settled person can be recorded again and then appears as pending. End Balance window Loan unchanged (previous month still checkable/editable there).

> **v250:** Loan persons stay in FIXED sheet position — changing an amount never moves anyone. End column removed from Loan list and End Balance window Loan rows; new Dates column shows Taken / Given / Projected (amount + date) per person. Planned balance end shows 0.00 ✓ once take and give-back are equalled (not-equalled persons listed); Actual balance carries every month until settled (bal subtext + pending line). Amounts are plain text like Money — editor opens only on click (＋ still adds to total; record amount click-edit too). Owner-only 📊 My Loan summary dashboard below the list (actual to pay/balance, planned give/take, planned balance, to adjust, next projected, projected list). Below that, 👁️ Loan summary share: Name · Month · Amount (Taken/Given/Planned) with a separate view-only link anyone with the link can open — no login, no End Balance, no balances, no edit; live rows in `loanShares/{token}` (get-by-token only, no list; token stored owner-only in `money/sys-loan-share`), auto-updates when Loan changes, Stop link revokes. **Publish updated `firestore.rules` once for the live link** (snapshot link fallback works without it). Groceries & Dine Out share/edit unchanged. Money Entries list moved to the bottom of the Money tab, after Budget / Actual.

> **v249:** Budget Adjustment amount is not the tally. Adjustment = Budget-vs-Actual variance each month (pending until freeze); Tally = bank in hand vs recorded Actual (Excel Actual row 8). While last month's adjustment was pending, the freeze gate kept it out of this month's starting, so Actual End — and therefore the tally — falsely carried the pending adjustment amount. Tally now uses the real Actual chain (pending carry added back for tally only); starting, budget and freeze gate unchanged. Tally is 0 when everything is recorded, whatever the adjustment amount is.
> **v248:** False 0.57 variance fixed. Excel Budget transfer rows mirror Actual (135/136/139, bank charges included), but Bank Transfer (Manual) kept budget 0 — a manual/internal charge of 0.57 sat in Actual only, showing as Budget-vs-Actual variance (and tally via next month starting). Manual budget now mirrors its actual unless a nonzero manual budget was typed. Actual, End Balance actual and bank balances unchanged; Budget End moves by the manual amount so variance/tally clear.
> **v247:** Budget Adjustment variance only, freeze when fixed (see below).

> **v247:** Budget Adjustment is ONLY the variance between Budget and Actual each month (Actual End − Budget End, Excel Actual row 7) — no Budget amount shown, no manual amount. December keeps its real variance in January (no past-month plug forcing ends equal); it stays ⏳ pending and out of next month starting until Aafir Confirm & Freezes the month when fixed, then ✓ frozen and it moves into next starting. Auto-freeze after grace locks editing but never confirms the adjustment by itself. Excel row 148 equation stays inside Budget Total Expenses as in the sheet.
> **v246:** Input, back-reading (re-opening an edit field shows the full decimal stored) and ALL calculation keep the FULL decimal typed — nothing rounded in storage or maths (Money, Loan, Bank/transfer/rate/charges, Groceries, Dine Out, Petrol, template, adjustment, CSV). Only the RESULT display rounds to 2 decimals (Whole still honoured if picked in Settings; Ledger always 2). Equations/sync otherwise unchanged.

> **v245:** ALL inputs keep and calculate the FULL decimal typed — no rounding to 2 decimals anywhere: Money Budget/Actual/entries, Loan Budget/Actual/balances, Bank balances/transfers/charges/rate, Groceries price/quantity/trip total, Dine Out, Petrol amount/litres, template amounts, adjustment and CSV export. Amounts display full decimal (min 2, up to 10; only float noise beyond 10 decimals is cleaned). Equations/sync otherwise unchanged.

> **v244:** Transfer expense as per Excel BDG equation restored: row 141 = (135 To SL + 136 Bank Charges) + 139 SL balance rate-change (139 = −135 × rate ÷ manual rate 80). Budget rows 135/136/139 mirror Actual live (Excel Budget = Actual formulas) — previously the imported static budget (Jan 2027 = 0) hid a new transfer's rate-change balance from Budget expense / Budget End. Money Bank Transfer (Linked) and Bank Transfer card show the equation: To SL + Charges · SL balance rate-change (rate ÷ 80) = net expense. Manual line keeps its own budget.

> **v243:** Groceries/Dine Out keep recording into Money Daily Living → Food/Living Expense after month-end (previous month in grace — December entries no longer drop out in January; 🛒/🍽️ split shows in Money for previous month too). Dine Out saves optimistic + journaled like grocery trips, and pending journal entries retry by themselves at backoff/quota reset (Syncing… N clears without re-entering). Loan description shows only pending not-settled Taken amount + date (settled = Settled ✓, no history lines); Loan tab End Balance strip includes previous month (◀ chip, tap to check/edit). Money: separate subtotal boxes removed — ONE TOTAL row under each section's items (Living Country total under Misc, Other Expenses under Other).

> **v242:** Transfer Amount, Rate and Charges keep the FULL decimal typed (e.g. 100.123456, rate 88.123456, charges 0.57123) — no rounding to 2 decimals in Record Transfer, Ledger edit, manual transfer or balances; Ledger shows full decimal. Money totals still display 2 decimals.

> **v241:** Ledger transfer Amount, Rate and Charges accept decimal input (e.g. 100.50, charges 0.57, rate 88.1234) — decimal keypad, decimal comma (10,50) also accepted, and Ledger amounts always show 2 decimals even if Amounts is set to Whole. Entries/equations/sync otherwise unchanged.
>
> **v240:** Previous month Loan also shows inside the End Balance window Loan section (◀ Previous month Loan, under the selected month) — checkable and editable: Budget/Actual cells, ＋ add-to-total, records tap-edit/delete, person delete and ＋ Loan Budget-first form all work for the previous month even if that month is frozen for expenses. Older past months stay locked; Splitwise still follows Bank balance. Entries/equations/sync otherwise unchanged.

> **v239:** Loan form has a Date input — any date can be selected, it drives the Budget month (picking a Budget month moves the date to the same day there), and the chosen date is saved on the record when ＋ Add is tapped (Equal = same day in equal month; Actual = selected date, or today if Budget is future). Selecting from search clears the search bar: Groceries Add preset/history tap clears Add item search; Money quick-add save clears Money search; Add-entry suggestion select clears its search. Entries/equations/sync otherwise unchanged.

> **v238:** Loan record Budget first — one form: Person, Budget +take/−give, Budget month, Equal month (opposite equal Budget in another month), Actual optional; both Budget and Actual shown in each record. Budget balance and Actual balance shown per person and total (Loan tab + End Balance window). Previous month shown in End Balance (◀ chip + list) and its Loan can be adjusted there unless frozen. Backup/Excel bridge stay removed; entries/equations/sync otherwise unchanged.

> **v237:** Backup and Excel-main (BDG) Settings removed at Aafir's request — Settings is back to Account / Theme / Text size / Amounts / Start tab / Notifications / Change password, the backup reminder no longer appears, and the Money "Backup (JSON)" button is gone (This month CSV kept). No Microsoft/OneDrive live sync. Entries/equations/sync/rules otherwise unchanged — same app as before.
>

> **v236:** **Excel is MAIN for Money + Loan (BDG.xlsx in OneDrive, tabs Budget + Actual Expense).** True automatic OneDrive sync is not possible from this static PWA (needs Microsoft sign-in + a registered Azure app for Graph file access; a share link cannot be read/written by the page), so Settings → **📊 Excel main (BDG)** is the bridge: **⬆️ Import BDG.xlsx** (download/share the file from OneDrive to the device, pick it — Budget sheet → Money Budget + Loan planned, Actual Expense → Money Actual + Loan actual, same sheet rows; preview + confirm, Excel wins for sheet rows, frozen months skipped, only changed months written, Groceries/Dine Out/Petrol/Bank accounts/custom items untouched, one Undo recalls it; open + save BDG in Excel first so cached values are fresh) and **⬇️ Export for Excel** (app Money/Loan values in BDG layout to copy back into BDG.xlsx — do NOT replace the original file, other sheets/formulas stay there). Do not enter the same amount in both Excel and app Money entries. Entries/equations/rules otherwise unchanged. Deciding test: import the current BDG.xlsx, check Dec/Jan Money + Loan match Excel, hard-refresh PC + phone; export and open the file in Excel.
>
> **v235:** **Firestore quota exceeded (writes 20,004 / reads 177k vs Spark 50k reads + 20k writes/day) — root cut.** Catalogue (~968 docs) is no longer a live listener: cached on device 24h, one fetch when stale, own edits update cache. Listener restarts (each re-read every collection) now only on manual green-dot tap, 10+ min stale resume, or capped error retry (max 3: 30s/2m/5m); tab switch/resume/focus cost zero reads; 30s server probe + watchdog deleted. Writes: one direct REST write per entry (was SDK write + verify read + REST fallback), no read-back verification, boughtCount increment writes removed, pointer/food-mirror/segregate/seed derived writes deduped once-only with no retry loops or per-doc fallback storms, backup built from loaded state with zero reads, autosave debounce 1.2s. **Quota circuit breaker:** any 429/resource-exhausted stops ALL retries until daily reset (~midnight Pacific), header shows ⛔ Quota full, clear toast says entries are kept safe on device — do not re-enter; journal replay is subscribe/online/manual only, sequential, slow backoff (30s→1h), stops on quota; manual tap tests exactly one entry to detect reset. Entries/equations/rules unchanged. Deciding test: after quota reset, open app once — pending entries sync, hard-refresh tally stays; normal day reads/writes should stay far under quota. Previous: > **v234:** **Syncing never clears / writes never reach server / no error — diagnosed and bypassed.** A Firestore SDK write promise only settles on server ack/reject; if the SDK mutation queue is wedged (internal assertion, dead socket, quota retry) every write hangs forever with no error while reads keep working, and replaying into the same queue stacks duplicates behind the hang (the 5-second force-replay also burned write quota). Now stuck entries land via a **direct Firestore REST write** (PATCH/DELETE with your sign-in token) that bypasses the SDK queue entirely: replay goes direct-first, a fresh write that times out or fails server verification falls back to direct, and batch commits rescue the same way. Direct write either lands verified (response `_syncAt` checked) or throws the **exact server error** — HTTP status + Firestore status/message (403 PERMISSION_DENIED = rules/auth, **429 RESOURCE_EXHAUSTED = daily quota reached, writes resume after the daily reset**, 401 = sign in again) — shown in the toast, the Syncing indicator (⚠️) and Settings → Account. Replay respects per-entry backoff (no 5s storm), in-flight entries are never duplicated, and a superseded stale entry never lands over a newer edit. Entries/equations/rules unchanged. Deciding test: open v234 with Syncing stuck — entries land direct or the exact error shows; then hard-refresh PC + phone, tally stays. Previous: **v233:** **No false "Saved" — server read-back verification.** Entries showed Saved / tally 0, then a hard refresh reverted everything to the fixed old value (tally −94.07) on PC and phone: journal entries were acked and "✓ Saved" shown on the local write promise alone, with no proof the server held the doc, and the v229 force-refresh `disableNetwork`/`enableNetwork` cycle could strand in-flight writes. Now a journal entry clears **only after a server read-back proves it** (set/update doc exists with `_syncAt` ≥ entry time; delete doc gone) — until then it stays journaled, the overlay keeps it on screen across refresh, replay retries with the exact error, and the UI says **Syncing…**, never Saved. The network is never cycled off/on anymore; manual refresh toast reports unconfirmed count; finish-shopping awaits its commit before saying Saved. Rules audited: members write items/history/dineout, owner writes money — no rules change needed. Re-enter the five entries once on v233, wait for Syncing to clear (that now means server-confirmed), then hard-refresh — tally stays 0. Previous: **v232:** **Entries reverting on refresh / tally back to −94.07 — root persistence fix.** Server snapshots replaced state wholesale and wiped journaled docs whose write had not landed, and after a refresh the journal was never re-applied to the UI while replay ran sequentially (8s server check + 20s write per entry) — so cable 25 + chicken/bread 23.50 − chicken 15 + bank manual 0.57 + friend/family 60 (= 94.07) looked unrecorded. Now: **every snapshot is overlaid with pending journal intent** (entries visible immediately after refresh, deletes stay gone, until server ack); **replay is parallel, no per-entry server check for user docs, triggered on subscribe + every 5s while pending, exact sync error shown**; journal storage is quota-safe (prune derived first, memory fallback, exact toast — never silent drop); finish-shopping boughtCount increment moved out of the atomic batch (one missing product rejected the whole trip); food baseline never captures while entries are pending. Re-enter the five entries once on v232 if they are gone, wait for Syncing to clear, then refresh — tally should stay 0. Previous: **v231:** **Sync root fix.** Journal replay no longer silently drops user entries (items/history/dineout/money) as stale — device-clock/derived-write stamps discarded PC entries (cable/chicken/bread) so tally stayed −94.07 on both devices. Force-refresh replays pending writes before any network cycle and never cycles while writes are pending. Stale devices cannot overwrite the food-pool mirror. Finish-shopping is optimistic with journal delivery. Tally −94.07 = in-hand 9,972.35 vs recorded ends; the missing +33.50 grocery net (delete chicken 15, add cable 25 + chicken/bread 23.50) moves tally to −60.57 once synced; that remainder is genuinely unrecorded bank outflow until recorded. Previous: **v230:** **Money tally at the top.** 💵 In hand + ⚖️ Tally now sit in the frozen Money header under End Balance (above search/category tabs), always visible while scrolling, tap goes to Bank — removed from under Bank Transfer at the bottom. Same calculation as Bank tab; entries unchanged. Previous: **v229:** **PC updates now force-sync to the phone in every tab (Grocery / Dine Out / Money / Petrol / Loan / Bank).** Every app resume, coming online, and tab switch force-refreshes (deduped): session token refreshed, Firestore connection cycled off/on to kill a zombie socket left by iOS suspend (which never errors, it just stops delivering), **all** listeners restarted, write journal replayed, and a watchdog verifies server snapshots actually land for every collection (one auto-retry, then an exact toast). A 30-second server probe while the app is open catches a socket dying mid-session. Tapping the green connection dot manually force-refreshes. Per-collection server stamps replace the old any-collection stamp that masked dead listeners. Entries unchanged. Previous: **v228:** **Backup Share fixed + Excel presentable.** Share now tries **JSON+Excel → JSON only → Excel only** (iOS can reject the share after the backup is collected, or a target can refuse 2 files/.xlsx even when canShare said yes); if every share attempt fails it **downloads both files and shows the exact share error** instead of just failing (user cancel still cancels). **Excel rebuilt tab-by-tab and understandable:** Summary / Money Monthly / Money Plans (Budget vs Actual per item) / Money Entries / Loan / Petrol / Transfers / Bank Accounts (current balances incl. transfers, SAR equivalent + total) / Templates (Single vs Family) / Groceries Shop / Grocery History / Dine Out / Products — each tab with a title, subtitle, styled heading table (green header, banded rows, borders, money number formats, totals where they make sense), set column widths, frozen headings, filters, print titles/setup and tab colours. No raw field dumps. Entries unchanged. Previous: **v227:** **Backup in ⚙️ Settings** — **⬇️ JSON** (full restorable backup: Groceries, Dine Out, Petrol/Money entries, month plans, Bank accounts, templates, budgets, catalogue), **⬇️ Excel** (.xlsx readable copy with Summary / Money Plans / Money Entries / Bank Accounts / Templates / Groceries / History / Dine Out / Products sheets), **📤 Share** (phone share sheet → Gmail / Drive / Files; silent auto-upload to Gmail/Drive is not possible from this PWA without a backend/Google OAuth setup, so share/save is the one-tap equivalent — on PC browsers without file-share it saves both files), **Restore** (choose the JSON backup; confirm first, a safety backup of current data downloads before replacing, members/sharing unchanged, extra catalogue products stay because product deletes are blocked), and **Auto backup reminder** Weekly/Monthly/Off (default Weekly; due reminder offers Share/save, snoozes a day if dismissed; last-backup date shown in Settings). Backup/restore are owner-only (include Money/Bank) and wait for Live sync (no pending writes). Entries unchanged. Previous: **v226:** **Remaining loan balances** in both the Money **End Balance window** and the **Loan tab** — per person under the name (**Remaining to pay · To adjust in expense**) and a total line under the loan total (**Remaining balance to be paid · Remaining to adjust in expense**). Remaining to pay = actual balance still owed (received − paid, when positive); to adjust in expense = that amount not yet planned as give-back in the budget/expense from the selected month onward, so a planned settle already in the expense reduces it (e.g. Splitwise balance 158.20 with 158.20 planned next month → adjust 0). Display only; entries/equations/sync unchanged. Previous: **v225:** Loan tab under each name now shows **Taken amount · date · Give back amount · date** and **Paid · date · Balance** (from loan records, plain loan entries, else plan months). The 🗑️ on a Loan person now **deletes the person** (all open months, confirm first, ↩ Undo restores; frozen months stay, Splitwise explains itself) — before it only deleted that month's schedule item, so the person stayed. Previous: **v224:** Catalogue duplicates deduped for display/restore (All 968 → one row per item; custom items kept, family price/shop edits win). Server duplicate docs are not deleted. Previous: **v223:** **Loan in the End Balance window + Loan tab dates.** In Money → End Balance window, **actual and planned loans both appear**: a person with an actual balance or a planned borrow/give-back shows even when that month is 0/0 (columns **Planned · Actual · End Bal**). The add form there is **Person + Amount + Type** — **Taken · Actual / Give back · Actual / Plan take · Budget / Plan give back · Budget** (future months: planned only) — a new person added there appears in the window list and the Loan tab, and give-back records the repayment. In the **Loan tab only**, under each name it now shows only **Taken date · Give date** and **Paid (+ date) · Balance** (dates from loan records, else plan months for sheet history). Entries/equations/sync unchanged; no rules change.

> **v222:** **Bank "Set balance" on phone + "Catalogue marker failed: [invalid-argument] Resource id \"__seed_version__\" is invalid because it is reserved" — same root cause, fixed.** Firestore reserves document IDs matching `__.*__`, so every server write/read of `__accounts__`, `__templates__`, `__budgets__` and `__seed_version__` failed. The PC only looked correct because its local accounts backup painted the balances; the phone (no backup) honestly showed Set balance, and grocery sync (normal IDs) worked perfectly. System docs now use **`sys-accounts` / `sys-templates` / `sys-budgets` / `sys-seed-version`**. Legacy docs are still read from snapshots if present; on the first server Money snapshot, a device that knows the balances (the PC backup / in-memory anchors / legacy doc) migrates them to `sys-accounts` once — **open the app on the PC once after publishing, then the phone loads Bank from the server**. A device with no balances writes nothing, and an existing `sys-accounts` is never overwritten. Journaled reserved-ID writes are dropped instead of retrying forever; account-save failures now show the exact error. **Current month fast return:** a prominent green **📍 Now** button beside the month selector in Groceries/Dine Out, Petrol, Money, Loan **and Bank** (Bank had none) whenever another month is shown, plus a full-width **📍 Current month** button at the top of the month picker. Grocery sync/entries unchanged; no rules change needed.
>
> **v221:** **Groceries | Dine Out no longer hangs at the top — bottom-fixed only.** In v219/v220 the bar rendered inside the sticky budget slot, whose `backdrop-filter` makes it the containing block for `position:fixed` descendants, trapping the bar in the top pane. It now renders into `#food-bottom-slot`, a direct child of `#app-screen` outside the sticky slot, so fixed means the screen bottom (floating pill, safe-area aware, light/dark, only in the Groceries & Dine Out section). Add | Shop | History stay under the budget; entries/sync unchanged.
>
> **v220:** Grocery item boxes now have **one fixed, reduced height** (Add catalogue/suggestions/recent + Shop), with long names/meta clipped neatly inside the box instead of stretching the row — more items fit on screen. The **Add item input + ＋ Add button are fixed inside the frozen top pane** on the Groceries Add tab, so they stay visible while scrolling items; category tabs stick below the frozen pane. Entries/sync unchanged.
>
> **v219:** **Groceries | Dine Out tabs are now fixed at the bottom** — a modern floating pill tab bar, always visible while scrolling either inner tab (safe-area aware, light/dark). It shows only in the Groceries & Dine Out section, never on Petrol/Money/Loan/Bank. **Add | Shop | History stay under the grocery budget** as before; month/budget/freeze stay frozen at top; content gets bottom padding so nothing hides behind the bar. Entries/sync unchanged.
>
> **v218:** Catalogue still 301 / Electronics 0 — another old cached client was deleting products. **Firestore rules now deny ALL `products` deletes** (`allow delete: if false`; members keep read/create/update, so restore + price/shop edits work) — **publish `firestore.rules` in Firebase Console → Firestore → Rules** for this to take effect server-side; GitHub alone does not apply rules. Client also blocks catalogue deletes, restore retries until all **767 seed items (Electronics 48 incl. Cable)** are present, and every restore/import/delete failure now shows the **exact error code + message** on screen (no silent retry). Entries/Money/Bank unchanged.
>
> **v216:** Grocery section modernised (presentation only; entries/sync unchanged): clean segmented Groceries/Dine Out switch, compact budget card, small Add | Shop | History segmented tabs directly under the budget, one-input Add card with pill categories, and narrow rounded item boxes (3 across on a phone) with emoji tiles, circular ＋/stepper/check controls, in-Shop highlighting, and clear light/dark contrast.

> **v215:** Electronics restore failed live (All 551, Electronics 0, Cable missing) — root cause: `maybeMergeSeed` returned on the stamped seed-version marker BEFORE checking for a broken catalogue, and one failed attempt disabled retry for the whole session. Now the broken-catalogue check runs before the version gate, seed version is 6, IDs are sanitized deterministic `seed_<name>`, writes use small batches with no undefined fields plus per-doc fallback, failed restores retry after 5s, and restored rows show immediately. Expected: All 767, Electronics 48 incl. Cable.

> **v214:** **December freezing every refresh — fixed.** Root cause: a stale legacy `confirmedAt` from the 30 Dec incident survived in the plan/foodPool mirror, was checked before the current-month rule, and the mirror sync kept re-stamping it from the old mirror forever, so Unfreeze + re-import looked open once and every refresh froze again (adjustment also showed confirmed). Now a month stays **open through its own month and the first 7 days of the next month**, then auto-freezes — **unless the owner explicitly taps ✓ Freeze (Confirm & Freeze) earlier**; only that explicit confirm (new `freezeExplicitAt` stamp) freezes a current/grace month and confirms the Budget Adjustment into next month starting. Stale legacy stamps on the current month are ignored and cleaned once (entries untouched, adjustment back to pending); the foodPool mirror now takes freeze state from the plan only and can never resurrect it. Older past months keep legacy confirmed = frozen, so history and starting-balance chains do not move. Unfreeze still opens 7 days.
>
> **v213:** **Electronics 0 fixed.** The seed catalogue always had 48 Electronics items (incl. **Cable**); the live catalogue was a broken partial import (551 of 767, Electronics/Other 0) with the seed marker already stamped, so nothing re-merged. Seed version 5 now detects a whole seed category at 0 and restores **every missing catalogue item once** (deterministic seed ids, so phone + PC restoring together cannot duplicate); a normal catalogue still never resurrects deleted items. **One clear input** in Grocery Add: type an item (e.g. Cable) and tap **＋ Add** or Enter — existing item goes to Shop, a new name is saved in its guessed/selected category and added; no second New form. Entries unchanged.
>
> **v212:** Money totals now come **under their particular section** — every section ends with a plain **TOTAL** row (Budget / Actual / Bal) under its items including custom items, **no separate total box and no total input**: the separate Summary box and the category total bar above Budget/Actual are removed. Starting sits in the Income section, **Total Income under Loan**, **Total Expenses / End Balance / In hand + Tally under Bank Transfer** (All tab); End Balance tap and Tally tap-to-Bank kept, frozen End Balance hero unchanged. Equations and entries unchanged.
>
> **v211:** Grocery boxes **narrower** (~3 across on phone, shorter), **Add | Shop | History tabs smaller** under the budget. **Freeze button always inside the phone display**: the Money month row no longer sideways-scrolls (picker shrinks, Freeze pinned right in the sticky Money header, label ✓ Freeze). **Phone Bank/recorded items + simultaneous phone/PC audit:** Firebase allows the same account on phone + PC together; the phone failure is a session revoked by the 30 Dec password reset plus listeners that died on first error and never restarted. Now the token is force-refreshed on boot/resume (revoked session → clear sign-in-again message, offline keeps session), every listener error revalidates + restarts subscriptions with backoff, and returning to the app (resume/focus/online) heals stale listeners. Settings shows Account email · workspace · role · version on each device so phone vs PC can be compared. Entries unchanged.

> **v210:** Grocery section only. **Add | Shop | History** tabs now sit **under the grocery budget** inside the frozen budget slot (bottom tab bar removed); the tab bar **drags and scrolls** horizontally (mouse drag, wheel, touch swipe). Grocery list items (Add catalogue/suggestions/recent + Shop) are **small boxes in a responsive grid** — horizontal and vertical fit to size (2 across on a phone, more columns on wider screens), ＋/stepper and Shop check/delete kept. Exact app, entries and live sync unchanged.

> **v209:** Fixed “Could not reach Firebase” at sign-in. Firebase SDK import/init is now a recoverable singleton: bounded 12-second imports, three attempts (SDK 10.12.2 twice, then fallback 10.14.1), existing-app reuse, explicit Auth persistence, and Firestore memory-cache initialization. If boot fails, tapping **Sign in** or coming back online retries instead of dereferencing a null Firebase object. Login/boot errors now show the exact stage, Firebase code and message; only genuine credential errors are reported as a username/password problem. Exact v208 UI/entries and the `fgOutbox:v208` journal are preserved.
>
> **v208:** Exact pre-30-Dec v95 app restored from git commit b029e59 — same UI, same entries/features (Template, End Balance window, Loan, Bank, freeze). ONLY sync changed: Firestore memory cache (no persistent IndexedDB to corrupt or clear) + durable localStorage write journal replayed until server ack, so phone/PC/shared-editor updates sync live and cannot be lost by closing the app. No UI/entry changes. Data overwritten during 30 Dec still needs the explicit restore listed in the handoff; this build does not silently rewrite data.

**Groceries & Dine Out • Petrol • Money • Loan • Bank** — Groceries & Dine Out is the only shareable tab; Petrol, Money, Loan and Bank are owner-only.

A shared family grocery list that:

- installs on iPhone/Android home screens like a real app (it's a PWA),
- syncs live between family members' phones,
- keeps working offline and syncs when you're back online,
- has three top-level sections — **🛒 Groceries & Dine Out**
  (the only shareable tab; inner **🛒 Groceries**
  Add/Shop/History + **🍽️ Dine Out**, one shared
  Groceries & Dine Out budget), **⛽ Petrol** (owner only, linked
  to Money Transportation → Petrol budget/actual with dated fill
  records) and **💰 Money** (owner only; income, expenses, loans,
  investment) — with separate budgets per category and one overall
  monthly budget monitoring everything. Groceries & Dine Out and
  Petrol months follow the same freeze procedure as Money: past
  months auto-freeze 7 days after month end, 🔓 Unfreeze opens
  7 days, ✓ Confirm & Freeze closes the month (owner confirms
  Groceries & Dine Out; editors see the frozen state),
- is protected by a family username + password login.

It's plain HTML/CSS/JavaScript — no build step. The website is hosted
free on **GitHub Pages**, and the shared data/login live in your own free
**Firebase** project. Setup takes about 20–30 minutes, once.

> **Just want to try it first?** Open `index.html` (or the GitHub Pages
> link before you fill in `config.js`) and tap **“Try the demo.”**
> Demo mode stores data only on that one device and is clearly labeled
> DEMO. Nothing is shared until Firebase is connected below.

---

> **v95:** Owner Bank balances still "missing" on one phone while loaded on the server: auto-clear corrupt Firestore persistence once (terminate + clearIndexedDbPersistence + reload, online + known owner + our-family only), preserving Firebase Auth login; one-time marker prevents reload loops.
>
> **v94:** Bank Restore/save accounts writes sanitized — no undefined fields can fail Firestore with invalid-argument (whitelist account fields, finite rate/marker only, `ignoreUndefinedProperties`); Restore falls back to a direct server read if the local cache read fails.
>
> **v93:** Bank Restore balances (owner only, confirm first) writes known balances to our-family only and forces that workspace; small workspace diagnostic on Accounts. Excel accounts reset also writes our-family only for the owner.
>
> **v79:** Loan person — Borrow/Settle plan and Balance · Received · Paid totals show under each name (Loan tab + End Balance window). ＋ beside Budget/Actual adds an amount to the current total (increment record, delete/Undo reverses); typing in the amount box still edits the full total. Add forms say “Add +500 / −500”.
>
> **v78:** Loan tab is designed for current + forecast months only — End Balance strip/list shows current & forecast, no past months; past stays frozen and is never updated from Loan (‹ stops at the current month).
>
> **v77:** Loan tab SIMPLE — opens on today/current month first, End Balances strip (current first), person + amount add, ONE list Person · Budget · Actual · End (tap amount to edit, 🗑️ deletes, tap person for that month's records). Complicated sections/cards/descriptions removed; loan data unchanged.
>
> **v76:** Loan tab proper — Budget cashflow first (every Budget entry, inline-editable, month End Balance), all End Balances in a draggable strip + full list, flexible inline entries; deleting a loan record also deletes its main Money entry / Budget posting (no orphan), ↩ Undo recalls all.
>
> **v75:** Money item names — plain click-to-edit everywhere (Money table, search, End Balance window, Template; no pencil/highlight), alias persists in search/End/Template; duplicate Loan item removed — Money keeps one Loan line, loan persons only in Loan tab.
>
> **v74:** Loan tab — top person + amount + month one-line add, narrow people list (tap to expand Budget/Actual/End + records), records inline edit/delete, no descriptions.

## Part 1 — Create your Firebase project (the shared database + login)

1. Go to <https://console.firebase.google.com> and sign in with a Google account.
2. Click **Add project** (or **Create a project**).
   - Name it something like `family-groceries`.
   - Google Analytics is optional — you can turn it off.
   - Click through to create it.

### Turn on username/password login

3. In the left menu, open **Build → Authentication**, then click **Get started**.
4. On the **Sign-in method** tab, click **Email/Password**, switch **Enable** on,
   and click **Save**. (Leave “Email link” off.)

### Create a login for each family member

5. Still in **Authentication**, open the **Users** tab → **Add user**.
6. For each person, invent a username and use it like this:
   - **Email:** `username@family.local` — for example `aafir@family.local`,
     `mother@family.local`. This is not a real email; it's just how the app
     turns a simple username into a Firebase login.
   - **Password:** choose a password for that person (at least 6 characters).
   - Click **Add user**.
7. After adding each user, **copy their User UID** from the Users list
   (the long code in the “User UID” column). You'll need every UID in
   Part 2. Tip: paste them into a note as you go.

### Create the database

8. In the left menu, open **Build → Firestore Database** → **Create database**.
9. Choose a location near you (it can't be changed later) and click **Next**.
10. Choose **Start in production mode** → **Create**.
    (Production mode starts locked — that's good; we add our own rules next.)

### Paste the security rules

11. In **Firestore Database**, open the **Rules** tab.
12. Delete everything there, then paste the entire contents of the
    **`firestore.rules`** file from this folder.
13. Click **Publish**.

These rules mean: only people whose UID you list as family members
(next part) can read or change your family's list. Everyone else is
denied — even though the website itself is public.

### Create your family document

14. In **Firestore Database**, open the **Data** tab → **Start collection**.
15. **Collection ID:** type `families` → **Next**.
16. **Document ID:** type `our-family`
    (if you choose a different ID, remember it — it must match
    `familyId` in `config.js` later).
17. Add one field:
    - **Field name:** `members`
    - **Type:** `array`
    - Add one value per family member: type **string**, value = that
      person's **User UID** you copied in step 7.
18. Click **Save**.

You do **not** need to create `products`, `items`, or `history`
collections — the app creates them automatically the first time
someone adds something.

### Get your Firebase config values

19. Click the gear icon ⚙️ (top left, next to “Project Overview”) →
    **Project settings**.
20. Scroll to **Your apps** → click the **Web** icon `</>`.
21. Give the app a nickname like `groceries-web`, click **Register app**
    (do **not** tick Firebase Hosting — we use GitHub Pages).
22. Firebase shows a `firebaseConfig` block with values like `apiKey`,
    `authDomain`, `projectId`, and so on. Keep this tab open for Part 3.

---

## Part 2 — Put your config into the app

23. Open **`config.js`** from this folder in any text editor.
24. Replace each `YOUR_...` placeholder with the matching value from
    step 22, keeping the quotes. It should end up looking like:

    ```js
    window.FAMILY_GROCERIES_CONFIG = {
      familyId: "our-family",
      firebase: {
        apiKey: "AIza....",
        authDomain: "family-groceries.firebaseapp.com",
        projectId: "family-groceries",
        storageBucket: "family-groceries.appspot.com",
        messagingSenderId: "1234567890",
        appId: "1:1234567890:web:abcdef"
      }
    };
    ```

25. Make sure `familyId` exactly matches the document ID from step 16.
26. Save the file.

> Is it safe that these values are visible in a public website? Yes —
> for Firebase web apps this config is meant to be public. Your data is
> protected by the login + the security rules from Part 1, not by hiding
> the config. Never share family members' **passwords** publicly, though.

---

## Part 3 — Publish the website on GitHub Pages (free)

27. Create a free account at <https://github.com> if you don't have one.
28. Click **+** (top right) → **New repository**.
    - **Repository name:** `Groceries` (this becomes part of your URL).
    - Set it to **Public** (required for free GitHub Pages).
    - Click **Create repository**.
29. On the new repo page, click **uploading an existing file**
    (or **Add file → Upload files**).
30. Drag in **all the files from this folder** — `index.html`, `style.css`,
    `app.js`, `config.js`, `seed.js`, `manifest.json`, `sw.js`,
    `firestore.rules`, `README.md`, and the **`icons`** folder.
    - Important: `index.html` must be at the **top level** of the repo,
      not inside another folder.
31. Click **Commit changes**.
32. In the repo, open **Settings → Pages** (left menu).
33. Under **Build and deployment → Source**, choose **Deploy from a branch**.
    Branch: **main**, folder: **/ (root)** → **Save**.
34. Wait 1–2 minutes, then refresh that Pages settings screen. Your app
    address will be shown, like:

    `https://YOUR-GITHUB-USERNAME.github.io/Groceries/`

35. Open that address. You should see the dark-green login screen
    **without** a DEMO banner. Sign in with a username from step 6
    (just `aafir`, not the `@family.local` part) and its password.

🎉 If the list opens, you're live. Try adding an item, then sign in on
another phone/browser with a different family login — the item should
appear there within seconds.

---

## Part 4 — Install it on phones + share with family

Send family members the GitHub Pages link plus **their own** username
and password (share passwords privately, e.g. in person or a private chat).

**iPhone (Safari):**
1. Open the link in **Safari**.
2. Tap **Share** → **Add to Home Screen** → **Add**.

**Android (Chrome):**
1. Open the link in **Chrome**.
2. Tap **⋮ menu** → **Install app** (or **Add to Home screen**).

It now opens full-screen from its own icon, and works offline in the
store — changes sync when the phone is back online.

**First-time tip:** open the **Products** tab and tap
**“Import daily essentials”** once, so nobody starts with an empty catalogue. (New catalogue items are also auto-added once when the app updates; items you delete stay deleted.)

---

## Everyday use

Three top-level sections sit above the tabs: **🛒 Groceries** (Add, List,
Shop, Products, History), **🍽️ Dine Out** and **💰 Money**. One overall
monthly budget monitors everything together and is always visible under
the switcher.

- **Add** — one tab per category, each showing that category's preset
  products; tap one to add it with its preset details, tap again or
  use +/− for quantity. Search looks across all categories, and
  searching for something that isn't a product yet offers to add it
  as a new product (name prefilled; price optional).
- **List** — the shared list, grouped by shop, with quantity steppers
  and an estimated total.
- **Shop** — big tap-to-check rows grouped under category headings.
  Prices are shown when set but are always optional.
  **Finish shopping** first asks for the total you actually paid
  (prefilled from item prices, editable, or leave empty to use the
  priced sum), then moves checked items to History (one entry per
  item, even if duplicate rows were on the list).
- **Products** — your saved presets (name, category, unit, usual price),
  so adding to the list is one tap. Manage/search/import them here.
- **History** — past trips and **Buy again**.
- **Dine Out** — record eating out with what/where + amount (date and
  note optional). Entries are stored in `families/{familyId}/dineout`
  and count into the monthly budget together with groceries.
- **Categories** — groceries are segregated into Vegetables, Fruits,
  Dairy, Meat, Bakery, Pantry, Spices, Snacks, Frozen, Drinks,
  Baby & Kids (diapers, wipes, baby food…), Household, Personal Care,
  Electronics (charging cables, batteries…) and Other. The preset
  catalogue covers 766 generic hypermarket-style items,
  hypermarket-style. Items left in the old combined
  "Produce" (or blank/Other) are automatically re-sorted into their
  proper category by name — tomato → Vegetables, mango → Fruits —
  and new items get their category suggested from their name (still
  editable). A category you deliberately set is never overridden.
  Rename any category to your own words with the ✏️ on its heading
  (or in Products → Categories, where you can also add new ones);
  renaming updates products, list, Shop and History everywhere, and
  auto-sorted items follow your renamed category. The category list
  is shared (stored as `categories` on the family document).
- **Inline editing** — tap a name, quantity, price or amount to edit
  it right where it is; ✓, Enter or tapping away saves. ✏️ on a row
  opens its extra fields in place under the row.
- **Money** — income, expenses, loans and investment in your own
  structure (Salary, Selma's Income…; Home, Daily Living,
  Transportation, Entertainment, Misc, Wedding, Travel to SL, SL
  Expenses, Education, Sathka/Zakath; loans per person — Paid or
  Borrowed; Real Estate, Vellamai). Pick a month with ‹ › to see
  income, expenses, loan paid, investment and balance. Entries are
  stored in `families/{familyId}/money`; tap an amount/note to edit
  it inline, 🗑️ deletes. **Groceries + dine out count automatically**
  as Daily Living → Food/Living Expense (shown as an "auto" line) —
  never enter them again as Money entries, so nothing double-counts.
- **Budgets — separate + overall.** Every Money category *and* every
  item in it can have its own separate monthly budget (Money →
  Separate budgets → Set budget), showing spent vs budget, remaining
  and a progress bar; these are shared (hidden `__budgets__` doc in
  the money collection). The **overall monthly budget** (budget card
  under the switcher, stored as `monthlyBudget` on the family
  document) covers everything: overall spent = all expenses
  (including groceries + dine out) + loan paid + investment. Note:
  Money entries, separate budgets, the shared overall budget,
  category names and dine-out entries need the current
  `firestore.rules` published in Firebase (Firestore → Rules →
  Publish); until then budget/categories are kept on that phone only
  and the app says so.

## Making changes later

- **Add/remove a family member:** create/delete their user in
  Firebase **Authentication → Users**, and add/remove their UID in the
  `members` array of `families/our-family` in Firestore.
- **Forgot a password:** in **Authentication → Users**, use the ⋮ menu
  next to that user to reset it (you'll set a new one for them).
- **Update the app files:** upload the changed files to the GitHub repo
  again (Add file → Upload files → Commit). If phones keep showing the
  old version, bump `CACHE_VERSION` in `sw.js` (e.g. `v1` → `v2`) and
  upload that too.

## Troubleshooting

- **DEMO banner still shows:** `config.js` still has `YOUR_...`
  placeholders, or the updated file wasn't uploaded to GitHub.
- **“Sign-in failed”:** the username must match the part before
  `@family.local` exactly, Email/Password must be enabled (step 4),
  and the user must exist (step 6).
- **List won't load / permission error after login:** that person's UID
  is probably missing from the `members` array (step 17), the rules
  weren't published (step 13), or `familyId` in `config.js` doesn't
  match the document ID (step 25).
- **404 on GitHub Pages:** check `index.html` is at the repo top level
  and Pages is set to branch `main`, folder `/ (root)` (steps 30–33).
  Give it a couple of minutes after first enabling.
- **Old version on a phone:** close and reopen the app; if it persists,
  bump `CACHE_VERSION` in `sw.js` as described above.

## Files in this folder

| File | What it is |
|---|---|
| `index.html` | The page shell (login + five tabs) |
| `style.css` | Mobile-first dark-green styling |
| `app.js` | All app logic (auth, sync, tabs) |
| `config.js` | **Your** Firebase config + family ID — edit this |
| `seed.js` | Daily-essentials catalogue (766 items, incl. Baby & Kids / diapers and Electronics) |
| `manifest.json` | Makes it installable |
| `sw.js` | Offline app-shell cache (never caches Firebase data) |
| `icons/` | Home-screen icons (192px + 512px) |
| `firestore.rules` | Paste into Firestore → Rules |
| `README.md` | This guide |

## Budget import (history / current / forecast)

Money → **Import budget file** accepts a private
`our-family-basket-budget-import` JSON file (months with per-item
budget + actual lines). Importing writes one plan document per
month (`__plan_YYYY-MM`) into the family's `money` collection;
re-importing replaces the same months (no duplicates). Amounts are
never stored in the app code/repo. Budget vs Actual shows every
category/item with separate budgets plus the overall budget; tap an
amount to edit it in place. **Add forecast month** copies the
previous month's budget forward, editable; future forecast months
can be deleted. Imported past months use sheet actuals as authoritative.
Current/future months capture a Food baseline at import (sheet
Food actual + app totals at that moment); only NEW groceries /
dine out recorded in the app afterwards add on top (see v11).

## Sheet-exact Money, accounts & sharing (v8)

- **Money mirrors the workbook equations exactly**: Total Income =
  Income + signed Loan; Total Expenses = Living Country + Other +
  Wedding + Transfer (+ Investment + Budget Adjustment on Budget);
  End = Starting + Income − Expenses; next month Starting = End.
  Every sheet row (headers, subtotals, adjustment, transfer) is
  shown Budget | Actual | Bal; tap an item amount to edit — totals,
  end balance and later months' starting balances update live.
  Re-import the v2 budget file once after updating so subtotal
  deltas (early-sheet pasted constants) are captured.
- **Food budget** (v11): ONE shared pool for Groceries + Dine Out
  = Money Food/Living Expense budget (row 57). See v11 below.
- **Accounts**: anyone can Create account (email or username) and
  gets their own fresh workspace (empty lists, own Money).
- **Sharing**: owner taps 👥 → Create invite code; the other person
  signs up, taps 👥, enters the code, and joins as editor —
  Groceries + Dine Out editable, **Money owner-only in Firestore
  rules** (editors cannot read it at all). Owner can remove members;
  editors can leave / return to their own workspace.
- **Publish the new `firestore.rules`** for accounts/sharing/Money
  privacy. The legacy sole member claims `ownerUid` automatically
  on first load; no console step needed beyond publishing rules.
- Extras: Money search, loan cumulative balances, end-balance
  chart, JSON backup + CSV export, SINGLE/FAMILY forecast template
  apply (templates come from the private import, stored in
  Firestore — never in app code), PWA update notice.

## Modern Money, bank accounts & templates (v9)

- **Freeze panes**: title bar + Groceries/Dine Out/Money switcher
  stay visible while scrolling; in Money the month selector (and
  Single/Family toggle on forecast months) and the
  Budget | Actual | Bal column headings stick too. Grocery category
  tabs stick in Add/Products.
- **End Balance first**: a hero card shows the selected month's End
  Balance amount (projected for forecast months) with budget/actual
  ends and variance; a strip underneath shows current + every
  forecast month's End Balance — tap a month to jump to it.
- **Cleaner screen**: import/export, chart, loan balances, custom
  items and templates live under **⚙️ More**; Add entry collapses
  behind one button. The table itself is unchanged and sheet-exact.
- **Bank accounts visible**: SAB, SNB, Al Rajhi, Barq, STC Bank,
  On Hand (KSA) and SL Bank (LKR, with SAR equivalent). Balances
  come from the private import anchor (or tap a balance to set it;
  that re-anchors to today). Recording a **🔁 Transfer**
  (from → to, amount, exchange rate + bank charges for SL) updates
  both account balances automatically and feeds the sheet Transfer
  rows (to SL / charges / From Qatar) for that month — only record
  transfers that are not already in an imported sheet month.
  KSA→KSA transfers move balances only, no expense.
- **Single/Family templates editable**: 🧩 Template button → popup, edit Single and
  Family amounts side by side, then **Apply templates to forecast
  months** — only future months change, each by its Single/Family
  status; past/current never change. The toggle on a forecast
  month switches that month and applies its template.
- No Firestore rules change for v9 (accounts/templates live in the
  owner-only `money` collection). Re-import the budget file once to
  load account balance anchors.

## Fix round v10 (2026-12-28)
- Budget Adjustment is derived from the sheet equation (row 148 =
  SUM(145:147) current month, else row146+row147; in completed
  months row 146 is the live plug making Budget End = Actual End)
  and hidden from the main Money table.
- Live sharing: duplicate-listener guard, dynamic owner-only Money
  listener, snapshot metadata + Live badge, updatedAt/updatedBy
  stamps, network-first service worker (v10) so shared editors
  never stay on an old app version.
- Splitwise is a Bank account; its balance drives Loan row 31:
  current month Actual = -balance, Budget = Actual - prior Budget
  cumulative, next month Budget settles it back (sheet equations).
- SINGLE/FAMILY templates apply only to the sheet's template-driven
  rows; blank template cells clear to 0; To Home/Basic etc. untouched.
- End Balance strip: swipe/arrows, scroll preserved, ☰ All list view.
- Accounts show Total in hand (sheet BQ8, Splitwise excluded) and
  Variance tally (BQ8 - SUM Actual End current..future): negative =
  unrecorded expense, positive = unrecorded income.
- Private import v3: explicit blank (null) template values,
  Splitwise + Others account anchors. Never commit the import file.

## Shared Food/Living pool (v11)
- **One same budget for Groceries + Dine Out**: the pool is Money
  Daily Living → Food/Living Expense budget (sheet row 57) for the
  month. The identical pool card (budget, spent with 🛒/🍽️
  breakdown, remaining) shows in both Groceries and Dine Out;
  editing it in either section or in Money changes the same
  amount. The old separate Grocery/Dine Out budgets are migrated:
  their sum becomes the initial pool if the plan has no Food row.
- **Expense recorded from the app**: finishing grocery shopping
  and adding a dine-out entry automatically record into
  Food/Living actual in Money, live — Daily Living subtotal, Total
  Expenses, End Balance and variance/tally all update.
- **No double counting**: at import (or first load after v11) each
  current/future imported month captures a baseline — sheet Food
  actual as base, plus the app groceries/dine-out totals at that
  moment as offset. Food actual = sheet base + NEW groceries since
  baseline + NEW dine out since baseline + manual Food entries.
  Sheet figures are exact right after import; only spending
  recorded afterwards adds. Past imported months never change.
  App-created months use groceries + dine out + manual entries.
- **Editors** see the same pool card (not Money): the owner mirrors
  the current month's pool (budget, sheet base, baselines, manual)
  to the family doc `foodPool`; editors combine it with the live
  Groceries/Dine Out lists. **Publish the updated
  `firestore.rules`** for the mirror; until then the app falls
  back to mirroring the pool budget in the legacy groceryBudget
  field (editors then see budget + app spending only).
- Template Apply sets a forecast month's Food/Living budget from
  the Single/Family template — that becomes that month's pool.

## Sharing live sync (v12)

New sign-ups get their own workspace; joining with an invite code
switches that phone into the shared workspace immediately and all
Groceries/Dine Out changes then update live both ways. The 👥 panel
shows which workspace you are in and lets you switch between your
own and shared workspaces. The Live badge has a ↻ Refresh button to
reconnect listeners. Editors can import the daily essentials;
Money remains owner-only.

## Template popup + Splitwise rollover (v13)

- **Single/Family templates are a popup**: tap **🧩 Template**
  (Money month bar or ⚙️ More) to open the side-by-side editor;
  ✕, tap outside, or Esc closes it. It is never shown in the
  page flow. Editing/Apply behaviour is unchanged (forecast only).
- **Splitwise rolls over automatically**: when the month changes,
  the ended month's Short Term (Splitwise) Actual + Budget are
  cleared to 0, the new current month gets Actual = −balance and
  Budget = Actual − prior Budget cumulative, and next month's
  Budget settles it back — exactly the sheet row-31 equations.
  Runs once on load (owner only, marker stored with accounts);
  older history is untouched.

## Tap fix + workspace labels (v14)

- **Grocery taps work again**: render() now composes the whole view
  (share panel + live badge + tab content) and sets `innerHTML`
  once before binding handlers. Previously the badge/panel were
  prepended after binding via `innerHTML = x + innerHTML`, which
  re-parsed the DOM and destroyed the Add/List/Shop/Finish
  handlers for owner and editor. Metadata-only snapshots no
  longer replace the DOM mid-tap; scroll/focus are preserved.
- **One owner, clearly labelled**: owner sees "🏠 My workspace ·
  👑 Owner (you)"; editor sees "👥 {owner}'s workspace · ✏️ Editor
  (you) · 👑 Owner: {owner}". Labels derive from the live
  ownerUid/role, never a stale stored label. The member list
  crowns only the actual owner. If a phone is in its own
  workspace but also belongs to a shared one, a banner offers a
  one-tap switch; switcher buttons read "🏠 My workspace (Owner)"
  vs "👥 {owner}'s workspace (Editor)".
- **End Balance strip drags by mouse** too: click + drag on
  desktop (grab cursor), touch swipe unchanged, arrows and
  ☰ All list kept, scroll-snap settles after release, and a
  drag does not trigger the chip's jump-to-month click.

## v15 — tap freeze fix, role-flip guard, editable Budget Adjustment
- Critical taps (Add preset, steppers, Shop check-off, Finish, List
  edit/remove, Buy again) use document event delegation bound once,
  so live re-renders can never leave them dead. Adds/check-offs are
  optimistic (show instantly, persist after, revert on error).
- Metadata-only Firestore snapshots no longer re-render; identical
  data is de-duped and real changes coalesce — no DOM churn under
  the finger.
- A cached/empty family snapshot can no longer flip the owner to
  "Shared workspace Editor"; badge shows "Loading workspace…"
  until a snapshot containing the user arrives.
- Version stamp (v15) in header, login and Live badge. Assets are
  versioned (?v=15), SW fetches no-store, checks for updates on
  load and reloads once when a new SW takes control — no stale mix.
- Budget Adjustment amount is tap-to-edit in Money summary: enter
  saving (+) or overrun (−) when checking the balance; it is placed
  in sheet row 146 (inside row 148) so next month's starting moves
  by that amount. ↺ auto returns to the sheet equation.

## v16 — template popup matches Excel exactly
- Template popup shows ALL 24 rows of the Excel side table
  (Budget BW:BY) in Excel order with exact sheet labels and
  amounts — including Basic and To Home, previously hidden.
  Blank Excel cells show "—" (apply as 0), not 0.00.
- Rows with no forecast formula (Basic, Badminton, Family Visit
  Visa & Ticket, Family Qtar Visit, To Home) are marked "ref";
  Apply behavior unchanged (forecast only, row-exact).
- Popup headings fixed: Item | Single | Family sticky at the top
  of the popup scroll area, aligned 3-column grid, no drift.
  (The Money table's sticky-heading offset was leaking into the
  popup and moving the headings.)

## v17 — template reset from Excel import + corruption guard
- If Single and Family template columns are identical on every row
  (corrupted stored template), the template popup shows a warning:
  "Template values look corrupted — reset from your Excel import
  file". Months/accounts are not affected.
- "↺ Reset template from Excel import file" in the template popup
  (and "↺ Template only" in Money ⚙️ More) reads the private
  budget-import.json and restores ONLY the Single/Family template.
  Month plans, accounts and balances stay untouched. A file whose
  columns are also identical is refused.
- Guard: Single/Family are independent columns — loads/imports
  deep-clone each column, template edits write only the edited
  cell, Apply never writes templates, and no fallback copies one
  column into the other. Template amounts are never in public code.

## v18 — all negative amounts in Money are red
- Every minus amount in Money shows in red with its minus sign:
  End Balance hero (budget/actual/starting/income/expenses/
  variance/adjustment), forecast chips and ☰ All list (end +
  change), bank accounts incl. Splitwise, Total in KSA, Total in
  hand, Variance tally, Budget vs Actual table (Budget, Actual
  and Bal columns, custom items, food-pool breakdown), Budget
  Adjustment and next-month starting trace, loan cumulative
  balances, Single/Family template popup, and Money entries
  (expense entries red, income green).
- Positive and zero amounts stay normal; positive Variance tally
  stays green. Red is by the actual sign of the displayed number.

## v19 — Bank accounts loading fix
- Bank accounts card shows "Loading balances…" with Total in hand
  and Variance as "—" until the accounts document is confirmed
  (present in a snapshot, or a server snapshot proves it does not
  exist yet). No more "Set balance" placeholders or a false
  Variance of −(End Balance tally) while balances load.
- Root cause: a first cache snapshot could carry month plans
  without the accounts doc; the Splitwise rollover marker stamp
  then saved accounts:null over the real balances. Accounts are
  now never written before they have loaded, and the rollover
  waits for them.
- Money snapshot de-dupe is keyed by workspace and never drops a
  snapshot while accounts are unconfirmed; switching workspace
  clears the previous workspace's accounts/templates; a Money
  listener error retries automatically.

## v20 — Monthly Groceries + Dine Out
- Groceries and Dine Out share a month selector (‹ ›, dropdown,
  "This month"), defaulting to the current month. Past months are
  viewable month-wise: grocery trips/items and totals, dine-out
  entries, and the Food/Living pool card for that month (budget,
  🛒/🍽️ breakdown, remaining; negatives red).
- A new calendar month starts fresh automatically (spending
  buckets by trip/entry date; the shopping list carries over).
  Each month connects to that month's Money Food/Living row —
  finish-shopping and dine-out feed only their own month, and
  backdated edits move totals between months. Owners can tap
  "💰 Money <month>" on the pool card to jump to that Money month.
- History is grouped by the selected month with a month total,
  plus a last-6-months strip (🛒 vs 🍽️ per month, tap to view).
  Trips can be edited (date/total, with confirm) or deleted;
  dine-out entries likewise — that month's Money updates.
- Editors see past months too: the owner mirrors every month's
  pool in foodPool.months (one nested map key, so the existing
  Firestore rules size check still passes — no rules change).

## v21 — Bank accounts wipe hardening
- Every write to `money/__accounts__` is now merge-only, and no
  writer can save empty/null balances: `saveAccounts` refuses
  without real anchors, the Splitwise rollover stamps ONLY
  `{splitwiseRolloverMonth}` (merge), import validates anchors
  before writing and never clears the rollover marker, and
  setting one balance preserves every other saved account.
- Generic entry edit/delete refuse reserved docs
  (`__accounts__`, `__templates__`, `__budgets__`, plan docs);
  plan save/delete/import validate the month key, so no writer
  can collide with or delete the accounts doc. Templates and
  budgets writes are merge-only too.
- If the server accounts doc arrives empty/null (e.g. an old
  app version on another phone stamped `accounts:null`), real
  anchors are kept in memory and the doc self-heals merge-only;
  anchors are also backed up on the owner's phone (per
  workspace) and restored + healed after a reload. Total in
  hand / Variance show "—" unless balances are loaded with
  real anchors — never 0.00 / −tally placeholders.


## v22 — New Money item, Undo (Ctrl+Z), auto-save everything
- **＋ New item in Money**: a clear button in the Money bar, in
  ⚙️ More, under the Budget vs Actual table, and inside every
  group card ("＋ New item in Daily Living", etc.). Name, budget
  and actual; optional "also copy budget to future forecast
  months". The item appears in its group, is editable/deletable
  in place, and counts in the group subtotal, Total Expenses /
  Total Income and End Balance through the same sheet equations.
  Month-scoped: it lives in the selected month's plan.
- **Undo like Ctrl+Z**: ↩ Undo / ↪ Redo buttons in the Money bar
  plus Ctrl/Cmd+Z, Ctrl+Shift+Z and Ctrl+Y. Covers amount edits,
  new item add/edit/delete, entry add/edit/delete, transfers,
  Budget Adjustment edits, account balance edits, template cell
  edits, template Apply, template reset, budget import, forecast
  month add/delete and overall budget edits — plus grocery /
  dine-out / trip detail edits. Only the affected docs are
  snapshotted before the change (in memory + sessionStorage per
  workspace), so undo restores exactly those and figures
  recompute. Import and template reset ask first and are
  undoable afterwards.
- **Whatever edit, auto-save**: inline amounts/names save on
  blur/Enter, new-item fields save on blur/change/Enter,
  template popup cells, Budget Adjustment, account balances and
  grocery/dine-out/trip/product/money detail forms all save as
  you edit — no Save button needed (detail forms now have Done).
  A small "Saving… / ✓ Saved" pill shows every auto-save, and
  the undo snapshot is always taken before it.

- Template popup apply choices are explicit, with a Single/Family
  selector: **Apply to selected month**, **Apply to ALL forecast
  months**, and **Add new forecast month + apply**. The
  **＋ Forecast month** button is visible in the Money month bar
  and as a **＋ Add month** card at the end of the End Balance
  forecast strip (and list) — not buried in ⚙️ More. A new month
  is the month after the last forecast month, appears in the
  selector/strip immediately, auto-saves, and undo covers both
  apply and add-month.


## v23 — Easy flexible input + Money category tabs
- Type a name in Groceries Add, Dine Out, Money New item, or Money
  Add entry: ranked fuzzy suggestions appear (recent/frequent
  first); tap or press Enter to select. Selecting a Money item
  fills its category automatically. History-only grocery names
  can be re-added in one tap; no match offers creating a product.
- Amounts accept commas, spaces, +/-, and k suffix (1,500 / 2.5k /
  -300), use the numeric keyboard, and select-all on focus.
  Dine Out has quick-amount chips. Enter in Money New item
  Actual saves and opens the next item.
- Money has sticky category tabs: All, Income, Loan, Living
  Country, Home, Daily Living, Transportation, Entertainment,
  Misc, Wedding, Travel/SL, Education, Sathka/Zakath,
  Investment, Transfer. A tab filters the table and entries,
  shows that category's Budget/Actual/Bal, and search filters
  within the tab. The selected tab is remembered for the session.

- Premium UI (v23): glass cards, gradient heroes/top bar, floating
  glass bottom navigation, pill category tabs, smooth micro-
  animations (reduced-motion respected), dark-mode friendly,
  accessible contrast, red negatives preserved. Presentation
  only — functions, equations and tap delegation unchanged.

## v24 — Compact top, frozen Money search, colorful month picker

- Top information is small: slim header, slim Groceries/Dine Out/Money
  switcher, one tiny Live line (role · people · version · ↻).
- Money category tabs + a small search bar are frozen (sticky) and
  always visible while scrolling the table. Type an item name and the
  matching item appears directly below the search as an editable row
  (tap Budget/Actual — auto-saves, undoable); ✕ clears. The table
  below filters by the same search.
- Month selector redesigned: colorful gradient pill (past = blue,
  this month = green/teal, forecast = violet/amber) with round ‹ ›
  buttons; tapping opens a modern month popover (same in Groceries,
  Dine Out and Money) — no native dropdown.
- Overall neater/cleaner spacing and softer shadows; all functions,
  equations, live sharing, red negatives and dark mode unchanged.

## v25 — Short month picker + Money search/tabs frozen at top

- Month selector is short now: tap the month pill and pick the
  **Year separately** (‹ year pills › for the years present), then
  tap one of **12 short month pills** (Jan–Dec, 4×3 grid). Past =
  blue, this month = green, forecast = violet; a dot means that
  month has data, faded months can still be opened as a new view.
  Previous 1/2 are small links under the grid. No long dropdown
  list — same picker in Groceries, Dine Out and Money.
- Money **search is at the top, frozen with all the category
  tabs**: one sticky pane directly under the compact header holds
  the month row, the search bar, every category tab (sideways
  scroll with faded edges) and the editable search results — all
  always visible while scrolling, before the End Balance hero.
- Every tab bar drags by mouse click-drag (grab cursor, click
  suppressed after a real drag, plain click still selects): Money
  category tabs, grocery category tabs, section switcher when it
  overflows, forecast strip, Money month nav, year pills, bottom
  tab bar, last-6-months strip, end-balance chart and every other
  horizontal chip/tab row. Touch keeps native swipe.

## v26 — Frozen up to End Balance + quick-add expense from search

- The Money frozen header now goes **up to End Balance**, narrow
  but readable, properly arranged: month row, a compact End
  Balance bar (End actual/projected · Budget end · Budget
  Adjustment · Variance), the small search bar, and all category
  tabs — everything visible while scrolling (~175px on mobile).
  Forecast strip and bank accounts scroll below; New item /
  Forecast month / Template / More moved to a slim action row
  under the frozen pane. Search results overlay below the pane.
- **Quick-add from search:** type an item (e.g. "petrol") and it
  appears below the search with its current actual. Enter an
  amount (+ optional note) and tap **＋ Add** — the amount is
  added **on top of the existing actual** (existing + new amount)
  and recorded as a dated entry, so every addition has a record.
  **Set total** mode sets the actual total instead (the
  difference is recorded as the entry). Works for every Money
  item — expense, income, loan, investment and custom items.
  🧾 Records shows the entry log for that item/month (delete
  there too); ↩ Undo / Ctrl+Z recalls the addition. Totals and
  End Balance update through the same sheet equations.

## v27 — Owner workspace resolution fix

- Reload resolution is deterministic owner-first: every known
  workspace is probed and roles recomputed from the live family
  docs. If the stored pointer points at a shared Editor
  workspace but the user owns their family workspace
  (`our-family`, incl. legacy sole-member claim), the app
  auto-returns there as Owner (Money loads), corrects the
  stored pointer, and shows a notice banner.
- Switching workspace by tapping the switcher (or joining with
  a code) records an explicit choice for that browser session
  only; automatic resolution never writes it. Next session the
  owner lands back in their own workspace.
- Editor-only users still load the shared workspace (their
  personal uid workspace does not steal them); brand-new users
  still get their own fresh workspace.

## v28 — Workspace loading can never hang

- Candidate workspaces are probed **in parallel**, each probe
  time-boxed (3s) via `Promise.allSettled`; the users-doc read is
  time-boxed too (1.5s) and runs alongside the first probes. One
  hanging or permission-denied candidate no longer blocks the
  owner workspace — Money loads for the owner.
- If probes time out but a stored pointer / membership says the
  user owns `our-family` (or points at a workspace), that
  workspace is adopted tentatively (owner claim path included)
  and confirmed by the family snapshot; legacy-claim and pointer
  writes run in the background, time-boxed, so they cannot delay
  subscriptions.
- Loading is capped at ~5s by a watchdog: after that the app
  shows an error card with **↻ Try again** instead of infinite
  "Loading workspace…". Stale resolve attempts can never adopt
  a workspace after retry/logout/switch.

## v29 — Direct-click update, full summary back, undo never stuck

- **Direct click update:** tapping any Money table item's name
  or its Actual opens the same quick-add panel as search —
  **＋ Add** on top / **Set total**, amount, note, and 🧾 entry
  records — right under the row. Not search-only anymore.
  Tapping **Budget** still edits the budget in place; custom
  items keep ✏️ rename + 🗑️ delete.
- **Full summary restored** in the frozen Money header, narrow
  and readable, open by default (▾/▸ Summary toggle):
  Starting, Total Income, Total Expenses (Budget · Actual),
  End Actual, End Budget, Variance, Budget Adjustment with the
  next-month starting trace, Total in hand, and Variance tally.
- **Saving… / Undo fix:** quick-add (and Money entry/transfer)
  now creates the entry optimistically with a client id and
  pushes the undo entry **before** the Firestore write
  completes — ↩ Undo is enabled immediately and Ctrl+Z works
  even while syncing (the amount field blurs after adding).
  Undoing a still-syncing entry cancels it so it cannot
  resurrect when the write lands. The save indicator times out
  after 8s to "✓ Saved on phone · syncing…" instead of sitting
  on "Saving…" for minutes.

## v30 — Clean pool card, spacious summary, ＋ per item, Excel accounts

- Groceries/Dine Out Food pool card: numbers only, no description text.
- Money summary back to the spacious summary card below the frozen
  header (month + End Balance + search + tabs stay frozen/narrow).
- Every Money item row has a clear ＋ button (add expense on top,
  amount focused); direct click on name/Actual still works.
- Bank accounts match the Excel account area (Actual Expense
  BS2:BX2, Splitwise BQ4, SL BQ7/BZ2, Others BW4). New
  "🏦 Accounts only" / "↺ Excel" reset restores ONLY bank
  accounts from the private budget-import.json — plans and
  templates untouched, undoable.

## v31 — Previous summary, SAR/LKR link, input fix, SL transfer ledger

- Summary back to previous spacious hero layout (End hero + stat
  cards + rows), not the v30 card / congested grid.
- Editable exchange rate 1 SAR = X LKR (sheet Budget!BQ4 /
  Actual BQ2). Forecast SL budget linked (SLT 7188/rate,
  To Selma 50000/rate, Sathka 30000/rate, To Home 150000/rate);
  SL items accept SAR or LKR input, actual stored in SAR at the
  recording rate so completed months stay fixed.
- Money amount input: re-render focus restore no longer
  re-selects text (2nd digit no longer replaces the 1st).
- SL transfer ledger per Excel Actual rows 144-147 (Amount Sent,
  Exchange Rate, weighted Average Exchange Rate, Total Sent),
  with SAR sent, LKR received, charges, SL in/out and final
  SL balance. Re-import private budget file once to load the
  Excel transfer history (display-only, no double count).

## v32 — SL transfer ledger card fix

- Ledger card no longer depends on display-only import entry
  docs: imported Excel rows 144 (Amount Sent) / 145 (Exchange
  Rate) are derived from the already-imported month plans, so
  Dec 2026 (-36.47 SAR x 88.35) and Jan 2027 (908.06 x 88.10)
  show with final transfer 871.59 SAR and weighted average
  88.09 LKR/SAR. Imported entry docs for plan months are
  deduped (no double count); real app transfers still add.
  Import now upserts ledger entries (month field kept, file
  LKR received used) and undo covers them.
- No re-import needed for the card fix.

## v33 — Fast-typing amount input fix

- Snapshot re-renders no longer replace a focused Money amount
  input mid-typing: renders queue while typing and flush on
  blur / typing idle, preserving value and caret (quick-amount
  and note fields are now named for focus restore).
- Money search renders are debounced (220 ms) instead of
  re-rendering per keystroke; select-all on focus no longer
  fires if the user already typed the first digit fast.

## v34
- Distinct modern amount inputs (editable amber/teal vs page background).
- Internal Bank Charge (0.57/1.15 presets) and SL Bank Charge separate items.
- SL Bank SAR equivalent from weighted average transfer rate to date, not manual rate; manual rate links forecast SL items only.
- SL transfer does not change Saudi balance; LKR added to SL Bank; ledger details in Transfer tab only.
- Delete forecast month (visible) and delete forecast amount per item, confirm + undo.
- Past months auto-freeze 7 days after month end; Unfreeze opens 7 days. Budget Adjustment pending until Confirm & Freeze month.
- Any expense SAR/LKR toggle with editable rate, record keeps LKR + rate.

## v35
- Manual rate (1 SAR = 80 LKR) linked to forecast budget AND Single/Family template SL items (To Selma 50,000, SLT 7,188, Sathka 30,000, To Home 150,000 LKR ÷ rate). Template popup shows LKR + SAR; editing template LKR updates SAR; rate edit updates template SAR + forecast apply.
- SAR/LKR entry toggle on all Money items: quick-add, Add Entry, and New item (budget/actual converted, LKR + rate kept).
- Internal Bank Charge visible row in Misc (0.57/1.15 presets) and SL Bank Charge visible row in Transfer (sheet row 136), not only suggestions.

## v36
- Budget Adjustment is not shown or applied in next month's starting until Confirm & Freeze: before confirm, next month starting is budget only everywhere (summary Starting, hero, adjustment trace, forecast chain) and only the current month shows a pending note with no pending-actual starting amount. After Confirm & Freeze, the adjustment appears in next month starting (budget end + adjustment = actual end) and the month is frozen; unfreezing reverts next starting to budget only until re-confirmed. Forecast-to-forecast budget chain and sheet-gated future actual column unchanged; template edits untouched.

## v37
- Variance tally ignores SL conversion revaluation: SL Bank SAR in Total in hand uses the average transfer rate (88.09, 908.22 SAR) while the sheet tally baseline values it at the manual rate (80, 1,000.06 SAR); the -91.84 difference is shown as a separate small "SL conversion difference" note in Summary and Bank accounts, not counted in Variance. Variance is 0 when balances match the import; unrecorded income/expense (including an unrecorded LKR balance change, at manual-rate SAR value) still moves it, and a recorded SL transfer (Saudi balance unchanged) tallies to 0 via a recorded-transfer offset.

## v38
- SL transfer / SL Bank SAR conversion also uses the manual rate (1 SAR = 80 LKR): SL Bank 80,005.04 LKR = 1,000.06 SAR, Total in hand 10,095.92, Variance 0 naturally; conversion-difference note/exclusion removed. Weighted average transfer rate (88.09) is information only in the Transfer tab ledger. Budget Adjustment still hidden from next month starting until Confirm & Freeze.

## v39
- Removed all "Adjustment to [next month] starting" trace text/rows everywhere (summary, freeze bar, hero), before and after Confirm & Freeze. Only a simple ⏳ pending / ✓ confirmed label shows; no next-month adjustment line. Chain logic unchanged (adjustment still reaches next month starting only after Confirm & Freeze).

## v40
- Groceries + Dine Out under one Food top tab (inner Groceries | Dine Out); new owner-only Petrol tab linked to Money Transportation → Petrol; proper headings; Food monthly freeze/confirm/unfreeze like Money.

## v41
- Transfers are linked to bank accounts and adjust automatically: an SL transfer asks "From Saudi account" (SAB / SNB / Al Rajhi / Barq / STC Bank / On Hand (KSA) / Others), deducts SAR sent + charges from that account, credits the LKR received to SL Bank, and records the charge in Money → SL Bank Charge (row 136). Money Transfer rows (135/136/139), the SL ledger final amount and weighted average rate update from the same entry.
- General account-to-account transfers adjust both accounts; their charges record as Internal Bank Charge (Misc). Total in hand and End Balance move together, so Variance stays correct with no offset and nothing double-counts.
- Editing a transfer (amount inline, or From/To/amount/rate/charges in its details) re-derives every linked amount; deleting reverses both accounts; undo/redo restores exactly. Imported Excel transfers stay ledger-only and are never re-applied to balances; movements on/before an account's anchor date stay inside that anchor.

## v42
- Renamed the Food top tab/headings to **Groceries & Dine Out** everywhere user-visible (top tab, Groceries & Dine Out Budget card/dialog, freeze bar, toasts, login subtitle "Groceries & Dine Out • Petrol • Money"). Internal keys unchanged (`food`, `foodPool`, `foodInner`, freeze fields), and the Excel Money row keeps its sheet name "Food/Living Expense".
- Share panel now states only the Groceries & Dine Out tab is shareable; Petrol and Money are owner-only (already enforced in UI + Firestore rules).

## v43
- ONE freeze for the whole month: Confirm & Freeze in Money, Groceries & Dine Out, or Petrol freezes EVERYTHING for that month — Money budget + actual + entries + Budget Adjustment, template apply / forecast budget edits / delete forecast, Petrol records, and Groceries & Dine Out with their shared budget pool. Past months auto-freeze (budget too) 7 days after month end; 🔓 Unfreeze opens everything for 7 days. Undo/redo, budget import, Splitwise rollover and baseline capture never change a frozen month. The SAR/LKR rate is stamped on the plan at freeze (`frozenSlRate`) so a later rate edit never moves a frozen month's linked SL budget; open forecast months keep following the live rate.
- Groceries & Dine Out history graph like Petrol: last 6 months with 🛒 Groceries actual, 🍽️ Dine Out actual, and Σ combined actual vs the shared budget (light = budget, dark = actual, red = over); tap a month to view it.

## v44
- SL transfer exchange rate is now clearly visible and editable in both directions (Saudi → SL and SL → Saudi), prefilled with the manual rate (1 SAR = 80 LKR), with a live preview: LKR amount sent / SAR received (LKR ÷ rate), charges, and exactly what each bank account will do. Accounts, Money Transfer rows and the SL ledger still adjust automatically; editing a transfer shows its rate (prefilled manual if missing).
- Groceries & Dine Out graph split fixed: individual 🛒/🍽️ values no longer show misleading 0 while combined is nonzero. Recorded app split is shown; when one side is recorded and the combined sheet total is known, the remainder is the other side (Dec 2026: dine out 100 recorded, groceries = 2,773.52 − 100 = 2,673.52). Past sheet-only months with no recorded split show combined only, labelled "split not recorded"; manual/sheet remainder is labelled unallocated. Same split in the budget pool card and month strip.

## v45
- Click End Balance for any month (frozen hero, Money Summary hero / Total Expenses / End Balance stats, forecast chips + list, End Balance chart bars) opens a Total Expenses window for that month: End Balance + Total Expenses (forecasted) summary, then every expense item grouped as in the sheet (Living Country, Wedding, Other, Investment, Transfer, Budget Adjustment) with Budget / Actual / Bal. Budget and Actual are editable instantly in the window (auto-save + ↩ Undo, Total Expenses and End Balance update live; actual edits adjust the sheet base so recorded entries never double-count; transfer/adjustment actuals are derived and read-only). Frozen months open read-only with a 🔒 note.
- Click outside any open window/panel hides it back to the UI: Total Expenses / template / confirm / amount dialogs (backdrop), month picker, share panel, Money More, Add entry, quick-add panel, Money search results, expanded detail forms, new-item / new-product forms, forecast list. Esc closes panels too; clicks inside a panel or on its opener button never close it.
- Scroll position is remembered per tab/section/inner tab/month view (Groceries tabs, Dine Out, Petrol month, Money month + category): scroll somewhere, go to another tab, come back and the same scroll area shows instead of jumping to the top.

## v46
- Groceries & Dine Out history graph moved to the LAST part (bottom) of both inner tabs, not the top under the budget card.
- End Balance strip is narrow/compact: a grid of small chips with month + rounded amount + ▲/▼ delta, 12 months visible at once on a phone (6 across × 2 rows; 4 × 3 on very small phones, 7 across on wider screens). Extra months scroll/drag vertically inside the strip; full amount is in the chip title and the Total Expenses window a tap still opens. Scroll position of the strip is preserved across re-renders.

## v47
- Bank details have their own owner-only top tab (Groceries & Dine Out | Petrol | Money | Bank): all accounts, Total in hand / Variance, transfer form (From/To, 1 SAR = ? LKR, charges with 0.57/1.15 internal presets), SL transfer ledger and manual exchange rate. Bank card removed from Money main; a compact Bank link with Total/Variance jumps there.
- Money sheet very compact: tighter rows/cards/spacing and compact summary, still readable; frozen header/search/category tabs preserved.

## v48
- Confirm & Freeze / Unfreeze buttons are ONLY in the Money tab. Groceries & Dine Out, Petrol (and Bank) show only a small frozen/open status for the month, no button. Freezing a month in Money still freezes everything for that month in all tabs (budget + actual + Groceries/Dine Out + Petrol); unfreezing in Money opens all again for 7 days.


## v49
Confirm & Freeze optimistic + delegated handler; Groceries/Dine Out inner freeze status; End Balance window recorded items only + Add expense search; compact grocery rows.


## v50
- 🤝 Loan top tab (owner-only): per-person borrowed/repaid/cumulative balance, forecast repayment/borrowing schedule by month, detail records (date, amount, SAR/LKR, rate, actual/forecast, note). Posting to Money creates the signed loan entry (actual) or adjusts that month's Loan Budget (forecast repayment negative); uncheck post for sheet items already recorded (detail only, no double-count). Rate-change adjustment: LKR principal borrowed at one rate, returned at another — gain/loss SAR = LKR/borrowed rate − LKR/return rate, recorded in Income → Loan-Rate Change (row 16), actual or forecast. Delete reverses the posting; Undo restores.
- Money shows ONE Loan line (balance, forecast repay/borrow, month Budget/Actual) linking to the Loan tab; per-person rows no longer clutter Money.
- Groceries inner tabs are Add | Shop | History only — List and Products tabs removed, no data loss (catalogue presets still power Add search/select, items still tick off in Shop, History Buy again returns items to Shop).
- Groceries & Dine Out: compact budget card + small 6-month graph at the TOP.
- Freeze verified: Confirm & Freeze (Money only) freezes budget + actual + Loan detail + Groceries/Dine Out + Petrol for that month; past months auto-freeze budget too.
- End Balance window: frozen top (summary + all forecast End Balance chips, tap to switch month) and a Loan detail section for the month included in the forecast totals.

## v51

- Removed Variance (Actual End − Budget End) display everywhere (summary, hero, adjustment row); bank Variance tally kept.
- Confirm & Freeze / Unfreeze button at right corner of Money freeze bar.

## v52
- Groceries & Dine Out graph back DOWN at the bottom as before (compact budget stays small at the top); in the History tab the graph is at the TOP of History.
- Groceries and Dine Out inner tabs each have a freeze pane/view: frozen/open status plus the shared budget shown locked (🔒 Budget … budget frozen) when the month is frozen; budget card Edit/Set is replaced by 🔒 Frozen. Freeze/Unfreeze buttons remain only in Money.

## v53
- Money Loan is one short line (🤝 Loan · balance SAR ›); tap goes direct to Loan tab same month (fixed undefined-month handler).
- Loan tab minimal text: Balance/Forecast totals, per person name + balance + Next + schedule (month · amount), short Add form and Records; explanatory paragraphs removed.

## v54
- Inside Groceries & Dine Out, the top part is frozen/sticky under the app header while scrolling BOTH inner tabs: Groceries | Dine Out inner tabs + month selector + budget card + freeze pane stay visible together, compact (smaller tabs/month/budget/freeze rows). Grocery category tabs stick below the frozen top, not behind it.


## v55
- Grocery Add: big summary/hero card removed. Add now shows only a compact “Need to buy” strip (unchecked items as small chips, tap opens Shop), search and category tabs, then the compact item list. The small budget remains in the sticky/frozen top with Groceries | Dine Out tabs, month and freeze pane.


## v56
- Manual Transfer actual typed in Money (To SL / SL Bank Charge) creates ONE linked transfer entry shown in Bank → SL Transfer Ledger; plan line is not also changed, so no double count. Edit in Bank (From/To/amount/rate/charges) updates Money rows and both bank balances; pending entries prompt to select From account in Bank before balances move.
- Money keeps calculation rows only: Transfer net one line (tap → Bank), no transfer detail, bank charges, Total in hand/Variance/exchange-rate rows, bank jump, accounts-only import, loan cumulative, or transfer Add Entry/entries in Money. Bank tab holds accounts, rate, Record Transfer, SL ledger (editable), bank charges, transfer budget, accounts-only reset.

## v57
- 🗑️ Delete button on each grocery item in Shop, with confirm and ↩ Undo; deletion syncs live to shared editors.

## v58
- Confirm & Freeze / Unfreeze button moved beside the Money month selector in the frozen header, using the right-side space; freeze bar below keeps status text only.

## v59
- Money → Expenses has one **Bank Transfer** item (sheet row 141, replacing the old “Transfer net” line): SL transfer net (sent + SL charge − LKR/manual rate) plus ALL bank charges — internal charges and charges on account-to-account transfers move out of Misc into this line, so Total Expenses/End Balance do not double-count or change.
- A transfer recorded/adjusted manually in Bank (or typed in Money) is the same linked entry and falls into Bank Transfer expense automatically; tap the line to open Bank detail. Account-to-account principal between own accounts is not an expense, only its charge is.

## v60
- Variance tally restored in the Money Summary as one compact row: 💵 Total in hand (all accounts) · ⚖️ Variance tally (in hand − End Balance tally, ✓ everything recorded / expense or income not recorded?), tap goes to Bank. The Bank tab tally remains — both use the same calculation, so they always match.

## v61
- Bank Transfer manual entry visible in Money: ＋ button on the Bank Transfer line opens a manual form (From / To account, amount, rate 1 SAR = ? LKR, charge, date, note). Saving records ONE linked transfer — Bank ledger, both account balances and Money → Expenses → Bank Transfer update together, no double count. Transfer records for the month list under the form with inline edit (From/To/amount/rate/charge/date) and delete (undoable). Searching “Bank Transfer” in ＋ Add entry opens the same manual form.

## v62
- Bank Transfer (sheet row 141) rounding fix: calculation keeps full precision (Dec 2026 row 141 = -88.13526, displayed -88.14) instead of rounding before Total Expenses/End Balance, which had shifted End Balance and made the Variance tally show -0.01. Tally returns to 0.00; display still rounds to 2 decimals.

## v63
- Bank Transfer is now TWO line items in Money → Expenses: **Bank Transfer (Manual)** — manual expense entries typed in Money only (＋ form: amount/date/note, own tap-to-edit budget, records edit/delete; bank accounts and Bank ledger do not move) — and **Bank Transfer (Linked)** — derived from the Bank transfer section (sheet row 141 net + linked charges; tap opens Bank, ＋ opens the Bank Record Transfer form). Separate Budget/Actual for each; Manual + Linked = row 141 exactly, so Total Expenses / End Balance / Variance tally never double-count. Existing entries typed manually in Money (pending/manual-row and Internal Bank Charge entries) classify as Manual; account-linked Bank transfers classify as Linked. Both lines also appear in the Total Expenses window, Bank Transfer Budget card, Money search and Add Entry search.
- Internal Bank Charge preset amount chips (0.57 / 1.15) removed everywhere — charge amount is entered manually.

## v71
- End Balance window: a NEW loan added there is recorded in the
  **Budget column only, under the selected month** (current month
  included) — Actual does not change. Edit it in the Budget
  column; the Loan tab instant add keeps forecast = Budget,
  current = Actual.
- Loan section more editable/comfortable inline: big 44px /
  16px amount inputs everywhere (schedule Budget/Actual, End
  window, record row amount edits in place without opening the
  form, tap a record for every field), and a ＋ Add loan form on
  each person card for the selected month.
- Bank accounts: tap a bank name ✏️ to rename it (transfer
  history follows the new name); 🗑️ deletes an account after
  confirm — it leaves the list, transfer selectors, Total in
  hand and Variance, but transfer history is kept (old entries
  still show the name and can be edited/deleted), and ↩ Undo
  restores the account exactly.

## v70
- Loan cash-flow redesign: Splitwise follows its rule only —
  current month Actual + Budget and next month Budget settle.
  Imported sheet drift in later months (Jul/Aug 2027 row 31) is
  zeroed in calculation, so it no longer shows in Loan schedule,
  forecast borrow/repay totals, or those months' End Balances.
- End Balance window: loan persons below End Balance as cash
  flow — Person · Month, Budget, Actual, month End Balance,
  delete; Loan total row; instant person + amount add, instant
  Budget/Actual edit, records tap-edit/delete, Undo/Ctrl+Z.
- Loan tab same cash flow: summary shows selected month End
  Balance + Loan Budget/Actual; each person schedule is Month ·
  Budget · Actual · End Balance · delete; instant person +
  amount add (same form as End window) plus full form for
  rate-change/LKR detail.

## v69
- End Balance window: month chips now drag-scroll with the mouse
  (and swipe on touch) — the chip strip joined the generic
  drag-scroll handler, with click suppression after a real drag
  so releasing never selects a month by accident.
- The summary over the End Balance window is now **End Balance
  only** — the Total Expenses and Starting + Total Income boxes
  were removed (Total Expenses still shows in the window footer).
- Loan Budget in the End Balance window: instant add on a
  forecast month is labelled **Budget amount** and recorded as
  that month's Loan Budget, shown/editable in the Budget column
  and included in forecast End Balance.

## v68
- End Balance (Total Expenses) window: visible **↩ Undo / ↪ Redo**
  buttons in the window header (enabled only when there is a
  change to recall), and **Ctrl+Z / Ctrl+Shift+Z works inside
  the window**, including while an amount field is focused.
- Instant loan add in the End Balance window: **person + signed
  amount only** (+ borrow, − repay; existing people suggested,
  new person typed). It plays on the selected window month —
  forecast month goes to that month's Loan Budget, current/past
  month to Actual — posts to Money and appears in the Loan tab
  instantly. One Undo recalls it. The full loan form stays in
  the Loan tab.

## v67
- Bank transfer fix: SAB -> SL now deducts SAB and adds SL Bank
  immediately, whatever the transfer date. Root cause: balances
  only counted transfers dated after the account anchor date, and
  the Excel import anchor is dated 31 Dec 2026 — so a transfer
  recorded in December never moved either balance. Every app
  transfer now moves both accounts (From deducted amount +
  charges, To credited received); imported Excel transfers stay
  ledger-only (already inside the anchor, no double count).
  Tapping a balance to set it stores the typed value minus
  existing transfer movements, so it displays exactly and later
  edits/deletes still reverse exactly. Recording a transfer now
  toasts both new balances; editing a pending manual transfer in
  entry details also clears the pending link.

## v66
- Loan tab: visible 🗑️ delete button on every loan item — each
  record, each person schedule month, and each person card
  (all open months). Confirm first; the Money posting (actual
  entry / forecast Budget) is reversed, frozen months and
  Splitwise stay untouched, and ↩ Undo restores everything.

## v65

- Template: ＋ New template item (name, Money category, Single/Family
  amounts, SAR or LKR) — appears in the Money dropdown list, search
  and category card immediately; Apply sets its forecast budget.
- Loan tab: no Starting Balance / Forecast End Balance; cards drag
  by the ⠿ handle (mouse/touch, order saved). Loan records and
  schedule amounts edit instantly in the Loan tab AND the End
  Balance window (every field, auto-save, Undo, Money linked).
- Bank Transfer Ledger shows EVERY entry — Manual, Linked (SL and
  KSA↔KSA) and Imported — with This month / All entries toggle;
  tap any entry to edit (incl. date). Nothing is hidden by month
  or type filters.

## v64
- Refresh keeps the same tab: active top tab (Groceries & Dine Out / Petrol / Money / Loan / Bank), inner tabs (Groceries|Dine Out, Add|Shop|History, Money category) and the month shown in each section persist in localStorage (per user) and restore after a browser refresh. Owner tabs restore only for the owner — an editor on the same browser lands in Groceries & Dine Out only.
- Sri Lanka Transfer Ledger records show as plain recorded items with NO edit bar/inputs visible; tap a record to open its inline edit (From/To/amount/rate/charges/delete), tap again or click outside/Esc to close. Imported Excel rows and frozen months stay read-only.

## v72
- Loan: additional descriptions/helper text removed; narrow
  compact lines (rows, inputs, cards, records).
- End Balance full list: every month (Month · Budget · Actual ·
  End Balance), scrollable, tap to select — in the End Balance
  window and as a draggable card in the Loan tab.

## v73
- Bank + Money text names: plain text, click/tap the name itself
  to edit inline (auto-save). No pencil icon and no highlight
  box/underline on bank account names/balances or Money custom
  item names (table, search results, End Balance window).

## v80
- Grocery catalogue expanded in every section, LuLu-hypermarket
  style: 199 → **766 generic items** (no brands/prices). Spices now
  include cinnamon sticks/powder, green/black cardamom, cumin seeds,
  white/black pepper, masalas, herbs and sambols; a new
  **Electronics** section covers charging cables, chargers, power
  banks, AA/AAA/rechargeable batteries, earphones/earbuds, bulbs,
  adapters and small appliances. Vegetables, Fruits, Dairy, Meat,
  Bakery, Pantry, Snacks, Frozen, Drinks, Baby & Kids, Household,
  Personal Care and Other were all expanded too.
- Auto-merge is seed-versioned (SEED_VERSION 3): existing families
  receive only the new v80 items once, duplicates are skipped by
  normalized name, renamed categories are honoured, and items
  deleted before the update are not brought back.

## v81
- Grocery tabs readable when unselected: in dark mode the
  unselected Groceries/Dine Out switch and category tabs could
  show near-white text on a white/light surface (invisible).
  Unselected labels are now pinned dark-on-light (light mode) /
  light-on-dark (dark mode); the selected tab stays the green
  pill. Item names, search suggestions and chips likewise use
  explicit ink colours.
- Electronics: generic **Cable** added (catalogue 766 → 767
  items, SEED_VERSION 4) alongside Charging cable, USB-C /
  Micro USB / Phone / Fast charging cable, HDMI cable and Aux
  cable. Existing families auto-merge only the new item once;
  a family that skipped v80 (no seed marker) now also receives
  the v80 seed-v3 items — the no-marker baseline is fixed at
  seed v2 instead of SEED_VERSION − 1. Deleted items stay
  deleted and duplicates are skipped by normalized name.
- The app version stamp is shown to the owner only — hidden on
  the login screen and for shared editors everywhere (header,
  live badge, update toast). Internal version/cache bump
  unchanged (v81).

## v82
- All tab font colours fixed, selected and unselected, in light
  and dark mode: top sections, bottom Add/Shop/History,
  Groceries/Dine Out, grocery + Money category tabs,
  Single/Family + ledger scope, quick Add/Set + SAR/LKR, month
  pill/arrows/year/month grid, and month/forecast/End-Balance/
  loan chips and month rows. Explicit background + font colour
  pairs replace inherited near-white ink on white chips, the
  dark-green active bottom-tab text on the dark tab bar, and
  white selected text over bright green/teal/yellow gradient
  ends. Contrast-audited (unselected 14.71:1 light / 12.95:1
  dark; selected white-on-green >= 5.36:1).

## v83
- Clear UI redesign: the full green background is removed.
  Neutral page background, white/light cards, dark text, visible
  borders and section headings identify tabs, cards and forms.
  Green is now only an accent for selected tabs, primary actions,
  progress and focus. Dark mode uses neutral charcoal surfaces
  with lighter cards and light text. Layout and functions are
  unchanged.

## v85
- No duplicate/unwanted text: budget shown once (freeze pane budget removed), Need to buy strip removed, sync/Live/owner/people/version/signed-in labels removed, duplicate tab/month headings removed (Shop/History/Dine Out hero/Petrol/Loan/Bank/Money summary). Short headings only; sections separated with gaps, stronger card borders and heading dividers in every tab.

## v84
- Less text: helper/description paragraphs removed across tabs; short labels/headings/empty states only. Necessary warnings kept short (frozen, missing balances).

## v86
- Sign up: new user gets their own new empty budget/workspace, not the owner's. Confirm password on sign-up.
- Settings (⚙️): Theme Dark / White / System, saved on the device.
- Change password: previous password + new password twice, with Firebase re-authentication.

## v92
- Phone still showing Bank "Set balance" fix: force service-worker update detection (versioned SW script, updateViaCache none, checks on boot/focus/visible/online/every 5 min), clear stale app caches, activate any waiting worker and auto-reload once per version. The known owner account (swatchat4) is direct evidence for the owner workspace (our-family) — stale failure marker/personal-workspace traps are cleared and balances load from the live money snapshot (snapshot anchors are never deduped away; Retry restarts the money listener, and for the known owner goes direct to our-family). Firestore rules still require real ownership, so identity alone grants no data.

## v91
- Bank "Couldn't load balances" on phone fix: root cause was workspace/permission/auth timing — server-only reads (getDocFromServer) for the owner workspace, users doc and __accounts__ timed out or were denied while auth/workspace were still settling, stranding the owner in the empty personal workspace. Now: auth is ready (session + ID token) before any probe/subscription; the known owner goes directly to their owner workspace fid (remembered per user / our-family bank backup evidence), confirmed by the normal family + money snapshots; balances load from the normal money snapshot + normal getDoc + phone backup, never server-only, and the live snapshot stays on after an error card so balances appear without tapping Retry. A same-workspace snapshot restart no longer wipes painted balances. If loading still fails, Bank shows a small owner-only error code (e.g. permission-denied, snapshot-timeout).

## v90
- Bank Retry/Loading stuck fix: balances paint instantly from this phone's backup + Firestore cache while the server confirms in parallel (server wins). No long retry gate — server fetch times out at 3.5s into a clear "Couldn't load balances" card with ↻ Retry (plus one quiet background retry), instead of endless Loading. One definitive server-missing answer shows Set balance only when no cache/backup anchors exist. Retry keeps on-screen balances and checks the owner workspace in parallel.

## v89
- Bank balances missing on phone fix: owner workspace (our-family) is probed from the server with retry and wins over an empty personal workspace; "My workspace" no longer offers the empty personal workspace to the owner. Accounts are fetched with getDocFromServer (bypasses stale phone cache) with backoff retry; "Set balance" shows only after repeated definitive server answers, with a ↻ Retry button. Stale accounts backup/snapshot signature are cleared and rewritten from server anchors. Server balances are never overwritten from cache/backup.

## v88
- Bank balances: blank/invalid anchors are missing (never false 0.00); a real 0 still shows. Totals/Tally stay — until every live account has a balance, and missing accounts are named while real balances still show.
- Backup restore: anchors restore from this phone's backup even before month plans arrive, partial missing anchors are filled from backup, and a partial list never downgrades the backup.
- Owner workspace (our-family) opens by default over an empty personal/new workspace; a brand-new sign-up still gets their own empty budget.

## v87
- Settings: Theme Dark / White / System inside Settings; Change password collapsed until tapped. Added working Text size (Normal/Large), Amounts (2 decimals/Whole), Start tab (Last used/Groceries/Money), and Notifications enable/test.
- Top tabs: one horizontal row, drag with mouse or swipe left/right on touch; a drag/swipe does not select a tab on release.

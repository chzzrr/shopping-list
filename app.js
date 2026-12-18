import { firebaseConfig } from "./config.js";

const FB = "https://www.gstatic.com/firebasejs/13.4.0/";
const AISLES = ["Produce", "Dairy & eggs", "Bakery", "Meat & fish", "Pantry", "Frozen", "Drinks", "Household", "Other"];
const KW = {
  "Produce": "apple banana orange lemon lime grape berr avocado tomato potato onion garlic carrot lettuce spinach kale cucumber pepper broccoli mushroom herb basil coriander cilantro parsley ginger salad fruit veg celery pear peach melon courgette zucchini",
  "Dairy & eggs": "milk cheese butter yogurt yoghurt cream egg feta mozzarella cheddar parmesan",
  "Bakery": "bread bagel roll bun croissant tortilla wrap pitta pita baguette muffin cake loaf sourdough",
  "Meat & fish": "chicken beef pork mince sausage bacon ham turkey lamb fish salmon tuna prawn shrimp steak",
  "Pantry": "rice pasta flour sugar salt oil vinegar sauce spice cereal oat bean lentil tin can soup honey jam peanut nut coffee tea stock noodle chocolate crisp chip biscuit cookie snack",
  "Frozen": "frozen ice peas pizza",
  "Drinks": "juice water soda cola beer wine sparkling lemonade",
  "Household": "soap detergent toilet paper towel bin bag sponge shampoo toothpaste bleach foil cling battery washing dishwasher laundry cleaner"
};
const guess = n => {
  n = n.toLowerCase();
  if (/frozen|ice cream/.test(n)) return "Frozen";
  for (const a in KW) if (KW[a].split(" ").some(k => n.includes(k))) return a;
  return "Other";
};
const $ = i => document.getElementById(i);
const store = {
  get: k => { try { return localStorage.getItem(k) } catch { return null } },
  set: (k, v) => { try { localStorage.setItem(k, v) } catch {} }
};
const newId = (n = 8) => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => "abcdefghijkmnpqrstuvwxyz23456789"[b % 32]).join("");

// ---- Which list? The list id lives in the link (#id) and is remembered for the home-screen app.
// Every device opens this shared household list by default. Join/new-list still let you use others.
const HOME_LIST = "v949xsjmbej59mwm889q";
let mergeFrom = "";
if (!store.get("homeV1")) {
  // One-time move: put this device on the household list and bring its old items along.
  const old = store.get("listId");
  if (old && old !== HOME_LIST) mergeFrom = old;
  store.set("listId", HOME_LIST); store.set("homeV1", "1");
  if (location.hash.slice(1) === old) history.replaceState(null, "", "#" + HOME_LIST);
}
const firstRun = false;
let listId = location.hash.slice(1);
if (!/^[a-z0-9]{12,40}$/.test(listId)) listId = store.get("listId") || HOME_LIST;
store.set("listId", listId);
history.replaceState(null, "", "#" + listId);
const pretty = id => id.match(/.{1,4}/g).join(" ");
// Accepts a full link, a bare #code, or a code typed with spaces or dashes.
const parseCode = t => { t = (t || "").trim(); if (t.includes("#")) t = t.split("#").pop(); t = t.toLowerCase().replace(/[^a-z0-9]/g, ""); return /^[a-z0-9]{12,40}$/.test(t) ? t : "" };
const switchTo = id => { store.set("listId", id); location.hash = id; location.reload() };
const shareUrl = () => location.origin + location.pathname + "#" + listId;

let myName = store.get("name") || "";
let items = new Map(), editing = null, lastDel = null, toastT, remote = null;
const listEl = $("list");

function setStatus(t, on) { $("status").textContent = t; $("dot").classList.toggle("on", !!on) }
function toast(m, canUndo) {
  $("toastMsg").textContent = m; $("undo").style.display = canUndo ? "" : "none";
  $("toast").style.display = "flex"; clearTimeout(toastT);
  toastT = setTimeout(() => $("toast").style.display = "none", 6000);
}
const who = n => n ? (n === myName ? "you" : n) : "";

function rowFor(it) {
  let li = listEl.querySelector(`li[data-id="${CSS.escape(it.id)}"]`);
  if (!li) { li = document.createElement("li"); li.dataset.id = it.id }
  const sig = JSON.stringify([it.name, it.qty, it.done, it.aisle, it.by, it.doneBy, myName, editing === it.id]);
  if (li.dataset.sig === sig) return li;
  li.dataset.sig = sig;
  li.className = it.done ? "done" : "";
  li.replaceChildren();
  const ck = document.createElement("button"); ck.className = "ck"; ck.type = "button"; ck.dataset.act = "toggle";
  ck.setAttribute("aria-label", (it.done ? "Untick " : "Tick ") + it.name); ck.appendChild(document.createElement("span"));
  const mid = document.createElement("div");
  const acts = document.createElement("div"); acts.className = "acts";
  const btn = (t, a) => { const b = document.createElement("button"); b.type = "button"; b.textContent = t; b.dataset.act = a; b.setAttribute("aria-label", t + " " + it.name); acts.appendChild(b) };
  if (editing === it.id) {
    mid.className = "ed";
    const n = document.createElement("input"); n.value = it.name; n.id = "edName"; n.maxLength = 80; n.setAttribute("aria-label", "Item name");
    const qn = document.createElement("input"); qn.value = it.qty || ""; qn.id = "edQty"; qn.maxLength = 20; qn.setAttribute("aria-label", "Quantity");
    const s = document.createElement("select"); s.id = "edAisle"; s.setAttribute("aria-label", "Aisle");
    for (const a of AISLES) { const o = document.createElement("option"); o.textContent = a; o.selected = a === it.aisle; s.appendChild(o) }
    mid.append(n, qn, s);
    btn("Save", "save"); btn("Cancel", "cancel");
    for (const el of [n, qn]) el.addEventListener("keydown", e => { if (e.key === "Enter") saveEdit(it.id); if (e.key === "Escape") { editing = null; render() } });
  } else {
    const nm = document.createElement("div"); nm.className = "nm"; nm.textContent = it.name;
    if (it.qty) { const q = document.createElement("em"); q.textContent = "× " + it.qty; nm.appendChild(q) }
    const by = document.createElement("div"); by.className = "by";
    by.textContent = it.done ? "Got it" + (it.doneBy ? " · " + who(it.doneBy) : "") : (it.by ? "Added by " + who(it.by) : "");
    mid.append(nm, by);
    btn("Edit", "edit"); btn("Remove", "del");
  }
  li.append(ck, mid, acts);
  return li;
}

function render() {
  const all = [...items.values()], done = all.filter(i => i.done).length;
  $("count").textContent = all.length ? `${done} of ${all.length} in the basket` : "Nothing on the list yet";
  $("progBar").style.width = all.length ? (done / all.length * 100) + "%" : "0";
  $("empty").style.display = all.length ? "none" : "";
  $("clearDone").disabled = !done;
  const q = $("q").value.trim().toLowerCase();
  const rows = all.filter(i => !q || i.name.toLowerCase().includes(q)).sort((a, b) => (a.done - b.done) || (a.at || 0) - (b.at || 0));
  const groups = {};
  for (const it of rows) { const g = it.done ? "In the basket" : (AISLES.includes(it.aisle) ? it.aisle : "Other"); (groups[g] ??= []).push(it) }
  const keep = new Set(); let prev = null;
  for (const g of [...AISLES, "In the basket"].filter(g => groups[g])) {
    let sec = listEl.querySelector(`section[data-g="${CSS.escape(g)}"]`);
    if (!sec) {
      sec = document.createElement("section"); sec.className = "g"; sec.dataset.g = g;
      const h = document.createElement("h2"); h.append(document.createTextNode(g), document.createElement("b"));
      sec.append(h, document.createElement("ul"));
    }
    sec.querySelector("h2 b").textContent = groups[g].length;
    if (prev ? prev.nextElementSibling !== sec : listEl.firstElementChild !== sec) prev ? prev.after(sec) : listEl.prepend(sec);
    prev = sec; keep.add(sec);
    const ul = sec.querySelector("ul"); let p = null;
    for (const it of groups[g]) {
      const li = rowFor(it);
      if (p ? p.nextElementSibling !== li : ul.firstElementChild !== li) p ? p.after(li) : ul.prepend(li);
      p = li;
    }
    while (p && p.nextElementSibling) p.nextElementSibling.remove();
  }
  for (const s of [...listEl.children]) if (!keep.has(s)) s.remove();
  if (editing && !document.activeElement?.closest?.(".ed")) $("edName")?.focus();
}

// ---- Saving: Firestore when configured, otherwise this device only.
const plain = it => { const { id, ...r } = it; return r };
async function write(id, data) {
  if (data === null) items.delete(id); else items.set(id, { ...data, id });
  if (!remote) { store.set("local:" + listId, JSON.stringify([...items.values()])) }
  render();
  if (!remote) return;
  try { data === null ? await remote.del(id) : await remote.set(id, data) }
  catch (e) { setStatus("Couldn't save — check your connection", false) }
}

$("add").addEventListener("submit", e => {
  e.preventDefault();
  const name = $("newName").value.trim(); if (!name) return;
  write(newId(), { name, qty: $("newQty").value.trim(), aisle: guess(name), done: false, by: myName, doneBy: "", at: Date.now() });
  $("newName").value = ""; $("newQty").value = ""; $("newName").focus();
});

function saveEdit(id) {
  const it = items.get(id); if (!it) return;
  const name = $("edName").value.trim() || it.name, qty = $("edQty").value.trim(), aisle = $("edAisle").value;
  editing = null;
  if (name !== it.name || qty !== (it.qty || "") || aisle !== it.aisle) write(id, { ...plain(it), name, qty, aisle }); else render();
}

listEl.addEventListener("click", e => {
  const b = e.target.closest("button[data-act]"); if (!b) return;
  const id = b.closest("li").dataset.id, it = items.get(id); if (!it) return;
  const a = b.dataset.act;
  if (a === "toggle") write(id, { ...plain(it), done: !it.done, doneBy: it.done ? "" : myName });
  if (a === "edit") { editing = id; render() }
  if (a === "cancel") { editing = null; render() }
  if (a === "save") saveEdit(id);
  if (a === "del") { lastDel = [[id, plain(it)]]; write(id, null); toast(`Removed ${it.name}`, true) }
});
$("clearDone").addEventListener("click", () => {
  const d = [...items.values()].filter(i => i.done); if (!d.length) return;
  lastDel = d.map(i => [i.id, plain(i)]);
  for (const i of d) write(i.id, null);
  toast(`Cleared ${d.length} ticked item${d.length > 1 ? "s" : ""}`, true);
});
$("undo").addEventListener("click", () => { if (lastDel) { for (const [id, x] of lastDel) write(id, x); lastDel = null } $("toast").style.display = "none" });
$("q").addEventListener("input", render);

// ---- Name and sharing
const nameDlg = $("nameDlg"), shareDlg = $("shareDlg");
function askName() { $("nameInput").value = myName; nameDlg.showModal(); $("nameInput").focus() }
$("nameBtn").addEventListener("click", askName);
nameDlg.addEventListener("close", () => {
  if (nameDlg.returnValue === "ok") { myName = $("nameInput").value.trim(); store.set("name", myName); render(); tellNative() }
  else if (!store.get("name")) store.set("name", "");
});
$("shareBtn").addEventListener("click", () => {
  $("linkBox").value = shareUrl(); $("codeBig").textContent = pretty(listId); $("copyLink").textContent = "Copy link";
  shareDlg.showModal();
});
$("shareOut").addEventListener("click", async () => {
  const text = "Our shopping list: " + shareUrl();
  if (window.AndroidApp) { window.AndroidApp.share(text); return }
  if (navigator.share) { try { await navigator.share({ title: "Our shopping list", url: shareUrl() }); return } catch (e) { if (e.name === "AbortError") return } }
  $("copyLink").click();
});
$("copyLink").addEventListener("click", async () => {
  try { await navigator.clipboard.writeText(shareUrl()); $("copyLink").textContent = "Copied" }
  catch { $("linkBox").select(); $("copyLink").textContent = "Select and copy" }
});
const joinDlg = $("joinDlg");
function openJoin(welcome) {
  $("joinTitle").textContent = welcome ? "Welcome! New list or join one?" : "Join a list";
  $("joinCancel").hidden = !!welcome; $("joinErr").hidden = true; $("joinInput").value = "";
  joinDlg.showModal();
}
$("joinOpen").addEventListener("click", () => { shareDlg.close(); openJoin(false) });
$("joinCancel").addEventListener("click", () => joinDlg.close());
$("joinNew").addEventListener("click", () => { joinDlg.close(); if (!firstRun || listId !== store.get("listId")) switchTo(newId(16)); else afterWelcome() });
$("joinGo").addEventListener("click", () => {
  const id = parseCode($("joinInput").value);
  if (!id) { $("joinErr").hidden = false; return }
  joinDlg.close(); if (id !== listId) switchTo(id); else afterWelcome();
});
$("joinInput").addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); $("joinGo").click() } });
joinDlg.addEventListener("cancel", e => { if (firstRun && !joinedOnce) e.preventDefault() });
let joinedOnce = false;
function afterWelcome() { joinedOnce = true; if (store.get("name") === null) setTimeout(askName, 300) }
$("newList").addEventListener("click", () => switchTo(newId(16)));
addEventListener("hashchange", () => { const h = location.hash.slice(1); if (h && h !== listId) switchTo(h) });
$("codeSmall").textContent = "· List " + listId.slice(0, 4).toUpperCase();
if (firstRun) setTimeout(() => openJoin(true), 300); else if (store.get("name") === null) setTimeout(askName, 400);


// ---- Refresh: reloads the latest list and the latest version of the app.
function refresh() { $("refreshBtn").classList.add("spin"); $("refreshBtn").textContent = "Refreshing…"; location.reload() }
$("refreshBtn").addEventListener("click", refresh);
// Pull-to-refresh for the Android app and home-screen app (browsers already have their own).
if (window.AndroidApp || matchMedia("(display-mode: standalone)").matches || navigator.standalone) {
  const ptr = $("ptr"); let y0 = null, pulled = 0;
  const open = () => document.querySelector("dialog[open]") || editing;
  addEventListener("touchstart", e => { y0 = scrollY <= 0 && !open() ? e.touches[0].clientY : null; pulled = 0 }, { passive: true });
  addEventListener("touchmove", e => {
    if (y0 === null) return;
    pulled = Math.max(0, e.touches[0].clientY - y0);
    const d = Math.min(pulled, 120);
    ptr.style.opacity = Math.min(1, d / 80); ptr.style.transform = `translate(-50%,${d - 48}px)`;
    ptr.textContent = pulled > 90 ? "Release to refresh" : "Pull to refresh";
  }, { passive: true });
  addEventListener("touchend", () => {
    if (y0 === null) return; y0 = null;
    if (pulled > 90) { ptr.textContent = "Refreshing…"; refresh() }
    else { ptr.style.opacity = 0; ptr.style.transform = "translate(-50%,-48px)" }
  });
}


// ---- Notifications when someone else adds an item.
let primed = false;
const notifOn = () => store.get("notify") !== "off";
function alertNew(id, v) {
  const title = (v.by || "Someone") + " added " + v.name;
  const body = v.qty ? "× " + v.qty : "On the shopping list";
  if (!document.hidden) toast(title, false);
  if (!notifOn()) return;
  if (window.AndroidApp?.notify) { window.AndroidApp.notify(id, title, body); return }
  if (document.hidden && "Notification" in window && Notification.permission === "granted")
    navigator.serviceWorker?.getRegistration().then(r => r ? r.showNotification(title, { body, tag: id, icon: "icons/icon-192.png", badge: "icons/icon-192.png" }) : new Notification(title, { body, tag: id })).catch(() => {});
}
function notifLabel() {
  let on = notifOn();
  if (!window.AndroidApp && "Notification" in window && Notification.permission !== "granted") on = false;
  if (!window.AndroidApp && !("Notification" in window)) { $("notifyBtn").hidden = true; return }
  $("notifyBtn").textContent = on ? "Alerts on" : "Alerts off";
  $("notifyBtn").setAttribute("aria-pressed", on);
}
$("notifyBtn").addEventListener("click", async () => {
  const wasOn = $("notifyBtn").getAttribute("aria-pressed") === "true";
  if (wasOn) { store.set("notify", "off"); window.AndroidApp?.setAlerts?.(false); notifLabel(); toast("Alerts off on this device", false); return }
  store.set("notify", "on");
  if (window.AndroidApp) { window.AndroidApp.setAlerts?.(true); window.AndroidApp.requestNotifications?.() }
  else {
    try { if (await Notification.requestPermission() !== "granted") { store.set("notify", "off"); toast("Notifications are blocked. Allow them in your browser's site settings.", false) } }
    catch { store.set("notify", "off") }
  }
  notifLabel();
  if (notifOn()) toast("You'll get an alert when someone adds an item", false);
});
const tellNative = () => window.AndroidApp?.setList?.(listId, myName, notifOn());
tellNative(); notifLabel();

// ---- Start
render();
async function start() {
  if (!firebaseConfig.apiKey) {
    try { for (const it of JSON.parse(store.get("local:" + listId) || "[]")) items.set(it.id, it) } catch {}
    $("setupWarn").hidden = false; setStatus("This device only", false); render(); return;
  }
  const timer = setTimeout(() => setStatus("Still connecting…", false), 10000);
  try {
    const { initializeApp } = await import(FB + "firebase-app.js");
    const fs = await import(FB + "firebase-firestore.js");
    const app = initializeApp(firebaseConfig);
    let db;
    try { db = fs.initializeFirestore(app, { localCache: fs.persistentLocalCache({ tabManager: fs.persistentMultipleTabManager() }) }) }
    catch { db = fs.getFirestore(app) }
    const col = fs.collection(db, "lists", listId, "items");
    remote = { set: (id, d) => fs.setDoc(fs.doc(col, id), d), del: id => fs.deleteDoc(fs.doc(col, id)) };
    if (mergeFrom && listId === HOME_LIST) {
      try {
        const oldSnap = await fs.getDocs(fs.collection(db, "lists", mergeFrom, "items"));
        await Promise.all(oldSnap.docs.map(d => fs.setDoc(fs.doc(col, d.id), d.data())));
        if (oldSnap.size) toast(`Moved ${oldSnap.size} item${oldSnap.size > 1 ? "s" : ""} into the shared household list`, false);
      } catch (e) { console.error(e) }
    }
    fs.onSnapshot(col, { includeMetadataChanges: true }, snap => {
      clearTimeout(timer);
      const next = new Map();
      for (const d of snap.docs) { const v = d.data(); if (v && typeof v.name === "string") next.set(d.id, { ...v, id: d.id }) }
      if (primed) {
        for (const ch of snap.docChanges()) {
          if (ch.type !== "added" || ch.doc.metadata.hasPendingWrites) continue;
          const v = ch.doc.data();
          if (v && typeof v.name === "string" && !v.done && v.by !== myName) alertNew(ch.doc.id, v);
        }
      }
      primed = true;
      items = next;
      if (window.AndroidApp?.markSeen) window.AndroidApp.markSeen(listId, [...next.keys()].join(","));
      const off = snap.metadata.fromCache;
      setStatus(off ? (navigator.onLine ? "Syncing…" : "Offline — will sync later") : "Live · synced", !off);
      render();
    }, err => { clearTimeout(timer); setStatus("Couldn't reach the list — check config and rules", false); console.error(err) });
  } catch (e) { clearTimeout(timer); setStatus("Couldn't load Firebase — are you online?", false); console.error(e) }
}
start();

if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => {});

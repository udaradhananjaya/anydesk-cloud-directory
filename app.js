import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth, GoogleAuthProvider, signInWithPopup, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { getFirestore, collection, addDoc, updateDoc, deleteDoc, doc, onSnapshot, query, orderBy, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

/*
  1. Create a Firebase project.
  2. Register a Web App and paste its config below.
  3. Enable Google sign-in and create Firestore.
*/
const firebaseConfig = {
  apiKey: "AIzaSyDlUfQdKRX63f8fN6N0Lvpe-67epDgzI-s",
  authDomain: "anydesk-cloud-directory.firebaseapp.com",
  projectId: "anydesk-cloud-directory",
  storageBucket: "anydesk-cloud-directory.firebasestorage.app",
  messagingSenderId: "386059232976",
  appId: "1:386059232976:web:f04bde7bb2656665e3e0d5",
  measurementId: "G-ZTSWWJ7WVD"
};

const configured = !Object.values(firebaseConfig).some(v => v.startsWith("PASTE_"));
const $ = id => document.getElementById(id);
const els = {
  signInBtn:$("signInBtn"), signInMainBtn:$("signInMainBtn"), signOutBtn:$("signOutBtn"),
  signedOutPanel:$("signedOutPanel"), appPanel:$("appPanel"), userMenu:$("userMenu"),
  userLabel:$("userLabel"), syncStatus:$("syncStatus"), addBtn:$("addBtn"),
  emptyAddBtn:$("emptyAddBtn"), dialog:$("computerDialog"), form:$("computerForm"),
  search:$("searchInput"), filters:$("categoryFilters"), favorites:$("favoritesFilter"),
  sort:$("sortSelect"), grid:$("computerGrid"), empty:$("emptyState"),
  total:$("totalCount"), favoriteCount:$("favoriteCount"), categoryCount:$("categoryCount"),
  resultCount:$("resultCount"), listTitle:$("listTitle"), listSubtitle:$("listSubtitle"),
  toast:$("toast"), error:$("formError"), save:$("saveBtn")
};
let auth, db, currentUser = null, unsubscribe = null, computers = [];
let activeCategory = "All", onlyFavorites = false, toastTimer;

function toast(message) {
  els.toast.textContent = message; els.toast.classList.add("show");
  clearTimeout(toastTimer); toastTimer = setTimeout(() => els.toast.classList.remove("show"), 2400);
}
function setSync(text, online=false) {
  els.syncStatus.textContent = text;
  els.syncStatus.classList.toggle("online", online);
}
function safeText(value="") {
  return String(value).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}
function normalizeId(value) { return value.trim().replace(/\s+/g, ""); }
function showDialog(item=null) {
  els.form.reset(); els.error.classList.add("hidden"); els.error.textContent = "";
  $("editId").value = item?.id || "";
  $("dialogTitle").textContent = item ? "Edit computer" : "Add a computer";
  $("computerName").value = item?.name || "";
  $("anydeskId").value = item?.anydeskId || "";
  $("computerCategory").value = item?.category || "Home";
  $("computerNotes").value = item?.notes || "";
  els.save.textContent = item ? "Save changes" : "Save computer";
  els.dialog.showModal(); $("computerName").focus();
}
function closeDialog() { els.dialog.close(); }
function timeLabel(timestamp) {
  if (!timestamp?.toDate) return "Not connected yet";
  const date = timestamp.toDate(), diff = Date.now() - date.getTime();
  if (diff < 60000) return "Just now";
  if (diff < 3600000) return `${Math.floor(diff/60000)}m ago`;
  if (diff < 86400000) return `${Math.floor(diff/3600000)}h ago`;
  return date.toLocaleDateString();
}
function render() {
  const search = els.search.value.trim().toLowerCase();
  const categories = [...new Set(computers.map(c => c.category || "Other"))].sort();
  els.total.textContent = computers.length;
  els.favoriteCount.textContent = computers.filter(c => c.favorite).length;
  els.categoryCount.textContent = categories.length;
  const filterNames = ["All", ...categories];
  els.filters.innerHTML = filterNames.map(name => `<button class="filter-chip ${activeCategory===name?"active":""}" data-category="${safeText(name)}">${safeText(name)}${name==="All"?` (${computers.length})`:""}</button>`).join("");
  let shown = computers.filter(c => {
    const matchesCategory = activeCategory === "All" || (c.category || "Other") === activeCategory;
    const matchesFav = !onlyFavorites || c.favorite;
    const matchesSearch = !search || `${c.name} ${c.anydeskId} ${c.category} ${c.notes}`.toLowerCase().includes(search);
    return matchesCategory && matchesFav && matchesSearch;
  });
  const sort = els.sort.value;
  shown.sort((a,b) => sort==="recent" ? (b.lastConnected?.seconds||0)-(a.lastConnected?.seconds||0) : sort==="created" ? (b.createdAt?.seconds||0)-(a.createdAt?.seconds||0) : a.name.localeCompare(b.name));
  els.listTitle.textContent = onlyFavorites ? "Favourites" : activeCategory==="All" ? "All computers" : activeCategory;
  els.listSubtitle.textContent = `${shown.length} saved connection${shown.length===1?"":"s"}`;
  els.resultCount.textContent = `${shown.length} of ${computers.length}`;
  els.favorites.classList.toggle("active", onlyFavorites);
  els.grid.innerHTML = shown.map(c => `
    <article class="computer-card">
      <div class="card-top"><div class="computer-icon">▣</div><div class="card-actions">
        <button class="icon-button ${c.favorite?"fav":""}" data-action="favorite" data-id="${c.id}" title="Toggle favourite">${c.favorite?"★":"☆"}</button>
        <button class="icon-button" data-action="edit" data-id="${c.id}" title="Edit">✎</button>
        <button class="icon-button" data-action="delete" data-id="${c.id}" title="Delete">⋯</button>
      </div></div>
      <h3 title="${safeText(c.name)}">${safeText(c.name)}</h3>
      <div class="computer-id">${safeText(c.anydeskId)}</div>
      <div class="card-meta"><span class="tag">${safeText(c.category||"Other")}</span><span class="last-used">${timeLabel(c.lastConnected)}</span></div>
      <p class="card-notes" title="${safeText(c.notes||"")}">${safeText(c.notes||"No notes")}</p>
      <div class="card-footer">
        <a class="connect-btn" href="anydesk:${safeText(c.anydeskId)}" data-action="connect" data-id="${c.id}">↗ Connect</a>
        <button class="copy-btn" data-action="copy" data-id="${c.id}">Copy ID</button>
      </div>
    </article>`).join("");
  els.empty.classList.toggle("hidden", shown.length !== 0);
  els.grid.classList.toggle("hidden", shown.length === 0);
}
function startApp() {
  if (!configured) {
    setSync("Setup required");
    toast("Add your Firebase configuration to app.js first.");
    return;
  }
  const app = initializeApp(firebaseConfig);
  auth = getAuth(app); db = getFirestore(app);
  onAuthStateChanged(auth, user => {
    currentUser = user;
    els.signedOutPanel.classList.toggle("hidden", !!user);
    els.appPanel.classList.toggle("hidden", !user);
    els.signInBtn.classList.toggle("hidden", !!user);
    els.userMenu.classList.toggle("hidden", !user);
    if (user) {
      els.userLabel.textContent = user.displayName || user.email || "Signed in";
      setSync("Syncing…");
      if (unsubscribe) unsubscribe();
      const q = query(collection(db, "users", user.uid, "computers"), orderBy("name"));
      unsubscribe = onSnapshot(q, snap => {
        computers = snap.docs.map(d => ({id:d.id,...d.data()}));
        setSync("Cloud synced", true); render();
      }, err => { setSync("Sync error"); console.error(err); toast("Could not load your directory. Check Firestore rules."); });
    } else {
      if (unsubscribe) unsubscribe(); unsubscribe = null; computers = [];
      setSync("Not connected"); render();
    }
  });
}
async function doSignIn() {
  if (!configured) { toast("Firebase setup is not complete. See README.md."); return; }
  try { await signInWithPopup(auth, new GoogleAuthProvider()); }
  catch (e) { console.error(e); toast(e.code === "auth/unauthorized-domain" ? "Add this site to Firebase authorized domains." : "Sign-in failed. Please try again."); }
}
els.signInBtn.addEventListener("click", doSignIn);
els.signInMainBtn.addEventListener("click", doSignIn);
els.signOutBtn.addEventListener("click", () => signOut(auth));
els.addBtn.addEventListener("click", () => showDialog());
els.emptyAddBtn.addEventListener("click", () => showDialog());
$("closeDialog").addEventListener("click", closeDialog);
$("cancelDialog").addEventListener("click", closeDialog);
els.form.addEventListener("submit", async e => {
  e.preventDefault(); if (!currentUser) return;
  const name = $("computerName").value.trim(), anydeskId = normalizeId($("anydeskId").value);
  if (!name || !anydeskId) return;
  const duplicate = computers.find(c => normalizeId(c.anydeskId).toLowerCase() === anydeskId.toLowerCase() && c.id !== $("editId").value);
  if (duplicate) { els.error.textContent = "This AnyDesk ID is already in your directory."; els.error.classList.remove("hidden"); return; }
  const payload = {name, anydeskId, category:$("computerCategory").value, notes:$("computerNotes").value.trim(), updatedAt:serverTimestamp()};
  els.save.disabled = true;
  try {
    const id = $("editId").value;
    if (id) await updateDoc(doc(db,"users",currentUser.uid,"computers",id), payload);
    else await addDoc(collection(db,"users",currentUser.uid,"computers"), {...payload,favorite:false,createdAt:serverTimestamp(),lastConnected:null});
    closeDialog(); toast(id ? "Computer updated" : "Computer added");
  } catch (err) { console.error(err); els.error.textContent = "Could not save. Check your internet connection and Firestore rules."; els.error.classList.remove("hidden"); }
  finally { els.save.disabled = false; }
});
els.filters.addEventListener("click", e => { const b=e.target.closest("[data-category]"); if(b){activeCategory=b.dataset.category;onlyFavorites=false;render();} });
els.favorites.addEventListener("click", () => {onlyFavorites=!onlyFavorites;activeCategory="All";render();});
els.search.addEventListener("input", render);
els.sort.addEventListener("change", render);
els.grid.addEventListener("click", async e => {
  const b=e.target.closest("[data-action]"); if(!b) return;
  const item=computers.find(c=>c.id===b.dataset.id); if(!item) return;
  const action=b.dataset.action;
  if(action==="connect") {
    // The browser opens the installed AnyDesk app via its URL handler.
    updateDoc(doc(db,"users",currentUser.uid,"computers",item.id),{lastConnected:serverTimestamp()}).catch(console.warn);
  } else if(action==="copy") {
    try { await navigator.clipboard.writeText(item.anydeskId); toast("AnyDesk ID copied"); }
    catch { toast("Clipboard access unavailable in this browser."); }
  } else if(action==="edit") showDialog(item);
  else if(action==="favorite") {
    await updateDoc(doc(db,"users",currentUser.uid,"computers",item.id),{favorite:!item.favorite});
  } else if(action==="delete") {
    if(confirm(`Delete "${item.name}" from your directory?`)) {
      await deleteDoc(doc(db,"users",currentUser.uid,"computers",item.id)); toast("Computer deleted");
    }
  }
});
document.addEventListener("keydown", e => {
  if(e.key==="/" && !["INPUT","TEXTAREA"].includes(document.activeElement.tagName)){e.preventDefault();els.search.focus();}
  if(e.key==="Escape" && els.dialog.open) closeDialog();
});
if (configured) startApp();
else {
  setSync("Setup required");
  els.signInBtn.disabled = true; els.signInMainBtn.disabled = true;
  els.signInMainBtn.textContent = "Complete Firebase setup first";
}

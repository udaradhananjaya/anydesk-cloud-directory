import { onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { collection, addDoc, updateDoc, deleteDoc, doc, onSnapshot, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { auth, db, returnToSignIn, showAccount } from "./firebase-session.js";
import { serviceUrl, sortServices } from "./jarvis-data.js?v=3";

const $ = id => document.getElementById(id);
let currentUser = null, services = [], unsubscribe = null, generation = 0, ready = false, toastTimer;
let sortField = null, sortDirection = "ascending";
const servicesRef = uid => collection(db, "users", uid, "jarvisServices");
const serviceRef = (uid, id) => doc(db, "users", uid, "jarvisServices", id);

function toast(message) {
  $("toast").textContent = message;
  $("toast").classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $("toast").classList.remove("show"), 2800);
}
function setReady(value) { ready = value; $("addBtn").disabled = !value; }
function loadError(error) {
  console.error(error);
  setReady(false);
  $("syncStatus").textContent = "Sync error";
  $("tablePanel").classList.add("hidden");
  $("emptyState").classList.add("hidden");
  $("loadErrorText").textContent = error.code === "permission-denied"
    ? "Jarvis access is not enabled yet. Publish the updated Firestore rules for this site, then retry."
    : "Could not sync your services. Check your connection and retry.";
  $("loadError").classList.remove("hidden");
}
function actionButton(label, action, id, field) {
  const button = document.createElement("button");
  button.type = "button"; button.className = "button button-light";
  button.textContent = label; button.dataset.action = action; button.dataset.id = id;
  if (field) button.dataset.field = field;
  return button;
}
function render() {
  for (const button of document.querySelectorAll("[data-sort]")) {
    const active = button.dataset.sort === sortField;
    button.closest("th").setAttribute("aria-sort", active ? sortDirection : "none");
    button.querySelector(".sort-indicator").textContent = active ? (sortDirection === "ascending" ? "↑" : "↓") : "↕";
    const nextDirection = active && sortDirection === "ascending" ? "descending" : "ascending";
    button.setAttribute("aria-label", `${button.dataset.label}: sort ${nextDirection}`);
  }
  const rows = $("serviceRows"); rows.replaceChildren();
  const shown = sortField ? sortServices(services, sortField, sortDirection) : services;
  for (const service of shown) {
    const row = document.createElement("tr");
    const name = document.createElement("td"); name.textContent = service.name; row.append(name);
    for (const [field, label] of [["home", "At home"], ["tailscale", "Over Tailscale"]]) {
      const cell = document.createElement("td"), wrap = document.createElement("div");
      wrap.className = "address-cell";
      const address = document.createElement("code"); address.textContent = service[field];
      const actions = document.createElement("span"); actions.className = "address-actions";
      const copy = actionButton("Copy", "copy", service.id, field);
      copy.setAttribute("aria-label", `Copy ${service.name} ${label} address`);
      actions.append(copy);
      try {
        const open = document.createElement("a");
        open.href = serviceUrl(service[field]); open.target = "_blank"; open.rel = "noopener noreferrer";
        open.className = "button button-light"; open.textContent = "Open ↗";
        open.setAttribute("aria-label", `Open ${service.name} ${label} in a new tab`);
        actions.append(open);
      } catch { /* An invalid stored address can still be copied, edited, or deleted. */ }
      wrap.append(address, actions); cell.append(wrap); row.append(cell);
    }
    const manage = document.createElement("td"), actions = document.createElement("div");
    actions.className = "service-actions";
    for (const action of ["edit", "delete"]) {
      const button = actionButton(action === "edit" ? "Edit" : "Delete", action, service.id);
      button.setAttribute("aria-label", `${action === "edit" ? "Edit" : "Delete"} ${service.name}`);
      actions.append(button);
    }
    manage.append(actions); row.append(manage); rows.append(row);
  }
  $("serviceCount").textContent = `(${services.length})`;
  $("tablePanel").classList.toggle("hidden", !services.length);
  $("emptyState").classList.toggle("hidden", !!services.length);
}
for (const button of document.querySelectorAll("[data-sort]")) {
  button.addEventListener("click", () => {
    sortDirection = sortField === button.dataset.sort && sortDirection === "ascending" ? "descending" : "ascending";
    sortField = button.dataset.sort;
    render();
  });
}
function startDirectory(user) {
  const version = ++generation;
  if (unsubscribe) unsubscribe(); unsubscribe = null;
  setReady(false); services = []; $("serviceRows").replaceChildren();
  $("serviceCount").textContent = "";
  $("tablePanel").classList.add("hidden"); $("emptyState").classList.add("hidden");
  $("loadError").classList.add("hidden"); $("syncStatus").textContent = "Syncing…";
  try {
    unsubscribe = onSnapshot(servicesRef(user.uid), {includeMetadataChanges: true}, snapshot => {
      if (version !== generation) return;
      services = snapshot.docs.filter(d => d.id !== "_initialized").map(d => ({...d.data(), id: d.id}));
      services.sort((a, b) => (a.position ?? 999) - (b.position ?? 999) || String(a.name).localeCompare(String(b.name)));
      setReady(true); $("loadError").classList.add("hidden");
      $("syncStatus").textContent = snapshot.metadata.hasPendingWrites ? "Saving…" : snapshot.metadata.fromCache ? "Offline · showing saved services" : "Cloud synced";
      render();
    }, error => { if (version === generation) loadError(error); });
  } catch (error) { if (version === generation) loadError(error); }
}
onAuthStateChanged(auth, user => {
  currentUser = user;
  $("signedOutPanel").classList.toggle("hidden", !!user);
  $("appPanel").classList.toggle("hidden", !user);
  $("userMenu").classList.toggle("hidden", !user);
  $("serviceDialog").close();
  if (user) {
    showAccount(user);
    startDirectory(user);
  } else {
    generation++; if (unsubscribe) unsubscribe(); unsubscribe = null;
    services = []; setReady(false); $("serviceRows").replaceChildren();
    returnToSignIn("jarvis.html");
  }
}, error => toast(`Could not check sign-in: ${error.message}`));
$("signOutBtn").addEventListener("click", async () => {
  try { await signOut(auth); } catch { toast("Could not sign out. Please try again."); }
});
$("retryBtn").addEventListener("click", () => { if (currentUser) startDirectory(currentUser); });
function showDialog(service = null) {
  if (!currentUser || !ready) return;
  $("serviceForm").reset(); $("formError").classList.add("hidden");
  $("editId").value = service?.id || "";
  $("serviceName").value = service?.name || "";
  $("homeAddress").value = service?.home || "";
  $("tailscaleAddress").value = service?.tailscale || "";
  $("dialogTitle").textContent = service ? "Edit service" : "Add service";
  $("saveBtn").textContent = service ? "Save changes" : "Save service";
  $("serviceDialog").showModal(); $("serviceName").focus();
}
for (const id of ["addBtn", "emptyAddBtn"]) $(id).addEventListener("click", () => showDialog());
for (const id of ["closeDialog", "cancelDialog"]) $(id).addEventListener("click", () => $("serviceDialog").close());
$("serviceForm").addEventListener("submit", async event => {
  event.preventDefault();
  if (!currentUser || !ready || $("saveBtn").disabled) return;
  const uid = currentUser.uid, version = generation;
  const id = $("editId").value;
  const payload = {name: $("serviceName").value.trim(), home: $("homeAddress").value.trim(), tailscale: $("tailscaleAddress").value.trim()};
  $("formError").classList.add("hidden");
  try {
    if (!payload.name) throw new Error("Enter a service name.");
    serviceUrl(payload.home); serviceUrl(payload.tailscale);
    if (services.some(s => s.id !== id && String(s.name).toLowerCase() === payload.name.toLowerCase())) throw new Error("A service with this name already exists.");
  } catch (error) {
    $("formError").textContent = error.message; $("formError").classList.remove("hidden"); return;
  }
  $("saveBtn").disabled = true;
  try {
    if (id) await updateDoc(serviceRef(uid, id), {...payload, updatedAt: serverTimestamp()});
    else await addDoc(servicesRef(uid), {...payload, position: Date.now(), createdAt: serverTimestamp(), updatedAt: serverTimestamp()});
    if (version === generation) { $("serviceDialog").close(); toast(id ? "Service updated" : "Service added"); }
  } catch (error) {
    console.error(error);
    if (version === generation) {
      $("formError").textContent = "Could not save. Check your connection and Firestore rules.";
      $("formError").classList.remove("hidden");
    }
  } finally { $("saveBtn").disabled = false; }
});
$("serviceRows").addEventListener("click", async event => {
  const button = event.target.closest("button[data-action]");
  if (!button || !currentUser || !ready) return;
  const service = services.find(s => s.id === button.dataset.id);
  if (!service) return;
  if (button.dataset.action === "edit") { showDialog(service); return; }
  button.disabled = true;
  try {
    if (button.dataset.action === "copy") {
      await navigator.clipboard.writeText(service[button.dataset.field]); toast("Address copied");
    } else if (button.dataset.action === "delete" && confirm(`Delete "${service.name}" from your directory?`)) {
      await deleteDoc(serviceRef(currentUser.uid, service.id)); toast("Service deleted");
    }
  } catch (error) { console.error(error); toast(button.dataset.action === "copy" ? "Clipboard access unavailable. Select and copy the address." : "Could not delete. Check your connection and try again."); }
  finally { button.disabled = false; }
});

import { GoogleAuthProvider, signInWithPopup, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { auth, showAccount } from "./firebase-session.js";

const $ = id => document.getElementById(id);
const requestedPage = new URLSearchParams(location.search).get("next");
// Only these local pages may be used as a sign-in return destination.
const next = ["anydesk.html", "jarvis.html"].includes(requestedPage) ? requestedPage : null;
function showError(message) { $("authError").textContent = message; $("authError").classList.remove("hidden"); }
onAuthStateChanged(auth, user => {
  $("authLoading").classList.add("hidden");
  $("signedOutPanel").classList.toggle("hidden", !!user);
  $("userMenu").classList.toggle("hidden", !user);
  $("directoryIntro").classList.toggle("hidden", !user);
  $("directoryChoices").classList.toggle("hidden", !user);
  if (user) {
    showAccount(user);
    if (next) location.replace(new URL(next, location.href).href);
  }
}, () => showError("Could not check your sign-in. Refresh the page and try again."));
$("signInMainBtn").addEventListener("click", async () => {
  $("signInMainBtn").disabled = true; $("authError").classList.add("hidden");
  try { await signInWithPopup(auth, new GoogleAuthProvider()); }
  catch (error) {
    console.error(error);
    showError(error.code === "auth/unauthorized-domain" ? "This site's domain needs to be authorized in Firebase." : "Sign-in failed. Please try again.");
  } finally { $("signInMainBtn").disabled = false; }
});
$("signOutBtn").addEventListener("click", async () => {
  try { await signOut(auth); } catch { showError("Could not sign out. Please try again."); }
});

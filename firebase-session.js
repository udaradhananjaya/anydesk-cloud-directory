import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";

const app = initializeApp(firebaseConfig);
// Firebase restores the same persistent session on every page of this origin.
export const auth = getAuth(app);
export const db = getFirestore(app);

export function showAccount(user) {
  const name = document.getElementById("userLabel");
  const email = document.getElementById("userEmail");
  name.textContent = user?.displayName || user?.email || "Signed in";
  name.title = name.textContent;
  email.textContent = user?.email || "";
  email.title = email.textContent;
  email.hidden = !user?.email || !user?.displayName;
}

export function returnToSignIn(directory) {
  const home = new URL("./", location.href);
  home.searchParams.set("next", directory);
  location.replace(home.href);
}

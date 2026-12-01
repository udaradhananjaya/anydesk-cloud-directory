# AnyDesk Cloud Directory

A responsive, personal AnyDesk contact directory. GitHub Pages hosts the frontend; Firebase Authentication and Cloud Firestore provide sign-in and cross-device cloud sync.

## Included

- Google sign-in
- Private per-account directory (Firestore security rules)
- Add, edit and delete computers
- Search by name, AnyDesk ID, category and notes
- Categories, favourites and sorting
- Copy ID and launch AnyDesk through its URL handler
- Responsive mobile/desktop layout
- GitHub Actions deployment to GitHub Pages

No passwords are stored. This is a directory of names and AnyDesk IDs/aliases only.

## Directories

- [Home](./index.html) lets you choose a directory.
- [AnyDesk Directory](./anydesk.html) keeps the original AnyDesk interface and data.
- [Jarvis IP Directory](./jarvis.html) manages service names, home addresses and Tailscale addresses, with Copy and Open buttons for each address. Click Service, At home or Over Tailscale to sort ascending; click again for descending. Addresses sort naturally by numeric components, and sorting does not change saved records.

Sign in once on the landing page to access both directories. Direct directory links return signed-out visitors to the landing page, then return them to their chosen directory after sign-in. Signing out applies to both directories. Both directories use the same Firebase project and persistent Google sign-in session. AnyDesk records remain at `users/{uid}/computers`; Jarvis records are stored at `users/{uid}/jarvisServices`. New users start with empty directories. Jarvis does not create records automatically; existing services remain private to the account that saved them. Legacy `_initialized` documents are ignored.

**Upgrading an existing installation:** publish the complete updated [Firestore rules](./firestore.rules) in Firebase Console → Firestore Database → Rules. The original rules only allowed AnyDesk records; Jarvis cannot load or save until the new collection is allowed. The AnyDesk permissions are unchanged.

Jarvis preserves the addresses you enter when displaying and copying them. Open uses HTTP by default and HTTPS for ports 9090 (Cockpit) and 9443 (Portainer). Enter an explicit `http://` or `https://` to override this. Plex's `/web` path is preserved. Home addresses require access to your home network; Tailscale addresses require a Tailscale connection.

## 1. Create Firebase project

1. Open [Firebase Console](https://console.firebase.google.com/) and create a project.
2. In **Project settings → General → Your apps**, add a **Web app**.
3. Copy the Firebase web app configuration.
4. Set the shared Firebase web configuration in `firebase-config.js` if connecting a different Firebase project.
5. In **Authentication → Sign-in method**, enable **Google**.
6. In **Authentication → Settings → Authorized domains**, add your GitHub Pages hostname, for example `yourname.github.io`. Also add your custom domain if you use one.
7. In **Firestore Database**, create a database. Choose a location reasonably close to you.
8. Open Firestore **Rules**, paste the contents of `firestore.rules`, and publish.

The rules make each signed-in user's directory private to that user's Firebase UID. Do not replace them with open rules such as `allow read, write: if true`.

## 2. Publish to GitHub Pages

1. Create a new GitHub repository, for example `anydesk-cloud-directory`.
2. Upload all files and folders from this project to the repository root. Keep `.github/workflows/deploy.yml` in place.
3. In GitHub, open **Settings → Pages**.
4. Under **Build and deployment → Source**, choose **GitHub Actions**.
5. Push to the `main` branch (or use **Actions → Deploy AnyDesk Directory to GitHub Pages → Run workflow**).
6. Wait for the workflow to finish. Your site will be at `https://YOUR-USERNAME.github.io/REPOSITORY-NAME/`.

## 3. Use it on your devices

1. Open the GitHub Pages URL.
2. Sign in with the same Google account on each device.
3. Add your remote computers. The list syncs through Firestore.
4. On desktop, clicking **Connect** uses the `anydesk:` URL handler. AnyDesk must be installed.
5. On Android, test the Connect action with your installed AnyDesk app. Android/browser handling of custom URL schemes can vary; if it does not open, use **Copy ID** and paste it into AnyDesk.

## AnyDesk connection links and passwords

The dashboard creates links in the form `anydesk:REMOTE_ID`. The documented URL handler is intended to open AnyDesk and target the ID/alias. Whether the installed browser and operating system hand off the link depends on the platform.

This app intentionally does not embed or store unattended-access passwords. Do not put passwords in URLs or in this directory.

## Local testing

Run the Jarvis sorting tests with `node --test tests/jarvis-sort.test.mjs`.

Because this uses JavaScript modules, serve the folder over HTTP rather than opening `index.html` as a `file://` URL. For example, with Python installed:

```bash
python -m http.server 8000
```

Then open `http://localhost:8000`. Add `localhost` to Firebase Authentication's authorized domains if needed.

## Notes

- The Firebase web config is not a server secret; access control comes from Firebase Authentication and Firestore Security Rules.
- The first version uses Google popup sign-in. Some strict browser/privacy settings may block popups.
- Firestore usage is subject to Firebase plan quotas.

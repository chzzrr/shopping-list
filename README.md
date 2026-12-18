# Shopping list app

A shared shopping list that anyone with the link can use, with no account needed. Changes show up live on every phone, it works offline in the shop, and it can be installed on a home screen like a normal app.

## Files

| File | What it is |
|---|---|
| `index.html`, `style.css`, `app.js` | The app |
| `config.js` | **The only file you edit:** your Firebase keys |
| `firestore.rules` | Database security rules to paste into Firebase |
| `manifest.webmanifest`, `sw.js`, `icons/` | Make it installable and work offline |

## Setup (about 10 minutes, all free)

### 1. Create the database
1. Go to https://console.firebase.google.com and click **Create a project** (Google Analytics can be turned off).
2. In the left menu: **Build → Firestore Database → Create database**. Pick a location near you, and start in **production mode**.
3. Open the **Rules** tab, replace everything with the contents of `firestore.rules`, and click **Publish**.
4. Go to **Project settings** (gear icon) → **Your apps** → click the **</>** (Web) icon, give it a nickname, and register it. Don't tick Firebase Hosting.
5. Copy the values in the `firebaseConfig` block it shows into `config.js`.

### 2. Put it online (GitHub Pages)
1. Create a GitHub repository and upload everything in this folder (keep the `icons` folder).
2. In the repo: **Settings → Pages → Build and deployment → Deploy from a branch**, then choose `main` and `/ (root)`, and click **Save**.
3. After a minute your app is at `https://<your-username>.github.io/<repo-name>/`.

Netlify works too: drag this folder onto https://app.netlify.com/drop.

### 3. Use it
- Open the address. The app makes a private list and adds its code to the link (`…/#k7m2…`).
- Tap **Share list** and send that link to whoever you shop with.
- **Install it:** on iPhone open the link in Safari, tap **Share → Add to Home Screen**. On Android open it in Chrome, tap **⋮ → Add to Home screen / Install app**.

## Good to know
- **Anyone with a list's link can change it.** The code in the link is random and can't be guessed, but don't post it publicly. To cut someone off, tap **Share list → Start a new list** and send the new link only to the people you want.
- The Firebase keys in `config.js` are meant to be public. Your security comes from the rules in `firestore.rules`.
- The free Firebase plan allows about 50,000 reads and 20,000 writes a day, which is far more than a household needs.
- Without keys in `config.js`, the app still works but saves only on the device you're using.

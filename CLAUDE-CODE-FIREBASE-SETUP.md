# Firebase setup for "Xì dách nhà Lành" (instructions for Claude Code)

Goal: connect the static game in this folder (index.html, sync.js, firebase-config.js, database.rules.json) to a Firebase Realtime Database so everyone opening the Netlify site joins the same room. No build step; the site is static.

The account owner must sign in themselves (`firebase login` opens a browser). Ask them before creating a project or anything billable. Stay on the free Spark plan; do not enable billing.

## Steps

1. Install the CLI if needed: `npm install -g firebase-tools`, then `firebase login`.
2. Create a project (or use one the owner names):
   `firebase projects:create xi-dach-nha-lanh --display-name "Xi dach nha Lanh"`
   (project IDs must be globally unique; add a suffix if taken).
3. Create the Realtime Database in Singapore:
   `firebase database:instances:create xi-dach-nha-lanh-default-rtdb --location asia-southeast1 --project <PROJECT_ID>`
   If the CLI can't create the default instance, ask the owner to click Build > Realtime Database > Create Database (Singapore, locked mode) in https://console.firebase.google.com and continue.
4. Add a `firebase.json` next to database.rules.json:
   ```json
   { "database": { "rules": "database.rules.json" } }
   ```
   Then deploy the rules: `firebase deploy --only database --project <PROJECT_ID>`.
   Do not loosen database.rules.json; the game only writes under rooms/<room>/peers and rooms/<room>/data.
5. Register a web app and get its config:
   `firebase apps:create WEB xi-dach --project <PROJECT_ID>`
   `firebase apps:sdkconfig WEB <APP_ID> --project <PROJECT_ID>`
6. Put the values into `firebase-config.js`, replacing only the object after `window.FIREBASE_CONFIG =`. It needs apiKey, authDomain, databaseURL, projectId, appId. databaseURL looks like `https://<PROJECT_ID>-default-rtdb.asia-southeast1.firebasedatabase.app`; add it by hand if sdkconfig omits it. These values are public by design; security comes from the rules.
7. Commit and push to the GitHub repo connected to Netlify (or drag the folder to Netlify Drop). Netlify settings: no build command, publish directory `.` (root, where index.html is).
8. Check: open the site in two browsers. Both should show green dots on the other player's name, not the "chưa kết nối được máy chủ đồng bộ" banner. Add `?phong=ten-phong` to the URL for a separate room.

## Notes
- Free plan limits: 100 simultaneous connections, 1 GB stored, 10 GB/month download.
- Friends' face photos ship with the site, so anyone with the link can see them; keep the repo private and share the link only with friends.

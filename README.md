# Rozana

A personal planner that works offline. Your data stays in your browser and, if you connect it, in your own Google Drive. It does not use Claude.

## Part 1: Put it online (about 5 minutes, on a computer)

1. Unzip the folder you downloaded.
2. Sign in to github.com, choose **+** then **New repository**. Name it `rozana`, keep it **Public**, and choose **Create repository**. (Private also works if your account has GitHub Pro.)
3. On the next page choose **uploading an existing file**. Drag in all the files from inside the folder, not the folder itself. Choose **Commit changes**.
4. Open the repository's **Settings**, then **Pages**. Under **Branch** choose `main` and `/ (root)`, then **Save**.
5. Wait two minutes and refresh that page. Your address appears: `https://YOUR-NAME.github.io/rozana/`

If you already put an earlier version online, keep that repository and its name. Upload these files over the old ones, so your address and saved data stay the same.

Anyone with the address can open an empty planner. Nobody can see your data.

## Part 2: Install it

- **iPhone:** open the address in Safari, choose Share, then **Add to Home Screen**. Always open it from that icon.
- **Android:** open it in Chrome, open the menu, then **Install app** or **Add to Home screen**.
- **PC:** open it in Chrome or Edge and choose the install icon in the address bar.

Open it once with internet. After that it works offline. Until you do Part 3, each device has its own separate data, so use one main device.

## Part 3: Sign in with Google (1 minute on each device)

Choose **Sign in** at the top, then **Sign in with Google**. Your planner and files are saved in your own Google Drive, and devices signed in to the same account stay in sync. Google asks you to sign in again from time to time.

Anyone else who uses Rozana signs in with their own Google account, and their data goes to their own Drive.

For the owner: the Google Client ID is near the top of `store.js`. It is public by design. It is registered for one web address, so if you move Rozana, add the new address under Clients in the Google Cloud console. Rozana does not use the client secret.

## Calendar and Reminders

Both are in Settings, under **Calendar and Reminders**.

- **Calendar, automatic:** after Part 3, turn on **Send to Google Calendar**. Your classes, exams, events and deadlines go to a separate calendar named Rozana and follow your changes when Rozana syncs. To see it on an iPhone, add the same Google account in the iPhone's calendar settings. The steps are in the app.
- **Calendar, one time:** **Make calendar file** works without a Google account.
- **Apple Reminders:** make the shortcut described in the app once. After that, **Send to Reminders** adds your new tasks in one tap. It is one-way: ticking a task in Reminders does not tick it in Rozana.

## Keep your data safe

- Clearing the browser's data, or deleting the iPhone app, removes what has not been synced.
- Without Google Drive, save a backup now and then: Settings, then **Backup**. Backups do not include attached files.
- With Google Drive, a backup is saved there each day you use it and the last 7 are kept, in the folder **Rozana**. Do not rename or edit `rozana-sync.json`.
- Keep the same web address. Your data on each device belongs to that address.

## If you change the code

Edit the file on GitHub, then raise the number in the first line of code in `sw.js` (for example `planner-2` to `planner-3`). Without that, devices keep the old version. GitHub can take about ten minutes to show it. Then close and reopen the planner up to three times. Your saved data is not affected.

| File | What it does |
|---|---|
| `index.html` | The screens and buttons |
| `store.js` | Saving, syncing and files |
| `sw.js` | Opening without internet |
| `manifest.webmanifest`, icons, `font.woff2` | Name, icon and lettering |

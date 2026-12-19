# Rozana

A personal planner for classes, deadlines, routines, goals and notes. It works offline.

**Open it here: https://abdulhaq5546.github.io/Rozana/**

You don't need to create a repository or download anything from this page.

## Install it

- **iPhone:** open the link in Safari, tap Share, then **Add to Home Screen**. Always open Rozana from that icon.
- **Android:** open the link in Chrome, open the menu, then choose **Install app** or **Add to Home screen**.
- **PC:** open the link in Chrome or Edge and click the install icon in the address bar.

Open it once with internet. After that it works offline.

## Sign in (optional)

Tap **Sign in**, then **Sign in with Google**. Your planner and files are saved in your own Google Drive, and devices signed in to the same account stay in sync. Rozana renews the Google access by itself when you open it. If it shows **Sign in**, tap it; your changes wait on your device until then.

Without signing in, everything stays on the device you are using.

## Calendar and Reminders

Both are in Settings, under **Calendar and Reminders**.

- **Google Calendar:** sends your classes, exams, events and deadlines to a separate calendar named Rozana.
- **Calendar file:** adds them to any calendar once, without signing in.
- **Apple Reminders:** sends tasks to your iPhone's Reminders with a shortcut you set up once.

## Keep your data safe

- Clearing the browser's data, or deleting the iPhone app, removes anything that has not been synced.
- If you don't sign in, save a backup now and then: Settings, then **Backup**. Backups do not include attached files.
- In Google Drive, do not rename or edit `rozana-sync.json`.

## Privacy

Rozana has no server, ads or tracking. The people who make it cannot see your data. Read the [privacy policy](https://abdulhaq5546.github.io/Rozana/privacy.html).

---

## For the owner of this repository

- **To update the app:** upload the changed files, then raise the number in the first line of code in `sw.js` (for example `planner-5` to `planner-6`). Devices get the new version after Rozana is reopened up to three times. Saved data is not affected.
- **Keep the web address.** Saved data and Google sign-in belong to it, so do not rename or delete this repository.
- **Google sign-in:** the Client ID near the top of `store.js` is public by design. Rozana does not use the client secret, so never upload it here.

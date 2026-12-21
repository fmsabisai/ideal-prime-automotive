# Ideal Prime Automotive

**[Download the Android app](https://fmsabisai.github.io/ideal-prime-automotive/downloads/ideal-prime-automotive.apk)**, or scan:

<img src="docs/img/app-qr.svg" width="200" alt="QR code that downloads the Android app">

A car advertising site for Namibia. Sellers pay per car: N$100 for 1 week, N$175 for 2 weeks or N$300 for 30 days, with up to 5 photos. The admin checks each payment and advert before it goes live.

- Site: `docs/`, no build step, published to both https://ideal-prime-automotive.web.app and https://fmsabisai.github.io/ideal-prime-automotive/
- Accounts and adverts: Firebase Authentication and Firestore (`firestore.rules`)
- Photos, proofs of payment and email alerts: Google Drive through `apps-script/Code.gs`
- Design decisions: `design/`

`source_data/` holds private business papers and is never committed.

## Work on it locally

Needs Node, the Firebase CLI, Java 21 and Chrome.

```
npm install
npm test             # prices, expiry, filters, phone numbers
npm run test:rules   # who may read and change what
npm run test:e2e     # full journey in a real browser
npm run dev          # http://localhost:5055, admin boss@example.com / secret123
```

## Go live

1. **Firebase**: create the project `ideal-prime-automotive` and a Firestore database. Under Authentication, turn on Email/Password and Google, and add `fmsabisai.github.io` to the authorised domains.
2. Run `firebase deploy --only firestore --project ideal-prime-automotive`.
3. Put the web app config in `docs/js/config.js`, and its `apiKey` in `apps-script/Code.gs`.
4. **Admin**: in the Firestore console add a document to `admins` whose ID is the admin's email in small letters. Keep that address out of this repo.
5. **Drive**: at script.google.com create a project with `Code.gs` and `appsscript.json`. Run `setup` once, set the script property `ADMIN_EMAIL`, then Deploy > New deployment > Web app (execute as me, access anyone). Put the `/exec` address in `PHOTO_API` in `docs/js/config.js`.
6. **GitHub**: push, then Settings > Pages > branch `main`, folder `/docs`.
7. **The admin must log in once before any seller pays.** That first login saves the prices that payments are checked against. Then check the wallet number and prices under Admin > Prices and payment details.

**Publishing changes:** `git push` updates GitHub Pages; `firebase deploy --only hosting --project ideal-prime-automotive` updates the Firebase link. Do both.

After changing `Code.gs`, use Manage deployments > Edit > New version so the address stays the same.

## Android app

The app opens the Firebase site full screen, so website changes reach it without a new version. Rebuild only to change its name, icon or settings.

- Download: `docs/downloads/ideal-prime-automotive.apk`, served by GitHub Pages. The QR code points straight at it, so keep that name and place. `node store/make-qr.mjs` remakes the code and the card.
- Rebuild: `bash android/build.sh` makes a test APK; `bash android/build.sh release` makes the public one and the Play Store bundle
- Version 2 shows the site in its own window, so Android blocks screenshots there. A website cannot block them in a browser. `docs/js/native.js` and `LauncherActivity.java` talk to each other for Google login, sharing and saving.
- Play Store: `store/PLAY-STORE.md`
- The signing key is in `~/android-build` and never in this repo. Back it up: without it, installed copies cannot be updated.
- Free Firebase Hosting refuses APK files, so `firebase.json` skips `docs/downloads/`.

## Billboard

Other businesses can pay (N$50 a week, set under Admin > Prices) to be on the billboard at the top of the main page. They send the picture (1600 x 800) and pay outside the site; the admin publishes it under Admin > AD Management. Each advert shows for 1 minute, in turn. Stored in `billboard/{id}`; pictures go to the car photo folder in Drive.

## Limits to know

- Browse loads the newest 400 live cars.
- Free Firebase allows about 50 000 database reads a day. One new visitor uses roughly one read per live car.
- Personal Google accounts can send about 100 alert emails a day.

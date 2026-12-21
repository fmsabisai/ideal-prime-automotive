# Putting the app on Google Play

Upload `C:\Users\fmsab\android-build\ideal-prime-automotive.aab`. The pictures are in this folder.

## Before you upload

1. Open a developer account at play.google.com/console. It costs US$25 once. Use a company account if you can; it needs a free D-U-N-S number for Ideal Prime Automotive Cc.
2. A personal account opened after 13 November 2023 must first run a closed test: 12 people who stay opted in for 14 days in a row.
3. Replace the example adverts with real cars, then run `node store/make-images.mjs` to retake the screenshots.
4. **Ask Google Play support about seller fees.** Google requires its own billing for digital items bought in an app. Its published rules do not say whether a fee to advertise a car counts. If Google says yes, remove paying from the app and let sellers pay on the website.

## Right after the first upload

Google re-signs the app with its own key. In Play Console open the app signing page, copy the **app signing key** SHA-256 fingerprint, and add it to the list in `docs/.well-known/assetlinks.json` next to the one already there. Then run `firebase deploy --only hosting`. Also add that key's SHA-1 and SHA-256 to the Android app in Firebase project settings. Without that, Google login fails in the Play version.

## Store listing

- **App name:** Ideal Prime Automotive
- **Category:** Auto & Vehicles
- **Email:** wshaumbwa@gmail.com
- **Privacy policy:** https://ideal-prime-automotive.web.app/privacy.html
- **Account deletion link:** https://ideal-prime-automotive.web.app/privacy.html#delete
- **Icon:** `icon-512.png`. **Feature graphic:** `feature-graphic.png`. **Phone screenshots:** `screenshot-1` to `screenshot-4`.

**Short description**

> Cars for sale in Namibia. Find your next car or advertise your own.

**Full description**

> Find your next car in Namibia, or sell the one you have.
>
> BUYING
> • Search by make, model, price and town
> • See photos, kilometres, gearbox and fuel type
> • WhatsApp or call the seller directly
> • Free to browse, with no account needed
>
> SELLING
> • Add your car with up to 5 photos
> • Advertise it for 1 week, 2 weeks or 30 days
> • Every advert is checked before it goes live
> • Change your price or mark your car as sold at any time
> • Share your car as a picture, video or GIF
>
> Ideal Prime Automotive advertises cars for their sellers. The sale is between the buyer and the seller. See the car and check its papers before you pay.

## Forms in Play Console

- **Ads:** answer **Yes, the app contains ads**. The billboard on the main page shows paid adverts from other businesses. We publish them ourselves; there is no ad network and no tracking.
- **App access:** some parts need a login. Create a test seller account and give Google its email and password there. Never use an admin account.
- **Target audience:** 18 and over.
- **Content rating:** answer that users can post content, and that adverts are checked before they appear.
- **Data safety, collected:** name, email address, phone number, town (other personal information), photos, purchase history (advert payments), and proof of payment (other financial information). All are linked to the account, used to run the app and manage accounts, and encrypted in transit. Users can ask for deletion. Not used for advertising or tracking.
- **Data safety, shared:** sellers choose to publish their name, phone number and town on adverts. Google stores the information for us as a service provider.

Check the answers against the form's own wording before you submit; Google changes it from time to time.

# Ideal Prime Automotive: design

**Intent.** Ideal Prime Automotive Cc earns advertising income: sellers pay to show a car, buyers browse free, and
the business owner (admin) checks every payment and every advert before it goes live.

**Goals.** Seller registers, logs in, posts a car, picks a package, pays with a Namibian wallet or bank transfer and
uploads proof. Buyers search by make, model, price, year, mileage and town, then WhatsApp or call the seller.
**Not now.** Card payments, in-app chat, finance offers, native apps.
**Must not happen.** An unapproved or unpaid advert goes live; a seller sees another seller's payment; `source_data` is published.

## Approaches considered
- **Static site + Firestore + Apps Script/Drive (chosen).** Same shape as the Aatundu and Okalyashanu apps; stays on free plans.
- Firebase Storage and Cloud Functions: tidier, but needs a card on file. Rejected by the owner of the project.
- Card gateway at launch: needs an approved merchant account. Later.

## Decisions
- Price: N$150 per car per week, decided. Standard = 6 photos, Premium = 12 photos + featured (from the voice notes).
- Premium price N$250 per week is a **placeholder**; the admin can change both prices in the app.
- Site in `docs/` (GitHub Pages), plain ES modules, no build step. Red/black/white, plain and crisp, phone first.
- Photos: Drive via Apps Script. Car photos are viewable by link; proofs of payment stay private, served only to admin and payer.
- Admins are `admins/{email}` documents, need a verified email, and are never written in the repo.

## Data
- `users/{uid}` name, phone, whatsapp, town, sellerType, email
- `listings/{id}` car fields, photos[], package, status, creditWeeks, publishedAt, expiresAt, rejectReason
- `payments/{id}` listingId, uid, package, weeks, amount, method, payerRef, proofId, status, reason
- `thumbs/{listingId}` small cover image, used when Drive is slow
- `settings/public` prices, payment methods, contact details; `admins/{email}`

## Rules that matter
- Status: draft -> pending -> live | rejected; live -> sold. Expired = live with `expiresAt` in the past (computed, no server job).
- Confirming a payment adds `creditWeeks`. Approving the advert turns credit into time, so waiting for review costs the seller nothing.
- Renewing an approved advert adds time on confirmation, from the current expiry if still live.
- A live seller may change only the price or mark it sold. Any other edit returns the advert to review; paid time keeps running.
- Rejected adverts keep their paid weeks and can be fixed and resubmitted.
- `firestore.rules` enforces all of this, including amount = weeks x current price and the photo limit.

## Build plan (each step tested before the next)
1. `docs/js/logic.js`: prices, expiry, status, filters, phone/WhatsApp formatting. Test: `npm test`.
2. `firestore.rules`. Test: `npm run test:rules` for buyers, sellers, other sellers, unverified admins, admin.
3. `apps-script/Code.gs`: upload, delete, private proof, email alerts. Tested with stubbed Google services.
4. Site pages: home, browse, car, login, dashboard, advert form, pay, admin, help/terms.
5. Browser run of the full journey, phone and desktop.
6. Go live: Firebase project, GitHub repo, Drive script.

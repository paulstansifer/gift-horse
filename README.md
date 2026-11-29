(This README was written by LLM; I still gotta make a readable version. As you might guess, Gift Horse was entirely LLM-implemented. I tried to clean up all the user-visible text, though. You're not gonna believe this, but the weird-looking horse icon is human-made, too.)

# 🐴 Gift Horse

A small family gift-planning PWA hosted on GitHub Pages, synced in real time via Firebase Cloud Firestore.

- **Events:** Christmas and birthdays, per person, per year.
- **Gift states:** 💭 idea · 💡 good idea · ✅ approved · 🎁 purchased.
- **Buckets:** one shared ideas bucket plus a "future ideas" bucket per person. On a plan screen you can **move** or
  **copy** bucket ideas into the event, and move event gifts back into either bucket. Approved or purchased gifts
  moved into a bucket drop back to 💡 good idea.
- **Near-Christmas birthdays:** people flagged 🎄 also show the birthday nearest that Christmas (e.g. a Jan 8, 2027
  birthday appears under Christmas 2026).
- **Safe simultaneous editing & live sync:** every write runs inside a Firestore transaction, and each item has a
  version number. If someone else changed a gift since you loaded it, your edit is rejected and the app shows the
  latest version instead of overwriting their change. Changes appear on other devices automatically.

## Using the app

1. Open the app, go to ⚙️ Settings, and tap **Create new family list**.
2. Tap **Copy invite link** and send it to your partner (or share the sync code).
3. To install on a phone: on iOS use Share → *Add to Home Screen*; on Android/Chrome use the install prompt.

No account or sign-in is required. Save your sync code somewhere safe (e.g. a password manager) in case you lose
access to all your devices.

## One-time self-hosting setup

### 1. Create a Firebase project (free Spark plan, no credit card)

1. Go to the [Firebase Console](https://console.firebase.google.com/) and create a project.
2. Open **Build → Firestore Database → Create database** (start in **production mode**).
3. Open the **Rules** tab, paste the contents of `firestore.rules`, and click **Publish**.
4. Open **Project Settings (⚙️) → Your apps → Web (`</>`)**, register a web app, and copy the `firebaseConfig` fields
   into `src/firebaseConfig.json` (Firebase web configs are public by design; access control is enforced by
   `firestore.rules`).

The the checked-in keys in firebaseConfig.json should only work from paulstansifer.github.io; if you want to republish this, you'll need to make your own firebase databse.

The API keys trigger a GitHub alert, but the LLM assures me that this setup is safe (aside from everyone being able to use the application and potentially burn through quota.)

### 2. Host the app on GitHub Pages

1. Push this repo to GitHub (any repo name; the workflow uses it as the base path).
2. **Settings → Pages → Build and deployment → Source: GitHub Actions.**
3. Push to `main`; the workflow tests, builds, and deploys to `https://<user>.github.io/<repo>/`.

## Development

```bash
npm install
npm run dev:mock     # fake in-browser backend (localStorage), no Firebase needed
npm run dev          # real Firebase backend (uses src/firebaseConfig.json)
npm test             # domain, handler, sync code, and API tests
npm run check        # svelte-check + TypeScript check
npm run build        # production build to dist/
```

In mock mode, data is shared between tabs of the same browser, so two tabs act like two devices for testing
conflicts.

### Layout

| Path              | What                                                                                                       |
| ----------------- | ---------------------------------------------------------------------------------------------------------- |
| `src/shared/`     | Types, pure domain logic, in-memory store, and request handlers                                            |
| `src/`            | Svelte app: `api.ts` (Firestore + Mock), `store.svelte.ts` (state, live sync, optimistic writes), `views/` |
| `firestore.rules` | Firestore Security Rules (exact-ID access for 16–64 char sync codes, no listing or deleting)               |

Writes are applied optimistically on the client using the same handler code as the Firestore transaction, then sent
one at a time.

## Importing legacy spreadsheet data (one-off)

`scripts/import-gifts.mjs` converts the old gift CSV (one row per person, one column per event) into Firestore data.

```bash
node scripts/import-gifts.mjs /tmp/gift-data.csv            # writes import-out/requests.json and import-out/review.md
npx vitest run src/shared/import.test.ts                    # optional dry run through the real handlers
GIFT_HORSE_SYNC_CODE=<sync-code> \
  node scripts/import-gifts.mjs /tmp/gift-data.csv import-out --post
```

- Spot-check `import-out/review.md`, which shows each source cell next to the items it was split into. `import-out/`
  is gitignored because it contains personal data.
- Ids are fixed (`import-gift-0001`, …), so re-posting fails with a conflict rather than duplicating data.

## Security note

Anyone with your **sync code** (or **invite link**) can read and edit that family's gift list. Generated sync codes
have 100 bits of entropy, and Firestore rules forbid listing families, so codes cannot be discovered or enumerated.

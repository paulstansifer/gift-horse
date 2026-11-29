(This README was written by LLM; I still gotta make a readable version.)

# 🐴 Gift Horse

A small family gift-planning PWA. Data lives in a Google Sheet you own. A tiny Google Apps Script attached to that
sheet acts as the API. The app itself is a static site hosted on GitHub Pages.

- **Events:** Christmas and birthdays, per person, per year.
- **Gift states:** 💭 idea · 💡 good idea · ✅ approved · 🎁 purchased.
- **Buckets:** one shared ideas bucket plus a "future ideas" bucket per person. On a plan screen you can **move** or
  **copy** bucket ideas into the event, and move event gifts back into either bucket. Approved or purchased gifts
  moved into a bucket drop back to 💡 good idea.
- **Near-Christmas birthdays:** people flagged 🎄 also show the birthday nearest that Christmas (e.g. a Jan 8, 2027
  birthday appears under Christmas 2026).
- **Safe simultaneous editing:** every write runs under a lock in Apps Script, and each row has a version number. If
  someone else changed a gift since you loaded it, your edit is rejected and the app shows the latest version instead
  of overwriting their change.

## One-time setup

### 1. Create the backend (about 5 minutes)

1. Build the backend file: `npm install && npm run build:backend`. This produces `dist-backend/Code.gs`.
2. Create a new Google Sheet (e.g. "Gift Horse data") and share it with your spouse if you like (not required for
   the app to work).
3. In the sheet: **Extensions → Apps Script**. Delete the contents of `Code.gs` and paste in all of
   `dist-backend/Code.gs`. Save.
4. **Project Settings (⚙️) → Script properties → Add script property:** name `PASSPHRASE`, value: a long passphrase
   you'll both type once per device.
5. **Deploy → New deployment →** type **Web app**:
   - *Execute as:* **Me**
   - *Who has access:* **Anyone**
   - Click **Deploy** and authorize when prompted (you'll see an "unverified app" screen, because it's your own
     script: *Advanced → Go to … (unsafe)*).
6. Copy the **Web app URL** (ends in `/exec`).

The `People` and `Gifts` tabs are created automatically on first use, and columns added in later versions (e.g.
`position`, the gift order) are added to the header row automatically.

> Updating the backend later: paste the new `Code.gs`, then **Deploy → Manage deployments → ✏️ → Version: New
> version → Deploy**. The URL stays the same.

### 2. Host the app on GitHub Pages

1. Push this repo to GitHub (any repo name; the workflow uses it as the base path).
2. **Settings → Pages → Build and deployment → Source: GitHub Actions.**
3. Push to `main`; the workflow tests, builds and deploys to `https://<user>.github.io/<repo>/`.

### 3. On each phone or computer

Open the site, paste the Web app URL and passphrase into ⚙️ Settings, tap **Test connection**, then **Save**.
To install: on iOS use Share → *Add to Home Screen*; on Android/Chrome use the install prompt.

## Development

```bash
npm install
npm run dev:mock     # fake in-browser backend (localStorage), no Google needed
npm run dev          # real backend (enter URL/passphrase in Settings)
npm test             # domain + backend handler tests
npm run check        # svelte-check + backend type check
npm run build        # production build to dist/
npm run build:backend
```

In mock mode, data is shared between tabs of the same browser, so two tabs act like two devices for testing
conflicts.

### Layout

| Path          | What                                                                                                  |
| ------------- | ----------------------------------------------------------------------------------------------------- |
| `src/shared/` | Types and pure domain logic used by **both** frontend and backend                                     |
| `backend/`    | Apps Script backend: `handlers.ts` (ops), `sheetStore.ts` (Sheets + lock), `main.ts` (entry)          |
| `src/`        | Svelte app: `store.svelte.ts` (state, optimistic writes), `router.svelte.ts`, `views/`, `components/` |

Writes are applied optimistically on the client using the same handler code as the server, then sent one at a time.
The server's response (a full fresh copy of the data) replaces the local state.

## Importing legacy spreadsheet data (one-off)

`scripts/import-gifts.mjs` converts the old gift CSV (one row per person, one column per event) into API requests.

```bash
node scripts/import-gifts.mjs /tmp/gift-data.csv            # writes import-out/requests.json and import-out/review.md
npx vitest run backend/import.test.ts                       # optional dry run through the real handlers
GIFT_HORSE_URL=<web app /exec URL> GIFT_HORSE_PASSPHRASE=<passphrase> \
  node scripts/import-gifts.mjs /tmp/gift-data.csv import-out --post
```

- Spot-check `import-out/review.md`, which shows each source cell next to the items it was split into. `import-out/`
  is gitignored because it contains personal data.
- Rules: `[bracketed]` → purchased, trailing `?` → idea, everything else → good idea (never approved). Items split on
  commas, semicolons, `?`, `. `, `! `, ` / ` and after each bracket group; commas inside parentheses don't split.
  A parenthetical right after a bracketed item becomes that item's notes. A few cells are hand-fixed in `OVERRIDES`.
- The script exits non-zero if any characters are lost or invented while splitting.
- Assumptions: each `Birthday` column uses the year of the Christmas column to its left; everyone gets a placeholder
  birthday of Jan 1 (fix in the app); couples are one person; the "gifts looking for recipient" row goes in the shared
  bucket; "Time immemorial" and unlabeled columns go in the person's future bucket with an origin note; purchased
  items in buckets become good ideas (buckets can't hold purchased).
- Ids are fixed (`import-gift-0001`, …), so re-posting fails with a conflict rather than duplicating data.

## Security note

Anyone with **both** the Web app URL and the passphrase can read and edit the data. Neither is stored in this repo.

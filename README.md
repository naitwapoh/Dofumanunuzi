# DOFU MANUNUZI

[Open the purchase tracker](https://dofu-manunuzi.sublimesnow16.chatgpt.site/)

Sign in with the administrator email and password on each device. Public signup is disabled in Supabase Auth. Every account has a separate purchase book. Supabase Realtime and periodic refresh synchronize saved records. An internet connection is required to save. If another device edits the book first, review the refreshed records and retry.

## Development

Run npm ci and npm run build with Node.js 24. Edit source.html for the interface and cloud.js for Supabase integration. Serve index.html, logo.png and supabase.js together over HTTPS. Run npm test for a local Edge smoke test or node check.cjs followed by the live URL to check a deployment.

The live Supabase project already has schema.sql applied. For a new project, disable public signups, provision the administrator in Supabase Auth, run the SQL once, set the Auth site URL, change the project URL and publishable key in cloud.js, and rebuild. Never include a service role key in browser code.

The live site is deployed separately from GitHub. Pushing code here does not automatically redeploy it.

## Vercel

Import naitwapoh/Dofumanunuzi using main and the repository root. Keep the settings from vercel.json. The build copies only the web app into dist. The public Supabase URL and publishable key are included. No database passwords or service keys are needed.

After deployment add the exact production HTTPS origin to Supabase Authentication > URL Configuration > Redirect URLs. Make it the Site URL if it is the primary domain. Keep the original site URL on the redirect list if continuing to use both domains. Until then confirmation links may return to the original site. Use the same email and password on both sites.


## Worker pickup lists

Apply pickups.sql once after schema.sql on a fresh Supabase project. The production database already has this migration. In Worker lists select pending purchases from the current view and create a 48-hour QR link. The link grants read and checkbox access to a snapshot of item names and quantities. Anyone with the link can use it until expiry or revocation. Changes to the original purchase records do not change that snapshot. Open a list to monitor progress. The office receipt check is independent.

Run node pickup-test.cjs to decode the QR and exercise two browser tabs using isolated storage. No company data is accessed by this test.
Apply quantities.sql after pickups.sql to enable total purchased and remaining quantities. This migration is already applied in production. Worker counts do not modify purchase amounts or office receipt flags.
Run realtime.sql after pickups.sql on new projects. Production already publishes worker changes. The dashboard shows active lists with live progress and a periodic refresh fallback. Expired or revoked lists remain in Worker lists.

## Offline worker mode

Deploy the full dist directory including sw.js over HTTPS. Open the worker link online in a regular browser on the phone and wait for Ready offline before leaving. Use the same browser and link offline. Only the worker checklist and queued changes are stored locally. The page must be open again online before expiry to send changes to the office. Clearing site data removes unsent work. A revoked link is blocked on reconnection. Use one worker device per link to avoid conflicting edits. The administrator dashboard requires internet.

Run node offline-test.cjs after npm run build. This checks the real browser cache, offline reopening and reconnection with an isolated mock database.

# DOFU MANUNUZI

[Open the purchase tracker](https://dofu-manunuzi.sublimesnow16.chatgpt.site/)

Create an account with email and password and confirm your email. Sign in with the same account on each device. Every account has a separate purchase book. Supabase Realtime and periodic refresh synchronize saved records. An internet connection is required to save. If another device edits the book first, review the refreshed records and retry.

## Development

Run npm ci and npm run build with Node.js 24. Edit source.html for the interface and cloud.js for Supabase integration. Serve index.html, logo.png and supabase.js together over HTTPS. Run npm test for a local Edge smoke test or node check.cjs followed by the live URL to check a deployment.

The live Supabase project already has schema.sql applied. For a new project, run the SQL once, set the Auth site URL, change the project URL and publishable key in cloud.js, and rebuild. Never include a service role key in browser code.

The live site is deployed separately from GitHub. Pushing code here does not automatically redeploy it.

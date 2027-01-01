# Abeba owner bot

A Telegram bot for the owner: today's sales, each branch, what is out or low, alerts, and a button that opens the whole owner app inside Telegram. It only reads the shop's data.

## One-time setup (about 10 minutes)

1. **Bot.** In Telegram open `@BotFather`, send `/newbot`, pick a name, copy the token. Do not paste it anywhere except step 4.
2. **Cloudflare.** Make a free account at cloudflare.com. Open *Workers & Pages* once (this creates your `workers.dev` address). Copy your **Account ID** (right side of the Workers & Pages page).
3. **API token.** Cloudflare > My Profile > API Tokens > Create Token > template **Edit Cloudflare Workers** > Create. Copy it.
4. **GitHub secrets.** In the repo: Settings > Secrets and variables > Actions > New repository secret. Add three:
   - `BOT_TOKEN` (from step 1)
   - `CLOUDFLARE_API_TOKEN` (step 3)
   - `CLOUDFLARE_ACCOUNT_ID` (step 2)
5. **Deploy.** Actions > *Web app on Cloudflare* > Run workflow (the owner app as a fast web page), then Actions > *Owner bot* > Run workflow. The bot checks the code, deploys, and tells Telegram where it lives. Both use the same three secrets.
6. **Connect.** In Telegram open your bot and send `/start` and your shop code, for example `/start AB12CD`. The first chat that connects becomes the owner; anyone else is turned away. `/unlink` disconnects.

## Firebase

The bot signs in quietly (anonymous), like a phone. **Anonymous sign-in must be enabled** in Firebase Authentication, and `firestore.rules` must be the published ones.

## What it does

- `/today`, `/branches`, `/stock` (or the buttons under every answer).
- **Alerts** (switch on the keyboard): every 15 minutes it tells you about items that just ran out or got low, and when a worker hands over cash.
- **Open app**: the owner web page inside Telegram. The link carries the shop code, so the app connects by itself the first time and never asks for the code (the GitHub Pages copy is the fallback).

## Good to know

- It shows what the phones have already sent to the cloud. A phone that is offline shows up late.
- Days follow East Africa Time (UTC+3).
- Nobody but the connected chat can read anything, but the first chat to send a valid shop code wins, so connect right after the first deploy. Workers also know the shop code.
- Tests: `npm test` (pretend Telegram and Firebase); `npm run typecheck`.

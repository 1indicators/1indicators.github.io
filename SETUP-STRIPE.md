# Buying on 1indicators.com (Stripe + Log in with Discord)

How it works: **Join now** → sign in with Discord (added to the server if needed) → Stripe Checkout (card + TradingView username) → webhook gives the website tier role → purchase posted to #purchases. Cancel / upgrade / card changes happen in Stripe's customer portal from `/account/`. Cancelled or unpaid subscriptions lose the role.

Runs on **Cloudflare Pages** (static site + `functions/`). GitHub Pages can't run `functions/`, so the site must be served by Cloudflare Pages before these buttons work.

## Secrets / variables (Cloudflare Pages → Settings → Variables and secrets)
| Name | What |
|---|---|
| `SITE_URL` | `https://1indicators.com` |
| `SESSION_SECRET` | any long random string (40+ characters) |
| `RESEND_API_KEY` (secret) | Resend API key for password-reset emails (resend.com, free tier; domain 1indicators.com verified there) |
| `MAIL_FROM` | optional, default `#1 Indicators <noreply@1indicators.com>` |
| `ADMIN_EMAILS` | account email(s) that can open /admin/ (comma separated) |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` (secret) | Google Cloud OAuth client (Web), redirect `https://1indicators.com/auth/google-callback`. Leave unset to hide the Google button |
| `DISCORD_CLIENT_ID` / `DISCORD_CLIENT_SECRET` | Discord app → OAuth2 (redirect `https://1indicators.com/auth/callback`) |
| `DISCORD_BOT_TOKEN` | bot that can Manage Roles + Create Invite, ranked above the website tier roles |
| `GUILD_ID` | `1503855753465696336` |
| `TIER1_ROLE_ID` / `TIER2_ROLE_ID` | website tier roles (names must contain "Tier 1" / "Tier 2" so 1indi sees them) |
| `STRIPE_SECRET_KEY` | Stripe → Developers → API keys (test key first) |
| `STRIPE_PRICE_TIER1` / `STRIPE_PRICE_TIER2` | price ids for $49.99/mo and $89.99/mo |
| `STRIPE_WEBHOOK_SECRET` | Stripe webhook → `https://1indicators.com/api/stripe-webhook`, events: `checkout.session.completed`, `customer.subscription.created/updated/deleted` |
| `PURCHASES_WEBHOOK_URL` | optional: Discord webhook for #purchases |

Stripe customer portal: turn on cancel, card update and switching between the two prices.

## Tests
`node tests/functions.test.mjs` (no keys needed; Stripe/Discord are mocked).

## Current setup (test mode)

- Cloudflare Pages project `1indicators` (https://1indicators.pages.dev), connected to this repo.
- While testing, its production branch is `claude/stripe-checkout` and `SITE_URL` is
  `https://1indicators.pages.dev`. The Stripe webhook and a second Discord redirect point there too.
- Go-live: merge this PR, set the production branch back to `main`, set `SITE_URL` to
  `https://1indicators.com`, point the Stripe webhook at `https://1indicators.com/api/stripe-webhook`,
  then move the domain from GitHub Pages to the Pages project (Custom domains tab).
- Promo codes (first month, first-time buyers): MIKE20, COLE20 (20%), LAUNCH50 (50%, switched on Jan 1).
  Re-create them in live mode at go-live.
- Role ids: TIER2_ROLE_ID must be `1524670145463582730` (the real 53-member Tier 2 role). `1570901721549381825`
  and `1570899541170061502` are managed by the Discord Server Shop and cannot be assigned by any bot.

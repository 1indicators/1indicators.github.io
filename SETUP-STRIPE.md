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
| `STRIPE_WEBHOOK_SECRET` | Stripe webhook → `https://1indicators.com/api/stripe-webhook`, events: `checkout.session.completed`, `customer.subscription.created/updated/deleted`, `invoice.paid`, `charge.refunded` (the last two drive member-code earnings) |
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

## Member codes (referrals)

Paying members make their own code on /account/ (3-15 letters/numbers). Buyers who use it get 20% off their
first month (first-time buyers only). The member earns 20% of that first payment, then 10% of every later payment
while the buyer stays. Earnings are held 30 days, then clear into the member's BANK on /account/. From there the
member picks "Use on my membership" (Stripe customer-balance credit, comes off their next bill) or "Withdraw"
($10 minimum, they say where: PayPal, Cash App...). Withdrawals show on /admin/ under "Withdrawals to send":
send the money yourself, then press Mark paid. Refunds shrink the earning (the bank can go below zero).
Test mode only: /admin/ has "Fill sample data" to preview the bank on any account. A member's code switches
off when their membership ends and back on when they rejoin. Share link: `/pricing/?code=CODE` fills it in at checkout.

Optional text variables (defaults shown): `REF_FIRST_PCT=20`, `REF_LATER_PCT=10`, `REF_DISCOUNT_PCT=20`,
`REF_HOLD_DAYS=30`, `REFERRAL_COUPON_ID` (otherwise the site makes one coupon and remembers it).
At go-live in live mode the coupon is made again automatically; hand-made codes like MIKE20 can be given to a
member from the admin page ("Give an existing Stripe code to a member").
Automatic cash payouts (Stripe Connect) are not built; withdrawals are sent by hand for now.

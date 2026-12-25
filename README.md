# Ryncorp Innovatives Portfolio

Personal engineering portfolio for Dennis Kimutai.

## Open locally

Run `npm start` and open `http://localhost:5000/home` in a modern browser. Using the local server enables clean routes and the branded 404 page. Internet access is required for the Google Fonts and Font Awesome resources used by the site.

## Hosting and API

The site runs on Vercel from the `main` branch of this repository, at https://ryncorp.tech. The static pages deploy as they are using `vercel.json` (`cleanUrls` plus the `/home` rewrite). The Vercel project uses the Other framework preset so the HTML pages deploy as static files. The M-Pesa endpoints are serverless functions under `api/mpesa/` that call the same handlers as `server.js`, so `node server.js` and Vercel behave identically. Set the `MPESA_*` variables in the Vercel project; `MPESA_CALLBACK_URL` must be `https://ryncorp.tech/api/mpesa/callback`.

## Main files

- `index.html` — website content and structure
- `ryncorp-home.html` — Ryncorp overview, structured engineering logs, and preliminary motor estimator
- `proteus-projects.html` — engineering case studies and project resources
- `404.html` — branded page returned for unknown routes
- `terms.html`, `privacy.html`, `refund-support.html` — service policies
- `site-shell.js` and `site-shell.css` — shared navigation, theme persistence, and policy footer
- `engineering-tools.js` — motor-current, voltage-drop screening, and indicative breaker reference calculations
- `ryncorp-wifi.html` — RynCorp WiFi landing page
- `wifi-auth.js` — RynCorp WiFi registration, sign-in, and recovery
- `wifi-account.html` and `wifi-account.js` — signed-in customer dashboard and account data
- `supabase/wifi-auth.sql` — per-customer profile and login-history tables with row-level security
- `supabase-config.js` — public Supabase URL/key configuration
- `styles.css` — responsive layout, themes and visual design
- `app.js` — navigation, simulator, filters and contact interactions
- `images/` — portfolio media, exchange/payment logos, WiFi slideshow backgrounds, Exchange hero artwork, and the 1200x630 social preview banner
- `Dennis_Kimutai_CV_.pdf` — downloadable CV

`WEBSITE.HTML` is retained as the original early version for reference. The active website entry point is `index.html`.

The public clean routes include `/home`, `/founder`, `/ryncorp-home`, `/proteus-projects`, and `/ryncorp-wifi`. Social preview metadata uses `https://ryncorp.tech` and the branded image at `/images/ryncorp-og-banner.png`.

The motor estimator is an educational screening aid only. It does not check cable ampacity, installation conditions, fault levels, protective-device coordination, or local code requirements; every real design needs qualified review.

The WiFi landing page rotates through locally stored forest photos and user-provided backgrounds. To change the timing, edit `rotationIntervalMs` in `app.js`; to use different pictures, replace the `wifi-background-slide` image paths in `ryncorp-wifi.html`.

## WiFi customer accounts

Customer accounts use Supabase Auth and Postgres. To activate them:

1. Create a Supabase project and run `supabase/wifi-auth.sql` in its SQL Editor.
2. Set the project URL and public anon/publishable key in `supabase-config.js`. After the SQL script succeeds, change `RYNCORP_SUPABASE_SCHEMA_READY` to `true`. Never put a `service_role` key in browser code.
3. In Supabase Auth URL configuration, set the Site URL to `https://ryncorp.tech` and allow `http://localhost:5000/ryncorp-wifi`, `http://localhost:5000/ryncorp-wifi.html`, `https://ryncorp.tech/ryncorp-wifi`, and `https://ryncorp.tech/ryncorp-wifi.html` as redirect URLs. Keep email confirmation enabled.
4. Configure a working SMTP provider and verified sender under Supabase Auth email settings. The built-in email service has delivery limits and may not deliver to arbitrary addresses; check Supabase Auth logs and the recipient's spam folder if a confirmation message is missing.
5. Run the website with `npm start` or deploy it to HTTPS; authentication will not work from a `file://` URL.

Local sign-ups deliberately use the deployed HTTPS WiFi page as the email callback so the link still works after the local development server stops. Supabase must allow that deployed redirect URL.

Passwords are handled by Supabase Auth. New sign-ups use Supabase's existing email confirmation link. After sign-in or confirmation, customers land on `wifi-account.html`. Each customer can only read their own profile and sign-in timestamps through row-level security. The phone number is stored as profile contact information, not as a verified Supabase phone identity.

The customer dashboard shows WiFi usage and package activation as manual until a WiFi billing/service API is connected. Customers can pay for the confirmed bundles in `wifi-offers.json` using M-Pesa STK Push. After payment confirmation, they can send the receipt to RynCorp on WhatsApp for manual activation.

## M-Pesa STK Push

The Network Solutions offer rows open `network-payment.html`, where customers enter their M-Pesa phone number and confirm the bundle amount. The Node endpoint at `POST /api/mpesa/stk-push` starts Daraja STK Push and `/api/mpesa/callback` receives Safaricom payment results.

1. Copy `.env.example` to `.env`.
2. Enter sandbox or production Daraja credentials, the passkey, Till/Business Short Code `1944467`, and a public HTTPS callback URL.
3. Start the site with `npm start`.
4. Do not put Consumer Secret or Passkey values in HTML or JavaScript.

## Contact form

The form opens the visitor's configured email application with the message addressed to Dennis. A server-side form service can be added later if direct background delivery is required.

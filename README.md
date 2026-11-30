# Ryncorp Innovatives Portfolio

Personal engineering portfolio for Dennis Kimutai.

## Open locally

Open `index.html` in a modern browser. Internet access is required for the Google Fonts and Font Awesome resources used by the page.

## Main files

- `index.html` — website content and structure
- `ryncorp-wifi.html` — RynCorp WiFi landing page
- `wifi-auth.js` — RynCorp WiFi registration, sign-in, and recovery
- `wifi-account.html` and `wifi-account.js` — signed-in customer dashboard and account data
- `supabase/wifi-auth.sql` — per-customer profile and login-history tables with row-level security
- `supabase-config.js` — public Supabase URL/key configuration
- `styles.css` — responsive layout, themes and visual design
- `app.js` — navigation, simulator, filters and contact interactions
- `images/` — portfolio media, exchange/payment logos, WiFi slideshow backgrounds, and Exchange hero artwork
- `Dennis_Kimutai_CV_.pdf` — downloadable CV

`WEBSITE.HTML` is retained as the original early version for reference. The active website entry point is `index.html`.

The WiFi landing page rotates through locally stored forest photos and user-provided backgrounds. To change the timing, edit `rotationIntervalMs` in `app.js`; to use different pictures, replace the `wifi-background-slide` image paths in `ryncorp-wifi.html`.

## WiFi customer accounts

Customer accounts use Supabase Auth and Postgres. To activate them:

1. Create a Supabase project and run `supabase/wifi-auth.sql` in its SQL Editor.
2. Set the project URL and public anon/publishable key in `supabase-config.js`. After the SQL script succeeds, change `RYNCORP_SUPABASE_SCHEMA_READY` to `true`. Never put a `service_role` key in browser code.
3. In Supabase Auth URL configuration, allow `http://localhost:5000/ryncorp-wifi` (the local server's clean URL), `http://localhost:5000/ryncorp-wifi.html`, and the deployed HTTPS WiFi page as redirect URLs. Keep email confirmation enabled.
4. Run the website with `npm start` or deploy it to HTTPS; authentication will not work from a `file://` URL.

Passwords are handled by Supabase Auth. New sign-ups use an email OTP entry screen. In Supabase Auth > Email Templates > Confirm signup, use `{{ .Token }}` in the message body to deliver the code (keep email confirmation enabled); the default confirmation-link template does not match the OTP screen. After sign-in or confirmation, customers land on `wifi-account.html`. Each customer can only read their own profile and sign-in timestamps through row-level security. The phone number is stored as profile contact information, not as a verified Supabase phone identity.

Changing a password in the signed-in dashboard verifies the current password, sends an OTP to the registered WiFi profile phone, then changes the password only after that code is accepted. This server-side flow uses Twilio Verify and Supabase Admin. Add these private environment variables to the Node/Render service before enabling it: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, and `TWILIO_VERIFY_SERVICE_SID`. Never expose the service-role key or Twilio credentials in browser code. SMS OTP remains unavailable until these values and a Twilio Verify service are configured.

The customer dashboard shows WiFi usage and package activation as manual until a WiFi billing/service API is connected. Customers can pay for the confirmed bundles in `wifi-offers.json` using M-Pesa STK Push. After payment confirmation, they can send the receipt to RynCorp on WhatsApp for manual activation.

## M-Pesa STK Push

The Network Solutions offer rows open `network-payment.html`, where customers enter their M-Pesa phone number and confirm the bundle amount. The Node endpoint at `POST /api/mpesa/stk-push` starts Daraja STK Push and `/api/mpesa/callback` receives Safaricom payment results.

1. Copy `.env.example` to `.env`.
2. Enter sandbox or production Daraja credentials, the passkey, Till/Business Short Code `1944467`, and a public HTTPS callback URL.
3. Start the site with `npm start`.
4. Do not put Consumer Secret or Passkey values in HTML or JavaScript.

## Contact form

The form opens the visitor's configured email application with the message addressed to Dennis. A server-side form service can be added later if direct background delivery is required.

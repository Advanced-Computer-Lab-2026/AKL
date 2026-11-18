# Shared Stripe sandbox for teammates

Use Mohamed's shared test credentials without creating another Stripe account.

1. Install the project dependencies (`npm ci`, `npm --prefix backend ci`, `npm --prefix frontend ci`).
2. Keep your normal `backend/.env` database and JWT configuration. Set `CLIENT_ORIGIN=http://localhost:5173` and `PORT=5050` for the default local setup.
3. Obtain `.env.stripe` privately from Mohamed and place it in `backend/`. It contains only the shared Stripe test key, not database credentials. Git ignores this file.
4. Install the official Stripe CLI: https://docs.stripe.com/stripe-cli. Put `stripe` on PATH or set `STRIPE_CLI_PATH` in `backend/.env` to its executable.
5. From the repository root run `npm run dev:stripe`.

The command authenticates the listener using the supplied test key (no separate Stripe login), forwards checkout events, saves the listener's webhook signing secret into your ignored backend `.env`, then starts the API and frontend. Keep it running while testing. Do not also run a second backend on port 5050.

Use an approved unpaid extra-hours request as its student. Open Financials → Extra hours → Pay now → Card. Stripe returns to the Financials page. Check payment status if the webhook has not updated the page yet. An unfinished checkout can be resumed or cancelled before choosing wallet/installment payment.

All teammates using this key share Stripe sandbox records. Their application databases can differ; events for attempts absent from a local database do not create local requests. Use separate approved requests to avoid teammates paying or cancelling the same shared database request. The listener needs internet access. If it exits, this command stops the API so payment verification does not silently continue without forwarding.

No production payments, hosted deployment, database seeding, or GitHub uploads are performed by this command. Each teammate still needs a working project database configuration and demo data. Never put the secret key in browser code.

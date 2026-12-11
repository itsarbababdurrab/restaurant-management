# Ember Table · Restaurant Management

A standalone restaurant app with permanent table QR menus, separate staff accounts and shared stock. It uses a Vercel Node function and Upstash Redis. Each deployment has one shared restaurant workspace. Deploy a separate project and database per restaurant.

## Local walkthrough

Use Node.js 24 and run npm run dev. Open http://127.0.0.1:4273 and sign in with the local-only credentials:

- Email: admin@ember.example
- Password: Ember-local-demo-2026

The local server uses a fictional menu and in-memory storage. Changes are lost when it stops. Vercel reads its own server environment variables and does not use these local defaults.

1. In Tables, seat Table 4 and open its permanent QR link. On a deployed domain, scan from a phone. For the local walkthrough, click Open menu.
2. Order two burgers as a guest. Approve the request in Tables after confirming the order number with that guest. Use Kitchen to mark the ticket preparing, ready and served.
3. In Bills, record full payment. With every accepted item served or cancelled, this ends the visit and moves the table to Needs cleaning. Mark it clean before seating the next group.
4. To demonstrate sold-out behavior, use Menu & stock to bring the burger count to two before taking the order. The accepted order changes the menu to Sold out. Add stock to make it orderable again.
5. In Team, create test Waiter, Kitchen, Cashier and Rider accounts. To check a separate role, open the site in another browser profile and sign in there.

## GitHub and Vercel

1. Extract the ZIP and upload the contents to a new GitHub repository. Keep vercel.json, package.json, api and public at the repository root. No dependency installation or frontend build is required.
2. In Vercel, import the repository. Select Other if asked for a framework preset. Once the project exists, use its Storage tab to connect an Upstash Redis database to Production.
3. Add these server variables in the Vercel project’s Environment Variables page for Production:
   - RESTAURANT_ADMIN_EMAIL: your first Super Admin email.
   - RESTAURANT_ADMIN_PASSWORD: a unique initial password of 14 to 256 characters.
   - RESTAURANT_SESSION_SECRET: a separate random string of at least 32 characters. In a Node terminal, run node -e "console.log(require('node:crypto').randomBytes(48).toString('base64url'))" to generate one.
   - RESTAURANT_SAMPLE_DATA: set to 1 for the sample menu and stock. Use 0 to start with a blank menu and eight available tables. Set this before the first menu request or successful staff sign-in.
4. The Upstash integration sets KV_REST_API_URL and KV_REST_API_TOKEN. The app also supports UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN if you provision the database independently.
5. Redeploy, open the production URL, and sign in as Super Admin. Generate printable table QR codes from that domain.

Keep credentials out of GitHub. The checked-in .env.example only lists variable names.

## Workspaces and permissions

- Super Admin controls staff access and can delegate **finance and payroll separately** to a Manager. These grants are applied on the server. Changes to roles, passwords, and grants invalidate affected staff sessions. The Owner dashboard is read-only and shows operating activity and sales.
- Manager can oversee tables, stock, service, employees, shifts, attendance, and delivery dispatch. A Manager with the finance grant can review expenses, record refunds, confirm rider cash handovers, and review register counts. The payroll grant permits salary and payroll access.
- Waiter seats and cleans tables, confirms first QR requests in person, takes table orders and marks them served. Kitchen handles preparation. Cashier records customer payments, takeaway pickup and end-of-day cash counts. Rider sees only their own assigned deliveries and records pickup, delivery and cash collected.
- The guest QR opens the menu without an account. The first order from a phone waits for staff approval. Ask the seated guest to confirm the order number. Once approved, that phone can order again for the current visit. Closing the visit revokes approval.
- Pending orders consume no servings. Acceptance rechecks stock; simultaneous orders cannot spend the same serving. The manager can manually add batches. Cancelling before preparation returns servings; cancelling after preparation records waste and leaves stock deducted.
- Payment, refunds, expenses, cash handovers, and salaries are recorded in the app. It does not move money or calculate payroll taxes. Rider cash collection becomes a recorded payment after a finance-authorized account confirms the handover.

Run npm test to verify guest sessions, last-serving contention, closing rules, payroll permissions and rider cash handovers.

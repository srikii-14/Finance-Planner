# Goal Planner

A mobile-friendly personal budgeting planner for people starting their first job. This is a budgeting tool only; it does not provide financial or investment advice.

## Included features

- Next.js App Router, TypeScript, and Tailwind CSS setup.
- Supabase email/password sign-up, login, email verification callback, password reset request and update, and optional Google OAuth.
- A protected dashboard route group and responsive desktop sidebar/mobile navigation.
- PostgreSQL migration for all planned data, user isolation policies on every application table, and automatic profile and default-category creation.
- Transaction entry/edit/delete, rule-based categorisation, recurring entries, CSV preview/import/undo, chart analysis, budget alerts, goals, what-if planning, export and account deletion.
- Pure finance/CSV modules with Vitest unit coverage; an optional two-user RLS integration test.


## Prerequisites

- Node.js 20.9 or newer and npm.
- A Supabase account.

## Set up Supabase

1. Create a project at [supabase.com/dashboard](https://supabase.com/dashboard). Save its database password somewhere safe.
2. In **Project Settings → API**, copy the **Project URL** and the **anon/public key**. The public key is designed for browser use; never put a `service_role` key in this app.
3. Open **SQL Editor → New query**, paste the full contents of `supabase/migrations/202611280001_initial_schema.sql`, and run it. This creates the tables, indexes, signup profile trigger, and select/insert/update/delete RLS policies. Each policy requires `user_id = auth.uid()`.
4. In **Authentication → URL Configuration**, set the Site URL to your local app (`http://localhost:3000`) and add `http://localhost:3000/auth/callback` to Redirect URLs. For production, set the production URL and add `https://YOUR-DOMAIN/auth/callback` too.
5. In **Authentication → Providers → Email**, keep email/password enabled. Configure SMTP for reliable email delivery before inviting real users; Supabase's built-in mailer is intended for testing and may be rate-limited.
6. To enable Google, turn on the Google provider under **Authentication → Providers**, enter the OAuth client ID and secret from Google Cloud Console, and add the Supabase callback URL shown in that provider panel to Google's authorized redirect URIs. Google sign-in is optional; the app displays the button but it works only after provider setup.
7. Optional: set `ANTHROPIC_API_KEY` and `ANTHROPIC_MODEL` for AI explanations. The API key is read only in the server route. For permanent account deletion, set `SUPABASE_SERVICE_ROLE_KEY` as a server-only variable; the browser never receives it. Without these optional keys, the core planner works, the AI panel falls back, and account deletion returns a clear setup message.

## Run locally

From this folder:

```bash
npm install
Copy-Item .env.example .env.local
```

Open `.env.local` and replace the two example values with the Project URL and anon/public key from Supabase. Do not commit `.env.local`.

Then start the development server:

```bash
npm run dev
```

Visit [http://localhost:3000](http://localhost:3000). Create an account at `/signup`, verify the email, then log in. If email confirmation is disabled in Supabase for local experimentation, sign-up may create an immediate session. `/forgot-password` sends a reset link; the link returns to the app and lets the user choose a new password.

Run finance and CSV unit tests with `npm test`. Run `npm run build` for a production compilation. The optional database isolation test is skipped unless `SUPABASE_TEST_USER_A_ACCESS_TOKEN` and `SUPABASE_TEST_USER_B_ACCESS_TOKEN` are set for two separate accounts.

## Manual Phase 1 check

1. Sign up with an email you can access; confirm the verification link returns to `/dashboard`.
2. Log out and log back in with the password.
3. Open `/dashboard` in a private/incognito window while signed out; it should redirect to `/login`.
4. Submit the forgot-password form and follow the reset link to set a new password.
5. If Google is configured, use **Continue with Google** and confirm it returns to the dashboard.
6. In Supabase **Table Editor**, check that signup created a row in `profiles`.
7. In Supabase SQL Editor, use the table's RLS policy view to confirm RLS is enabled for each public app table. Authenticated users should only see rows whose `user_id` matches their auth ID.
8. Resize the browser to phone width and confirm the sidebar becomes the bottom navigation.
9. To exercise cross-account isolation in Vitest, set the test access-token variables for two accounts that each have a transaction. The test confirms account A cannot read account B's transaction by ID.

### Full app checklist

- Add, edit, search, filter, and delete an income and expense. Confirm new entries appear in the current-month totals.
- Create a category and a keyword rule, then correct an entry category and accept the “Always use” prompt. Import a CSV to confirm the learned rule is applied.
- Upload the sample CSV, change a preview category, confirm import, verify duplicate and skipped counts, and use **Undo import**.
- Try an empty CSV, missing column, bad date, and a file larger than 5 MB; each should show a clear message without saving rows.
- Add a recurring item due today, reload the app twice, and confirm only one row was created for that month. Disable or remove it and confirm it stops recurring.
- Add at least two complete months of income and expenses. Check that the forecast shows its calculation inputs; with less history it should show the friendly insufficient-data message.
- Set a budget at 75%, 90%, 100%, and above 100% in turn. Confirm exact 100% says “fully used” and Rent/Bills do not get pace warnings.
- Add the ₹60,000 bike goal with ₹12,000 saved and 12 months. Confirm the monthly amount is ₹4,000; then test an already achieved goal and a zero-surplus goal.
- Simulate a ₹2,000 rent increase and a salary decrease. Confirm stored entries remain unchanged and affected surplus/goal timing updates.
- Remove `ANTHROPIC_API_KEY` and verify the rule-based observations remain available with a graceful AI fallback. If configured, use Refresh twice within 30 minutes and confirm the cached result is reused.
- Export data, change the display name and password, then test account deletion with the server-only service role key configured.
- Check every screen at phone width and keyboard-tab through forms, navigation, dialogs, and controls.

## Deploy to Vercel

1. Push this project to a Git provider and import it into [Vercel](https://vercel.com/new).
2. Add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` in Vercel's project environment variables for Preview and Production.
3. Add `SUPABASE_SERVICE_ROLE_KEY` as a server-only Vercel environment variable if account deletion should be enabled. Add `ANTHROPIC_API_KEY` and optional `ANTHROPIC_MODEL` for the AI summary. Do not prefix these server-only secrets with `NEXT_PUBLIC_`.
4. Deploy. In Supabase **Authentication → URL Configuration**, set the production Site URL to your Vercel domain and add `https://YOUR-VERCEL-DOMAIN/auth/callback` to Redirect URLs. Add preview URLs only if you intend to test auth from preview deployments.
5. Redeploy after changing environment variables. Service role and Anthropic keys must remain server-only.

## Environment variables

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL used by browser and server clients. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase publishable/anon key; RLS protects database access. |
| `SUPABASE_SERVICE_ROLE_KEY` | Optional server-only credential used only to delete the signed-in auth account. |
| `ANTHROPIC_API_KEY` | Optional server-only Claude API key for the AI summary. |
| `ANTHROPIC_MODEL` | Optional model override; defaults to `claude-haiku-4-5-20251001`. |

Optional integration test variables: `SUPABASE_TEST_USER_A_ACCESS_TOKEN` and `SUPABASE_TEST_USER_B_ACCESS_TOKEN`.

Later phases will add their required environment variables here.

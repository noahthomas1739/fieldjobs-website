# RLS rollout: sensitive tables

Migrations (apply in order):
1. `supabase/migrations/20261223000000_enable_rls_sensitive_tables.sql`
2. `supabase/migrations/20261223000100_lock_profiles_billing_columns.sql`

Rollbacks (`supabase/rollbacks/*.down.sql`, run in reverse order): `20261223000100_lock_profiles_billing_columns.down.sql`, then `20261223000000_enable_rls_sensitive_tables.down.sql`.
Policy test: `supabase/tests/rls_sensitive_tables.sql`

## What was wrong

`job_seeker_profiles`, `credit_balances`, `job_feature_purchases`, `user_subscriptions` and
`upgrade_prompts` had RLS off and full `anon`/`authenticated` grants, so the public anon key could
read and edit them. `profiles` allowed INSERT for anon (`auth.uid() IS NULL`).
`job_seeker_profiles` also carried a dormant `USING (true)` SELECT policy for every role
("Employers can view job seeker profiles") that would have leaked every seeker the moment RLS was enabled.

## What the migration does

| table | RLS | anon | authenticated | service role |
|---|---|---|---|---|
| `job_seeker_profiles` | on | no access | select / insert / update own row (`user_id = auth.uid()`), no delete. Open `USING (true)` policy dropped | bypass |
| `credit_balances` | on | none | select own | all |
| `job_feature_purchases` | on | none | select own | all |
| `user_subscriptions` | on | none | select own | all |
| `upgrade_prompts` | on | none | select own; update own, only `shown_at` and `action_taken` | all |
| `profiles` | already on | | INSERT policy now `TO authenticated WITH CHECK (auth.uid() = id)`; anon clause removed | bypass |

Table grants are revoked as well as policies, so a missing policy cannot reopen a table later.

Signup is unaffected: `on_auth_user_created` runs `handle_new_user()`, which is `SECURITY DEFINER`
and owned by `postgres` (bypasses RLS). Every client-side profile write (`ensureProfileRow`,
`completeSignupProfile`) runs with a session, including the email-confirmation path from PR #7, which
completes the profile only after the confirmation link creates a session.

## Migration 2: profiles billing columns

The `profiles` UPDATE policy is row-level only, so any signed-in user could PATCH their own row with the anon key and set
`resume_credits`, `stripe_customer_id` (e.g. to another customer's Stripe id) or `has_used_free_job`. Migration 2 uses column-level
privileges: `authenticated` may INSERT and UPDATE only the profile fields below; the service role keeps full access.

- Locked to the service role: `resume_credits`, `stripe_customer_id`, `has_used_free_job`. `id` and `created_at` are insertable but not updatable.
- Client-writable: `account_type, first_name, last_name, company_name, phone, location, classification, travel_preference, industries, website, updated_at, email, bio, skills, resume_url, portfolio_url, linkedin_url, available_for_work, specialization`.
- `anon` loses INSERT/UPDATE/DELETE/TRUNCATE on `profiles` but keeps SELECT, because `/api/health` reads `profiles` with the anon key and relies on RLS returning zero rows rather than a permission error.
- Columns added to `profiles` later are not client-writable until granted in a new migration (fails closed).
- The non-`SECURITY DEFINER` `add_resume_credits()` function runs as the caller, so it is also blocked for clients (tested) and works for the service role.
- `account_type` stays user-editable: signup and the account-type page write it from the browser. Employer-only checks therefore still rely on it being chosen at signup.

App writes that moved to the service-role client (each after the existing session/`checkAccount` check):

| file | column |
|---|---|
| `app/api/view-resume/route.js` | `resume_credits` decrement |
| `app/api/purchase-credits/route.js`, `app/api/stripe/purchase-addon/route.js`, `app/api/stripe/create-subscription/route.js` (2 places) | `stripe_customer_id` |
| `app/api/free-job/create/route.js` | `has_used_free_job` |
| `app/api/stripe/webhook/route.js` | already service role |

Writes that stay on the user client and keep working: `app/api/profile/route.js` (first/last name, phone, location, classification, specialization, `updated_at`),
`app/api/upload-resume/route.js` (`resume_url`, `updated_at`), `lib/signup-profile.js` employer update (`email, account_type, first_name, last_name, company_name, phone, website, linkedin_url, industries, updated_at`),
`lib/profile.js` upsert (`id, email, account_type`, `ON CONFLICT DO NOTHING`). Every other `profiles` access is a read, and SELECT is unchanged.

## Query inventory (every access in the repo)

"user client" = `createSupabaseRouteClient()` (anon key + the caller's session cookies) or the browser client.
"admin" = `createSupabaseAdminClient()` (service role, bypasses RLS).

### credit_balances
| file | op | client after this PR | works? |
|---|---|---|---|
| `app/api/unlock-profile/route.js` (4 places: select, insert, refresh update, deduct update) | r/w | admin, after `checkAccount` | yes. These writes ran as the user and only worked because RLS was off |
| `app/api/subscription-status/route.js` (3 places: select, refresh update, insert) | r/w | admin, after `checkAccount` | yes |
| `app/api/stripe/webhook/route.js` (3 places) | r/w | admin (unchanged) | yes |

### job_feature_purchases
| file | op | client | works? |
|---|---|---|---|
| `app/api/process-feature-payment/route.js` | insert | admin (changed from user client) | yes |
| `app/api/stripe/webhook/route.js` | insert | admin (unchanged) | yes |
| `app/api/stripe/manage-subscription/route.js` (billing history) | select `user_id = userId` | user client | yes, owner select; caller is verified to equal `userId` |

### upgrade_prompts
| file | op | client | works? |
|---|---|---|---|
| `app/api/applications/route.js` `promptForFirstApplication` | select + insert for the job's employer, triggered by a seeker | admin (changed from user client) | yes. The row belongs to the employer, so a seeker session could never write it under RLS |
| `app/api/free-job/upgrade-prompts/route.js` GET | select own | user client | yes |
| `app/api/free-job/upgrade-prompts/route.js` POST | update `shown_at`, `action_taken` where `user_id = auth user` | user client | yes (column grant + owner policy) |

### job_seeker_profiles
| file | op | client | works? |
|---|---|---|---|
| `lib/signup-profile.js` (signup, login, auth callback pages) | select own, insert own | browser client with session | yes. Insert `user_id` is the signed-in user's id |

### user_subscriptions
No references in the repo. Enabled and locked down defensively (owner select only).

### profiles (INSERT only)
| file | op | works? |
|---|---|---|
| `lib/profile.js` `ensureProfileRow` (upsert, `ignoreDuplicates`, `id = user.id`), called from signup/callback/login/account-type pages and the Stripe/free-job routes | insert own row | yes, with a session |
| `lib/signup-profile.js` | update own row | yes, UPDATE policy unchanged |
| `handle_new_user()` trigger | insert | yes, SECURITY DEFINER bypass |

All other `profiles` reads/updates in the repo are unchanged.

## Deploy order

Deploy the app change first (the routes that now use the service role also work with RLS off), then apply
the migration. Applying the migration before the app change would break credit deduction, credit
initialization, feature-purchase recording and first-application upgrade prompts.
`SUPABASE_SERVICE_ROLE_KEY` is already required by the webhook and `PUT /api/applications`; confirm it is
set in the production environment before deploying.

1. Merge the PR and let the app deploy to production.
2. Apply both migrations in order: `supabase db push` (or paste each file in the Supabase SQL editor).
3. Run the checks below.

Migration 2 has the same dependency: the routes in the table above must be deployed first, or credit deduction, Stripe customer
linking and the free-job flag would start failing.

## Test steps

Before touching production, run the policy test against a scratch Postgres (it simulates `anon`,
`authenticated` and `service_role`, applies the migration and the rollback, and fails loudly on any mismatch):

    createdb rls_test
    psql -v ON_ERROR_STOP=1 -q -f supabase/tests/rls_sensitive_tables.sql rls_test
    dropdb rls_test

Expect every row in the output to show `pass = t`.

After applying to production:

1. Anon is locked out. With the public anon key:
   `curl -s "$NEXT_PUBLIC_SUPABASE_URL/rest/v1/credit_balances?select=*" -H "apikey: $ANON" -H "Authorization: Bearer $ANON"`
   returns a permission error (`42501`), and the same for `job_seeker_profiles`, `user_subscriptions`,
   `job_feature_purchases`, `upgrade_prompts`. A `POST /rest/v1/profiles` with a random `id` is rejected.
2. Read-only audit via the Supabase MCP: `select tablename, rowsecurity from pg_tables where schemaname='public' and tablename in (...)` shows `true` for all five; `get_advisors` no longer reports `rls_disabled_in_public`.
3. Signup and login, as an employer and as a job seeker, including the email-confirmation path. The `profiles` row
   exists, and for a seeker the `job_seeker_profiles` row exists.
4. As an employer: open the dashboard (subscription status and credits load), unlock a profile (credit decrements),
   buy a job feature (purchase recorded and shown in billing history), dismiss an upgrade prompt.
5. As a seeker: apply to a free job from a different employer. The first application creates one `first_application`
   prompt for the employer.
6. A signed-in user's own token cannot write billing state:
   `PATCH /rest/v1/credit_balances?user_id=eq.<own id>` with `{"purchased_credits":9999}` returns a permission error.
   `PATCH /rest/v1/profiles?id=eq.<own id>` with `{"resume_credits":9999}` (or `stripe_customer_id`, `has_used_free_job`) returns a permission error,
   while `{"first_name":"Test"}` succeeds.
7. Profile edit page saves, resume upload sets the resume, buying resume credits / a subscription / an add-on still opens Stripe checkout and
   saves `stripe_customer_id`, viewing a resume as an employer decrements `resume_credits`, and posting the first free job sets `has_used_free_job`.
8. `GET /api/health` still returns healthy.

## Rollback

Run the `.down.sql` files in the SQL editor, migration 2's first. `20261223000100_lock_profiles_billing_columns.down.sql` restores the table-level
INSERT/UPDATE grants on `profiles`. `20261223000000_enable_rls_sensitive_tables.down.sql` disables RLS, restores
the grants and the original `profiles` and `job_seeker_profiles` policies, and reopens the hole, so use it only to recover
from an outage and fix forward. The app change is compatible with both states and does not need rolling back.

## Known follow-ups (not changed here)

- `unlock-profile` deducts credits with a read-then-write sequence that is not atomic; a Postgres function would be safer. `view-resume` has the same pattern for `resume_credits`.
- `handle_new_user()` defaults `account_type` to `jobseeker` while the app uses `job_seeker`.
- Employer-facing seeker search should use a service-role route; no policy lets employers read `job_seeker_profiles` now.
- `view-resume` reads the applicant's `resume_url` from `profiles` with the employer's session, which RLS hides; it needs a service-role read.

## Migration 3: subscription_status_view (2026-12-24)

`subscription_status_view` ran as its owner (no `security_invoker`), so it skipped RLS on `subscriptions`, and `anon`/`authenticated`
held full grants on it: the public anon key could read every subscriber's plan, credits and Stripe IDs.
`supabase/migrations/20261224000000_lock_subscription_status_view.sql` sets `security_invoker = on` and revokes all `anon`/`authenticated`
grants, leaving it service-role only. No app code reads the view; signed-in users read their own row from `subscriptions`, which is unchanged.
Rollback: `supabase/rollbacks/20261224000000_lock_subscription_status_view.down.sql`. Test: `supabase/tests/subscription_status_view.sql`.

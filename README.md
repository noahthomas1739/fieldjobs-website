# FieldJobs

Next.js job board with Supabase authentication and storage, Stripe billing, and Resend email.

## Local development

Use Node.js 22.12+ and npm. Run `npm ci`, copy `env.example` to `.env.local`, then set the public Supabase URL and anonymous key for a development project. Run `npm run dev` and open [localhost:3000](http://localhost:3000).

Use an existing FieldJobs schema for profiles, jobs, applications, and billing. [Automation setup](scripts/README.md) covers the additional tables for imported listings, outreach, and lead generation. Configure the service role key for server-side administration, Stripe test keys and prices for billing, and a Resend key for email delivery.

## Checks

- `npm run lint` checks the app, libraries, and scripts.
- `npm run typecheck` generates Next.js route types and runs TypeScript.
- `npm run build` creates the production build. Set the public Supabase variables before building.
- `npm run site:smoke` checks the live site, job listings, health endpoint, and TLS certificates. The `Field Jobs Site Smoke Check` workflow runs this daily and opens a GitHub issue if it fails.

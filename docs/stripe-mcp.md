# Stripe MCP connector

Agents working in this repo can call Stripe through Stripe's hosted MCP server
([docs](https://docs.stripe.com/mcp), [Cursor marketplace](https://cursor.com/marketplace/stripe)).
The config lives in [`.cursor/mcp.json`](../.cursor/mcp.json) next to the existing Supabase server
(that server is unchanged):

- Remote URL `https://mcp.stripe.com` — Stripe's OAuth-style hosted MCP. Nothing to install locally.
- Optional `Authorization: Bearer ${env:STRIPE_MCP_TOKEN}` for clients that cannot complete OAuth
  (typical cloud-agent fallback). Unset that env var to use OAuth.
- Never commit keys. Do not print keys. Do not put a key in `mcp.json`.

Prefer OAuth. If an API key is required, read it from the environment (`STRIPE_MCP_TOKEN`, or
`STRIPE_SECRET_KEY` as described below). The MCP itself expects
`Authorization: Bearer <agent_api_key>`.

## Live mode vs test / sandbox

OAuth lets you grant the client **sandboxes** and/or **live-mode** accounts, with separate
permissions per environment. Agent API keys belong to one environment: test/sandbox keys typically
start with `sk_test_` / `rk_test_`; live keys with `sk_live_` / `rk_live_`.

**Prefer a sandbox (test mode).** Do not grant live-mode access unless the task truly needs
production data. Sandbox charges are fake; live-mode tools can move real money (`stripe_api_write`,
refunds, payouts). Keep MCP tool approval on so you can review calls.

Stripe MCP stops accepting full-access secret keys and non-agent restricted keys on
**11 January 2027**. Use OAuth or an **agent** API key (Agent badge in the Dashboard).

Do not reuse the website's production `STRIPE_SECRET_KEY` from Vercel. That key is live-mode
application credentials, not an agent key.

## 1. Authorize with OAuth (Cursor desktop)

Best path for interactive use. No API key required.

1. Merge this change onto the branch the agent works from so `.cursor/mcp.json` includes `stripe`.
2. In Cursor: **Settings > MCP** (or **Customize**), enable `stripe`.
3. When the server shows **Needs login**, sign in. Stripe opens an OAuth consent page.
4. Grant access to a **sandbox only** unless you have a reason to include live mode. Set
   permissions per environment on that screen.
5. Confirm `stripe` is green and tools such as `search_stripe_documentation` /
   `get_stripe_account_info` appear.

OAuth refresh tokens expire after **14 days**; reconnect and authorize again when the session ends.
Revoke sessions under Stripe user settings > OAuth sessions.

Cloud Agents keep a **separate** sign-in from desktop. If desktop works but a cloud agent does not,
open **Customize** and authorize the Cloud row for `stripe` (sandbox only).

## 2. Agent-restricted API key (cloud agents / non-interactive)

Use this when the client cannot complete OAuth. Create an **agent** API key with only the
permissions the agent needs, in a **sandbox**.

1. In the Stripe Dashboard, switch to a **sandbox** (not live).
2. Open [API keys](https://dashboard.stripe.com/apikeys) > **Create secret key**.
3. Choose restricted / agent permissions (look for the **Agent** badge). Do not use a full-access
   `sk_live_` or `sk_test_` key.
4. Copy the key once. Never paste it into chat, `mcp.json`, or git.

Store it as a Cursor Dashboard secret (Cloud Agents > Secrets, or the repo environment):

- **`STRIPE_MCP_TOKEN`** — dedicated name; this is what `.cursor/mcp.json` interpolates. Prefer this
  so a pre-existing website `STRIPE_SECRET_KEY` is not sent to MCP.
- **`STRIPE_SECRET_KEY`** — also fine if you create a **separate agent-restricted sandbox key**
  under that name **and** set `STRIPE_MCP_TOKEN` to the same value (or change the header to
  `${env:STRIPE_SECRET_KEY}`). Do not point MCP at the Vercel production secret.

Secrets are injected at run start; start a new cloud agent run after adding one. For local Cursor,
export the same variable in the environment that launches Cursor, then restart.

An empty Bearer value should fall through to OAuth (Stripe returns 401 with an OAuth discovery
challenge).

## 3. What it can do

High level (see [Stripe MCP tools](https://docs.stripe.com/mcp#tools)): search Stripe docs and API
methods, read account/API data, and write via `stripe_api_write` (customers, checkout sessions,
subscriptions, refunds, and more). Some money-moving actions require **human confirmation** in the
Dashboard. Results enter agent context; do not dump live customer PII into chat.

## 4. Smoke test

In Cursor: Settings > MCP, confirm `stripe` is green. Ask an agent: "Using the Stripe MCP, search
the Stripe docs for Checkout Sessions" or "get the connected Stripe account info." Confirm the
account is a **sandbox**. A write against live mode must be refused or require your approval.

Without a key and without OAuth, the server should prompt for login rather than succeed.

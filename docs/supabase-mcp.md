# Supabase MCP connector (read-only)

Agents working in this repo can query the Fieldjobs Supabase project through the official
[`@supabase/mcp-server-supabase`](https://github.com/supabase-community/supabase-mcp) server.
The config lives in [`.cursor/mcp.json`](../.cursor/mcp.json):

- Package pinned to `0.23.0` (bump deliberately, not via `latest`).
- `--read-only`: all SQL runs in a read-only transaction and every write tool is disabled.
- `--project-ref=wqoiedztpfptxfsatzgy`: the server is scoped to this one project; account-level
  tools (list/create/pause projects, organizations) are not exposed.
- `--features=docs,database,debugging,development`: only these tool groups are enabled
  (Edge Functions, branching and storage tools are off).
- The token is read from the `SUPABASE_ACCESS_TOKEN` environment variable
  (`"${env:SUPABASE_ACCESS_TOKEN}"` in the config). It is never written to the repo.

## 1. Create a Supabase personal access token

1. Sign in at <https://supabase.com/dashboard/account/tokens> (Account > Access Tokens).
2. Click **Generate new token**, name it something like `fieldjobs-cursor-mcp`, and copy it once.
3. Treat it as a secret. A personal access token acts as you across every project and org you can
   access; the `--project-ref` and `--read-only` flags are what limit the connector. For stronger
   isolation, create the token from a dedicated Supabase account that is only a member of this project
   (ideally with a read-only role) and revoke it if it leaks.

## 2. Store the token as a secret

Never commit it, put it in `.env*`, or paste it into chat.

- **Cursor cloud agents:** Cursor Dashboard > Cloud Agents > Secrets (or the repo's environment
  settings), add a secret named exactly `SUPABASE_ACCESS_TOKEN`. Secrets are injected as environment
  variables into new cloud agent runs, so start a new run after adding it.
- **Local Cursor (desktop):** export `SUPABASE_ACCESS_TOKEN` in the shell/environment that launches
  Cursor, then restart Cursor. Cursor resolves `${env:SUPABASE_ACCESS_TOKEN}` from its own environment.

## 3. What it can and can't do

Can:

- Run read-only SQL (`execute_sql`), list tables/extensions/migrations (`list_tables`,
  `list_extensions`, `list_migrations`).
- Read project logs and advisors (`get_logs`, `get_advisors`) for debugging.
- Get the project URL and publishable keys, generate TypeScript types (`get_project_url`,
  `get_publishable_keys`, `generate_typescript_types`), and search Supabase docs (`search_docs`).

Can't:

- Write data, run DDL, or apply migrations (`apply_migration` is not usable and writing SQL is rejected
  in read-only mode).
- Create, pause, restore or delete projects/branches, or touch other projects.
- Manage Edge Functions, storage or branches (feature groups disabled).

Caveats: read-only does not stop reads of sensitive rows (customer/job data, PII). Query results
flow into the agent's context, so avoid selecting more than needed. Exact tool names come from the
pinned server version; run `tools/list` (below) to see the current set.

## 4. Smoke test

In Cursor: Settings > MCP, confirm `supabase` shows a green status and the tools above. Then ask an
agent: "Using the supabase MCP, list the tables in the public schema." Next, confirm read-only by
asking it to create a table; it must refuse or the server must return a read-only error.

From a shell (no secrets in the command; the token comes from your environment):

```bash
printf '%s\n' \
  '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-06-18","capabilities":{},"clientInfo":{"name":"smoke","version":"0"}}}' \
  '{"jsonrpc":"2.0","method":"notifications/initialized"}' \
  '{"jsonrpc":"2.0","id":2,"method":"tools/list"}' \
  | (cat; sleep 5) \
  | npx -y @supabase/mcp-server-supabase@0.23.0 --read-only \
      --project-ref=wqoiedztpfptxfsatzgy --features=docs,database,debugging,development
```

Without `SUPABASE_ACCESS_TOKEN` set, the server exits with
`Please provide a personal access token (PAT) ...`, which confirms the flags parse and the token is
required. With it set, the output should include the tool list and should not offer `create_project`.

If `${env:SUPABASE_ACCESS_TOKEN}` is empty in a cloud agent, the secret was not injected: re-check the
exact name and start a fresh run.

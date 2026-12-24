# Supabase Auth email templates

Supabase sends these emails, not the app, so they only take effect once pasted into the Supabase dashboard.

For each row below, open **Authentication > Emails > Templates** in the Supabase dashboard (the project's Auth settings), pick the template, then:

1. Set **Subject** to the subject line below (the matching `<name>.subject.txt`).
2. Replace the **Message body** (source/HTML view) with the whole of `<name>.html`.
3. Save.

| Supabase template | File | Subject | Variables used |
| --- | --- | --- | --- |
| Confirm sign up | `confirm-signup.html` | Confirm your FieldJobs account | `{{ .ConfirmationURL }}` |
| Invite user | `invite.html` | You’re invited to FieldJobs | `{{ .ConfirmationURL }}` |
| Magic link | `magic-link.html` | Your FieldJobs sign-in link | `{{ .ConfirmationURL }}` |
| Change email address | `change-email.html` | Confirm your new FieldJobs email address | `{{ .ConfirmationURL }}`, `{{ .Email }}`, `{{ .NewEmail }}` |
| Reset password | `reset-password.html` | Reset your FieldJobs password | `{{ .ConfirmationURL }}` |
| Reauthentication | `reauthentication.html` | Your FieldJobs verification code | `{{ .Token }}` |

Leave the `{{ ... }}` placeholders exactly as written; Supabase fills them in when it sends.

## Editing

The HTML is generated from the shared layout in `lib/email-layout.js`, the same one the job-seeker digest and the outreach header use. Change copy in `scripts/build-auth-emails.js`, then run:

```
npm run emails:build   # rewrite emails/*.html and *.subject.txt
npm run emails:check   # fail if they are out of date
```

and paste the changed files into Supabase again.

## After pasting

Send yourself a test from the Supabase dashboard or trigger the real flow with a test address (sign up, forgot password, change email on the dashboard). Check it in light and dark mode and on a phone.

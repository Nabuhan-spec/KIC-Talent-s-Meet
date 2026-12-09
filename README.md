# KIC Talent's Meet

Official digital platform of KIC Talent's Meet.

## Features
- Festival announcements
- Events and participant details
- Student chest number management, directory search, and exports
- Team standings
- Live leaderboard
- Competition results
- Officials information
- Photo studio

## Technology
- React
- Vite
- Supabase

Built for Karnataka Islamic Academy (KIC).

## Chest numbers

Before deploying the chest number feature, run
[`supabase/chest-number-management.sql`](./supabase/chest-number-management.sql)
in the Supabase SQL Editor. It adds the nullable `members.chest_number` field,
a case-insensitive unique index, and the admin-only RPC used for race-safe
automatic assignment. Existing member rows are preserved.

Administrators can assign or edit numbers in **Admin → Members → Chest Number Options**.
Automatic numbers use the `IQD-000001` format; the directory supports searching
by chest number, and the admin list can be downloaded as CSV or printed / saved
as PDF.

## Push notifications

Apply [`supabase/push-notifications.sql`](./supabase/push-notifications.sql) in
the Supabase SQL Editor. It creates a private table for browser push
subscriptions; only the Vercel server function can read or update it.

Generate a VAPID key pair with `npx web-push generate-vapid-keys`, then configure
these Vercel environment variables for the deployment:

- `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY`
- `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, and `VAPID_SUBJECT` (for example,
  `mailto:kicartsfest2026@gmail.com`)
- `VITE_VAPID_PUBLIC_KEY` (the same public key, available to the browser)

Never expose `SUPABASE_SERVICE_ROLE_KEY` or `VAPID_PRIVATE_KEY` through a
`VITE_` variable. Rebuild and deploy after configuring the variables. When a
student enables alerts, their browser subscription is saved. Publishing an
announcement calls the Vercel function, which verifies the administrator and
sends the announcement to saved subscriptions. Expired endpoints are removed.
For Supabase projects configured with publishable keys, the function can use
the existing `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` values
instead of `SUPABASE_URL` and `SUPABASE_ANON_KEY`.

Push works in supported Android browsers and iOS/iPadOS 16.4+ when the site is
installed to the Home Screen and notifications are allowed.

## Team leadership and submissions

Apply [`supabase/team-management.sql`](./supabase/team-management.sql) in the
Supabase SQL Editor before using team logins. The migration adds leadership
fields, individual team-role mappings, per-team registration controls, activity
history, participant-to-team links, and row-level security for team operations.
It preserves existing participant rows and derives their team from the linked
member.

Link the CLI to the same Supabase project configured by `VITE_SUPABASE_URL`,
then deploy the administrator-only account management function:

```sh
supabase link --project-ref <your-project-ref>
supabase functions deploy manage-team-accounts
```

The function uses Supabase's `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and
`SUPABASE_SERVICE_ROLE_KEY` runtime secrets; the service-role key must remain
in the Edge Function environment and must never be added to the browser app.
After deployment, administrators can assign team leaders and create an
individual account for each designation in **Admin → Team Leadership & Access**.
Team members sign in from **Team Login**. Registration locks and submission
reviews are in **Admin → Team Submission Control**.

### Team photos

After applying `supabase/team-management.sql`, apply
[`supabase/team-photo-storage.sql`](./supabase/team-photo-storage.sql) in the
Supabase SQL Editor to enable team photo uploads. It creates a public,
image-only bucket for member photos (shown in public festival listings) and a
private bucket for team account avatars. Storage policies limit member-photo
uploads to the signed-in user's active team and keep account avatars accessible
only to their owning account.
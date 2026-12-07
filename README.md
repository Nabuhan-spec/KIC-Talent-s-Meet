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

Administrators can assign or edit numbers in **Chest Number Management**.
Automatic numbers use the `IQD-000001` format; the directory supports searching
by chest number, and the admin list can be downloaded as CSV or printed / saved
as PDF.
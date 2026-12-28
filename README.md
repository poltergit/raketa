# Raketa: going live

1. Create a new Supabase project. Run `setup.sql` in the SQL editor.
2. Authentication: keep email confirmation on, set the Site URL and redirect URL to your app's address, add your own SMTP sender.
3. In `index.html`, fill in `URL_` and `KEY` (project URL and anon/publishable key). Never use the service_role key there.
4. Host `index.html` on an HTTPS host.
5. Make yourself moderator: `update profiles set role='moderator' where id='<your user id>';`
6. Email alerts (optional): deploy `notify.ts` as Edge Function `notify` with JWT verification off, add the secrets listed at its top, then add a Database Webhook (insert on `notifications`) with header `x-hook-secret`.

## Before inviting people

- With two accounts: sign up, post, apply, accept, chat both ways, mark taken, rate.
- With a third account: confirm it cannot see their chat or contacts.
- Add a privacy contact, data retention period, backups and breach steps. Get a legal review.

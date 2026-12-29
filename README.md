<<<<<<< HEAD
# Raketa

    public/      the website (index.html, css/, js/)
    supabase/    setup.sql and the email function
    vercel.json  hosting and security headers

## Go live
1. New Supabase project. Run `supabase/setup.sql` once in the SQL editor.
2. Put the project URL and anon/publishable key in `public/js/config.js`.
3. Deploy this folder with `npx vercel --prod`.
4. Supabase > Authentication > URL Configuration: set your Vercel address. Add your own SMTP sender.
5. Email alerts (optional): deploy `notify` with `--no-verify-jwt`, set its secrets, add the database webhook.

## Staff and sign-in
michaelangelou.quinit@g.msuiit.edu.ph becomes admin on first sign-in. Admins appoint moderators under Manage > Members.
Sign-in uses an emailed code: in Supabase > Authentication > Email Templates, put {{ .Token }} in the **Magic Link** and **Confirm signup** templates and remove the link.

## Upgrading
New project: run only setup.sql. If you already ran an older setup.sql, run only upgrade.sql.

## Monthly
Check that the raketa-cleanup cron job ran. Delete old files in Storage > pay.

## Never
Commit or paste a service_role key, secret key, Resend key or hook secret.
=======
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
>>>>>>> origin/main

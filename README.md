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

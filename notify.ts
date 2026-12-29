// Supabase Edge Function "notify". Call it from a Database Webhook on INSERT into notifications.
// Secrets: RESEND_KEY, MAIL_FROM, APP_URL, HOOK_SECRET. Send x-hook-secret as a webhook header.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";
Deno.serve(async (req) => {
  const secret = Deno.env.get("HOOK_SECRET");
  if (!secret || req.headers.get("x-hook-secret") !== secret)
    return new Response("no", { status: 401 });
  const { record } = await req.json();
  const db = createClient(
    Deno.env.get("https://ndhixdtlhyztyuwsswhk.supabase.co")!,
    Deno.env.get("sb_publishable_O4nDPBWp_84pbhM0pws-NQ_Vudn50GG")!,
  );
  const { data: p } = await db
    .from("profiles")
    .select("email_on,suspended")
    .eq("id", record.user_id)
    .single();
  if (!p?.email_on || p.suspended) return new Response("skipped");
  const { data } = await db.auth.admin.getUserById(record.user_id);
  if (!data.user?.email) return new Response("no email");
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${Deno.env.get("RESEND_KEY")}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: Deno.env.get("MAIL_FROM"),
      to: data.user.email,
      subject: "Raketa update",
      text: `${record.text}\n\nOpen Raketa: ${Deno.env.get("APP_URL")}\nYou can turn these emails off under Notifications.`,
    }),
  });
  return new Response(r.ok ? "sent" : "failed", { status: r.ok ? 200 : 502 });
});

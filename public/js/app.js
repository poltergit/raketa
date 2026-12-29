const { url, key, domain: DOMAIN } = window.RAKETA_CONFIG;
const claims = () => {
  try {
    return atob(key.split(".")[1]);
  } catch (e) {
    return "";
  }
};
if (key.startsWith("sb_secret_") || claims().includes("service_role")) {
  document.body.textContent =
    "Stopped: a secret key is in config.js. Remove it and rotate it now.";
  throw Error("secret key");
}
const sb = url && window.supabase ? supabase.createClient(url, key) : null;
const CATS = [
  "Tutoring",
  "Layout and design",
  "Errands",
  "Event help",
  "Tech",
  "Other",
];
const app = document.getElementById("app");
const LOGO =
  '<div class="brand"><svg width="40" height="40" viewBox="0 0 64 64" aria-hidden="true"><rect width="64" height="64" rx="16" fill="#3838d6"/><path d="M32 8C44 16 46 30 41 43H23C18 30 20 16 32 8Z" fill="#fff"/><circle cx="32" cy="25" r="6" fill="#3838d6"/><path d="M23 33 13 46l11-2ZM41 33l10 13-11-2Z" fill="#fff"/><path d="M25 46h14l-7 13Z" fill="#ffc222"/></svg>raketa</div>';
const icon = (d) =>
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + d + '"/></svg>';
const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt(0) + ";");
const blank = () => ({
  me: null,
  posts: [
    {
      id: 1,
      owner: "s",
      name: "Sample Student",
      type: "raket",
      title: "Poster layout for an org event",
      cat: CATS[1],
      pay: 300,
      place: "Online",
      due: "2027-01-15",
      info: "One A3 poster.",
      status: "open",
    },
    {
      id: 2,
      owner: "s",
      name: "Sample Student",
      type: "offer",
      title: "I can tutor algebra",
      cat: CATS[0],
      pay: 200,
      place: "Library area",
      due: "2027-01-31",
      info: "Per hour.",
      status: "open",
    },
  ],
  apps: [],
  contacts: [],
  reports: [],
  users: [],
  news: [],
  log: [],
  msgs: [],
  conns: [],
  alerts: [],
  ratings: [],
  badges: [],
});
let peer = "",
  editing = 0;
const today = () => new Date().toLocaleDateString("en-CA");
let S = blank(),
  tab = "raket",
  step = 1,
  skills = [],
  note = "";
if (!sb)
  try {
    S = JSON.parse(localStorage.getItem("raketa2")) || S;
  } catch (e) {}
S.users ||= [];
S.news ||= [];
S.log ||= [];
S.msgs ||= [];
S.conns ||= [];
S.alerts ||= [];
S.ratings ||= [];
const keep = () => {
  if (!sb)
    try {
      localStorage.setItem("raketa2", JSON.stringify(S));
    } catch (e) {}
};
const need = (r) => {
  if (r.error) throw r.error;
  return r.data;
};
async function load() {
  if (!sb) return;
  const u = (await sb.auth.getSession()).data.session?.user;
  S = {
    me: null,
    posts: [],
    apps: [],
    contacts: [],
    reports: [],
    users: [],
    news: [],
    log: [],
    msgs: [],
    conns: [],
    alerts: [],
    ratings: [],
    badges: [],
  };
  if (!u) return;
  const p = need(
    await sb
      .from("profiles")
      .select("id,name,skills,needs_review,consent_at,role,email_on")
      .eq("id", u.id)
      .single(),
  );
  S.me = {
    id: p.id,
    name: p.name,
    skills: p.skills,
    consent: p.consent_at,
    mod: p.role != "student",
    admin: p.role == "admin",
    email: p.email_on,
    address: u.email,
  };
  if (need(await sb.rpc("am_suspended"))) S.me.suspended = true;
  if (!p.consent_at || S.me.suspended) return;
  S.posts = need(
    await sb
      .from("posts")
      .select("*,profiles!posts_owner_fkey(name)")
      .order("id", { ascending: false }),
  ).map((x) => ({ ...x, name: x.profiles.name }));
  S.apps = need(await sb.from("applications").select("*,profiles(name)")).map(
    (x) => ({ ...x, name: x.profiles.name }),
  );
  S.contacts = need(await sb.from("contacts").select("*"));
  const c = need(await sb.from("connections").select("*")).map((x) => ({
    id: x.a == u.id ? x.b : x.a,
    blocked: x.blocked_by,
  }));
  const n = c.length
    ? need(
        await sb
          .from("profiles")
          .select("id,name")
          .in(
            "id",
            c.map((x) => x.id),
          ),
      )
    : [];
  S.conns = c.map((x) => ({ ...x, name: n.find((p) => p.id == x.id)?.name }));
  S.msgs = need(
    await sb
      .from("messages")
      .select("*")
      .order("id", { ascending: false })
      .limit(500),
  ).reverse();
  S.alerts = need(
    await sb
      .from("notifications")
      .select("*")
      .order("id", { ascending: false })
      .limit(50),
  );
  S.ratings = need(await sb.from("ratings").select("*"));
  S.badges = need(await sb.rpc("badges"));
  if (S.me.mod) {
    S.reports = need(
      await sb.from("reports").select("*").order("id", { ascending: false }),
    );
    S.users = need(await sb.rpc("staff_users"));
    S.log = need(
      await sb
        .from("audit")
        .select("*")
        .order("id", { ascending: false })
        .limit(50),
    );
  }
  S.news = need(
    await sb
      .from("announcements")
      .select("*")
      .eq("active", true)
      .order("id", { ascending: false }),
  );
}
const mine = (id) => S.posts.find((p) => p.id == id);
const ping = (text) => S.alerts.unshift({ id: Date.now(), text, read: false });
function badge(u) {
  const d = S.ratings.filter((r) => r.ratee == u);
  const list = sb
    ? S.badges.filter((b) => b.ratee == u)
    : ["worker", "recruiter"]
        .map((role) => {
          const x = d.filter((r) => r.role == role);
          return {
            role,
            n: x.length,
            avg: (x.reduce((t, r) => t + r.stars, 0) / x.length).toFixed(1),
          };
        })
        .filter((b) => b.n);
  return (
    list
      .map(
        (b) =>
          `<span class="badge">${b.role == "worker" ? "Worker" : "Recruiter"} ★ ${b.avg} (${b.n})</span>`,
      )
      .join("") || '<span class="badge">New</span>'
  );
}
function rater(p, u) {
  if (p.status != "taken") return "";
  if (
    S.ratings.some((r) => r.post == p.id && r.ratee == u && r.rater == S.me.id)
  )
    return '<span class="soft">Rated</span>';
  return `<form class="rate row" data-id="${p.id}" data-who="${u}"><select name="stars" required aria-label="Stars" style="width:auto"><option value="">Rate</option>${[5, 4, 3, 2, 1].map((n) => `<option value="${n}">${n} ★</option>`).join("")}</select><button>Submit</button></form>`;
}
const act = {
  async save(contact, list) {
    if (sb) {
      need(await sb.from("contacts").upsert({ user_id: S.me.id, contact }));
      need(
        await sb.from("profiles").update({ skills: list }).eq("id", S.me.id),
      );
    } else {
      S.contacts = S.contacts
        .filter((c) => c.user_id != "me")
        .concat({ user_id: "me", contact });
    }
    S.me.skills = list;
    note = "Your information was updated.";
  },
  async rate(post, ratee, stars) {
    if (sb)
      need(await sb.from("ratings").insert({ post: +post, ratee, stars }));
    else {
      const p = mine(post),
        own = p.owner == "me";
      S.ratings.push({
        id: Date.now(),
        post: +post,
        rater: "me",
        ratee,
        stars,
        role:
          (p.type == "raket") == (ratee == p.owner) ? "recruiter" : "worker",
      });
    }
    note = "Rating saved.";
  },
  async read() {
    if (sb)
      need(
        await sb.from("notifications").update({ read: true }).eq("read", false),
      );
    else S.alerts.forEach((a) => (a.read = true));
  },
  async mail() {
    const on = !(S.me.email !== false);
    if (sb)
      need(
        await sb.from("profiles").update({ email_on: on }).eq("id", S.me.id),
      );
    else S.me.email = on;
  },
  async push() {
    if (!("Notification" in window))
      throw Error("This browser does not support it here.");
    note =
      (await Notification.requestPermission()) == "granted"
        ? "Device notifications are on while Raketa is open."
        : "Notifications were not allowed.";
  },
  async dispute(id, why) {
    need(await sb.rpc("dispute_rating", { r: +id, why }));
    note = "Dispute sent to moderators.";
  },
  async hide(id) {
    need(await sb.rpc("hide_rating", { r: +id }));
    note = "Rating hidden.";
  },
  async signin(email) {
    if (!email.endsWith("@" + DOMAIN))
      throw Error("Use your @" + DOMAIN + " email.");
    if (sb) {
      need(
        await sb.auth.signInWithOtp({
          email,
          options: { emailRedirectTo: location.origin + location.pathname },
        }),
      );
      note = "Check your email and open the confirmation link.";
      return;
    }
    const name = email
      .split("@")[0]
      .split(/[._]/)
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(" ");
    const admin = name == "Admin";
    S.me = { id: "me", name, address: email, skills: [], mod: admin, admin };
    S.users = [
      { id: "me", name, role: admin ? "admin" : "student" },
      { id: "x", name: "Sample Applicant", role: "student" },
    ];
    note = "Demo: email confirmation skipped.";
  },
  async join(contact) {
    if (sb) {
      need(await sb.from("contacts").upsert({ user_id: S.me.id, contact }));
      need(
        await sb
          .from("profiles")
          .update({ skills, consent_at: new Date().toISOString() })
          .eq("id", S.me.id),
      );
      return;
    }
    Object.assign(S.me, { skills, consent: new Date().toISOString() });
    S.contacts = [{ user_id: "me", contact }];
  },
  async post(f) {
    if (sb) {
      need(await sb.from("posts").insert(f));
      return;
    }
    const id = Date.now();
    S.posts.unshift({ ...f, id, owner: "me", name: S.me.name, status: "open" });
    S.apps.push({
      post: id,
      applicant: "x",
      name: "Sample Applicant",
      status: "sent",
    });
    ping("Sample Applicant applied to: " + f.title);
  },
  async apply(id, t) {
    if (sb) need(await sb.from("applications").insert({ post: +id, note: t }));
    else
      S.apps.push({
        post: +id,
        applicant: "me",
        name: S.me.name,
        status: "sent",
        note: t,
      });
    note = "Application sent.";
  },
  async withdraw(id) {
    if (sb)
      need(
        await sb
          .from("applications")
          .delete()
          .eq("post", id)
          .eq("applicant", S.me.id),
      );
    else S.apps = S.apps.filter((a) => !(a.post == id && a.applicant == "me"));
    note = "Application withdrawn.";
  },
  async update(f) {
    if (sb) need(await sb.from("posts").update(f).eq("id", editing));
    else Object.assign(mine(editing), f);
    editing = 0;
    note = "Post updated.";
  },
  async send(body) {
    if (sb) need(await sb.from("messages").insert({ recipient: peer, body }));
    else S.msgs.push({ id: Date.now(), sender: "me", recipient: peer, body });
  },
  async block() {
    const c = S.conns.find((c) => c.id == peer);
    if (sb) need(await sb.rpc("block_user", { o: peer }));
    else c.blocked = c.blocked ? null : "me";
  },
  async flag(id, why) {
    if (sb) need(await sb.rpc("report_message", { m: +id, why }));
    note = sb ? "Message sent to moderators." : "Demo: nothing is sent.";
  },
  async accept(id, who) {
    if (sb)
      need(
        await sb
          .from("applications")
          .update({ status: "accepted" })
          .eq("post", id)
          .eq("applicant", who),
      );
    else {
      S.apps.find((a) => a.post == id && a.applicant == who).status =
        "accepted";
      S.contacts.push({ user_id: who, contact: "sample contact" });
      if (!S.conns.some((c) => c.id == who))
        S.conns.push({ id: who, name: "Sample Applicant" });
    }
  },
  async toggle(id) {
    const s = mine(id).status == "open" ? "taken" : "open";
    if (sb) need(await sb.from("posts").update({ status: s }).eq("id", id));
    else mine(id).status = s;
  },
  async del(id) {
    if (sb) need(await sb.from("posts").delete().eq("id", id));
    else S.posts = S.posts.filter((p) => p.id != id);
  },
  async report(id, reason) {
    if (sb) need(await sb.from("reports").insert({ post: +id, reason }));
    if (!sb) S.reports.push({ id: Date.now(), post: +id, reason });
    note = sb
      ? "Report sent to moderators."
      : "Demo: the report is not sent anywhere.";
  },
  async remove(id, why) {
    need(await sb.rpc("remove_post", { p: +id, why }));
  },
  async appeal(id, text) {
    need(await sb.rpc("appeal_post", { p: +id, note: text }));
    note = "Appeal sent.";
  },
  async out() {
    step = 1;
    skills = [];
    tab = "raket";
    if (sb) await sb.auth.signOut();
    else S = blank();
  },
  async erase() {
    if (sb) {
      need(await sb.rpc("delete_me"));
      await sb.auth.signOut();
    } else S = blank();
  },
};
const chip = (c) =>
  `<button type="button" class="${skills.includes(c) ? "" : "g"}" data-skill="${c}" aria-pressed="${skills.includes(c)}">${c}</button>`;
const LEGAL = `<details><summary>Privacy notice and rules</summary>
<p><b>Who is responsible:</b> the Raketa administrator. Privacy requests, name corrections, appeals and security concerns: michaelangelou.quinit@g.msuiit.edu.ph</p>
<p><b>What we collect:</b> university email and the name taken from it, skills, contact detail, posts, applications, private messages, ratings, notifications, reports, activity logs, and payment QR or proof images you upload.</p>
<p><b>Why:</b> to verify students, match tasks, record completion and payment, and keep people safe. Based on your consent (Data Privacy Act, RA 10173). We do not sell data.</p>
<p><b>Who can see it:</b> signed-in users see names, posts and rating averages. Contacts, chats and payment images are for the matched people. Moderators see reports and logs. Database administrators can access stored data; chats are not end-to-end encrypted. Supabase, the web host and the email provider process data to run the service and may store it outside the Philippines.</p>
<p><b>How long:</b> accounts idle for 90 days get a warning and are deleted at a later monthly cleanup, at least 14 days after. Messages and logs are deleted after 12 months, notifications after 3. The administrator clears old payment images. Ratings you gave stay without your name. Backups may keep copies for a limited time.</p>
<p><b>Your rights:</b> be informed, access, correct, object, erase, get a copy, claim damages and complain to the National Privacy Commission.</p>
<p><b>Protection and breaches:</b> verified sign-in, database access rules and encrypted connections. No system is risk-free. If a breach puts you at real risk, affected users and the Commission will be notified, within 72 hours where the law requires.</p>
<p><b>Rules:</b> 18 or older only. No hacking, identity theft, harassment, account lending, phishing, upfront fees or academic cheating. Raketa never holds money and is not an official university app.</p></details>`;
const nice = (d) =>
  /^\d{4}-/.test(d)
    ? new Date(d + "T00:00").toLocaleDateString("en-PH", {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : esc(d);
function card(p) {
  const own = p.owner == S.me.id,
    a = S.apps.filter((x) => x.post == p.id),
    my = a.find((x) => x.applicant == S.me.id),
    contact = (u) => esc(S.contacts.find((c) => c.user_id == u)?.contact);
  const b = (k, t, extra = "") =>
    `<button ${extra} data-do="${k}" data-id="${p.id}">${t}</button>`;
  const msgBtn = (u) => `<button data-chat="${u}">Message</button>`;
  return `<article class="slip" data-cat="${esc(p.cat)}" data-pay="${p.pay}" data-id="${p.id}" data-due="${esc(p.due)}"><div class="top"><span class="badge">${esc(p.cat)}</span><span class="pay">₱${esc(p.pay)}</span></div><h3>${esc(p.title)}</h3><p class="meta">${esc(p.place)} · until ${nice(p.due)} · ${p.status == "open" && p.due < today() ? "expired" : p.status == "taken" ? "filled" : esc(p.status)} · ${p.slots || 1} needed · ${p.method == "ewallet" ? "e-wallet" : "cash"}</p><p>${esc(p.info)}</p><div class="by">${esc(p.name)} ${badge(p.owner)}</div>
 ${
   p.status == "removed"
     ? `<p><b>Removed:</b> ${esc(p.reason)}</p>${own ? b("appeal", "Appeal") : ""}`
     : own
       ? a
           .map(
             (x) =>
               `<div class="row">${esc(x.name)} ${badge(x.applicant)} ${esc(x.note)} ${x.status == "accepted" ? rater(p, x.applicant) : ""} ${x.status == "accepted" ? msgBtn(x.applicant) + " Contact: " + contact(x.applicant) : b("accept", "Accept", `data-who="${x.applicant}"`)}</div>`,
           )
           .join("") +
         `<div class="row">${b("toggle", p.status == "open" ? "Mark as filled" : "Reopen")}<button class="g" data-edit="${p.id}">Edit</button>${b("del", "Delete", 'class="g"')}</div>`
       : `<div class="row">${my ? (my.status == "accepted" ? msgBtn(p.owner) + " Accepted. Contact: " + contact(p.owner) + rater(p, p.owner) : "Application sent " + b("withdraw", "Withdraw", 'class="g"')) : p.status == "open" && !(p.due < today()) ? b("apply", "Apply") : ""}${b("report", "Report", 'class="g"')}</div>`
 }
 ${
   S.me.mod && p.status != "removed"
     ? `<p>${S.reports
         .filter((r) => r.post == p.id)
         .map((r) => "Report: " + esc(r.reason))
         .join("<br>")}</p>${b("remove", "Remove post")}`
     : ""
 }</article>`;
}
function account() {
  const me = S.me,
    c = S.contacts.find((x) => x.user_id == me.id)?.contact || "";
  const list = (items, empty) =>
    items.length
      ? "<ul>" + items.join("") + "</ul>"
      : `<p class="soft">${empty}</p>`;
  const posts = S.posts
    .filter((p) => p.owner == me.id)
    .map(
      (p) =>
        `<li><b>${esc(p.title)}</b>: ₱${esc(p.pay)}, ${esc(p.status)}, open until ${esc(p.due)} ${p.status != "removed" ? `<button class="g" data-edit="${p.id}">Edit</button>` : ""}</li>`,
    );
  const apps = S.apps
    .filter((x) => x.applicant == me.id)
    .map(
      (x) =>
        `<li><b>${esc(mine(x.post)?.title || "Post no longer available")}</b>: ${x.status == "accepted" ? "Accepted" : "Awaiting response"}</li>`,
    );
  return `<div class="two"><form id="account" class="slip"><h2>Personal information</h2>
 <dl><dt>Full name</dt><dd>${esc(me.name)}</dd><dt>University email</dt><dd>${esc(me.address)}</dd><dt>Ratings</dt><dd>${badge(me.id)}</dd><dt>Terms accepted on</dt><dd>${new Date(me.consent).toLocaleDateString("en-PH", { dateStyle: "long" })}</dd></dl>
 <p class="soft">Your name and email are verified through your university address. To correct them, contact a moderator.</p>
 <label>Contact number or profile link<input name="contact" required minlength="3" maxlength="80" value="${esc(c)}"></label><p class="soft">Shared only with accepted matches.</p>
 <fieldset><legend>Skills</legend>${CATS.map((k) => `<label><input type="checkbox" name="skill" value="${k}" ${me.skills.includes(k) ? "checked" : ""}>${k}</label>`).join("")}</fieldset>
 <div class="row"><button>Save changes</button></div></form>
 <section class="slip"><h2>My records</h2><h3>Posts</h3>${list(posts, "You have not posted yet.")}<h3>Applications</h3>${list(apps, "You have not applied yet.")}
 <div class="row"><button class="g" data-do="out">Sign out</button><button class="g" data-do="erase">Delete my account</button></div>${LEGAL}</section></div>`;
}
function render() {
  document.body.classList.toggle("in", !!S.me?.consent);
  const msg = `<p role="status"><b>${esc(note)}</b></p>`,
    demo = sb
      ? ""
      : '<p class="soft">Demo mode: sample data, saved only on this device.</p>';
  if (!S.me)
    app.innerHTML = `<section class="auth pin"><div class="hero">${LOGO}<h1>Find your next raket</h1><p>Small paid tasks from verified university students, all in one board.</p></div><div class="slip"><h2>Sign in</h2><form id="in"><label>University email<input name="email" type="email" required placeholder="juan.delacruz@${DOMAIN}"></label><div class="row"><button>Send confirmation</button></div></form>${msg}${LEGAL}${demo}</div></section>`;
  else if (S.me.suspended)
    app.innerHTML = `<section class="onboard slip"><h2>Account suspended</h2><p>To appeal, email michaelangelou.quinit@g.msuiit.edu.ph.</p><button data-do="out">Sign out</button></section>`;
  else if (!S.me.consent) {
    app.innerHTML = `<section class="onboard">${LOGO}<p class="soft">Step ${step} of 3</p><div class="slip pin"><h2>${esc(S.me.name)}</h2><p>${skills.length ? "Ready for: " + skills.join(", ") : "Your raket slip is still blank."}</p></div>${msg}
  ${
    step == 1
      ? `<h3>This name comes from your university email.</h3><p class="soft">No aliases, no anonymous accounts. Wrong name? Ask a moderator.</p><button data-next>That’s me</button>`
      : step == 2
        ? `<h3>Stick your skills on the slip</h3><div class="row">${CATS.map(chip).join("")}</div><button data-next>Next</button>`
        : `<form id="join"><label>Contact (number or profile link), shown only to accepted matches<input name="contact" required minlength="3" maxlength="80"></label>${LEGAL}<label><input type="checkbox" required>I am 18 or older.</label><label><input type="checkbox" required>I agree to the privacy notice and rules.</label><div class="row"><button>Pin my slip</button></div></form>`
  }
  <div class="row"><button class="g" data-do="out">Sign out</button></div></section>`;
  } else {
    const list = S.posts.filter((p) =>
      tab == "mine"
        ? p.owner == S.me.id ||
          S.apps.some((a) => a.post == p.id && a.applicant == S.me.id)
        : tab == "mod"
          ? S.reports.some((r) => r.post == p.id)
          : p.type == tab && p.status == "open" && !(p.due < today()),
    );
    const tabs = [
      ["raket", "Rakets", "M4 8h16v11H4zM9 8V5h6v3"],
      [
        "offer",
        "People",
        "M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M2 21c0-4 3-6 7-6s7 2 7 6M17 4a4 4 0 0 1 0 7M18 15c2.500.800 4 2.800 4 6",
      ],
      ["new", "Post", "M12 5v14M5 12h14"],
      ["mine", "Activity", "M5 4h14v16H5zM9 9h6M9 13h6"],
      ["chat", "Messages", "M4 5h16v11H9l-5 4z"],
      [
        "data",
        "Account",
        "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8M4 21c0-4 3.500-6 8-6s8 2 8 6",
      ],
    ].concat(
      S.me.mod ? [["mod", "Manage", "M5 21V4h13l-3 4.500 3 4.500H5"]] : [],
    );
    const heads = {
      alerts: "Notifications",
      chat: "Messages",
      raket: "Open rakets",
      offer: "Available people",
      new: "Create a post",
      mine: "My activity",
      data: "Account",
      mod: "Manage",
    };
    app.innerHTML = `<header>${LOGO}<button class="g acct" data-tab="data">Account</button><button class="g bell" data-tab="alerts">Alerts${S.alerts.filter((a) => !a.read).length ? ` (${S.alerts.filter((a) => !a.read).length})` : ""}</button><nav aria-label="Main">${tabs.map(([k, n, d]) => `<button data-tab="${k}" ${tab == k ? 'aria-current="page"' : ""}>${icon(d)}<span>${n}</span></button>`).join("")}</nav></header><h1>${heads[tab]}</h1>${msg}${
      tab == "raket"
        ? S.news
            .filter((n) => n.active !== false)
            .map((n) => `<p class="slip"><b>Update:</b> ${esc(n.body)}</p>`)
            .join("")
        : ""
    }
  ${["raket", "offer"].includes(tab) ? `<div class="filters"><input id="q" type="search" placeholder="Search tasks or places" aria-label="Search"><select id="fc" aria-label="Category"><option value="">All categories</option>${CATS.map((c) => `<option>${c}</option>`).join("")}</select><input id="fp" type="number" min="0" placeholder="Minimum pay" aria-label="Minimum pay"></div>` : ""}
  ${
    tab == "alerts"
      ? `<section class="slip narrow"><p>${badge(S.me.id)}</p>${S.alerts.map((a) => `<p>${a.read ? esc(a.text) : "<b>" + esc(a.text) + "</b>"}</p>`).join("") || "<p>No notifications yet.</p>"}<div class="row"><button class="g" data-do="mail">Email: ${S.me.email !== false ? "on" : "off"}</button><button class="g" data-do="push">Allow device notifications</button></div>${S.ratings
          .filter((r) => r.ratee == S.me.id && !r.hidden)
          .map(
            (r) =>
              `<div class="row">${r.stars} ★ as ${r.role} <button class="g" data-do="dispute" data-id="${r.id}">Dispute</button></div>`,
          )
          .join("")}</section>`
      : tab == "chat"
        ? chat()
        : tab == "new"
          ? `<form id="post" class="slip narrow"><label>Type<select name="type"><option value="raket">Paid raket</option><option value="offer">Available for work</option></select></label><label>Title<input name="title" required minlength="3" maxlength="60"></label><label>Category<select name="cat">${CATS.map((c) => `<option>${c}</option>`).join("")}</select></label><label>Pay in pesos<input name="pay" type="number" min="1" max="1000000" required></label><label>People needed<input name="slots" type="number" min="1" max="20" value="1" required></label><label>Payment<select name="method"><option value="cash">Cash at meetup</option><option value="ewallet">GCash or other e-wallet</option></select></label><label>Place or online<input name="place" required maxlength="40"></label><label>Open until<input name="due" type="date" min="${today()}" required></label><label>Details<textarea name="info" maxlength="200"></textarea></label><div class="row"><button>Publish</button></div></form>`
          : tab == "mod"
            ? staff()
            : tab == "data"
              ? account()
              : `<main class="grid">${list.map(card).join("") || "<p>Nothing here yet.</p>"}</main>`
  }<footer>Never pay a fee to get a raket.${demo}</footer>`;
  }
}
function thread() {
  return (
    S.msgs
      .filter((m) => m.sender == peer || m.recipient == peer)
      .map(
        (m) =>
          `<div class="m ${m.sender == S.me.id ? "me" : ""}">${esc(m.body)}${m.sender != S.me.id ? `<button data-do="flag" data-id="${m.id}">Report</button>` : ""}</div>`,
      )
      .join("") || '<p class="soft">Say hello and agree on the details.</p>'
  );
}
function chat() {
  const c = S.conns.find((c) => c.id == peer);
  return (
    `<div class="chat"><div class="people">${S.conns.map((x) => `<button class="${x.id == peer ? "" : "g"}" data-chat="${x.id}">${esc(x.name)}</button>`).join("") || "<p>A chat opens when an application is accepted.</p>"}</div>` +
    (c
      ? `<section class="slip"><div class="thread" id="thread">${thread()}</div>${c.blocked ? "<p>This chat is blocked.</p>" : '<form id="msg" class="row"><input name="body" required maxlength="1000" aria-label="Message" placeholder="Write a message" autocomplete="off"><button>Send</button></form>'}${!c.blocked || c.blocked == S.me.id ? `<div class="row"><button class="g" data-do="block">${c.blocked ? "Unblock" : "Block"}</button></div>` : ""}</section>`
      : "") +
    "</div>"
  );
}
const scroll = () => {
  const t = document.getElementById("thread");
  if (t) t.scrollTop = t.scrollHeight;
};
if (sb)
  sb.channel("m")
    .on(
      "postgres_changes",
      { event: "INSERT", schema: "public", table: "messages" },
      (p) => {
        if (!S.me || S.msgs.some((m) => m.id == p.new.id)) return;
        S.msgs.push(p.new);
        const t = document.getElementById("thread");
        if (t) {
          t.innerHTML = thread();
          scroll();
        }
      },
    )
    .subscribe();
Object.assign(act, staffActs);
async function run(fn) {
  note = "";
  try {
    await fn();
    keep();
    await load();
  } catch (e) {
    note = e.message;
  }
  render();
  scroll();
}
app.addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  const d = b.dataset;
  if (d.chat) {
    peer = d.chat;
    tab = "chat";
    note = "";
    render();
    return scroll();
  }
  if (d.edit) {
    editing = d.edit;
    tab = "new";
    note = "";
    render();
    const p = mine(editing),
      f = document.getElementById("post");
    for (const k of [
      "type",
      "title",
      "cat",
      "pay",
      "place",
      "due",
      "info",
      "slots",
      "method",
    ])
      f.elements[k].value = p[k] ?? "";
    f.elements.type.disabled = true;
    return;
  }
  if (d.skill) {
    skills = skills.includes(d.skill)
      ? skills.filter((s) => s != d.skill)
      : [...skills, d.skill];
    return render();
  }
  if ("next" in d) {
    step++;
    return render();
  }
  if (d.tab) {
    editing = 0;
    tab = d.tab;
    note = "";
    render();
    if (tab == "alerts") act.read().then(keep);
    return;
  }
  if (!d.do) return;
  if ((d.do == "del" || d.do == "erase") && !d.sure) {
    d.sure = 1;
    b.textContent = "Tap again to confirm";
    return;
  }
  if (
    [
      "apply",
      "report",
      "remove",
      "appeal",
      "flag",
      "dispute",
      "suspend",
      "rename",
    ].includes(d.do)
  ) {
    b.outerHTML = `<form class="why" data-k="${d.do}" data-id="${d.id}"><input name="t" required minlength="3" maxlength="200" aria-label="Reason" placeholder="${d.do == "apply" ? "Short message to the poster" : "Write the reason"}"><button>Send</button></form>`;
    return;
  }
  run(() => act[d.do](d.id, d.who));
});
app.addEventListener("input", (e) => {
  if (!["q", "fc", "fp"].includes(e.target.id)) return;
  const g = (i) => document.getElementById(i).value;
  app
    .querySelectorAll("article")
    .forEach(
      (c) =>
        (c.hidden =
          !c.textContent.toLowerCase().includes(g("q").toLowerCase()) ||
          (g("fc") && c.dataset.cat != g("fc")) ||
          +c.dataset.pay < +g("fp")),
    );
});
app.addEventListener("submit", (e) => {
  e.preventDefault();
  const f = e.target,
    v = Object.fromEntries(new FormData(f));
  if (e.submitter) e.submitter.disabled = true;
  run(async () => {
    if (f.id == "in") await act.signin(v.email.trim().toLowerCase());
    else if (f.id == "join") await act.join(v.contact);
    else if (f.classList.contains("rate"))
      await act.rate(f.dataset.id, f.dataset.who, +v.stars);
    else if (f.id == "account")
      await act.save(v.contact.trim(), new FormData(f).getAll("skill"));
    else if (f.id == "news") await act.announce(v.body);
    else if (f.id == "msg") await act.send(v.body);
    else if (f.id == "post") {
      await act[editing ? "update" : "post"]({
        ...v,
        pay: +v.pay,
        slots: +v.slots,
      });
      tab = "mine";
    } else await act[f.dataset.k](f.dataset.id, v.t);
  });
});
if (sb)
  sb.channel("n")
    .on(
      "postgres_changes",
      { event: "INSERT", schema: "public", table: "notifications" },
      (p) => {
        if (!S.me || p.new.user_id != S.me.id) return;
        S.alerts.unshift(p.new);
        const b = document.querySelector(".bell");
        if (b)
          b.textContent = `Alerts (${S.alerts.filter((a) => !a.read).length})`;
        try {
          if (Notification.permission == "granted")
            new Notification("Raketa", { body: p.new.text });
        } catch (e) {}
      },
    )
    .subscribe();
run(async () => {});

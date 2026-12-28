-- Raketa: run this whole file ONCE in a new Supabase project. Change the email domain if needed.
-- Raketa: run once in the Supabase SQL editor. Change the domain if needed.
create table profiles(id uuid primary key references auth.users on delete cascade,
 name text not null, skills text[] not null default '{}', needs_review boolean not null default false,
 consent_at timestamptz, role text not null default 'student', suspended boolean not null default false);
create table contacts(user_id uuid primary key references profiles on delete cascade, contact text not null check(length(contact) between 3 and 80));
create table posts(id bigint generated always as identity primary key,
 owner uuid not null default auth.uid() references profiles on delete cascade,
 type text not null check(type in('raket','offer')), title text not null check(length(title) between 3 and 60),
 cat text not null, pay int not null check(pay>0), place text not null check(length(place)<=40),
 due text not null check(length(due)<=40), info text check(length(info)<=200),
 status text not null default 'open' check(status in('open','taken','removed')),
 reason text, appeal text, created_at timestamptz not null default now());
create table applications(post bigint references posts on delete cascade,
 applicant uuid default auth.uid() references profiles on delete cascade,
 status text not null default 'sent' check(status in('sent','accepted')), primary key(post,applicant));
create table reports(id bigint generated always as identity primary key, post bigint references posts on delete cascade,
 reporter uuid default auth.uid() references profiles on delete set null, reason text not null check(length(reason) between 3 and 200));
create table audit(id bigint generated always as identity primary key, at timestamptz default now(), actor uuid, action text, tbl text);

-- Only university addresses; the name comes from the address, not from user input
create function check_domain() returns trigger language plpgsql as $$ begin
 if lower(split_part(new.email,'@',2))<>'g.msuiit.edu.ph' then raise exception 'University email only'; end if; return new; end $$;
create trigger domain before insert or update of email on auth.users for each row execute function check_domain();
create function new_profile() returns trigger language plpgsql security definer set search_path=public as $$
declare u text:=split_part(new.email,'@',1); begin
 insert into profiles(id,name,needs_review) values(new.id, initcap(translate(u,'._','  ')), u !~ '^[A-Za-z]+([._][A-Za-z]+)+$'); return new; end $$;
create trigger profile after insert on auth.users for each row execute function new_profile();

create function ok() returns boolean language sql stable security definer set search_path=public as
$$ select exists(select 1 from profiles where id=auth.uid() and consent_at is not null and not suspended) $$;
create function is_mod() returns boolean language sql stable security definer set search_path=public as
$$ select exists(select 1 from profiles where id=auth.uid() and role='moderator' and not suspended) $$;

create function log_it() returns trigger language plpgsql security definer set search_path=public as
$$ begin insert into audit(actor,action,tbl) values(auth.uid(),tg_op,tg_table_name); return null; end $$;
create trigger a1 after insert or update or delete on posts for each row execute function log_it();
create trigger a2 after insert or update or delete on applications for each row execute function log_it();
create function limit_posts() returns trigger language plpgsql security definer set search_path=public as $$ begin
 if (select count(*) from audit where actor=auth.uid() and tbl='posts' and action='INSERT' and at>now()-interval '1 day')>=5
 then raise exception 'Limit: 5 posts a day'; end if; return new; end $$;
create trigger lim before insert on posts for each row execute function limit_posts();

create function remove_post(p bigint, why text) returns void language plpgsql security definer set search_path=public as $$ begin
 if not is_mod() then raise exception 'Moderators only'; end if; update posts set status='removed',reason=why where id=p; end $$;
create function appeal_post(p bigint, note text) returns void language sql security definer set search_path=public as
$$ update posts set appeal=left(note,200) where id=p and owner=auth.uid() and status='removed' $$;
create function delete_me() returns void language sql security definer set search_path=public as
$$ delete from auth.users where id=auth.uid() $$;

-- Least privilege: revoke everything, then grant only what is needed
revoke all on profiles,contacts,posts,applications,reports,audit from anon,authenticated;
grant select(id,name,skills,needs_review,consent_at,role), update(skills,consent_at) on profiles to authenticated;
grant select, insert, update on contacts to authenticated;
grant select, delete, insert(type,title,cat,pay,place,due,info), update(status) on posts to authenticated;
grant select, insert(post), update(status) on applications to authenticated;
grant select, insert(post,reason) on reports to authenticated;
grant select on audit to authenticated;
alter table profiles enable row level security; alter table contacts enable row level security;
alter table posts enable row level security; alter table applications enable row level security;
alter table reports enable row level security; alter table audit enable row level security;
create policy r on profiles for select using(id=auth.uid() or ok());
create policy u on profiles for update using(id=auth.uid());
create policy own on contacts for all using(user_id=auth.uid()) with check(user_id=auth.uid());
create policy match on contacts for select using(ok() and exists(select 1 from applications a join posts p on p.id=a.post
 where a.status='accepted' and p.status<>'removed' and ((a.applicant=user_id and p.owner=auth.uid()) or (a.applicant=auth.uid() and p.owner=user_id))));
create policy r on posts for select using(ok() and (status<>'removed' or owner=auth.uid() or is_mod()));
create policy i on posts for insert with check(ok() and owner=auth.uid());
create policy u on posts for update using(ok() and owner=auth.uid() and status<>'removed') with check(status in('open','taken'));
create policy d on posts for delete using(owner=auth.uid() and status<>'removed');
create policy r on applications for select using(applicant=auth.uid() or exists(select 1 from posts p where p.id=post and p.owner=auth.uid()));
create policy i on applications for insert with check(ok() and applicant=auth.uid() and exists(select 1 from posts p where p.id=post and p.status='open' and p.owner<>auth.uid()));
create policy u on applications for update using(exists(select 1 from posts p where p.id=post and p.owner=auth.uid()));
create policy i on reports for insert with check(ok() and reporter=auth.uid());
create policy r on reports for select using(is_mod());
create policy r on audit for select using(is_mod());

alter table applications add column note text check(length(note)<=200);
alter table reports add column evidence text;
create table connections(a uuid references profiles on delete cascade, b uuid references profiles on delete cascade,
 blocked_by uuid, primary key(a,b));
create table messages(id bigint generated always as identity primary key,
 sender uuid not null default auth.uid() references profiles on delete cascade,
 recipient uuid not null references profiles on delete cascade,
 body text not null check(length(trim(body)) between 1 and 1000), created_at timestamptz not null default now());
-- A connection opens when someone is accepted, and stays even if the post is deleted
create function connect() returns trigger language plpgsql security definer set search_path=public as $$
declare o uuid; begin
 select owner into o from posts where id=new.post;
 if new.status='accepted' then insert into connections(a,b) values(least(o,new.applicant),greatest(o,new.applicant)) on conflict do nothing; end if;
 return new; end $$;
create trigger c after update on applications for each row execute function connect();
create function can_message(o uuid) returns boolean language sql stable security definer set search_path=public as
$$ select exists(select 1 from connections where a=least(o,auth.uid()) and b=greatest(o,auth.uid()) and blocked_by is null) $$;
create function block_user(o uuid) returns void language sql security definer set search_path=public as
$$ update connections set blocked_by=case when blocked_by is null then auth.uid() when blocked_by=auth.uid() then null else blocked_by end
 where a=least(o,auth.uid()) and b=greatest(o,auth.uid()) $$;
create function report_message(m bigint, why text) returns void language sql security definer set search_path=public as
$$ insert into reports(reporter,reason,evidence) select auth.uid(),why,body from messages where id=m and recipient=auth.uid() $$;

revoke all on connections,messages from anon,authenticated;
grant select on connections to authenticated;
grant select, insert(recipient,body) on messages to authenticated;
grant insert(note), delete on applications to authenticated;
grant update(title,cat,pay,place,due,info) on posts to authenticated;
alter table connections enable row level security; alter table messages enable row level security;
create policy r on connections for select using(auth.uid() in(a,b));
create policy r on messages for select using(auth.uid() in(sender,recipient));
create policy i on messages for insert with check(ok() and sender=auth.uid() and can_message(recipient));
create policy d on applications for delete using(applicant=auth.uid() and status='sent');
drop policy i on applications;
create policy i on applications for insert with check(ok() and applicant=auth.uid() and exists(select 1 from posts p where p.id=post
 and p.status='open' and p.owner<>auth.uid() and p.due>=to_char(now() at time zone 'Asia/Manila','YYYY-MM-DD')));
alter publication supabase_realtime add table messages;

alter table profiles add column email_on boolean not null default true;
grant select(email_on), update(email_on) on profiles to authenticated;
create table notifications(id bigint generated always as identity primary key,
 user_id uuid not null references profiles on delete cascade, text text not null,
 read boolean not null default false, created_at timestamptz not null default now());
-- No cascade from posts: a rating stays even if the post is deleted
create table ratings(id bigint generated always as identity primary key, post bigint not null,
 rater uuid default auth.uid() references profiles on delete set null,
 ratee uuid not null references profiles on delete cascade, role text not null,
 stars int not null check(stars between 1 and 5), hidden boolean not null default false, unique(post,rater,ratee));
alter table reports add column rating bigint references ratings on delete cascade;

create function prepare_rating() returns trigger language plpgsql security definer set search_path=public as $$
declare p posts; begin
 select * into p from posts where id=new.post and status='taken';
 if p.id is null or not exists(select 1 from applications a where a.post=p.id and a.status='accepted'
  and ((p.owner=new.rater and a.applicant=new.ratee) or (a.applicant=new.rater and p.owner=new.ratee)))
 then raise exception 'You can rate only a finished match'; end if;
 new.role:=case when (p.type='raket')=(new.ratee=p.owner) then 'recruiter' else 'worker' end; return new; end $$;
create trigger pr before insert on ratings for each row execute function prepare_rating();

create function notify() returns trigger language plpgsql security definer set search_path=public as $$
declare who uuid; msg text; begin
 if tg_table_name='applications' then
  if tg_op='INSERT' then select owner,'Someone applied to: '||title into who,msg from posts where id=new.post;
  elsif new.status='accepted' and old.status<>'accepted' then who:=new.applicant; select 'You were accepted: '||title into msg from posts where id=new.post; end if;
 elsif tg_table_name='messages' then who:=new.recipient; select 'New message from '||name into msg from profiles where id=new.sender;
  if exists(select 1 from notifications where user_id=who and text=msg and not read) then return new; end if;
 else who:=new.ratee; msg:='You received a new rating as '||new.role; end if;
 if who is not null and msg is not null then insert into notifications(user_id,text) values(who,msg); end if;
 return new; end $$;
create trigger n1 after insert or update on applications for each row execute function notify();
create trigger n2 after insert on messages for each row execute function notify();
create trigger n3 after insert on ratings for each row execute function notify();

create function badges() returns table(ratee uuid, role text, avg numeric, n bigint) language sql stable security definer set search_path=public as
$$ select ratee,role,round(avg(stars),1),count(*) from ratings where not hidden and ok() group by ratee,role $$;
create function dispute_rating(r bigint, why text) returns void language sql security definer set search_path=public as
$$ insert into reports(reporter,reason,rating,evidence) select auth.uid(),why,id,stars||' star rating disputed' from ratings where id=r and ratee=auth.uid() $$;
create function hide_rating(r bigint) returns void language plpgsql security definer set search_path=public as $$ begin
 if not is_mod() then raise exception 'Moderators only'; end if; update ratings set hidden=true where id=r; end $$;

revoke all on notifications,ratings from anon,authenticated;
grant select, update(read) on notifications to authenticated;
grant select, insert(post,ratee,stars) on ratings to authenticated;
alter table notifications enable row level security; alter table ratings enable row level security;
create policy own on notifications for all using(user_id=auth.uid());
create policy r on ratings for select using(auth.uid() in(rater,ratee));
create policy i on ratings for insert with check(ok() and rater=auth.uid() and ratee<>auth.uid());
alter publication supabase_realtime add table notifications;

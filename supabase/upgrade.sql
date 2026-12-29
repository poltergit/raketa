
-- v2: slots, two-sided completion, payments, admin, retention
alter table posts add column slots int not null default 1 check(slots between 1 and 20), add column method text not null default 'cash' check(method in('cash','ewallet'));
grant insert(slots,method), update(slots,method) on posts to authenticated;
alter table applications add column done_w boolean not null default false, add column done_p boolean not null default false,
 add column paid boolean not null default false, add column received boolean not null default false, add column qr text, add column proof text;
drop policy d on posts;
create policy d on posts for delete using(owner=auth.uid() and status<>'removed' and not exists(select 1 from applications a where a.post=posts.id and a.status='accepted'));
drop policy u on applications;
create policy u on applications for update using(status='sent' and exists(select 1 from posts p where p.id=post and p.owner=auth.uid() and p.status='open'))
 with check(status='accepted');

create function fill_slots() returns trigger language plpgsql security definer set search_path=public as $$
declare n int; m int; begin
 select slots into m from posts where id=new.post for update;
 select count(*) into n from applications where post=new.post and status='accepted';
 if n>=m then raise exception 'All slots are filled'; end if;
 if n+1>=m then update posts set status='taken' where id=new.post; end if; return new; end $$;
create trigger slots before update of status on applications for each row when(new.status='accepted' and old.status<>'accepted') execute function fill_slots();

-- Who works and who pays depends on the kind of post
create function sides(p bigint, a uuid, out worker uuid, out payer uuid) language sql stable security definer set search_path=public as
$$ select case when type='raket' then a else owner end, case when type='raket' then owner else a end from posts where id=p $$;
create function match_action(p bigint, a uuid, act text) returns void language plpgsql security definer set search_path=public as $$
declare s record; me uuid:=auth.uid(); m applications; begin
 select * into s from sides(p,a); select * into m from applications where post=p and applicant=a and status='accepted';
 if m.post is null or not coalesce(me in(s.worker,s.payer),false) or not ok() then raise exception 'Not allowed'; end if;
 if act='done' then update applications set done_w=done_w or me=s.worker, done_p=done_p or me=s.payer where post=p and applicant=a;
 elsif act='paid' and me=s.payer then update applications set paid=true where post=p and applicant=a;
 elsif act='received' and me=s.worker and m.paid then update applications set received=true where post=p and applicant=a;
 else raise exception 'Not allowed'; end if;
 insert into notifications(user_id,text) select case when me=s.worker then s.payer else s.worker end, 'Update ('||act||'): '||title from posts where id=p; end $$;
create function match_file(p bigint, a uuid, kind text, path text) returns void language plpgsql security definer set search_path=public as $$
declare s record; begin
 select * into s from sides(p,a);
 if not ok() or path<>p||'/'||a||'/'||kind then raise exception 'Not allowed'; end if;
 if kind='qr' and auth.uid()=s.worker then update applications set qr=path where post=p and applicant=a and status='accepted';
 elsif kind='proof' and auth.uid()=s.payer then update applications set proof=path where post=p and applicant=a and status='accepted';
 else raise exception 'Not allowed'; end if; end $$;

-- Private image bucket: 2 MB, images only, visible to the two people in the match
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('pay','pay',false,2097152,array['image/png','image/jpeg','image/webp']);
create function party(path text, writing boolean) returns boolean language sql stable security definer set search_path=public as
$$ select exists(select 1 from applications m, lateral sides(m.post,m.applicant) s where m.status='accepted'
 and path in(m.post||'/'||m.applicant||'/qr', m.post||'/'||m.applicant||'/proof') and ok()
 and case when writing then auth.uid()=case when path like '%/qr' then s.worker else s.payer end else auth.uid() in(s.worker,s.payer) end) $$;
create policy pay_read on storage.objects for select using(bucket_id='pay' and party(name,false));
create policy pay_add on storage.objects for insert with check(bucket_id='pay' and party(name,true));
create policy pay_change on storage.objects for update using(bucket_id='pay' and party(name,true));
create policy pay_remove on storage.objects for delete using(bucket_id='pay' and party(name,true));

-- Ratings only after both sides confirm the work is done
create or replace function prepare_rating() returns trigger language plpgsql security definer set search_path=public as $$
declare p posts; begin
 select * into p from posts where id=new.post;
 if not exists(select 1 from applications a where a.post=p.id and a.status='accepted' and a.done_w and a.done_p
  and ((p.owner=new.rater and a.applicant=new.ratee) or (a.applicant=new.rater and p.owner=new.ratee)))
 then raise exception 'You can rate only after both confirm the work is done'; end if;
 new.role:=case when (p.type='raket')=(new.ratee=p.owner) then 'recruiter' else 'worker' end; return new; end $$;

-- The one built-in admin. Takes effect when this address is confirmed by sign-in.
create function first_admin() returns trigger language plpgsql as $$ begin
 if exists(select 1 from auth.users u where u.id=new.id and lower(u.email)='michaelangelou.quinit@g.msuiit.edu.ph') then new.role:='admin'; end if; return new; end $$;
create trigger boss before insert on profiles for each row execute function first_admin();
update profiles set role='admin' where id in(select id from auth.users where lower(email)='michaelangelou.quinit@g.msuiit.edu.ph');

-- Retention: warn after 90 idle days, delete 14+ days after the warning. Staff are kept.
alter table profiles add column last_seen timestamptz not null default now(), add column warned_at timestamptz;
create function touch() returns void language sql security definer set search_path=public as
$$ update profiles set last_seen=now(),warned_at=null where id=auth.uid() $$;
create function cleanup() returns void language plpgsql security definer set search_path=public as $$ begin
 delete from auth.users where id in(select id from profiles where role='student' and warned_at<now()-interval '14 days' and last_seen<now()-interval '90 days');
 with w as (update profiles set warned_at=now() where role='student' and warned_at is null and last_seen<now()-interval '90 days' returning id)
 insert into notifications(user_id,text) select id,'Your inactive account will be deleted at the next monthly cleanup. Sign in to keep it.' from w;
 delete from messages where created_at<now()-interval '12 months';
 delete from audit where at<now()-interval '12 months';
 delete from notifications where created_at<now()-interval '3 months'; end $$;
revoke execute on function cleanup() from public,anon,authenticated;
create extension if not exists pg_cron;
select cron.schedule('raketa-cleanup','0 3 1 * *','select public.cleanup()');

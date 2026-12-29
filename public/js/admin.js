// Manage screen for moderators and admins. The database checks every action again.
let sub='Reports';
function staff(){
 const who=id=>esc(S.users.find(u=>u.id==id)?.name||'Unknown'),btn=(k,id,t,x='')=>`<button class="g" data-do="${k}" data-id="${id}" ${x}>${t}</button>`;
 const views={
  Reports:()=>S.reports.filter(r=>(r.status||'open')=='open').map(r=>`<div class="slip"><span class="badge">${r.rating?'Rating':r.post?'Post':'Message'}</span><p><b>${esc(r.reason)}</b></p><p class="soft">${esc(r.evidence||mine(r.post)?.title)}</p><div class="row">${r.post&&mine(r.post)?.status!='removed'?btn('remove',r.post,'Remove post'):''}${r.rating?btn('hide',r.rating,'Hide rating'):''}${btn('close',r.id,'Resolve','data-who="resolved"')}${btn('close',r.id,'Dismiss','data-who="dismissed"')}</div></div>`),
  Removed:()=>S.posts.filter(p=>p.status=='removed').map(p=>`<div class="slip"><h3>${esc(p.title)}</h3><p class="soft">${esc(p.name)} · ${esc(p.reason)}</p><p>${p.appeal?'Appeal: '+esc(p.appeal):'No appeal'}</p>${btn('restore',p.id,'Restore')}</div>`),
  Members:()=>S.users.map(u=>`<div class="slip"><h3>${esc(u.name)}</h3><p class="soft">${esc(u.role)}${u.suspended?' · suspended':''}</p><div class="row">${u.id!=S.me.id&&(S.me.admin||u.role=='student')?btn('suspend',u.id,u.suspended?'Unsuspend':'Suspend')+btn('rename',u.id,'Correct name'):''}${S.me.admin&&u.id!=S.me.id&&u.role!='admin'?btn('role',u.id,u.role=='moderator'?'Remove moderator':'Make moderator',`data-who="${u.role=='moderator'?'student':'moderator'}"`):''}</div></div>`),
  Updates:()=>['<form id="news" class="slip"><label>New announcement<textarea name="body" required minlength="3" maxlength="200"></textarea></label><div class="row"><button>Post update</button></div></form>',...S.news.filter(n=>n.active!==false).map(n=>`<div class="slip"><p>${esc(n.body)}</p>${btn('retire',n.id,'Take down')}</div>`)],
  Log:()=>S.log.map(l=>`<div class="slip"><p><b>${esc(l.action)}</b> ${esc(l.tbl)}</p><p class="soft">${who(l.actor)} · ${esc(new Date(l.at).toLocaleString())}</p></div>`)};
 return `<div class="people">${Object.keys(views).map(k=>`<button class="${sub==k?'':'g'}" data-sub="${k}">${k}</button>`).join('')}</div><div class="grid" style="margin-top:16px">${views[sub]().join('')||'<p>Nothing to show.</p>'}</div>`}
const rpc=async(n,a)=>need(await sb.rpc(n,a));
const record=(action,tbl)=>S.log.unshift({actor:S.me.id,action,tbl,at:Date.now()});
const staffActs={
 async remove(id,why){if(sb)await rpc('remove_post',{p:+id,why});else{Object.assign(mine(id),{status:'removed',reason:why});record('REMOVE','posts')}},
 async restore(id){if(sb)await rpc('restore_post',{p:+id});else{mine(id).status='open';record('RESTORE','posts')}},
 async close(id,st){if(sb)await rpc('close_report',{r:+id,st});else{S.reports.find(r=>r.id==id).status=st;record(st.toUpperCase(),'reports')}},
 async hide(id){if(sb)await rpc('hide_rating',{r:+id})},
 async suspend(id,why){if(sb)await rpc('suspend_user',{u:id,why});else{const u=S.users.find(u=>u.id==id);u.suspended=!u.suspended;record('SUSPEND','staff')}},
 async rename(id,name){if(sb)await rpc('fix_name',{u:id,new_name:name});else S.users.find(u=>u.id==id).name=name},
 async role(id,r){if(sb)await rpc('set_role',{u:id,r});else{S.users.find(u=>u.id==id).role=r;record('ROLE '+r,'staff')}},
 async announce(body){if(sb)need(await sb.from('announcements').insert({body}));else S.news.unshift({id:Date.now(),body});note='Update posted.'},
 async retire(id){if(sb)need(await sb.from('announcements').update({active:false}).eq('id',id));else S.news=S.news.filter(n=>n.id!=id)}};
document.addEventListener('click',e=>{const k=e.target.closest('[data-sub]');if(k){sub=k.dataset.sub;render()}});

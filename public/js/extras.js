// Device-only comforts: category chips, sorting, saved rakets, progress and theme.
const pref=(k,v)=>{try{if(v===undefined)return JSON.parse(localStorage.getItem('rk-'+k));localStorage.setItem('rk-'+k,JSON.stringify(v))}catch(e){}return null};
let pick='',order='new',onlySaved=false;
const themes=['auto','light','dark'];
function paint(){const t=pref('theme')||'auto';t=='auto'?delete document.documentElement.dataset.theme:document.documentElement.dataset.theme=t;return t}
const savedKey=()=>'saved-'+S.me.id;
function arrange(){
 const grid=document.querySelector('.grid');if(!grid)return;const saved=pref(savedKey())||[];
 const cards=[...grid.querySelectorAll('article')];
 cards.sort((a,b)=>order=='pay'?b.dataset.pay-a.dataset.pay:order=='due'?a.dataset.due.localeCompare(b.dataset.due):b.dataset.id-a.dataset.id).forEach(c=>grid.append(c));
 cards.forEach(c=>c.classList.toggle('off',onlySaved&&!saved.includes(c.dataset.id)));
 let e=document.getElementById('empty');if(!e){e=document.createElement('p');e.id='empty';e.className='soft';grid.after(e)}
 e.textContent=cards.length&&cards.every(c=>c.hidden||c.classList.contains('off'))?'No matches. Try another category or clear your search.':''}
function steps(names,at){return `<ol class="steps">${names.map((n,i)=>`<li class="${i<=at?'on':''}">${n}</li>`).join('')}</ol>`}
function decorate(){
 const t=paint(),head=document.querySelector('header');
 if(head&&!head.querySelector('.theme'))head.querySelector('.bell').insertAdjacentHTML('beforebegin',`<button class="g theme" aria-label="Change theme">Theme: ${t}</button>`);
 if(!S.me?.consent||S.me.suspended)return;
 const saved=pref(savedKey())||[];
 document.querySelectorAll('article').forEach(c=>{
  const p=mine(c.dataset.id);if(!p||c.dataset.done)return;c.dataset.done=1;
  const own=p.owner==S.me.id,apps=S.apps.filter(a=>a.post==p.id),my=apps.find(a=>a.applicant==S.me.id);
  if(!own&&S.me.skills.includes(p.cat))c.querySelector('h3').insertAdjacentHTML('beforebegin','<p class="fit">Matches your skills</p>');
  if((own||my)&&p.status!='removed'){const ok=own?apps.some(a=>a.status=='accepted'):my.status=='accepted';
   c.querySelector('.by').insertAdjacentHTML('afterend',steps([own?'Posted':'Applied','Matched','Done'],apps.some(a=>(own||a.applicant==S.me.id)&&a.done_w&&a.done_p)?2:ok?1:0))}
  if(!own)c.querySelector('.top .pay').insertAdjacentHTML('afterend',`<button class="save" data-save="${p.id}" aria-pressed="${saved.includes(c.dataset.id)}">${saved.includes(c.dataset.id)?'Saved':'Save'}</button>`)});
 const filters=document.querySelector('.filters');
 if(filters&&!document.querySelector('.chips')){
  const open=S.posts.filter(p=>p.type==tab&&p.status=='open'&&!(p.due<today())),fit=open.filter(p=>p.owner!=S.me.id&&S.me.skills.includes(p.cat)).length;
  filters.insertAdjacentHTML('beforebegin',`<div class="welcome"><h2>Hi, ${esc(S.me.name.split(' ')[0])}</h2><p>${open.length} open now, ${fit} matching your skills.</p></div>`);
  filters.insertAdjacentHTML('afterend',`<div class="chips">${['',...CATS].map(c=>`<button class="g" data-pick="${c}" aria-pressed="${pick==c}">${c||'All'}</button>`).join('')}</div>
  <div class="tools"><select id="sort" aria-label="Sort"><option value="new">Newest</option><option value="pay">Highest pay</option><option value="due">Ending soon</option></select><button class="g" data-only aria-pressed="${onlySaved}">Saved only</button></div>`);
  document.getElementById('sort').value=order;document.getElementById('fc').value=pick;
  document.getElementById('fc').dispatchEvent(new Event('input',{bubbles:true}))}
 arrange()}
const drawBase=render;render=()=>{drawBase();decorate()};
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
 if(b.classList.contains('theme')){const n=themes[(themes.indexOf(pref('theme')||'auto')+1)%3];pref('theme',n);paint();b.textContent='Theme: '+n}
 else if('pick' in b.dataset){pick=b.dataset.pick;document.querySelectorAll('.chips button').forEach(x=>x.setAttribute('aria-pressed',x==b));const f=document.getElementById('fc');f.value=pick;f.dispatchEvent(new Event('input',{bubbles:true}))}
 else if('only' in b.dataset){onlySaved=!onlySaved;b.setAttribute('aria-pressed',onlySaved);arrange()}
 else if(b.dataset.save){let v=pref(savedKey())||[];const id=b.dataset.save,on=!v.includes(id);v=on?[...v,id]:v.filter(x=>x!=id);pref(savedKey(),v);b.textContent=on?'Saved':'Save';b.setAttribute('aria-pressed',on);arrange()}});
document.addEventListener('input',e=>{if(e.target.id=='sort')order=e.target.value;if(e.target.id=='fc')pick=e.target.value;if(['sort','q','fp','fc'].includes(e.target.id))arrange()});
render();

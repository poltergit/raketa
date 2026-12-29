// Completion, payment and code sign-in.
const CONTACT='michaelangelou.quinit@g.msuiit.edu.ph';
let pending='';
const finished=m=>m&&m.done_w&&m.done_p;
const oldRater=rater;
rater=(p,u)=>finished(S.apps.find(a=>a.post==p.id&&a.applicant==(p.owner==u?S.me.id:u)))?oldRater({...p,status:'taken'},u):'';
if(sb){
 act.signin=async email=>{if(!email.endsWith('@'+DOMAIN))throw Error('Use your @'+DOMAIN+' email.');need(await sb.auth.signInWithOtp({email}));pending=email;note='We emailed you a code.'};
 act.verify=async(x,token)=>{need(await sb.auth.verifyOtp({email:pending,token:token.trim(),type:'email'}));pending='';need(await sb.rpc('touch'))};
 sb.auth.getSession().then(r=>r.data.session&&sb.rpc('touch').then())}
act.step=async(key,what)=>{const [post,who]=key.split('|');
 if(sb)need(await sb.rpc('match_action',{p:+post,a:who,act:what}));
 else{const m=S.apps.find(a=>a.post==post&&a.applicant==who),w=mine(post).type=='raket'?who:mine(post).owner,iWork=w==S.me.id;
  if(what=='done')m[iWork?'done_w':'done_p']=true;else if(what=='other'){m.done_w=m.done_p=true;m.paid=true;if(!iWork)m.received=true}else m[what]=true}
 note='Updated.'};
async function upload(key,kind,file){const [post,who]=key.split('|');
 if(!/^image\/(png|jpeg|webp)$/.test(file.type)||file.size>2097152)throw Error('Use a PNG, JPG or WebP image under 2 MB.');
 const path=`${post}/${who}/${kind}`;
 if(sb){need(await sb.storage.from('pay').upload(path,file,{upsert:true,contentType:file.type}));need(await sb.rpc('match_file',{p:+post,a:who,kind,path}))}
 else S.apps.find(a=>a.post==post&&a.applicant==who)[kind]=path;
 note='Image uploaded.'}
function panel(p,m){
 const work=(p.type=='raket'?m.applicant:p.owner)==S.me.id,key=`${p.id}|${m.applicant}`,ew=p.method=='ewallet';
 const btn=(w,t)=>`<button data-do="step" data-id="${key}" data-who="${w}">${t}</button>`;
 const file=(kind,t)=>`<label>${t}<input type="file" accept="image/png,image/jpeg,image/webp" data-up="${kind}" data-key="${key}"></label>`;
 const view=(kind,t)=>m[kind]?`<button class="g" data-view="${esc(m[kind])}">${t}</button>`:'';
 const mineDone=work?m.done_w:m.done_p;
 return `<div class="match"><b>${esc(work?'You are the worker':'You are paying '+(m.name||''))}</b>
 <p>Work: ${finished(m)?'Done, confirmed by both':mineDone?'Waiting for the other side':'Not confirmed yet'}</p>${mineDone?'':btn('done','Confirm work is done')}
 <p>Payment (${ew?'e-wallet':'cash at meetup'}): ${m.received?'Received':m.paid?'Sent, waiting for the worker to confirm':'Not sent yet'}</p>
 ${ew&&work&&!m.received?file('qr','Upload your payment QR'):''}${ew&&!work?view('qr','View QR')+(m.paid?'':file('proof','Upload proof of payment')):''}${ew&&work?view('proof','View proof'):''}
 <div class="row">${!work&&!m.paid?btn('paid','I have paid'):''}${work&&m.paid&&!m.received?btn('received','I received the money'):''}${sb?'':btn('other','Demo: other side confirms')}</div>
 ${ew?'<p class="soft">Check your wallet app, not only a screenshot. Never share an OTP or MPIN.</p>':''}</div>`}
const before=render;
render=()=>{before();
 const form=document.getElementById('in');
 if(form&&pending&&!document.getElementById('code'))form.insertAdjacentHTML('afterend','<form id="code" data-k="verify"><label>Code from your email<input name="t" inputmode="numeric" autocomplete="one-time-code" required minlength="6" maxlength="10"></label><div class="row"><button>Verify code</button></div></form>');
 if(!S.me?.consent)return;
 document.querySelectorAll('article').forEach(c=>{const p=mine(c.dataset.id);if(!p||c.querySelector('.match'))return;
  S.apps.filter(a=>a.post==p.id&&a.status=='accepted'&&(p.owner==S.me.id||a.applicant==S.me.id)).forEach(m=>c.insertAdjacentHTML('beforeend',panel(p,m)))})};
document.addEventListener('change',e=>{const i=e.target;if(i.dataset.up&&i.files[0])run(()=>upload(i.dataset.key,i.dataset.up,i.files[0]))});
document.addEventListener('click',async e=>{const b=e.target.closest('[data-view]');if(!b)return;
 if(!sb){b.textContent='Demo: no image is stored';return}
 const r=await sb.storage.from('pay').createSignedUrl(b.dataset.view,60);
 if(r.data)b.outerHTML=`<img class="pic" alt="Payment image" src="${esc(r.data.signedUrl)}">`;else b.textContent='Could not open image'});
render();

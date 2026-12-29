// Interactive tour, colour themes and device data.
const SWATCHES={Raketa:'#3838d6',Forest:'#1f7a4d',Sunset:'#b8461b',Berry:'#a3246b',Ocean:'#0b6e8a',Graphite:'#40445a'};
// Darken any chosen colour until white text on it stays readable.
function readable(hex){let c=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
 const lum=()=>c.map(v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4}).reduce((t,v,i)=>t+v*[.2126,.7152,.0722][i],0);
 while(1.05/(lum()+.05)<4.6)c=c.map(v=>Math.floor(v*.93));
 return '#'+c.map(v=>v.toString(16).padStart(2,'0')).join('')}
function accent(){const raw=pref('accent');if(!/^#[0-9a-f]{6}$/i.test(raw||''))return;const a=readable(raw);
 let el=document.getElementById('accent');if(!el){el=document.createElement('style');el.id='accent';document.head.append(el)}
 const dark=`--blue:color-mix(in srgb,${a} 45%,white)`;
 el.textContent=`:root,:root[data-theme]{--brand:${a};--blue:${a};--tint:color-mix(in srgb,var(--blue) 13%,var(--card))}@media(prefers-color-scheme:dark){:root:not([data-theme=light]){${dark}}}:root[data-theme=dark]{${dark}}`}
const swatches=()=>`<div class="swatches">${Object.entries(SWATCHES).map(([n,c])=>`<button type="button" data-color="${c}" style="background:${c}" aria-label="${n}" title="${n}"></button>`).join('')}<label>Custom <input type="color" id="custom" value="${pref('accent')||'#3838d6'}"></label></div>`;
let slide=0,done=false,replay=false;
const TOUR=[
 ['Find a raket','Small paid tasks, each with its pay and deadline up front. Try applying.','Apply for this raket','Application sent with a short note.'],
 ['Get matched','The poster picks someone. Contact details stay hidden until then. Play the poster.','Accept the applicant','Matched. A private chat is now open.'],
 ['Agree on the details','Chat inside Raketa, and keep the thread for next time. Send a reply.','Send “I’m free on Friday”','Delivered. You can block or report anyone.'],
 ['Build your reputation','After the task is done, both sides rate each other. Give five stars.','Rate ★★★★★','Your badge: Worker ★ 5.0 (1)']];
function tour(){
 document.body.classList.remove('in');const [title,text,action,result]=TOUR[slide];
 document.getElementById('app').innerHTML=`<section class="onboard">${LOGO}<div class="dots" aria-label="Step ${slide+1} of ${TOUR.length}">${TOUR.map((x,i)=>`<i class="${i<=slide?'on':''}"></i>`).join('')}</div>
 <div class="slip pin"><h1>${title}</h1><p class="soft">${text}</p>
 <div class="demo"><span class="badge">Practice example</span><h3>Poster layout for an org event</h3><p class="pay">₱300</p>${done?`<p class="result" role="status">${result}</p>`:`<button data-tour="do">${action}</button>`}</div>
 <div class="row"><button data-tour="next" ${done?'':'class="g"'}>${slide==TOUR.length-1?(replay?'Finish':'Set up my profile'):'Next'}</button><button class="g" data-tour="skip">Skip tour</button></div></div></section>`}
function settings(){
 const two=document.querySelector('#account')?.parentElement;
 if(two&&!two.querySelector('.look'))two.insertAdjacentHTML('beforeend',`<section class="slip look"><h2>Appearance</h2><p class="soft">Pick your colour. It is saved on this device.</p>${swatches()}<div class="row"><button class="g" data-tour="replay">Replay the tour</button><button class="g" data-wipe>Clear device data</button></div><p class="soft">Clearing removes saved rakets and appearance choices from this device${sb?'. Your account stays.':', and resets the demo.'}</p></section>`);
 const step=document.querySelector('.onboard [data-next]')?.parentElement;
 if(step&&!step.querySelector('.swatches'))step.querySelector('.slip').insertAdjacentHTML('afterend',`<p class="soft">Make it yours</p>${swatches()}`)}
const earlier=render;
render=()=>{accent();if(S.me&&!S.me.suspended&&(replay||(!S.me.consent&&!pref('toured-'+S.me.id))))return tour();earlier();settings()};
function endTour(){pref('toured-'+S.me.id,true);replay=false;slide=0;done=false;render()}
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const t=b.dataset.tour;
 if(b.dataset.color){pref('accent',b.dataset.color);accent()}
 else if(t=='do'){done=true;tour()}
 else if(t=='next'){if(slide==TOUR.length-1)return endTour();slide++;done=false;tour()}
 else if(t=='skip')endTour();
 else if(t=='replay'){replay=true;slide=0;done=false;render()}
 else if('wipe' in b.dataset){if(!b.dataset.sure){b.dataset.sure=1;b.textContent='Tap again to clear';return}
  try{Object.keys(localStorage).filter(k=>k.startsWith('rk-')||(!sb&&k=='raketa2')).forEach(k=>localStorage.removeItem(k))}catch(x){}location.reload()}});
document.addEventListener('change',e=>{if(e.target.id=='custom'){pref('accent',e.target.value);accent()}});
render();

const $=id=>document.getElementById(id);
const all=selector=>[...document.querySelectorAll(selector)];
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
const small=matchMedia('(max-width:730px), (max-aspect-ratio:4/5) and (max-width:1024px)');
const still=matchMedia('(max-height:560px), (prefers-reduced-motion:reduce)');
const pages='https://rahul-gembali.github.io/';
const source='https://github.com/Rahul-Gembali/';
const icon=name=>'<svg aria-hidden="true"><use href="#'+name+'"/></svg>';
const work={
 ananta:{title:'Ananta Arcade',repo:'ananta-arcade',cta:'Play game',category:'Driving game',tech:'Three.js · WebGL · WebGPU',alt:'An orange car on a boulevard in Ananta City',summary:'A driving game set in an Indian-inspired city, with five road environments to explore.',story:[
 ['A city I wanted to drive through','I wanted a drive that felt familiar, with auto-rickshaws in traffic and Indian architecture along the route. Ananta City puts interpretations of Charminar and the Konark Sun Temple on the same boulevard.'],
 ['Finding the right feel','I used AI-assisted prototyping to iterate on steering, tyre grip and collision response. I kept returning to the transition from city streets to an open highway. The car, its damage and the trip distance all travel with you.'],
 ['Try it','Pick a car and leave the garage. Follow the signs to the Outer Ring Road or choose Grand Tour to drive from the coast to a snow pass.']]},
 kestrel:{title:'Kestrel',repo:'drone-fleet-simulator',cta:'Run simulation',category:'Mission planner',tech:'React · TypeScript · Three.js',alt:'Aerial map of a simulated flood response with drone routes and assigned sites',summary:'A flood-response simulator that reroutes a drone fleet when priorities, airspace or battery levels change.',story:[
 ['A 25-hour brief','For IGNITE, I worked on a simulation of four drones surveying a flooded area. I wanted judges to see why a route changed, which drone took over, and what the change cost.'],
 ['Making the decision visible','The planner compares a straightforward nearest-task approach with routes that account for sensor requirements, urgency, battery reserves and separation. Old routes fade behind new ones so a handoff is easy to spot.'],
 ['Try it','Open the Highwater scenario, raise a task’s priority and replan the fleet. Compare the new flight paths and mission scores. The 3D terrain is a later iteration of the original map.']]},
 campus:{title:'CampusQuiz',repo:'CampusQuiz-Next',cta:'Try demo',category:'Education',tech:'JavaScript · IndexedDB · Gemini / OpenRouter',alt:'CampusQuiz student sign-in and campus photograph',summary:'A student project exploring how faculty can create quizzes and students can review their progress.',story:[
 ['Two sides of a classroom','I designed separate paths for students and faculty. Students can take practice tests and revisit earlier attempts. Faculty can build question banks and review exams.'],
 ['Keeping setup small','I broke the optional AI setup into three choices, the provider, the API key and the model. The preview stores demo records in the browser and can be explored without connecting an AI account.'],
 ['Try it','Select Try demo to see the student experience, or Faculty and Open demo to explore the exam builder. This is an independent prototype. Use fictional data only.']]}
};
const archive=[
 ['f1','F1 Kinetic Scroll','Motion','f1-kinetic-scroll','I generated an assembled car and a second image with its parts separated vertically. I used video generation to connect them, split the transition into 96 frames and linked playback to scrolling on a canvas. The illusion of depth comes from that image sequence.'],
 ['zen','Zen Garden Snake','Games','zen-garden-snake','A snake carves a path through raked sand, collecting cherry blossoms. I used black lacquer, gold seams and the trail left by each turn to give a familiar game a different rhythm.'],
 ['owl','Tracking Owl','Motion','Tracking-Owl','I turned a stippled illustration into a cursor-tracking owl. The eyes sit behind a feather mask and make tiny movements between blinks. This experiment led me to try full-body tracking in Mecha Lab.'],
 ['chess','Minimal Chess','Games','minimal-chess','A board designed for two people sharing a phone. The pieces can rotate in place so each player has a comfortable view. Online multiplayer is experimental.'],
 ['night','The Night Junction','Games','Atmospheric-Game','A lantern-lit wagon ride through a forest. I explored how a small pool of moving light, animal reactions and hand-painted shapes can make a 2D scene feel deep.'],
 ['code','Secret Code','Tools','Secret-Code','One of my first interactive web tools. It turns text into Morse code and lets you see and hear the timing at different speeds.'],
 ['python','Python Roadmap','Tools','Python-Roadmap','A visual study guide I put together to map a path from Python basics to AI development. It organizes 28 chapters into six phases, with projects to try along the way.'],
 ['meridian','Meridian Wealth','Tools','Investment-Calculator','A calculator interface for comparing investment scenarios. I explored how to keep inputs, assumptions and results readable when switching between different calculators.'],
 ['portrait','Mecha Lab','Motion','strike-x105','The interactive model on this page. I started with a front-view reference, refined the side profiles and worked on how the eyes, head, shoulders, hips and feet move together. Try the full viewer to rotate the robot or inspect its geometry.']
];
const milestones=[
 {title:'IGNITE 2026',label:'Hackathon',stamp:'Certificate of Achievement',paper:'#ffc400',subtitle:'Kestrel · Drone fleet simulator',details:'My team reached the final evaluation at IGNITE with a flood-response simulator. I received a Certificate of Achievement for the project.',project:'kestrel'},
 {title:'Visakhapatnam City Police',label:'Internship',stamp:'On-site · 2026',paper:'#e9e8dc',subtitle:'Cyber Cell · One month',details:'Before starting college, I spent a month at the Cyber Cell in Yendada and the Commissioner’s Office. I helped visitors prepare written complaints and saw how the department handles requests from the public.'},
 {title:'Space settlement',label:'NSS',stamp:'School project',paper:'#9ebdff',subtitle:'National Space Society · Eighth grade',details:'In eighth grade, my team imagined a settlement in space near a Lagrange point. It was a theoretical group project and one of my earliest experiences turning a big idea into a proposal.'}
];
function menu(open){
 $('nav').classList.toggle('open',open);
 $('menu').setAttribute('aria-expanded',String(open))
}
$('menu').onclick=()=>menu(!$('nav').classList.contains('open'));
document.addEventListener('click',e=>{if(!e.target.closest('#menu'))menu(false)});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&$('nav').classList.contains('open')){menu(false);$('menu').focus()}});
const dialog=$('detail'),body=$('detailBody');
let lastFocus=null;
function show(title,contents,zoom=false){
 if(!dialog.open)lastFocus=document.activeElement;
 $('detailTitle').textContent=title;
 dialog.classList.toggle('lightbox',zoom);
 body.innerHTML=contents;
 if(!dialog.open){dialog.showModal();document.dispatchEvent(new CustomEvent('portfolio:dialog',{detail:true}))}
 dialog.scrollTop=0;
 $('dismiss').focus({preventScroll:true})
}
$('dismiss').onclick=()=>dialog.close();
dialog.onclick=e=>{if(e.target===dialog)dialog.close()};
dialog.onclose=()=>{
 body.replaceChildren();
 document.dispatchEvent(new CustomEvent('portfolio:dialog',{detail:false}));
 lastFocus?.focus({preventScroll:true})
};
function enlarge(title,image,alt,back){
 show(title,'<div class="lens"><img alt=""></div><div class="lensTools">'+(back?'<button id="back">Back</button>':'')+'<button id="out" aria-label="Zoom out">−</button><span id="percent" aria-live="polite"></span><button id="in" aria-label="Zoom in">+</button></div>',true);
 const lens=body.querySelector('.lens'),img=lens.firstChild;
 img.src=image;img.alt=alt;
 let level=1;
 function set(value){
   const x=(lens.scrollLeft+lens.clientWidth/2)/Math.max(1,lens.scrollWidth);
   const y=(lens.scrollTop+lens.clientHeight/2)/Math.max(1,lens.scrollHeight);
   level=Math.min(4,Math.max(1,value));lens.classList.toggle('expanded',level>1);
   lens.style.setProperty('--magnification',level*100+'%');
   lens.scrollLeft=x*lens.scrollWidth-lens.clientWidth/2;
   lens.scrollTop=y*lens.scrollHeight-lens.clientHeight/2;
   $('percent').textContent=Math.round(level*100)+'%';$('out').disabled=level===1;$('in').disabled=level===4
 }
 if(back)$('back').onclick=back;
 $('in').onclick=()=>set(level+.5);$('out').onclick=()=>set(level-.5);
 img.onclick=()=>set(level===1?2:1);
 set(1)
}
function projectLinks(repo,cta){
 return '<div class="actions"><a class="btn hot" href="'+pages+repo+'/" target="_blank" rel="noopener">'+cta+'</a><a class="btn outline" href="'+source+repo+'" target="_blank" rel="noopener">'+icon('git')+'Source</a></div>'
}
function imageButton(id,title){
 return '<button class="dialogImg" aria-label="Enlarge preview"><img src="assets/'+id+'.webp" alt="'+title+' preview"></button>'
}
let selected='ananta';
function caseStudy(id){
 const p=work[id];
 show(p.title,imageButton(id,p.title)+'<div class="prose"><span class="tag">'+p.tech+'</span>'+p.story.map(([heading,text])=>'<h3>'+heading+'</h3><p>'+text+'</p>').join('')+projectLinks(p.repo,p.cta)+'</div>');
 body.querySelector('.dialogImg').onclick=()=>enlarge(p.title,'assets/'+id+'.webp',p.alt,()=>caseStudy(id))
}
const choices=all('[data-feature]');
function selectProject(id){
 selected=id;
 const p=work[id],img=$('preview').querySelector('img');
 $('work').dataset.theme=id;
 choices.forEach(btn=>btn.setAttribute('aria-pressed',String(btn.dataset.feature===id)));
 img.src='assets/'+id+'.webp';img.alt=p.alt;
 $('projectName').textContent=p.title;$('summary').textContent=p.summary;
 $('visit').href=pages+p.repo+'/';$('visit').textContent=p.cta;
 if(!reduce.matches)$('feature').animate([{opacity:.42,transform:'translateY(9px)'},{opacity:1,transform:'translateY(0)'}],{duration:360,easing:'ease-out'})
}
choices.forEach((btn,i)=>{
 btn.onclick=()=>selectProject(btn.dataset.feature);
 btn.onkeydown=e=>{
   if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)){
    e.preventDefault();const next=choices[(i+(/Right|Down/.test(e.key)?1:2))%3];next.focus();next.click()
   }
 }
});
$('preview').onclick=()=>enlarge(work[selected].title,'assets/'+selected+'.webp',work[selected].alt);
$('study').onclick=()=>caseStudy(selected);
let filter='All',expanded=false;
function openProject([id,name,category,repo,text]){
 show(name,imageButton(id,name)+'<div class="prose"><span class="tag">'+category+'</span><p>'+text+'</p>'+projectLinks(repo,'Open project')+'</div>');
 body.querySelector('.dialogImg').onclick=()=>enlarge(name,'assets/'+id+'.webp',name,()=>openProject([id,name,category,repo,text]))
}
function renderArchive(){
 const visible=archive.filter(item=>filter==='All'||filter===item[2]);
 const list=filter==='All'&&!expanded?visible.slice(0,3):visible;
 $('projects').replaceChildren(...list.map(entry=>{
    const [id,title]=entry;
    const button=document.createElement('button');button.className='project';
    button.innerHTML='<span class="thumb '+id+'"><img src="assets/'+id+'.webp" alt="" loading="lazy"></span><span class="projectName"><strong>'+title+'</strong>'+icon('plus')+'</span>';
    button.onclick=()=>openProject(entry);
    return button
 }));
 $('moreArchive').hidden=filter!=='All';
 $('moreArchive').textContent=expanded?'Show fewer projects':'Show all projects';
 $('moreArchive').setAttribute('aria-expanded',String(expanded));
 all('[data-filter]').forEach(b=>b.setAttribute('aria-pressed',String(filter===b.dataset.filter)))
}
all('[data-filter]').forEach(b=>b.onclick=()=>{filter=b.dataset.filter;expanded=false;renderArchive()});
$('moreArchive').onclick=()=>{expanded=!expanded;renderArchive();if(!expanded)$('archive').scrollIntoView();else $('projects').children[3]?.focus({preventScroll:true})};
renderArchive();
function milestone(m){
 if(m.image){enlarge(m.title,m.image,m.stamp);return}
 show(m.title,'<div class="prose"><span class="tag">'+m.stamp+'</span><h3>'+m.subtitle+'</h3><p>'+m.details+'</p>'+(m.project?projectLinks(work[m.project].repo,'Explore Kestrel'):'')+'</div>')
}
const section=$('recognition'),deck=$('decks'),pagesNav=document.querySelector('.pages');
const cards=milestones.map((m,i)=>{
 const b=document.createElement('button');b.className='milestone';b.style.setProperty('--paper',m.paper);
 b.innerHTML=m.image?'<img loading="lazy" alt="'+m.title+'" src="'+m.image+'">':'<span class="stamp">'+m.label+'</span>'+icon('expand')+'<strong>'+m.title+'</strong><span class="stamp">'+m.stamp+'</span>';
 b.onclick=()=>milestone(m);deck.appendChild(b);
 const tab=document.createElement('button');tab.textContent=m.label;tab.setAttribute('aria-label','View '+m.label+' milestone');tab.onclick=()=>{
   if(still.matches)return milestone(m);
   const active=tab.getAttribute('aria-pressed')==='true';
   if(active||!document.querySelector('.gallery').getClientRects().length)return milestone(m);
   const span=section.offsetHeight-section.firstElementChild.offsetHeight;
   const goal=(small.matches?[.13,.5,.87]:[.19,.42,.82])[i];
   window.scrollTo({top:scrollY+section.getBoundingClientRect().top+span*goal,behavior:'smooth'})
 };
 pagesNav.appendChild(tab);return b
});
const clamp=x=>Math.max(0,Math.min(x,1));
function syncMilestones(){
 const rect=section.getBoundingClientRect();
 if(!still.matches&&(rect.bottom<0||rect.top>innerHeight)){cards.forEach(c=>c.inert=true);return}
 const progress=clamp(-rect.top/Math.max(1,rect.height-section.firstElementChild.offsetHeight));
 cards.forEach((card,i)=>{
   if(still.matches){card.removeAttribute('style');card.style.setProperty('--paper',milestones[i].paper);card.inert=false;return}
   const phone=small.matches;
   const start=(phone?[0,.32,.66]:[0,.22,.63])[i],end=(phone?[.34,.68,1]:[.59,.8,1])[i];
   const entry=clamp((progress-start)/(phone ? .075 : .13));
   const leave=clamp((progress-end+.105)/.105);
   const side=i===1?1:-1;
   const dist=phone?(1-entry)*43+leave*88:(innerWidth>1080?31:32)*entry+leave*42;
   const tilt=side*((1-entry)*42+leave*27);
   const y=phone?(1-entry)*-20+leave*15:(i===1?3:-3)+(1-entry)*8;
   const strength=entry*(1-leave);
   card.style.transform='translate(-50%,-50%) translate('+side*dist+'vw,'+y+'vh) perspective(900px) rotateY('+(-tilt)+'deg) scale('+(.5+.5*entry+.6*leave)+')';
   card.style.opacity=strength;card.style.zIndex=entry>.63?2:0;
   card.inert=strength<.52;
   card.style.pointerEvents=card.inert?'none':'auto';
   pagesNav.children[i].setAttribute('aria-pressed',String(strength>.73))
 })
}
let pending=false;
function schedule(){if(!pending){pending=true;requestAnimationFrame(()=>{pending=false;syncMilestones()})}}
addEventListener('scroll',schedule,{passive:true});addEventListener('resize',schedule);
still.addEventListener('change',schedule);syncMilestones();
let copyTimer;
$('copy').onclick=async()=>{
 try{await navigator.clipboard.writeText(document.querySelector('.email').textContent);$('feedback').textContent='Email copied'}
 catch{const range=document.createRange();range.selectNodeContents(document.querySelector('.email'));const sel=getSelection();sel.removeAllRanges();sel.addRange(range);$('feedback').textContent='Email selected for copying'}
 clearTimeout(copyTimer);copyTimer=setTimeout(()=>$('feedback').textContent='',2400)
};

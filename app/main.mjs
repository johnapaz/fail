import {createValidator,effectiveConfig,dashboard,filterRows,qualification,isActionable,canStart,isCommitted,trailheadSlots,commitmentReview,trailheadStatus,elapsed,stopped,mergeImport,safeUrl,availability,results,milestones,newId,now} from './domain.mjs';
import {openStore} from './store.mjs';
import {sampleRows,seedDemoProgress} from './fixtures.mjs';
import {fromCsv,toCsv} from './csv.mjs';

const app=document.querySelector('#app'), live=document.querySelector('#live');
const tabs=['dashboard','atlas','journal','settings'];
const assessment={qualified:'Qualified',credible_exception:'Credible route',undetermined:'Needs evidence',ineligible:'Not eligible'};
const names={pending:'Pending',rejected:'Rejected',accepted:'Accepted',unanswered:'Unanswered',withdrawn:'Withdrawn',formal:'Formal criteria',discretionary:'Discretionary',open:'Open',rolling:'Rolling',upcoming:'Upcoming',unverified:'Unverified',closed:'Closed',unreviewed:'Not yet reviewed',shortlisted:'Shortlisted',research:'Research further',deferred:'Deferred',replacement:'Replacement candidate',micro:'Micro',small:'Small',medium:'Medium',large:'Large',special:'Special project',inactive:'Not started',active:'Active',simplified:'Simplified',finished:'Finished',not_applicable:'Not applicable',met:'Met',unmet:'Not met',unknown:'Unknown',finalist:'Finalist',invitation:'Unexpected invitation',connection:'New connection',creative_work:'Creative work completed',lesson:'Lesson learned',other:'Other positive outcome',private:'Private',selected:'Selected for possible publication',draft:'Draft',ready:'Ready to consider for publication',published:'Already published elsewhere'};
const pageSize=()=>currentConfig().view==='carousel'?1:currentConfig().view==='list'?20:12;
const empty={schemaVersion:1,profile:{},config:{},opportunities:[],journal:[]};
let state=structuredClone(empty), repo, validate, current='dashboard', page=0, proposedImport=null, journalEditing='', storeFailure='', busy=false;
const defaultFilters=()=>({query:'',bucket:'actionable',category:'',availability:'',sort:'review',interest:'',effort:'',eligibility:''});
let filters=defaultFilters(), trailPage=0, overlayId='', overlayTab='research', fullId='', toolDialog='', trailMode='', returnFocus=null;
const demoRow=o=>o.id.startsWith('demo-');
const peerRows=o=>state.opportunities.filter(x=>demoRow(x)===demoRow(o));
const realRows=()=>state.opportunities.filter(o=>!demoRow(o));
const glyphs={bookmark:'<path d="M6 3h12v18l-6-4-6 4z"/>',shortlist:'<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1 6.2-5.5-2.9-5.5 2.9 1-6.2L3 9.6l6.2-.9z"/>',plus:'<path d="M12 5v14M5 12h14"/>',filter:'<path d="M3 6h18M6 12h12M10 18h4"/>',close:'<path d="m6 6 12 12M18 6 6 18"/>',clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',check:'<path d="m5 12 4 4 10-10"/>',calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18"/>',arrow:'<path d="M5 12h14m-6-6 6 6-6 6"/>'};
const ico=name=>'<svg class="ui-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(glyphs[name]||'')+'</svg>';
function iconButton(action,label,icon,pressed){return '<button type="button" class="icon-button" data-action="'+action+'" aria-label="'+e(label)+'" title="'+e(label)+'"'+(pressed===undefined?'':' aria-pressed="'+Boolean(pressed)+'"')+'>'+ico(icon)+'</button>';}
const drafts=new Map(), formDrafts=new Map(), saveIds=new Map(), pending=new Set();

const e=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const val=o=>e(o??'');
const pretty=v=>names[v]??v;
const selected=(a,b)=>a===b?' selected':'';
const opts=(values,value)=>values.map(v=>'<option value="'+e(v)+'"'+selected(v,value)+'>'+e(pretty(v))+'</option>').join('');
const custom=(options,value)=>Object.entries(options).map(([k,l])=>'<option value="'+e(k)+'"'+selected(k,value)+'>'+e(l)+'</option>').join('');
const checked=b=>b?' checked':'';
const date=v=>v?e(v):'Not specified';
function themeFor(category){
  const v=category.toLowerCase();
  if(/space|science|explor|adventure|research/.test(v))return 1;
  if(/fund|entrepren|grant|founder/.test(v))return 2;
  if(/partner|access|mentor|product/.test(v))return 6;
  if(/creative|\bart\b|\barts\b|film|literary/.test(v))return 3;
  if(/civic|community|public service/.test(v))return 4;
  if(/educat|career|teach|sport/.test(v))return 5;
  if(/moonshot|wildcard/.test(v))return 7;
  return 0;
}
const tone=category=>'tone'+themeFor(category);
const artShapes=[
  '<path d="M0 0h52L36 100H0zm240 0h-52l16 100h36z" fill="currentColor" opacity=".85"/><path d="M52 0h136l-39 94H91z" fill="#fff6db" opacity=".65"/><rect x="113" y="26" width="14" height="29" rx="7" fill="currentColor"/><path d="M108 43v5a12 12 0 0 0 24 0v-5m-12 17v26m-15 0h30" stroke="currentColor" stroke-width="3" fill="none"/>',
  '<circle cx="120" cy="49" r="35" fill="#fff5dc" opacity=".8"/><circle cx="120" cy="49" r="22" fill="currentColor" opacity=".72"/><ellipse cx="120" cy="49" rx="65" ry="14" transform="rotate(-25 120 49)" fill="none" stroke="currentColor" stroke-width="2"/><path d="M35 24v16m-8-8h16m151 37v14m-7-7h14M180 12v10m-5-5h10" stroke="currentColor" stroke-width="2"/>',
  '<circle cx="120" cy="50" r="42" fill="#f6ecd1"/><path d="M120 10l9 22 24-10-10 24 24 9-24 9 10 24-24-10-9 22-9-22-24 10 10-24-24-9 24-9-10-24 24 10z" fill="currentColor" opacity=".85"/><circle cx="120" cy="54" r="13" fill="#f5db83"/><path d="M120 44v20m5-17h-7a4 4 0 0 0 0 8h4a4 4 0 0 1 0 8h-7" fill="none" stroke="currentColor" stroke-width="2"/>',
  '<path d="M61 17h89v67H61z" fill="#fff5e0" transform="rotate(-9 105 50)"/><path d="M79 21h89v67H79z" fill="#fff9ea" stroke="currentColor" stroke-width="2"/><path d="M96 38h54M96 49h42M96 60h36M96 71h24" stroke="currentColor" stroke-width="2"/><path d="M142 72l41-44 7 7-41 44-12 4z" fill="currentColor"/>',
  '<path d="M54 44l66-30 66 30zM63 81h114v8H63z" fill="currentColor"/><path d="M80 47v33m26-33v33m28-33v33m26-33v33" stroke="currentColor" stroke-width="12"/><circle cx="120" cy="33" r="6" fill="#fff5d6"/>',
  '<path d="M120 32Q91 15 57 25v49q36-10 63 12 27-22 63-12V25q-34-10-63 7z" fill="#fff8e6" stroke="currentColor" stroke-width="2"/><path d="M120 32v54M70 38l34 7M70 49l34 7m32-11 34-7m-34 18 34-7" stroke="currentColor" stroke-width="2"/>',
  '<circle cx="101" cy="48" r="25" fill="none" stroke="currentColor" stroke-width="9"/><circle cx="139" cy="48" r="25" fill="none" stroke="currentColor" stroke-width="9"/><path d="M112 15h16m-8-8v16m-64 49h15m-7-7v14m116-52h16m-8-8v16" stroke="currentColor" stroke-width="2"/>',
  '<path d="M120 11l11 27 29-11-11 29 27 11-29 7 2 22-29-14-29 14 2-22-29-7 27-11-11-29 29 11z" fill="#fff4d5"/><path d="M120 22l6 21 21-7-7 21 21 7-21 6 7 21-21-7-6 21-6-21-21 7 7-21-21-6 21-7-7-21 21 7z" fill="currentColor" opacity=".85"/>'
];
function categoryArt(category){return '<svg class="category-art" viewBox="0 0 240 100" aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg"><circle cx="120" cy="50" r="47" fill="#fff8e5" opacity=".33"/>'+artShapes[themeFor(category)]+'</svg>';}

const heading=(k,t,d)=>'<p class="eyebrow">'+e(k)+'</p><h1>'+e(t)+'</h1><p class="lede">'+e(d)+'</p>';
const byId=id=>state.opportunities.find(o=>o.id===id);
const currentConfig=()=>effectiveConfig(state.config);
const usable=o=>isActionable(o,currentConfig().threshold);
const dateValue=name=>name.trim();
const textField=(name,max=4000)=>'<input name="'+name+'" maxlength="'+max+'">';
const refreshDraftKey=id=>'fail.feedback.draft.'+id;
const localFormKey=(kind,id)=>'fail.form.draft.'+kind+':'+id;
function draftKey(form){
  if(!form)return '';
  if(['prepare','criterion','criterion-edit','qualification','outcome','achievement','replacement','extend','edit-opportunity','quick-reflection'].includes(form.dataset.form))return localFormKey(form.dataset.form,(form.closest('[data-id]')?.dataset.id??'')+ (form.dataset.criterion?':'+form.dataset.criterion:''));
  if(form.dataset.form==='new-opportunity')return localFormKey('new-opportunity','new');
  if(form.dataset.form==='journal'&&journalEditing)return localFormKey('journal',journalEditing);
  return '';
}
function saveFormDraft(form){
  const key=draftKey(form);if(!key)return;
  const values=Object.fromEntries(new FormData(form));
  formDrafts.set(key,values);
  try{localStorage.setItem(key,JSON.stringify(values));}catch{}
}
function restoreFormDraft(form){
  const key=draftKey(form);if(!key)return;
  let values=formDrafts.get(key);
  try{values??=JSON.parse(localStorage.getItem(key)??'null');}catch{}
  if(!values)return;
  for(const el of form.elements){
    if(!(el instanceof HTMLElement)||!el.name||el.readOnly)continue;
    if(el.type==='checkbox'){el.checked=Object.hasOwn(values,el.name);continue;}
    if(typeof values[el.name]==='string'&&el.type!=='file')el.value=values[el.name];
  }
}
function clearFormDraft(key){
  if(!key)return;
  formDrafts.delete(key);
  try{localStorage.removeItem(key);}catch{}
}
function resetOverlayDrafts(){
  drafts.clear();formDrafts.clear();
  try{for(const key of Object.keys(localStorage))if(key.startsWith('fail.feedback.draft.')||key.startsWith('fail.form.draft.'))localStorage.removeItem(key);}catch{}
}
const statusArea=o=>document.querySelector('.opportunity-workspace[data-id="'+CSS.escape(o.id)+'"] [data-save-status]');
const dynamicLink=(u,label)=>safeUrl(u)?'<a href="'+e(safeUrl(u))+'" target="_blank" rel="noopener noreferrer">'+e(label)+' <span aria-label="(opens another site)">↗</span></a>':'';
const dateLocal=()=>new Intl.DateTimeFormat('sv-SE').format(new Date());
function ui(message){live.textContent=''; requestAnimationFrame(()=>{live.textContent=message;});}
function saveNotice(o,message){const t=statusArea(o); if(t)t.textContent=message;}
function transient(message){const el=document.querySelector('#opportunity-dialog [data-overlay-status]')??document.querySelector('#screen-status');if(el)el.textContent=message;ui(message);}
function formatTime(s){const h=Math.floor(s/3600),m=Math.floor(s%3600/60),sec=s%60;return h?h+' h '+m+' min':m+' min '+sec+' sec';}
function cleanNumber(v,fallback){const n=Number(v);return Number.isInteger(n)&&n>0?n:fallback;}
function readLines(s){return String(s||'').split('\n').map(x=>x.trim()).filter(Boolean).slice(0,30);}
function duration(o){
  const c=currentConfig(),p=o.preparation??{};
  return p.budgetMinutes??c.budgets[p.effort??'small']??null;
}
function route(tab){
  if(location.hash==='#'+tab){render();return;}
  location.hash='#'+tab;
}
function routeRead(){
  const hash=location.hash.slice(1);
  if(hash.startsWith('opportunity/')){try{fullId=decodeURIComponent(hash.slice(12));}catch{fullId='';}current='opportunity';}else if(tabs.includes(hash)){current=hash;fullId='';}
}
function render(){
  hideBoardTip();
  routeRead();
  const c=currentConfig();
  document.documentElement.dataset.theme=c.theme;
  for(const a of document.querySelectorAll('[data-tab]')){
    if(a.dataset.tab===current)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');
  }
  app.innerHTML=(storeFailure?'<div class="alert" role="alert">'+e(storeFailure)+'</div>':'')+
  '<p id="screen-status" class="small" aria-live="polite"></p>'+
  ({dashboard:renderDashboard,atlas:renderAtlas,journal:renderJournal,settings:renderSettings,opportunity:renderStandalone}[current]());
  if(current==='atlas') renderRows();
  if(current==='journal')restoreFormDraft(document.querySelector('form[data-form="journal"]'));
  if(current==='opportunity')activateWorkspace(app.querySelector('.opportunity-workspace'));
  if(overlayId||toolDialog)showOverlay();
  updateClocks();
}
const trailLabels={committed:'Planned',preparing:'Preparing',pending:'Sent',accepted:'Accepted',rejected:'Rejected',unanswered:'Unanswered',withdrawn:'Withdrawn',replaced:'Replaced',deferred:'Deferred'};
const trailMarks={committed:'',preparing:'…',pending:'→',accepted:'✓',rejected:'×',unanswered:'?',withdrawn:'–',replaced:'↺',deferred:'Ⅱ'};
function trailRows(){
  const real=realRows(),demo=state.opportunities.filter(demoRow);
  const mode=trailMode||(real.length?'real':demo.length?'demo':'real');
  return {mode,rows:mode==='demo'?demo:real,hasDemo:demo.length>0};
}
function renderTrail(c){
  const {mode,rows,hasDemo}=trailRows(),d=dashboard(rows,c),slots=trailheadSlots(rows),bySlot=new Map(slots.map(x=>[x.slot,x.opportunity]));
  const total=Math.max(c.rejectionTarget,slots.at(-1)?.slot??0),pages=Math.max(1,Math.ceil(total/100));
  trailPage=Math.min(Math.max(0,trailPage),pages-1);
  const start=trailPage*100+1,end=Math.min(total,start+99);
  const tiles=Array.from({length:end-start+1},(_,i)=>{
    const slot=start+i,o=bySlot.get(slot);
    if(!o)return '<span class="trail-slot empty" aria-hidden="true"><span>'+slot+'</span></span>';
    const status=trailheadStatus(o),label='Challenge '+slot+': '+o.title+' · '+trailLabels[status];
    return '<button type="button" class="trail-slot status-'+status+'" data-action="open-row" data-target="'+e(o.id)+'" aria-label="'+e(label)+'"><span class="slot-number">'+slot+'</span><span class="slot-mark" aria-hidden="true">'+e(trailMarks[status])+'</span></button>';
  }).join('');
  const legend='<span><i class="empty-key"></i> Not planned</span>'+Object.entries(trailLabels).map(([k,v])=>'<span><i class="status-'+k+'">'+e(trailMarks[k])+'</i>'+e(v)+'</span>').join('');
  return '<section class="trail-board"><div class="trail-heading"><div><h2>My asks</h2><p class="muted">Every ask is a step outside your comfort zone.</p></div><div class="trail-count"><strong>'+d.attempts+' / '+c.rejectionTarget+'</strong><span>asks sent</span></div></div>'+
  (hasDemo?'<div class="board-switch"><button data-action="board-mode" data-value="real" aria-pressed="'+(mode==='real')+'">My challenge</button><button data-action="board-mode" data-value="demo" aria-pressed="'+(mode==='demo')+'">Demo only</button></div>':'')+
  (mode==='demo'?'<p class="small muted">Synthetic examples · separate from your real progress.</p>':'')+
  '<div class="trail-grid" role="group" aria-label="Challenge slots '+start+' through '+end+'">'+tiles+'</div>'+
  (pages>1?'<div class="pagination"><button data-action="trail-previous" '+(trailPage===0?'disabled':'')+'>Previous</button><span>'+start+'–'+end+' of '+total+'</span><button data-action="trail-next" '+(trailPage+1===pages?'disabled':'')+'>Next</button></div>':'')+
  '<div class="trail-key">'+legend+'</div>'+
  '<p class="trail-note">'+d.committed+' planned · '+d.attempts+' sent · '+d.accepted+' accepted · '+d.rejected+' rejected · '+d.pending+' awaiting response</p></section>';
}
function renderDashboard(){
  const c=currentConfig(), rows=trailRows().rows, d=dashboard(rows,c);
  const queued=trailheadSlots(rows).map(x=>x.opportunity).filter(o=>trailheadStatus(o)==='committed');
  const reflections=state.journal.filter(j=>Boolean(j.opportunityId?.startsWith('demo-'))===(trailRows().mode==='demo'));
  const active=[...d.active].sort((a,b)=>(a.preparation.personalCutoff||'9999').localeCompare(b.preparation.personalCutoff||'9999'));
  const upcoming=[...rows].filter(o=>!o.submission&&(o.preparation?.personalCutoff||'')>=dateLocal()).sort((a,b)=>a.preparation.personalCutoff.localeCompare(b.preparation.personalCutoff)).slice(0,3);
  
  return '<div class="hero"><section class="panel warm"><div class="hero-copy">'+heading('My challenge',c.title,'Put yourself out there, one ask at a time.')+'</div>'+
    '<div class="actions"><button class="primary" data-action="to-atlas">Find an ask</button><button data-action="surprise">Surprise me</button></div></section>'+
    '</div>'+renderTrail(c)+
    (d.achievements.length?'<section class="panel"><h2>Other wins</h2>':'<section hidden>')+
    (d.achievements.length?'<ul class="plain">'+d.achievements.slice(-5).reverse().map(a=>'<li>'+e(pretty(a.type))+': '+e(a.label)+'</li>').join('')+'</ul>':'')+'</section>'+
    '<div class="grid"><section class="panel"><h2>Next small steps</h2><p class="muted small">Your weekly rhythm: '+c.weeklyCadence+' '+(c.weeklyCadence===1?'ask':'asks')+'.</p>'+
    (active.length?'<h3>In preparation</h3><ul class="plain">'+active.slice(0,5).map(o=>'<li><button class="subtle" data-action="open-row" data-target="'+e(o.id)+'" data-panel-target="preparation">'+e(o.title)+'</button><p class="small">'+e(o.firstAction||o.preparation?.minimum||'Decide the smallest viable ask.')+'</p></li>').join('')+'</ul>':'<p>No active preparation. Your time is still yours.</p>')+
    (queued.length?'<h3>Planned, ready when you are</h3><ul class="plain">'+queued.slice(0,3).map(o=>'<li><button class="subtle" data-action="open-row" data-target="'+e(o.id)+'" data-panel-target="preparation">'+e(o.title)+'</button><p class="small">'+e(o.firstAction||o.preparation?.minimum||'Choose a small first step.')+'</p></li>').join('')+'</ul>':'')+
    (upcoming.length?'<h3>Personal cutoffs</h3><ul>'+upcoming.map(o=>'<li>'+e(o.title)+' · '+date(o.preparation.personalCutoff)+'</li>').join('')+'</ul>':'')+'</section>'+
    '<section class="panel"><h2>Recent reflections</h2>'+
    (reflections.length?'<ul class="plain">'+[...reflections].sort((a,b)=>(b.updatedAt||b.createdAt).localeCompare(a.updatedAt||a.createdAt)).slice(0,3).map(j=>'<li><button class="subtle" data-action="open-journal" data-target="'+e(j.id)+'">'+e(j.title)+'</button></li>').join('')+'</ul>':'<p>Capture what you learned whenever you want. Entries stay private.</p>')+
    '<button data-action="new-journal">Write a reflection</button></section></div>'+
    (!state.opportunities.length?'<section class="panel"><h2>Start with your work, or a demo</h2><p>Enter one real ask, import your private Atlas export, or load synthetic opportunities to explore.</p><div class="actions"><button data-action="to-atlas">Add an opportunity</button><button data-action="to-settings">Import or try synthetic data</button></div></section>':'');
}
function densityControls(){
  const c=currentConfig(),v=c.view;
  const control=(action,label,choices,active)=>'<div class="density-control" role="group" aria-label="'+label+'">'+choices.map(([key,name])=>'<button type="button" data-action="'+action+'" data-value="'+key+'" aria-pressed="'+(active===key)+'">'+name+'</button>').join('')+'</div>';
  return control('atlas-view','Browse mode',[['cards','Grid'],['list','List'],['carousel','Carousel']],v)+
    (v==='cards'?control('card-size','Card size',[['small','S'],['medium','M'],['large','L']],c.cardSize)+'<label class="grid-choice"><span class="sr">Grid columns</span><select data-layout="columns" aria-label="Grid columns">'+custom({'0':'Auto columns',2:'2 columns',3:'3 columns',4:'4 columns',5:'5 columns'},String(c.gridColumns??0))+'</select></label>':'');
}
function atlasClass(){
  const c=currentConfig();return 'cards mode-'+c.view+(c.view==='cards'?' size-'+c.cardSize+(c.gridColumns?' columns-'+c.gridColumns:''):'');
}
function filterFields(){
  const cats=[...new Set([...currentConfig().categories,...state.opportunities.map(o=>o.category)])].sort();
  const field=(name,label,choices)=>'<label>'+label+'<select data-filter="'+name+'">'+custom(choices,filters[name])+'</select></label>';
  return '<div class="form-grid">'+
  field('bucket','Show',{actionable:'Ready',all:'All opportunities',research:'Research & closed',committed:'Planned',shortlist:'Shortlisted',bookmarked:'Bookmarked',preparation:'In preparation',submissions:'Sent',history:'Replaced'})+
  '<label>Category<select data-filter="category"><option value="">All categories</option>'+opts(cats,filters.category)+'</select></label>'+
  '<label>Availability<select data-filter="availability"><option value="">All availability</option>'+opts(availability,filters.availability)+'</select></label>'+
  field('interest','Interest',{'':'Any rating',1:'1',2:'2',3:'3',4:'4',5:'5',unrated:'Not yet rated'})+
  field('effort','Effort',{'':'Any effort',micro:'Micro',small:'Small',medium:'Medium',large:'Large',special:'Special project'})+
  field('eligibility','Eligibility',{'':'Any assessment',qualified:'Qualified',credible_exception:'Credible route',undetermined:'Needs evidence',ineligible:'Not eligible'})+'</div>';
}
function renderAtlas(){
  return '<section class="atlas-intro compact-intro"><div><h1>Opportunity Atlas</h1><p class="lede">Find something worth asking for.</p></div><button class="subtle surprise-button" data-action="surprise">✳ Surprise me</button></section>'+
  '<div class="atlas-toolbar"><label class="search-control"><span class="sr">Search</span><input id="query" type="search" placeholder="Find an opportunity…" autocomplete="off" value="'+val(filters.query)+'"></label>'+
  iconButton('filters','Filters','filter')+
  '<label class="sort-control"><span class="sr">Sort</span><select data-filter="sort" aria-label="Sort">'+custom({review:'Original order',deadline:'Earliest cutoff',interest:'Highest interest',title:'Title'},filters.sort)+'</select></label>'+
  densityControls()+iconButton('add-opportunity','Add opportunity','plus')+'</div>'+
  '<div id="atlas-filter-summary" class="filter-summary">'+filterSummary()+'</div>'+
  '<div id="atlas-results" class="'+atlasClass()+'"></div><div id="pager" class="pagination"></div>';
}
function filterSummary(){
  const keys=['bucket','category','availability','interest','effort','eligibility'];
  const labels={bucket:'Show',category:'Category',availability:'Availability',interest:'Interest',effort:'Effort',eligibility:'Eligibility'};
  const active=keys.filter(k=>filters[k]&&!(k==='bucket'&&filters[k]==='all'));
  return active.map(k=>'<button class="filter-chip" data-action="clear-filter" data-value="'+k+'">'+e(labels[k])+': '+e(pretty(filters[k]))+' ×</button>').join('')+(active.length?'<button class="subtle" data-action="reset-filters">Clear all</button>':'');
}
function newOpportunityForm(){
  return '<form data-form="new-opportunity" class="form-grid content-section">'+
  '<label class="full">Opportunity title<input name="title" maxlength="240" required></label>'+
  '<label class="full">What would you ask for?<textarea name="ask" maxlength="12000" required></textarea></label>'+
  '<label class="full">What would a yes mean? (optional)<textarea name="outcome" maxlength="12000"></textarea></label>'+
  '<details class="full"><summary>Optional details</summary><div class="form-grid"><label>Organization or recipient<input name="organization" maxlength="240"></label><label>Category<input name="category" maxlength="240"></label><label>Availability<select name="availability">'+opts(availability,'unverified')+'</select></label><label>Application deadline<input name="deadline" type="date"></label><label class="full">Official link<input name="applicationUrl" type="url" placeholder="https://…"></label></div></details>'+
  '<button class="primary" type="submit">Add opportunity</button></form>';
}
function visibleRows(){return filterRows(state.opportunities,{...filters,threshold:currentConfig().threshold});}
function renderRows(){
  const out=document.querySelector('#atlas-results'),pager=document.querySelector('#pager');if(!out||!pager)return;
  const all=visibleRows(),size=pageSize();
  page=Math.min(Math.max(0,page),Math.max(0,Math.ceil(all.length/size)-1));
  const shown=all.slice(page*size,page*size+size);
  const slots=new Map([...trailheadSlots(realRows()),...trailheadSlots(state.opportunities.filter(demoRow))].map(x=>[x.opportunity.id,x.slot]));
  out.className=atlasClass();out.innerHTML=shown.map(o=>card(o,slots.get(o.id))).join('')||'<p class="panel">No matches. Try clearing filters.</p>';
  pager.innerHTML=all.length?'<button data-action="previous" '+(page===0?'disabled':'')+' aria-label="Previous opportunities">← Previous</button><span class="small" role="status">'+(page*size+1)+'–'+(page*size+shown.length)+' of '+all.length+'</span><button data-action="next" '+((page+1)*size>=all.length?'disabled':'')+' aria-label="Next opportunities">Next →</button>':'';
  const summary=document.querySelector('#atlas-filter-summary');if(summary)summary.innerHTML=filterSummary();
}
function card(o,knownSlot){
  const q=qualification(o,currentConfig().threshold), rating=o.review?.interest, committed=isCommitted(o), slot=committed?(knownSlot??trailheadSlots(peerRows(o)).find(x=>x.opportunity.id===o.id)?.slot):null;
  return '<article class="card discovery-card" data-id="'+e(o.id)+'"><header class="opportunity-cover '+tone(o.category)+'">'+
  '<div class="cover-top"><span class="category-label">'+e(o.category)+'</span><div class="card-icons">'+iconButton('bookmark','Bookmark','bookmark',o.review?.bookmarked??false)+iconButton('shortlist','Shortlist','shortlist',o.review?.disposition==='shortlisted')+'</div></div>'+
  categoryArt(o.category)+'<h2><button type="button" class="card-open" data-action="open-row" data-target="'+e(o.id)+'">'+e(o.title)+'</button></h2><p class="organization">'+(demoRow(o)?'Demo · ':'')+e(o.organization)+'</p></header>'+
  '<div class="card-body"><p class="ask-copy">'+e(o.ask)+'</p><p class="yes-copy">'+e(o.outcome)+'</p>'+
  '<div class="opportunity-facts"><span title="Preparation time">'+ico('clock')+e(duration(o)?duration(o)+'m':'Set time')+'</span><span title="Eligibility">'+ico('check')+e(assessment[q.status])+'</span><span title="Availability">'+ico('calendar')+e(o.deadline||pretty(o.availability))+'</span></div>'+
  '<div class="card-meta"><span data-rating-caption>'+(rating?'Interest '+e(rating)+'/5':'Unrated')+'</span>'+(committed?'<span class="status-label status-'+trailheadStatus(o)+'">#'+slot+' · '+e(trailLabels[trailheadStatus(o)])+'</span>':'')+'</div></div></article>';
}
function syncRating(row,value){
  const labels=['Not for me','Low interest','Curious','Interested','Excited'];
  for(const b of row.querySelectorAll('[data-action="rate-interest"]'))b.setAttribute('aria-pressed',String(Number(b.dataset.value)===value));
  const caption=row.querySelector('[data-rating-caption]');if(caption)caption.textContent=value?'Interest '+value+'/5':'Unrated';
  for(const el of document.querySelectorAll('article.card[data-id="'+CSS.escape(row.dataset.id)+'"] [data-rating-caption]'))el.textContent=value?'Interest '+value+'/5':'Unrated';
  const dropdown=row.querySelector('[data-review="interest"]');if(dropdown)dropdown.value=value?String(value):'';
}
function draftFor(o){
  if(drafts.has(o.id))return drafts.get(o.id).value;
  try {const s=localStorage.getItem(refreshDraftKey(o.id));if(s!==null)return s;}catch{}
  return o.review?.feedback??'';
}
function canRelease(o){
  return Boolean((o.review?.committedAt||o.review?.challengeSlot)&&!o.submission&&!o.history?.length&&!o.preparation?.elapsedSeconds&&!o.preparation?.runningSince&&!['active','simplified','deferred','finished'].includes(o.preparation?.status));
}
function detail(o){
  const q=qualification(o,currentConfig().threshold), elig=o.review?.eligibility??o.eligibility, p=o.preparation??{};
  const k=o.review??{}, s=o.submission??null;
  const facts={Ask:o.ask,'A yes means':o.outcome,'Why it fits':o.why,Description:o.description,Location:o.location,Mode:o.mode,Requirements:o.requirements,Cost:o.cost,Commitment:o.commitment,
    'Starting idea':o.idea,'First step':o.firstAction,Authorship:o.authorship,'Verified on':o.verifiedAt};
  const essential=['Cost','Commitment','Location','Mode','Requirements','Authorship'];
  const factRows=Object.entries(facts).filter(([label,v])=>v&&essential.includes(label)).map(([label,v])=>'<dt>'+e(label)+'</dt><dd>'+e(v)+'</dd>').join('');
  const extendedFacts=Object.entries(facts).filter(([label,v])=>v&&!essential.includes(label)&&!['Ask','A yes means','Why it fits'].includes(label)).map(([label,v])=>'<dt>'+e(label)+'</dt><dd>'+e(v)+'</dd>').join('');
  const sourceRows=(o.sources??[]).map(x=>'<li>'+dynamicLink(x.url,x.label||x.url)+(x.verifiedAt?' · '+e(x.verifiedAt):'')+(x.note?'<p class="small">'+e(x.note)+'</p>':'')+'</li>').join('');
  const criterionRows=(elig?.criteria??[]).map(c=>'<form data-form="criterion-edit" data-criterion="'+e(c.id)+'" class="form-grid">'+
    '<p class="full"><strong>'+e(c.label)+'</strong> · '+(c.required?'Mandatory':'Other')+'</p>'+
    '<label>Status<select name="status">'+opts(['unknown','met','unmet',...(c.required?[]:['not_applicable'])],c.status)+'</select></label>'+
    '<label>Evidence<input name="evidence" maxlength="2000" value="'+val(c.evidence)+'"></label>'+
    (c.sourceUrl?'<p class="small full">'+dynamicLink(c.sourceUrl,'Criterion source')+'</p>':'')+
    '<button type="submit">Save criterion</button></form>').join('');
  const ratingOptions=v=>'<option value="">Not rated</option>'+opts(['1','2','3','4','5'],String(v??''));
  const panel=(id,title,note='')=>'<details class="detail-panel" data-panel="'+id+'" name="opportunity-'+e(o.id)+'"><summary><span>'+title+'</span>'+(note?'<small>'+e(note)+'</small>':'')+'</summary><section class="content-section">';
  const close='</section></details>';
  return panel('research','Research & fit',o.verifiedAt?'Verified '+o.verifiedAt:'Sources, requirements and fit')+'<p class="overview-ask">'+e(o.ask)+'</p><p class="overview-outcome"><strong>If it works:</strong> '+e(o.outcome)+'</p>'+(o.why?'<p class="muted">'+e(o.why)+'</p>':'')+(factRows?'<dl>'+factRows+'</dl>':'')+
    (o.applicationUrl?'<p>'+dynamicLink(o.applicationUrl,'Official application or contact route')+'</p>':'')+
    ((sourceRows||extendedFacts)?'<details data-subpanel="sources"><summary>Research notes & sources</summary>'+(extendedFacts?'<dl>'+extendedFacts+'</dl>':'')+(sourceRows?'<ul aria-label="Research sources" class="plain">'+sourceRows+'</ul>':'')+'</details>':'')+
    close+panel('feedback','Your review','Interest, stretch and feedback')+
    '<div class="form-grid"><label>Interest (optional)<select data-review="interest">'+ratingOptions(k.interest)+'</select></label><label>Personal stretch (optional)<select data-review="stretch">'+ratingOptions(k.stretch)+'</select></label>'+
    '<label class="full">Notes or feedback (optional)<textarea data-feedback maxlength="12000">'+e(draftFor(o))+'</textarea></label></div>'+
    '<p class="small" data-save-status>'+((draftFor(o)!==(k.feedback??''))?'Local draft recovered. Type or press Save feedback.':'Feedback saves on this card only.')+'</p><button data-action="save-feedback">Save feedback</button>'+
    close+panel('qualification','Qualification',assessment[q.status])+'<p><strong>'+e(assessment[q.status])+'</strong> · '+e(q.reason)+(q.percent!==null?' ('+Math.floor(q.percent)+'%)':'')+'</p>'+
    '<p class="small">A missing mandatory criterion cannot be waived with an overall score. This evaluates recorded evidence, not a prediction of acceptance.</p>'+
    (elig?.criteria?.length?'<ul class="plain">'+elig.criteria.map(c=>'<li><strong>'+e(c.label)+'</strong> · '+(c.required?'Mandatory':'Other')+' · '+e(pretty(c.status))+(c.evidence?'<p class="small">'+e(c.evidence)+'</p>':'')+'</li>').join('')+'</ul>':'')+
    (criterionRows?'<details data-subpanel="criteria-edit"><summary>Edit recorded evidence</summary>'+criterionRows+'</details>':'')+
    '<details><summary>Add a criterion or discretionary rationale</summary>'+
    '<form data-form="criterion" class="form-grid"><label>Criterion<input name="label" maxlength="240" required></label>'+
    '<label>Status<select name="status">'+opts(['unknown','met','unmet','not_applicable'],'unknown')+'</select></label>'+
    '<label class="check"><input type="checkbox" name="required"> Mandatory</label><label>Evidence<input name="evidence" maxlength="2000"></label>'+
    '<label>Source URL<input name="sourceUrl" type="url"></label><button type="submit">Add formal criterion</button></form>'+
    '<form data-form="qualification" class="form-grid"><label>Assessment kind<select name="kind">'+opts(['formal','discretionary'],elig?.kind??'formal')+'</select></label>'+
    '<label>Evidence or exception basis<input name="reason" maxlength="4000" value="'+val(elig?.kind==='discretionary'?elig.plausibility:elig?.exceptionReason)+'"></label><button type="submit">Save assessment basis</button></form></details>'+close+
    panel('preparation','Make the ask',(duration(o)?duration(o)+' min':'Set a timebox')+' · '+pretty(p.status??'inactive'))+'<p class="small">Decide what’s enough before you start. Saving preparation does not record a submission.</p>'+
    (p.minimum||o.firstAction?'<div class="prep-intent"><p class="eyebrow">Smallest meaningful ask</p><p>'+e(p.minimum||o.firstAction)+'</p></div>':'')+
    ((p.steps??[]).length?'<ol class="prep-steps">'+p.steps.map(step=>'<li>'+e(step)+'</li>').join('')+'</ol>':'')+
    (p.doneDefinition?'<p class="small"><strong>Enough:</strong> '+e(p.doneDefinition)+'</p>':'')+
    (p.personalCutoff?'<p class="small"><strong>Your cutoff:</strong> '+date(p.personalCutoff)+'</p>':'')+
    '<details data-subpanel="prepare-edit"><summary>Adjust preparation plan</summary><form data-form="prepare" class="form-grid"><label>Effort<select name="effort">'+opts(['micro','small','medium','large','special'],p.effort??'small')+'</select></label>'+
    '<label>Timebox (minutes)<input name="budgetMinutes" type="number" min="1" max="10080" value="'+val(p.budgetMinutes)+'" placeholder="Use default"></label>'+
    '<label>Personal cutoff<input name="personalCutoff" type="date" value="'+val(p.personalCutoff)+'"></label>'+
    '<details class="full" data-subpanel="advanced-prep"><summary>Optional preparation details</summary><div class="form-grid"><label>Already invested (whole minutes)<input name="invested" type="number" min="0" max="525600" value="'+Math.floor((p.elapsedSeconds??0)/60)+'" '+(p.runningSince?' readonly':'')+'></label>'+
    '<label class="full">Minimum viable ask<textarea name="minimum" maxlength="4000">'+e(p.minimum||'')+'</textarea></label>'+
    '<label class="full">Small preparation steps (one per line)<textarea name="steps" maxlength="15000">'+e((p.steps??[]).join('\n'))+'</textarea></label>'+
    '<label class="full">Definition of done<textarea name="doneDefinition" maxlength="4000">'+e(p.doneDefinition||'')+'</textarea></label>'+
    '<label class="full">Draft and preparation notes<textarea name="notes" maxlength="12000">'+e(p.notes||'')+'</textarea></label></div></details><button type="submit" class="primary">Save timebox &amp; plan</button></form></details>'+
    '<p class="small">Status: '+e(pretty(p.status??'inactive'))+'. <span data-clock>Time invested: '+formatTime(elapsed(p))+'</span></p><p class="alert" data-expiry hidden>Budget reached. Pause and decide: record an ask you made, simplify, defer, or explicitly extend. The budget never extends itself.</p>'+
    '<div class="actions">'+
    (!s&&p.status!=='active'?'<button class="primary" data-action="start-prep">Start preparation</button>':'')+
    (p.status==='active'?'<button data-action="timer">'+(p.runningSince?'Pause timer':'Start timer')+'</button><button data-action="simplify">Simplify</button><button data-action="defer">Defer</button>':'')+
    '</div>'+(p.status==='active'?'<details><summary>Extend timebox deliberately</summary><form data-form="extend" class="form-grid"><label>New total (minutes)<input name="minutes" type="number" min="1" max="10080" required></label><label>Reason for extension<input name="reason" maxlength="4000" required></label><button type="submit">Confirm revised budget</button></form></details>':'')+
    ((p.extensions??[]).length?'<ul class="small plain">'+p.extensions.map(x=>'<li>'+x.fromMinutes+' → '+x.toMinutes+' min · '+e(x.reason)+'</li>').join('')+'</ul>':'')+
    close+panel('outcome','Submission & outcomes',s?pretty(s.outcome):'Not sent yet')+
    (s?'<p class="small">Ask made on '+e(s.submittedAt.slice(0,10))+' · '+e(pretty(s.outcome))+'</p>'+
      '<form data-form="outcome" class="form-grid"><label>Observed outcome<select name="outcome">'+opts(results,s.outcome)+'</select></label><label>Outcome notes<input name="note" maxlength="12000" value="'+val(s.note)+'"></label><button type="submit">Record outcome</button></form>'+
      '<form data-form="achievement" class="form-grid"><label>Other achievement<select name="type">'+opts(milestones,'shortlisted')+'</select></label><label>What happened?<input name="label" maxlength="240" required></label><button type="submit">Add achievement</button></form>'+
      ((s.achievements??[]).length?'<ul class="plain">'+s.achievements.map(a=>'<li>'+e(pretty(a.type))+': '+e(a.label)+'</li>').join('')+'</ul>':'')
      :'<form data-form="submission"><p class="small">This is a private record, not a send button.</p><label class="check"><input type="checkbox" name="confirmed" value="yes" required> I have already made the ask outside FAIL.</label><button type="submit">Record submission</button></form>')+
    '<details data-subpanel="reflection"><summary>Write a private reflection</summary><form data-form="quick-reflection" class="form-grid"><label class="full">Title<input name="title" maxlength="240" required value="'+val(o.title)+'"></label><label class="full">Reflection<textarea name="body" maxlength="12000" required></textarea></label><button type="submit">Save reflection</button></form></details>'+close+
    panel('history','History & changes',o.history?.length?'Replacement recorded':'Keep your options open')+(canRelease(o)?'<p class="small">Remove this planned ask without deleting your review.</p><button data-action="release-commitment">Remove from my challenge</button>':'')+
    (o.history?.length?'<ul class="plain">'+o.history.map(h=>'<li>'+e(byId(h.replacementId)?.title||h.replacementId)+' · '+e(h.at.slice(0,10))+' · '+e(h.reason)+'</li>').join('')+'</ul>':'<p class="small">No replacements. Replacing never deletes a previous attempt, review or reflection.</p>')+
    '<details data-subpanel="edit-opportunity"><summary>Edit opportunity details</summary><form data-form="edit-opportunity" class="form-grid"><label class="full">Title<input name="title" maxlength="240" required value="'+val(o.title)+'"></label><label>Organization<input name="organization" maxlength="240" required value="'+val(o.organization)+'"></label><label>Category<input name="category" maxlength="240" required value="'+val(o.category)+'"></label><label class="full">Actual ask<textarea name="ask" required maxlength="12000">'+e(o.ask)+'</textarea></label><label class="full">Desired outcome<textarea name="outcome" required maxlength="12000">'+e(o.outcome)+'</textarea></label><label>Availability<select name="availability">'+opts(availability,o.availability)+'</select></label><label>Deadline<input name="deadline" type="date" value="'+val(o.deadline)+'"></label><label class="full">Official link<input name="applicationUrl" type="url" value="'+val(o.applicationUrl)+'"></label><button type="submit">Save details</button></form></details><details><summary>Add a replacement</summary><form data-form="replacement" class="form-grid">'+
    '<label>New opportunity title<input name="title" maxlength="240" required></label><label>Organization or recipient'+textField('organization',240)+'</label>'+
    '<label>New ask'+textField('ask',4000)+'</label><label>A yes would mean…'+textField('outcome',4000)+'</label>'+
    '<label class="full">Why replace it?<input name="reason" maxlength="4000" required></label><button type="submit">Preserve &amp; add replacement</button></form></details>'+close;
}
function renderJournal(){
  const rows=[...state.journal].sort((a,b)=>(b.updatedAt??b.createdAt).localeCompare(a.updatedAt??a.createdAt));
  let edit=rows.find(x=>x.id===journalEditing);
  let scope='';
  if(journalEditing.startsWith('new:')) scope=journalEditing.slice(4);
  const form='<form data-form="journal" class="form-grid"><label>Reflection title<input name="title" maxlength="240" value="'+val(edit?.title)+'" required></label>'+
    '<label>Related opportunity<select name="opportunityId"><option value="">Standalone</option>'+state.opportunities.map(o=>'<option value="'+e(o.id)+'"'+selected(o.id,edit?.opportunityId||scope)+'>'+e(o.title)+'</option>').join('')+'</select></label>'+
    '<label>Visibility intent<select name="visibility">'+opts(['private','selected'],edit?.visibility??'private')+'</select></label>'+
    '<label>Editorial status<select name="status">'+opts(['draft','ready','published'],edit?.status??'draft')+'</select></label>'+
    '<label class="full">Reflection<textarea name="body" maxlength="12000" required>'+e(edit?.body||'')+'</textarea></label>'+
    '<div class="actions full"><button type="submit" class="primary">Save reflection</button><button type="button" data-action="cancel-journal">Cancel</button></div></form>';
  return heading('The stories along the way','Failure Journal','The brave asks, the unexpected yeses, the things you learned. Your reflections stay private until you deliberately share them.')+
    (journalEditing?'<section class="panel"><h2>'+(edit?'Edit reflection':'Write a reflection')+'</h2>'+form+'</section>':'<div class="actions"><button class="primary" data-action="new-journal">New reflection</button><button data-action="export-journal">Export journal JSON</button></div>')+
    '<section class="journal-edition"><h2>Field notes</h2>'+(rows.length?'<div class="journal-grid">'+rows.map(j=>'<article class="panel journal-entry"><p class="eyebrow">'+e(j.createdAt.slice(0,10))+' · '+e(pretty(j.visibility))+'</p><h3>'+e(j.title)+'</h3><p class="journal-excerpt">'+e((j.body||'').length>280?(j.body||'').slice(0,280)+'…':j.body||'')+'</p><p class="small muted">'+e(pretty(j.status))+(j.opportunityId&&byId(j.opportunityId)?' · '+e(byId(j.opportunityId).title):'')+'</p><button class="subtle" data-action="open-journal" data-target="'+e(j.id)+'">Read or edit reflection →</button></article>').join('')+'</div>':'<div class="panel journal-empty"><p class="eyebrow">Page one</p><h3>Every ask has a story.</h3><p>What did you almost talk yourself out of? What surprised you? Start wherever you are.</p></div>')+'</section>';
}
function renderSettings(){
  const c=currentConfig(), p=state.profile??{};
  const budgetFields=Object.entries(c.budgets).map(([k,v])=>'<label>'+e(pretty(k))+' minutes<input name="'+e(k)+'" type="number" min="1" max="1440" value="'+e(v)+'" required></label>').join('');
  const numeric=(key,label,min,max)=>'<label>'+e(label)+'<input name="'+key+'" type="number" min="'+min+'" max="'+max+'" value="'+e(c[key])+'" required></label>';
  return heading('Make it yours','Settings','This workspace is local and single-user. Make a backup before switching browser profiles or clearing site data.')+
    '<section class="panel"><h2>Challenge rules</h2><form data-form="settings" class="form-grid"><label>Challenge title<input name="title" maxlength="240" value="'+val(c.title)+'" required></label>'+
    '<label>Display name (optional)<input name="displayName" maxlength="120" value="'+val(p.displayName)+'"></label>'+
    '<label>Interests (one per line)<textarea name="interests" maxlength="7000">'+e((p.interests??[]).join('\n'))+'</textarea></label>'+
    '<label>Custom categories (one per line)<textarea name="categories" maxlength="12000">'+e(c.categories.join('\n'))+'</textarea></label>'+
    numeric('rejectionTarget','Ask goal',1,1000)+numeric('threshold','Minimum applicable match (%)',1,100)+numeric('activeLimit','Active ask limit',1,30)+
    numeric('specialLimit','Special project limit',0,10)+numeric('weeklyCadence','Weekly ask cadence',1,30)+
    '<label>Theme<select name="theme">'+opts(['system','light','dark'],c.theme)+'</select></label>'+budgetFields+'<button type="submit" class="primary">Save settings</button></form></section>'+
    '<section class="panel"><h2>Private backup and import</h2><p>JSON includes your review, preparation and journal. Research CSV excludes private review and journal content. Both stay in files you choose to manage.</p>'+
    '<div class="actions"><button data-action="export-json">Download full JSON backup</button><button data-action="export-csv">Download research CSV</button></div>'+
    '<form data-form="import" class="form-grid"><label>Atlas JSON or research CSV<input name="file" type="file" accept=".json,.csv,application/json,text/csv" required></label>'+
    '<label>Mode<select name="mode"><option value="merge">Merge by stable ID, preserving local work</option><option value="replace">Restore full JSON (replaces this workspace)</option></select></label><button type="submit">Validate and preview import</button></form>'+
    (proposedImport?'<div class="alert"><p><strong>'+e(proposedImport.label)+'</strong></p><p>'+proposedImport.snapshot.opportunities.length+' entries; '+(proposedImport.snapshot.journal?.length??0)+' reflections. '+(proposedImport.mode==='replace'?'Restoring replaces this local workspace. Back up first.':'Match is by stable ID only. Existing local review, preparation and submissions are preserved.')+'</p><button class="primary" data-action="confirm-import">'+(proposedImport.mode==='replace'?'Restore this backup':'Merge these records')+'</button> <button data-action="cancel-import">Cancel</button></div>':'')+
    '</section><section class="panel"><h2>Synthetic examples</h2><p>Only imaginary organizations and reserved example URLs. Includes a separate sample progress board; real activity is untouched.</p><div class="actions">'+
    [22,100,1000].map(n=>'<button data-action="demo" data-count="'+n+'">'+n+' demo records</button>').join('')+'</div></section>';
}
function toUpdate(next){
  const i=state.opportunities.findIndex(o=>o.id===next.id);
  if(i<0)state.opportunities.push(next);else state.opportunities[i]=next;
}
function rowErrors(o){const {history,...rest}=o;return validate({schemaVersion:1,opportunities:[rest]});}
function track(write){
  pending.add(write);write.finally(()=>pending.delete(write)).catch(()=>{});return write;
}
async function saveOpportunity(o,{refresh=false,announce=true,clearDraft='',rollbackOnFailure=false}={}){
  const previous=byId(o.id);
  o={...o,updatedAt:now()};const errors=rowErrors(o);
  if(errors.length){transient(errors[0]);return false;}
  toUpdate(o);
  const seq=(saveIds.get(o.id)??0)+1;saveIds.set(o.id,seq);
  saveNotice(o,'Saving on this device…');
  try{
    await track(repo.writeOpportunities(o));
    clearFormDraft(clearDraft);
    if(saveIds.get(o.id)===seq)saveNotice(o,'Saved on this device.');
    if(announce)ui('Saved on this device.');
    if(refresh)refreshCard(byId(o.id)??o);
    return true;
  }catch(err){
    if(rollbackOnFailure&&previous&&saveIds.get(o.id)===seq){toUpdate(previous);if(refresh)refreshCard(previous);}
    saveNotice(o,'Local save failed. Keep this page open and try again.');
    transient('Local save failed. Your current edits are still on this page. '+String(err?.message??''));
    return false;
  }
}
async function bulk(snapshot){
  const errors=validate(snapshot);
  if(errors.length){transient(errors.slice(0,4).join(' '));return false;}
  if(busy)return false;
  busy=true;
  try{
    await flushDrafts();
    await Promise.all([...pending]);
    await track(repo.writeSnapshot(snapshot));
    state=snapshot;return true;
  }catch(err){transient('Local write failed; the previous saved workspace was kept. '+String(err?.message??''));return false;}
  finally{busy=false;}
}
function refreshCard(o){
  const old=document.querySelector('article.card[data-id="'+CSS.escape(o.id)+'"]');
  if(old){const t=document.createElement('template');t.innerHTML=card(o);old.replaceWith(t.content.firstElementChild);}
  if(current==='dashboard'){
    hideBoardTip();const board=document.querySelector('.trail-board');if(board)board.outerHTML=renderTrail(currentConfig());
  }
  const ws=document.querySelector('.opportunity-workspace[data-id="'+CSS.escape(o.id)+'"]');
  if(ws){
    const focus=document.activeElement, marker=ws.contains(focus)?focus.dataset.action||focus.name||focus.dataset.review:'';
    const open=[...ws.querySelectorAll('details[open]')].map(d=>d.dataset.subpanel||d.dataset.panel).filter(Boolean);
    const t=document.createElement('template');t.innerHTML=workspace(o,current==='opportunity');const next=t.content.firstElementChild;
    ws.replaceWith(next);activateWorkspace(next);
    for(const key of open){const d=next.querySelector('[data-subpanel="'+CSS.escape(key)+'"],[data-panel="'+CSS.escape(key)+'"]');if(d)d.open=true;}
    if(marker)(next.querySelector('[data-action="'+CSS.escape(marker)+'"],[name="'+CSS.escape(marker)+'"],[data-review="'+CSS.escape(marker)+'"]')??next.querySelector('.workspace-tabs button[aria-pressed=true]'))?.focus({preventScroll:true});
  }
  updateClocks();
}
function updateClocks(){
  for(const item of document.querySelectorAll('[data-clock]')){
    const o=byId(item.closest('[data-id]')?.dataset.id);
    if(!o)continue;
    const budget=duration(o), used=elapsed(o.preparation);
    const label='Time invested: '+formatTime(used)+(budget?' / '+budget+' min':'');
    if(item.textContent!==label)item.textContent=label;
    const warning=item.closest('section').querySelector('[data-expiry]');
    if(warning)warning.hidden=!(budget&&used>=budget*60&&o.preparation?.status==='active');
  }
}
function queueFeedback(id,value){
  const old=drafts.get(id);
  if(old?.timer)clearTimeout(old.timer);
  try{localStorage.setItem(refreshDraftKey(id),value);}catch{}
  const timer=setTimeout(()=>void saveFeedback(id),350);
  drafts.set(id,{value,timer});
  const o=byId(id);if(o)saveNotice(o,'Saving…');
}
async function saveFeedback(id){
  const o=byId(id); if(!o)return false;
  const draft=drafts.get(id), v=draft?.value??draftFor(o);
  if(draft?.timer)clearTimeout(draft.timer);
  if(draft)draft.timer=null;
  const ok=await saveOpportunity({...o,review:{...o.review,feedback:v,updatedAt:now()}},{announce:false});
  if(ok&&drafts.get(id)===draft){
    drafts.delete(id);
    try{localStorage.removeItem(refreshDraftKey(id));}catch{}
  }
  return ok;
}
async function flushDrafts(){
  const saved=await Promise.all([...drafts.keys()].map(saveFeedback));
  if(saved.includes(false))throw new Error('Resolve unsaved feedback before changing the workspace.');
}
function changeBucket(bucket){filters={...defaultFilters(),bucket,sort:filters.sort};page=0;}
const workspaceTabs=[['research','Overview'],['feedback','Review'],['preparation','Prepare'],['outcome','Outcome'],['history','More']];
function workspace(o,standalone=false){
  const q=qualification(o,currentConfig().threshold),slot=trailheadSlots(peerRows(o)).find(x=>x.opportunity.id===o.id)?.slot;
  const status=slot?trailheadStatus(o):null;
  const title=standalone?'<h1>'+e(o.title)+'</h1>':'<h2 id="opportunity-title"><a href="#opportunity/'+encodeURIComponent(o.id)+'" data-full-page>'+e(o.title)+' <span aria-label="Open standalone page">↗</span></a></h2>';
  return '<section class="opportunity-workspace" data-id="'+e(o.id)+'">'+
    '<header class="workspace-header"><div><span class="category-tag '+tone(o.category)+'">'+e(o.category)+'</span>'+title+'<p class="small muted">'+(demoRow(o)?'Demo · ':'')+e(o.organization)+'</p></div><div class="workspace-actions">'+iconButton('bookmark','Bookmark','bookmark',o.review?.bookmarked??false)+iconButton('shortlist','Shortlist','shortlist',o.review?.disposition==='shortlisted')+(standalone?'':iconButton('close-overlay','Close opportunity','close'))+'</div></header>'+
    '<div class="workspace-summary"><span>'+ico('clock')+e(duration(o)?duration(o)+' min':'Set time')+'</span><span>'+ico('check')+e(assessment[q.status])+'</span><span>'+ico('calendar')+e(o.deadline||pretty(o.availability))+'</span>'+
    (status?'<span class="status-label status-'+status+'">#'+slot+' · '+e(trailLabels[status])+'</span>':'')+'</div>'+
    '<div class="workspace-tabs" role="group" aria-label="Opportunity sections">'+workspaceTabs.map(([key,label])=>'<button data-action="workspace-tab" data-value="'+key+'" aria-pressed="'+(overlayTab===key)+'">'+label+'</button>').join('')+'</div>'+
    '<p class="overlay-status small" data-overlay-status role="status"></p><div class="workspace-content"></div><footer class="workspace-footer">'+
    (o.applicationUrl?dynamicLink(o.applicationUrl,'Official opportunity'):'<span class="small muted">No official link recorded</span>')+
    (!status?'<button class="primary" data-action="commit" '+(!usable(o)?'disabled title="Verify eligibility and availability first"':'')+'>Add to my challenge</button>':!o.submission&&!o.history?.length?'<button class="primary" data-action="workspace-tab" data-value="preparation">Prepare ask</button>':'<button class="primary" data-action="workspace-tab" data-value="outcome">View outcome</button>')+'</footer></section>';
}
function activateWorkspace(ws){
  if(!ws)return;
  const o=byId(ws.dataset.id);if(!o)return;
  const t=document.createElement('template');t.innerHTML=detail(o);
  const section=id=>t.content.querySelector('[data-panel="'+id+'"]');
  const content=ws.querySelector('.workspace-content');
  for(const b of ws.querySelectorAll('.workspace-tabs button'))b.setAttribute('aria-pressed',String(b.dataset.value===overlayTab));
  const chosen=section(overlayTab)||section('research');
  content.replaceChildren(chosen.querySelector('.content-section'));
  if(overlayTab==='research'){
    const q=section('qualification');q.querySelector('summary').textContent='Eligibility evidence & corrections';content.append(q);
  }
  for(const form of content.querySelectorAll('form[data-form]'))restoreFormDraft(form);
  updateClocks();
}
function renderStandalone(){
  const o=byId(fullId);return '<p><a href="#atlas">← Opportunity Atlas</a></p>'+(o?workspace(o,true):'<p>Opportunity not found.</p>');
}
function showOverlay(){
  hideBoardTip();
  const existing=app.querySelector('#opportunity-dialog');if(existing){if(existing.open)existing.close();existing.remove();}
  const o=byId(overlayId);
  if(!o&&!toolDialog)return;
  const dialog=document.createElement('dialog');dialog.id='opportunity-dialog';dialog.className='opportunity-dialog';
  dialog.setAttribute('aria-label',o?o.title:toolDialog==='filters'?'Filters':'Add opportunity');
  dialog.innerHTML=o?workspace(o):'<div class="tool-dialog"><header class="workspace-header"><h2>'+(toolDialog==='filters'?'Filters':'Add opportunity')+'</h2>'+iconButton('close-overlay','Close','close')+'</header><p class="overlay-status small" data-overlay-status role="status"></p>'+
    (toolDialog==='filters'?filterFields()+'<div class="actions"><button data-action="reset-filters">Clear filters</button><button class="primary" data-action="close-overlay">Done</button></div>':newOpportunityForm())+'</div>';
  app.append(dialog);dialog.showModal();
  dialog.addEventListener('cancel',ev=>{ev.preventDefault();closeOverlay();});
  dialog.addEventListener('click',ev=>{if(ev.target===dialog){const r=dialog.getBoundingClientRect();if(ev.clientX<r.left||ev.clientX>r.right||ev.clientY<r.top||ev.clientY>r.bottom)closeOverlay();}});
  if(o)activateWorkspace(dialog.querySelector('.opportunity-workspace'));
  else for(const form of dialog.querySelectorAll('form[data-form]'))restoreFormDraft(form);
}
function closeOverlay(restore=true){
  const id=overlayId,previous=returnFocus,action=previous?.dataset.action,target=previous?.dataset.target;overlayId='';toolDialog='';const d=app.querySelector('#opportunity-dialog');if(d){if(d.open)d.close();d.remove();}
  if(restore&&d){if(current==='dashboard'&&id)render();else if(current==='atlas'&&id)renderRows();const match=action&&target?app.querySelector('[data-action="'+CSS.escape(action)+'"][data-target="'+CSS.escape(target)+'"]'):action?app.querySelector('[data-action="'+CSS.escape(action)+'"]'):null;(previous?.isConnected?previous:match??app.querySelector('#query')??document.querySelector('#main'))?.focus({preventScroll:true});}
  returnFocus=null;
}
function focusRow(id,panelId){
  if(!byId(id))return;
  if(!overlayId&&!toolDialog)returnFocus=document.activeElement;
  overlayId=id;toolDialog='';overlayTab=workspaceTabs.some(([k])=>k===panelId)?panelId:'research';showOverlay();
}
function saveAnnotationFast(o,key){
  for(const btn of document.querySelectorAll('[data-id="'+CSS.escape(o.id)+'"] [data-action="'+key+'"]')){
    const on=key==='bookmark'?Boolean(o.review.bookmarked):o.review.disposition==='shortlisted';
    btn.setAttribute('aria-pressed',String(on));
  }
}
function download(body,mime,file){
  const url=URL.createObjectURL(new Blob([body],{type:mime}));
  const a=document.createElement('a');a.href=url;a.download=file;a.click();setTimeout(()=>URL.revokeObjectURL(url),3000);
}
async function click(ev){
  const button=ev.target.closest('button[data-action]'); if(!button)return;
  const action=button.dataset.action, id=button.closest('[data-id]')?.dataset.id, o=id?byId(id):null;
  if(!repo&&['commit','release-commitment','card-size','rate-interest','demo','confirm-import','export-json','export-csv','export-journal','view-toggle','save-feedback','bookmark','shortlist','start-prep','timer','simplify','defer'].includes(action)){transient(storeFailure||'Local storage is unavailable.');return;}
  if(action==='to-atlas'){changeBucket('actionable');route('atlas');return;}
  if(action==='to-settings'){route('settings');return;}
  if(action==='open-row'){focusRow(button.dataset.target,button.dataset.panelTarget);return;}
  if(action==='close-overlay'){closeOverlay();return;}
  if(action==='filters'||action==='add-opportunity'){returnFocus=button;toolDialog=action;overlayId='';showOverlay();return;}
  if(action==='workspace-tab'){const ws=button.closest('.opportunity-workspace');if(ws){overlayTab=button.dataset.value;activateWorkspace(ws);}return;}
  if(action==='board-mode'){trailMode=button.dataset.value;trailPage=0;render();return;}
  if(action==='clear-filter'){filters[button.dataset.value]=button.dataset.value==='bucket'?'all':'';page=0;renderRows();return;}
  if(action==='trail-previous'||action==='trail-next'){trailPage+=action==='trail-next'?1:-1;render();document.querySelector('.trail-board')?.scrollIntoView({block:'start'});return;}
  if(action==='reset-filters'){filters={...defaultFilters(),bucket:'all'};page=0;render();if(!toolDialog)document.querySelector('#query')?.focus();return;}
  if(action==='previous'||action==='next'){
    page+=action==='next'?1:-1;renderRows();
    document.querySelector('#atlas-results article h2')?.setAttribute('tabindex','-1');
    (document.querySelector('#atlas-results article h2')??document.querySelector('#atlas-results'))?.focus();
    return;
  }
  if(action==='surprise'){
    const candidates=(current==='dashboard'?trailRows().rows:visibleRows()).filter(usable);
    if(!candidates.length){transient('No actionable unsubmitted entries available.');return;}
    focusRow(candidates[Math.floor(Math.random()*candidates.length)].id);return;
  }
  if(action==='card-size'||action==='atlas-view'){
    const size=button.dataset.value;
    if(action==='card-size'&&!['small','medium','large'].includes(size))return;
    if(action==='atlas-view'&&!['cards','list','carousel'].includes(size))return;
    if(!repo)return;
    const config={...state.config,...(action==='card-size'?{cardSize:size}:{view:size})};
    try{await track(repo.writeMeta({...state,config}));state.config=config;page=0;render();document.querySelector('[data-action="'+action+'"][data-value="'+size+'"]')?.focus();}catch(err){transient('Could not save layout.');}
    return;
  }
  if(action==='new-journal'||action==='open-journal'){
    journalEditing=action==='open-journal'?button.dataset.target:'new:'+(id??'');closeOverlay(false);route('journal');
    setTimeout(()=>document.querySelector('form[data-form="journal"] input[name="title"]')?.focus(),0);return;
  }
  if(action==='cancel-journal'){journalEditing='';render();document.querySelector('[data-action="new-journal"]')?.focus();return;}
  if(action==='export-json'){
    try{await flushDrafts();download(JSON.stringify(state,null,2),'application/json','fail-export-'+dateLocal()+'.json');}
    catch{transient('Resolve unsaved feedback before export.');}
    return;
  }
  if(action==='export-csv'){download(toCsv(state.opportunities),'text/csv;charset=utf-8','fail-research-'+dateLocal()+'.csv');return;}
  if(action==='export-journal'){download(JSON.stringify({schemaVersion:1,journal:state.journal},null,2),'application/json','fail-journal-'+dateLocal()+'.json');return;}
  if(action==='cancel-import'){proposedImport=null;render();return;}
  if(action==='confirm-import'&&proposedImport){
    try{await flushDrafts();}catch(err){transient(err.message);return;}
    const {snapshot,mode}=proposedImport;
    const next=mode==='merge'?mergeImport(state,snapshot):{...structuredClone(empty),...snapshot};
    if(await bulk(next)){if(mode==='replace')resetOverlayDrafts();proposedImport=null;render();transient('Private import complete.');}
    return;
  }
  if(action==='demo'){
    try{await flushDrafts();}catch(err){transient(err.message);return;}
    const existing=new Set(state.opportunities.map(x=>x.id)), rows=sampleRows(Number(button.dataset.count)).filter(x=>!existing.has(x.id));
    const demo=seedDemoProgress([...state.opportunities.filter(demoRow),...rows]);
    if(await bulk({...state,opportunities:[...realRows(),...demo]})){trailMode='demo';trailPage=0;render();transient(rows.length+' synthetic examples added. Demo board is ready.');}
    return;
  }
  if(!o)return;
  if(action==='rate-interest'){
    const value=Number(button.dataset.value);
    if(!Number.isInteger(value)||value<1||value>5)return;
    const review={...o.review,interest:value,updatedAt:now()};
    const row=button.closest('[data-id]');
    const saved=await saveOpportunity({...o,review},{announce:false});
    if(saved&&row?.isConnected){
      syncRating(row,byId(o.id)?.review?.interest);
      const note=row.querySelector('[data-quick-save]');if(note)note.textContent='Interest saved.';
    }
    return;
  }
  if(action==='commit'){
    if(isCommitted(o)||!usable(o))return;
    const review=commitmentReview(o,peerRows(o));
    if(await saveOpportunity({...o,review},{refresh:true,rollbackOnFailure:true}))transient('Added as ask #'+review.challengeSlot+'.');
    return;
  }
  if(action==='release-commitment'){
    if(!canRelease(o))return;
    const review={...o.review,updatedAt:now()};delete review.committedAt;delete review.challengeSlot;
    if(await saveOpportunity({...o,review},{refresh:true,rollbackOnFailure:true}))transient('Removed from your challenge. Your review is preserved.');
    return;
  }
  if(action==='save-feedback'){await saveFeedback(o.id);return;}
  if(action==='bookmark'||action==='shortlist'){
    const review={...o.review,updatedAt:now()};
    if(action==='bookmark')review.bookmarked=!review.bookmarked;
    else review.disposition=review.disposition==='shortlisted'?'unreviewed':'shortlisted';
    const next={...o,review}; saveAnnotationFast(next,action);
    await saveOpportunity(next);return;
  }
  const p=o.preparation??{}, budget=duration(o);
  if(action==='start-prep'){
    if(!usable(o)){transient('This opportunity needs verified availability and eligibility before starting preparation.');return;}
    if(!canStart(o,peerRows(o),state.config)){transient('The active ask limit is reached, or a special project needs an explicit budget.');return;}
    if(!budget){transient('Save an explicit budget before starting a special project.');return;}
    await saveOpportunity({...o,review:commitmentReview(o,peerRows(o)),preparation:{...p,effort:p.effort??'small',budgetMinutes:budget,status:'active'}},{refresh:true,rollbackOnFailure:true});return;
  }
  if(action==='timer'){
    if(p.status!=='active')return;
    if(!p.runningSince&&budget&&elapsed(p)>=budget*60){transient('Choose simplify, defer, or extend before timing more work.');return;}
    await saveOpportunity({...o,preparation:p.runningSince?stopped(p):{...p,runningSince:now()}},{refresh:true});return;
  }
  if(action==='simplify'||action==='defer'){
    await saveOpportunity({...o,preparation:{...stopped(p),status:action==='simplify'?'simplified':'deferred'}},{refresh:true});
    if(action==='simplify')transient('Reduce the minimum viable ask, then decide whether to restart.');
  }
}
function optional(target,k,v){if(v)target[k]=v;else delete target[k];}
async function onSubmit(ev){
  const form=ev.target.closest('form[data-form]');if(!form)return;
  ev.preventDefault();
  if(!repo){transient(storeFailure||'Local storage is unavailable.');return;}
  const kind=form.dataset.form, d=new FormData(form),
    field=k=>String(d.get(k)??''), valTrim=k=>field(k).trim(), id=form.closest('[data-id]')?.dataset.id, o=id?byId(id):null;
  if(kind==='settings'){
    const budgets=Object.fromEntries(['micro','small','medium','large'].map(k=>[k,Number(field(k))]));
    const config={...currentConfig(),title:valTrim('title'),budgets,categories:readLines(field('categories')),theme:field('theme')};
    for(const k of ['rejectionTarget','threshold','activeLimit','specialLimit','weeklyCadence'])config[k]=Number(field(k));
    const profile={displayName:valTrim('displayName'),interests:readLines(field('interests'))};
    const errors=validate({schemaVersion:1,opportunities:[],config,profile});
    if(errors.length){transient(errors[0]);return;}
    try{const next={...state,config,profile};await track(repo.writeMeta(next));state.config=config;state.profile=profile;render();transient('Challenge settings saved.');}
    catch{transient('Could not save settings.');}
    return;
  }
  if(kind==='import'){
    const file=d.get('file'), mode=field('mode');proposedImport=null;
    if(!(file instanceof File)||!file.size||file.size>15_000_000){transient('Choose a non-empty JSON or CSV under 15 MB.');return;}
    try{
      const isCsv=file.name.toLowerCase().endsWith('.csv');
      if(isCsv&&mode==='replace')throw new Error('Only a full JSON backup can replace the workspace.');
      const text=await file.text();
      const snapshot=isCsv?fromCsv(text):JSON.parse(text.replace(/^\uFEFF/,''));
      const errors=validate(snapshot);
      if(errors.length)throw new Error(errors.slice(0,4).join(' '));
      proposedImport={snapshot,mode,label:file.name};render();document.querySelector('[data-action="confirm-import"]')?.focus();
    }catch(err){transient('Import not applied. '+err.message);}
    return;
  }
  if(kind==='journal'){
    const old=state.journal.find(j=>j.id===journalEditing);
    const j={id:old?.id??newId(),title:valTrim('title'),body:field('body'),visibility:field('visibility'),status:field('status'),createdAt:old?.createdAt??now(),updatedAt:now()};
    const related=byId(field('opportunityId'));
    if(related)j.opportunityId=related.id;
    const errors=validate({schemaVersion:1,opportunities:related?[{...related,history:[]}]:[],journal:[j]});
    if(errors.length){transient(errors[0]);return;}
    try{await track(repo.writeJournal(j));const at=state.journal.findIndex(x=>x.id===j.id);if(at<0)state.journal.push(j);else state.journal[at]=j;clearFormDraft(draftKey(form));journalEditing='';render();transient('Private reflection saved.');}
    catch{transient('Could not save reflection. Your draft is still on this page.');}
    return;
  }
  if(kind==='new-opportunity'){
    const row={id:newId(),title:valTrim('title'),organization:valTrim('organization')||'Not specified',category:valTrim('category')||'Other',ask:valTrim('ask'),outcome:valTrim('outcome')||'Not yet defined',availability:field('availability')||'unverified',createdAt:now()};
    optional(row,'deadline',dateValue(field('deadline')));optional(row,'applicationUrl',valTrim('applicationUrl'));
    if(await saveOpportunity(row)){clearFormDraft(draftKey(form));renderRows();focusRow(row.id);}
    return;
  }
  if(!o)return;
  if(kind==='quick-reflection'){
    const j={id:newId(),title:valTrim('title'),body:field('body'),visibility:'private',status:'draft',createdAt:now(),updatedAt:now(),opportunityId:o.id};
    const errors=validate({schemaVersion:1,opportunities:[{...o,history:[]}],journal:[j]});if(errors.length){transient(errors[0]);return;}
    try{await track(repo.writeJournal(j));state.journal.push(j);clearFormDraft(draftKey(form));form.reset();transient('Private reflection saved.');}catch{transient('Could not save reflection. Your draft is preserved.');}return;
  }
  let next={...o};
  if(kind==='edit-opportunity'){
    for(const key of ['title','organization','category','ask','outcome','availability'])next[key]=valTrim(key);
    optional(next,'deadline',dateValue(field('deadline')));optional(next,'applicationUrl',valTrim('applicationUrl'));
  }else if(kind==='criterion'||kind==='criterion-edit'||kind==='qualification'){
    const current=o.review?.eligibility??o.eligibility??{kind:'formal',criteria:[]};
    const eligibility={...current,criteria:[...(current.criteria??[])]};
    if(kind==='criterion'){
      const status=field('status'),required=field('required')==='on';
      if(required&&status==='not_applicable'){transient('Mark a mandatory criterion known, unmet, or unknown; do not discard it.');return;}
      const c={id:newId(),label:valTrim('label'),required,status,evidence:field('evidence')};
      optional(c,'sourceUrl',valTrim('sourceUrl'));
      eligibility.kind='formal';eligibility.criteria.push(c);
    }else if(kind==='criterion-edit'){
      const at=eligibility.criteria.findIndex(c=>c.id===form.dataset.criterion);
      if(at<0)return;
      eligibility.criteria[at]={...eligibility.criteria[at],status:field('status'),evidence:field('evidence')};
    }else{
      if(eligibility.criteria.some(c=>c.required)&&field('kind')==='discretionary'){transient('A recorded mandatory requirement cannot be turned into a discretionary ask.');return;}
      eligibility.kind=field('kind');optional(eligibility,eligibility.kind==='formal'?'exceptionReason':'plausibility',valTrim('reason'));
    }
    next.review={...o.review,eligibility,updatedAt:now()};
  }else if(kind==='prepare'){
    const p={...o.preparation,effort:field('effort'),minimum:field('minimum'),steps:readLines(field('steps')),doneDefinition:field('doneDefinition'),notes:field('notes')};
    const oldEffort=o.preparation?.effort;
    if(o.preparation?.status==='active'&&p.effort!==oldEffort){transient('Defer or simplify before changing the effort of an active ask.');return;}
    if(o.preparation?.status==='active'&&d.get('budgetMinutes')!==String(o.preparation?.budgetMinutes??'')){
      transient('Use Extend timebox deliberately to revise the budget of an active ask.');return;
    }
    if(!p.runningSince && Number(field('invested'))!==Math.floor((p.elapsedSeconds??0)/60))p.elapsedSeconds=Number(field('invested'))*60;
    optional(p,'budgetMinutes',field('budgetMinutes')?Number(field('budgetMinutes')):null);
    optional(p,'personalCutoff',dateValue(field('personalCutoff')));
    next.preparation=p;
  }else if(kind==='extend'){
    const p=o.preparation??{}, budget=duration(o), minutes=cleanNumber(field('minutes'),0);
    if(!budget||minutes<=budget||minutes*60<=elapsed(p)||!valTrim('reason')){transient('Choose a larger budget than both the current limit and time spent, and give a reason.');return;}
    next.preparation={...p,budgetMinutes:minutes,extensions:[...(p.extensions??[]),{at:now(),fromMinutes:budget,toMinutes:minutes,reason:valTrim('reason')}]};
  }else if(kind==='submission'){
    if(o.submission||field('confirmed')!=='yes')return;
    next.review=commitmentReview(o,peerRows(o));
    next.submission={submittedAt:now(),outcome:'pending',achievements:[]};
    next.preparation={...stopped(o.preparation),status:'finished'};
  }else if(kind==='outcome'){
    if(!o.submission)return;
    next.submission={...o.submission,outcome:field('outcome'),outcomeAt:now(),note:field('note')};
  }else if(kind==='achievement'){
    if(!o.submission)return;
    next.submission={...o.submission,achievements:[...(o.submission.achievements??[]),{id:newId(),type:field('type'),label:valTrim('label'),at:now()}]};
  }else if(kind==='replacement'){
    const t=now(), r={id:(demoRow(o)?'demo-':'')+newId(),title:valTrim('title'),organization:valTrim('organization')||o.organization,category:o.category,
      ask:valTrim('ask')||'Define the new ask before pursuing it.',outcome:valTrim('outcome')||'Define the desired outcome.',availability:'unverified',createdAt:t};
    const updated={...o,updatedAt:t,history:[...(o.history??[]),{replacementId:r.id,reason:valTrim('reason'),at:t}]};
    if(updated.preparation?.status==='active')updated.preparation={...stopped(updated.preparation),status:'deferred'};
    const err=[...rowErrors(r),...rowErrors(updated)];
    if(err.length||!valTrim('reason')){transient(err[0]||'Give a reason for replacement.');return;}
    try{await track(repo.writeOpportunities(updated,r));toUpdate(updated);toUpdate(r);clearFormDraft(draftKey(form));refreshCard(updated);focusRow(r.id);transient('Replacement added. Original and its history were kept.');}
    catch{transient('The replacement could not be saved.');}
    return;
  }else return;
  await saveOpportunity(next,{refresh:true,clearDraft:draftKey(form),rollbackOnFailure:kind==='submission'});
}
app.addEventListener('click',ev=>{if(ev.target.closest('[data-full-page]')){closeOverlay(false);return;}const card=ev.target.closest('article.discovery-card');if(card&&!ev.target.closest('button,a,input,select,textarea')&&!window.getSelection()?.toString()){focusRow(card.dataset.id);return;}void click(ev);});
app.addEventListener('submit',ev=>{void onSubmit(ev);});
let boardTip=null,boardAnchor=null;
function hideBoardTip(){
  boardTip?.remove();boardTip=null;
  if(boardAnchor)boardAnchor.removeAttribute('aria-describedby');
  boardAnchor=null;
}
function showBoardTip(tile){
  const o=byId(tile.dataset.target);if(!o)return;
  hideBoardTip();
  const q=qualification(o,currentConfig().threshold),status=trailheadStatus(o);
  const tip=document.createElement('div');tip.className='trail-tooltip';tip.id='board-tooltip';tip.setAttribute('role','tooltip');
  tip.innerHTML='<strong>'+e(o.title)+'</strong><span class="status-label status-'+status+'">'+e(trailMarks[status]||'•')+' '+e(trailLabels[status])+'</span><div class="tip-facts"><span title="Category">'+e(o.category)+'</span><span title="Prep time">'+ico('clock')+e(duration(o)?duration(o)+' min':'Not set')+'</span><span title="Eligibility">'+ico('check')+e(assessment[q.status])+'</span><span title="Availability">'+ico('calendar')+e(o.deadline||pretty(o.availability))+'</span>'+(o.review?.interest?'<span title="Interest">★ '+o.review.interest+'/5</span>':'')+'</div>';
  document.body.append(tip);boardTip=tip;boardAnchor=tile;tile.setAttribute('aria-describedby',tip.id);
  const r=tile.getBoundingClientRect(),w=tip.offsetWidth,h=tip.offsetHeight;
  tip.style.left=Math.max(8,Math.min(r.left+(r.width-w)/2,innerWidth-w-8))+'px';
  tip.style.top=(r.bottom+h+10<innerHeight?r.bottom+6:Math.max(8,r.top-h-6))+'px';
}
app.addEventListener('pointerover',ev=>{const tile=ev.target.closest?.('button.trail-slot');if(tile&&tile!==boardAnchor)showBoardTip(tile);});
app.addEventListener('pointerout',ev=>{if(boardAnchor&&!boardAnchor.contains(ev.relatedTarget)&&boardAnchor!==document.activeElement)hideBoardTip();});
app.addEventListener('focusin',ev=>{const tile=ev.target.closest?.('button.trail-slot');if(tile)showBoardTip(tile);});
app.addEventListener('focusout',ev=>{if(boardAnchor&&!boardAnchor.contains(ev.relatedTarget))hideBoardTip();});
window.addEventListener('scroll',hideBoardTip,{passive:true});
window.addEventListener('resize',hideBoardTip);
window.addEventListener('keydown',ev=>{if(ev.key==='Escape'&&boardTip)hideBoardTip();});
app.addEventListener('change',ev=>{
  const el=ev.target;
  saveFormDraft(el.closest('form[data-form]'));
  if(el.dataset.filter){filters[el.dataset.filter]=el.value;page=0;renderRows();}
  if(el.dataset.layout==='columns'&&repo){const config={...state.config,gridColumns:Number(el.value)};void track(repo.writeMeta({...state,config})).then(()=>{state.config=config;renderRows();}).catch(()=>transient('Could not save grid size.'));}
  if(el.dataset.review && repo){
    const o=byId(el.closest('[data-id]')?.dataset.id);
    if(!o)return;
    const review={...o.review,updatedAt:now()};
    if(el.value)review[el.dataset.review]=Number(el.value);else delete review[el.dataset.review];
    void saveOpportunity({...o,review},{announce:false}).then(ok=>{if(ok&&el.dataset.review==='interest'){const row=el.closest('[data-id]');if(row)syncRating(row,byId(o.id)?.review?.interest);}});
  }
});
app.addEventListener('input',ev=>{
  const el=ev.target;
  saveFormDraft(el.closest('form[data-form]'));
  if(el.id==='query'){filters.query=el.value;page=0;renderRows();}
  if(el.hasAttribute('data-feedback')&&repo)queueFeedback(el.closest('[data-id]').dataset.id,el.value);
});
window.addEventListener('hashchange',()=>{closeOverlay(false);routeRead();render();document.querySelector('#main')?.focus();});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')void flushDrafts().catch(()=>{});});
setInterval(updateClocks,1000);
try{
  const response=await fetch('./opportunity-atlas.v1.schema.json');
  if(!response.ok)throw new Error('Could not load the local data contract.');
  validate=createValidator(await response.json());
  repo=await openStore();
  const previous=await repo.read();
  if(previous){
    const errors=validate(previous);if(errors.length)throw new Error('Stored data did not pass validation. It has not been replaced. '+errors[0]);
    state=previous;
  }else await repo.writeSnapshot(state);
}catch(err){
  repo=null;storeFailure='Read-only: '+String(err?.message??'Local storage could not open.');
}
app.removeAttribute('aria-busy');
render();

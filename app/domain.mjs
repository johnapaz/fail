export const availability = ['open','rolling','discretionary','upcoming','unverified','closed'];
export const results = ['pending','rejected','accepted','unanswered','withdrawn'];
export const milestones = ['shortlisted','finalist','invitation','connection','creative_work','lesson','other'];
export const defaults = Object.freeze({
  title:'A hundred brave asks', rejectionTarget:100, threshold:80, categories:[],
  activeLimit:3, specialLimit:1, weeklyCadence:1, budgets:{micro:15,small:30,medium:120,large:360}, theme:'system', view:'cards', cardSize:'medium', gridColumns:0
});
export const newId = () => globalThis.crypto.randomUUID();
export const now = () => new Date().toISOString();
export const effectiveConfig = config => ({...defaults,...config,budgets:{...defaults.budgets,...config?.budgets}});
const own = (obj,key) => Object.prototype.hasOwnProperty.call(obj,key);
const isObject = v => v!==null && typeof v==='object' && !Array.isArray(v);
function validDate(v){
  if(!/^\d{4}-\d\d-\d\d$/.test(v)) return false;
  const d=new Date(v+'T00:00:00.000Z'); return Number.isFinite(d.getTime()) && d.toISOString().slice(0,10)===v;
}
function validTime(v){
  return /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|[+-]\d\d:\d\d)$/i.test(v) &&
    validDate(v.slice(0,10)) && Number.isFinite(Date.parse(v));
}
export function safeUrl(v){
  try {const u=new URL(v); return ['https:','http:'].includes(u.protocol) && !u.username && !u.password ? u.href : null;}
  catch {return null;}
}
export function createValidator(schema){
  function check(rule,value,path,errors){
    if(errors.length>=20) return;
    if(rule.$ref){
      const key=rule.$ref.slice('#/$defs/'.length);
      if(!own(schema.$defs,key)) throw new Error('Invalid validator schema');
      return check(schema.$defs[key],value,path,errors);
    }
    function error(reason){errors.push(path+' '+reason);}
    if(own(rule,'const') && value!==rule.const) return error('must equal '+rule.const);
    if(rule.enum && !rule.enum.includes(value)) return error('has an unsupported value');
    switch(rule.type){
      case 'string': {
        if(typeof value!=='string') return error('must be a string');
        if(rule.minLength && value.trim().length<rule.minLength) error('cannot be blank');
        if(rule.maxLength && value.length>rule.maxLength) error('is too long');
        if(rule.pattern && !new RegExp(rule.pattern).test(value)) error('has an invalid format');
        if(rule.format==='date' && !validDate(value)) error('is not a valid calendar date');
        if(rule.format==='date-time' && !validTime(value)) error('is not a valid timestamp');
        if(rule.format==='uri' && !safeUrl(value)) error('must be an HTTP(S) URL without credentials');
        break;
      }
      case 'boolean': if(typeof value!=='boolean') error('must be true or false'); break;
      case 'integer':
        if(!Number.isInteger(value) || value<rule.minimum || value>rule.maximum) error('must be between '+rule.minimum+' and '+rule.maximum);
        break;
      case 'array':
        if(!Array.isArray(value)) return error('must be a list');
        if(rule.maxItems && value.length>rule.maxItems) return error('contains too many entries');
        for(let i=0;i<value.length && errors.length<20;i++) check(rule.items,value[i],path+'['+i+']',errors);
        break;
      case 'object':
        if(!isObject(value)) return error('must be an object');
        for(const key of rule.required??[]) if(!own(value,key)) error('is missing '+key);
        for(const key of Object.keys(value)){
          if(errors.length>=20) break;
          if(own(rule.properties,key)) check(rule.properties[key],value[key],path+'.'+key,errors);
          else if(rule.additionalProperties===false) error('contains an unsupported field: '+key);
        }
        break;
    }
  }
  function unique(items, path, errors){
    const ids=new Set();
    for(const item of items??[]){
      if(!item || typeof item.id!=='string') continue;
      if(ids.has(item.id)) errors.push(path+' has a duplicate ID: '+item.id);
      ids.add(item.id);
      if(errors.length>=20) break;
    }
    return ids;
  }
  return value=>{
    const e=[]; check(schema,value,'Snapshot',e); if(e.length) return e;
    const ids=unique(value.opportunities,'Opportunities',e); unique(value.journal,'Journal',e);
    for(const o of value.opportunities){
      if(e.length>=20) break;
      unique(o.eligibility?.criteria,'Criteria for '+o.id,e);
      unique(o.review?.eligibility?.criteria,'Local criteria for '+o.id,e);
      unique(o.submission?.achievements,'Achievements for '+o.id,e);
      for(const h of o.history??[]) if(!ids.has(h.replacementId)||h.replacementId===o.id) e.push('Replacement for '+o.id+' must point to another included opportunity');
    }
    for(const note of value.journal??[]) if(note.opportunityId&&!ids.has(note.opportunityId)) e.push('Journal link does not exist for '+note.id);
    return e.slice(0,20);
  };
}
export function qualification(o,threshold=80){
  const original=o.eligibility, local=o.review?.eligibility;
  const originalHard=(original?.criteria??[]).filter(c=>c.required);
  const e=local?{...local,kind:originalHard.length?'formal':local.kind,criteria:[
    ...(local.criteria??[]).filter(c=>!originalHard.some(original=>original.id===c.id)),
    ...originalHard.map(c=>{
      const update=(local.criteria??[]).find(candidate=>candidate.id===c.id);
      return update?.status!=='not_applicable'&&update?.status!==c.status&&update?.evidence?.trim() ? {...c,...update,required:true} : c;
    })
  ]}:original;
  if(e?.kind==='discretionary') return e.plausibility?.trim()
    ? {status:'credible_exception',reason:e.plausibility,percent:null}
    : {status:'undetermined',reason:'A plausible route has not been recorded.',percent:null};
  const criteria=e?.criteria??[];
  if(!criteria.length) return {status:'undetermined',reason:'No criteria are recorded.',percent:null};
  if(criteria.some(c=>c.required&&c.status==='unmet')) return {status:'ineligible',reason:'A mandatory criterion is not met.',percent:null};
  if(criteria.some(c=>c.required&&c.status!=='met')) return {status:'undetermined',reason:'A mandatory criterion still needs evidence.',percent:null};
  const applicable=criteria.filter(c=>c.status!=='not_applicable');
  if(!applicable.length) return {status:'undetermined',reason:'No applicable criteria have evidence.',percent:null};
  const met=applicable.filter(c=>c.status==='met').length;
  const unknown=applicable.filter(c=>c.status==='unknown').length;
  const percent=100*met/applicable.length;
  if(percent>=threshold) return {status:'qualified',reason:'Mandatory criteria and the match threshold are met.',percent};
  if(e?.exceptionReason?.trim()) return {status:'credible_exception',reason:e.exceptionReason,percent};
  if(unknown&&100*(met+unknown)/applicable.length>=threshold) return {status:'undetermined',reason:'More evidence may change the assessment.',percent};
  return {status:'ineligible',reason:'Below the match threshold without a documented exception.',percent};
}
export const isActionable = (o,threshold=80,today=new Date().toISOString().slice(0,10)) =>
  ['open','rolling','discretionary'].includes(o.availability) && (!o.deadline||o.deadline>=today) &&
  !o.history?.length && !o.submission && ['qualified','credible_exception'].includes(qualification(o,threshold).status);
export function elapsed(p,timestamp=Date.now()){
  return Math.min(31536000,(p?.elapsedSeconds??0)+(p?.runningSince?Math.max(0,Math.floor((timestamp-Date.parse(p.runningSince))/1000)):0));
}
export function stopped(p,timestamp=Date.now()){
  const next={...p,elapsedSeconds:elapsed(p,timestamp)}; delete next.runningSince; return next;
}
export function canStart(o,opps,config){
  if(o.preparation?.status==='active') return true;
  const c=effectiveConfig(config), special=o.preparation?.effort==='special';
  if(special && !o.preparation?.budgetMinutes) return false;
  const count=opps.filter(x=>x.preparation?.status==='active' && (x.preparation?.effort==='special')===special).length;
  return count < (special?c.specialLimit:c.activeLimit);
}
// Trailhead slots are participant-owned, not research-owned. Explicit slots
// stay stable across review, outcomes, filtering and ordinary research imports.
export function isCommitted(o){
  return Boolean(o.review?.committedAt || o.review?.challengeSlot || o.submission ||
    ['active','simplified','deferred','finished'].includes(o.preparation?.status) ||
    o.preparation?.elapsedSeconds || o.preparation?.runningSince);
}
const commitmentDate=o=>o.review?.committedAt||o.submission?.submittedAt||o.createdAt||'';
export function trailheadSlots(opps){
  const rows=opps.filter(isCommitted).sort((a,b)=>commitmentDate(a).localeCompare(commitmentDate(b))||a.id.localeCompare(b.id));
  const assigned=new Map(), overflow=[];
  for(const o of rows){
    const slot=o.review?.challengeSlot;
    if(Number.isInteger(slot)&&slot>0&&slot<=10000&&!assigned.has(slot))assigned.set(slot,o);
    else overflow.push(o);
  }
  let next=1;
  for(const o of overflow){
    while(assigned.has(next))next++;
    assigned.set(next++,o);
  }
  return [...assigned].sort((a,b)=>a[0]-b[0]).map(([slot,opportunity])=>({slot,opportunity}));
}
export function commitmentReview(o,opps,at=now()){
  const slots=trailheadSlots(opps), existing=slots.find(x=>x.opportunity.id===o.id);
  const occupied=new Set(slots.map(x=>x.slot));
  let slot=existing?.slot??1;
  if(!existing)while(occupied.has(slot))slot++;
  return {...o.review,committedAt:o.review?.committedAt||(existing?commitmentDate(o):'')||at,challengeSlot:slot,updatedAt:at};
}
export function trailheadStatus(o){
  if(o.submission)return o.submission.outcome;
  if(o.history?.length)return 'replaced';
  if(o.preparation?.status==='active')return 'preparing';
  if(o.preparation?.status==='deferred'||o.preparation?.status==='simplified')return 'deferred';
  return 'committed';
}
export function dashboard(opps,config){
  const c=effectiveConfig(config), submissions=opps.map(x=>x.submission).filter(Boolean);
  const histogram=Object.fromEntries(results.map(r=>[r,submissions.filter(s=>s.outcome===r).length]));
  return {attempts:submissions.length,committed:opps.filter(isCommitted).length,...histogram,achievements:submissions.flatMap(s=>s.achievements??[]),
    active:opps.filter(x=>x.preparation?.status==='active'),actionable:opps.filter(x=>isActionable(x,c.threshold)).length,
    invested:opps.reduce((sum,o)=>sum+elapsed(o.preparation),0)};
}
export function mergeImport(local,incoming){
  const rows=new Map(local.opportunities.map(o=>[o.id,o]));
  for(const incomingRow of incoming.opportunities){
    const existing=rows.get(incomingRow.id);
    if(!existing){rows.set(incomingRow.id,incomingRow);continue;}
    const merged={...existing,...incomingRow};
    for(const key of ['review','preparation','submission','history','createdAt']) if(own(existing,key)) merged[key]=existing[key];
    rows.set(merged.id,merged);
  }
  const notes=new Map((local.journal??[]).map(j=>[j.id,j]));
  for(const note of incoming.journal??[]) if(!notes.has(note.id)) notes.set(note.id,note);
  return {schemaVersion:1,profile:local.profile??incoming.profile??{},config:local.config??incoming.config??{},opportunities:[...rows.values()],journal:[...notes.values()]};
}
export function filterRows(opps,{query='',category='',availability:avail='',bucket='actionable',sort='review',threshold=80,interest='',effort='',eligibility=''}={}){
  const q=query.trim().toLowerCase();
  const candidates=opps.filter(o=>
    (!category||o.category===category) && (!avail||o.availability===avail) &&
    (!interest||(interest==='unrated'?!o.review?.interest:o.review?.interest===Number(interest))) &&
    (!effort||(o.preparation?.effort??'small')===effort) &&
    (!eligibility||qualification(o,threshold).status===eligibility) &&
    (!q||[o.title,o.organization,o.category,o.ask,o.why].some(s=>s?.toLowerCase().includes(q))) &&
    (bucket==='all'||(bucket==='committed'&&isCommitted(o))||(bucket==='bookmarked'&&o.review?.bookmarked)||(bucket==='shortlist'&&o.review?.disposition==='shortlisted')||
      (bucket==='actionable'&&isActionable(o,threshold))||(bucket==='research'&&!isActionable(o,threshold)&&!o.history?.length&&!o.submission)||
      (bucket==='history'&&o.history?.length)||(bucket==='preparation'&&o.preparation?.status==='active')||
      (bucket==='submissions'&&o.submission)));
  const deadline=o=>o.preparation?.personalCutoff||o.deadline||'9999-12-31';
  const alphabet=(a,b)=>a.title.localeCompare(b.title)||a.id.localeCompare(b.id);
  if(sort==='deadline') candidates.sort((a,b)=>deadline(a).localeCompare(deadline(b))||alphabet(a,b));
  else if(sort==='title') candidates.sort(alphabet);
  else if(sort==='interest') candidates.sort((a,b)=>(b.review?.interest??0)-(a.review?.interest??0)||alphabet(a,b));
  return candidates;
}

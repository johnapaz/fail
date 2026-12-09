import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {test} from 'node:test';
import {createValidator,qualification,isActionable,filterRows,elapsed,stopped,canStart,dashboard,isCommitted,trailheadSlots,commitmentReview,trailheadStatus,mergeImport,safeUrl} from '../app/domain.mjs';
import {sampleRows,seedDemoProgress} from '../app/fixtures.mjs';
import {fromCsv,toCsv} from '../app/csv.mjs';
const schema=JSON.parse(await readFile(new URL('../contracts/opportunity-atlas.v1.schema.json',import.meta.url)));
const validate=createValidator(schema);
const stamp='2026-12-09T00:00:00.000Z';
const criterion=(id,status,required=false,evidence='')=>({id,label:id,status,required,evidence});
const formal=(criteria,exceptionReason)=>({eligibility:{kind:'formal',criteria,exceptionReason}});
const snapshot=opportunities=>({schemaVersion:1,opportunities});
const base=sampleRows(22)[0];
test('schema accepts minimal, full and 22/100/1,000 exact fixtures',()=>{
  assert.deepEqual(validate(snapshot([])),[]);
  for(const n of [22,100,1000]){
    const rows=sampleRows(n);
    assert.equal(rows.length,n);
    assert.deepEqual(validate(snapshot(rows)),[]);
    assert.ok(filterRows(rows,{bucket:'actionable'}).length>0);
    assert.equal(filterRows(rows,{bucket:'all'}).slice(0,5).length,5);
  }
});
test('mandatory unmet, unknown, and inapplicable are never waived',()=>{
  assert.equal(qualification(formal([criterion('hard','unmet',true),criterion('soft','met')],'Declared alternative')).status,'ineligible');
  assert.equal(qualification(formal([criterion('hard','unknown',true),criterion('soft','met')],'Declared alternative')).status,'undetermined');
  assert.equal(qualification(formal([criterion('hard','not_applicable',true)],'Declared alternative')).status,'undetermined');
});
test('local score cannot remove a stored source requirement',()=>{
  const o={...base,eligibility:{kind:'formal',criteria:[criterion('hard','unmet',true)]},
    review:{eligibility:{kind:'discretionary',plausibility:'Another route',criteria:[criterion('hard','met',false)]}}};
  assert.equal(qualification(o).status,'ineligible');
  o.review.eligibility.criteria[0].evidence='Verified eligibility via published pathway.';
  assert.equal(qualification(o).status,'qualified');
  o.review.eligibility.criteria[0].status='not_applicable';
  assert.equal(qualification(o).status,'ineligible');
});
test('score and candidate decisions never mark unknowns as met',()=>{
  const almost=formal([criterion('a','met',true),criterion('b','met'),criterion('c','met'),criterion('d','met'),criterion('e','unknown')]);
  assert.deepEqual(qualification(almost).percent,80);
  assert.equal(qualification(almost,85).status,'undetermined');
  almost.eligibility.exceptionReason='Published prior-experience equivalency.';
  assert.equal(qualification(almost,85).status,'credible_exception');
  assert.equal(qualification(formal([criterion('a','met',true),criterion('b','unmet')])).status,'ineligible');
});
test('discretionary asks use a basis, not a percentage',()=>{
  assert.equal(qualification({eligibility:{kind:'discretionary'}}).status,'undetermined');
  const q=qualification({eligibility:{kind:'discretionary',plausibility:'Invitation published.'}});
  assert.equal(q.status,'credible_exception');assert.equal(q.percent,null);
});
test('ready view excludes submissions, expired leads, replaced records and unknowns',()=>{
  const rows=[
    base,{...base,id:'pending',submission:{submittedAt:stamp,outcome:'pending'}},
    {...base,id:'old',deadline:'2026-01-01'},
    {...base,id:'replaced',history:[{replacementId:base.id,at:stamp,reason:'Found an equivalent'}]},
    {...base,id:'unknown',eligibility:{kind:'formal',criteria:[]}}
  ];
  assert.deepEqual(rows.filter(o=>isActionable(o,80,'2026-12-09')).map(o=>o.id),[base.id]);
  assert.deepEqual(filterRows(rows,{bucket:'actionable'}).map(o=>o.id),[base.id]);
});
test('rejects duplicate IDs, invalid dates and credential, script or file URL input',()=>{
  assert.match(validate(snapshot([base,base]))[0],/duplicate/);
  assert.match(validate(snapshot([{...base,deadline:'2026-02-30'}]))[0],/calendar date/);
  assert.match(validate(snapshot([{...base,applicationUrl:'javascript:alert(1)'}])).join(' '),/HTTP/);
  for(const u of ['file:///tmp/a','javascript:alert(1)','https://name:secret@example.com','https://'])assert.equal(safeUrl(u),null);
  assert.equal(safeUrl('https://example.com/a'),'https://example.com/a');
  assert.match(validate(JSON.parse('{"schemaVersion":1,"opportunities":[],"__proto__":{}}'))[0],/unsupported/);
});
test('validates replacement and journal links',()=>{
  const history=[{replacementId:'missing',at:stamp,reason:'bigger ask'}];
  assert.match(validate(snapshot([{...base,history}]))[0],/another included/);
  const journal=[{id:'j',title:'A note',body:'Private',status:'draft',visibility:'private',opportunityId:'unknown',createdAt:stamp}];
  assert.match(validate({...snapshot([base]),journal})[0],/Journal link/);
});
test('merges research by ID while retaining local review, state, and journal',()=>{
  const review={interest:4,feedback:'local edit',eligibility:{kind:'formal',criteria:[]}};
  const localOp={...base,review,preparation:{status:'active',budgetMinutes:30},submission:{submittedAt:stamp,outcome:'pending'}};
  const local={...snapshot([localOp]),config:{title:'Mine'},journal:[{id:'j',title:'First',body:'Mine',status:'draft',visibility:'private',createdAt:stamp}]};
  const incoming={...snapshot([{...base,title:'New fact',review:{interest:1},preparation:{minimum:'Incoming'}},sampleRows(2)[1]]),
    config:{title:'Theirs'},journal:[{...local.journal[0],body:'Theirs'}]};
  const merged=mergeImport(local,incoming);
  assert.equal(merged.opportunities.length,2);
  assert.equal(merged.opportunities[0].title,'New fact');assert.deepEqual(merged.opportunities[0].review,review);
  assert.equal(merged.opportunities[0].preparation.budgetMinutes,30);
  assert.equal(merged.opportunities[0].submission.outcome,'pending');
  assert.equal(merged.journal[0].body,'Mine');assert.equal(merged.config.title,'Mine');
  assert.deepEqual(validate(merged),[]);
});
test('only the explicit rejection outcome counts; achievements survive changing outcomes',()=>{
  const achievement={id:'w',type:'creative_work',label:'Finished a short',at:stamp}; const outcomes=['accepted','rejected','pending','unanswered','withdrawn'];
  const rows=sampleRows(5).map((o,i)=>({...o,submission:{submittedAt:stamp,outcome:outcomes[i],achievements:i===3?[achievement]:[]}}));
  const d=dashboard(rows,{});
  assert.equal(d.rejected,1);assert.equal(d.attempts,5);assert.equal(d.accepted,1);assert.equal(d.unanswered,1);assert.deepEqual(d.achievements,[achievement]);
});
test('timebox stores elapsed across separate runs; special projects need budget and room',()=>{
  const after=Date.parse(stamp)+20_000;
  const p={elapsedSeconds:9,runningSince:stamp,effort:'micro',status:'active',budgetMinutes:15};
  assert.equal(elapsed(p,after),29);
  assert.deepEqual(stopped(p,after),{elapsedSeconds:29,effort:'micro',status:'active',budgetMinutes:15});
  const active={...base,preparation:p}, special={...base,id:'special',preparation:{effort:'special',budgetMinutes:60}};
  assert.equal(canStart({...base,preparation:{}},[active],{activeLimit:1}),false);
  assert.equal(canStart(special,[active],{}),true);
  assert.equal(canStart(special,[active],{specialLimit:0}),false);
  assert.equal(canStart({...special,preparation:{effort:'special'}},[],{}),false);
});
test('CSV quotes linebreaks, guards spreadsheet formulae, excludes owner activity',()=>{
  const row={...base,title:'=SUM(1,2)',ask:'first\nsecond "quoted"',review:{feedback:'PRIVATE'}};
  const csv=toCsv([row]);
  assert.match(csv,/"'=SUM\(1,2\)"/);
  assert.doesNotMatch(csv,/PRIVATE/);
  const v=fromCsv(csv);
  assert.equal(v.opportunities[0].title,row.title);assert.equal(v.opportunities[0].ask,row.ask);
  assert.deepEqual(validate(v),[]);
  assert.throws(()=>fromCsv('id,ask\r\nx,"unterminated'),/Unclosed/);
  assert.throws(()=>fromCsv('id,id\r\nx,y\r\n'),/repeated/);
});

test('commitment tiles are independent of shortlists, ratings, and rejection counts',()=>{
  const a={...base,id:'a',review:{interest:5,disposition:'shortlisted'}};
  const b={...base,id:'b'};
  assert.equal(isCommitted(a),false);
  assert.deepEqual(trailheadSlots([a,b]),[]);
  const one={...a,review:commitmentReview(a,[a,b],stamp)};
  const two={...b,review:commitmentReview(b,[b,one],stamp)};
  assert.deepEqual(trailheadSlots([two,one]).map(x=>[x.slot,x.opportunity.id]),[[1,'a'],[2,'b']]);
  assert.equal(one.review.interest,5);
  assert.equal(dashboard([one,two],{}).committed,2);
  assert.equal(dashboard([one,two],{}).rejected,0);
  assert.deepEqual(validate(snapshot([one,two])),[]);
  const rejected={...one,submission:{submittedAt:stamp,outcome:'rejected'}};
  assert.equal(trailheadStatus(rejected),'rejected');
  assert.equal(trailheadSlots([two,rejected])[0].slot,1);
  assert.equal(dashboard([two,rejected],{}).rejected,1);
  const accepted={...two,submission:{submittedAt:stamp,outcome:'accepted'}};
  assert.equal(dashboard([accepted,rejected],{}).rejected,1);
  assert.equal(trailheadStatus(accepted),'accepted');
  const replaced={...one,history:[{replacementId:two.id,at:stamp,reason:'A better fit'}]};
  assert.equal(trailheadStatus(replaced),'replaced');
  assert.equal(trailheadSlots([two,replaced])[0].opportunity.id,'a');
});
test('slots survive sorting and imports; old attempts occupy a tile and collisions are resolved deterministically',()=>{
  const a={...base,id:'a',review:{committedAt:stamp,challengeSlot:4}};
  const b={...base,id:'b',review:{committedAt:stamp,challengeSlot:4}};
  const old={...base,id:'old',submission:{submittedAt:stamp,outcome:'unanswered'}};
  assert.deepEqual(trailheadSlots([b,old,a]).map(x=>[x.slot,x.opportunity.id]),[[1,'b'],[2,'old'],[4,'a']]);
  assert.equal(trailheadStatus(old),'unanswered');
  const c={...base,id:'c'};
  const review=commitmentReview(c,[a,b,old],stamp);
  assert.equal(review.challengeSlot,3);
  const merged=mergeImport(snapshot([a]),snapshot([{...a,title:'Updated research',review:{interest:2}}]));
  assert.equal(merged.opportunities[0].review.challengeSlot,4);
  assert.deepEqual(validate({...snapshot([a]),config:{view:'cards',cardSize:'small'}}),[]);
});
test('interest, effort, eligibility and committed filters combine without counting bookmarks as commitments',()=>{
  const a={...base,id:'a',review:{interest:5,committedAt:stamp,challengeSlot:1},preparation:{effort:'small'}};
  const b={...base,id:'b',review:{bookmarked:true},preparation:{effort:'micro'}};
  assert.deepEqual(filterRows([a,b],{bucket:'committed',interest:'5',effort:'small'}).map(o=>o.id),['a']);
  assert.deepEqual(filterRows([a,b],{bucket:'all',interest:'unrated',effort:'micro'}).map(o=>o.id),['b']);
  assert.equal(filterRows([a,b],{bucket:'all',eligibility:'qualified'}).length,2);
});

test('demo progress illustrates all states without overwriting an existing demo attempt',()=>{
  const rows=seedDemoProgress(sampleRows(22));
  assert.deepEqual(validate(snapshot(rows)),[]);
  assert.equal(trailheadSlots(rows).length,9);
  assert.equal(dashboard(rows,{}).attempts,5);
  assert.equal(dashboard(rows,{}).accepted,1);
  assert.equal(dashboard(rows,{}).rejected,1);
  assert.equal(new Set(trailheadSlots(rows).map(x=>trailheadStatus(x.opportunity))).size,9);
  assert.deepEqual(seedDemoProgress(rows),rows);
  assert.equal(sampleRows(22).some(isCommitted),false);
});
test('carousel and independent grid size are optional compatible configuration',()=>{
  for(const view of ['cards','list','carousel'])for(const gridColumns of [0,2,3,4,5]){
    assert.deepEqual(validate({...snapshot([]),config:{view,gridColumns,cardSize:'small'}}),[]);
  }
  assert.notEqual(validate({...snapshot([]),config:{gridColumns:99}}).length,0);
});

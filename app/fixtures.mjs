export function sampleRows(count=22){
  const examples=[
    ['Porchlight Story Circle','Example Neighborhood Stage','Storytelling','Pitch a five-minute true story for a small stage.','A first live performance and feedback from another storyteller.','Rehearse one scene, not a finished essay.'],
    ['One Hour in the Sound Room','Example City Library','Exploration','Ask to observe a community recording session.','See what a sound producer does before recording your own work.','Show up with one question and permission to observe.'],
    ['The Pocket Project Fund','Example Makers Trust','Funding','Ask for materials to test a collect-and-share neighborhood history project.','Try out a tiny public installation without personally funding all of it.','Because it is small enough to finish this month.'],
    ['A Postcard-Length Essay','Example Corner Review','Creative arts','Submit a short first-person essay for the next theme issue.','Develop, send and possibly publish a short piece.','There is no need to become a full-time writer first.'],
    ['The Map Table','Example Commons', 'Civic','Ask to bring one local mobility issue to a community map session.','Practice turning lived experience into a setting where residents have a say.','One useful observation is better than a big slide deck.'],
    ['Field Notes for Beginners','Example Learning Lab','Education','Ask to observe one community learning session and try a field note.','Learn from a research team without enrolling in a long course.','A practical way to test an unfamiliar interest.'],
    ['Working in Pairs','Example Craft Guild','Partnerships','Pitch one tiny co-creation session to a different kind of maker.','Practice a new collaboration style and keep one artifact.','A two-hour experiment is enough.'],
    ['Behind the Curtain','Example Small Theater','Moonshots','Ask to shadow a theater technician during one rehearsal.','Gain a new view of a room you only know as an audience member.','One rehearsal to learn a little about a craft.']
  ];
  return Array.from({length:count},(_,i)=>{
    const [title,organization,category,ask,outcome,why]=examples[i%examples.length];
    const sampleNumber=Math.floor(i/examples.length)+1, variant=i%11;
    const o={
      id:'demo-'+String(i+1).padStart(4,'0'),title:sampleNumber===1?title:title+' · '+sampleNumber,organization,category,ask,outcome,why,
      description:'Synthetic example only. This is not a real opportunity or organization.',
      availability:variant===10?'upcoming':variant===9?'unverified':i%3===1?'discretionary':'rolling',mode:i%2?'online':'onsite',
      location:i%2?'Online':'Example City', applicationUrl:'https://example.invalid/atlas/'+(i+1),
      requirements:'Example only: verify the actual organizer rules before acting on a real opportunity.',
      cost:'No real fee — synthetic data.', commitment:'One small experience, to be confirmed.',
      firstAction:'Make one useful first move and keep it within your chosen timebox.',authorship:'Use your own words and check the program’s rules.',
      sources:[{label:'Synthetic source',url:'https://example.invalid/atlas/'+(i+1),note:'Reserved example domain; not a real source.'}],
      preparation:{effort:i%4===0?'micro':i%4===1?'small':'medium',minimum:'A short, honest ask and one useful example.',steps:['Review the requirements','Write down one concrete ask']},
      eligibility:i%3===1?{kind:'discretionary',plausibility:'Synthetic example of a published route that invites this kind of request.'}:{kind:'formal',criteria:[
        {id:'elig-'+i+'-1',label:'Mandatory eligibility',required:true,status:variant===9?'unknown':variant===8?'unmet':'met',evidence:'Synthetic verification.'},
        {id:'elig-'+i+'-2',label:'A relevant example',required:false,status:'met',evidence:'Synthetic sample.'}
      ]}
    };
    return o;
  });
}

/** Exercise the status board without turning sample data into real activity. */
export function seedDemoProgress(rows){
  if(rows.some(o=>o.review?.committedAt||o.review?.challengeSlot||o.submission||['active','deferred','simplified','finished'].includes(o.preparation?.status)))return rows;
  const choices=['committed','preparing','pending','accepted','rejected','unanswered','deferred','withdrawn','replaced'];
  const stamp='2026-12-01T12:00:00.000Z';
  return rows.map((o,i)=>{
    const status=choices[i-8];if(!status)return o;
    const result={...o,availability:'rolling',eligibility:o.eligibility?.kind==='formal'?{...o.eligibility,criteria:o.eligibility.criteria.map(c=>({...c,status:'met'}))}:o.eligibility,review:{...o.review,committedAt:stamp,challengeSlot:i-7}};
    if(status==='preparing'||status==='deferred')result.preparation={...o.preparation,status:status==='preparing'?'active':'deferred',budgetMinutes:30,elapsedSeconds:0};
    if(['pending','accepted','rejected','unanswered','withdrawn'].includes(status)){
      result.submission={submittedAt:stamp,outcome:status,achievements:[],note:'Synthetic demonstration only.'};
      result.preparation={...o.preparation,status:'finished'};
    }
    if(status==='replaced'&&rows[i+1])result.history=[{replacementId:rows[i+1].id,at:stamp,reason:'Synthetic replacement example.'}];
    return result;
  });
}

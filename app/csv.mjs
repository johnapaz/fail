const columns=['id','title','organization','category','ask','outcome','availability','deadline','verifiedAt','applicationUrl','why','firstAction','requirements','location','mode','cost','commitment','authorship','description','idea'];
// Add a single reversible apostrophe for cells that might be treated as spreadsheet formulae.
const quote=value=>{
  const text=String(value??'');
  const guarded=/^(?:[\s]*[=+\-@]|')/.test(text)? "'"+text:text;
  return '"'+guarded.replaceAll('"','""')+'"';
};
export function toCsv(opportunities){
  return [columns.join(','),...opportunities.map(o=>columns.map(k=>quote(o[k])).join(','))].join('\r\n')+'\r\n';
}
export function fromCsv(source){
  const rows=[];let row=[],value='',quoted=false,ended=false;
  const input=source.replace(/^\uFEFF/,'');
  const emit=()=>{row.push(value);value='';ended=false;};
  for(let i=0;i<input.length;i++){
    const ch=input[i];
    if(quoted){
      if(ch==='"'&&input[i+1]==='"'){value+='"';i++;}
      else if(ch==='"'){quoted=false;ended=true;}
      else value+=ch;
    }else if(ch===','){emit();}
    else if(ch==='\r'||ch==='\n'){
      if(ch==='\r'&&input[i+1]==='\n')i++;
      emit(); rows.push(row);row=[];
    }else if(ch==='"' && !value&&!ended){quoted=true;}
    else if(ended||ch==='"'){throw new Error('Malformed CSV quoting.');}
    else value+=ch;
  }
  if(quoted)throw new Error('Unclosed CSV quote.');
  if(value||row.length||ended){emit();rows.push(row);}
  const header=rows.shift()??[];
  if(!header.length||new Set(header).size!==header.length||header.some(k=>!columns.includes(k)))throw new Error('Unsupported or repeated CSV columns.');
  return {schemaVersion:1,opportunities:rows.filter(r=>r.some(Boolean)).map((values,i)=>{
    if(values.length!==header.length)throw new Error('Incorrect number of cells on CSV row '+(i+2)+'.');
    return Object.fromEntries(header.map((key,j)=>[key,values[j]]).filter(([,v])=>v!=='').map(([key,v])=>[key,/^'(?:[\s]*[=+\-@]|')/.test(v)?v.slice(1):v]));
  })};
}

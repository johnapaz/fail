export function openStore(indexedDB=globalThis.indexedDB){
  return new Promise((resolve,reject)=>{
    if(!indexedDB){reject(new Error('This browser does not allow local database storage.'));return;}
    const request=indexedDB.open('fail.private.v1',1);
    request.onupgradeneeded=()=>request.result.createObjectStore('entries',{keyPath:'key'});
    request.onerror=()=>reject(request.error);
    request.onblocked=()=>reject(new Error('Close another FAIL tab and reload.'));
    request.onsuccess=()=>resolve(makeStore(request.result));
  });
}
function makeStore(db){
  db.onversionchange=()=>db.close();
  function write(fn){
    return new Promise((resolve,reject)=>{
      try{
        const tx=db.transaction('entries','readwrite');
        tx.oncomplete=()=>resolve();
        tx.onerror=()=>reject(tx.error);
        tx.onabort=()=>reject(tx.error??new Error('Local save aborted.'));
        fn(tx.objectStore('entries'));
      }catch(e){reject(e);}
    });
  }
  function meta(s){return {key:'meta',value:{schemaVersion:1,profile:s.profile??{},config:s.config??{}}};}
  function item(type,obj){return {key:type+':'+obj.id,value:obj};}
  return {
    read(){
      return new Promise((resolve,reject)=>{
        const tx=db.transaction('entries','readonly'), req=tx.objectStore('entries').getAll();
        req.onerror=()=>reject(req.error);
        req.onsuccess=()=>{
          const metaRow=req.result.find(x=>x.key==='meta');
          if(!metaRow){resolve(null);return;}
          resolve({...metaRow.value,opportunities:req.result.filter(x=>x.key.startsWith('opportunity:')).map(x=>x.value),journal:req.result.filter(x=>x.key.startsWith('journal:')).map(x=>x.value)});
        };
      });
    },
    writeSnapshot(s){return write(os=>{os.clear();os.put(meta(s));for(const o of s.opportunities)os.put(item('opportunity',o));for(const j of s.journal??[])os.put(item('journal',j));});},
    writeMeta(s){return write(os=>os.put(meta(s)));},
    writeOpportunities(...rows){return write(os=>{for(const o of rows)os.put(item('opportunity',o));});},
    writeJournal(j){return write(os=>os.put(item('journal',j)));}
  };
}

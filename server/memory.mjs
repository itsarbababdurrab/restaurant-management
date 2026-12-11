export function memoryStore(){
 const rows=new Map(),attempts=new Map();
 return {
  async get(id){return structuredClone(rows.get(id)??null);},
  async create(id,row){if(rows.has(id))return false;rows.set(id,structuredClone(row));return true;},
  async save(id,revision,row){if(rows.get(id)?.revision!==revision)return false;rows.set(id,structuredClone(row));return true;},
  async attempt(id){
   const last=attempts.get(id), now=Date.now();
   const entry=last&&last.expires>now?last:{count:0,expires:now+600000};
   entry.count++;attempts.set(id,entry);return entry.count;
  }
 };
}

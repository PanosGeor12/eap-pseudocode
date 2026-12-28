// ===== Διερμηνέας (generator → επιτρέπει debugger βήμα-βήμα) =====
class RErr extends Error{constructor(msg,line,hint){super(msg);this.line=line;this.hint=hint;}}
function cloneArr(a){return {dims:a.dims,of:a.of,data:a.data.slice()};}
function fmtVal(v){if(v===undefined)return '—';if(v===null)return 'NIL';if(typeof v==='object'&&v.f)return '→#'+v.id;if(typeof v==='boolean')return v?'TRUE':'FALSE';
  if(typeof v==='number')return Number.isInteger(v)?String(v):String(Number(v.toFixed(6)));return String(v);}
function hasCall(e){if(!e)return false;if(e._hc!==undefined)return e._hc;let r=false;
  if(e.k==='call')r=true;else if(e.k==='bin')r=hasCall(e.l)||hasCall(e.r);else if(e.k==='un')r=hasCall(e.e);
  else if(e.k==='var')r=e.idx.some(hasCall);else if(e.k==='field')r=hasCall(e.base)||e.idx.some(hasCall);else if(e.k==='deref')r=hasCall(e.base);return e._hc=r;}
const isChars=a=>a&&a.dims&&a.of==='CHAR'&&a.dims.length===1;
const charsToStr=a=>{const k=a.data.indexOf(undefined);return (k<0?a.data:a.data.slice(0,k)).join('');};
function strToChars(a,v,name,line){if(String(v).length>a.data.length)throw new RErr(`Το κείμενο «${v}» έχει ${String(v).length} χαρακτήρες αλλά ο πίνακας «${name}» χωράει ${a.data.length}.`,line);a.data.fill(undefined);[...String(v)].forEach((c,i)=>a.data[i]=c);}
class Interp{
  constructor(prog){this.prog=prog;this.consts=new Map();this.subs=new Map(prog.subs.map(s=>[s.name,s]));
    this.frames=[];this.steps=0;this.maxSteps=3000000;this.maxDepth=1500;this.out='';this.nid=0;this.heap=[];this.types=new Map((prog.types||[]).map(t=>[t.name,t]));}
  nodeGet(n,e,idx){if(n===undefined)throw new RErr('Ο δείκτης δεν έχει πάρει τιμή (δεν αρχικοποιήθηκε).',e.line,'Δώσε του τιμή: NIL ή ΥΠΟΛΟΓΙΣΕ ΔΗΜΙΟΥΡΓΗΣΕ-ΚΟΜΒΟ(...).');
    if(n===null)throw new RErr(`Πρόσβαση στο πεδίο «${e.field}» μέσω NIL.`,e.line,'Ο δείκτης δείχνει σε τίποτα· έλεγξε  δείκτης <> NIL  πριν από το ^.');
    const cell=n.f[e.field];if(e.idx.length){const a=cell.val;const c={val:a};const o=this.offset(c,idx,e.field,e.line);const v=a.data[o];if(v===undefined)throw new RErr(`Το στοιχείο ${e.field}[${idx.join(',')}] δεν έχει τιμή.`,e.line);return v;}
    if(cell.val===undefined)throw new RErr(`Το πεδίο «${e.field}» του κόμβου #${n.id} δεν έχει πάρει τιμή.`,e.line,'Δώσε τιμή στο πεδίο μετά τη δημιουργία του κόμβου.');return isChars(cell.val)?charsToStr(cell.val):cell.val;}
  newNode(tname){const td=this.types.get(tname);const n={id:++this.nid,type:tname,f:{}};for(const f of td.fields)n.f[f.name]={type:f.type,val:this.mkVal(f.type)};this.heap.push(n);return n;}
  // --- μνήμη ---
  mkVal(t){if(t.k!=='ARRAY')return undefined;
    const dims=t.dims.map(([lo,hi])=>{const a=this.evs(lo),b=this.evs(hi);return {lo:a,hi:b};});
    let n=1;for(const d of dims)n*=Math.max(0,d.hi-d.lo+1);return {dims,of:t.of.k,data:new Array(n).fill(undefined)};}
  newFrame(name){const f={name,vars:new Map(),line:0,callLine:0};this.frames.push(f);return f;}
  declare(f,decls){/* heap items live in this.heap */ for(const d of decls)for(const n of d.names)f.vars.set(n.name,{type:d.type,val:this.mkVal(d.type)});}
  cell(name,line){const f=this.frames[this.frames.length-1];
    if(f.vars.has(name))return f.vars.get(name);
    if(this.consts.has(name))return {type:{k:'CONST'},val:this.consts.get(name),isConst:true};
    throw new RErr(`Η μεταβλητή «${name}» δεν υπάρχει.`,line);}
  offset(c,idx,name,line){const a=c.val;if(!a||!a.dims)throw new RErr(`Η «${name}» δεν είναι πίνακας.`,line);
    let off=0;for(let i=0;i<a.dims.length;i++){const d=a.dims[i],x=idx[i];
      if(!Number.isInteger(x))throw new RErr(`Ο δείκτης του «${name}» δεν είναι ακέραιος (${fmtVal(x)}).`,line);
      if(x<d.lo||x>d.hi)throw new RErr(`Δείκτης εκτός ορίων: ${name}[${idx.join(',')}] — επιτρέπονται ${a.dims.map(q=>q.lo+'..'+q.hi).join(', ')}.`,line,'Έλεγξε τα όρια του ΓΙΑ/ΕΝΟΣΩ ή την αρχική τιμή του δείκτη.');
      off=off*(d.hi-d.lo+1)+(x-d.lo);}return off;}
  // --- εκφράσεις (σύγχρονες, χωρίς κλήσεις) ---
  evs(e){switch(e.k){
    case 'num':return e.v;case 'str':return e.v;case 'bool':return e.v;case 'eoln':return '\n';
    case 'var':{const c=this.cell(e.name,e.line);
      if(e.idx.length===0){if(c.val===undefined)throw new RErr(`Η μεταβλητή «${e.name}» χρησιμοποιείται χωρίς να έχει πάρει τιμή.`,e.line,'Αρχικοποίησέ την (π.χ. με καταχώριση ή ΔΙΑΒΑΣΕ) πριν τη διαβάσεις.');return isChars(c.val)?charsToStr(c.val):c.val;}
      const idx=e.idx.map(x=>this.evs(x));const v=c.val.data[this.offset(c,idx,e.name,e.line)];
      if(v===undefined)throw new RErr(`Το στοιχείο ${e.name}[${idx.join(',')}] δεν έχει πάρει τιμή.`,e.line);return v;}
    case 'nil':return null;
    case 'deref':{const v=this.evs(e.base);if(v===undefined||v===null)throw new RErr(v===null?'Αποαναφορά του NIL.':'Ο δείκτης δεν έχει τιμή.',e.line);return v;}
    case 'field':return this.nodeGet(this.evs(e.base),e,e.idx.map(x=>this.evs(x)));
    case 'un':{const v=this.evs(e.e);return e.op==='NOT'?!v:-v;}
    case 'bin':{if(e.op==='AND'){const a=this.evs(e.l);return a?this.evs(e.r):false;}
      if(e.op==='OR'){const a=this.evs(e.l);return a?true:this.evs(e.r);}
      return this.binop(e.op,this.evs(e.l),this.evs(e.r),e.line);}
    }throw new RErr('Έκφραση με κλήση συνάρτησης σε σύγχρονο περιβάλλον.',e.line);}
  binop(op,a,b,line){switch(op){
    case '+':return typeof a==='string'?a+b:a+b;case '-':return a-b;case '*':return a*b;
    case '/':if(b===0)throw new RErr('Διαίρεση με το μηδέν.',line,'Έλεγξε τον διαιρέτη πριν από τη διαίρεση.');return a/b;
    case 'DIV':if(b===0)throw new RErr('Διαίρεση με το μηδέν (DIV).',line);return Math.trunc(a/b);
    case 'MOD':if(b===0)throw new RErr('Διαίρεση με το μηδέν (MOD).',line);return a%b;
    case '=':return a===b;case '<>':return a!==b;case '<':return a<b;case '<=':return a<=b;case '>':return a>b;case '>=':return a>=b;}}
  *ev(e){if(!hasCall(e))return this.evs(e);
    switch(e.k){
      case 'call':return yield* this.callFn(e);
      case 'deref':return yield* this.ev(e.base);
      case 'field':{const n=yield* this.ev(e.base);const idx=[];for(const x of e.idx)idx.push(yield* this.ev(x));return this.nodeGet(n,e,idx);}
      case 'un':{const v=yield* this.ev(e.e);return e.op==='NOT'?!v:-v;}
      case 'bin':{if(e.op==='AND'){const a=yield* this.ev(e.l);return a?yield* this.ev(e.r):false;}
        if(e.op==='OR'){const a=yield* this.ev(e.l);return a?true:yield* this.ev(e.r);}
        const a=yield* this.ev(e.l),b=yield* this.ev(e.r);return this.binop(e.op,a,b,e.line);}
      case 'var':{const idx=[];for(const x of e.idx)idx.push(yield* this.ev(x));const c=this.cell(e.name,e.line);
        const v=c.val.data[this.offset(c,idx,e.name,e.line)];if(v===undefined)throw new RErr(`Το στοιχείο ${e.name}[${idx.join(',')}] δεν έχει τιμή.`,e.line);return v;}
    }}
  coerce(type,v,name,line){if(type.k==='INTEGER'){if(typeof v==='number'&&!Number.isInteger(v))throw new RErr(`Η τιμή ${fmtVal(v)} (REAL) δεν χωράει στην ακέραια «${name}».`,line,'Χρησιμοποίησε DIV για ακέραια διαίρεση ή δήλωσε τη μεταβλητή REAL.');}
    return v;}
  *store(target,v,line){
    if(target.k==='field'){const n=yield* this.ev(target.base);
      if(n===undefined)throw new RErr('Ο δείκτης δεν έχει πάρει τιμή.',line,'Δώσε του τιμή: NIL ή ΥΠΟΛΟΓΙΣΕ ΔΗΜΙΟΥΡΓΗΣΕ-ΚΟΜΒΟ(...).');
      if(n===null)throw new RErr(`Εγγραφή στο πεδίο «${target.field}» μέσω NIL.`,line,'Δημιούργησε πρώτα κόμβο με ΥΠΟΛΟΓΙΣΕ ΔΗΜΙΟΥΡΓΗΣΕ-ΚΟΜΒΟ.');
      const cell=n.f[target.field];const bt=cell.type.k==='ARRAY'?cell.type.of:cell.type;
      if(target.idx.length===0){if(isChars(cell.val))strToChars(cell.val,v,target.field,line);else cell.val=this.coerce(bt,v,target.field,line);return;}
      const idx=[];for(const x of target.idx)idx.push(yield* this.ev(x));cell.val.data[this.offset(cell,idx,target.field,line)]=this.coerce(bt,v,target.field,line);return;}
    const c=this.cell(target.name,line);
    if(c.isConst)throw new RErr(`Η «${target.name}» είναι σταθερά.`,line);
    const bt=c.type.k==='ARRAY'?c.type.of:c.type;
    if(target.idx.length===0){if(isChars(c.val)){strToChars(c.val,v,target.name,line);return;}if(c.type.k==='ARRAY')throw new RErr('Καταχώριση σε ολόκληρο πίνακα.',line);c.val=this.coerce(bt,v,target.name,line);return;}
    const idx=[];for(const x of target.idx)idx.push(yield* this.ev(x));
    c.val.data[this.offset(c,idx,target.name,line)]=this.coerce(bt,v,target.name,line);}
  // --- κλήσεις υποπρογραμμάτων ---
  *bindArgs(sb,args,line){
    const caller=this.frames[this.frames.length-1];const bound=[];
    for(let i=0;i<sb.params.length;i++){const p=sb.params[i],a=args[i];
      const ty=sb.inT[p.name]||sb.outT[p.name];if(!a)throw new RErr(`Λείπει το όρισμα ${i+1} της «${sb.name}».`,line);
      const ex=a.e, isRef=a.ref||false;
      if(isRef&&ex.k==='var'){const c=this.cell(ex.name,line);
        if(ex.idx.length===0)bound.push([p.name,c.type.k==='ARRAY'||!c.isConst?c:c,ty]);
        else{const idx=[];for(const x of ex.idx)idx.push(yield* this.ev(x));const o=this.offset(c,idx,ex.name,line),arr=c.val;
          bound.push([p.name,{type:ty,get val(){return arr.data[o];},set val(v){arr.data[o]=v;}},ty]);}}
      else{const v=yield* this.evArg(ex);bound.push([p.name,{type:ty,val:v},ty]);}}
    return bound;}
  *evArg(ex){if(ex.k==='var'&&ex.idx.length===0){const c=this.cell(ex.name,ex.line);if(c.val&&c.val.dims)return cloneArr(c.val);if(c.val===undefined)throw new RErr(`Η «${ex.name}» δεν έχει τιμή και περνά ως όρισμα.`,ex.line);return c.val;}
    return yield* this.ev(ex);}
  *invoke(sb,args,line){
    if(this.frames.length>=this.maxDepth)throw new RErr('Υπερβολικά βαθιά αναδρομή (stack overflow).',line,'Η αναδρομή δεν φτάνει ποτέ στη βασική περίπτωση (συνθήκη τερματισμού).');
    const bound=yield* this.bindArgs(sb,args,line);const f=this.newFrame(sb.name);f.callLine=line;
    for(const [n,c] of bound)f.vars.set(n,c);
    this.declare(f,sb.vars);if(sb.kind==='F')f.vars.set(sb.name,{type:sb.rtype,val:undefined});
    yield {ev:'call',name:sb.name,line};
    try{yield* this.block(sb.body);}finally{}
    let ret;if(sb.kind==='F'){ret=f.vars.get(sb.name).val;if(ret===undefined)throw new RErr(`Η συνάρτηση «${sb.name}» τερμάτισε χωρίς να δώσει τιμή.`,f.line);}
    this.frames.pop();yield {ev:'ret',name:sb.name,line:this.frames[this.frames.length-1].line,value:ret};return ret;}
  *callFn(e){const sb=this.subs.get(e.name);if(!sb)throw new RErr(`Άγνωστη συνάρτηση «${e.name}».`,e.line);return yield* this.invoke(sb,e.args.map(x=>({e:x,ref:false})),e.line);}
  // --- εντολές ---
  *block(stmts){for(const s of stmts)yield* this.exec(s);}
  *exec(s){const f=this.frames[this.frames.length-1];f.line=s.line;
    if(++this.steps>this.maxSteps)throw new RErr('Ξεπεράστηκε το όριο εκτελέσεων — πιθανή ατέρμονη επανάληψη.',s.line,'Έλεγξε ότι η μεταβλητή της συνθήκης αλλάζει μέσα στο βρόχο.');
    yield {ev:'line',line:s.line,kind:s.k};
    switch(s.k){
      case 'assign':{const v=yield* this.ev(s.expr);
        if(this.isRet(s,f))f.vars.get(s.target.name).val=v;else yield* this.store(s.target,v,s.line);break;}
      case 'newnode':{const tt=s.target.k==='var'?this.cell(s.target.name,s.line).type:null;let tn=null;
        if(tt&&tt.k==='POINTER'&&tt.to.k==='REC')tn=tt.to.name;else if(s.target.k==='field'){const nb=yield* this.ev(s.target.base);if(nb&&nb.f[s.target.field]){const ft=nb.f[s.target.field].type;if(ft.k==='POINTER'&&ft.to.k==='REC')tn=ft.to.name;}}
        if(!tn)throw new RErr('Η ΔΗΜΙΟΥΡΓΗΣΕ-ΚΟΜΒΟ θέλει δείκτη προς τύπο κόμβου.',s.line);
        yield* this.store(s.target,this.newNode(tn),s.line);break;}
      case 'read':for(const t of s.targets){let c;if(t.k==='var')c=this.cell(t.name,s.line);else{const b=yield* this.ev(t.base);if(!b||!b.f||!b.f[t.field])throw new RErr('Ο δείκτης δεν δείχνει σε κόμβο.',s.line,'Δημιούργησε πρώτα κόμβο με ΥΠΟΛΟΓΙΣΕ ΔΗΜΙΟΥΡΓΗΣΕ-ΚΟΜΒΟ.');c=b.f[t.field];}
        const nmv=t.k==='var'?t.name:t.field,bk=c.type.k==='ARRAY'?(isChars(c.val)&&!t.idx.length?'STRING':c.type.of.k):c.type.k;
        const raw=yield {ev:'need',name:nmv,type:bk,line:s.line};const v=this.parseIn(raw,bk,nmv,s.line);yield* this.store(t,v,s.line);}break;
      case 'print':{let txt=s.args.length?'':'\n';for(const a of s.args)txt+=fmtVal(yield* this.ev(a));this.out+=txt;yield {ev:'out',text:txt};break;}
      case 'if':{const c=yield* this.ev(s.cond);if(c)yield* this.block(s.then);else if(s.else)yield* this.block(s.else);break;}
      case 'while':while(yield* this.ev(s.cond)){yield* this.block(s.body);f.line=s.line;if(++this.steps>this.maxSteps)throw new RErr('Πιθανή ατέρμονη επανάληψη (ΕΝΟΣΩ).',s.line);yield {ev:'line',line:s.line,kind:'while'};}break;
      case 'repeat':do{yield* this.block(s.body);f.line=s.line;if(++this.steps>this.maxSteps)throw new RErr('Πιθανή ατέρμονη επανάληψη (ΕΠΑΝΑΛΑΒΕ).',s.line);}while(!(yield* this.ev(s.cond)));break;
      case 'for':{const a=yield* this.ev(s.from),b=yield* this.ev(s.to),st=s.step?yield* this.ev(s.step):1;
        if(st===0)throw new RErr('Το ΒΗΜΑ είναι 0.',s.line);const c=this.cell(s.v,s.line);
        for(let i=a;st>0?i<=b:i>=b;i+=st){c.val=i;yield* this.block(s.body);f.line=s.line;if(++this.steps>this.maxSteps)throw new RErr('Πιθανή ατέρμονη επανάληψη (ΓΙΑ).',s.line);}
        break;}
      case 'pcall':{const sb=this.subs.get(s.name);if(!sb)throw new RErr(`Άγνωστη διαδικασία «${s.name}».`,s.line);yield* this.invoke(sb,s.args,s.line);break;}
    }}
  isRet(s,f){return s.isRet===true||(f.name===s.target.name&&this.subs.has(f.name)&&this.subs.get(f.name).kind==='F'&&s.target.idx.length===0);}
  parseIn(raw,type,name,line){const bad=()=>new RErr(`Μη έγκυρη είσοδος «${raw}» για τη «${name}» (${type}).`,line);
    if(type==='INTEGER'){if(!/^[+-]?\d+$/.test(raw))throw bad();return parseInt(raw,10);}
    if(type==='REAL'){const v=Number(String(raw).replace(',','.'));if(raw===''||isNaN(v))throw bad();return v;}
    if(type==='BOOLEAN'){const u=String(raw).toUpperCase();if(u!=='TRUE'&&u!=='FALSE')throw bad();return u==='TRUE';}
    return String(raw);}
  *main(){
    const g=this.newFrame('ΚΥΡΙΟ');
    for(const c of this.prog.consts)this.consts.set(c.name,this.evs(c.expr));
    this.declare(g,this.prog.vars);
    yield {ev:'start'};
    yield* this.block(this.prog.body);
    yield {ev:'end'};}
}

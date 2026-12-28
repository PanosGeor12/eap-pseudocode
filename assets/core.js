// ===== Λεκτικός αναλυτής =====
const LOOK = {Α:'A',Β:'B',Ε:'E',Ζ:'Z',Η:'H',Ι:'I',Κ:'K',Μ:'M',Ν:'N',Ο:'O',Ρ:'P',Τ:'T',Υ:'Y',Χ:'X'};
function norm(s){return s.toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/ς/g,'Σ').replace(/Σ/g,'Σ');}
function latinize(s){return s.replace(/[Α-Ω]/g,c=>LOOK[c]||c);}
const GREEK_KW = new Set(['ΑΛΓΟΡΙΘΜΟΣ','ΣΤΑΘΕΡΕΣ','ΔΕΔΟΜΕΝΑ','ΑΡΧΗ','ΤΕΛΟΣ','ΕΑΝ','ΤΟΤΕ','ΑΛΛΙΩΣ','ΕΑΝ-ΤΕΛΟΣ','ΓΙΑ','ΕΩΣ','ΜΕ','ΒΗΜΑ','ΕΠΑΝΑΛΑΒΕ','ΓΙΑ-ΤΕΛΟΣ','ΕΝΟΣΩ','ΕΝΟΣΩ-ΤΕΛΟΣ','ΜΕΧΡΙ','ΔΙΑΒΑΣΕ','ΤΥΠΩΣΕ','ΣΥΝΑΡΤΗΣΗ','ΔΙΑΔΙΚΑΣΙΑ','ΔΙΕΠΑΦΗ','ΕΙΣΟΔΟΣ','ΕΞΟΔΟΣ','ΥΠΟΛΟΓΙΣΕ','ΤΕΛΟΣ-ΣΥΝΑΡΤΗΣΗΣ','ΤΕΛΟΣ-ΔΙΑΔΙΚΑΣΙΑΣ','ΤΥΠΟΙ','ΔΗΜΙΟΥΡΓΗΣΕ-ΚΟΜΒΟ']);
const LATIN_KW = new Set(['AND','OR','NOT','DIV','MOD','TRUE','FALSE','OF','ARRAY','INTEGER','REAL','CHAR','BOOLEAN','STRING','EOLN','NIL','POINTER','LIST']);
const GL={Α:['A'],Β:['B'],Γ:['G'],Δ:['D'],Ε:['E'],Ζ:['Z'],Η:['H','I'],Θ:['TH'],Ι:['I'],Κ:['K'],Λ:['L'],Μ:['M'],Ν:['N'],Ξ:['X'],Ο:['O'],Π:['P'],Ρ:['R'],Σ:['S'],Τ:['T'],Υ:['Y','U'],Φ:['F'],Χ:['X','CH'],Ψ:['PS'],Ω:['W','O']};
const LATKEY=new Map();
(function(){for(const k of GREEK_KW){if(k.includes('-')||k.length<3||k==='ΤΕΛΟΣ')continue;let outs=[''];for(const ch of k){const o=GL[ch]||[ch];const n=[];for(const a of outs)for(const b of o)n.push(a+b);outs=n;}for(const o of outs)LATKEY.set(o,k);}})();
// ίδια εμφάνιση, άλλο αλφάβητο: EAN-TEΛΟΣ, TOTE, MEXΡΙ (εμφανίζονται και στα παραδείγματα του ΕΑΠ)
const TOGREEK=Object.fromEntries(Object.entries(LOOK).map(([g,l])=>[l,g]));
function greekize(s){return s.replace(/[A-Z]/g,c=>TOGREEK[c]||c);}
// Ονόματα με παύλα (X-1, MAX-2, AKER-LIST): ενώνονται μόνο αν έχουν δηλωθεί έτσι· αλλιώς το «-» είναι αφαίρεση.
function joinHyphens(toks){
  const adj=(a,b)=>a.line===b.line&&a.end===b.col;
  const run=i=>{let j=i;while(toks[j+1]&&toks[j+1].t==='op'&&toks[j+1].v==='-'&&toks[j+2]&&['id','num','kw'].includes(toks[j+2].t)&&adj(toks[j],toks[j+1])&&adj(toks[j+1],toks[j+2]))j+=2;return j;};
  const text=(i,j)=>toks.slice(i,j+1).map(t=>t.v).join('');
  const names=new Set();let decl=false,br=0,algo=-1;
  toks.forEach((t,i)=>{
    if(t.t==='kw'){if(['ΣΤΑΘΕΡΕΣ','ΤΥΠΟΙ','ΔΕΔΟΜΕΝΑ','ΕΙΣΟΔΟΣ','ΕΞΟΔΟΣ'].includes(t.v))decl=true;else if(['ΑΡΧΗ','ΣΥΝΑΡΤΗΣΗ','ΔΙΑΔΙΚΑΣΙΑ'].includes(t.v))decl=false;br=0;}
    const pv=toks[i-1];
    if(pv&&pv.t==='kw'&&pv.v==='ΑΛΓΟΡΙΘΜΟΣ'&&['id','num','kw'].includes(t.t)&&t.line===pv.line)algo=i;
    if(t.t==='op'){if(t.v==='['||t.v==='(')br++;if(t.v===']'||t.v===')')br--;}
    if(t.t!=='id')return;const j=run(i);if(j===i)return;
    if(pv&&pv.t==='kw'&&(pv.v==='ΣΥΝΑΡΤΗΣΗ'||pv.v==='ΔΙΑΔΙΚΑΣΙΑ'))names.add(text(i,j));
    const nx=toks[j+1];
    if(decl&&!br&&nx&&nx.t==='op'&&[':',',','='].includes(nx.v)&&!(pv&&pv.t==='op'&&['=','-','+','*','/'].includes(pv.v)))names.add(text(i,j));});
  if(!names.size&&algo<0)return toks;
  const out=[],map=[];
  for(let i=0;i<toks.length;){let j=i;
    if(i===algo)j=run(i);
    else if(toks[i].t==='id'){for(let k=run(i);k>i;k-=2)if(names.has(text(i,k))){j=k;break;}}
    for(let k=i;k<=j;k++)map[k]=out.length;
    const f=toks[i],l=toks[j];
    out.push(i===algo||j>i?{t:'id',v:text(i,j),raw:toks.slice(i,j+1).map(t=>t.raw||t.v).join(''),line:f.line,col:f.col,end:l.end}:f);i=j+1;}
  map[toks.length]=out.length;
  for(const c of toks.comments)c.ti=map[c.ti];
  out.comments=toks.comments;return out;
}

function lex(src, diags){
  const toks=[], comments=[]; toks.comments=comments; let i=0, line=1, col=1;
  // σχόλια: ti = θέση της επόμενης λεκτικής μονάδας, own = μόνο του στη γραμμή (για τη μεταφορά τους στη C)
  const note=(from,l0,c0)=>{const last=toks[toks.length-1];comments.push({text:src.slice(from,i).trimEnd(),ti:toks.length,own:!last||last.line!==l0,line:l0,col:c0});};
  const seenLook=new Set();
  const n=src.length;
  const push=t=>{t.end=col;toks.push(t);};
  const adv=(k=1)=>{for(let j=0;j<k;j++){if(src[i]==='\n'){line++;col=1}else col++;i++;}};
  const isL=c=>/[A-Za-zΑ-Ωα-ωάέήίόύώϊϋΐΰΆΈΉΊΌΎΏ_]/.test(c);
  const isD=c=>c>='0'&&c<='9';
  while(i<n){
    const c=src[i];
    if(/\s/.test(c)){adv();continue;}
    if(c==='/'&&src[i+1]==='*'){const l0=line,c0=col,p0=i;adv(2);while(i<n&&!(src[i]==='*'&&src[i+1]==='/'))adv();
      if(i>=n){diags.push({line:l0,col:c0,sev:'error',msg:'Το σχόλιο /* ... */ δεν κλείνει ποτέ.',hint:'Πρόσθεσε */ στο τέλος του σχολίου.'});}else{adv(2);note(p0,l0,c0);}continue;}
    if(c==='/'&&src[i+1]==='/'){const l0=line,c0=col,p0=i;while(i<n&&src[i]!=='\n')adv();note(p0,l0,c0);continue;}
    const l=line,cl=col;
    if(`"“”«„'‘’`.includes(c)){
      const close=c==='«'?'»':`'‘’`.includes(c)?`'‘’`:'"”“'; adv(); let s='';
      while(i<n&&src[i]!=='\n'&&!close.includes(src[i])){s+=src[i];adv();}
      if(i<n&&src[i]!=='\n')adv(); else diags.push({line:l,col:cl,sev:'error',msg:'Το μήνυμα (string) δεν κλείνει με εισαγωγικά.',hint:'Κλείσε το μήνυμα με ".'});
      push({t:'str',v:s,line:l,col:cl});continue;}
    if(isD(c)){let s='';while(i<n&&isD(src[i])){s+=src[i];adv();}
      if(src[i]==='.'&&isD(src[i+1]||'')){s+='.';adv();while(i<n&&isD(src[i])){s+=src[i];adv();}}
      push({t:'num',v:s,line:l,col:cl});continue;}
    if(isL(c)){let w='';while(i<n&&(isL(src[i])||isD(src[i]))){w+=src[i];adv();}
      let nw=norm(w);
      const w0=w,gk0=greekize(nw),mixed=()=>{if(/[A-Z]/.test(norm(w0)))diags.push({line:l,col:cl,sev:'warning',msg:`Η λέξη «${w0}» έχει λατινικά γράμματα που μοιάζουν με ελληνικά· διαβάστηκε ως ${gk0}.`,hint:`Οι λέξεις-κλειδιά του ψευδοκώδικα γράφονται με ελληνικούς χαρακτήρες: ${gk0}.`,fix:{type:'replaceAt',line:l,col:cl,len:w0.length,text:gk0}});};
      // σύνθετες λέξεις με παύλα
      const m=/^[\s]*-[\s]*([Α-ΩA-Z]+)/i.exec(src.slice(i,i+30));
      if(m){const tail=greekize(norm(m[1]));
        if((['ΕΑΝ','ΓΙΑ','ΕΝΟΣΩ'].includes(gk0)&&tail==='ΤΕΛΟΣ')||(gk0==='ΤΕΛΟΣ'&&(tail==='ΔΙΑΔΙΚΑΣΙΑΣ'||tail==='ΣΥΝΑΡΤΗΣΗΣ'))||(gk0==='ΔΗΜΙΟΥΡΓΗΣΕ'&&tail==='ΚΟΜΒΟ')){
          mixed();adv(m[0].length);nw=gk0+'-'+tail;w=nw;}}
      if(nw==='ΔΗΜΙΟΥΡΓΗΣΕ_ΚΟΜΒΟ')nw='ΔΗΜΙΟΥΡΓΗΣΕ-ΚΟΜΒΟ';
      if(!GREEK_KW.has(nw)&&gk0.length>2&&GREEK_KW.has(gk0)){mixed();push({t:'kw',v:gk0,line:l,col:cl});continue;}
      if(GREEK_KW.has(nw)){push({t:'kw',v:nw,line:l,col:cl});continue;}
      const lw=latinize(nw);
      if(LATKEY.has(lw)&&/^[A-Z]+$/.test(w.toUpperCase())){const gk=LATKEY.get(lw);diags.push({line:l,col:cl,sev:'warning',msg:`Η λέξη «${w}» γράφτηκε με λατινικά· διαβάστηκε ως ${gk}.`,hint:`Οι λέξεις-κλειδιά του ψευδοκώδικα γράφονται με ελληνικούς χαρακτήρες: ${gk}.`,fix:{type:'replaceAt',line:l,col:cl,len:w.length,text:gk}});push({t:'kw',v:gk,line:l,col:cl});continue;}
      if(LATIN_KW.has(lw)){
        if(lw!==w.toUpperCase()&&/[Α-Ω]/.test(nw))diags.push({line:l,col:cl,sev:'warning',msg:`Η λέξη «${w}» περιέχει ελληνικά γράμματα που μοιάζουν με λατινικά· διαβάστηκε ως ${lw}.`,hint:'Γράψε τις λέξεις AND/OR/NOT/DIV/MOD/INTEGER... με λατινικούς χαρακτήρες.'});
        push({t:'kw',v:lw,line:l,col:cl});continue;}
      if(lw==='EOL'||lw==='NULL'){push({t:'kw',v:lw==='EOL'?'EOLN':'NIL',line:l,col:cl});continue;}
      if(/[Α-Ω]/.test(nw)&&!/[Α-Ω]/.test(lw)&&!seenLook.has(lw)&&seenLook.add(lw))
        diags.push({line:l,col:cl,sev:'warning',msg:`Το όνομα «${w}» έχει ελληνικά γράμματα που μοιάζουν με λατινικά (π.χ. Ι, Κ, Χ). Διαβάστηκε ως «${lw}» (ισχύει για κάθε εμφάνισή του).`,hint:'Στο πρόγραμμα το ίδιο όνομα γράφεται και με τους δύο τρόπους. Στη C θα ήταν δύο διαφορετικά ονόματα.',code:'lookalike',name:lw});
      push({t:'id',v:lw,raw:w,line:l,col:cl});continue;}
    const two=src.substr(i,2);
    if([':=','<=','>=','<>','..'].includes(two)){adv(2);push({t:'op',v:two,line:l,col:cl});continue;}
    if('+-*/()[],;:<>=^%.'.includes(c)){adv();push({t:'op',v:c,line:l,col:cl});continue;}
    diags.push({line:l,col:cl,sev:'error',msg:`Άγνωστος χαρακτήρας «${c}».`,hint:'Αφαίρεσέ τον ή βάλ’ τον μέσα σε σχόλιο.'});adv();
  }
  toks.push({t:'eof',v:'<τέλος>',line,col});
  // όμοια γράμματα: προειδοποίηση μόνο όταν το ίδιο όνομα γράφεται και με τους δύο τρόπους
  const forms=new Map();for(const t of toks)if(t.t==='id')forms.set(t.v,(forms.get(t.v)||new Set()).add(norm(t.raw)));
  for(let k=diags.length-1;k>=0;k--)if(diags[k].code==='lookalike'&&(forms.get(diags[k].name)||[]).size<2)diags.splice(k,1);
  return joinHyphens(toks);
}

// ===== Συντακτικός αναλυτής =====
const TYPES=['INTEGER','REAL','CHAR','BOOLEAN','STRING'];
const BLOCK_END=new Set(['ΤΕΛΟΣ','ΕΑΝ-ΤΕΛΟΣ','ΓΙΑ-ΤΕΛΟΣ','ΕΝΟΣΩ-ΤΕΛΟΣ','ΑΛΛΙΩΣ','ΜΕΧΡΙ','ΤΕΛΟΣ-ΣΥΝΑΡΤΗΣΗΣ','ΤΕΛΟΣ-ΔΙΑΔΙΚΑΣΙΑΣ']);
const KNOWN_STMT=['ΕΑΝ','ΓΙΑ','ΕΝΟΣΩ','ΕΠΑΝΑΛΑΒΕ','ΔΙΑΒΑΣΕ','ΤΥΠΩΣΕ','ΥΠΟΛΟΓΙΣΕ'];
function lev(a,b){const d=[];for(let i=0;i<=a.length;i++){d[i]=[i];}for(let j=1;j<=b.length;j++)d[0][j]=j;
  for(let i=1;i<=a.length;i++)for(let j=1;j<=b.length;j++)d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+(a[i-1]===b[j-1]?0:1));return d[a.length][b.length];}
const ALIAS={ΓΡΑΨΕ:'ΤΥΠΩΣΕ',ΕΜΦΑΝΙΣΕ:'ΤΥΠΩΣΕ',ΕΚΤΥΠΩΣΕ:'ΤΥΠΩΣΕ',ΕΜΦΑΝΙΣΗ:'ΤΥΠΩΣΕ',PRINT:'ΤΥΠΩΣΕ',WRITE:'ΤΥΠΩΣΕ',PRINTF:'ΤΥΠΩΣΕ',ΕΜΦΑΝΙΣΕ:'ΤΥΠΩΣΕ',READ:'ΔΙΑΒΑΣΕ',SCANF:'ΔΙΑΒΑΣΕ',ΕΙΣΑΓΕ:'ΔΙΑΒΑΣΕ',ΑΝ:'ΕΑΝ',IF:'ΕΑΝ',ELSE:'ΑΛΛΙΩΣ',WHILE:'ΕΝΟΣΩ',FOR:'ΓΙΑ',ΕΠΑΝΑΛΑΒΗ:'ΕΠΑΝΑΛΑΒΕ',ΕΠΑΝΕΛΑΒΕ:'ΕΠΑΝΑΛΑΒΕ',ΚΑΛΕΣΕ:'ΥΠΟΛΟΓΙΣΕ',CALL:'ΥΠΟΛΟΓΙΣΕ',ENDIF:'ΕΑΝ-ΤΕΛΟΣ',ΤΕΛΟΣ_ΕΑΝ:'ΕΑΝ-ΤΕΛΟΣ'};
function suggest(word,list){if(norm(word).length<3&&!ALIAS[norm(word)])return null;const al=ALIAS[latinizeSafe(norm(word))]||ALIAS[norm(word)];if(al&&(list===KNOWN_STMT||list.includes(al)))return al;let best=null,bd=99;for(const k of list){const d=lev(norm(word),k);if(d<bd){bd=d;best=k;}}return bd<=2?best:null;}
function latinizeSafe(x){return typeof latinize==='function'?latinize(x):x;}
class PErr extends Error{}
function parse(toks,diags){
  let p=0;
  const cur=()=>toks[p], peek=(k=1)=>toks[Math.min(p+k,toks.length-1)];
  const err=(msg,hint,tk)=>{tk=tk||cur();diags.push({line:tk.line,col:tk.col,sev:'error',msg,hint});throw new PErr(msg);};
  const warn=(msg,hint,tk)=>{tk=tk||cur();diags.push({line:tk.line,col:tk.col,sev:'warning',msg,hint});};
  const isKw=(v)=>cur().t==='kw'&&cur().v===v, isOp=(v)=>cur().t==='op'&&cur().v===v;
  const accOp=v=>{if(isOp(v)){p++;return true;}return false;};
  const accKw=v=>{if(isKw(v)){p++;return true;}return false;};
  const descr=t=>t.t==='eof'?'το τέλος του κειμένου':`«${t.t==='str'?'"'+t.v+'"':t.v}»`;
  const needOp=(v,hint)=>{if(!accOp(v))err(`Αναμενόταν «${v}» αλλά βρέθηκε ${descr(cur())}.`,hint);};
  const needKw=(v,hint)=>{if(!accKw(v))err(`Αναμενόταν «${v}» αλλά βρέθηκε ${descr(cur())}.`,hint||`Κάθε δομή πρέπει να κλείνει με ${v}.`);};
  function readName(what){const t=needId(what||'όνομα');return {v:t.v,line:t.line,col:t.col};}
  const needId=(what)=>{if(cur().t!=='id'){err(`Αναμενόταν ${what} αλλά βρέθηκε ${descr(cur())}.`);}return toks[p++];};

  // ---- εκφράσεις ----
  function expr(){return orE();}
  function orE(){let l=andE();while(isKw('OR')){const t=toks[p++];l={k:'bin',op:'OR',l,r:andE(),line:t.line};}return l;}
  function andE(){let l=notE();while(isKw('AND')){const t=toks[p++];l={k:'bin',op:'AND',l,r:notE(),line:t.line};}return l;}
  function notE(){if(isKw('NOT')){const t=toks[p++];return {k:'un',op:'NOT',e:notE(),line:t.line};}return cmp();}
  function cmp(){let l=add();while(cur().t==='op'&&['=','<>','<','<=','>','>='].includes(cur().v)){const t=toks[p++];l={k:'bin',op:t.v,l,r:add(),line:t.line};}
    if(isOp(':=')){warn('Βρέθηκε «:=» μέσα σε συνθήκη/έκφραση.','Για σύγκριση χρησιμοποίησε «=». Το «:=» είναι μόνο για καταχώριση.');}return l;}
  function add(){let l=mul();while(isOp('+')||isOp('-')){const t=toks[p++];l={k:'bin',op:t.v,l,r:mul(),line:t.line};}return l;}
  function mul(){let l=unary();while(isOp('*')||isOp('/')||isKw('DIV')||isKw('MOD')){const t=toks[p++];l={k:'bin',op:t.v,l,r:unary(),line:t.line};}return l;}
  function unary(){if(isOp('-')){const t=toks[p++];return {k:'un',op:'-',e:unary(),line:t.line};}if(isOp('+')){p++;return unary();}return prim();}
  function prim(){const t=cur();
    if(t.t==='num'){p++;return {k:'num',v:parseFloat(t.v),isReal:t.v.includes('.'),line:t.line};}
    if(t.t==='str'){p++;return {k:'str',v:t.v,line:t.line};}
    if(isKw('TRUE')||isKw('FALSE')){p++;return {k:'bool',v:t.v==='TRUE',line:t.line};}
    if(isKw('EOLN')){p++;return {k:'eoln',line:t.line};}
    if(isKw('NIL')){p++;return {k:'nil',line:t.line};}
    if(isOp('(')){p++;const e=expr();needOp(')','Έλειπε η δεξιά παρένθεση «)» — μέτρησε τις παρενθέσεις.');return e;}
    if(t.t==='id'){p++;
      if(isOp('(')){p++;const args=[];if(!isOp(')')){do{args.push(expr());}while(accOp(','));}needOp(')','Κλείσε τη λίστα ορισμάτων με «)».');return {k:'call',name:t.v,args,line:t.line,col:t.col};}
      const idx=[];if(isOp('[')){p++;do{idx.push(expr());}while(accOp(','));needOp(']','Κλείσε τον δείκτη με «]».');}
      let node={k:'var',name:t.v,idx,line:t.line,col:t.col};
      while(isOp('^')){p++;if(isOp('.')){p++;const f=needId('όνομα πεδίου');const ix=[];if(isOp('[')){p++;do{ix.push(expr());}while(accOp(','));needOp(']');}
          node={k:'field',base:node,field:f.v,idx:ix,line:t.line,col:f.col};}
        else node={k:'deref',base:node,line:t.line,col:t.col};}
      return node;}
    if(t.t==='kw'&&['ΤΟΤΕ','ΕΠΑΝΑΛΑΒΕ','ΕΩΣ'].includes(t.v))err(`Η έκφραση είναι ελλιπής: βρέθηκε ${descr(t)} εκεί που αναμενόταν τιμή ή μεταβλητή.`,'Έλειπε κάποιος όρος ή τελεστής πριν από αυτή τη λέξη.');
    err(`Αναμενόταν τιμή ή μεταβλητή αλλά βρέθηκε ${descr(t)}.`);}

  // ---- τύποι ----
  function type(){
    if(isKw('ARRAY')){p++;needOp('[');const dims=[];do{const lo=expr();needOp('..','Στις διαστάσεις γράφουμε 1..Ν (δύο τελείες).');const hi=expr();dims.push([lo,hi]);}while(accOp(','));needOp(']');needKw('OF','Μετά τις διαστάσεις ακολουθεί OF και ο τύπος των στοιχείων.');const of=type();return {k:'ARRAY',dims,of};}
    if(isKw('POINTER')){p++;needOp('[','Σύνταξη: POINTER[τύπος]');const to=type();needOp(']','Κλείσε με ].');return {k:'POINTER',to};}
    if(isKw('LIST')){p++;needKw('OF','Σύνταξη: LIST OF τύπος-κόμβου');const nm=readName('τύπος κόμβου');return {k:'LIST',of:nm.v};}
    if(cur().t==='id'&&!suggest(cur().v,TYPES)){const nm=readName();return {k:'REC',name:nm.v,line:nm.line};}
    if(cur().t==='kw'&&TYPES.includes(cur().v)){return {k:toks[p++].v};}
    const t=cur();const s=t.t==='id'?suggest(t.v,TYPES):null;if(s){const tk=t;}
    err(`Άγνωστος τύπος ${descr(t)}.`,s?`Μήπως εννοείς ${s};`:'Επιτρεπτοί τύποι: INTEGER, REAL, CHAR, BOOLEAN, STRING, ARRAY.');}
  function varDecls(){const out=[];
    while(cur().t==='id'){const line=cur().line,a=p;const names=[];
      try{do{const t=readName('όνομα μεταβλητής');names.push({name:t.v,line:t.line,col:t.col});}while(accOp(','));
        needOp(':','Η δήλωση γράφεται  ΟΝΟΜΑ : ΤΥΠΟΣ ;');const ty=type();
        if(!accOp(';'))warn('Λείπει «;» στο τέλος της δήλωσης.','Κάθε δήλωση τελειώνει με ερωτηματικό.');
        out.push({names,type:ty,line,a,b:p});}
      catch(e){if(!(e instanceof PErr))throw e;while(cur().t!=='eof'&&!isOp(';')&&!(cur().t==='kw'))p++;accOp(';');}}
    return out;}
  function typeStart(t){return t.t==='kw'&&(TYPES.includes(t.v)||t.v==='ARRAY'||t.v==='POINTER'||t.v==='LIST');}
  function typeDecls(){const out=[];
    while(cur().t==='id'){const save=p,a=p;const nm=readName('όνομα τύπου');if(!isOp(':')){p=save;break;}p++;
      const fields=[];
      try{while(true){const fa=p;const f=needId('όνομα πεδίου');needOp(':','Κάθε πεδίο γράφεται  ΠΕΔΙΟ : ΤΥΠΟΣ ;');const ty=type();
          if(!accOp(';'))warn('Λείπει «;» στο τέλος του πεδίου.','Κάθε πεδίο τελειώνει με ερωτηματικό.');fields.push({name:f.v,type:ty,line:f.line,a:fa,b:p});
          if(cur().t==='id'&&peek().t==='op'&&peek().v===':'&&typeStart(peek(2)))continue;break;}}
      catch(e){if(!(e instanceof PErr))throw e;while(cur().t!=='eof'&&!isOp(';')&&cur().t!=='kw')p++;accOp(';');}
      out.push({name:nm.v,fields,line:nm.line,a,b:p});}
    return out;}
  function constDecls(){const out=[];
    while(cur().t==='id'){const a=p;const t=toks[p++];if(!(accOp('=')))warn('Στις σταθερές χρησιμοποιείται «=» (όχι :=).',null,cur());
      if(isOp(':='))p++;
      const e=expr();const c={name:t.v,expr:e,line:t.line,a,b:p};out.push(c);const more=accOp(',')||accOp(';');c.b=p;if(!more)break;}
    return out;}

  // ---- εντολές ----
  const closers=[];
  // Συνοπτικός Οδηγός: δεν μπαίνει «;» πριν από λέξη που κλείνει δομή
  const semis=[];
  const semi=()=>{const t=toks[p++];if(cur().t==='kw'&&BLOCK_END.has(cur().v))semis.push([t,cur().v]);};
  const isCloser=v=>closers.some(e=>e.includes(v));
  function block(ends){const out=[];closers.push(ends);
    try{while(true){
      if(cur().t==='eof')break;
      if(cur().t==='kw'&&BLOCK_END.has(cur().v)){
        if(ends.includes(cur().v)||isCloser(cur().v))break;
        diags.push({line:cur().line,col:cur().col,sev:'error',msg:`Η λέξη «${cur().v}» δεν ταιριάζει με καμία ανοιχτή δομή (περιττό ή άκυρο κλείσιμο).`,hint:'Έλεγξε ότι κάθε ΕΑΝ/ΓΙΑ/ΕΝΟΣΩ/ΕΠΑΝΑΛΑΒΕ κλείνει σωστά και μία φορά.'});p++;continue;}
      if(isOp(';')){semi();continue;}
      try{const a=p,s=stmt();s.a=a;s.b=isOp(';')?p+1:p;out.push(s);}
      catch(e){if(!(e instanceof PErr))throw e;
        let guard=0;while(cur().t!=='eof'&&!isOp(';')&&!(cur().t==='kw'&&((BLOCK_END.has(cur().v)&&isCloser(cur().v))||KNOWN_STMT.includes(cur().v)))&&guard++<800)p++;continue;}
      if(isOp(';')){semi();continue;}
      if(cur().t==='eof'||(cur().t==='kw'&&BLOCK_END.has(cur().v)))continue;
      const prev=toks[p-1];
      warn('Λείπει «;» ανάμεσα στις εντολές.','Χώρισε τις εντολές με ερωτηματικό (το ΕΑΠ το ανέχεται πριν από ΤΕΛΟΣ/ΑΛΛΙΩΣ/ΜΕΧΡΙ, αλλά αλλού είναι λάθος).',{line:prev.line,col:prev.col+(prev.v||'').length});
    }}finally{closers.pop();}
    return out;}
  function stmt(){const t=cur(),line=t.line;
    if(t.t==='kw'){switch(t.v){
      case 'ΕΑΝ':{p++;const c=expr();if(!isKw('ΤΟΤΕ')){err(`Μετά τη συνθήκη του ΕΑΝ αναμενόταν ΤΟΤΕ αλλά βρέθηκε ${descr(cur())}.`,'Σύνταξη: ΕΑΝ (συνθήκη) ΤΟΤΕ ... ΕΑΝ-ΤΕΛΟΣ');}p++;
        const bodyA=p,th=block(['ΑΛΛΙΩΣ','ΕΑΝ-ΤΕΛΟΣ']);let el=null,elseA=p;if(accKw('ΑΛΛΙΩΣ'))el=block(['ΕΑΝ-ΤΕΛΟΣ']);const endA=p;
        if(!isKw('ΕΑΝ-ΤΕΛΟΣ'))err(`Το ΕΑΝ της γραμμής ${line} δεν κλείνει· βρέθηκε ${descr(cur())}.`,'Κλείσε το με ΕΑΝ-ΤΕΛΟΣ.');p++;
        return {k:'if',cond:c,then:th,else:el,line,bodyA,elseA,endA};}
      case 'ΓΙΑ':{p++;if(isOp('('))err('Η ΓΙΑ γράφεται χωρίς παρένθεση.','Σύνταξη: ΓΙΑ Ι:=1 ΕΩΣ Ν ΕΠΑΝΑΛΑΒΕ');const v=needId('μεταβλητή ελέγχου');needOp(':=','Σύνταξη: ΓΙΑ Ι:=1 ΕΩΣ Ν ΕΠΑΝΑΛΑΒΕ');const a=expr();needKw('ΕΩΣ','Σύνταξη: ΓΙΑ Ι:=1 ΕΩΣ Ν ΕΠΑΝΑΛΑΒΕ');const b=expr();let st=null;
        if(accKw('ΜΕ')||(cur().t==='id'&&cur().v==='ME'&&peek().v==='ΒΗΜΑ'&&++p)){needKw('ΒΗΜΑ');st=expr();}
        needKw('ΕΠΑΝΑΛΑΒΕ','Μετά το ΕΩΣ <τελική τιμή> ακολουθεί ΕΠΑΝΑΛΑΒΕ.');const bodyA=p,body=block(['ΓΙΑ-ΤΕΛΟΣ']),endA=p;
        if(!isKw('ΓΙΑ-ΤΕΛΟΣ'))err(`Το ΓΙΑ της γραμμής ${line} δεν κλείνει· βρέθηκε ${descr(cur())}.`,'Κλείσε το με ΓΙΑ-ΤΕΛΟΣ.');p++;
        return {k:'for',v:v.v,from:a,to:b,step:st,body,line,col:v.col,bodyA,endA};}
      case 'ΕΝΟΣΩ':{p++;const c=expr();needKw('ΕΠΑΝΑΛΑΒΕ','Σύνταξη: ΕΝΟΣΩ (συνθήκη) ΕΠΑΝΑΛΑΒΕ ... ΕΝΟΣΩ-ΤΕΛΟΣ');const bodyA=p,body=block(['ΕΝΟΣΩ-ΤΕΛΟΣ']),endA=p;
        if(!isKw('ΕΝΟΣΩ-ΤΕΛΟΣ'))err(`Το ΕΝΟΣΩ της γραμμής ${line} δεν κλείνει· βρέθηκε ${descr(cur())}.`,'Κλείσε το με ΕΝΟΣΩ-ΤΕΛΟΣ.');p++;
        return {k:'while',cond:c,body,line,bodyA,endA};}
      case 'ΕΠΑΝΑΛΑΒΕ':{p++;const bodyA=p,body=block(['ΜΕΧΡΙ']),endA=p;
        if(!isKw('ΜΕΧΡΙ'))err(`Το ΕΠΑΝΑΛΑΒΕ της γραμμής ${line} δεν κλείνει με ΜΕΧΡΙ· βρέθηκε ${descr(cur())}.`,'Σύνταξη: ΕΠΑΝΑΛΑΒΕ ... ΜΕΧΡΙ (συνθήκη)');p++;
        const c=expr();return {k:'repeat',body,cond:c,line,bodyA,endA};}
      case 'ΔΙΑΒΑΣΕ':{p++;needOp('(');const ts=[];do{const v=prim();if(!['var','field','deref'].includes(v.k))err('Η ΔΙΑΒΑΣΕ δέχεται μόνο μεταβλητές.');ts.push(v);}while(accOp(','));needOp(')');return {k:'read',targets:ts,line};}
      case 'ΤΥΠΩΣΕ':{p++;needOp('(');const as=[];if(!isOp(')')){do{as.push(expr());}while(accOp(','));}needOp(')');return {k:'print',args:as,line};}
      case 'ΔΗΜΙΟΥΡΓΗΣΕ-ΚΟΜΒΟ':warn('Η ΔΗΜΙΟΥΡΓΗΣΕ-ΚΟΜΒΟ καλείται με ΥΠΟΛΟΓΙΣΕ.','Σύνταξη: ΥΠΟΛΟΓΙΣΕ ΔΗΜΙΟΥΡΓΗΣΕ-ΚΟΜΒΟ(δείκτης)');p--;
      case 'ΥΠΟΛΟΓΙΣΕ':{p++;if(isKw('ΔΗΜΙΟΥΡΓΗΣΕ-ΚΟΜΒΟ')){p++;needOp('(','Σύνταξη: ΥΠΟΛΟΓΙΣΕ ΔΗΜΙΟΥΡΓΗΣΕ-ΚΟΜΒΟ(δείκτης)');const tg=prim();if(tg.k!=='var'&&tg.k!=='field')err('Η ΔΗΜΙΟΥΡΓΗΣΕ-ΚΟΜΒΟ θέλει μεταβλητή δείκτη.');needOp(')');return {k:'newnode',target:tg,line};}
        const n=needId('όνομα διαδικασίας');const as=[];if(accOp('(')){if(!isOp(')')){do{const ref=accOp('%');as.push({ref,e:expr()});}while(accOp(','));}needOp(')');}
        return {k:'pcall',name:n.v,args:as,line,col:n.col};}
      default:err(`Η λέξη ${descr(t)} δεν μπορεί να ξεκινά εντολή εδώ.`,t.v==='ΤΟΤΕ'||t.v==='ΕΩΣ'?'Μάλλον περισσεύει ή λείπει κάτι πριν από αυτή τη λέξη.':['ΣΤΑΘΕΡΕΣ','ΔΕΔΟΜΕΝΑ','ΤΥΠΟΙ'].includes(t.v)?'Οι ενότητες ΣΤΑΘΕΡΕΣ / ΔΕΔΟΜΕΝΑ μπαίνουν ΠΡΙΝ από το ΑΡΧΗ: ΑΛΓΟΡΙΘΜΟΣ → ΣΤΑΘΕΡΕΣ → ΔΕΔΟΜΕΝΑ → ΑΡΧΗ → … → ΤΕΛΟΣ.':['INTEGER','REAL','CHAR','BOOLEAN','STRING','ARRAY'].includes(t.v)?'Οι μεταβλητές δηλώνονται στην ενότητα ΔΕΔΟΜΕΝΑ (πριν το ΑΡΧΗ) ως  όνομα: ΤΥΠΟΣ;  π.χ.  N: INTEGER;':null);}}
    if(t.t==='id'){
      const nxt=peek();
      if(nxt.t==='op'&&(nxt.v==='('&&false))return null;
      const target=prim();
      if(target.k==='call'&&!prog.subs.some(q=>q.name===t.v)){const sg=suggest(t.raw||t.v,KNOWN_STMT);err(`Άγνωστη εντολή «${t.raw||t.v}».`,sg?`Μήπως εννοείς ${sg};`:'Οι εντολές είναι: :=, ΔΙΑΒΑΣΕ, ΤΥΠΩΣΕ, ΕΑΝ, ΓΙΑ, ΕΝΟΣΩ, ΕΠΑΝΑΛΑΒΕ, ΥΠΟΛΟΓΙΣΕ.');}
      if(target.k==='call'){err(`Η «${t.raw||t.v}» καλείται σαν συνάρτηση αλλά δεν χρησιμοποιείται η τιμή της.`,'Για διαδικασία γράψε ΥΠΟΛΟΓΙΣΕ '+t.v+'(...)· για συνάρτηση βάλ’ την σε καταχώριση ή έκφραση.');}
      if(isOp('=')){err('Βρέθηκε «=» εκεί που αναμενόταν καταχώριση «:=».','Η καταχώριση γράφεται  μεταβλητή := τιμή');}
      if(!isOp(':=')){const s=suggest(t.raw||t.v,KNOWN_STMT);err(`Η «${t.raw||t.v}» δεν είναι γνωστή εντολή· μετά το όνομα αναμενόταν «:=».`,s?`Μήπως εννοείς ${s};`:'Οι εντολές είναι: :=, ΔΙΑΒΑΣΕ, ΤΥΠΩΣΕ, ΕΑΝ, ΓΙΑ, ΕΝΟΣΩ, ΕΠΑΝΑΛΑΒΕ, ΥΠΟΛΟΓΙΣΕ.');}
      p++;const e=expr();return {k:'assign',target,expr:e,line};}
    err(`Μη αναμενόμενο σύμβολο ${descr(t)} στην αρχή εντολής.`);}

  // ---- υποπρογράμματα ----
  function paramNames(){const out=[];needOp('(');if(!isOp(')')){do{const ref=accOp('%');const t=needId('όνομα παραμέτρου');out.push({name:t.v,ref});}while(accOp(','));}needOp(')');return out;}
  function sub(){const kind=cur().v==='ΣΥΝΑΡΤΗΣΗ'?'F':'P';const line=cur().line,a=p;p++;const n=needId('όνομα υποπρογράμματος');
    const params=isOp('(')?paramNames():[];let rtype=null;if(kind==='F'){needOp(':','Η συνάρτηση δηλώνεται  ΣΥΝΑΡΤΗΣΗ ΟΝΟΜΑ(...) : ΤΥΠΟΣ');rtype=type();accOp(';');}
    const inT={},outT={};
    if(accKw('ΔΙΕΠΑΦΗ')){
      if(accKw('ΕΙΣΟΔΟΣ'))for(const d of varDecls())for(const nm of d.names)inT[nm.name]=d.type;
      if(accKw('ΕΞΟΔΟΣ'))for(const d of varDecls())for(const nm of d.names)outT[nm.name]=d.type;}
    const varsA=p;let vars=[];if(accKw('ΔΕΔΟΜΕΝΑ'))vars=varDecls();const bodyA=p+1;
    needKw('ΑΡΧΗ','Το σώμα του υποπρογράμματος ξεκινά με ΑΡΧΗ.');const body=block([kind==='F'?'ΤΕΛΟΣ-ΣΥΝΑΡΤΗΣΗΣ':'ΤΕΛΟΣ-ΔΙΑΔΙΚΑΣΙΑΣ']);
    const endKw=kind==='F'?'ΤΕΛΟΣ-ΣΥΝΑΡΤΗΣΗΣ':'ΤΕΛΟΣ-ΔΙΑΔΙΚΑΣΙΑΣ';
    if(!isKw(endKw))err(`Το υποπρόγραμμα «${n.v}» δεν κλείνει με ${endKw}· βρέθηκε ${descr(cur())}.`);const endA=p;p++;if(isOp(';'))semis.push([toks[p++],endKw,true]);
    return {kind,name:n.v,params,rtype,inT,outT,vars,body,line,a,varsA,bodyA,endA,b:p};}

  // ---- πρόγραμμα ----
  const prog={name:'',consts:[],types:[],vars:[],subs:[],body:[],toks,comments:toks.comments||[]};
  try{
    if(!accKw('ΑΛΓΟΡΙΘΜΟΣ')){warn('Το πρόγραμμα δεν ξεκινά με ΑΛΓΟΡΙΘΜΟΣ <όνομα>.','Πρόσθεσε στην πρώτη γραμμή: ΑΛΓΟΡΙΘΜΟΣ ΟΝΟΜΑ');}
    else prog.name=needId('όνομα αλγορίθμου').v;
    if(accKw('ΣΤΑΘΕΡΕΣ'))prog.consts=constDecls();
    if(accKw('ΤΥΠΟΙ'))prog.types=typeDecls();
    if(accKw('ΔΕΔΟΜΕΝΑ'))prog.vars=varDecls();
    while(isKw('ΣΥΝΑΡΤΗΣΗ')||isKw('ΔΙΑΔΙΚΑΣΙΑ')){try{prog.subs.push(sub());}catch(e){if(!(e instanceof PErr))throw e;while(cur().t!=='eof'&&!(isKw('ΤΕΛΟΣ-ΣΥΝΑΡΤΗΣΗΣ')||isKw('ΤΕΛΟΣ-ΔΙΑΔΙΚΑΣΙΑΣ')))p++;p++;}}
    if(!isKw('ΑΡΧΗ')){err(`Αναμενόταν ΑΡΧΗ για το κυρίως πρόγραμμα αλλά βρέθηκε ${descr(cur())}.`,'Μετά τις δηλώσεις και τα υποπρογράμματα ακολουθεί ΑΡΧΗ.');}
    prog.mainLine=cur().line;p++;prog.bodyA=p;
    prog.body=block(['ΤΕΛΟΣ']);prog.endA=p;
    if(!isKw('ΤΕΛΟΣ'))err(`Το πρόγραμμα δεν κλείνει με ΤΕΛΟΣ· βρέθηκε ${descr(cur())}.`,'Πρόσθεσε ΤΕΛΟΣ στο τέλος. Αν υπάρχει περιττό ΕΑΝ-ΤΕΛΟΣ/ΓΙΑ-ΤΕΛΟΣ κάπου, έλεγξε τη δομή.');p++;
    if(cur().t!=='eof')warn(`Υπάρχει κείμενο μετά το τελικό ΤΕΛΟΣ (${descr(cur())}).`,'Αγνοήθηκε.');
    if(semis.length&&!diags.some(d=>d.sev==='error')){const [t,w,aft]=semis[0],ls=[...new Set(semis.map(x=>x[0].line))];
      warn(`Δεν χρειάζεται «;» ${aft?'μετά':'πριν'} από ${w}`+(ls.length>1?` (γραμμές ${ls.slice(0,8).join(', ')}${ls.length>8?'…':''}).`:'.'),'Ο Συνοπτικός Οδηγός του ΕΑΠ δεν βάζει «;» πριν από λέξη που κλείνει δομή (ΑΛΛΙΩΣ, ΕΑΝ-ΤΕΛΟΣ, ΓΙΑ-ΤΕΛΟΣ, ΜΕΧΡΙ, ΤΕΛΟΣ…) ούτε μετά από ΤΕΛΟΣ-ΣΥΝΑΡΤΗΣΗΣ/ΤΕΛΟΣ-ΔΙΑΔΙΚΑΣΙΑΣ. Το πρόγραμμα εκτελείται κανονικά.',t);}
  }catch(e){if(!(e instanceof PErr))throw e;}
  return prog;
}

// ===== Σημασιολογικός έλεγχος (ανίχνευση λαθών) =====
function check(prog,diags){
  const E=(line,msg,hint,col)=>diags.push({line,col:col||1,sev:'error',msg,hint});
  const W=(line,msg,hint,col)=>diags.push({line,col:col||1,sev:'warning',msg,hint});
  const consts=new Map(), gvars=new Map(), subs=new Map(), types=new Map();
  const tstr=t=>!t?null:t.k==='POINTER'?'PTR:'+tstr(t.to):t.k==='REC'?'REC:'+t.name:t.k;
  const isPtr=s=>s&&(s==='NIL'||s.startsWith('PTR:'));
  const cval=(e)=>{try{if(e.k==='num')return e.v;if(e.k==='un'&&e.op==='-'){const v=cval(e.e);return v==null?null:-v;}
    if(e.k==='var'&&e.idx.length===0&&consts.has(e.name))return consts.get(e.name).val;
    if(e.k==='bin'){const a=cval(e.l),b=cval(e.r);if(a==null||b==null)return null;
      return {'+':a+b,'-':a-b,'*':a*b,'/':b?a/b:null,'DIV':b?Math.trunc(a/b):null,'MOD':b?a%b:null}[e.op]??null;}}catch(_){}return null;};
  for(const c of prog.consts){if(consts.has(c.name))E(c.line,`Η σταθερά «${c.name}» δηλώνεται δύο φορές.`);
    const v=cval(c.expr);if(v==null&&c.expr.k!=='str'&&c.expr.k!=='bool')W(c.line,`Η τιμή της σταθεράς «${c.name}» δεν είναι σταθερή έκφραση.`);
    consts.set(c.name,{val:v,type:c.expr.k==='str'?'STRING':c.expr.k==='bool'?'BOOLEAN':(c.expr.isReal||(v!=null&&!Number.isInteger(v)))?'REAL':'INTEGER'});}
  const addVars=(map,decls,where)=>{for(const d of decls)for(const n of d.names){
    if(map.has(n.name))E(n.line,`Η μεταβλητή «${n.name}» δηλώνεται ήδη ${where}.`,null,n.col);
    else if(consts.has(n.name))E(n.line,`Το όνομα «${n.name}» είναι ήδη σταθερά.`,null,n.col);
    map.set(n.name,{type:d.type,line:n.line,used:false,set:false});}};
  addVars(gvars,prog.vars,'στο ΔΕΔΟΜΕΝΑ');
  for(const s of prog.subs){if(subs.has(s.name))E(s.line,`Το υποπρόγραμμα «${s.name}» ορίζεται δύο φορές.`);subs.set(s.name,s);}
  const base=t=>t.k==='ARRAY'?t.of.k:t.k;
  function checkType(t,line,ctx){if(!t)return;
    if(t.k==='ARRAY')checkType(t.of,line,ctx);
    else if(t.k==='POINTER')checkType(t.to,line,'ptr');
    else if(t.k==='REC'){if(!types.has(t.name)){const s=suggest(t.name,[...types.keys()]);E(line,`Ο τύπος «${t.name}» δεν έχει δηλωθεί.`,s?`Μήπως εννοείς «${s}»; Οι τύποι κόμβων δηλώνονται στην ενότητα ΤΥΠΟΙ.`:'Δήλωσέ τον στην ενότητα ΤΥΠΟΙ πριν το ΔΕΔΟΜΕΝΑ.');}
      else if(ctx!=='ptr')E(line,`Η μεταβλητή τύπου «${t.name}» δεν επιτρέπεται απευθείας· οι κόμβοι δημιουργούνται μέσω δείκτη.`,`Δήλωσέ την ως POINTER[${t.name}] και χρησιμοποίησε ΥΠΟΛΟΓΙΣΕ ΔΗΜΙΟΥΡΓΗΣΕ-ΚΟΜΒΟ(...).`);}
    else if(t.k==='LIST'&&!types.has(t.of))E(line,`Η λίστα έχει άγνωστο τύπο κόμβου «${t.of}».`);}
  for(const td of prog.types){if(types.has(td.name))E(td.line,`Ο τύπος «${td.name}» δηλώνεται δύο φορές.`);types.set(td.name,{fields:new Map(td.fields.map(f=>[f.name,f.type]))});}
  for(const td of prog.types)for(const f of td.fields)checkType(f.type,f.line,'field');
  for(const d of prog.vars)checkType(d.type,d.line);
  const isNum=t=>t==='INTEGER'||t==='REAL';
  const allNames=()=>[...consts.keys(),...gvars.keys()];

  function checkBody(body,scope,sub){
    const here=sub?sub.name:'κυρίως πρόγραμμα';
    const lookup=(name)=>scope.has(name)?scope.get(name):(consts.has(name)?{type:{k:consts.get(name).type},isConst:true}:null);
    const undeclared=(e)=>{const names=[...scope.keys(),...consts.keys()];const s=suggest(e.name,names);
      E(e.line,`Η μεταβλητή «${e.name}» δεν έχει δηλωθεί (${here}).`,s?`Μήπως εννοείς «${s}»; Αλλιώς πρόσθεσέ τη στο ΔΕΔΟΜΕΝΑ.`:'Πρόσθεσέ τη στο ΔΕΔΟΜΕΝΑ.',e.col);};
    const modified=new Set();
    function typeOf(e,ctx){ // επιστρέφει τύπο ή null
      switch(e.k){
        case 'num':return e.isReal?'REAL':'INTEGER';
        case 'str':return e.v.length===1?'CHAR':'STRING';
        case 'bool':return 'BOOLEAN';
        case 'nil':return 'NIL';
        case 'deref':{const bt=typeOf(e.base);if(!bt)return null;if(!bt.startsWith('PTR:')){E(e.line,'Ο τελεστής ^ εφαρμόζεται μόνο σε δείκτη.',null,e.col);return null;}
          const to=bt.slice(4);if(to.startsWith('REC:')){E(e.line,'Ο δείκτης δείχνει σε κόμβο· χρησιμοποίησε <δείκτης>^.<πεδίο>.',null,e.col);return null;}return to;}
        case 'field':{const bt=typeOf(e.base);if(!bt)return null;
          if(!bt.startsWith('PTR:REC:')){E(e.line,`Το «^.${e.field}» εφαρμόζεται μόνο σε δείκτη προς κόμβο (βρέθηκε ${bt}).`,null,e.col);return null;}
          const rec=types.get(bt.slice(8));if(!rec)return null;const ft=rec.fields.get(e.field);
          if(!ft){const sg=suggest(e.field,[...rec.fields.keys()]);E(e.line,`Ο κόμβος «${bt.slice(8)}» δεν έχει πεδίο «${e.field}».`,sg?`Μήπως εννοείς «${sg}»; Πεδία: ${[...rec.fields.keys()].join(', ')}`:`Πεδία: ${[...rec.fields.keys()].join(', ')}`,e.col);return null;}
          e.idx.forEach(ix=>{const it=typeOf(ix);if(it&&it!=='INTEGER')E(e.line,'Ο δείκτης πίνακα πρέπει να είναι ακέραιος.');});
          if(ft.k==='ARRAY'){if(e.idx.length===0)return ft.of.k==='CHAR'?'STRING':(ctx==='arg'?'ARRAY':null);return tstr(ft.of);}
          return tstr(ft);}
        case 'eoln':return 'STRING';
        case 'var':{const s=lookup(e.name);
          if(!s){if(sub&&gvars.has(e.name)){W(e.line,`Η «${e.name}» είναι καθολική μεταβλητή· το υποπρόγραμμα «${sub.name}» δεν τη «βλέπει» στο ΕΑΠ.`,'Πέρασέ την μέσω ΔΙΕΠΑΦΗΣ (ΕΙΣΟΔΟΣ/ΕΞΟΔΟΣ).',e.col);return base(gvars.get(e.name).type);}
            undeclared(e);return null;}
          s.used=true;const t=s.type;if(t.k==='POINTER'||t.k==='REC'||t.k==='LIST'){if(e.idx.length)E(e.line,`Η «${e.name}» δεν είναι πίνακας.`,null,e.col);return tstr(t);}
          if(t.k==='ARRAY'){
            if(e.idx.length===0){if(t.of.k==='CHAR'&&t.dims.length===1&&ctx!=='arg')return 'STRING';if(ctx!=='arg'&&ctx!=='assignArr')E(e.line,`Ο πίνακας «${e.name}» χρησιμοποιείται χωρίς δείκτη.`,`Γράψε π.χ. ${e.name}[Ι]. Ολόκληρος πίνακας επιτρέπεται μόνο ως όρισμα υποπρογράμματος.`,e.col);return ctx==='arg'?'ARRAY':tstr(t.of);}
            if(e.idx.length!==t.dims.length)E(e.line,`Ο πίνακας «${e.name}» έχει ${t.dims.length} διάσταση(ες) αλλά δόθηκαν ${e.idx.length} δείκτες.`,null,e.col);
            e.idx.forEach((ix,i)=>{const it=typeOf(ix);if(it&&it!=='INTEGER')E(ix.line||e.line,`Ο δείκτης του «${e.name}» πρέπει να είναι ακέραιος (βρέθηκε ${it}).`);
              const c=cval(ix),d=t.dims[i];if(c!=null&&d){const lo=cval(d[0]),hi=cval(d[1]);if(lo!=null&&hi!=null&&(c<lo||c>hi))E(e.line,`Ο δείκτης ${c} είναι εκτός ορίων του «${e.name}» (${lo}..${hi}).`,'Οι πίνακες στον ψευδοκώδικα ξεκινούν από το 1.',e.col);}});
            return tstr(t.of);}
          if(e.idx.length){E(e.line,`Η «${e.name}» δεν είναι πίνακας, αλλά χρησιμοποιείται με δείκτη.`,null,e.col);return t.k;}
          return t.k;}
        case 'call':{const f=subs.get(e.name);
          if(!f){const s=suggest(e.name,[...subs.keys()]);E(e.line,`Η συνάρτηση «${e.name}» δεν υπάρχει.`,s?`Μήπως εννοείς «${s}»;`:null,e.col);e.args.forEach(a=>typeOf(a,'arg'));return null;}
          if(f.kind!=='F'){E(e.line,`Η «${e.name}» είναι διαδικασία, όχι συνάρτηση.`,`Κάλεσέ την με ΥΠΟΛΟΓΙΣΕ ${e.name}(...)`,e.col);return null;}
          if(e.args.length!==f.params.length)E(e.line,`Η συνάρτηση «${e.name}» θέλει ${f.params.length} όρισμα(τα) αλλά πήρε ${e.args.length}.`,null,e.col);
          e.args.forEach(a=>typeOf(a,'arg'));return f.rtype.k;}
        case 'un':{const t=typeOf(e.e);if(e.op==='NOT'){if(t&&t!=='BOOLEAN')E(e.line,'Ο τελεστής NOT θέλει λογική τιμή (BOOLEAN).');return 'BOOLEAN';}
          if(t&&!isNum(t))E(e.line,'Το πρόσημο «-» θέλει αριθμό.');return t;}
        case 'bin':{const a=typeOf(e.l),b=typeOf(e.r),op=e.op;
          if(op==='AND'||op==='OR'){if((a&&a!=='BOOLEAN')||(b&&b!=='BOOLEAN'))E(e.line,`Ο τελεστής ${op} θέλει λογικές τιμές· έλεγξε τις παρενθέσεις γύρω από τις συγκρίσεις.`,'Π.χ. (Χ>0) AND (Χ<5)');return 'BOOLEAN';}
          if(['=','<>','<','<=','>','>='].includes(op)){
            if(isPtr(a)||isPtr(b)){if(op!=='='&&op!=='<>')E(e.line,'Οι δείκτες συγκρίνονται μόνο με = ή <>.');else if(a&&b&&a!==b&&a!=='NIL'&&b!=='NIL')E(e.line,`Σύγκριση δεικτών διαφορετικού τύπου (${a}, ${b}).`);return 'BOOLEAN';}
            if(a&&b&&isNum(a)!==isNum(b)&&!(['CHAR','STRING'].includes(a)&&['CHAR','STRING'].includes(b)))E(e.line,`Σύγκριση ασύμβατων τύπων (${a} ${op} ${b}).`);
            return 'BOOLEAN';}
          if(op==='DIV'||op==='MOD'){if((a&&a!=='INTEGER')||(b&&b!=='INTEGER'))E(e.line,`Ο ${op} ορίζεται μόνο για ακεραίους (βρέθηκε ${a}, ${b}).`,'Για πραγματικούς χρησιμοποίησε «/».');
            if(cval(e.r)===0)E(e.line,'Διαίρεση με το μηδέν.');return 'INTEGER';}
          if((a&&!isNum(a))||(b&&!isNum(b))){E(e.line,`Ο τελεστής «${op}» θέλει αριθμούς (βρέθηκε ${a}, ${b}).`);return null;}
          if(op==='/'){if(cval(e.r)===0)E(e.line,'Διαίρεση με το μηδέν.');return 'REAL';}
          return (a==='REAL'||b==='REAL')?'REAL':'INTEGER';}}
      return null;}
    function assignable(tt,et){if(!tt||!et)return true;if(tt===et)return true;if(isPtr(tt))return et==='NIL';if(tt==='REAL'&&et==='INTEGER')return true;
      if((tt==='STRING'&&et==='CHAR')||(tt==='CHAR'&&et==='STRING'))return true;return false;}
    function cond(c,what,line){const t=typeOf(c);if(t&&t!=='BOOLEAN')E(line,`Η συνθήκη του ${what} πρέπει να είναι λογική έκφραση (βρέθηκε ${t}).`,'Χρησιμοποίησε σύγκριση, π.χ. (Χ > 0).');}
    function vars(e,set=new Set()){if(!e)return set;if(e.k==='field'||e.k==='deref'){vars(e.base,set);(e.idx||[]).forEach(i=>vars(i,set));return set;}if(e.k==='var'){set.add(e.name);e.idx.forEach(i=>vars(i,set));}
      else if(e.k==='bin'){vars(e.l,set);vars(e.r,set);}else if(e.k==='un')vars(e.e,set);else if(e.k==='call')e.args.forEach(a=>vars(a,set));return set;}
    function assignedIn(stmts,out=new Set()){for(const s of stmts){
      if(s.k==='assign')out.add(s.target.name);else if(s.k==='read')s.targets.forEach(t=>out.add(t.name));
      else if(s.k==='for'){out.add(s.v);assignedIn(s.body,out);}
      else if(s.k==='pcall')s.args.forEach(a=>{if(a.ref&&a.e.k==='var')out.add(a.e.name);});
      if(s.then)assignedIn(s.then,out);if(s.else)assignedIn(s.else,out);if(s.body&&s.k!=='for')assignedIn(s.body,out);}return out;}
    function walk(stmts,loopVars){for(const s of stmts){switch(s.k){
      case 'newnode':{const t=typeOf(s.target);if(t&&!t.startsWith('PTR:'))E(s.line,'Η ΔΗΜΙΟΥΡΓΗΣΕ-ΚΟΜΒΟ θέλει μεταβλητή τύπου POINTER.');
        if(s.target.k==='var'){const sy=lookup(s.target.name);if(sy)sy.set=true;modified.add(s.target.name);}break;}
      case 'assign':{if(s.target.k!=='var'){const tt=typeOf(s.target);const et=typeOf(s.expr);if(!assignable(tt,et))E(s.line,`Δεν μπορεί να καταχωριστεί ${et} σε πεδίο/θέση τύπου ${tt}.`);break;}
        const tn=s.target.name;
        if(sub&&sub.kind==='F'&&tn===sub.name){s.isRet=true;modified.add(tn);const et=typeOf(s.expr);if(!assignable(sub.rtype.k,et))E(s.line,`Η συνάρτηση «${sub.name}» επιστρέφει ${sub.rtype.k} αλλά της δίνεται ${et}.`);break;}
        if(consts.has(tn)&&!scope.has(tn)){E(s.line,`Η «${tn}» είναι σταθερά· δεν μπορεί να αλλάξει τιμή.`);typeOf(s.expr);break;}
        const sym=lookup(tn);const tt=typeOf(s.target,'assignArr');
        if(sym){sym.set=true;modified.add(tn);if(loopVars.includes(tn))W(s.line,`Η μεταβλητή «${tn}» αλλάζει μέσα στο ΓΙΑ που τη χρησιμοποιεί ως μετρητή.`,'Αυτό συνήθως προκαλεί λάθος αριθμό επαναλήψεων.');}
        const et=typeOf(s.expr);if(!assignable(tt,et))E(s.line,`Δεν μπορεί να καταχωριστεί ${et} στη «${tn}» που είναι ${tt}.`,et==='REAL'&&tt==='INTEGER'?'Ο πραγματικός δεν χωράει σε ακέραιο· άλλαξε τον τύπο της μεταβλητής ή χρησιμοποίησε DIV.':null);
        if(sym&&sym.type.k==='ARRAY'&&s.target.idx.length===0&&tt!=='STRING')E(s.line,`Δεν γίνεται καταχώριση σε ολόκληρο πίνακα «${tn}».`);
        break;}
      case 'read':for(const t of s.targets){if(t.k!=='var'){typeOf(t);continue;}const sym=lookup(t.name);typeOf(t);if(sym){sym.set=true;modified.add(t.name);}}break;
      case 'print':s.args.forEach(a=>typeOf(a));break;
      case 'if':cond(s.cond,'ΕΑΝ',s.line);walk(s.then,loopVars);if(s.else)walk(s.else,loopVars);break;
      case 'for':{const sym=lookup(s.v);if(!sym)undeclared({name:s.v,line:s.line,col:s.col});else{sym.set=true;sym.used=true;if(sym.type.k!=='INTEGER')E(s.line,`Ο μετρητής «${s.v}» του ΓΙΑ πρέπει να είναι INTEGER.`);}
        for(const x of [s.from,s.to,s.step])if(x){const t=typeOf(x);if(t&&t!=='INTEGER')E(s.line,`Τα όρια/βήμα του ΓΙΑ πρέπει να είναι ακέραια (βρέθηκε ${t}).`);}
        if(s.step&&cval(s.step)===0)E(s.line,'Το ΒΗΜΑ του ΓΙΑ είναι 0 → ατέρμονη επανάληψη.');
        walk(s.body,[...loopVars,s.v]);break;}
      case 'while':{cond(s.cond,'ΕΝΟΣΩ',s.line);walk(s.body,loopVars);const cv=vars(s.cond),as=assignedIn(s.body);
        if(cv.size&&![...cv].some(v=>as.has(v)))W(s.line,'Καμία μεταβλητή της συνθήκης του ΕΝΟΣΩ δεν αλλάζει μέσα στο σώμα → πιθανή ατέρμονη επανάληψη.','Ο οδηγός ορίζει: η συνθήκη πρέπει να περιέχει μεταβλητή που μεταβάλλεται στο σώμα.');break;}
      case 'repeat':{walk(s.body,loopVars);cond(s.cond,'ΜΕΧΡΙ',s.line);const cv=vars(s.cond),as=assignedIn(s.body);
        if(cv.size&&![...cv].some(v=>as.has(v)))W(s.line,'Καμία μεταβλητή της συνθήκης του ΜΕΧΡΙ δεν αλλάζει μέσα στο σώμα → πιθανή ατέρμονη επανάληψη.');break;}
      case 'pcall':{const f=subs.get(s.name);
        if(!f){const sg=suggest(s.name,[...subs.keys()]);E(s.line,`Η διαδικασία «${s.name}» δεν υπάρχει.`,sg?`Μήπως εννοείς «${sg}»;`:null,s.col);s.args.forEach(a=>typeOf(a.e,'arg'));break;}
        if(f.kind!=='P'){E(s.line,`Η «${s.name}» είναι συνάρτηση· χρησιμοποίησέ την μέσα σε έκφραση (όχι με ΥΠΟΛΟΓΙΣΕ).`);break;}
        if(s.args.length!==f.params.length)E(s.line,`Η διαδικασία «${s.name}» θέλει ${f.params.length} όρισμα(τα) αλλά πήρε ${s.args.length}.`,null,s.col);
        s.args.forEach((a,i)=>{const fp=f.params[i];typeOf(a.e,'arg');
          if(fp&&fp.ref&&!a.ref)W(s.line,`Το όρισμα ${i+1} της «${s.name}» είναι παράμετρος εξόδου· θα έπρεπε να γραφτεί με «%».`,`π.χ. ΥΠΟΛΟΓΙΣΕ ${s.name}(...%${a.e.name||'Χ'}...)`);
          if(fp&&!fp.ref&&a.ref)W(s.line,`Το «%» στο όρισμα ${i+1} δεν ταιριάζει με τη δήλωση της διαδικασίας.`);
          if(a.ref&&a.e.k==='var'){const sym=lookup(a.e.name);if(sym){sym.set=true;modified.add(a.e.name);}}
          if(a.ref&&a.e.k!=='var')E(s.line,'Το όρισμα με «%» πρέπει να είναι μεταβλητή.');});break;}}}}
    walk(body,[]);
    return modified;
  }
  // κυρίως πρόγραμμα
  const mainScope=new Map(gvars);
  checkBody(prog.body,mainScope,null);
  for(const [n,s] of gvars){if(!s.used&&!s.set)W(s.line,`Η μεταβλητή «${n}» δηλώνεται αλλά δεν χρησιμοποιείται ποτέ.`);
    else if(s.used&&!s.set&&s.type.k!=='ARRAY')W(s.line,`Η μεταβλητή «${n}» διαβάζεται αλλά δεν παίρνει ποτέ τιμή.`,'Αρχικοποίησέ την ή διάβασέ την με ΔΙΑΒΑΣΕ.');}
  // υποπρογράμματα
  for(const sb of prog.subs){const sc=new Map();
    const names=new Set();
    for(const pr of sb.params){names.add(pr.name);const t=sb.inT[pr.name]||sb.outT[pr.name];
      if(!t)E(sb.line,`Η παράμετρος «${pr.name}» του «${sb.name}» δεν δηλώνεται στη ΔΙΕΠΑΦΗ (ΕΙΣΟΔΟΣ/ΕΞΟΔΟΣ).`);
      else{if(pr.ref&&!sb.outT[pr.name])W(sb.line,`Η «%${pr.name}» θα έπρεπε να δηλώνεται και στην ΕΞΟΔΟΣ.`);
        if(!pr.ref&&sb.outT[pr.name])W(sb.line,`Η «${pr.name}» είναι στην ΕΞΟΔΟΣ· στη λίστα παραμέτρων γράψ’ την με «%».`);
        sc.set(pr.name,{type:t,line:sb.line,used:true,set:true});}}
    for(const k of [...Object.keys(sb.inT),...Object.keys(sb.outT)])if(!names.has(k)&&!(k===sb.name&&sb.kind==='F'))W(sb.line,`Η «${k}» δηλώνεται στη ΔΙΕΠΑΦΗ αλλά δεν υπάρχει στις παραμέτρους.`);
    for(const d of sb.vars)for(const n of d.names){if(sc.has(n.name))E(n.line,`Η τοπική «${n.name}» υπάρχει ήδη ως παράμετρος.`);sc.set(n.name,{type:d.type,line:n.line,used:false,set:false});}
    const mod=checkBody(sb.body,sc,sb);
    if(sb.kind==='F'&&!mod.has(sb.name))E(sb.line,`Η συνάρτηση «${sb.name}» δεν δίνει ποτέ τιμή στο όνομά της.`,`Πρόσθεσε μια καταχώριση ${sb.name} := ... πριν το ΤΕΛΟΣ-ΣΥΝΑΡΤΗΣΗΣ.`);
    for(const [n,s] of sc){if(!s.used&&!s.set&&!sb.inT[n]&&!sb.outT[n])W(s.line,`Η τοπική «${n}» του «${sb.name}» δεν χρησιμοποιείται.`);}}
  if(!prog.body.length&&!diags.some(d=>d.sev==='error'))W(prog.mainLine||1,'Το κυρίως πρόγραμμα είναι άδειο.');
}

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

// ===== Μετάφραση σε C (όπως στον «Οδηγό C – Μετατροπή ψευδοκώδικα σε C») =====
// Ονόματα: μεταβλητές, παράμετροι, υποπρογράμματα, τύποι και πεδία με πεζά· οι σταθερές μένουν κεφαλαία (#define).
// Πίνακες: όπως στον οδηγό, a[N] με δείκτες 0..N-1. Ο μετρητής ενός ΓΙΑ που διατρέχει πίνακα ξεκινά από το 0
// (όπου αυτό δεν αλλάζει το αποτέλεσμα)· κάθε άλλος δείκτης γράφεται a[i-1].
// Σχόλια: κάθε σχόλιο του ψευδοκώδικα μεταφέρεται στο αντίστοιχο σημείο της C.
const C_TR={Α:'A',Β:'B',Γ:'G',Δ:'D',Ε:'E',Ζ:'Z',Η:'H',Θ:'TH',Ι:'I',Κ:'K',Λ:'L',Μ:'M',Ν:'N',Ξ:'X',Ο:'O',Π:'P',Ρ:'R',Σ:'S',Τ:'T',Υ:'Y',Φ:'F',Χ:'CH',Ψ:'PS',Ω:'W'};
// λέξεις της C και ονόματα των stdio.h / stdlib.h / string.h που δεν μπορούν να γίνουν ονόματα του προγράμματος
const C_RESERVED=new Set(`auto break case char const continue default do double else enum extern float for goto if inline int long register restrict return short signed sizeof static struct switch typedef union unsigned void volatile while
asm typeof bool true false nullptr alignas alignof constexpr static_assert thread_local linux unix main _res
abort abs alloca asprintf atexit atof atoi atol atoll bcmp bcopy bsearch bzero calloc clearenv clearerr close ctermid div dprintf ecvt environ exit fclose fcvt fdopen feof ferror fflush ffs fgetc fgetpos fgets fileno fopen fprintf fputc fputs fread free freopen fscanf fseek fsetpos ftell fwrite gcvt getc getchar getdelim getenv getline gets getw index itoa labs ldiv link llabs lldiv lseek malloc mblen mbstowcs mbtowc memchr memcmp memcpy memmove memset mktemp on_exit pclose perror popen printf putc putchar putenv puts putw qsort rand random read realloc realpath remove rename rewind rindex scanf select setbuf setenv setstate setvbuf snprintf sprintf srand srandom sscanf stderr stdin stdout strcasecmp strcat strchr strcmp strcoll strcpy strcspn strdup strerror strlen strlwr strncat strncmp strncpy strndup strpbrk strrchr strrev strsep strsignal strspn strstr strtod strtof strtok strtol strtold strtoll strtoul strupr strxfrm system tempnam tmpfile tmpnam uint ulong ungetc unlink unsetenv ushort valloc vfprintf vprintf vscanf vsprintf wcstombs wctomb write`.split(/\s+/));
// συναρτήσεις βιβλιοθήκης που ο μεταγλωττιστής ξέρει και χωρίς #include
const C_BUILTIN_FN=new Set('acos asin atan ceil cos cosh exp fabs floor fmax fmin fmod isalpha isdigit log log10 pow round sin sinh sqrt tan tanh tolower toupper trunc'.split(' '));
const C_RESERVED_CONST=new Set('NULL EOF BUFSIZ RAND_MAX EXIT_SUCCESS EXIT_FAILURE SEEK_SET SEEK_CUR SEEK_END FILE FILENAME_MAX FOPEN_MAX TMP_MAX MB_CUR_MAX L_tmpnam'.split(' '));

function toC(prog){
  const consts=new Map(prog.consts.map(c=>[c.name,c]));
  const gv=new Map();for(const d of prog.vars)for(const n of d.names)gv.set(n.name,d.type);
  const subs=new Map(prog.subs.map(s=>[s.name,s]));
  const recs=new Map((prog.types||[]).map(t=>[t.name,t]));
  let scope=new Map(gv),derefs=new Set(),curSub=null,direct=false;

  // ---- ονόματα ----
  const latin=s=>s==='Π'?'PI':s.replace(/-/g,'_').replace(/[Α-Ω]/g,c=>C_TR[c]||c);
  const used=new Set(),names=new Map(),cnames=new Map();
  const uniq=base=>{let n=base,i=2;while(used.has(n))n=base+'_'+(i++);used.add(n);return n;};
  for(const c of consts.keys()){const n=latin(c).toUpperCase();cnames.set(c,uniq(C_RESERVED_CONST.has(n)?n+'_':n));}
  const nm=name=>{let n=names.get(name);if(n===undefined){n=latin(name).toLowerCase();if(C_RESERVED.has(n)||(subs.has(name)&&C_BUILTIN_FN.has(n)))n+='_';n=uniq(n);names.set(name,n);}return n;};
  // τα ονόματα που είναι ήδη λατινικά παίρνουν πρώτα τη μορφή τους
  {const all=[...gv.keys(),...subs.keys()];for(const t of recs.values())all.push(t.name,...t.fields.map(f=>f.name));
    for(const s of prog.subs){all.push(...s.params.map(p=>p.name));for(const d of s.vars)all.push(...d.names.map(n=>n.name));}
    for(const n of all)if(!/[Α-Ω]/.test(n))nm(n);for(const n of all)nm(n);}
  const vn=name=>!scope.has(name)&&consts.has(name)?cnames.get(name):nm(name);

  // ---- σχόλια ----
  const ind=n=>'    '.repeat(n);
  let pending=(prog.comments||[]).slice();
  const take=f=>{const got=pending.filter(f);if(got.length)pending=pending.filter(c=>!got.includes(c));return got;};
  const cText=(c,n)=>c.text.split('\n').map((l,i)=>{if(!i)return l;const lead=/^\s*/.exec(l)[0].length;return ind(n)+' '.repeat(Math.max(0,lead-(c.col-1)))+l.trimStart();}).join('\n');
  const asBlock=(c,n)=>c.text.startsWith('//')?'/*'+c.text.slice(2).replace(/\*\//g,'* /')+' */':cText(c,n);
  // σχόλια πριν από τη λεκτική μονάδα k, σε δικές τους γραμμές
  const before=(k,n)=>take(c=>c.ti<=k).map(c=>ind(n)+(/\\$/.test(c.text)?asBlock(c,n):cText(c,n))+'\n').join('');
  // σχόλια στο τέλος της ίδιας γραμμής του ψευδοκώδικα
  const trail=(k,n)=>{const l=take(c=>c.ti<k||(c.ti===k&&!c.own));return l.map((c,i)=>'  '+(i<l.length-1||/\\$/.test(c.text)?asBlock(c,n):cText(c,n))).join('');};
  // κολλάει τα σχόλια στο τέλος της τελευταίας γραμμής ενός κομματιού κώδικα
  const withTrail=(code,k,n)=>{const t=trail(k,n);return t?code.replace(/\n$/,'')+t+'\n':code;};

  // ---- τύποι ----
  const baseOf=t=>t.k==='POINTER'?baseOf(t.to):t.k==='REC'?'struct '+nm(t.name):t.k==='LIST'?'struct '+nm(t.of):({INTEGER:'int',REAL:'float',CHAR:'char',BOOLEAN:'int',STRING:'char'}[t.k]||'int');
  const stars=t=>t.k==='POINTER'?'*'+stars(t.to):t.k==='LIST'?'*':'';
  const ctype=t=>baseOf(t)+(stars(t)?' '+stars(t):'');
  const loOf=e=>e.k==='num'?e.v:e.k==='un'&&e.op==='-'&&e.e.k==='num'?-e.e.v:e.k==='var'&&!scope.has(e.name)&&consts.has(e.name)?loOf(consts.get(e.name).expr):1;
  const isChars=t=>!!t&&t.k==='ARRAY'&&t.dims.length===1&&t.of.k==='CHAR';
  // πλήθος στοιχείων· οι πίνακες χαρακτήρων έχουν μία θέση ακόμη για το '\0'
  const size=([lo,hi],ch)=>'['+lin(hi,1-loOf(lo)+(ch?1:0),false)+']';
  const declr=(name,t,param)=>{const el=t.k==='ARRAY'?t.of:t;return stars(el)+name+(t.k==='ARRAY'?t.dims.map((d,i)=>param&&!i?'[]':size(d,isChars(t))).join(''):'')+(el.k==='STRING'?(param&&t.k!=='ARRAY'?'[]':'[64]'):'');};
  const decl=(list,t,param)=>`${baseOf(t.k==='ARRAY'?t.of:t)} ${list.map(n=>declr(nm(n),t,param)).join(', ')}`;
  const typeOf=e=>{switch(e.k){ // τύπος ψευδοκώδικα ή null
    case 'num':return {k:e.isReal?'REAL':'INTEGER'};case 'bool':return {k:'BOOLEAN'};
    case 'str':case 'eoln':return {k:'STRING'};
    case 'var':{const t=scope.get(e.name);if(t)return t.k==='ARRAY'&&e.idx.length?t.of:t;const c=consts.get(e.name);return c?typeOf(c.expr):null;}
    case 'deref':{const b=typeOf(e.base);return b&&b.k==='POINTER'?b.to:null;}
    case 'field':{const b=typeOf(e.base);if(!b||b.k!=='POINTER'||b.to.k!=='REC')return null;const r=recs.get(b.to.name);const f=r&&r.fields.find(x=>x.name===e.field);if(!f)return null;return f.type.k==='ARRAY'&&e.idx.length?f.type.of:f.type;}
    case 'call':{const f=subs.get(e.name);return f&&f.rtype;}
    case 'un':return e.op==='NOT'?{k:'BOOLEAN'}:typeOf(e.e);
    case 'bin':{if(['=','<>','<','<=','>','>=','AND','OR'].includes(e.op))return {k:'BOOLEAN'};if(e.op==='/')return {k:'REAL'};
      const a=typeOf(e.l),b=typeOf(e.r);return {k:(a&&a.k==='REAL')||(b&&b.k==='REAL')?'REAL':'INTEGER'};}}return null;};
  const kindOf=e=>{const t=typeOf(e);return isChars(t)?'str':{REAL:'float',CHAR:'char',STRING:'str',BOOLEAN:'bool'}[t&&t.k]||'int';};

  // ---- εκφράσεις (παρενθέσεις μόνο όπου χρειάζονται) ----
  const PREC={OR:1,AND:2,'=':3,'<>':3,'<':4,'<=':4,'>':4,'>=':4,'+':5,'-':5,'*':6,'/':6,DIV:6,MOD:6};
  const COP={AND:'&&',OR:'||','=':'==','<>':'!=',DIV:'/',MOD:'%'};
  const cstr=s=>'"'+s.replace(/[\\"]/g,'\\$&').replace(/\t/g,'\\t')+'"';
  const lit1=e=>e.k==='str'&&[...e.v].length===1;
  const asChar=e=>lit1(e)?"'"+e.v.replace(/['\\]/g,'\\$&')+"'":kindOf(e)==='str'?E(e,8)+'[0]':E(e,7);
  const as=(e,t)=>t&&t.k==='CHAR'?(lit1(e)?asChar(e):kindOf(e)==='str'?asChar(e):E(e)):E(e);
  // ακέραιες εκφράσεις + και - ως άθροισμα όρων, ώστε το i+1-1 να γράφεται i
  const shifted=new Set();
  const hasShift=e=>!!shifted.size&&!!e&&(e.k==='var'?shifted.has(e.name)&&!e.idx.length:e.k==='bin'&&(e.op==='+'||e.op==='-')?hasShift(e.l)||hasShift(e.r):e.k==='un'&&e.op==='-'&&hasShift(e.e));
  const terms=(e,sg,o)=>{
    if(e.k==='num'&&!e.isReal)o.c+=sg*e.v;
    else if(e.k==='bin'&&(e.op==='+'||e.op==='-')&&kindOf(e)==='int'){terms(e.l,sg,o);terms(e.r,e.op==='+'?sg:-sg,o);}
    else if(e.k==='un'&&e.op==='-'&&kindOf(e)==='int')terms(e.e,-sg,o);
    else{let t;if(e.k==='var'&&!e.idx.length&&shifted.has(e.name)){o.c+=sg;t=vn(e.name);}else t=E(e,6);o.t.push([sg,t]);}
    return o;};
  const lin=(e,add,sp)=>{const o=terms(e,1,{c:add,t:[]}),q=sp?' ':'';const i=o.t.findIndex(x=>x[0]>0);if(i>0)o.t.unshift(...o.t.splice(i,1));
    let r='';for(const [g,t] of o.t)r+=r?(g<0?`${q}-${q}`:`${q}+${q}`)+t:(g<0?'-':'')+t;
    if(!r)return String(o.c);return o.c?r+`${q}${o.c<0?'-':'+'}${q}${Math.abs(o.c)}`:r;};
  const ix=(e,t)=>e.idx.map((x,i)=>'['+lin(x,-loOf(t&&t.k==='ARRAY'&&t.dims[i]?t.dims[i][0]:{k:'num',v:1}),false)+']').join('');
  const arrOf=e=>e.k==='var'?scope.get(e.name):typeOf({...e,idx:[]});
  const E=(e,min=0)=>{const wrap=(s,p)=>p<min?'('+s+')':s;switch(e.k){
    case 'num':return e.isReal&&Number.isInteger(e.v)?e.v+'.0':String(e.v);
    case 'str':return cstr(e.v);case 'bool':return e.v?'1':'0';case 'eoln':return '"\\n"';case 'nil':return 'NULL';
    case 'deref':return min>=6?'(*'+E(e.base,7)+')':'*'+E(e.base,7);
    case 'field':return E(e.base,8)+'->'+nm(e.field)+ix(e,arrOf(e));
    case 'var':{const n=vn(e.name);if(!e.idx.length&&shifted.has(e.name))return wrap(n+' + 1',5);return derefs.has(e.name)&&!e.idx.length?(min>=6?'(*'+n+')':'*'+n):n+ix(e,arrOf(e));}
    case 'call':{const f=subs.get(e.name);return nm(e.name)+'('+e.args.map((a,i)=>as(a,f&&f.params[i]&&ptOf(f,f.params[i].name))).join(', ')+')';}
    case 'un':return e.op==='NOT'?wrap('!'+E(e.e,7),7):min>=5?'(-'+E(e.e,8)+')':'-'+E(e.e,8);
    case 'bin':{const p=PREC[e.op],op=COP[e.op]||e.op;
      if(p===5&&hasShift(e)&&kindOf(e)==='int')return wrap(lin(e,0,true),p);
      if(p===3||p===4){const a=kindOf(e.l),b=kindOf(e.r);
        if(a==='char'||b==='char')return wrap(`${asChar(e.l)} ${op} ${asChar(e.r)}`,p);
        if(a==='str'&&b==='str')return wrap(`strcmp(${E(e.l)}, ${E(e.r)}) ${op} 0`,p);}
      if(e.op==='/')return wrap('(float)'+E(e.l,7)+' / '+E(e.r,7),p);
      return wrap(E(e.l,e.op==='OR'&&e.l.op==='AND'?3:p)+' '+op+' '+E(e.r,e.op==='OR'&&e.r.op==='AND'?3:p+1),p);}}return '';};
  // αντίστροφη συνθήκη (ΜΕΧΡΙ → while): το = γίνεται !=, το AND γίνεται || κ.ο.κ.
  const INV={'=':'<>','<>':'=','<':'>=','>=':'<','>':'<=','<=':'>',AND:'OR',OR:'AND'};
  const not=e=>e.k==='un'&&e.op==='NOT'?e.e:e.k==='bool'?{...e,v:!e.v}:e.k==='bin'&&INV[e.op]?{...e,op:INV[e.op],...(e.op==='AND'||e.op==='OR'?{l:not(e.l),r:not(e.r)}:{})}:{k:'un',op:'NOT',e};
  const ptOf=(f,name)=>f.inT[name]||f.outT[name]||{k:'INTEGER'};
  const isRefVal=t=>t&&t.k!=='ARRAY'&&t.k!=='STRING'; // στη C οι πίνακες/συμβολοσειρές περνούν ήδη με τη διεύθυνσή τους
  const pstr=s=>s.replace(/[\\"]/g,'\\$&').replace(/%/g,'%%').replace(/\t/g,'\\t');
  const negStep=e=>!!e&&(e.k==='num'?e.v<0:e.k==='un'&&e.op==='-'?!negStep(e.e):e.k==='var'&&!scope.has(e.name)&&consts.has(e.name)?negStep(consts.get(e.name).expr):false);

  // ---- διάσχιση ----
  const kids=e=>!e?[]:e.k==='bin'?[e.l,e.r]:e.k==='un'?[e.e]:e.k==='call'?e.args:e.k==='var'?e.idx:e.k==='field'?[e.base,...e.idx]:e.k==='deref'?[e.base]:[];
  const eachE=(e,f)=>{if(!e)return;f(e);kids(e).forEach(x=>eachE(x,f));};
  const exprs=s=>({assign:[s.target,s.expr],read:s.targets,print:s.args,if:[s.cond],while:[s.cond],repeat:[s.cond],for:[s.from,s.to,s.step],pcall:(s.args||[]).map(a=>a.e),newnode:[s.target]}[s.k]||[]);
  const subsOf=s=>[s.then,s.else,s.body].filter(Boolean);
  const eachS=(list,f)=>{for(const s of list){f(s);subsOf(s).forEach(l=>eachS(l,f));}};
  // ονόματα που αλλάζουν τιμή μέσα σε εντολές
  const written=(list,skipFor)=>{const w=new Set(),add=e=>{if(e&&e.k==='var')w.add(e.name);};
    eachS(list,s=>{if(s.k==='assign'||s.k==='newnode')add(s.target);else if(s.k==='read')s.targets.forEach(add);else if(s.k==='for'&&!skipFor)w.add(s.v);
      else if(s.k==='pcall')s.args.forEach((a,i)=>{const f=subs.get(s.name),p=f&&f.params[i];if(a.ref||(p&&p.ref))add(a.e);});});return w;};
  // μετρητές ΓΙΑ που μπορούν να ξεκινούν από το 0: δεν χρησιμοποιούνται έξω από βρόχους τους και δεν αλλάζουν μέσα τους
  let shiftable=new Set();
  const findShiftable=(list,own)=>{const bad=written(list,true),seen=new Set();
    const look=(l,open)=>{for(const s of l){for(const e of exprs(s))eachE(e,x=>{if(x.k==='var'&&!open.has(x.name))bad.add(x.name);});
      if(s.k==='for'){if(open.has(s.v))bad.add(s.v);seen.add(s.v);look(s.body,new Set([...open,s.v]));}else subsOf(s).forEach(b=>look(b,open));}};
    look(list,new Set());shiftable=new Set([...seen].filter(v=>own.has(v)&&!bad.has(v)&&!derefs.has(v)));};
  const isIndex=(list,v)=>{let hit=false;const inLin=e=>e.k==='var'?e.name===v&&!e.idx.length:e.k==='bin'&&(e.op==='+'||e.op==='-')&&(inLin(e.l)||inLin(e.r));
    eachS(list,s=>exprs(s).forEach(e=>eachE(e,x=>{if((x.k==='var'||x.k==='field')&&x.idx.some(inLin))hit=true;})));return hit;};

  // ---- εντολές ----
  const stmts=(list,n)=>list.map(s=>before(s.a,n)+withTrail(st(s,n),s.b,n)).join('');
  // σώμα δομής: «κεφαλή {», εντολές, σχόλια πριν από το κλείσιμο
  const body=(head,list,a,end,n)=>ind(n)+head+trail(a,n)+'\n'+stmts(list,n+1)+before(end,n+1);
  function st(s,n){const I=ind(n);switch(s.k){
    case 'newnode':{const t=typeOf(s.target);const tn=t&&t.k==='POINTER'&&t.to.k==='REC'?nm(t.to.name):'?';return `${I}${E(s.target)} = (struct ${tn} *)malloc(sizeof(struct ${tn}));\n${I}if (${E(s.target)} == NULL) { printf("Δεν υπάρχει διαθέσιμη μνήμη\\n"); exit(1); }\n`;}
    case 'assign':{const isRes=s.target.k==='var'&&(s.isRet||(curSub&&curSub.kind==='F'&&s.target.name===curSub.name));
      const t=isRes?curSub.rtype:typeOf(s.target);if(isRes&&direct)return `${I}return ${as(s.expr,t)};\n`;
      const l=isRes?'_res':E(s.target);
      return t&&(t.k==='STRING'||isChars(t))&&kindOf(s.expr)==='str'?`${I}strcpy(${l}, ${E(s.expr)});\n`:`${I}${l} = ${as(s.expr,t)};\n`;}
    case 'read':return s.targets.map(t=>{const k=kindOf(t);const byPtr=derefs.has(t.name)&&!t.idx.length;
      return `${I}scanf("${{int:'%d',bool:'%d',float:'%f',char:' %c',str:'%'+(isChars(typeOf(t))&&typeOf(t).dims[0][1].k==='num'?typeOf(t).dims[0][1].v:63)+'s'}[k]}", ${byPtr?vn(t.name):(k==='str'?'':'&')+E(t)});\n`;}).join('');
    case 'print':{let f=s.args.length?'':'\\n',a=[];for(const x of s.args){
      if(x.k==='eoln')f+='\\n';else if(x.k==='str')f+=pstr(x.v);
      else{const k=kindOf(x);f+={int:'%d',float:'%f',char:'%c',str:'%s',bool:'%s'}[k];a.push(k==='bool'?E(x,2)+' ? "TRUE" : "FALSE"':E(x));}}
      return `${I}printf("${f}"${a.map(x=>', '+x).join('')});\n`;}
    case 'if':{let o=body(`if (${E(s.cond)}) {`,s.then,s.bodyA,s.elseA,n);
      if(s.else)o+=body('} else {',s.else,s.elseA+1,s.endA,n);return o+I+'}\n';}
    case 'while':return body(`while (${E(s.cond)}) {`,s.body,s.bodyA,s.endA,n)+I+'}\n';
    case 'repeat':return body('do {',s.body,s.bodyA,s.endA,n)+`${I}} while (${E(not(s.cond))});  /* ΜΕΧΡΙ: στη C η συνθήκη αντιστρέφεται */\n`;
    case 'for':{const zero=shiftable.has(s.v)&&isIndex(s.body,s.v),v=E({k:'var',name:s.v,idx:[]},zero?0:6),neg=negStep(s.step),one=!s.step||(s.step.k==='num'&&s.step.v===1),m1=s.step&&s.step.k==='un'&&s.step.op==='-'&&s.step.e.k==='num'&&s.step.e.v===1;
      const step=one?v+'++':m1?v+'--':v+' += '+E(s.step);
      const head=zero?`for (${v} = ${lin(s.from,-1,true)}; ${v} ${neg?'>= '+lin(s.to,-1,true):'< '+lin(s.to,0,true)}; ${step}) {`:`for (${v} = ${E(s.from)}; ${v} ${neg?'>=':'<='} ${E(s.to,5)}; ${step}) {`;
      if(zero)shifted.add(s.v);const o=body(head,s.body,s.bodyA,s.endA,n)+I+'}\n';shifted.delete(s.v);return o;}
    case 'pcall':{const f=subs.get(s.name);return `${I}${nm(s.name)}(${s.args.map((a,i)=>{const p=f&&f.params[i],t=p&&ptOf(f,p.name);
        if(!p||!p.ref||!isRefVal(t))return as(a.e,t);
        return a.e.k==='var'&&derefs.has(a.e.name)&&!a.e.idx.length?vn(a.e.name):'&'+E(a.e,8);}).join(', ')});\n`;}
  }return '';}

  // ---- δηλώσεις ----
  const varLines=(decls,n)=>decls.map(d=>before(d.a,n)+withTrail(ind(n)+decl(d.names.map(x=>x.name),d.type)+';\n',d.b,n)).join('');
  let top='',types='',globals='';
  if(prog.consts.length){top+=before(prog.consts[0].a,0);
    for(const c of prog.consts){const plain=['num','str','bool'].includes(c.expr.k),k=before(c.a,0);top+=k+withTrail(`#define ${cnames.get(c.name)} ${plain?E(c.expr):'('+E(c.expr)+')'}\n`,c.b,0);}
    top+='\n';}
  if(recs.size){const first=before(prog.types[0].a,0);types+=first+'/* Τύποι κόμβων (ενότητα ΤΥΠΟΙ) */\n'+[...recs.values()].filter((t,i,all)=>all.slice(0,i).some(q=>q.fields.some(x=>{const y=x.type.k==='ARRAY'?x.type.of:x.type;return (y.k==='POINTER'&&y.to.name===t.name)||(y.k==='LIST'&&y.of===t.name);}))).map(t=>`struct ${nm(t.name)};\n`).join('');
    for(const t of prog.types){types+=before(t.a,0)+`struct ${nm(t.name)} {${trail(t.fields.length?t.fields[0].a:t.b,0)}\n`;
      for(const f of t.fields)types+=before(f.a,1)+withTrail(ind(1)+decl([f.name],f.type)+';\n',f.b,1);
      types+='};\n\n';}}
  // οι μεταβλητές του κυρίως προγράμματος δηλώνονται μέσα στη main, εκτός αν τις χρησιμοποιεί υποπρόγραμμα
  const mainTok=prog.vars.length?prog.vars[0].a:0;
  let shared=false;
  for(const sb of prog.subs){const own=new Set([sb.name,...sb.params.map(p=>p.name),...sb.vars.flatMap(d=>d.names.map(n=>n.name))]);
    eachS(sb.body,s=>{if(s.k==='for'&&!own.has(s.v)&&gv.has(s.v))shared=true;exprs(s).forEach(e=>eachE(e,x=>{if(x.k==='var'&&!own.has(x.name)&&gv.has(x.name))shared=true;}));});}
  const lead=prog.vars.length?before(mainTok,0):'';
  const mainVars=varLines(prog.vars,shared?0:1);if(shared)globals=mainVars;

  // ---- υποπρογράμματα ----
  // αν το όνομα της συνάρτησης παίρνει τιμή μόνο στο τέλος κάθε διαδρομής, γράφεται απευθείας return
  const isResult=(s,sb)=>s.k==='assign'&&s.target.k==='var'&&(s.isRet||s.target.name===sb.name);
  const tails=(list,sb)=>{const l=list[list.length-1];if(!l)return -1e9;if(isResult(l,sb))return 1;return l.k==='if'&&l.else?tails(l.then,sb)+tails(l.else,sb):-1e9;};
  const order=new Map(prog.subs.map((q,i)=>[q.name,i]));let protos='',bodies='';
  const forward=new Set();
  prog.subs.forEach((q,i)=>eachS(q.body,s=>{if(s.k==='pcall'&&order.get(s.name)>i)forward.add(s.name);exprs(s).forEach(e=>eachE(e,x=>{if(x.k==='call'&&order.get(x.name)>i)forward.add(x.name);}));}));
  for(const sb of prog.subs){
    scope=new Map(gv);derefs=new Set();curSub=sb;const wr=written(sb.body),copies=[];
    for(const p of sb.params)scope.set(p.name,ptOf(sb,p.name));
    for(const d of sb.vars)for(const x of d.names)scope.set(x.name,d.type);
    const params=sb.params.map(p=>{const t=ptOf(sb,p.name);
      if(p.ref&&isRefVal(t)){derefs.add(p.name);return `${baseOf(t)} *${stars(t)}${nm(p.name)}`;}
      if(!p.ref&&!isRefVal(t)&&wr.has(p.name)){const c=uniq(nm(p.name)+'_in');copies.push([p.name,t,c]);return `${baseOf(t.k==='ARRAY'?t.of:t)} ${declr(c,t,true)}`;}
      return decl([p.name],t,true);});
    const own=new Set([...sb.params.map(p=>p.name),...sb.vars.flatMap(d=>d.names.map(n=>n.name))]);findShiftable(sb.body,own);
    let nRes=0;eachS(sb.body,s=>{if(isResult(s,sb))nRes++;});
    const str=sb.kind==='F'&&sb.rtype.k==='STRING';direct=sb.kind==='F'&&!str&&nRes>0&&tails(sb.body,sb)===nRes;
    const ret=sb.kind==='F'?(str?'char *':ctype(sb.rtype)):'void';
    const head=`${ret}${ret.endsWith('*')?'':' '}${nm(sb.name)}(${params.join(', ')||'void'})`;if(forward.has(sb.name))protos+=head+';\n';
    let b=before(sb.varsA,0)+head+'\n{\n'+varLines(sb.vars,1);
    for(const [n,t,c] of copies){b+=ind(1)+decl([n],t)+';  /* πέρασμα με τιμή: αλλάζει μόνο το τοπικό αντίγραφο */\n'+ind(1)+(t.k==='STRING'||isChars(t)?`strcpy(${nm(n)}, ${c})`:`memcpy(${nm(n)}, ${c}, sizeof(${nm(n)}))`)+';\n';}
    if(sb.kind==='F'&&!direct)b+=ind(1)+(str?'static char _res[64]':ctype(sb.rtype)+(stars(sb.rtype)?'':' ')+'_res')+';  /* η τιμή που επιστρέφει η συνάρτηση */\n';
    if(!b.endsWith('{\n'))b+='\n';
    b+=before(sb.bodyA-1,1);{const t=trail(sb.bodyA,1);if(t)b+=ind(1)+t.trim()+'\n';}
    b+=stmts(sb.body,1)+before(sb.endA,1);if(sb.kind==='F'&&!direct)b+=ind(1)+'return _res;\n';
    bodies+=withTrail(b+'}\n',sb.b,0)+'\n';}

  // ---- κυρίως πρόγραμμα ----
  scope=new Map(gv);derefs=new Set();curSub=null;direct=false;findShiftable(prog.body,new Set(gv.keys()));
  const mainLead=before(prog.bodyA-1,0);
  let main='int main()\n{'+trail(prog.bodyA,0)+'\n'+(shared?'':mainVars)+(!shared&&mainVars?'\n':'')
    +ind(1)+'system("chcp 1253");  /* ορθή εμφάνιση ελληνικών στο παράθυρο εξόδου */\n'+stmts(prog.body,1)+before(prog.endA,1);
  main+=ind(1)+'system("PAUSE");  /* αποτρέπει το αυτόματο κλείσιμο του παραθύρου */\n'+ind(1)+'return 0;\n}\n';
  main=withTrail(main,prog.endA+1,0);
  const tail=before(Infinity,0);

  const code=top+types+lead+(globals?globals+'\n':'')+(protos?protos+'\n':'')+bodies+mainLead+main+(tail?'\n'+tail:'');
  return '#include <stdio.h>\n#include <stdlib.h>\n'+(/\b(strcmp|strcpy|memcpy)\(/.test(code)?'#include <string.h>\n':'')+'\n'+code;
}

// ===== Λεξικό όρων ψευδοκώδικα ΕΑΠ (με βάση τον «Συνοπτικό Οδηγό Ψευδοκώδικα») =====
const DICT=[
{t:'ΑΛΓΟΡΙΘΜΟΣ',c:'Δομή προγράμματος',d:'Πρώτη γραμμή του προγράμματος· δίνει όνομα στον αλγόριθμο.',s:'ΑΛΓΟΡΙΘΜΟΣ ΟΝΟΜΑ',e:'ΑΛΓΟΡΙΘΜΟΣ ΑΘΡΟΙΣΜΑ',cc:'(όνομα στο σχόλιο ή στο αρχείο .c)'},
{t:'ΣΤΑΘΕΡΕΣ',c:'Δομή προγράμματος',d:'Δηλώνει ονόματα με σταθερή τιμή που δεν αλλάζει κατά την εκτέλεση. Χωρίζονται με κόμμα και τελειώνουν με ;',s:'ΣΤΑΘΕΡΕΣ\n  ΟΝΟΜΑ = τιμή, ΟΝΟΜΑ2 = τιμή2;',e:'ΣΤΑΘΕΡΕΣ\n  N = 10, MAX = 45.0;',cc:'#define N 10'},
{t:'ΔΕΔΟΜΕΝΑ',c:'Δομή προγράμματος',d:'Ενότητα δήλωσης μεταβλητών: κάθε δήλωση έχει τη μορφή <λίστα ονομάτων> : <τύπος> ;',s:'ΔΕΔΟΜΕΝΑ\n  I, J : INTEGER;',e:'ΔΕΔΟΜΕΝΑ\n  X, Y : REAL;\n  P : ARRAY [1..5] OF INTEGER;',cc:'int i, j;'},
{t:'ΑΡΧΗ',c:'Δομή προγράμματος',d:'Ξεκινά το σώμα του προγράμματος (ή του υποπρογράμματος).',s:'ΑΡΧΗ\n  εντολές\nΤΕΛΟΣ',e:'ΑΡΧΗ\n  ΤΥΠΩΣΕ("Γεια")\nΤΕΛΟΣ',cc:'int main() {'},
{t:'ΤΕΛΟΣ',c:'Δομή προγράμματος',d:'Κλείνει το κυρίως πρόγραμμα. Για υποπρογράμματα: ΤΕΛΟΣ-ΣΥΝΑΡΤΗΣΗΣ / ΤΕΛΟΣ-ΔΙΑΔΙΚΑΣΙΑΣ.',s:'ΤΕΛΟΣ',e:'',cc:'}'},
{t:':=',c:'Εντολές',d:'Εντολή καταχώρησης: υπολογίζει πρώτα την παράσταση και αποθηκεύει το αποτέλεσμα στη μεταβλητή. Για πίνακα: στη μεταβλητή με δείκτη.',s:'μεταβλητή := παράσταση',e:'X := (Y + 10) / 4;\nBATHMOS[5] := 14.5',cc:'x = (y + 10) / 4;',err:'Μην μπερδεύεις το «:=» (καταχώριση) με το «=» (σύγκριση).'},
{t:'ΔΙΑΒΑΣΕ',c:'Εντολές',d:'Εντολή εισόδου: ο αλγόριθμος περιμένει τόσες τιμές από το πληκτρολόγιο όσες και οι μεταβλητές της λίστας.',s:'ΔΙΑΒΑΣΕ (Χ, Υ)',e:'ΔΙΑΒΑΣΕ (P[I])',cc:'scanf("%d", &x);'},
{t:'ΤΥΠΩΣΕ',c:'Εντολές',d:'Εντολή εξόδου: εμφανίζει με τη σειρά μηνύματα (σε "…"), μεταβλητές ή εκφράσεις. Δεν αλλάζει αυτόματα γραμμή· χρησιμοποίησε EOLN.',s:'ΤΥΠΩΣΕ ("μήνυμα", Χ, EOLN)',e:'ΤΥΠΩΣΕ ("Το εμβαδόν είναι: ", E, EOLN)',cc:'printf("Το εμβαδόν είναι: %f\\n", e);'},
{t:'EOLN',c:'Εντολές',d:'Σταθερά αλλαγής γραμμής για χρήση μέσα στην ΤΥΠΩΣΕ.',s:'ΤΥΠΩΣΕ (…, EOLN)',e:'ΤΥΠΩΣΕ ("ΠΛΗ", EOLN, "ΕΑΠ", EOLN)',cc:'\\n'},
{t:'ΕΑΝ',c:'Επιλογή',d:'Δομή επιλογής: αν η συνθήκη είναι αληθής εκτελούνται οι εντολές1, αλλιώς (προαιρετικά) οι εντολές2. Μπορεί να εμφωλεύεται.',s:'ΕΑΝ (συνθήκη) ΤΟΤΕ\n  εντολές1\nΑΛΛΙΩΣ\n  εντολές2\nΕΑΝ-ΤΕΛΟΣ',e:'ΕΑΝ (X > 10) ΤΟΤΕ\n  Y := Y + X\nΑΛΛΙΩΣ\n  Y := Y - X\nΕΑΝ-ΤΕΛΟΣ',cc:'if (x > 10) { y = y + x; } else { y = y - x; }',err:'Ξεχνάς το ΤΟΤΕ ή το ΕΑΝ-ΤΕΛΟΣ. Η συνθήκη πρέπει να είναι λογική έκφραση.'},
{t:'ΤΟΤΕ / ΑΛΛΙΩΣ / ΕΑΝ-ΤΕΛΟΣ',c:'Επιλογή',d:'Μέρη της ΕΑΝ: ΤΟΤΕ ακολουθεί τη συνθήκη· το ΑΛΛΙΩΣ είναι προαιρετικό· το ΕΑΝ-ΤΕΛΟΣ κλείνει τη δομή.',s:'',e:'',cc:'{ } else { }'},
{t:'ΓΙΑ',c:'Επανάληψη',d:'Επανάληψη με γνωστό αριθμό βημάτων. Ο μετρητής παίρνει τιμές από την αρχική έως την τελική (προεπιλεγμένο βήμα 1). Μην αλλάζεις τον μετρητή μέσα στο σώμα.',s:'ΓΙΑ Ι := αρχή ΕΩΣ τέλος [ΜΕ ΒΗΜΑ β] ΕΠΑΝΑΛΑΒΕ\n  εντολές\nΓΙΑ-ΤΕΛΟΣ',e:'ΓΙΑ A := 2 ΕΩΣ 10 ΜΕ ΒΗΜΑ 2 ΕΠΑΝΑΛΑΒΕ\n  ΤΥΠΩΣΕ (A)\nΓΙΑ-ΤΕΛΟΣ',cc:'for (a = 2; a <= 10; a += 2) { … }',err:'Το ΒΗΜΑ 0 δίνει ατέρμονη επανάληψη. Για φθίνουσα πορεία χρησιμοποίησε αρνητικό βήμα.'},
{t:'ΕΩΣ / ΜΕ ΒΗΜΑ',c:'Επανάληψη',d:'Στο ΓΙΑ: ΕΩΣ ορίζει την τελική τιμή· ΜΕ ΒΗΜΑ την αύξηση (ή μείωση) σε κάθε βήμα.',s:'',e:'',cc:''},
{t:'ΕΝΟΣΩ',c:'Επανάληψη',d:'Ελέγχει τη συνθήκη ΠΡΙΝ από κάθε επανάληψη· μπορεί να μην εκτελεστεί ποτέ. Η συνθήκη πρέπει να περιέχει μεταβλητή που αλλάζει μέσα στο σώμα.',s:'ΕΝΟΣΩ (συνθήκη) ΕΠΑΝΑΛΑΒΕ\n  εντολές\nΕΝΟΣΩ-ΤΕΛΟΣ',e:'Ι := 1;\nΕΝΟΣΩ (Ι <= 10) ΕΠΑΝΑΛΑΒΕ\n  ΤΥΠΩΣΕ (Ι);\n  Ι := Ι + 1\nΕΝΟΣΩ-ΤΕΛΟΣ',cc:'while (i <= 10) { … }',err:'Αν ξεχάσεις το Ι := Ι + 1 η επανάληψη δεν τελειώνει ποτέ.'},
{t:'ΕΠΑΝΑΛΑΒΕ … ΜΕΧΡΙ',c:'Επανάληψη',d:'Εκτελεί το σώμα τουλάχιστον μία φορά και ελέγχει τη συνθήκη στο ΤΕΛΟΣ. Σταματά όταν η συνθήκη γίνει ΑΛΗΘΗΣ (αντίστροφα από το while της C).',s:'ΕΠΑΝΑΛΑΒΕ\n  εντολές\nΜΕΧΡΙ (συνθήκη)',e:'ΕΠΑΝΑΛΑΒΕ\n  ΔΙΑΒΑΣΕ (N)\nΜΕΧΡΙ (N > 0)',cc:'do { … } while (n <= 0);',err:'Στη C η συνθήκη του do-while είναι η αντίθετη.'},
{t:'INTEGER',c:'Τύποι',d:'Ακέραιοι αριθμοί, π.χ. 5, 18, -17.',s:'Ι : INTEGER;',e:'',cc:'int'},
{t:'REAL',c:'Τύποι',d:'Πραγματικοί αριθμοί, π.χ. 3.1, -24.6.',s:'Χ : REAL;',e:'',cc:'float'},
{t:'CHAR',c:'Τύποι',d:'Ένας μόνο χαρακτήρας, π.χ. "A".',s:'C : CHAR;',e:'',cc:'char'},
{t:'BOOLEAN',c:'Τύποι',d:'Λογική τιμή: TRUE ή FALSE.',s:'TELOS : BOOLEAN;',e:'',cc:'int (0/1)'},
{t:'STRING',c:'Τύποι',d:'Ακολουθία χαρακτήρων, π.χ. "NIKOS!".',s:'ONOMA : STRING;',e:'',cc:'char onoma[64];'},
{t:'ARRAY',c:'Τύποι',d:'Πίνακας: σύνθετος τύπος με πολλά στοιχεία ίδιου τύπου. Οι δείκτες ξεκινούν από το 1. Με δύο διαστάσεις: [γραμμές, στήλες].',s:'Ονομα : ARRAY [1..Ν] OF τύπος;\nΠ : ARRAY [1..Μ, 1..Ν] OF τύπος;',e:'BATHMOS : ARRAY [1..20] OF INTEGER;\nBATHMOS[3] := 15',cc:'int bathmos[20]; (δείκτες 0..19)',err:'Δείκτης εκτός ορίων (π.χ. P[0] ή P[N+1]) είναι από τα συχνότερα λάθη.'},
{t:'+ - * /',c:'Τελεστές',d:'Αριθμητικοί τελεστές. Το «/» δίνει πάντα πραγματικό αποτέλεσμα (5/2 = 2.5).',s:'',e:'',cc:'+ - * /'},
{t:'DIV',c:'Τελεστές',d:'Πηλίκο ακέραιας διαίρεσης: 5 DIV 2 = 2. Μόνο για ακεραίους.',s:'α DIV β',e:'K := (I-1) DIV N',cc:'/ (σε int)'},
{t:'MOD',c:'Τελεστές',d:'Υπόλοιπο ακέραιας διαίρεσης: 5 MOD 2 = 1. Μόνο για ακεραίους.',s:'α MOD β',e:'ΕΑΝ (Χ MOD 2 = 0) ΤΟΤΕ …',cc:'%'},
{t:'= <> < <= > >=',c:'Τελεστές',d:'Τελεστές σύγκρισης· το αποτέλεσμα είναι BOOLEAN.',s:'',e:'',cc:'== != < <= > >='},
{t:'AND OR NOT',c:'Τελεστές',d:'Λογικοί τελεστές. Βάζε παρενθέσεις γύρω από κάθε σύγκριση: (Χ > 0) AND (Χ < 5).',s:'',e:'',cc:'&& || !'},
{t:'TRUE / FALSE',c:'Τιμές',d:'Οι δύο λογικές τιμές.',s:'',e:'',cc:'1 / 0'},
{t:'ΣΥΝΑΡΤΗΣΗ',c:'Υποπρογράμματα',d:'Υποπρόγραμμα που υπολογίζει και επιστρέφει ΜΙΑ τιμή (δίνοντας τιμή στο όνομά της). Καλείται μέσα σε έκφραση.',s:'ΣΥΝΑΡΤΗΣΗ ΟΝΟΜΑ(παρ) : ΤΥΠΟΣ\nΔΙΕΠΑΦΗ\n  ΕΙΣΟΔΟΣ ...\nΑΡΧΗ\n  ΟΝΟΜΑ := ...\nΤΕΛΟΣ-ΣΥΝΑΡΤΗΣΗΣ',e:'ΣΥΝΑΡΤΗΣΗ DYNAMI(a,b): INTEGER',cc:'int dynami(int a, int b) { … return …; }',err:'Η συνάρτηση πρέπει να δίνει τιμή στο όνομά της πριν τελειώσει.'},
{t:'ΔΙΑΔΙΚΑΣΙΑ',c:'Υποπρογράμματα',d:'Υποπρόγραμμα χωρίς τιμή επιστροφής· επικοινωνεί μέσω των παραμέτρων. Καλείται με ΥΠΟΛΟΓΙΣΕ.',s:'ΔΙΑΔΙΚΑΣΙΑ ΟΝΟΜΑ(α, %β)\nΔΙΕΠΑΦΗ\n  ΕΙΣΟΔΟΣ ...\n  ΕΞΟΔΟΣ ...\nΑΡΧΗ … ΤΕΛΟΣ-ΔΙΑΔΙΚΑΣΙΑΣ',e:'ΔΙΑΔΙΚΑΣΙΑ TYPOSE_PINAKA (Pinakas)',cc:'void typose_pinaka(int pinakas[][N])'},
{t:'ΔΙΕΠΑΦΗ / ΕΙΣΟΔΟΣ / ΕΞΟΔΟΣ',c:'Υποπρογράμματα',d:'Η ΔΙΕΠΑΦΗ δηλώνει τα δεδομένα που περνούν: ΕΙΣΟΔΟΣ (προς το υποπρόγραμμα) και ΕΞΟΔΟΣ (προς το κυρίως πρόγραμμα). Τα καθολικά δεδομένα ΔΕΝ είναι ορατά μέσα στο υποπρόγραμμα.',s:'',e:'',cc:'παράμετροι συνάρτησης / δείκτες (*)'},
{t:'ΥΠΟΛΟΓΙΣΕ',c:'Υποπρογράμματα',d:'Κλήση διαδικασίας. Τα ορίσματα εξόδου γράφονται με % μπροστά από το όνομα.',s:'ΥΠΟΛΟΓΙΣΕ ΟΝΟΜΑ (α, %β)',e:'ΥΠΟΛΟΓΙΣΕ ATHRISMA_PINAKON (A, B, %C)',cc:'athrisma_pinakon(a, b, c);'},
{t:'%',c:'Υποπρογράμματα',d:'Σημαίνει ότι η παράμετρος είναι εξόδου (περνά κατά αναφορά): οι αλλαγές φαίνονται στο όνομα του καλούντος.',s:'%Πίνακας',e:'',cc:'& (ή πίνακας)'},
{t:'/* … */  και  //',c:'Σχόλια',d:'Σχόλια: αγνοούνται κατά την εκτέλεση. Χρησιμοποίησέ τα για να εξηγείς τον αλγόριθμο.',s:'/* σχόλιο */   // σχόλιο γραμμής',e:'',cc:'/* … */  //'},
{t:'Μεταβλητή',c:'Έννοιες',d:'Υπολογιστική οντότητα που παριστάνει ένα μέγεθος και αποθηκεύεται στη μνήμη. Το όνομά της ξεκινά με γράμμα.',s:'',e:'',cc:''},
{t:'Τιμή',c:'Έννοιες',d:'Οτιδήποτε δεν χρειάζεται αποθήκευση: 12, 13.6, "N", TRUE. Ο τύπος της φαίνεται από την εμφάνισή της.',s:'',e:'',cc:''},
{t:'Αμυντικός προγραμματισμός',c:'Έννοιες',d:'Έλεγχος εισόδου με ΕΠΑΝΑΛΑΒΕ…ΜΕΧΡΙ, ώστε ο αλγόριθμος να δουλεύει μόνο με έγκυρα δεδομένα (π.χ. 0 < N ≤ 20).',s:'',e:'ΕΠΑΝΑΛΑΒΕ\n  ΔΙΑΒΑΣΕ (N)\nΜΕΧΡΙ ((N>0) AND (N<=20))',cc:''},
{t:'Τράπεζα ίχνους (trace)',c:'Έννοιες',d:'Πίνακας που δείχνει τις τιμές των μεταβλητών μετά από κάθε βήμα — το βασικό εργαλείο για να «τρέξεις τον αλγόριθμο στο χαρτί». Το tab «Ίχνος» το φτιάχνει αυτόματα.',s:'',e:'',cc:''},
{t:'Αναδρομή',c:'Έννοιες',d:'Υποπρόγραμμα που καλεί τον εαυτό του. Χρειάζεται συνθήκη τερματισμού (βασική περίπτωση), αλλιώς προκαλείται υπερχείλιση στοίβας.',s:'',e:'DYNAMI(a, b DIV 2) * DYNAMI(a, (b+1) DIV 2)',cc:''},
{t:'Ατέρμονη επανάληψη',c:'Έννοιες',d:'Βρόχος που δεν τελειώνει ποτέ: η συνθήκη δεν αλλάζει, ΒΗΜΑ 0, ή ξεχασμένη αύξηση του μετρητή.',s:'',e:'',cc:''},
{t:'Ελληνικά γράμματα σε ονόματα',c:'Συχνά λάθη',d:'Τα Ι, Κ, Ν, Χ, Α, Β, Ε, Ο, Ρ, Τ, Υ, Ζ, Η, Μ του ελληνικού αλφαβήτου μοιάζουν με λατινικά αλλά είναι άλλοι χαρακτήρες. Στη C θα δώσουν σφάλμα· γράφε τα ονόματα με λατινικούς χαρακτήρες.',s:'',e:'',cc:''},
];

const EXAMPLES={"Fibonacci — Εβδ. 7": {"code": "ΑΛΓΟΡΙΘΜΟΣ ΕΠAN_ΥΠΟΛ_ΑΚΟΛΟΥΘΙΑΣ_FIBONACCI\nΔΕΔΟΜΕΝΑ\n\tI, N, F, F2: INTEGER;\n\nΑΡΧΗ\nΕΠΑΝΑΛΑΒΕ\n\tΤΥΠΩΣΕ (\"ΔΩΣΕ ΘΕΤΙΚΟ ΑΚΕΡΑΙΟ ΑΡΙΘΜΟ <=20: \");\n\tΔΙΑΒΑΣΕ (N);\n\tΕΑΝ ((N>20) OR (N<=0)) ΤΟΤΕ\n\t\tΤΥΠΩΣΕ(\"ΑΡΙΘΜΟΣ ΕΚΤΟΣ ΟΡΙΩΝ ΣΤΗΝ ΕΙΣΟΔΟ.\")\t\n\tΕΑΝ-ΤΕΛΟΣ\n/* Αμυντικός προγραμματισμός. Εδώ προσπαθούμε να εξασφαλίσουμε ότι ο αριθμός Ν του οποίου θα υπολογίσουμε το Ν-οστό όρο είναι μεταξύ 1 έως και 20 */\nΜΕΧΡΙ ((N <= 20) AND (N > 0));\n\nF:=0; \nF2:=1;\nΓΙΑ I:= 1 ΕΩΣ N ΕΠΑΝΑΛΑΒΕ /* Εκτέλεσε την επαναληπτική διαδικασία */\n\tF:= F+F2;\n\tF2:=F-F2\nΓΙΑ-ΤΕΛΟΣ;\nΤΥΠΩΣΕ (\"O \", N,\"-ΟΣ ΟΡΟΣ ΤΗΣ ΑΚΟΛΟΥΘΙΑΣ FIBONACCI ΕΙΝΑΙ: \", F)\nΤΕΛΟΣ\n", "input": "10"}, "Δύναμη με αναδρομή — Εβδ. 9": {"code": "ΑΛΓΟΡΙΘΜΟΣ ΔΥΝΑΜΗ \n         \nΔΕΔΟΜΕΝΑ\n \tM, N: INTEGER;\n\t\nΣΥΝΑΡΤΗΣΗ DYNAMI_TYPE1(a,b): INTEGER\nΔΙΕΠΑΦΗ\n\tΕΙΣΟΔΟΣ\n\t\ta,b: INTEGER;\n\t\nΑΡΧΗ\n\tΕΑΝ (b=0) ΤΟΤΕ \n\t\tDYNAMI_TYPE1:=1\n\tΑΛΛΙΩΣ\n\t\tΕΑΝ (b=1) ΤΟΤΕ \n\t\t\tDYNAMI_TYPE1:=a\n\t\tΑΛΛΙΩΣ \n\t\t\tDYNAMI_TYPE1:= DYNAMI_TYPE1 (a,(b DIV 2))* DYNAMI_TYPE1 (a,((b+1) DIV 2))\n\t\tΕΑΝ-ΤΕΛΟΣ\n\tΕΑΝ-ΤΕΛΟΣ\nΤΕΛΟΣ-ΣΥΝΑΡΤΗΣΗΣ\n\n\nΑΡΧΗ \t\t/* κυρίως πρόγραμμα */\n\tΤΥΠΩΣΕ (\"ΔΩΣΕ ΑΚΕΡΑΙΟ ΑΡΙΘΜΟ ΩΣ ΒΑΣΗ: \");\n\tΔΙΑΒΑΣΕ (M);  \t\t/* Ανάγνωση του όρου που θέλουμε να αποτελέσει την βάση */\n\tΕΠΑΝΑΛΑΒΕ \n\t\tΤΥΠΩΣΕ (\"ΔΩΣΕ ΑΚΕΡΑΙΟ ΑΡΙΘΜΟ >= 0 ΩΣ ΕΚΘΕΤΗ: \");\n\t\tΔΙΑΒΑΣΕ (N);  /* Ανάγνωση του όρου που θέλουμε να αποτελέσει εκθέτη */\n\t\tΕΑΝ (N<0) ΤΟΤΕ\n\t\t\tΤΥΠΩΣΕ(\"ΑΡΙΘΜΟΣ ΕΚΤΟΣ ΟΡΙΩΝ ΣΤΗΝ ΕΙΣΟΔΟ\", EOLN)\n\t\tΕΑΝ-ΤΕΛΟΣ\n\tΜΕΧΡΙ (N >= 0); \n\tΤΥΠΩΣΕ(DYNAMI_TYPE1(M, N)) \nΤΕΛΟΣ \t\t/* κυρίως πρόγραμμα */\n", "input": "2 10"}, "Μέγιστα με απαλοιφή γραμμών/στηλών — Εβδ. 6": {"code": "ΑΛΓΟΡΙΘΜΟΣ ΜΕΓΙΣΤΟ\nΣΤΑΘΕΡΕΣ\n\tN=3, M=4, T=12;\nΔΕΔΟΜΕΝΑ\nI,K,MAX,ROW,COL: INTEGER;\n \nP: ARRAY [1..T] OF INTEGER;\n/* P είναι ο αρχικός μονοδιάστατος πίνακας */\nAR: ARRAY[1..M,1..N] OF INTEGER; \n/* AR είναι ο δισδιάστατος πίνακας όπου αποθηκεύονται τελικά τα στοιχεία */\nEXCLUDED_ROW: ARRAY[1..M] OF BOOLEAN; \t\n/* Περιέχει την κατάσταση των γραμμών δείχνει αν είναι απαγορευμένες ή όχι */ \nEXCLUDED_COL: ARRAY[1..N] OF BOOLEAN; \n/* Περιέχει την κατάσταση των στηλών δείχνει αν είναι απαγορευμένες ή όχι */ \n\nΑΡΧΗ\n\n\t/* Εισαγωγή στο μονοδιάστατο πίνακα P με αμυντικό προγραμματισμό */\n\tΤΥΠΩΣΕ (\"Δώσε τιμή στο πρώτο στοιχείο του πίνακα\");\n\tΔΙΑΒΑΣΕ (P[1]); /* Επειδή αν Κ και Ι ισούνται με 1, τότε θα συγκρίνει με τον εαυτό του */\n\tI:=2;\n\tΕΝΟΣΩ (I<=M*N) ΕΠΑΝΑΛΑΒΕ\n\t\tΤΥΠΩΣΕ (\"Δώσε τιμή για τον πίνακα\");\n\t\tΔΙΑΒΑΣΕ (P[I]); /* Σύγκρινε το εισαγόμενο με τα στοιχεία του πίνακα */\n\t\tK:=1;\n\t\tΕΝΟΣΩ (K<=I-1) ΕΠΑΝΑΛΑΒΕ \n\t\t\tΕΑΝ (P[I]=P[K]) ΤΟΤΕ\n\t\t\t\tΤΥΠΩΣΕ(\"ΔΩΣΑΤΕ ΙΔΙΟ ΑΡΙΘΜΟ. ΔΩΣΤΕ ΞΑΝΑ ΑΡΙΘΜΟ.\");\n\t\t\t\tI:=I-1;\n\t\t\t\tK:=I /* K:=I για να βγει από την εσωτερική επαναληπτική δομή (ΕΝΟΣΩ-ΕΠΑΝΑΛΑΒΕ) αν βρεθεί ο ίδιος αριθμός */\n\t\t\tΕΑΝ-ΤΕΛΟΣ;\n\t\t\tK:=K+1\n\t\tΕΝΟΣΩ-ΤΕΛΟΣ;\n\tI:=I+1\n\tΕΝΟΣΩ-ΤΕΛΟΣ;\n\n\n\n\t/* Ακολουθεί η εισαγωγή από το μονοδιάστατο πίνακα P στο δισδιάστατο πίνακα AR. Η διαίρεση (Ι-1)DIV Ν έχει σαν αποτέλεσμα το ακέραιο μέρος του πηλίκου */\n\tΓΙΑ I:=1 ΕΩΣ M*N ΕΠΑΝΑΛΑΒΕ\n\t\tK:=(I-1)DIV N;\n\t\tAR[K+1,I-K*N]:=P[I]\n\tΓΙΑ-ΤΕΛΟΣ;\n\t/* Αρχικοποίηση των πινάκων κατάστασης γραμμών και στηλών */\n\tΓΙΑ I:=1 ΕΩΣ M ΕΠΑΝΑΛΑΒΕ\n\t\tEXCLUDED_ROW[I]:=FALSE\n\tΓΙΑ-ΤΕΛΟΣ;\n\tΓΙΑ I:=1 ΕΩΣ N ΕΠΑΝΑΛΑΒΕ\n\t\tEXCLUDED_COL[I]:=FALSE\n\tΓΙΑ-ΤΕΛΟΣ;\n\tMAX:= AR[1,1]; /* ΜΑΧ γίνεται ίσο με τον ελάχιστο integer. Εύρεση του Μέγιστου όλου του Πίνακα */\n\tΓΙΑ I:=1 ΕΩΣ M ΕΠΑΝΑΛΑΒΕ\n\t\tΓΙΑ K:=1 ΕΩΣ N ΕΠΑΝΑΛΑΒΕ\n\t\t\tΕΑΝ (MAX<AR[I,K]) ΤΟΤΕ\n\t\t\t\tMAX:=AR[I,K];\n\t\t\t\tROW:=I;\n\t\t\t\tCOL:=K\n\t\t\tΕΑΝ-ΤΕΛΟΣ\n\t\tΓΙΑ-ΤΕΛΟΣ\n\tΓΙΑ-ΤΕΛΟΣ;\n\tΤΥΠΩΣΕ(\"MΕΓΙΣΤΟΣ: \",MAX);\n\t/* Μαρκάρισμα της γραμμής και της στήλης του μέγιστου */\n\tEXCLUDED_ROW[ROW]:=TRUE;\n\tEXCLUDED_COL[COL]:=TRUE;\n\t/* Εφαρμογή της μεθόδου εύρεσης των μεγίστων μέσω απαλοιφής γραμμών και στηλών. Όταν θα έχουν βρεθεί όλα τα μέγιστα το MAX θα παραμείνει ίσο με -32768 και δε θα πάρει άλλη τιμή. */\n\tΕΝΟΣΩ (MAX<>-32768) ΕΠΑΝΑΛΑΒΕ\n\t\tMAX:=-32768;\n\t\tΓΙΑ I:=1 ΕΩΣ M ΕΠΑΝΑΛΑΒΕ\n\t\t\tΓΙΑ K:=1 ΕΩΣ N ΕΠΑΝΑΛΑΒΕ\n\t\t\t\tΕΑΝ ((MAX<AR[I,K]) AND (EXCLUDED_ROW[I]=FALSE) AND (EXCLUDED_COL[K]=FALSE)) ΤΟΤΕ\n\t\t\t\t\tMAX:=AR[I,K];\n\t\t\t\t\tROW:=I;\n\t\t\t\t\tCOL:=K\n\t\t\t\tΕΑΝ-ΤΕΛΟΣ\n\t\t\tΓΙΑ-ΤΕΛΟΣ\n\t\tΓΙΑ-ΤΕΛΟΣ;\n\t\t/* Εάν δεν έχουμε βρει όλα τα μέγιστα εμφάνισε την τιμή του MAX */\n\t\tΕΑΝ (MAX<>-32768) ΤΟΤΕ\n\t\t\tΤΥΠΩΣΕ(\"MΕΓΙΣΤΟΣ: \",MAX);\n\t\t\tEXCLUDED_ROW[ROW]:=TRUE;\n\t\t\tEXCLUDED_COL[COL]:=TRUE\n\t\tΕΑΝ-ΤΕΛΟΣ\n\tΕΝΟΣΩ-ΤΕΛΟΣ\nΤΕΛΟΣ\n \n", "input": "5 3 9 1 7 2 8 4 6 10 11 12"}, "Υποπρογράμματα και πίνακες — Εβδ. 8": {"code": "ΑΛΓΟΡΙΘΜΟΣ YΠΟΠΡΟΓΡΑΜΜΑΤΑ\nΣΤΑΘΕΡΕΣ\nΝ = 3;\nΔΕΔΟΜΕΝΑ\n \tΑ:ARRAY [1..N, 1..N] OF INTEGER;\n             Β:ARRAY [1..N, 1..N] OF INTEGER;\n             C:ARRAY [1..N, 1..N] OF INTEGER;\n             X, Ι: INTEGER;    \n                                     /* Χ η μεταβλητή για το αποτέλεσμα της συνάρτησης  VRES_MAX*/\n                                     /* Ι η μεταβλητή για την διαπέραση του πίνακα Max  */\nMax: ARRAY [1..N] OF INTEGER; /* Ο πίνακας με τις μέγιστες τιμές */\n\nΔΙΑΔΙΚΑΣΙΑ EISAGOGI_PINAKA (%Pinakas)\nΔΙΕΠΑΦΗ\n        ΕΙΣΟΔΟΣ\n             Pinakas: ARRAY[1..N, 1..N] OF INTEGER;\n        ΕΞΟΔΟΣ\n             Pinakas: ARRAY[1..N, 1..N] OF INTEGER;\nΔΕΔΟΜΕΝΑ /*   τοπικά, της διαδικασίας */\n    Ι, J: INTEGER;\nΑΡΧΗ  /* εντολές της διαδικασίας  */\nΓΙΑ Ι:= 1 ΕΩΣ Ν ΕΠΑΝΑΛΑΒΕ\nΓΙΑ J:= 1 ΕΩΣ Ν ΕΠΑΝΑΛΑΒΕ\nΤΥΠΩΣΕ (\"ΔΩΣΤΕ ΣΤΟΙΧΕΙΟ [\", I, \",\", J, \"]: \");\nΔΙΑΒΑΣΕ (Pinakas[I, J])\nΓΙΑ-ΤΕΛΟΣ\n          ΓΙΑ-ΤΕΛΟΣ  \nΤΕΛΟΣ-ΔΙΑΔΙΚΑΣΙΑΣ\n/* -------------------------------------------------------------------------- */\n\nΔΙΑΔΙΚΑΣΙΑ TYPOSE_PINAKA (Pinakas)\nΔΙΕΠΑΦΗ\n        ΕΙΣΟΔΟΣ\n             Pinakas: ARRAY[1..N, 1..N] OF INTEGER;\nΔΕΔΟΜΕΝΑ    /*   τοπικά, της διαδικασίας */\n    Ι, J: INTEGER;\nΑΡΧΗ   /* εντολές της διαδικασίας  */\nΓΙΑ Ι:= 1 ΕΩΣ Ν ΕΠΑΝΑΛΑΒΕ\nΓΙΑ J:= 1 ΕΩΣ Ν ΕΠΑΝΑΛΑΒΕ\nΤΥΠΩΣΕ (Pinakas[I, J], \" \")\n                       ΓΙΑ-ΤΕΛΟΣ;\n         /* Αλλαγή γραμμής ώστε ο πίνακας να\n              εμφανίζεται σε γραμμές και στήλες */\n          ΤΥΠΩΣΕ (EOLN)  \n          ΓΙΑ-ΤΕΛΟΣ  \nΤΕΛΟΣ-ΔΙΑΔΙΚΑΣΙΑΣ\n/* -------------------------------------------------------------------------- */\nΔΙΑΔΙΚΑΣΙΑ ATHRISMA_PINAKON (Pin_1, Pin_2, %Pin_3)\nΔΙΕΠΑΦΗ\n        ΕΙΣΟΔΟΣ\n             Pin_1, Pin_2: ARRAY[1..N, 1..N] OF INTEGER;\n        ΕΞΟΔΟΣ\n             Pin_3: ARRAY[1..N, 1..N] OF INTEGER;\n\nΔΕΔΟΜΕΝΑ     /* τοπικά, της διαδικασίας */\n    I, J:INTEGER;\n\nΑΡΧΗ        /* εντολές της διαδικασίας */\n    ΓΙΑ I:= 1 ΕΩΣ N ΕΠΑΝΑΛΑΒΕ\n     \tΓΙΑ J:= 1 ΕΩΣ N ΕΠΑΝΑΛΑΒΕ\n        \t\tPin_3[I, J] := Pin_1[I,J]+Pin_2[I,J]\n     \tΓΙΑ-ΤΕΛΟΣ\n     ΓΙΑ-ΤΕΛΟΣ  \nΤΕΛΟΣ-ΔΙΑΔΙΚΑΣΙΑΣ\n/* ----------------------------------------------------------- */\nΣΥΝΑΡΤΗΣΗ ATHRISMA_DIAGONIOY (Pinakas): INTEGER\nΔΙΕΠΑΦΗ\n        ΕΙΣΟΔΟΣ\n             Pinakas: ARRAY[1..N, 1..N] OF INTEGER;\n\nΔΕΔΟΜΕΝΑ    /* τοπικά, της συνάρτησης */\n    I, sum: INTEGER;\n\nΑΡΧΗ  \t   /* εντολές της συνάρτησης */\n  \tsum:=0;\n  \tΓΙΑ I:= 1 ΕΩΣ N ΕΠΑΝΑΛΑΒΕ\n        \t\tsum:=sum+Pinakas[I,I]    \n  \tΓΙΑ-ΤΕΛΟΣ;  \n  \tATHRISMA_DIAGONIOY :=sum\nΤΕΛΟΣ-ΣΥΝΑΡΤΗΣΗΣ\n/* -----------------------------------------------------------*/\nΔΙΑΔΙΚΑΣΙΑ VRES_MAX(Pin_1, %Pin_2)\nΔΙΕΠΑΦΗ\n        ΕΙΣΟΔΟΣ\n             Pin_1: ARRAY[1..N, 1..N] OF INTEGER;\n        ΕΞΟΔΟΣ\n             Pin_2: ARRAY[1..N] OF INTEGER;\n\nΔΕΔΟΜΕΝΑ     /* τοπικά, της διαδικασίας */\n    I, J:INTEGER;\nΑΡΧΗ        /* εντολές της διαδικασίας  */\n  \tΓΙΑ I:= 1 ΕΩΣ N ΕΠΑΝΑΛΑΒΕ\n     \t\tPin_2[I]:=Pin_1[I,1];    /* αρχικοποίηση μέγιστου γραμμής Ι */ \n     \t\tΓΙΑ J:= 2 ΕΩΣ N ΕΠΑΝΑΛΑΒΕ\n       \t\t\tΕΑΝ ( Pin_1[I,J] > Pin_2[I] ) ΤΟΤΕ\n          \t\t\t\tPin_2[I] := Pin_1[I,J]\n       \t\t\tΕΑΝ-ΤΕΛΟΣ\n     \t\tΓΙΑ-ΤΕΛΟΣ\n  \tΓΙΑ-ΤΕΛΟΣ  /* υπολογισμός μέγιστου κάθε γραμμής */ \nΤΕΛΟΣ-ΔΙΑΔΙΚΑΣΙΑΣ\n/* -----------------------------------------------------------*/\n\nΑΡΧΗ \t\t/* κυρίως πρόγραμμα */\n      ΤΥΠΩΣΕ (\"ΔΩΣΤΕ ΑΚΕΡΑΙΟΥΣ ΓΙΑ ΤΟΝ ΠΙΝΑΚΑ A\", EOLN);\n      ΥΠΟΛΟΓΙΣΕ EISAGOGI_PINAKA (%A); /* Κλήση Διαδικασίας */\n      \n      ΤΥΠΩΣΕ (\"ΠΙΝΑΚΑΣ Α\", EOLN);\n      ΥΠΟΛΟΓΙΣΕ TYPOSE_PINAKA (A);\n      \n     ΤΥΠΩΣΕ (\"ΔΩΣΤΕ ΑΚΕΡΑΙΟΥΣ ΓΙΑ ΤΟΝ ΠΙΝΑΚΑ Β\", EOLN);\n      ΥΠΟΛΟΓΙΣΕ EISAGOGI_PINAKA (%Β);\n      \n      ΤΥΠΩΣΕ (\"ΠΙΝΑΚΑΣ Α\", EOLN);\n      ΥΠΟΛΟΓΙΣΕ TYPOSE_PINAKA (Β);\n\n      ΥΠΟΛΟΓΙΣΕ ATHRISMA_PINAKON (A, B, %C);\n      ΤΥΠΩΣΕ (\"ΠΙΝΑΚΑΣ C\", EOLN);\n      ΥΠΟΛΟΓΙΣΕ TYPOSE_PINAKA (C);\n\n       /* Κλήση της συνάρτησης */\n       X:=ATHRISMA_DIAGONIOY (C); \n       ΤΥΠΩΣΕ(\"TO ΑΘΡΟΙΣΜΑ ΤΩΝ ΣΤΟΙΧΕΙΩΝ ΔΙΑΓΩΝΙΟΥ ΤΟΥ C: \", X, EOLN);\n\n        ΥΠΟΛΟΓΙΣΕ VRES_MAX(C,%Max);\n        ΤΥΠΩΣΕ (\"ΤΑ ΜΕΓΙΣΤΑ ΚΑΘΕ ΓΡΑΜΜΗΣ ΤΟΥ ΠΙΝΑΚΑ C EINAI: \");\n        ΓΙΑ I:= 1 ΕΩΣ N ΕΠΑΝΑΛΑΒΕ\n         \tΤΥΠΩΣΕ (Max[I], \" \")    \n        ΓΙΑ-ΤΕΛΟΣ  \nΤΕΛΟΣ /* κυρίως πρόγραμμα  */\n", "input": "1 2 3 4 5 6 7 8 9 9 8 7 6 5 4 3 2 1"}, "Bubble sort — Εβδ. 9": {"code": "ΑΛΓΟΡΙΘΜΟΣ BUBBLE_SORT\nΣΤΑΘΕΡΕΣ\n  N = 6;\nΔΕΔΟΜΕΝΑ\n  P: ARRAY [1..N] OF INTEGER;\n  I, K, TEMP: INTEGER;\nΑΡΧΗ\n  ΓΙΑ I := 1 ΕΩΣ N ΕΠΑΝΑΛΑΒΕ\n    ΤΥΠΩΣΕ (\"Δώσε τον \", I, \"ο αριθμό: \");\n    ΔΙΑΒΑΣΕ (P[I])\n  ΓΙΑ-ΤΕΛΟΣ;\n  ΓΙΑ I := 1 ΕΩΣ N-1 ΕΠΑΝΑΛΑΒΕ\n    ΓΙΑ K := N ΕΩΣ I+1 ΜΕ ΒΗΜΑ -1 ΕΠΑΝΑΛΑΒΕ\n      ΕΑΝ (P[K] < P[K-1]) ΤΟΤΕ\n        TEMP := P[K];\n        P[K] := P[K-1];\n        P[K-1] := TEMP\n      ΕΑΝ-ΤΕΛΟΣ\n    ΓΙΑ-ΤΕΛΟΣ\n  ΓΙΑ-ΤΕΛΟΣ;\n  ΤΥΠΩΣΕ (\"Ταξινομημένος πίνακας: \");\n  ΓΙΑ I := 1 ΕΩΣ N ΕΠΑΝΑΛΑΒΕ\n    ΤΥΠΩΣΕ (P[I], \" \")\n  ΓΙΑ-ΤΕΛΟΣ;\n  ΤΥΠΩΣΕ (EOLN)\nΤΕΛΟΣ\n", "input": "3 2 8 7 5 1"}, "Εξάσκηση: βρες τα λάθη (σύνταξη)": {"code": "ΑΛΓΟΡΙΘΜΟΣ ΛΑΘΗ1\nΔΕΔΟΜΕΝΑ\n  I, S: INTEGER;\nΑΡΧΗ\n  S := 0;\n  ΓΙΑ I := 1 ΕΩΣ 10 ΕΠΑΝΑΛΑΒΕ\n    S := S + I\n  ΤΥΠΩΣΕ (S);\n  ΕΑΝ S = 55 ΑΛΛΙΩΣ\n    ΓΡΑΨΕ (\"σωστό\")\n  ΕΑΝ-ΤΕΛΟΣ\nΤΕΛΟΣ\n", "input": ""}, "Εξάσκηση: βρες τα λάθη (τύποι, δηλώσεις)": {"code": "ΑΛΓΟΡΙΘΜΟΣ ΛΑΘΗ2\nΣΤΑΘΕΡΕΣ\n  N = 5;\nΔΕΔΟΜΕΝΑ\n  I, S: INTEGER;\n  X: REAL;\n  P: ARRAY [1..N] OF INTEGER;\nΑΡΧΗ\n  S := 0;\n  ΓΙΑ I := 1 ΕΩΣ N ΕΠΑΝΑΛΑΒΕ\n    P[I] := I * 2;\n    S := S + P[I]\n  ΓΙΑ-ΤΕΛΟΣ;\n  X := S / 2;\n  S := X;\n  ΤΥΠΩΣΕ (Y);\n  P[0] := 1;\n  ΕΝΟΣΩ (S > 0) ΕΠΑΝΑΛΑΒΕ\n    ΤΥΠΩΣΕ (S)\n  ΕΝΟΣΩ-ΤΕΛΟΣ\nΤΕΛΟΣ\n", "input": ""}, "Εξάσκηση: σφάλμα εκτέλεσης (όρια πίνακα)": {"code": "ΑΛΓΟΡΙΘΜΟΣ ΛΑΘΗ3\nΔΕΔΟΜΕΝΑ\n  A: ARRAY [1..3] OF INTEGER;\n  I: INTEGER;\nΑΡΧΗ\n  ΓΙΑ I := 1 ΕΩΣ 4 ΕΠΑΝΑΛΑΒΕ\n    A[I] := I * 2;\n    ΤΥΠΩΣΕ (A[I], EOLN)\n  ΓΙΑ-ΤΕΛΟΣ\nΤΕΛΟΣ\n", "input": ""}, "Εξάσκηση: Bayes — τεστ COVID-19 (n διαδοχικά τεστ)": {"code": "ΑΛΓΟΡΙΘΜΟΣ COVID_BAYES\nΣΤΑΘΕΡΕΣ\n  P0 = 0.01;      /* επιπολασμός (προηγούμενη πιθανότητα) */\n  SENS = 0.95;    /* ευαισθησία  P(Θ|Υ)  */\n  SPEC = 0.98;    /* ειδικότητα  P(Α|Ν)  */\nΔΕΔΟΜΕΝΑ\n  N, I, TYPOS: INTEGER;\n  P, PTEST: REAL;\nΑΡΧΗ\n  ΤΥΠΩΣΕ (\"Τύπος (1 = θετικά τεστ, 2 = αρνητικά τεστ): \");\n  ΔΙΑΒΑΣΕ (TYPOS);\n  ΤΥΠΩΣΕ (\"Πλήθος διαδοχικών τεστ n: \");\n  ΔΙΑΒΑΣΕ (N);\n  P := P0;\n  ΓΙΑ I := 1 ΕΩΣ N ΕΠΑΝΑΛΑΒΕ\n    ΕΑΝ TYPOS = 1 ΤΟΤΕ\n      /* P(Θ|Υ) = P(Υ|Θ)·P / [P(Υ|Θ)·P + P(Υ|Α)·(1−P)],  P(Υ|Α) = 1−SPEC */\n      PTEST := SENS * P + (1 - SPEC) * (1 - P);\n      P := SENS * P / PTEST\n    ΑΛΛΙΩΣ\n      /* P(Θ|Ν) = P(Ν|Θ)·P / [P(Ν|Θ)·P + P(Ν|Α)·(1−P)],  P(Ν|Θ) = 1−SENS */\n      PTEST := (1 - SENS) * P + SPEC * (1 - P);\n      P := (1 - SENS) * P / PTEST\n    ΕΑΝ-ΤΕΛΟΣ;\n    ΤΥΠΩΣΕ (\"Μετά το τεστ \", I, \": P(νόσος) = \", P, EOLN)\n  ΓΙΑ-ΤΕΛΟΣ\nΤΕΛΟΣ\n", "input": "1 3"}, "Λίστες: ταξινομημένη εισαγωγή κόμβων — Εβδ. 26": {"code": "ΑΛΓΟΡΙΘΜΟΣ ΤΑΞΙΝΟΜΗΜΕΝΗ_ΛΙΣΤΑ\nΤΥΠΟΙ\n  ΚΟΜΒΟΣ:\n    ΤΙΜΗ: INTEGER;\n    ΕΠΟΜΕΝΟΣ: POINTER[ΚΟΜΒΟΣ];\nΔΕΔΟΜΕΝΑ\n  ΚΕΦΑΛΗ, ΝΕΟΣ, CUR, PRE: POINTER[ΚΟΜΒΟΣ];\n  X, K: INTEGER;\nΑΡΧΗ\n  ΚΕΦΑΛΗ := NIL;\n  ΓΙΑ K := 1 ΕΩΣ 5 ΕΠΑΝΑΛΑΒΕ\n    ΔΙΑΒΑΣΕ (X);\n    ΥΠΟΛΟΓΙΣΕ ΔΗΜΙΟΥΡΓΗΣΕ-ΚΟΜΒΟ (ΝΕΟΣ);\n    ΝΕΟΣ^.ΤΙΜΗ := X;\n    CUR := ΚΕΦΑΛΗ;\n    PRE := NIL;\n    /* βρες τη θέση εισαγωγής */\n    ΕΝΟΣΩ (CUR <> NIL) AND (CUR^.ΤΙΜΗ < X) ΕΠΑΝΑΛΑΒΕ\n      PRE := CUR;\n      CUR := CUR^.ΕΠΟΜΕΝΟΣ\n    ΕΝΟΣΩ-ΤΕΛΟΣ;\n    ΝΕΟΣ^.ΕΠΟΜΕΝΟΣ := CUR;\n    ΕΑΝ PRE = NIL ΤΟΤΕ\n      ΚΕΦΑΛΗ := ΝΕΟΣ\n    ΑΛΛΙΩΣ\n      PRE^.ΕΠΟΜΕΝΟΣ := ΝΕΟΣ\n    ΕΑΝ-ΤΕΛΟΣ\n  ΓΙΑ-ΤΕΛΟΣ;\n  ΤΥΠΩΣΕ (\"Ταξινομημένη λίστα: \");\n  CUR := ΚΕΦΑΛΗ;\n  ΕΝΟΣΩ CUR <> NIL ΕΠΑΝΑΛΑΒΕ\n    ΤΥΠΩΣΕ (CUR^.ΤΙΜΗ, \" \");\n    CUR := CUR^.ΕΠΟΜΕΝΟΣ\n  ΕΝΟΣΩ-ΤΕΛΟΣ;\n  ΤΥΠΩΣΕ (EOLN)\nΤΕΛΟΣ\n", "input": "5 2 8 1 9"}, "Στοίβα με δείκτες (push / pop) — Εβδ. 27": {"code": "ΑΛΓΟΡΙΘΜΟΣ ΣΤΟΙΒΑ\nΤΥΠΟΙ\n  ΚΟΜΒΟΣ:\n    ΤΙΜΗ: INTEGER;\n    ΚΑΤΩ: POINTER[ΚΟΜΒΟΣ];\nΔΕΔΟΜΕΝΑ\n  ΚΟΡΥΦΗ, Τ: POINTER[ΚΟΜΒΟΣ];\n  I: INTEGER;\nΑΡΧΗ\n  ΚΟΡΥΦΗ := NIL;\n  /* push των 10, 20, 30 */\n  ΓΙΑ I := 1 ΕΩΣ 3 ΕΠΑΝΑΛΑΒΕ\n    ΥΠΟΛΟΓΙΣΕ ΔΗΜΙΟΥΡΓΗΣΕ-ΚΟΜΒΟ (Τ);\n    Τ^.ΤΙΜΗ := I * 10;\n    Τ^.ΚΑΤΩ := ΚΟΡΥΦΗ;\n    ΚΟΡΥΦΗ := Τ\n  ΓΙΑ-ΤΕΛΟΣ;\n  /* pop μέχρι να αδειάσει */\n  ΕΝΟΣΩ ΚΟΡΥΦΗ <> NIL ΕΠΑΝΑΛΑΒΕ\n    ΤΥΠΩΣΕ (\"pop: \", ΚΟΡΥΦΗ^.ΤΙΜΗ, EOLN);\n    ΚΟΡΥΦΗ := ΚΟΡΥΦΗ^.ΚΑΤΩ\n  ΕΝΟΣΩ-ΤΕΛΟΣ\nΤΕΛΟΣ\n", "input": ""}};
const CEXAMPLES={"mesos-oros.c · πίνακας και scanf": "#include <stdio.h>\n#include <stdlib.h>\n#define N 5  /* πλήθος βαθμών */\n\nint main()\n{\n    float vathmos[N], sum;\n    int i;\n\n    sum = 0;\n    for (i = 0; i < N; i++) {\n        printf(\"Βαθμός %d: \", i + 1);\n        scanf(\"%f\", &vathmos[i]);\n        sum = sum + vathmos[i];\n    }\n    printf(\"Μέσος όρος: %.2f\\n\", sum / N);\n    return 0;\n}\n", "lista.c · struct, malloc, δείκτες": "#include <stdio.h>\n#include <stdlib.h>\n\nstruct kombos {\n    int timh;\n    struct kombos *next;\n};\n\n/* προσθέτει κόμβο στην αρχή της λίστας */\nvoid eisagogi(struct kombos **head, int x)\n{\n    struct kombos *p;\n\n    p = (struct kombos *)malloc(sizeof(struct kombos));\n    p->timh = x;\n    p->next = *head;\n    *head = p;\n}\n\nint main()\n{\n    struct kombos *head, *p;\n    int i;\n\n    head = NULL;\n    for (i = 1; i <= 5; i++) {\n        eisagogi(&head, i * 10);\n    }\n    p = head;\n    while (p != NULL) {\n        printf(\"%d \", p->timh);\n        p = p->next;\n    }\n    printf(\"\\n\");\n    return 0;\n}\n", "lathos-oria.c · άσκηση: όρια πίνακα": "#include <stdio.h>\n#define N 5\n\n/* Άσκηση: το πρόγραμμα σταματά με σφάλμα. Βρες γιατί. */\nint main()\n{\n    int a[N], i;\n\n    for (i = 1; i <= N; i++) {\n        a[i] = i * i;\n        printf(\"%d\\n\", a[i]);\n    }\n    return 0;\n}\n"};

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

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

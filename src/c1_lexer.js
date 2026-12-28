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

// ===== Λεκτικός αναλυτής =====
const LOOK = {Α:'A',Β:'B',Ε:'E',Ζ:'Z',Η:'H',Ι:'I',Κ:'K',Μ:'M',Ν:'N',Ο:'O',Ρ:'P',Τ:'T',Υ:'Y',Χ:'X'};
function norm(s){return s.toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/ς/g,'Σ').replace(/Σ/g,'Σ');}
function latinize(s){return s.replace(/[Α-Ω]/g,c=>LOOK[c]||c);}
const GREEK_KW = new Set(['ΑΛΓΟΡΙΘΜΟΣ','ΣΤΑΘΕΡΕΣ','ΔΕΔΟΜΕΝΑ','ΑΡΧΗ','ΤΕΛΟΣ','ΕΑΝ','ΤΟΤΕ','ΑΛΛΙΩΣ','ΕΑΝ-ΤΕΛΟΣ','ΓΙΑ','ΕΩΣ','ΜΕ','ΒΗΜΑ','ΕΠΑΝΑΛΑΒΕ','ΓΙΑ-ΤΕΛΟΣ','ΕΝΟΣΩ','ΕΝΟΣΩ-ΤΕΛΟΣ','ΜΕΧΡΙ','ΔΙΑΒΑΣΕ','ΤΥΠΩΣΕ','ΣΥΝΑΡΤΗΣΗ','ΔΙΑΔΙΚΑΣΙΑ','ΔΙΕΠΑΦΗ','ΕΙΣΟΔΟΣ','ΕΞΟΔΟΣ','ΥΠΟΛΟΓΙΣΕ','ΤΕΛΟΣ-ΣΥΝΑΡΤΗΣΗΣ','ΤΕΛΟΣ-ΔΙΑΔΙΚΑΣΙΑΣ','ΤΥΠΟΙ','ΔΗΜΙΟΥΡΓΗΣΕ-ΚΟΜΒΟ']);
const LATIN_KW = new Set(['AND','OR','NOT','DIV','MOD','TRUE','FALSE','OF','ARRAY','INTEGER','REAL','CHAR','BOOLEAN','STRING','EOLN','NIL','POINTER','LIST']);
const GL={Α:['A'],Β:['B'],Γ:['G'],Δ:['D'],Ε:['E'],Ζ:['Z'],Η:['H','I'],Θ:['TH'],Ι:['I'],Κ:['K'],Λ:['L'],Μ:['M'],Ν:['N'],Ξ:['X'],Ο:['O'],Π:['P'],Ρ:['R'],Σ:['S'],Τ:['T'],Υ:['Y','U'],Φ:['F'],Χ:['X','CH'],Ψ:['PS'],Ω:['W','O']};
const LATKEY=new Map();
(function(){for(const k of GREEK_KW){if(k.includes('-')||k.length<3||k==='ΤΕΛΟΣ')continue;let outs=[''];for(const ch of k){const o=GL[ch]||[ch];const n=[];for(const a of outs)for(const b of o)n.push(a+b);outs=n;}for(const o of outs)LATKEY.set(o,k);}})();
const UNSUPPORTED = new Set([]);

function lex(src, diags){
  const toks=[]; let i=0, line=1, col=1; const seenLook=new Set();
  const n=src.length;
  const adv=(k=1)=>{for(let j=0;j<k;j++){if(src[i]==='\n'){line++;col=1}else col++;i++;}};
  const isL=c=>/[A-Za-zΑ-Ωα-ωάέήίόύώϊϋΐΰΆΈΉΊΌΎΏ_]/.test(c);
  const isD=c=>c>='0'&&c<='9';
  while(i<n){
    const c=src[i];
    if(/\s/.test(c)){adv();continue;}
    if(c==='/'&&src[i+1]==='*'){const l0=line,c0=col;adv(2);while(i<n&&!(src[i]==='*'&&src[i+1]==='/'))adv();
      if(i>=n){diags.push({line:l0,col:c0,sev:'error',msg:'Το σχόλιο /* ... */ δεν κλείνει ποτέ.',hint:'Πρόσθεσε */ στο τέλος του σχολίου.'});}else adv(2);continue;}
    if(c==='/'&&src[i+1]==='/'){while(i<n&&src[i]!=='\n')adv();continue;}
    const l=line,cl=col;
    if(c==='"'||c==='“'||c==='”'||c==='«'){
      const close=c==='«'?'»':null; adv(); let s='';
      while(i<n&&src[i]!=='\n'&&!(close?src[i]===close:(src[i]==='"'||src[i]==='”'||src[i]==='“'))){s+=src[i];adv();}
      if(i<n&&src[i]!=='\n')adv(); else diags.push({line:l,col:cl,sev:'error',msg:'Το μήνυμα (string) δεν κλείνει με εισαγωγικά.',hint:'Κλείσε το μήνυμα με ".'});
      toks.push({t:'str',v:s,line:l,col:cl});continue;}
    if(isD(c)){let s='';while(i<n&&isD(src[i])){s+=src[i];adv();}
      if(src[i]==='.'&&isD(src[i+1]||'')){s+='.';adv();while(i<n&&isD(src[i])){s+=src[i];adv();}}
      toks.push({t:'num',v:s,line:l,col:cl});continue;}
    if(isL(c)){let w='';while(i<n&&(isL(src[i])||isD(src[i]))){w+=src[i];adv();}
      let nw=norm(w);
      // σύνθετες λέξεις με παύλα
      const m=/^[\s]*-[\s]*([Α-ΩA-Z]+)/i.exec(src.slice(i,i+30));
      if(m){const tail=norm(m[1]);
        if((['ΕΑΝ','ΓΙΑ','ΕΝΟΣΩ'].includes(nw)&&tail==='ΤΕΛΟΣ')||(nw==='ΤΕΛΟΣ'&&(tail==='ΔΙΑΔΙΚΑΣΙΑΣ'||tail==='ΣΥΝΑΡΤΗΣΗΣ'))||(nw==='ΔΗΜΙΟΥΡΓΗΣΕ'&&tail==='ΚΟΜΒΟ')){
          adv(m[0].length);nw=nw+'-'+tail;w=nw;}}
      if(GREEK_KW.has(nw)){toks.push({t:'kw',v:nw,line:l,col:cl});continue;}
      const lw=latinize(nw);
      if(LATKEY.has(lw)&&/^[A-Z]+$/.test(w.toUpperCase())){const gk=LATKEY.get(lw);diags.push({line:l,col:cl,sev:'warning',msg:`Η λέξη «${w}» γράφτηκε με λατινικά· διαβάστηκε ως ${gk}.`,hint:`Οι λέξεις-κλειδιά του ψευδοκώδικα γράφονται με ελληνικούς χαρακτήρες: ${gk}.`,fix:{type:'replaceAt',line:l,col:cl,len:w.length,text:gk}});toks.push({t:'kw',v:gk,line:l,col:cl});continue;}
      if(LATIN_KW.has(lw)){
        if(lw!==w.toUpperCase()&&/[Α-Ω]/.test(nw))diags.push({line:l,col:cl,sev:'warning',msg:`Η λέξη «${w}» περιέχει ελληνικά γράμματα που μοιάζουν με λατινικά· διαβάστηκε ως ${lw}.`,hint:'Γράψε τις λέξεις AND/OR/NOT/DIV/MOD/INTEGER... με λατινικούς χαρακτήρες.'});
        toks.push({t:'kw',v:lw,line:l,col:cl});continue;}
      if(UNSUPPORTED.has(lw)||UNSUPPORTED.has(nw)){diags.push({line:l,col:cl,sev:'error',msg:`Η δομή «${w}» (δείκτες/εγγραφές/λίστες) δεν υποστηρίζεται από αυτό το εργαλείο.`,hint:'Υποστηρίζονται απλοί τύποι, πίνακες, συναρτήσεις και διαδικασίες.'});}
      if(/[Α-Ω]/.test(nw)&&!/[Α-Ω]/.test(lw)&&!seenLook.has(lw)&&seenLook.add(lw))
        diags.push({line:l,col:cl,sev:'warning',msg:`Το όνομα «${w}» έχει ελληνικά γράμματα που μοιάζουν με λατινικά (π.χ. Ι, Κ, Χ). Διαβάστηκε ως «${lw}» (το ίδιο ισχύει για κάθε εμφάνισή του).`,hint:'Γράφε τα ονόματα μεταβλητών με λατινικούς χαρακτήρες· στη C δεν θα μεταγλωττιστούν αλλιώς.',code:'lookalike'});
      toks.push({t:'id',v:lw,raw:w,line:l,col:cl});continue;}
    const two=src.substr(i,2);
    if([':=','<=','>=','<>','..'].includes(two)){toks.push({t:'op',v:two,line:l,col:cl});adv(2);continue;}
    if('+-*/()[],;:<>=^%.'.includes(c)){toks.push({t:'op',v:c,line:l,col:cl});adv();continue;}
    diags.push({line:l,col:cl,sev:'error',msg:`Άγνωστος χαρακτήρας «${c}».`,hint:'Αφαίρεσέ τον ή βάλ’ τον μέσα σε σχόλιο.'});adv();
  }
  toks.push({t:'eof',v:'<τέλος>',line,col});
  return toks;
}

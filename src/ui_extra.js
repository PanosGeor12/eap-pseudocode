
// ===== Επιπλέον λειτουργίες: χρωματισμός, στοίχιση, δομές, αποθήκευση, πίσω, διορθώσεις =====
const hlay=$('#hlay');
const KWS=new Set(['ΑΛΓΟΡΙΘΜΟΣ','ΣΤΑΘΕΡΕΣ','ΔΕΔΟΜΕΝΑ','ΑΡΧΗ','ΤΕΛΟΣ','ΕΑΝ','ΤΟΤΕ','ΑΛΛΙΩΣ','ΓΙΑ','ΕΩΣ','ΜΕ','ΒΗΜΑ','ΕΠΑΝΑΛΑΒΕ','ΕΝΟΣΩ','ΜΕΧΡΙ','ΔΙΑΒΑΣΕ','ΤΥΠΩΣΕ','ΣΥΝΑΡΤΗΣΗ','ΔΙΑΔΙΚΑΣΙΑ','ΔΙΕΠΑΦΗ','ΕΙΣΟΔΟΣ','ΕΞΟΔΟΣ','ΥΠΟΛΟΓΙΣΕ','ΤΥΠΟΙ','ΕΑΝ-ΤΕΛΟΣ','ΓΙΑ-ΤΕΛΟΣ','ΕΝΟΣΩ-ΤΕΛΟΣ','ΤΕΛΟΣ-ΣΥΝΑΡΤΗΣΗΣ','ΤΕΛΟΣ-ΔΙΑΔΙΚΑΣΙΑΣ','ΔΗΜΙΟΥΡΓΗΣΕ-ΚΟΜΒΟ']);
const TYS=new Set(['INTEGER','REAL','CHAR','BOOLEAN','STRING','ARRAY','OF','POINTER','LIST']);
const OPS=new Set(['AND','OR','NOT','DIV','MOD','TRUE','FALSE','NIL','EOLN']);
const HLRE=/(\/\*[\s\S]*?(?:\*\/|$)|\/\/[^\n]*)|("(?:[^"\n]*)"?|'(?:[^'\n]*)'?|[“”][^“”\n]*[“”])|((?:ΕΑΝ|ΓΙΑ|ΕΝΟΣΩ|ΤΕΛΟΣ|ΔΗΜΙΟΥΡΓΗΣΕ)\s*-\s*[Α-Ωα-ωΆ-Ώά-ώA-Za-z]+)|([Α-Ωα-ωΆ-Ώά-ώA-Za-z_][\wΑ-Ωα-ωΆ-Ώά-ώ]*)|(\d+(?:\.\d+)?)/g;
function hlHtml(t){let out='',last=0,m;HLRE.lastIndex=0;
  while((m=HLRE.exec(t))){out+=esc(t.slice(last,m.index));last=HLRE.lastIndex;const s=m[0];
    if(m[1])out+=`<span class="c">${esc(s)}</span>`;
    else if(m[2])out+=`<span class="s">${esc(s)}</span>`;
    else if(m[3]){const k=norm(s.replace(/\s+/g,''));out+=KWS.has(k)?`<span class="k">${esc(s)}</span>`:esc(s);}
    else if(m[4]){const k=norm(s);const lk=(/^[A-Z]+$/.test(k)&&typeof LATKEY!=='undefined'&&LATKEY.get(k))||k;
      out+=KWS.has(lk)?`<span class="k">${esc(s)}</span>`:TYS.has(k)?`<span class="t">${esc(s)}</span>`:OPS.has(k)?`<span class="o">${esc(s)}</span>`:esc(s);}
    else out+=`<span class="n">${esc(s)}</span>`;}
  return out+esc(t.slice(last))+'\n';}
let lastHl=null;function syncHl(){if(src.value!==lastHl){lastHl=src.value;hlay.innerHTML=hlHtml(lastHl);}hlay.scrollTop=src.scrollTop;hlay.scrollLeft=src.scrollLeft;}
src.addEventListener('scroll',syncHl);src.addEventListener('input',syncHl);setInterval(syncHl,200);

// ---- αυτόματη εσοχή στο Enter, Tab ----
const OPEN_RE=/(ΤΟΤΕ|ΕΠΑΝΑΛΑΒΕ|ΑΡΧΗ|ΑΛΛΙΩΣ|ΔΕΔΟΜΕΝΑ|ΣΤΑΘΕΡΕΣ|ΤΥΠΟΙ|ΔΙΕΠΑΦΗ|ΕΙΣΟΔΟΣ|ΕΞΟΔΟΣ)\s*(\/\*.*\*\/|\/\/.*)?$/;
src.addEventListener('keydown',e=>{
  if(e.key==='Enter'&&!e.ctrlKey&&!e.shiftKey&&!e.altKey){const v=src.value,p=src.selectionStart;const ls=v.lastIndexOf('\n',p-1)+1;const line=v.slice(ls,p);
    const ind=/^[ \t]*/.exec(line)[0];const open=OPEN_RE.test(norm(line.trim()).replace(/;$/,''));
    e.preventDefault();document.execCommand('insertText',false,'\n'+ind+(open?'  ':''));}
  else if(e.key==='Tab'){e.preventDefault();document.execCommand('insertText',false,'  ');}
},true);

// ---- στοίχιση ----
function formatCode(code){const lines=code.replace(/\r\n/g,'\n').split('\n');let d=0,decl=false,fieldMode=false;const out=[];
  for(const raw of lines){const t=raw.trim();if(!t){out.push('');continue;}
    const clean=norm(t.replace(/\/\*.*?\*\//g,'').replace(/\/\/.*$/,'')).trim().replace(/;+$/,'').trim();
    const w=(/^([^\s(;:=]+)/.exec(clean)||['',''])[1];const wl=(typeof LATKEY!=='undefined'&&LATKEY.get(w))||w;
    let ind=d,after=d;
    if(wl==='ΑΛΓΟΡΙΘΜΟΣ'){ind=0;after=0;decl=false;}
    else if(['ΣΤΑΘΕΡΕΣ','ΔΕΔΟΜΕΝΑ','ΤΥΠΟΙ','ΔΙΕΠΑΦΗ'].includes(wl)){ind=0;after=1;decl=true;fieldMode=false;}
    else if(['ΕΙΣΟΔΟΣ','ΕΞΟΔΟΣ'].includes(wl)){ind=1;after=2;decl=true;fieldMode=false;}
    else if(['ΣΥΝΑΡΤΗΣΗ','ΔΙΑΔΙΚΑΣΙΑ'].includes(wl)){ind=0;after=0;decl=false;}
    else if(wl==='ΑΡΧΗ'){ind=0;after=1;decl=false;}
    else if(wl==='ΤΕΛΟΣ'||wl==='ΤΕΛΟΣ-ΣΥΝΑΡΤΗΣΗΣ'||wl==='ΤΕΛΟΣ-ΔΙΑΔΙΚΑΣΙΑΣ'){ind=0;after=0;decl=false;}
    else if(wl==='ΑΛΛΙΩΣ'){ind=Math.max(0,d-1);after=d;}
    else if(['ΕΑΝ-ΤΕΛΟΣ','ΓΙΑ-ΤΕΛΟΣ','ΕΝΟΣΩ-ΤΕΛΟΣ','ΜΕΧΡΙ'].includes(wl)){d=Math.max(1,d-1);ind=d;after=d;}
    else if(decl&&/^[^\s:]+\s*:\s*$/.test(clean)){ind=1;after=2;fieldMode=true;}
    else if(decl&&fieldMode&&/^[^\s:]+\s*:/.test(clean)){ind=2;after=2;}
    else if((wl==='ΕΑΝ'&&/ΤΟΤΕ$/.test(clean))||((wl==='ΓΙΑ'||wl==='ΕΝΟΣΩ')&&/ΕΠΑΝΑΛΑΒΕ$/.test(clean))||clean==='ΕΠΑΝΑΛΑΒΕ'){after=d+1;}
    if(decl&&!['ΣΤΑΘΕΡΕΣ','ΔΕΔΟΜΕΝΑ','ΤΥΠΟΙ','ΔΙΕΠΑΦΗ','ΕΙΣΟΔΟΣ','ΕΞΟΔΟΣ'].includes(wl)&&!fieldMode&&ind===d&&d<1){ind=1;}
    out.push('  '.repeat(ind)+t);d=after;}
  return out.join('\n');}
function setSrc(v){src.focus();src.select();if(!document.execCommand('insertText',false,v))src.value=v;src.dispatchEvent(new Event('input'));syncHl();}
$('#bFmt').onclick=()=>{if(running)return;const o=src.value,n=formatCode(o);if(n!==o)setSrc(n);$('#status').textContent='Έγινε στοίχιση του κώδικα';};

// ---- έτοιμες δομές ----
const SNIPS={
'ΕΑΝ … ΤΟΤΕ … ΕΑΝ-ΤΕΛΟΣ':'ΕΑΝ (συνθήκη) ΤΟΤΕ\n  εντολές\nΕΑΝ-ΤΕΛΟΣ',
'ΕΑΝ … ΤΟΤΕ … ΑΛΛΙΩΣ':'ΕΑΝ (συνθήκη) ΤΟΤΕ\n  εντολές\nΑΛΛΙΩΣ\n  εντολές\nΕΑΝ-ΤΕΛΟΣ',
'ΓΙΑ … ΕΩΣ':'ΓΙΑ I := 1 ΕΩΣ N ΕΠΑΝΑΛΑΒΕ\n  εντολές\nΓΙΑ-ΤΕΛΟΣ',
'ΕΝΟΣΩ':'ΕΝΟΣΩ (συνθήκη) ΕΠΑΝΑΛΑΒΕ\n  εντολές\nΕΝΟΣΩ-ΤΕΛΟΣ',
'ΕΠΑΝΑΛΑΒΕ … ΜΕΧΡΙ':'ΕΠΑΝΑΛΑΒΕ\n  εντολές\nΜΕΧΡΙ (συνθήκη)',
'ΣΥΝΑΡΤΗΣΗ':'ΣΥΝΑΡΤΗΣΗ F(A, B): INTEGER\nΔΙΕΠΑΦΗ\n  ΕΙΣΟΔΟΣ\n    A: INTEGER;\n    B: INTEGER;\n  ΕΞΟΔΟΣ\n    F: INTEGER;\nΔΕΔΟΜΕΝΑ\n  T: INTEGER;\nΑΡΧΗ\n  F := A + B\nΤΕΛΟΣ-ΣΥΝΑΡΤΗΣΗΣ',
'ΔΙΑΔΙΚΑΣΙΑ':'ΔΙΑΔΙΚΑΣΙΑ P(A, %B)\nΔΙΕΠΑΦΗ\n  ΕΙΣΟΔΟΣ\n    A: INTEGER;\n  ΕΞΟΔΟΣ\n    B: INTEGER;\nΑΡΧΗ\n  B := A * 2\nΤΕΛΟΣ-ΔΙΑΔΙΚΑΣΙΑΣ',
'Τύπος κόμβου λίστας (ΤΥΠΟΙ)':'ΤΥΠΟΙ\n  ΚΟΜΒΟΣ:\n    ΤΙΜΗ: INTEGER;\n    ΕΠΟΜΕΝΟΣ: POINTER[ΚΟΜΒΟΣ];',
'Δημιουργία κόμβου':'ΥΠΟΛΟΓΙΣΕ ΔΗΜΙΟΥΡΓΗΣΕ-ΚΟΜΒΟ(P);',
'Πίνακας':'A: ARRAY [1..N] OF INTEGER;',
'Σκελετός προγράμματος':'ΑΛΓΟΡΙΘΜΟΣ ΟΝΟΜΑ\nΣΤΑΘΕΡΕΣ\n  N = 10;\nΔΕΔΟΜΕΝΑ\n  I: INTEGER;\nΑΡΧΗ\n  ΤΥΠΩΣΕ ("Γεια σου", EOLN)\nΤΕΛΟΣ'};
for(const k of Object.keys(SNIPS)){const o=document.createElement('option');o.value=k;o.textContent=k;$('#snip').appendChild(o);}
$('#snip').onchange=e=>{const k=e.target.value;if(!k)return;const v=src.value,p=src.selectionStart;const ls=v.lastIndexOf('\n',p-1)+1;const ind=/^[ \t]*/.exec(v.slice(ls,p))[0];
  src.focus();document.execCommand('insertText',false,SNIPS[k].split('\n').join('\n'+ind));e.target.value='';src.dispatchEvent(new Event('input'));syncHl();};

// ---- αποθήκευση / άνοιγμα ----
const LS={get(k){try{return localStorage.getItem(k);}catch(e){return null;}},set(k,v){try{localStorage.setItem(k,v);return true;}catch(e){return false;}}};
function savedMap(){try{return JSON.parse(LS.get('psk_saved')||'{}');}catch(e){return {};}}
function refreshSaved(){const sel=$('#saved');sel.innerHTML='<option value="">Αποθηκευμένα…</option>';for(const k of Object.keys(savedMap())){const o=document.createElement('option');o.value=k;o.textContent=k;sel.appendChild(o);}}
function loadProgram(code,input,label){resetRun();src.value=code;$('#preIn').value=input||'';bps.clear();con.textContent='';errLine=0;
  compile();renderProblems();renderGutter();renderC();renderVars();renderTrace();setBtns();syncHl();showTab('pCon');$('#status').textContent='Φορτώθηκε: '+label;}
$('#bSave').onclick=()=>{const m=savedMap();const nm=(/ΑΛΓΟΡΙΘΜΟΣ\s+(\S+)/i.exec(src.value)||[0,'πρόγραμμα'])[1];let name=nm,i=2;
  const same=Object.keys(m).find(k=>m[k].code===src.value);if(same){$('#status').textContent='Ήδη αποθηκευμένο ως «'+same+'»';return;}
  while(m[name])name=nm+' ('+(i++)+')';m[name]={code:src.value,input:$('#preIn').value};
  if(LS.set('psk_saved',JSON.stringify(m))){refreshSaved();$('#status').textContent='Αποθηκεύτηκε ως «'+name+'» (στον περιηγητή σου)';}else $('#status').textContent='Η αποθήκευση δεν είναι διαθέσιμη εδώ — χρησιμοποίησε «Αντιγραφή κώδικα»';};
$('#saved').onchange=e=>{const k=e.target.value;if(!k)return;const m=savedMap();if(m[k])loadProgram(m[k].code,m[k].input,k);e.target.value='';};
let openC=()=>{}; // ορίζεται από τη λειτουργία C
$('#bOpen').onclick=()=>$('#fOpen').click();
$('#fOpen').onchange=e=>{const f=e.target.files[0];if(!f)return;const r=new FileReader();r.onload=()=>{const buf=r.result;let txt;
  try{txt=new TextDecoder('utf-8',{fatal:true}).decode(buf);}catch(_){txt=new TextDecoder('windows-1253').decode(buf);}
  txt=txt.replace(/^\ufeff/,'').replace(/\r\n?/g,'\n');if(/\.[ch]$/i.test(f.name))openC(txt,f.name);else loadProgram(txt,'',f.name);};r.readAsArrayBuffer(f);e.target.value='';};
$('#bCopySrc').onclick=()=>{navigator.clipboard&&navigator.clipboard.writeText(src.value);const b=$('#bCopySrc');b.textContent='Αντιγράφηκε ✔';setTimeout(()=>b.textContent='Αντιγραφή κώδικα',1200);};
let autoT;src.addEventListener('input',()=>{clearTimeout(autoT);autoT=setTimeout(()=>LS.set('psk_auto',JSON.stringify({code:src.value,input:$('#preIn').value})),600);});
$('#preIn').addEventListener('input',()=>LS.set('psk_auto',JSON.stringify({code:src.value,input:$('#preIn').value})));
refreshSaved();

// ---- πίσω ένα βήμα ----
function stepBack(){if(!running||!paused||busy||$('#inrow').classList.contains('on')||lineCount<=1)return;
  const target=lineCount-1,all=inLog.concat(pendingIn);
  resetRun();con.textContent='';it=new Interp(prog);gen=it.main();inLog=[];lineCount=0;running=true;pendingIn=all;let w;
  try{while(true){const r=gen.next(w);w=undefined;if(r.done)break;const ev=r.value;
    if(ev.ev==='out')conAdd(ev.text);
    else if(ev.ev==='need'){if(!pendingIn.length)break;const v=pendingIn.shift();inLog.push(v);conAdd(v+'\n','in');w=v;}
    else if(ev.ev==='line'){lineCount++;recordTrace(ev.line);if(lineCount===target){pause(ev.line);return;}}}
  }catch(e){runtimeError(e);return;}
  finish('Δεν ήταν δυνατή η επιστροφή');}
$('#bBack').onclick=stepBack;
document.addEventListener('keydown',e=>{if(e.key==='F7'){e.preventDefault();stepBack();}});
const _sb=setBtns;setBtns=function(){_sb();$('#bBack').disabled=!(running&&paused&&lineCount>1);};

// ---- γρήγορες διορθώσεις ----
function applyFix(f,text){const lines=text.split('\n');const L=lines[f.line-1];if(L===undefined)return text;
  for(const c of [f.col-1,f.col]){if(c>=0&&norm(L.substr(c,f.len))===norm(L.substr(c,f.len))&&/^[A-Za-zΑ-Ωα-ω]+$/.test(L.substr(c,f.len))){lines[f.line-1]=L.slice(0,c)+f.text+L.slice(c+f.len);break;}}
  return lines.join('\n');}
const _rp=renderProblems;renderProblems=function(){_rp();const fx=diags.filter(d=>d.fix);if(!fx.length)return;
  $$('.dg').forEach(el=>{const d=diags[+el.dataset.i];if(d&&d.fix){const b=document.createElement('button');b.textContent='Διόρθωσε';b.style.marginLeft='auto';b.onclick=ev=>{ev.stopPropagation();setSrc(applyFix(d.fix,src.value));};el.appendChild(b);}});
  const all=document.createElement('div');all.style.margin='8px';const b=document.createElement('button');b.textContent=`Διόρθωσε όλες τις λατινικές λέξεις-κλειδιά (${fx.length})`;
  b.onclick=()=>{let t=src.value;const fs=fx.map(d=>d.fix).sort((a,b)=>b.line-a.line||b.col-a.col);for(const f of fs)t=applyFix(f,t);setSrc(t);};all.appendChild(b);$('#pPr').prepend(all);};

// ---- ίχνος σε TSV ----
const _rt=renderTrace;renderTrace=function(){_rt();if(!trace.length)return;const b=document.createElement('button');b.textContent='Αντιγραφή ίχνους (TSV)';b.style.margin='4px 0 6px';
  b.onclick=()=>{const rows=[['#','Γραμμή','Υποπρόγραμμα',...traceCols].join('\t')].concat(trace.map(r=>[r.n,r.line,r.fn,...traceCols.map(c=>r.v[c]===undefined?'':r.v[c])].join('\t')));navigator.clipboard&&navigator.clipboard.writeText(rows.join('\n'));b.textContent='Αντιγράφηκε ✔';};$('#pTr').prepend(b);};

// ---- επαναφορά τελευταίου προγράμματος ----
(function(){const a=LS.get('psk_auto');if(a){try{const o=JSON.parse(a);if(o&&o.code&&o.code.trim()){src.value=o.code;$('#preIn').value=o.input||'';}}catch(e){}}
  compile();renderProblems();renderGutter();renderC();renderVars();renderTrace();setBtns();syncHl();})();

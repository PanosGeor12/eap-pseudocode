// ================= Λειτουργία C: δεύτερη καρτέλα, μεταγλώττιση και εκτέλεση =================
// Όσο ο κώδικας C είναι «συνδεδεμένος», ακολουθεί τον ψευδοκώδικα. Με την πρώτη αλλαγή του χρήστη αποσυνδέεται.
let cModel=null,cLinked=true,cLabel='',cClean='',cSetting=false,cDiags=[],cMarks=null;
let ccw=null,runw=null,cPhase='',cJob=0,cDec=null;
const csrc=$('#csrc');
const cText=()=>cModel?cModel.getValue():csrc.value;
const cPut=t=>{cSetting=true;try{if(cModel){if(cModel.getValue()!==t)cModel.setValue(t);}else csrc.value=t;}finally{cSetting=false;}};
const pseudoOk=()=>!!prog&&!diags.some(d=>d.sev==='error');
const cName=()=>cLinked?progName():(cLabel||'main').replace(/\.(c|h)$/i,'');
const cDirty=()=>!cLinked&&cText()!==cClean;
const autoC=()=>LS.set('psk_autoc',JSON.stringify(cLinked?{lang}:{lang,code:cText(),label:cLabel,clean:cClean}));
function cInfo(){
  $('#cfname').textContent=cName()+'.c';$('#ctab').classList.toggle('mod',cDirty());
  $('#cbar').innerHTML=cLinked?(pseudoOk()?'Παράγεται από τον ψευδοκώδικα και ενημερώνεται μόνο του. Αν τον αλλάξεις εδώ, γίνεται δικό σου αρχείο C.':'Ο ψευδοκώδικας έχει λάθη. Διόρθωσέ τα για να δημιουργηθεί ο κώδικας C.')
    :'<span>Δικό σου αρχείο C: δεν ακολουθεί πια τον ψευδοκώδικα.</span><button id="cRelink">Ξαναδημιούργησε από τον ψευδοκώδικα</button>';
  const b=$('#cRelink');if(b)b.onclick=()=>{keepC();relink();};}
const cClear=()=>{if(!cDiags.length)return;cDiags=[];cMark();renderProblems();};
const cEdited=()=>{if(cSetting)return;if(cLinked){cLinked=false;cClean='';cLabel=progName();}cClear();cInfo();clearTimeout(cEdited.t);cEdited.t=setTimeout(autoC,500);};
csrc.addEventListener('input',cEdited);
csrc.addEventListener('keydown',e=>{if(e.key==='Tab'){e.preventDefault();document.execCommand('insertText',false,'    ');}});
const _rc=renderC;renderC=function(){_rc();if(cLinked){cPut($('#ccode').textContent);cDiags=[];cMark();}cInfo();};
const relink=()=>{cLinked=true;cLabel='';cClean='';cDiags=[];renderC();renderProblems();autoC();};

function setLang(l,quiet){
  lang=l;body.classList.toggle('cmode',l==='c');
  $('#ftab').classList.toggle('on',l==='p');$('#ctab').classList.toggle('on',l==='c');
  $('#ftab').setAttribute('aria-selected',l==='p');$('#ctab').setAttribute('aria-selected',l==='c');
  $('#sbLang').textContent=l==='c'?'C (Clang)':'Ψευδοκώδικας ΕΑΠ';
  renderProblems();setBtns();cInfo();renderFiles();autoC();if(!quiet){const e=curEd();if(e)e.focus();else(l==='c'?csrc:src).focus();}}
$('#ftab').onclick=()=>setLang('p');$('#ctab').onclick=()=>setLang('c');

// ---------- αρχεία C ----------
const saveC=()=>{const m=savedMap(),code=cText(),same=Object.keys(m).find(k=>m[k].lang==='c'&&m[k].code===code);
  let name=same||cLabel||cName();
  if(!same){if(!/\.c$/i.test(name))name+='.c';if(!(m[name]&&m[name].lang==='c'&&name===cLabel)){const b=name.replace(/\.c$/i,'');let i=2;while(m[name])name=b+' ('+(i++)+').c';}
    m[name]={code,input:'',lang:'c'};if(!LS.set('psk_saved',JSON.stringify(m))){$('#status').textContent='Η αποθήκευση δεν είναι διαθέσιμη εδώ. Χρησιμοποίησε «Λήψη .c».';return null;}}
  if(!cLinked){cLabel=name;cClean=code;}
  refreshSaved();cInfo();autoC();$('#status').textContent='Αποθηκεύτηκε ως «'+name+'» στον περιηγητή σου';return name;};
const _forget=forget;forget=(k,e)=>{_forget(k,e);if(e.lang==='c'&&!cLinked&&(cLabel===k||e.code===cText())){cClean=cText();autoC();cInfo();}};
const keepC=()=>cDirty()&&cText().trim()?saveC():null;
function loadC(code,label){const n=keepC();cStop();cLinked=false;cLabel=label;cClean=code;cPut(code);cDiags=[];cMark();con.textContent='';setLang('c');renderFiles();
  if(cEd){cEd.setScrollTop(0);cEd.setPosition({lineNumber:1,column:1});}if(innerWidth<760)setSide(false);
  $('#status').textContent=(n?'Οι αλλαγές σου κρατήθηκαν ως «'+n+'» · ':'')+'Φορτώθηκε: '+label;}
openC=loadC;
const _save=saveCurrent;saveCurrent=()=>lang==='c'?saveC():_save();$('#bSave').onclick=()=>saveCurrent();
const _load=loadProgram;loadProgram=function(code,input,label){const n=keepC();cStop();cLinked=true;cLabel='';cClean='';cDiags=[];_load(code,input,label);setLang('p');if(n)$('#status').textContent='Ο κώδικας C σου κρατήθηκε ως «'+n+'» · Φορτώθηκε: '+label;};
const C_NEW='#include <stdio.h>\n#include <stdlib.h>\n\nint main()\n{\n    int n;\n\n    printf("Δώσε έναν ακέραιο: ");\n    scanf("%d", &n);\n    printf("Το διπλάσιο είναι %d\\n", 2 * n);\n    return 0;\n}\n';
const newC=()=>loadC(C_NEW,'main.c');
$('#bNewC').onclick=newC;
const _rf=renderFiles;renderFiles=function(){_rf();$('#cexList').innerHTML=Object.keys(CEXAMPLES).map((k,i)=>`<li data-c="${i}" class="${lang==='c'&&k.replace(/ .*/,'')===cLabel?'on':''}">${FILE_ICON}<span class="n">${esc(k)}</span></li>`).join('');};
$('#cexList').addEventListener('click',e=>{const li=e.target.closest('[data-c]');if(li){const k=Object.keys(CEXAMPLES)[+li.dataset.c];loadC(CEXAMPLES[k],k.replace(/ .*/,''));}});
// Το chcp 1253 του οδηγού προϋποθέτει αρχείο σε κωδικοποίηση Windows-1253· τότε το κατεβάζουμε έτσι.
const C1253=new Map();{const d=new TextDecoder('windows-1253');for(let i=128;i<256;i++){const c=d.decode(new Uint8Array([i]));if(c!=='\ufffd')C1253.set(c,i);}}
const encodeC=t=>{t=t.replace(/\r?\n/g,'\r\n');if(!/chcp\s+1253/.test(t))return new TextEncoder().encode(t);
  const o=[];for(const ch of t){const c=ch.codePointAt(0);if(c<128)o.push(c);else if(C1253.has(ch))o.push(C1253.get(ch));else return new TextEncoder().encode(t);}return new Uint8Array(o);};
const GRL={'Α':'A','Β':'B','Γ':'G','Δ':'D','Ε':'E','Ζ':'Z','Η':'H','Θ':'TH','Ι':'I','Κ':'K','Λ':'L','Μ':'M','Ν':'N','Ξ':'X','Ο':'O','Π':'P','Ρ':'R','Σ':'S','Τ':'T','Υ':'Y','Φ':'F','Χ':'X','Ψ':'PS','Ω':'W'};
const downloadC=()=>{if(cLinked&&!pseudoOk()){openPanel('pPr');return;}
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([encodeC(cText())],{type:'text/x-csrc'}));
  a.download=(norm(cName()).replace(/[Α-Ω]/g,c=>GRL[c]||c).replace(/[^\w-]+/g,'_')||'main').toLowerCase()+'.c';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);};
// Μετατροπή: δείχνει τον κώδικα C του τρέχοντος ψευδοκώδικα (ό,τι είχε γράψει ο χρήστης στη C αποθηκεύεται πρώτα)
const toCNow=()=>{if(running)resetRun();compile();
  if(!pseudoOk()){renderProblems();renderGutter();setBtns();openPanel('pPr');$('#status').textContent='Διόρθωσε πρώτα τα λάθη για να γίνει η μετατροπή σε C';return;}
  const n=cLinked?null:keepC();relink();setLang('c');$('#status').textContent='Έγινε μετατροπή σε C. Πάτα F5 για μεταγλώττιση και εκτέλεση.'+(n?' Ο προηγούμενος κώδικας C κρατήθηκε ως «'+n+'».':'');};
$('#bToC').onclick=toCNow;
$('#bCDown').onclick=downloadC;$('#bCOpen').onclick=()=>setLang('c');$('#bCRun').onclick=()=>{setLang('c',true);cRun();};
$('#bCopy').onclick=()=>{navigator.clipboard&&navigator.clipboard.writeText($('#ccode').textContent);$('#bCopy').textContent='Αντιγράφηκε ✔';setTimeout(()=>$('#bCopy').textContent='Αντιγραφή',1200);};

// ---------- μηνύματα του μεταγλωττιστή ----------
const CH=[
 [/expected ';'/,'Λείπει «;» στο τέλος της εντολής.'],[/use of undeclared identifier '(\w+)'/,'Το «$1» δεν έχει δηλωθεί. Στη C κάθε μεταβλητή δηλώνεται πριν χρησιμοποιηθεί και μετράνε τα πεζά/κεφαλαία.'],
 [/call to undeclared (library )?function '(\w+)'/,'Η συνάρτηση «$2» δεν είναι γνωστή σε αυτό το σημείο. Λείπει κάποιο #include, είναι λάθος το όνομα ή πρέπει να γραφτεί πριν από τη main.'],
 [/expected '}'|extraneous closing brace/,'Τα άγκιστρα { } δεν ταιριάζουν.'],[/expected '\)'|expected '\('/,'Οι παρενθέσεις δεν ταιριάζουν.'],[/missing terminating '"'/,'Το κείμενο δεν έκλεισε με εισαγωγικά ".'],
 [/using the result of an assignment as a condition/,'Σύγκριση γίνεται με ==. Το = βάζει τιμή.'],[/format specifies type/,'Το %… στο printf/scanf δεν ταιριάζει με τον τύπο: %d για int, %f για float, %c για char, %s για κείμενο. Στο scanf θέλει και & πριν από τη μεταβλητή.'],
 [/variable '(\w+)' is (used )?uninitialized/,'Η «$1» χρησιμοποιείται πριν πάρει τιμή.'],[/unused variable '(\w+)'/,'Η «$1» δηλώνεται αλλά δεν χρησιμοποιείται.'],
 [/type specifier missing/,'Γράψε τον τύπο που επιστρέφει, π.χ. int main().'],[/file not found/,'Αυτό το αρχείο .h δεν υπάρχει εδώ. Υποστηρίζονται οι βασικές βιβλιοθήκες της C.'],[/redefinition of/,'Το ίδιο όνομα ορίζεται δύο φορές.'],
 [/non-void function does not return/,'Η συνάρτηση πρέπει να επιστρέφει τιμή με return σε κάθε διαδρομή.'],[/expected expression/,'Εδώ αναμενόταν έκφραση.'],[/array index (\S+) is past the end/,'Ο δείκτης $1 είναι έξω από τον πίνακα. Στη C οι δείκτες πάνε από 0 έως N-1.'],
 [/too (few|many) arguments/,'Το πλήθος των ορισμάτων δεν ταιριάζει με τη δήλωση της συνάρτησης.'],[/incompatible|conversion/,'Οι τύποι δεν ταιριάζουν.'],[/undefined symbol: main/,'Δεν υπάρχει συνάρτηση main.'],[/undefined symbol: (\w+)/,'Η «$1» καλείται αλλά δεν έχει γραφτεί πουθενά.']];
const cHint=m=>{for(const [r,t] of CH){const x=r.exec(m);if(x)return t.replace(/\$(\d)/g,(_,i)=>x[i]);}return '';};
function parseLog(log){const out=[];
  for(const l of log.split('\n')){let m=/^main\.c:(\d+):(\d+): (?:fatal )?(error|warning): (.*?)(?: \[-W[^\]]*\])?$/.exec(l);
    if(m)out.push({line:+m[1],col:+m[2],sev:m[3],msg:m[4],hint:cHint(m[4])});
    else if((m=/undefined symbol: (\w+)/.exec(l))){const n=m[1]==='__main_void'||m[1]==='__original_main'?'main':m[1];const s='undefined symbol: '+n,k=cText().split('\n').findIndex(x=>new RegExp('\\b'+n+'\\b').test(x));out.push({line:k+1||1,col:1,sev:'error',msg:s,hint:cHint(s)});}}
  return out;}
function cGo(d){if(cEd){cEd.revealLineInCenterIfOutsideViewport(d.line);cEd.setPosition({lineNumber:d.line,column:d.col||1});cEd.focus();}
  else{const ls=csrc.value.split('\n');let p=0;for(let i=0;i<d.line-1&&i<ls.length;i++)p+=ls[i].length+1;csrc.focus();csrc.setSelectionRange(p,p+(ls[d.line-1]||'').length);}}
function cMark(){if(!cModel)return;const n=cModel.getLineCount();
  M.editor.setModelMarkers(cModel,'clang',cDiags.map(d=>{const l=Math.min(d.line,n),w=cModel.getWordAtPosition({lineNumber:l,column:d.col||1}),mx=cModel.getLineMaxColumn(l);
    return {severity:d.sev==='error'?M.MarkerSeverity.Error:M.MarkerSeverity.Warning,message:d.msg+(d.hint?'\n'+d.hint:''),startLineNumber:l,endLineNumber:l,startColumn:d.rt?1:w?w.startColumn:Math.max(1,Math.min(d.col||1,mx-1)),endColumn:d.rt?mx:w?w.endColumn:Math.min(mx,(d.col||1)+1)||mx,source:'C'};}));}
const _rp3=renderProblems;renderProblems=function(){_rp3();if(lang!=='c')return;
  const e=cDiags.filter(d=>d.sev==='error').length,w=cDiags.length-e;$('#sbE').textContent=e;$('#sbW').textContent=w;
  const b=$('#bdg');b.textContent=cDiags.length;b.className='bd '+(e?'e':w?'w':'');
  const el=$('#pPr');el.innerHTML=cDiags.length?cDiags.map((d,i)=>`<div class="dg ${d.sev}" data-ci="${i}"><b>${d.sev==='error'?'Λάθος':'Προσοχή'}<br><small>γρ. ${d.line}</small></b><div>${esc(d.hint||d.msg)}${d.hint?`<small lang="en">${esc(d.msg)}</small>`:''}</div></div>`).join('')
    :'<p class="muted">Τα μηνύματα του μεταγλωττιστή C εμφανίζονται εδώ μετά την εκτέλεση (F5).</p>';
  $$('#pPr [data-ci]').forEach(x=>x.onclick=()=>cGo(cDiags[+x.dataset.ci]));
  if(!cPhase)$('#status').textContent=e?`${e} λάθος(η) C, ${w} προειδοποίηση(εις)`:w?`${w} προειδοποίηση(εις) C`:'Έτοιμο για μεταγλώττιση C (F5)';};

// ---------- εκτέλεση ----------
const _sb3=setBtns;setBtns=function(){_sb3();if(lang!=='c'&&!cPhase)return;
  if(lang==='c'){for(const id of ['bOver','bStep','bOut','bBack'])$('#'+id).disabled=true;const rb=$('#bRun');rb.title='Μεταγλώττιση και εκτέλεση C (F5)';rb.setAttribute('aria-label','Μεταγλώττιση και εκτέλεση C');}
  $('#bRun').disabled=!!cPhase&&lang==='c';$('#bStop').disabled=!(running||cPhase);};
const cEnd=(msg,cls,status)=>{cPhase='';if(runw){runw.terminate();runw=null;}$('#inrow').classList.remove('on');if(msg)conAdd(msg,cls);$('#status').textContent=status;setBtns();};
function cStop(say){if(!cPhase)return;cJob++;if(cPhase==='compile'&&ccw){ccw.terminate();ccw=null;}cEnd(say?'\n— Τερματίστηκε από τον χρήστη —\n':'','in','Τερματίστηκε');}
const TRAP={1:v=>`Δείκτης πίνακα εκτός ορίων: ${v}. Στη C ένας πίνακας a[N] έχει θέσεις 0 έως N-1.`,2:()=>'Διαίρεση με το μηδέν.',3:()=>'Χρήση δείκτη που είναι NULL.',4:()=>'Πρόσβαση σε μνήμη εκτός ορίων. Έλεγξε δείκτες και πίνακες.',
  5:()=>'Υπερχείλιση στοίβας: η αναδρομή δεν τερματίζει.',6:()=>'Το πρόγραμμα έκανε μη επιτρεπτή ενέργεια και σταμάτησε.'};
function cRun(){
  if(cPhase)return;
  if(cLinked&&!pseudoOk()){setLang('p');openPanel('pPr');$('#status').textContent='Διόρθωσε πρώτα τα λάθη του ψευδοκώδικα';return;}
  if(running){resetRun();renderGutter();}
  con.textContent='';openPanel('pCon');cPhase='compile';cDiags=[];cMark();renderProblems();setBtns();
  const id=++cJob;$('#status').textContent='Μεταγλώττιση…';
  let line=null;
  if(!ccw)try{ccw=new Worker('cc-worker.js',{type:'module'});}catch(e){cEnd('Ο μεταγλωττιστής C χρειάζεται η σελίδα να ανοίγει από διεύθυνση http(s).\n','rt','Σφάλμα');return;}
  ccw.onerror=e=>{e.preventDefault();if(id!==cJob)return;ccw=null;cEnd('Ο μεταγλωττιστής C δεν ξεκίνησε σε αυτόν τον περιηγητή. Δοκίμασε μια πρόσφατη έκδοση Chrome, Edge, Firefox ή Safari.\n','rt','Σφάλμα μεταγλωττιστή');};
  ccw.onmessage=({data:d})=>{if(d.id!==cJob||cPhase!=='compile')return;
    if(d.progress){const [a,t]=d.progress;if(!line){line=document.createElement('span');line.className='in';con.appendChild(line);}
      const p=t?Math.min(100,Math.round(a/t*100)):0;line.textContent=`Πρώτη χρήση: κατεβαίνει ο μεταγλωττιστής C (περίπου 27 MB, μία φορά)… ${p}%\n`;$('#status').textContent='Λήψη μεταγλωττιστή C '+p+'%';return;}
    if(line)line.remove();
    if(d.fail){cEnd((d.net?'Ο μεταγλωττιστής C δεν κατέβηκε. Έλεγξε τη σύνδεσή σου και δοκίμασε ξανά.':'Ο μεταγλωττιστής σταμάτησε απρόσμενα.')+'\n('+d.fail+')\n','rt','Σφάλμα μεταγλωττιστή');if(ccw){ccw.terminate();ccw=null;}return;}
    cDiags=parseLog(d.log);cMark();
    if(!d.wasm){if(!cDiags.some(x=>x.sev==='error'))cDiags.unshift({line:1,col:1,sev:'error',msg:d.log.trim().split('\n')[0]||'Η μεταγλώττιση απέτυχε',hint:''});
      cPhase='';renderProblems();cEnd('Η μεταγλώττιση απέτυχε. Δες την καρτέλα «Προβλήματα».\n','rt','Λάθη μεταγλώττισης C');openPanel('pPr');cMark();return;}
    renderProblems();cStart(d.wasm);};
  ccw.postMessage({id,code:cText()});}
function cStart(wasm){cPhase='run';$('#status').textContent='Εκτελείται το πρόγραμμα C';setBtns();cDec=new TextDecoder();
  runw=new Worker('run-worker.js');
  runw.onmessage=({data:d})=>{
    if(d.out){conAdd(cDec.decode(d.out,{stream:true}));return;}
    if(d.need){cAsk();return;}
    if(d.trap){const m=TRAP[d.trap](d.v);if(d.line){cDiags.push({line:d.line,col:1,sev:'error',msg:'Σφάλμα εκτέλεσης',hint:m,rt:1});cMark();}cPhase='';renderProblems();
      cEnd('\n✖ Σφάλμα εκτέλεσης'+(d.line?' (γρ. '+d.line+')':'')+': '+m+'\n','rt','Σφάλμα εκτέλεσης C'+(d.line?' στη γραμμή '+d.line:''));if(d.line&&cEd)cEd.revealLineInCenterIfOutsideViewport(d.line);return;}
    if(d.much){cEnd('\n✖ Η έξοδος ξεπέρασε το 1 MB και το πρόγραμμα σταμάτησε. Μήπως υπάρχει ατέρμονη επανάληψη;\n','rt','Πολύ μεγάλη έξοδος');return;}
    cEnd('\n— Τέλος εκτέλεσης'+(d.done?' (κωδικός '+d.done+')':'')+' —\n','in','Το πρόγραμμα C τερμάτισε');};
  runw.onerror=e=>{e.preventDefault();cEnd('\n✖ Το πρόγραμμα δεν μπόρεσε να εκτελεστεί.\n','rt','Σφάλμα εκτέλεσης');};
  runw.postMessage({wasm});}
function cAsk(){openPanel('pCon');const ib=$('#inbox');$('#inrow').classList.add('on');$('#inlab').textContent='Είσοδος προγράμματος:';ib.value='';ib.focus();$('#status').textContent='Αναμονή εισόδου…';$('#pCon').scrollTop=1e9;
  const send=m=>{$('#inrow').classList.remove('on');ib.onkeydown=null;$('#inok').onclick=null;$('#status').textContent='Εκτελείται το πρόγραμμα C';if(runw)runw.postMessage(m);};
  const ok=()=>{const v=ib.value;conAdd(v+'\n','in');send({line:v});};
  ib.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();ok();}else if(e.ctrlKey&&(e.code==='KeyD'||e.code==='KeyZ')&&ib.value===''){e.preventDefault();e.stopPropagation();conAdd('^D\n','in');send({eof:true});}};
  $('#inok').onclick=ok;}
const _act=act;act=function(mode){if(lang==='c'){if(mode==='run')cRun();else $('#status').textContent='Το βήμα-βήμα λειτουργεί στην καρτέλα του ψευδοκώδικα';return;}cStop();_act(mode);};
const _stop=$('#bStop').onclick;$('#bStop').onclick=()=>{if(cPhase)cStop(true);else _stop();};
CMDS.push({id:'crun',g:0,label:'Εκτέλεση: Μεταγλώττιση και εκτέλεση C',k:'Ctrl+F5',run:()=>{setLang('c',true);cRun();}},
 {id:'cswitch',g:3,label:'Προβολή: Εναλλαγή ψευδοκώδικα / C',k:'Ctrl+Alt+C',run:()=>setLang(lang==='c'?'p':'c')},
 {id:'toc',g:0,label:'Μετατροπή του ψευδοκώδικα σε C',run:toCNow},
 {id:'cnew',g:1,label:'Αρχείο: Νέο πρόγραμμα C',run:newC},{id:'cdown',g:1,label:'Αρχείο: Λήψη κώδικα C (.c)',run:downloadC});
for(const c of CMDS)if(c.k)byKey[c.k]=c;

// ---------- Monaco για C ----------
const _init=init;init=function(m){_init(m);
  cModel=m.editor.createModel(csrc.value,'c');cModel.updateOptions({tabSize:4,insertSpaces:true});
  cEd=m.editor.create($('#monc'),{model:cModel,theme:isDark()?'eap-dark':'eap-light',automaticLayout:true,fontFamily:'"JetBrains Mono", ui-monospace, Consolas, monospace',fontLigatures:false,fontSize:pref.fs||14,lineHeight:Math.round((pref.fs||14)*1.57),
    lineNumbersMinChars:3,minimap:{enabled:false},scrollBeyondLastLine:false,padding:{top:10,bottom:10},wordWrap:pref.wrap?'on':'off',fixedOverflowWidgets:true,bracketPairColorization:{enabled:false},unicodeHighlight:{ambiguousCharacters:false,invisibleCharacters:false},ariaLabel:'Κώδικας C'});
  cModel.onDidChangeContent(cEdited);
  cEd.onDidChangeCursorPosition(e=>{if(lang==='c')$('#sbPos').textContent=`Γρ. ${e.position.lineNumber}, Στ. ${e.position.column}`;});
  for(const c of CMDS)if(!['bp','bpclear','fmt','minimap'].includes(c.id))cEd.addAction({id:'eapc.'+c.id,label:c.label,keybindings:c.k?[monKey(m,c.k)]:[],run:()=>{c.run();}});
  cMark();setLang(lang,true);};

// ---------- αρχική κατάσταση, σύνδεσμοι από τη σελίδα υποδοχής ----------
{let a=null;try{a=JSON.parse(LS.get('psk_autoc')||'null');}catch(e){}
  if(a&&a.code){cLinked=false;cLabel=a.label||'main.c';cClean=a.clean||'';cPut(a.code);}else renderC();
  const h=location.hash;let l=a&&a.lang==='c'?'c':'p';
  if(h.startsWith('#p=')){try{const b=atob(h.slice(3).replace(/-/g,'+').replace(/_/g,'/'));loadProgram(new TextDecoder().decode(Uint8Array.from(b,c=>c.charCodeAt(0))),'','από σύνδεσμο');fileLabel='';l='p';}catch(e){}history.replaceState(null,'',location.pathname);}
  else if(h==='#c'){l='c';history.replaceState(null,'',location.pathname);}
  setLang(l,true);}

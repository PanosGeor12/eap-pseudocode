// ===== IDE: διάταξη, Monaco (ο επεξεργαστής του VS Code), πλήκτρα VS Code =====
{
const MON='https://cdn.jsdelivr.net/npm/monaco-editor@0.52.2/min/';
const root=document.documentElement, body=document.body;
const isMac=/Mac|iPhone|iPad/.test(navigator.platform||navigator.userAgent||'');
let editor=null, model=null, M=null, bpCol=null, runCol=null, hovCol=null, setting=false;
let lang='p',cEd=null;const curEd=()=>lang==='c'?cEd:editor; // ενεργή καρτέλα: 'p' ψευδοκώδικας, 'c' κώδικας C

// χωρίς πεδίο προκαταχωρημένης εισόδου: οι τιμές δίνονται όταν τις ζητά το πρόγραμμα
Object.defineProperty($('#preIn'),'value',{configurable:true,get:()=>'',set:()=>{}});

// ---------- προτιμήσεις διάταξης ----------
const pref=(()=>{try{return JSON.parse(LS.get('psk_ui')||'{}')||{};}catch(e){return {};}})();
const savePref=()=>LS.set('psk_ui',JSON.stringify(pref));
if(pref.sw)root.style.setProperty('--sw',pref.sw+'px');
if(pref.ph)root.style.setProperty('--ph',pref.ph+'px');
if(pref.noside===true||(pref.noside===undefined&&innerWidth<760))body.classList.add('noside');
if(pref.nopanel)body.classList.add('nopanel');

const kbdLabel=s=>isMac?s.replace(/Ctrl\+/g,'⌘').replace(/Shift\+/g,'⇧').replace(/Alt\+/g,'⌥'):s;
const kbdHtml=s=>s.split(' / ').map(p=>p.split(' ').map(x=>`<kbd>${esc(kbdLabel(x))}</kbd>`).join(' ')).join(' <span class="muted">/</span> ');
$$('kbd[data-k]').forEach(k=>k.textContent=kbdLabel(k.dataset.k));

// ---------- προβολές πλευρικής στήλης & κάτω πάνελ ----------
const VIEWS={files:['vFiles','Αρχεία'],debug:['vDebug','Εκτέλεση και αποσφαλμάτωση'],dict:['vDict','Λεξικό όρων'],keys:['vKeys','Συντομεύσεις πληκτρολογίου']};
let curView='files';
const setSide=on=>{body.classList.toggle('noside',!on);pref.noside=!on;savePref();};
const openView=(v,toggle)=>{
  if(toggle&&curView===v&&!body.classList.contains('noside')){setSide(false);return;}
  curView=v;setSide(true);
  $$('.act button[data-v]').forEach(b=>b.classList.toggle('on',b.dataset.v===v));
  for(const [k,[id]] of Object.entries(VIEWS))$('#'+id).classList.toggle('on',k===v);
  $('#sideTitle').textContent=VIEWS[v][1];
  if(v==='dict')renderDict();if(v==='keys')renderKeys();if(v==='files')renderFiles();};
$$('.act button[data-v]').forEach(b=>b.onclick=()=>openView(b.dataset.v,true));
$('#bSideClose').onclick=()=>setSide(false);
const panelBtn=()=>{const on=!body.classList.contains('nopanel'),b=$('#bPClose');b.title=(on?'Σύμπτυξη':'Άνοιγμα')+' πάνελ (Ctrl+J)';b.setAttribute('aria-label',b.title);b.setAttribute('aria-expanded',on);};panelBtn();
const setPanel=on=>{body.classList.toggle('nopanel',!on);panelBtn();if(!on)body.classList.remove('maxpanel');pref.nopanel=!on;savePref();};
let curPane='pCon';
const openPanel=id=>{setPanel(true);curPane=id;$$('.tab[data-p]').forEach(t=>t.classList.toggle('on',t.dataset.p===id));$$('.pane').forEach(p=>p.classList.toggle('on',p.id===id));};
const togglePane=id=>{if(!body.classList.contains('nopanel')&&curPane===id)setPanel(false);else openPanel(id);};
showTab=function(id){if(id==='pDic'){openView('dict');return;}if(id==='pVar'){openView('debug');return;}openPanel(id);};
$$('.tab[data-p]').forEach(t=>t.onclick=()=>openPanel(t.dataset.p));
$('#bPClose').onclick=()=>setPanel(body.classList.contains('nopanel'));
$('#tabs').addEventListener('dblclick',e=>{if(!e.target.closest('button'))setPanel(body.classList.contains('nopanel'));});
$('#bPMax').onclick=()=>{setPanel(true);body.classList.toggle('maxpanel');};

// ---------- αλλαγή μεγέθους με σύρσιμο ----------
const drag=(el,cb)=>el.addEventListener('pointerdown',e=>{e.preventDefault();el.setPointerCapture(e.pointerId);el.classList.add('drag');
  const mv=ev=>cb(ev);const up=()=>{el.classList.remove('drag');el.removeEventListener('pointermove',mv);el.removeEventListener('pointerup',up);savePref();};
  el.addEventListener('pointermove',mv);el.addEventListener('pointerup',up);});
drag($('#rsz'),e=>{const w=Math.round(Math.max(180,Math.min(600,e.clientX-48)));pref.sw=w;root.style.setProperty('--sw',w+'px');});
drag($('#rszh'),e=>{const r=$('.center').getBoundingClientRect();const h=Math.round(Math.max(90,Math.min(r.height-110,r.bottom-e.clientY)));pref.ph=h;root.style.setProperty('--ph',h+'px');});

// ---------- κουμπί εκτέλεσης, κατάσταση αποσφαλμάτωσης ----------
const PLAY='<svg class="i" viewBox="0 0 16 16"><path d="M4.5 2.5v11l9-5.5z" fill="currentColor"/></svg>';
const dbgDefault=$('#dbgInfo').innerHTML;
const _sb2=setBtns;setBtns=function(){_sb2();
  const rb=$('#bRun'),lbl=running&&paused?'Συνέχεια':'Εκτέλεση';rb.innerHTML=PLAY;rb.title=lbl+' (F5)';rb.setAttribute('aria-label',lbl);
  body.classList.toggle('dbg',!!running);
  const di=$('#dbgInfo');if(running)di.textContent=$('#status').textContent;else di.innerHTML=dbgDefault;};
const _pa=pause;pause=function(l){_pa(l);if(curView!=='debug'&&!body.classList.contains('noside')&&innerWidth>900)openView('debug');};
const _ai=askInput;askInput=function(ev,mode){openPanel('pCon');_ai(ev,mode);$('#dbgInfo').textContent='Αναμονή εισόδου στην κονσόλα για «'+ev.name+'»';};
const _re=runtimeError;runtimeError=function(e){_re(e);if(e&&e.line)goLineSoft(e.line);openPanel('pCon');};

// ---------- αρχεία: όνομα, αλλαγές, αποθήκευση ----------
let fileLabel='',cleanCode=null;
const progName=()=>{const m=/ΑΛΓΟΡΙΘΜΟΣ[ \t]+([^\s/;]+)/i.exec(src.value);return m?m[1]:'πρόγραμμα';};
const isKnown=c=>Object.values(EXAMPLES).some(e=>e.code===c)||Object.values(savedMap()).some(e=>e.code===c);
const dirty=()=>{const c=src.value;return cleanCode!==null?c!==cleanCode:(c.trim()!==''&&!isKnown(c));};
const updTab=()=>{$('#fname').textContent=progName()+'.eap';$('#ftab').classList.toggle('mod',dirty());};
const markClean=()=>{cleanCode=src.value;updTab();};
let tabT;src.addEventListener('input',()=>{clearTimeout(tabT);tabT=setTimeout(updTab,150);});
let saveCurrent=()=>{const m=savedMap(),code=src.value;
  const same=Object.keys(m).find(k=>m[k].code===code);
  if(same){fileLabel=same;markClean();renderFiles();$('#status').textContent='Ήδη αποθηκευμένο ως «'+same+'»';return same;}
  let name=fileLabel&&m[fileLabel]?fileLabel:progName();if(!(fileLabel&&m[fileLabel])){const b=name;let i=2;while(m[name])name=b+' ('+(i++)+')';}
  m[name]={code,input:$('#preIn').value};
  if(LS.set('psk_saved',JSON.stringify(m))){fileLabel=name;markClean();refreshSaved();$('#status').textContent='Αποθηκεύτηκε ως «'+name+'» στον περιηγητή σου';return name;}
  $('#status').textContent='Η αποθήκευση δεν είναι διαθέσιμη εδώ. Χρησιμοποίησε «Αντιγραφή κώδικα».';return null;};
$('#bSave').onclick=saveCurrent;
const _lp=loadProgram;loadProgram=function(code,input,label){
  if(dirty()){const n=saveCurrent();if(n)setTimeout(()=>$('#status').textContent='Οι αλλαγές σου κρατήθηκαν ως «'+n+'» · Φορτώθηκε: '+label,0);}
  _lp(code,input,label);fileLabel=label;markClean();renderFiles();if(innerWidth<760)setSide(false);if(editor){editor.setScrollTop(0);editor.setPosition({lineNumber:1,column:1});editor.focus();}};
const loadEntry=(e,k)=>e.lang==='c'?loadC(e.code,k):loadProgram(e.code,e.input,k);
const newFile=()=>{loadProgram(SNIPS['Σκελετός προγράμματος'],'','Νέο πρόγραμμα');fileLabel='';};
$('#bNew').onclick=newFile;
const _rs=refreshSaved;refreshSaved=function(){_rs();renderFiles();};
let sureDel=null;
const fileItems=()=>[...Object.keys(savedMap()).map(k=>({k,kind:'s'})),...Object.keys(EXAMPLES).map(k=>({k,kind:'e'}))];
const FILE_ICON='<svg class="i" viewBox="0 0 16 16"><path d="M9 1.5H4a1 1 0 0 0-1 1v11a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1V5.5z"/><path d="M9 1.5v4h4"/></svg>';
function renderFiles(){
  const sv=Object.keys(savedMap());
  $('#savedList').innerHTML=sv.length?sv.map((k,i)=>`<li data-s="${i}" class="${k===(lang==='c'?cLabel:fileLabel)?'on':''}">${FILE_ICON}<span class="n">${esc(k)}</span><button class="x${sureDel===k?' sure':''}" data-del="${i}" title="Διαγραφή">${sureDel===k?'Διαγραφή;':'<svg class="i" viewBox="0 0 16 16"><path d="m4 4 8 8M12 4l-8 8"/></svg>'}</button></li>`).join(''):'<li class="empty">Τίποτα ακόμα. Πάτα Ctrl+S για να κρατήσεις το πρόγραμμα.</li>';
  const ex=Object.keys(EXAMPLES);
  $('#exList').innerHTML=ex.map((k,i)=>`<li data-e="${i}" class="${lang==='p'&&k===fileLabel?'on':''}">${FILE_ICON}<span class="n">${esc(k)}</span></li>`).join('');}
// Αν το αρχείο που διαγράφηκε είναι ανοιχτό, το κείμενο μένει στον editor αλλά δεν μετρά ως «μη αποθηκευμένες αλλαγές»:
// αλλιώς θα ξανασωζόταν μόνο του στο επόμενο άνοιγμα αρχείου ή μετά από ανανέωση της σελίδας.
let forget=(k,e)=>{if(e.lang==='c')return;if(fileLabel===k||e.code===src.value){fileLabel='';cleanCode=src.value;LS.set('psk_discard',src.value);}};
$('#savedList').addEventListener('click',e=>{const sv=Object.keys(savedMap());const d=e.target.closest('[data-del]');
  if(d){e.stopPropagation();const k=sv[+d.dataset.del];if(sureDel===k){const m=savedMap(),gone=m[k];delete m[k];LS.set('psk_saved',JSON.stringify(m));sureDel=null;forget(k,gone);refreshSaved();updTab();$('#status').textContent='Διαγράφηκε το «'+k+'»';}else{sureDel=k;renderFiles();}return;}
  const li=e.target.closest('[data-s]');if(!li)return;sureDel=null;const k=sv[+li.dataset.s],m=savedMap();if(m[k])loadEntry(m[k],k);});
$('#exList').addEventListener('click',e=>{const li=e.target.closest('[data-e]');if(!li)return;const k=Object.keys(EXAMPLES)[+li.dataset.e];loadProgram(EXAMPLES[k].code,EXAMPLES[k].input,k);});
{const c=src.value;const ek=Object.keys(EXAMPLES).find(k=>EXAMPLES[k].code===c),sk=Object.keys(savedMap()).find(k=>savedMap()[k].code===c);if(ek||sk){fileLabel=sk||ek;cleanCode=c;}else if(LS.get('psk_discard')===c)cleanCode=c;}

// ---------- σημεία διακοπής ----------
const cursorLine=()=>editor?editor.getPosition().lineNumber:src.value.slice(0,src.selectionStart).split('\n').length;
const toggleBp=l=>{bps.has(l)?bps.delete(l):bps.add(l);renderGutter();};
const lineText=l=>(src.value.split('\n')[l-1]||'').trim();
function renderBpList(){const ls=[...bps].sort((a,b)=>a-b);
  $('#bpList').innerHTML=ls.length?ls.map(l=>`<li data-l="${l}"><i></i><span class="n">${l}: ${esc(lineText(l))}</span><button class="x" data-rm="${l}" title="Αφαίρεση"><svg class="i" viewBox="0 0 16 16"><path d="m4 4 8 8M12 4l-8 8"/></svg></button></li>`).join(''):'<li class="empty">Κανένα. Πάτα F9 στη γραμμή που θέλεις.</li>';}
$('#bpList').addEventListener('click',e=>{const r=e.target.closest('[data-rm]');if(r){toggleBp(+r.dataset.rm);return;}const li=e.target.closest('[data-l]');if(li)goLine(+li.dataset.l);});
const _rg=renderGutter;renderGutter=function(){if(editor)decorate();else _rg();renderBpList();};

// ---------- εντολές & πλήκτρα (VS Code) ----------
const zoom=d=>{if(!editor)return;const fs=d?Math.max(10,Math.min(28,(pref.fs||14)+d)):14;pref.fs=fs;savePref();for(const e of [editor,cEd])if(e)e.updateOptions({fontSize:fs,lineHeight:Math.round(fs*1.57)});};
const fmt=()=>{if(running||lang==='c')return;if(editor){editor.getAction('editor.action.formatDocument').run();}else{const o=src.value,n=formatCode(o);if(n!==o)setSrc(n);}$('#status').textContent='Έγινε στοίχιση του κώδικα';};
$('#bFmt').onclick=fmt;
const palette=()=>{const e=curEd();if(e){e.focus();e.trigger('kb','editor.action.quickCommand',null);}else qpOpen('>');};
const restart=()=>{if(running)$('#bStop').click();act('run');};
const CMDS=[
 {id:'run',g:0,label:'Εκτέλεση: Εκκίνηση ή συνέχεια',k:'F5',run:()=>act('run')},
 {id:'stop',g:0,label:'Εκτέλεση: Τερματισμός',k:'Shift+F5',run:()=>$('#bStop').click()},
 {id:'restart',g:0,label:'Εκτέλεση: Επανεκκίνηση',k:'Ctrl+Shift+F5',run:restart},
 {id:'over',g:0,label:'Αποσφαλμάτωση: Βήμα πάνω από κλήση',k:'F10',run:()=>act('over')},
 {id:'into',g:0,label:'Αποσφαλμάτωση: Βήμα μέσα',k:'F11',run:()=>act('step')},
 {id:'out',g:0,label:'Αποσφαλμάτωση: Έξοδος από υποπρόγραμμα',k:'Shift+F11',run:()=>act('out')},
 {id:'back',g:0,label:'Αποσφαλμάτωση: Πίσω ένα βήμα',k:'F7',run:()=>stepBack()},
 {id:'bp',g:0,label:'Αποσφαλμάτωση: Σημείο διακοπής στη γραμμή',k:'F9',run:()=>toggleBp(cursorLine())},
 {id:'bpclear',g:0,label:'Αποσφαλμάτωση: Σβήσιμο όλων των σημείων διακοπής',run:()=>$('#bClear').click()},
 {id:'quick',g:1,label:'Μετάβαση σε αρχείο ή παράδειγμα',k:'Ctrl+P',run:()=>qpOpen('')},
 {id:'palette',g:1,label:'Παλέτα εντολών',k:'Ctrl+Shift+P',run:palette},
 {id:'save',g:1,label:'Αρχείο: Αποθήκευση στον περιηγητή',k:'Ctrl+S',run:()=>saveCurrent()},
 {id:'open',g:1,label:'Αρχείο: Άνοιγμα από τον υπολογιστή',k:'Ctrl+O',run:()=>$('#fOpen').click()},
 {id:'new',g:1,label:'Αρχείο: Νέο πρόγραμμα',run:newFile},
 {id:'copy',g:1,label:'Αρχείο: Αντιγραφή κώδικα στο πρόχειρο',run:()=>$('#bCopySrc').click()},
 {id:'fmt',g:2,label:'Στοίχιση εγγράφου',k:'Shift+Alt+F',run:fmt},
 {id:'side',g:3,label:'Προβολή: Εμφάνιση ή απόκρυψη πλευρικής στήλης',k:'Ctrl+B',run:()=>setSide(body.classList.contains('noside'))},
 {id:'panel',g:3,label:'Προβολή: Εμφάνιση ή απόκρυψη κάτω πάνελ',k:'Ctrl+J',run:()=>setPanel(body.classList.contains('nopanel'))},
 {id:'term',g:3,label:'Προβολή: Κονσόλα',k:'Ctrl+`',run:()=>togglePane('pCon')},
 {id:'files',g:3,label:'Προβολή: Αρχεία',k:'Ctrl+Shift+E',run:()=>openView('files')},
 {id:'debugv',g:3,label:'Προβολή: Εκτέλεση, μεταβλητές, στοίβα',k:'Ctrl+Shift+D',run:()=>openView('debug')},
 {id:'problems',g:3,label:'Προβολή: Προβλήματα',k:'Ctrl+Shift+M',run:()=>openPanel('pPr')},
 {id:'console',g:3,label:'Προβολή: Κονσόλα εκτέλεσης',k:'Ctrl+Shift+Y',run:()=>openPanel('pCon')},
 {id:'trace',g:3,label:'Προβολή: Ίχνος εκτέλεσης',run:()=>openPanel('pTr')},
 {id:'cview',g:3,label:'Προβολή: Κώδικας C',run:()=>openPanel('pC')},
 {id:'dict',g:3,label:'Προβολή: Λεξικό όρων',run:()=>{openView('dict');$('#dq').focus();}},
 {id:'zin',g:3,label:'Προβολή: Μεγαλύτερα γράμματα',k:'Ctrl+=',run:()=>zoom(1)},
 {id:'zout',g:3,label:'Προβολή: Μικρότερα γράμματα',k:'Ctrl+-',run:()=>zoom(-1)},
 {id:'zreset',g:3,label:'Προβολή: Κανονικό μέγεθος γραμμάτων',k:'Ctrl+0',run:()=>zoom(0)},
 {id:'wrap',g:3,label:'Προβολή: Αναδίπλωση μεγάλων γραμμών',k:'Alt+Z',run:()=>{if(!editor)return;pref.wrap=!pref.wrap;savePref();for(const e of [editor,cEd])if(e)e.updateOptions({wordWrap:pref.wrap?'on':'off'});}},
 {id:'minimap',g:3,label:'Προβολή: Μικρός χάρτης κώδικα',run:()=>{if(!editor)return;pref.mm=!(pref.mm??innerWidth>1000);savePref();editor.updateOptions({minimap:{enabled:pref.mm}});}},
 {id:'keys',g:3,label:'Βοήθεια: Συντομεύσεις πληκτρολογίου',k:'Ctrl+K Ctrl+S',run:()=>openView('keys')},
];
const byKey={};for(const c of CMDS)if(c.k)byKey[c.k]=c;
const comboOf=e=>{const k=e.key;if(['Control','Shift','Alt','Meta','AltGraph'].includes(k))return null;const c=e.code||'';let key;
  if(/^F\d+$/.test(k))key=k;else if(/^Key[A-Z]$/.test(c))key=c.slice(3);else if(/^Digit\d$/.test(c))key=c.slice(5);
  else key={Backquote:'`',Equal:'=',Minus:'-',NumpadAdd:'=',NumpadSubtract:'-',IntlBackslash:'`'}[c]||k;
  return (e.ctrlKey||e.metaKey?'Ctrl+':'')+(e.shiftKey?'Shift+':'')+(e.altKey?'Alt+':'')+key;};
let chord=null;
window.addEventListener('keydown',e=>{
  if($('#qp').classList.contains('on'))return;
  const inMon=!!((editor&&editor.hasTextFocus())||(cEd&&cEd.hasTextFocus()));const combo=comboOf(e);if(!combo)return;
  if(chord){const c=byKey[chord+' '+combo];chord=null;if(c&&!inMon){e.preventDefault();e.stopPropagation();c.run();}return;}
  if(inMon)return; // ο Monaco χειρίζεται μόνος του τα πλήκτρα όταν γράφεις
  if(combo==='Ctrl+K'){chord='Ctrl+K';e.preventDefault();return;}
  const c=byKey[combo];if(!c)return;
  const t=e.target,typing=t&&t.matches&&t.matches('input,textarea,select');
  if(typing&&!/^(F\d|Shift\+F\d|Ctrl\+)/.test(combo))return;
  e.preventDefault();e.stopPropagation();c.run();},true);
$('#bCmd').onclick=palette;$('#bKeysTop').onclick=()=>openView('keys',true);$('#sbKeys').onclick=()=>openView('keys');
$('#sbProb').onclick=()=>togglePane('pPr');

const EDIT_KEYS=[
 ['Πρόσθεσε την επόμενη ίδια λέξη στην επιλογή','Ctrl+D'],['Επίλεξε όλες τις ίδιες λέξεις','Ctrl+Shift+L'],
 ['Επιπλέον κέρσορας με κλικ','Alt+Κλικ'],['Επιπλέον κέρσορας πάνω / κάτω',isMac?'Alt+Ctrl+↑ / Alt+Ctrl+↓':'Ctrl+Alt+↑ / Ctrl+Alt+↓'],
 ['Μετακίνηση γραμμής','Alt+↑ / Alt+↓'],['Αντιγραφή γραμμής','Shift+Alt+↑ / Shift+Alt+↓'],['Διαγραφή γραμμής','Ctrl+Shift+K'],
 ['Νέα γραμμή από κάτω / από πάνω','Ctrl+Enter / Ctrl+Shift+Enter'],['Σχόλιο γραμμής','Ctrl+/'],['Σχόλιο μπλοκ /* */','Shift+Alt+A'],
 ['Εσοχή / λιγότερη εσοχή','Ctrl+] / Ctrl+['],['Αυτόματη συμπλήρωση','Ctrl+Space'],['Γρήγορη διόρθωση λάθους','Ctrl+.'],
 ['Μετονομασία μεταβλητής παντού','F2'],['Μετάβαση στη δήλωση','F12'],['Όλες οι χρήσεις','Shift+F12'],['Δομή προγράμματος (σύμβολα)','Ctrl+Shift+O'],
 ['Μετάβαση σε γραμμή','Ctrl+G'],['Εύρεση / αντικατάσταση','Ctrl+F / Ctrl+H'],['Επόμενο / προηγούμενο πρόβλημα','F8 / Shift+F8'],
 ['Δίπλωμα / ξεδίπλωμα μπλοκ','Ctrl+Shift+[ / Ctrl+Shift+]'],['Αναίρεση / επανάληψη','Ctrl+Z / '+(isMac?'Ctrl+Shift+Z':'Ctrl+Y')],['Επιλογή ολόκληρης γραμμής','Ctrl+L']];
const GROUPS=['Εκτέλεση και αποσφαλμάτωση','Αρχεία και αναζήτηση','Μορφοποίηση','Προβολή'];
function renderKeys(){let h='';
  GROUPS.forEach((g,i)=>{h+=`<div class="sec"><h3>${g}</h3><table class="keys">`+CMDS.filter(c=>c.g===i&&c.k).map(c=>`<tr><td>${esc(c.label.replace(/^[^:]+: /,''))}</td><td>${kbdHtml(c.k)}</td></tr>`).join('')+'</table></div>';
    if(i===1)h+=`<div class="sec"><h3>Επεξεργασία κώδικα</h3><table class="keys">`+EDIT_KEYS.map(([l,k])=>`<tr><td>${l}</td><td>${kbdHtml(k)}</td></tr>`).join('')+'</table></div>';});
  $('#keysList').innerHTML=h;}

// ---------- γρήγορη επιλογή (Ctrl+P) ----------
const qp=$('#qp'),qpIn=$('#qpIn'),qpList=$('#qpList');let qpSel=0,qpCur=[];
const fold=s=>norm(String(s)).toLowerCase();
function qpItems(){const v=qpIn.value;
  if(v.startsWith('>')){const q=fold(v.slice(1)).split(/\s+/).filter(Boolean);return CMDS.filter(c=>q.every(w=>fold(c.label).includes(w))).map(c=>({label:c.label,d:c.k?kbdLabel(c.k):'',run:c.run}));}
  if(v.startsWith(':')){const n=parseInt(v.slice(1),10);return n?[{label:'Μετάβαση στη γραμμή '+n,d:'',run:()=>{if(lang==='c')cGo({line:n});else goLine(n);}}]:[{label:'Γράψε αριθμό γραμμής',d:'',run:()=>{}}];}
  const q=fold(v).split(/\s+/).filter(Boolean);
  const all=[{label:'Νέο πρόγραμμα',d:'κενό',run:newFile},
    ...Object.keys(savedMap()).map(k=>({label:k,d:'αποθηκευμένο',run:()=>{const m=savedMap();loadEntry(m[k],k);}})),
    ...Object.keys(EXAMPLES).map(k=>({label:k,d:'παράδειγμα',run:()=>loadProgram(EXAMPLES[k].code,EXAMPLES[k].input,k)})),
    {label:'Εντολές…',d:'>',run:()=>{qpIn.value='>';qpRender();return 'keep';}},{label:'Μετάβαση σε γραμμή…',d:':',run:()=>{qpIn.value=':';qpRender();return 'keep';}}];
  return all.filter(x=>q.every(w=>fold(x.label).includes(w)));}
function qpRender(){qpCur=qpItems();qpSel=Math.min(qpSel,Math.max(0,qpCur.length-1));qpList.replaceChildren(...qpCur.map((x,i)=>{const li=document.createElement('li');if(i===qpSel)li.className='on';
  li.innerHTML=FILE_ICON;const n=document.createElement('span');n.textContent=x.label;const d=document.createElement('span');d.className='d';d.textContent=x.d;li.append(n,d);
  li.onclick=()=>qpRun(i);return li;}));const on=qpList.children[qpSel];if(on)on.scrollIntoView({block:'nearest'});}
function qpOpen(v){qpIn.value=v||'';qpSel=0;qp.classList.add('on');qpIn.focus();qpRender();}
function qpClose(){qp.classList.remove('on');const e=curEd();if(e)e.focus();}
function qpRun(i){const x=qpCur[i];if(!x)return;if(x.run()==='keep'){qpIn.focus();return;}qp.classList.remove('on');const e=curEd();if(e&&!x.label.startsWith('Προβολή'))e.focus();}
qpIn.addEventListener('input',()=>{qpSel=0;qpRender();});
qpIn.addEventListener('keydown',e=>{if(e.key==='ArrowDown'){e.preventDefault();qpSel=Math.min(qpCur.length-1,qpSel+1);qpRender();}
  else if(e.key==='ArrowUp'){e.preventDefault();qpSel=Math.max(0,qpSel-1);qpRender();}
  else if(e.key==='Enter'){e.preventDefault();qpRun(qpSel);}else if(e.key==='Escape'){e.preventDefault();qpClose();}});
qp.addEventListener('mousedown',e=>{if(e.target===qp)qpClose();});

// ---------- αρχική κατάσταση ----------
setBtns();renderFiles();renderBpList();updTab();
if(innerWidth<760)setPanel(!pref.nopanel);

// ================= Monaco =================
const coarse=matchMedia('(pointer:coarse)').matches&&!matchMedia('(any-pointer:fine)').matches;
const fail=()=>{if(editor)return;const l=$('#loading');l.textContent='Απλός επεξεργαστής: ο πλήρης δεν φορτώθηκε';setTimeout(()=>l.style.display='none',6000);};
if(coarse){$('#loading').style.display='none';}
else{const s=document.createElement('script');s.src=MON+'vs/loader.js';s.onerror=fail;
  s.onload=()=>{try{
    window.MonacoEnvironment={getWorkerUrl:()=>URL.createObjectURL(new Blob([`self.MonacoEnvironment={baseUrl:'${MON}'};importScripts('${MON}vs/base/worker/workerMain.js');`],{type:'text/javascript'}))};
    window.require.config({paths:{vs:MON+'vs'}});
    window.require(['vs/editor/editor.main'],()=>{try{init(window.monaco);}catch(err){console.error(err);fail();}},fail);}catch(err){fail();}};
  document.head.appendChild(s);setTimeout(fail,25000);}

const GR='A-Za-zΑ-Ωα-ωΆΈΉΊΌΎΏάέήίόύώϊϋΐΰ_';
const KW_LIST=[...KWS];const TY_LIST=[...TYS];const OP_LIST=[...OPS];
const isDark=()=>{const t=root.dataset.theme;return t?t==='dark':matchMedia('(prefers-color-scheme: dark)').matches;};

function lineEdits(md,text){const a=md.getLinesContent(),b=text.split('\n');
  if(a.length!==b.length)return [{range:md.getFullModelRange(),text}];
  const out=[];for(let i=0;i<a.length;i++)if(a[i]!==b[i])out.push({range:new M.Range(i+1,1,i+1,a[i].length+1),text:b[i]});return out;}
function idTokens(text){return lex(text,[]).filter(t=>t.t==='id');}
const rawNames=()=>{const m=new Map();for(const t of idTokens(src.value))if(!m.has(t.v))m.set(t.v,t.raw||t.v);return m;};
function subRanges(){if(!prog)return [];const s=[...prog.subs].sort((a,b)=>a.line-b.line);const end=(prog.mainLine||1e9)-1;
  return s.map((sb,i)=>({sb,from:sb.line,to:i+1<s.length?s[i+1].line-1:end}));}
function locals(sb){const s=new Set(sb.params.map(p=>p.name));for(const d of sb.vars)for(const n of d.names)s.add(n.name);if(sb.kind==='F')s.add(sb.name);return s;}
function scopeAt(line,name){for(const r of subRanges())if(line>=r.from&&line<=r.to&&locals(r.sb).has(name))return r;return null;}
function refs(md,line,name){const sc=scopeAt(line,name);const rs=subRanges();
  return idTokens(md.getValue()).filter(t=>t.v===name&&(sc?(t.line>=sc.from&&t.line<=sc.to):!rs.some(r=>t.line>=r.from&&t.line<=r.to&&locals(r.sb).has(name)&&r.sb.name!==name)))
    .map(t=>new M.Range(t.line,t.col,t.line,t.col+(t.raw||t.v).length));}
function idAt(md,pos){const toks=idTokens(md.getValue());return toks.find(t=>t.line===pos.lineNumber&&pos.column>=t.col&&pos.column<=t.col+(t.raw||t.v).length)||null;}
function declOf(name,line){
  const sc=scopeAt(line,name);
  if(sc){const sb=sc.sb;if(sb.params.some(p=>p.name===name)||sb.name===name)return {line:sb.line,what:sb.params.some(p=>p.name===name)?'παράμετρος του '+sb.name:'τιμή επιστροφής',type:sb.inT[name]||sb.outT[name]||(sb.name===name?sb.rtype:null)};
    for(const d of sb.vars)for(const n of d.names)if(n.name===name)return {line:n.line,what:'τοπική του '+sb.name,type:d.type};}
  for(const s of prog?prog.subs:[])if(s.name===name)return {line:s.line,what:s.kind==='F'?'συνάρτηση':'διαδικασία',sub:s};
  for(const c of prog?prog.consts:[])if(c.name===name)return {line:c.line,what:'σταθερά',cst:c};
  for(const d of prog?prog.vars:[])for(const n of d.names)if(n.name===name)return {line:n.line,what:'μεταβλητή',type:d.type};
  return null;}
const valStr=v=>{if(v&&v.dims){if(v.dims.length===2){const w=v.dims[1].hi-v.dims[1].lo+1;const rows=[];for(let i=0;i<v.data.length;i+=w)rows.push(v.data.slice(i,i+w).map(cellStr).join('  '));return rows.join('\n');}return '['+v.data.map(cellStr).join(', ')+']';}return cellStr(v);};

const monKey=(m,s)=>{const KC=m.KeyCode,KMd=m.KeyMod;
  const keyCode=p=>/^F\d+$/.test(p)?KC[p]:/^[A-Z]$/.test(p)?KC['Key'+p]:/^\d$/.test(p)?KC['Digit'+p]:{'`':KC.Backquote,'=':KC.Equal,'-':KC.Minus}[p];
  return s.split(' ').map(part=>{const ps=part.split('+');const key=ps.pop()||'-';let v=keyCode(key);for(const x of ps)v|=({Ctrl:KMd.CtrlCmd,Shift:KMd.Shift,Alt:KMd.Alt}[x]||0);return v;}).reduce((a,b)=>KMd.chord(a,b));};
function init(m){
  M=m;const LANG='eap';
  m.languages.register({id:LANG,extensions:['.eap']});
  m.languages.setLanguageConfiguration(LANG,{
    comments:{lineComment:'//',blockComment:['/*','*/']},
    brackets:[['(',')'],['[',']']],
    autoClosingPairs:[{open:'(',close:')'},{open:'[',close:']'},{open:'"',close:'"',notIn:['string','comment']},{open:'/*',close:' */',notIn:['string']}],
    surroundingPairs:[{open:'(',close:')'},{open:'[',close:']'},{open:'"',close:'"'}],
    wordPattern:new RegExp(`[${GR}][${GR}0-9]*|-?\\d+(?:\\.\\d+)?`,'g'),
    onEnterRules:[{beforeText:/(ΤΟΤΕ|ΕΠΑΝΑΛΑΒΕ)\s*(\/\*.*\*\/|\/\/.*)?$/i,action:{indentAction:m.languages.IndentAction.Indent}},
      {beforeText:/^\s*(ΑΡΧΗ|ΑΛΛΙΩΣ|ΔΕΔΟΜΕΝΑ|ΣΤΑΘΕΡΕΣ|ΤΥΠΟΙ|ΔΙΕΠΑΦΗ|ΕΙΣΟΔΟΣ|ΕΞΟΔΟΣ)\s*(\/\*.*\*\/|\/\/.*)?$/i,action:{indentAction:m.languages.IndentAction.Indent}}],
    indentationRules:{increaseIndentPattern:/(ΤΟΤΕ|ΕΠΑΝΑΛΑΒΕ|^\s*(ΑΡΧΗ|ΑΛΛΙΩΣ|ΔΕΔΟΜΕΝΑ|ΣΤΑΘΕΡΕΣ|ΤΥΠΟΙ|ΔΙΕΠΑΦΗ|ΕΙΣΟΔΟΣ|ΕΞΟΔΟΣ))\s*(\/\*.*\*\/|\/\/.*)?$/i,
      decreaseIndentPattern:/^\s*(ΑΛΛΙΩΣ|ΕΑΝ-ΤΕΛΟΣ|ΓΙΑ-ΤΕΛΟΣ|ΕΝΟΣΩ-ΤΕΛΟΣ|ΜΕΧΡΙ|ΤΕΛΟΣ)(?![Α-Ωα-ωA-Za-z_])/i}});
  m.languages.setMonarchTokensProvider(LANG,{ignoreCase:true,kw:KW_LIST,types:TY_LIST,ops:OP_LIST,
    tokenizer:{root:[
      [/\/\*/,'comment','@comment'],[/\/\/.*$/,'comment'],
      [/"[^"]*"?/,'string'],[/[“”«][^“”»]*[“”»]?/,'string'],
      [/(ΕΑΝ|ΓΙΑ|ΕΝΟΣΩ)\s*-\s*ΤΕΛΟΣ|ΤΕΛΟΣ\s*-\s*(ΣΥΝΑΡΤΗΣΗΣ|ΔΙΑΔΙΚΑΣΙΑΣ)|ΔΗΜΙΟΥΡΓΗΣΕ\s*-\s*ΚΟΜΒΟ/,'keyword'],
      [new RegExp(`[${GR}][${GR}0-9]*`),{cases:{'@kw':'keyword','@types':'type','@ops':'keyword.operator','@default':'identifier'}}],
      [/\d+(\.\d+)?/,'number'],[/:=|<=|>=|<>|\.\.|[+\-*\/=<>^%]/,'operator'],[/[()\[\]]/,'@brackets'],[/[;,:.]/,'delimiter']],
      comment:[[/[^*]+/,'comment'],[/\*\//,'comment','@pop'],[/\*/,'comment']]}});
  m.editor.defineTheme('eap-light',{base:'vs',inherit:true,rules:[
    {token:'keyword',foreground:'00804f',fontStyle:'bold'},{token:'keyword.operator',foreground:'c2185b',fontStyle:'bold'},{token:'type',foreground:'c2185b'},
    {token:'string',foreground:'a35a00'},{token:'number',foreground:'1565c0'},{token:'comment',foreground:'7d8a84',fontStyle:'italic'},{token:'identifier',foreground:'0b0f0d'},{token:'operator',foreground:'3d4a44'},{token:'delimiter',foreground:'5f6b66'}],
    colors:{'editor.background':'#ffffff','editor.foreground':'#0b0f0d','editorLineNumber.foreground':'#a3aea9','editorLineNumber.activeForeground':'#0b0f0d','editor.lineHighlightBackground':'#f4f8f6','editor.lineHighlightBorder':'#00000000',
      'editor.selectionBackground':'#c6efdb','editor.inactiveSelectionBackground':'#e3f6ed','editor.wordHighlightBackground':'#e3f6ed','editor.selectionHighlightBackground':'#e3f6ed','editorCursor.foreground':'#00a86b','editorIndentGuide.background1':'#eef2f0','editorIndentGuide.activeBackground1':'#c9d3ce',
      'editorWidget.background':'#ffffff','editorWidget.border':'#e3e8e5','editorHoverWidget.background':'#ffffff','editorHoverWidget.border':'#e3e8e5','editorSuggestWidget.background':'#ffffff','editorSuggestWidget.border':'#e3e8e5','editorSuggestWidget.selectedBackground':'#e3f6ed','editorSuggestWidget.highlightForeground':'#00804f','editorSuggestWidget.focusHighlightForeground':'#00804f',
      'list.hoverBackground':'#f1f5f3','list.activeSelectionBackground':'#e3f6ed','list.activeSelectionForeground':'#0b0f0d','list.highlightForeground':'#00804f','quickInputList.focusBackground':'#e3f6ed','quickInputList.focusForeground':'#0b0f0d','focusBorder':'#00a86b',
      'editorBracketMatch.border':'#00a86b','editorBracketMatch.background':'#e3f6ed','scrollbarSlider.background':'#0b0f0d1c','scrollbarSlider.hoverBackground':'#0b0f0d33','editorOverviewRuler.border':'#00000000','editorError.foreground':'#d32f2f','editorWarning.foreground':'#c77700','editorGutter.background':'#ffffff','minimap.background':'#ffffff','editorStickyScroll.background':'#ffffff','editorStickyScrollHover.background':'#f4f8f6'}});
  m.editor.defineTheme('eap-dark',{base:'vs-dark',inherit:true,rules:[
    {token:'keyword',foreground:'2fd194',fontStyle:'bold'},{token:'keyword.operator',foreground:'ff8fb1',fontStyle:'bold'},{token:'type',foreground:'ff8fb1'},
    {token:'string',foreground:'e3b341'},{token:'number',foreground:'7cc4f5'},{token:'comment',foreground:'6f8a7c',fontStyle:'italic'},{token:'identifier',foreground:'e6f2ec'},{token:'operator',foreground:'b9cbc2'},{token:'delimiter',foreground:'8fa89b'}],
    colors:{'editor.background':'#04140d','editor.foreground':'#e6f2ec','editorLineNumber.foreground':'#3f6352','editorLineNumber.activeForeground':'#e6f2ec','editor.lineHighlightBackground':'#0a2219','editor.lineHighlightBorder':'#00000000',
      'editor.selectionBackground':'#1b4d38','editor.inactiveSelectionBackground':'#123526','editorCursor.foreground':'#2fd194','editorWidget.background':'#071c13','editorWidget.border':'#163527','editorHoverWidget.background':'#071c13','editorHoverWidget.border':'#163527',
      'editorSuggestWidget.background':'#071c13','editorSuggestWidget.border':'#163527','editorSuggestWidget.selectedBackground':'#0b3324','list.activeSelectionBackground':'#0b3324','quickInputList.focusBackground':'#0b3324','focusBorder':'#00a86b','editorGutter.background':'#04140d','minimap.background':'#04140d','editorStickyScroll.background':'#04140d','editorIndentGuide.background1':'#0f2a1e'}});

  const init0=src.value;
  model=m.editor.createModel(init0,LANG);model.detectIndentation(true,2);
  const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
  editor=m.editor.create($('#mon'),{model,theme:isDark()?'eap-dark':'eap-light',automaticLayout:true,
    fontFamily:'"JetBrains Mono", ui-monospace, Consolas, monospace',fontLigatures:false,fontSize:pref.fs||14,lineHeight:Math.round((pref.fs||14)*1.57),
    glyphMargin:true,lineNumbersMinChars:3,minimap:{enabled:pref.mm??innerWidth>1000,renderCharacters:false},scrollBeyondLastLine:false,
    renderLineHighlight:'all',smoothScrolling:!reduce,cursorBlinking:reduce?'solid':'smooth',cursorSmoothCaretAnimation:reduce?'off':'on',
    bracketPairColorization:{enabled:false},padding:{top:10,bottom:10},autoIndent:'full',wordWrap:pref.wrap?'on':'off',
    suggest:{showWords:false,preview:true,localityBonus:true},quickSuggestions:{other:true,comments:false,strings:false},wordBasedSuggestions:'off',
    tabCompletion:'on',acceptSuggestionOnEnter:'smart',stickyScroll:{enabled:true},fixedOverflowWidgets:true,showFoldingControls:'mouseover',mouseWheelZoom:true,
    'semanticHighlighting.enabled':false,unicodeHighlight:{ambiguousCharacters:false,invisibleCharacters:false},contextmenu:true,ariaLabel:'Πηγαίος κώδικας ψευδοκώδικα'});
  showIndent();
  bpCol=editor.createDecorationsCollection();runCol=editor.createDecorationsCollection();hovCol=editor.createDecorationsCollection();

  // το textarea μένει η «πηγή» για τον υπόλοιπο κώδικα: διαβάζει/γράφει το μοντέλο του Monaco
  Object.defineProperty(src,'value',{configurable:true,get:()=>model.getValue(),set:v=>{setting=true;try{model.setValue(String(v));model.detectIndentation(true,2);showIndent();}finally{setting=false;}}});
  src.focus=()=>editor.focus();
  model.onDidChangeContent(()=>{if(!setting){const n=new Set();for(const r of bpCol.getRanges())n.add(r.startLineNumber);bps=n;}src.dispatchEvent(new Event('input'));});
  editor.onDidChangeCursorPosition(e=>{$('#sbPos').textContent=`Γρ. ${e.position.lineNumber}, Στ. ${e.position.column}`;});
  const MT=m.editor.MouseTargetType;
  editor.onMouseDown(e=>{if(e.target.type===MT.GUTTER_GLYPH_MARGIN&&e.target.position)toggleBp(e.target.position.lineNumber);});
  editor.onMouseMove(e=>{const t=e.target;if(t.type===MT.GUTTER_GLYPH_MARGIN&&t.position&&!bps.has(t.position.lineNumber))hovCol.set([{range:new m.Range(t.position.lineNumber,1,t.position.lineNumber,1),options:{glyphMarginClassName:'bpH'}}]);else hovCol.clear();});
  editor.onMouseLeave(()=>hovCol.clear());

  const applyTheme=()=>m.editor.setTheme(isDark()?'eap-dark':'eap-light');
  new MutationObserver(applyTheme).observe(root,{attributes:true,attributeFilter:['data-theme']});
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change',applyTheme);

  // ---- ανακατεύθυνση των λειτουργιών του διερμηνέα στον Monaco ----
  goLine=function(l){l=Math.max(1,Math.min(l,model.getLineCount()));const d=diags.find(x=>x.line===l);const col=d&&d.col?d.col:model.getLineFirstNonWhitespaceColumn(l)||1;
    editor.revealLineInCenterIfOutsideViewport(l);editor.setPosition({lineNumber:l,column:col});editor.focus();};
  goLineSoft=function(l){if(l>0&&l<=model.getLineCount())editor.revealLineInCenterIfOutsideViewport(l);};
  setSrc=function(v){editor.pushUndoStop();editor.executeEdits('eap',lineEdits(model,v));editor.pushUndoStop();};
  const insertSnippet=t=>{editor.focus();editor.getContribution('snippetController2').insert(t);};
  const plainSnippet=t=>t.replace(/[\\$}]/g,'\\$&');
  $('#snip').onchange=e=>{const k=e.target.value;if(!k)return;e.target.value='';insertSnippet(plainSnippet(SNIPS[k]).replace(/\n {2}/g,'\n\t'));};
  $('#dlist').addEventListener('click',e=>{const b=e.target.closest('[data-ins]');if(!b)return;e.stopPropagation();insertSnippet(plainSnippet(DICT[+b.dataset.ins].e+'\n'));},true);

  // ---- εντολές ως ενέργειες του Monaco (εμφανίζονται και στην παλέτα F1 / Ctrl+Shift+P) ----
  const KC=m.KeyCode,KMd=m.KeyMod,mk=x=>monKey(m,x);
  for(const c of CMDS)editor.addAction({id:'eap.'+c.id,label:c.label,keybindings:c.k?[mk(c.k)]:[],run:()=>{c.run();}});
  editor.addAction({id:'eap.fmt2',label:'Στοίχιση εγγράφου',keybindings:[KMd.CtrlCmd|KMd.Shift|KC.KeyI],run:fmt});

  // ---- πάροχοι γλώσσας ----
  m.languages.registerDocumentFormattingEditProvider(LANG,{provideDocumentFormattingEdits:md=>lineEdits(md,formatCode(md.getValue()))});
  const SN=[
    ['ΕΑΝ','ΕΑΝ (${1:συνθήκη}) ΤΟΤΕ\n\t$0\nΕΑΝ-ΤΕΛΟΣ','Δομή επιλογής',['if']],
    ['ΕΑΝ … ΑΛΛΙΩΣ','ΕΑΝ (${1:συνθήκη}) ΤΟΤΕ\n\t$2\nΑΛΛΙΩΣ\n\t$0\nΕΑΝ-ΤΕΛΟΣ','Επιλογή με δύο κλάδους',['ifelse','else']],
    ['ΓΙΑ','ΓΙΑ ${1:I} := ${2:1} ΕΩΣ ${3:N} ΕΠΑΝΑΛΑΒΕ\n\t$0\nΓΙΑ-ΤΕΛΟΣ','Επανάληψη με μετρητή',['for']],
    ['ΓΙΑ … ΜΕ ΒΗΜΑ','ΓΙΑ ${1:I} := ${2:N} ΕΩΣ ${3:1} ΜΕ ΒΗΜΑ ${4:-1} ΕΠΑΝΑΛΑΒΕ\n\t$0\nΓΙΑ-ΤΕΛΟΣ','Επανάληψη με βήμα',['forstep']],
    ['ΕΝΟΣΩ','ΕΝΟΣΩ (${1:συνθήκη}) ΕΠΑΝΑΛΑΒΕ\n\t$0\nΕΝΟΣΩ-ΤΕΛΟΣ','Επανάληψη με έλεγχο στην αρχή',['while']],
    ['ΕΠΑΝΑΛΑΒΕ … ΜΕΧΡΙ','ΕΠΑΝΑΛΑΒΕ\n\t$0\nΜΕΧΡΙ (${1:συνθήκη})','Επανάληψη με έλεγχο στο τέλος',['repeat','do']],
    ['ΤΥΠΩΣΕ','ΤΥΠΩΣΕ (${1:"μήνυμα"}, EOLN)','Εμφάνιση στην οθόνη',['print','printf','write']],
    ['ΔΙΑΒΑΣΕ','ΔΙΑΒΑΣΕ (${1:X})','Ανάγνωση από το πληκτρολόγιο',['read','scanf','input']],
    ['ΥΠΟΛΟΓΙΣΕ','ΥΠΟΛΟΓΙΣΕ ${1:ΟΝΟΜΑ}(${2})','Κλήση διαδικασίας',['call']],
    ['ΣΥΝΑΡΤΗΣΗ','ΣΥΝΑΡΤΗΣΗ ${1:F}(${2:A}): ${3:INTEGER}\nΔΙΕΠΑΦΗ\n\tΕΙΣΟΔΟΣ\n\t\t${2:A}: INTEGER;\nΑΡΧΗ\n\t${1:F} := $0\nΤΕΛΟΣ-ΣΥΝΑΡΤΗΣΗΣ','Υποπρόγραμμα με τιμή',['function']],
    ['ΔΙΑΔΙΚΑΣΙΑ','ΔΙΑΔΙΚΑΣΙΑ ${1:P}(${2:A}, %${3:B})\nΔΙΕΠΑΦΗ\n\tΕΙΣΟΔΟΣ\n\t\t${2:A}: INTEGER;\n\tΕΞΟΔΟΣ\n\t\t${3:B}: INTEGER;\nΑΡΧΗ\n\t$0\nΤΕΛΟΣ-ΔΙΑΔΙΚΑΣΙΑΣ','Υποπρόγραμμα χωρίς τιμή',['procedure']],
    ['ΑΛΓΟΡΙΘΜΟΣ','ΑΛΓΟΡΙΘΜΟΣ ${1:ΟΝΟΜΑ}\nΔΕΔΟΜΕΝΑ\n\t${2:I}: INTEGER;\nΑΡΧΗ\n\t$0\nΤΕΛΟΣ','Σκελετός προγράμματος',['program','main']],
    ['ΔΕΔΟΜΕΝΑ','ΔΕΔΟΜΕΝΑ\n\t${1:X}: ${2:INTEGER};','Δηλώσεις μεταβλητών',['var']],
    ['ΣΤΑΘΕΡΕΣ','ΣΤΑΘΕΡΕΣ\n\t${1:N} = ${2:10};','Δηλώσεις σταθερών',['const']],
    ['ARRAY','ARRAY [1..${1:N}] OF ${2:INTEGER}','Πίνακας',['array']]];
  const K=m.languages.CompletionItemKind,R=m.languages.CompletionItemInsertTextRule.InsertAsSnippet;
  m.languages.registerCompletionItemProvider(LANG,{provideCompletionItems(md,pos){
    const w=md.getWordUntilPosition(pos);const range={startLineNumber:pos.lineNumber,endLineNumber:pos.lineNumber,startColumn:w.startColumn,endColumn:w.endColumn};
    const out=[];
    for(const [l,t,d,al] of SN){out.push({label:{label:l,description:d},kind:K.Snippet,insertText:t,insertTextRules:R,range,sortText:'1'+l,documentation:{value:'```\n'+t.replace(/\$\{\d+:([^}]*)\}/g,'$1').replace(/\$\d/g,'')+'\n```'}});
      for(const a of al)out.push({label:{label:a,description:'→ '+l},kind:K.Snippet,insertText:t,insertTextRules:R,range,sortText:'3'+a,filterText:a});}
    for(const k of KW_LIST)out.push({label:k,kind:K.Keyword,insertText:k,range,sortText:'2'+k});
    for(const k of TY_LIST)out.push({label:k,kind:K.TypeParameter,insertText:k,range,sortText:'2'+k});
    for(const k of OP_LIST)out.push({label:k,kind:K.Operator,insertText:k,range,sortText:'2'+k});
    if(prog){const rn=rawNames();const raw=n=>rn.get(n)||n;const seen=new Set();
      const add=(n,kind,detail,ins,rule)=>{if(seen.has(n))return;seen.add(n);out.push({label:{label:raw(n),description:detail},kind,insertText:ins||raw(n),insertTextRules:rule,range,sortText:'0'+n});};
      const sc=subRanges().find(r=>pos.lineNumber>=r.from&&pos.lineNumber<=r.to);
      if(sc){for(const p of sc.sb.params){const t=sc.sb.inT[p.name]||sc.sb.outT[p.name];add(p.name,K.Variable,t?typeName(t):'παράμετρος');}for(const d of sc.sb.vars)for(const n of d.names)add(n.name,K.Variable,typeName(d.type));}
      for(const c of prog.consts)add(c.name,K.Constant,'σταθερά');
      if(!sc)for(const d of prog.vars)for(const n of d.names)add(n.name,K.Variable,typeName(d.type));
      for(const s of prog.subs)add(s.name,K.Function,s.kind==='F'?'συνάρτηση':'διαδικασία',raw(s.name)+'($1)',R);}
    return {suggestions:out};}});
  const dictFor=word=>{const N=norm(word);const L=(LATKEY.get(latinize(N))||N);
    return DICT.find(d=>norm(d.t).split(/[\s/…]+/).filter(Boolean).some(x=>x===N||x===L||x.split('-').includes(N)))||null;};
  m.languages.registerHoverProvider(LANG,{provideHover(md,pos){
    const w=md.getWordAtPosition(pos);if(!w)return null;const range=new m.Range(pos.lineNumber,w.startColumn,pos.lineNumber,w.endColumn);
    const tk=idAt(md,pos);
    if(tk&&it&&running&&it.frames.length){const f=it.frames[it.frames.length-1];const c=f.vars.get(tk.v);
      if(c)return {range,contents:[{value:`**${esc(tk.raw||tk.v)}** · ${esc(typeName(c.type))} · τρέχουσα τιμή`},{value:'```\n'+valStr(c.val)+'\n```'}]};
      if(it.consts.has(tk.v))return {range,contents:[{value:`**${esc(tk.raw)}** · σταθερά = \`${fmtVal(it.consts.get(tk.v))}\``}]};}
    if(tk&&prog){const d=declOf(tk.v,pos.lineNumber);if(d){const extra=d.type?' : '+typeName(d.type):d.sub?' ('+d.sub.params.map(p=>(p.ref?'%':'')+p.name).join(', ')+')'+(d.sub.rtype?' : '+typeName(d.sub.rtype):''):d.cst&&d.cst.expr.k==='num'?' = '+d.cst.expr.v:'';
      return {range,contents:[{value:`**${esc(tk.raw||tk.v)}**${esc(extra)}`},{value:`${d.what}, δηλώνεται στη γραμμή ${d.line}. F12 για μετάβαση, F2 για μετονομασία.`}]};}}
    const d=dictFor(w.word);if(!d)return null;
    const cs=[{value:`**${esc(d.t)}** · ${esc(d.c)}`},{value:esc(d.d)}];if(d.s)cs.push({value:'```\n'+d.s+'\n```'});if(d.cc)cs.push({value:'Σε C: `'+d.cc.replace(/`/g,"'")+'`'});if(d.err)cs.push({value:'Προσοχή: '+esc(d.err)});
    return {range,contents:cs};}});
  m.languages.registerDefinitionProvider(LANG,{provideDefinition(md,pos){const tk=idAt(md,pos);if(!tk||!prog)return null;const d=declOf(tk.v,pos.lineNumber);if(!d)return null;
    const at=idTokens(md.getValue()).find(t=>t.line===d.line&&t.v===tk.v);const c=at?at.col:1;return {uri:md.uri,range:new m.Range(d.line,c,d.line,c+(at?(at.raw||at.v).length:1))};}});
  m.languages.registerReferenceProvider(LANG,{provideReferences(md,pos){const tk=idAt(md,pos);if(!tk)return [];return refs(md,pos.lineNumber,tk.v).map(range=>({uri:md.uri,range}));}});
  m.languages.registerDocumentHighlightProvider(LANG,{provideDocumentHighlights(md,pos){const tk=idAt(md,pos);if(!tk)return [];return refs(md,pos.lineNumber,tk.v).map(range=>({range,kind:1}));}});
  m.languages.registerRenameProvider(LANG,{
    resolveRenameLocation(md,pos){const tk=idAt(md,pos);if(!tk)return {range:new m.Range(pos.lineNumber,pos.column,pos.lineNumber,pos.column),text:'',rejectReason:'Μετονομάζονται μόνο ονόματα μεταβλητών, σταθερών και υποπρογραμμάτων.'};
      return {range:new m.Range(tk.line,tk.col,tk.line,tk.col+(tk.raw||tk.v).length),text:tk.raw||tk.v};},
    provideRenameEdits(md,pos,nn){const tk=idAt(md,pos);if(!tk)return {edits:[]};if(!new RegExp(`^[${GR}][${GR}0-9]*$`).test(nn))return {edits:[],rejectReason:'Μη έγκυρο όνομα.'};
      return {edits:refs(md,pos.lineNumber,tk.v).map(range=>({resource:md.uri,versionId:md.getVersionId(),textEdit:{range,text:nn}}))};}});
  const SK=m.languages.SymbolKind;
  m.languages.registerDocumentSymbolProvider(LANG,{provideDocumentSymbols(md){if(!prog)return [];const rn=rawNames(),raw=n=>rn.get(n)||n;
    const ln=(l)=>{l=Math.max(1,Math.min(l||1,md.getLineCount()));return new m.Range(l,1,l,md.getLineMaxColumn(l));};
    const sym=(name,detail,kind,l,children,to)=>({name,detail:detail||'',kind,tags:[],range:to?new m.Range(l,1,to,md.getLineMaxColumn(to)):ln(l),selectionRange:ln(l),children:children||[]});
    const out=[];for(const c of prog.consts)out.push(sym(raw(c.name),'σταθερά',SK.Constant,c.line));
    for(const d of prog.vars)for(const n of d.names)out.push(sym(raw(n.name),typeName(d.type),SK.Variable,n.line));
    for(const r of subRanges()){const s=r.sb;const ch=[];for(const d of s.vars)for(const n of d.names)ch.push(sym(raw(n.name),typeName(d.type),SK.Variable,n.line));
      out.push(sym(raw(s.name),s.kind==='F'?'συνάρτηση':'διαδικασία',SK.Function,s.line,ch,Math.max(s.line,Math.min(r.to,md.getLineCount()))));}
    if(prog.mainLine)out.push(sym('ΑΡΧΗ (κυρίως πρόγραμμα)','',SK.Module,prog.mainLine));return out;}});
  m.languages.registerFoldingRangeProvider(LANG,{provideFoldingRanges(md){const out=[],st=[];const n=md.getLineCount();let cm=0;
    const OPEN={'ΕΑΝ':'ΕΑΝ-ΤΕΛΟΣ','ΓΙΑ':'ΓΙΑ-ΤΕΛΟΣ','ΕΝΟΣΩ':'ΕΝΟΣΩ-ΤΕΛΟΣ','ΕΠΑΝΑΛΑΒΕ':'ΜΕΧΡΙ','ΣΥΝΑΡΤΗΣΗ':'ΤΕΛΟΣ-ΣΥΝΑΡΤΗΣΗΣ','ΔΙΑΔΙΚΑΣΙΑ':'ΤΕΛΟΣ-ΔΙΑΔΙΚΑΣΙΑΣ','ΑΡΧΗ':'ΤΕΛΟΣ'};
    for(let i=1;i<=n;i++){const raw=md.getLineContent(i);
      if(cm){if(raw.includes('*/')){if(i>cm)out.push({start:cm,end:i,kind:m.languages.FoldingRangeKind.Comment});cm=0;}continue;}
      if(/^\s*\/\*/.test(raw)&&!raw.includes('*/')){cm=i;continue;}
      const t=raw.replace(/\/\*.*?\*\//g,'').replace(/\/\/.*$/,'');const mm=/^\s*([Α-ΩA-Zα-ωά-ώ]+(?:\s*-\s*[Α-ΩA-Zα-ωά-ώ]+)?)/.exec(t);if(!mm)continue;const w=norm(mm[1].replace(/\s+/g,''));
      if(OPEN[w]&&!(w==='ΑΡΧΗ'&&st.some(x=>x.w==='ΣΥΝΑΡΤΗΣΗ'||x.w==='ΔΙΑΔΙΚΑΣΙΑ'))){if(!new RegExp(OPEN[w]).test(norm(t).replace(/\s*-\s*/g,'-')))st.push({w,line:i});continue;}
      const k=st.map(x=>OPEN[x.w]).lastIndexOf(w);if(k>=0){const o=st[k];st.length=k;if(i-1>o.line)out.push({start:o.line,end:i-1});}}
    return out;}});
  m.languages.registerCodeActionProvider(LANG,{provideCodeActions(md,range,ctx){const acts=[];
    for(const mk2 of ctx.markers){const d=markDiags[+mk2.code];if(!d)continue;const edit=(r,text,title)=>acts.push({title,kind:'quickfix',diagnostics:[mk2],isPreferred:!acts.length,edit:{edits:[{resource:md.uri,versionId:md.getVersionId(),textEdit:{range:r,text}}]}});
      const r=new m.Range(mk2.startLineNumber,mk2.startColumn,mk2.endLineNumber,mk2.endColumn);
      if(d.fix)edit(new m.Range(d.fix.line,d.fix.col,d.fix.line,d.fix.col+d.fix.len),d.fix.text,'Γράψε '+d.fix.text);
      const s=/Μήπως εννοείς «?([^»;]+?)»?;/.exec(d.hint||'');if(s)edit(r,s[1],'Αντικατάσταση με '+s[1]);
      if(/Λείπει «;»/.test(d.msg))edit(new m.Range(mk2.startLineNumber,mk2.startColumn,mk2.startLineNumber,mk2.startColumn),';','Πρόσθεσε «;»');
      if(/Βρέθηκε «=» εκεί που αναμενόταν καταχώριση/.test(d.msg)){const ln=md.getLineContent(mk2.startLineNumber);const p=ln.indexOf('=',mk2.startColumn-1);if(p>=0)edit(new m.Range(mk2.startLineNumber,p+1,mk2.startLineNumber,p+2),':=','Άλλαξε το «=» σε «:=»');}}
    return {actions:acts,dispose(){}};}},{providedCodeActionKinds:['quickfix']});

  body.classList.add('monaco');
  renderProblems();renderGutter();updTab();
  editor.setPosition({lineNumber:1,column:1});
}

// ---------- διακοσμήσεις & δείκτες λαθών στον Monaco ----------
function showIndent(){const o=model.getOptions();$('#sbInd').textContent=o.insertSpaces?'Διαστήματα: '+o.indentSize:'Tab: '+o.tabSize;}
let markDiags=[];
function decorate(){const m=M,n=model.getLineCount();const one=(l,o)=>({range:new m.Range(l,1,l,1),options:o});
  bpCol.set([...bps].filter(l=>l<=n).map(l=>one(l,{isWholeLine:true,glyphMarginClassName:'bpG',glyphMarginHoverMessage:{value:'Σημείο διακοπής (F9)'},stickiness:1})));
  const d=[];if(curLine&&curLine<=n)d.push(one(curLine,{isWholeLine:true,className:'curL',glyphMarginClassName:'curG',zIndex:10}));
  if(errLine&&errLine<=n)d.push(one(errLine,{isWholeLine:true,className:'errL'}));runCol.set(d);}
const _rp2=renderProblems;renderProblems=function(){_rp2();
  const e=diags.filter(d=>d.sev==='error').length;$('#sbE').textContent=e;$('#sbW').textContent=diags.length-e;
  if(!editor)return;const m=M;markDiags=diags.slice();
  m.editor.setModelMarkers(model,'eap',markDiags.map((d,i)=>{let line=Math.max(1,Math.min(d.line||1,model.getLineCount()));let max=model.getLineMaxColumn(line);
    let sc=Math.min(Math.max(1,d.col||1),max),ec;let w=model.getWordAtPosition({lineNumber:line,column:sc});
    const q=/«([^»\s]{2,})»/.exec(d.msg);let hit=null;
    if(q&&!(w&&norm(w.word)===norm(q[1])))for(let l=line;l>=Math.max(1,line-2)&&!hit;l--){const t=model.getLineContent(l);const k=t.indexOf(q[1]);if(k>=0)hit=[l,k+1,k+1+q[1].length];}
    if(hit){line=hit[0];sc=hit[1];ec=hit[2];}
    else if(w&&d.col>1){sc=w.startColumn;ec=w.endColumn;}else if(d.col>1){ec=Math.min(max,sc+1);if(ec===sc){sc=Math.max(1,sc-1);}}else{sc=model.getLineFirstNonWhitespaceColumn(line)||1;ec=max;}
    return {severity:d.sev==='error'?m.MarkerSeverity.Error:m.MarkerSeverity.Warning,message:d.msg+(d.hint?'\nΣυμβουλή: '+d.hint:''),startLineNumber:line,endLineNumber:line,startColumn:sc,endColumn:Math.max(ec,sc+1),source:'ΕΑΠ',code:String(i)};}));};
renderProblems();
//@CMODE@
}

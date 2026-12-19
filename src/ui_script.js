// ===== Διεπαφή & debugger =====
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const src=$('#src'),gut=$('#gut'),hl=$('#hl'),con=$('#console');
const esc=s=>String(s).replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));
let diags=[],prog=null,bps=new Set(),curLine=0,errLine=0;
let inLog=[],lineCount=0;
let busy=false,gen=null,it=null,running=false,paused=false,waiting=null,trace=[],traceCols=[],prevSnap={},lastSteps=0,timer=null;

// ---- επεξεργαστής ----
function renderGutter(){const n=src.value.split('\n').length;let h='';
  const dl={};for(const d of diags){if(!dl[d.line]||d.sev==='error')dl[d.line]=d.sev;}
  for(let i=1;i<=n;i++){const c=[];if(bps.has(i))c.push('bp');if(dl[i])c.push(dl[i]==='error'?'e':'w');if(i===curLine)c.push('cur');
    h+=`<div data-l="${i}" class="${c.join(' ')}">${i}</div>`;}
  gut.innerHTML=h;gut.scrollTop=src.scrollTop;placeHl();}
function placeHl(){const l=errLine||curLine;if(!l){hl.style.display='none';return;}hl.style.display='block';hl.className=errLine?'err':'';hl.style.top=(8+(l-1)*20-src.scrollTop)+'px';}
src.addEventListener('scroll',()=>{gut.scrollTop=src.scrollTop;placeHl();});
gut.addEventListener('click',e=>{const l=+e.target.dataset.l;if(!l)return;bps.has(l)?bps.delete(l):bps.add(l);renderGutter();});
$('#bClear').onclick=()=>{bps.clear();renderGutter();};
function goLine(l){const y=(l-1)*20;if(y<src.scrollTop||y>src.scrollTop+src.clientHeight-60)src.scrollTop=Math.max(0,y-80);src.focus();
  const lines=src.value.split('\n');let pos=0;for(let i=0;i<l-1;i++)pos+=lines[i].length+1;src.setSelectionRange(pos,pos+(lines[l-1]||'').length);}
src.addEventListener('keydown',e=>{if(e.key==='Tab'){e.preventDefault();document.execCommand('insertText',false,'    ');}});
src.addEventListener('dblclick',()=>{const w=src.value.slice(src.selectionStart,src.selectionEnd).trim();if(w){$('#dq').value=w;showTab('pDic');renderDict();}});

// ---- μεταγλώττιση / έλεγχος ----
function dedupe(a){const s=new Set();return a.filter(d=>{const k=d.sev+d.line+d.msg;if(s.has(k))return false;s.add(k);return true;});}
function compile(){const d=[];const toks=lex(src.value,d);const p=parse(toks,d);
  if(!d.some(x=>x.sev==='error'))check(p,d);
  diags=dedupe(d).sort((a,b)=>a.line-b.line||(a.sev==='error'?-1:1));prog=p;return !diags.some(x=>x.sev==='error');}
function renderProblems(){const e=diags.filter(d=>d.sev==='error').length,w=diags.length-e;const b=$('#bdg');
  b.textContent=diags.length;b.className='bd '+(e?'e':w?'w':'');
  $('#pPr').innerHTML=diags.length?diags.map((d,i)=>`<div class="dg ${d.sev}" data-i="${i}"><b>${d.sev==='error'?'Λάθος':'Προσοχή'}<br><small>γρ. ${d.line}</small></b><div>${esc(d.msg)}${d.hint?`<small>💡 ${esc(d.hint)}</small>`:''}</div></div>`).join(''):'<p class="ok">✔ Δεν βρέθηκαν προβλήματα.</p>';
  $$('.dg').forEach(el=>el.onclick=()=>goLine(diags[+el.dataset.i].line));
  $('#status').textContent=running||paused?$('#status').textContent:(e?`${e} λάθος(η), ${w} προειδοποίηση(εις)`:w?`Χωρίς λάθη · ${w} προειδοποίηση(εις)`:'Χωρίς λάθη ✔');}
let ctimer;function liveCheck(){clearTimeout(ctimer);ctimer=setTimeout(()=>{if(running||paused)return;compile();renderProblems();renderGutter();renderC();},350);}
src.addEventListener('input',()=>{errLine=0;renderGutter();liveCheck();});

// ---- κονσόλα ----
function conAdd(t,cls){if(cls){const s=document.createElement('span');s.className=cls;s.textContent=t;con.appendChild(s);}else con.appendChild(document.createTextNode(t));$('#pCon').scrollTop=1e9;}
function showTab(id){$$('.tab[data-p]').forEach(t=>t.classList.toggle('on',t.dataset.p===id));$$('.pane').forEach(p=>p.classList.toggle('on',p.id===id));}
$$('.tab[data-p]').forEach(t=>t.onclick=()=>{showTab(t.dataset.p);if(t.dataset.p==='pDic')renderDict();});

// ---- εκτέλεση ----
function resetRun(){busy=false;gen=null;it=null;running=false;paused=false;waiting=null;curLine=0;errLine=0;trace=[];traceCols=[];prevSnap={};$('#inrow').classList.remove('on');clearTimeout(timer);}
function start(){if(!compile()){renderProblems();renderGutter();showTab('pPr');$('#status').textContent='Διόρθωσε πρώτα τα λάθη';return false;}
  renderProblems();resetRun();con.textContent='';it=new Interp(prog);gen=it.main();inLog=[];lineCount=0;running=true;pendingIn=$('#preIn').value.split(/\s+/).filter(Boolean);
  showTab('pCon');return true;}
let pendingIn=[];
function depth(){return it.frames.length;}
function pause(line){busy=false;paused=true;running=true;curLine=line;renderGutter();goLineSoft(line);renderVars();renderTrace();$('#status').textContent=`Παύση στη γραμμή ${line} (βήμα ${it.steps})`;setBtns();}
function goLineSoft(l){const y=(l-1)*20;if(y<src.scrollTop||y>src.scrollTop+src.clientHeight-50)src.scrollTop=Math.max(0,y-100);}
function finish(msg,isErr){busy=false;running=false;paused=false;curLine=0;renderGutter();renderVars();renderTrace();$('#status').textContent=msg;setBtns();}
function runtimeError(e){busy=false;if(!(e instanceof RErr))throw e;errLine=e.line||0;conAdd('\n✖ Σφάλμα εκτέλεσης (γρ. '+e.line+'): '+e.message+'\n','rt');
  if(e.hint)conAdd('💡 '+e.hint+'\n','rt');
  diags.push({line:e.line||1,sev:'error',msg:'Σφάλμα εκτέλεσης: '+e.message,hint:e.hint});renderProblems();renderGutter();
  running=false;paused=false;renderVars();renderTrace();$('#status').textContent='Σφάλμα εκτέλεσης στη γραμμή '+e.line;setBtns();}
// mode: 'run' | 'step' | 'over' | 'out'
function advance(mode){if(!gen||busy)return;busy=true;paused=false;const d0=depth();const t0=performance.now();let first=true;setBtns();
  const loop=()=>{try{
    while(true){
      const r=gen.next(waiting!==null?(waiting.val):undefined);waiting=null;
      if(r.done){finish('Ο αλγόριθμος τερμάτισε ('+it.steps+' εντολές)');conAdd('\n— Τέλος εκτέλεσης —\n','in');return;}
      const ev=r.value;
      if(ev.ev==='out'){conAdd(ev.text);continue;}
      if(ev.ev==='need'){
        if(pendingIn.length){const v=pendingIn.shift();inLog.push(v);conAdd(v+'\n','in');waiting={val:v};continue;}
        askInput(ev,mode);return;}
      if(ev.ev==='line'){
        lineCount++;recordTrace(ev.line);
        let stop=false;
        if(mode==='step')stop=true;
        else if(mode==='over')stop=depth()<=d0;
        else if(mode==='out')stop=depth()<d0;
        if(!stop&&bps.has(ev.line)&&!(first&&false))stop=true;
        if(stop){pause(ev.line);return;}
        if(performance.now()-t0>40){timer=setTimeout(loop,0);return;}
      }
    }}catch(e){runtimeError(e);}};
  loop();}
function askInput(ev,mode){busy=false;paused=true;$('#inrow').classList.add('on');$('#inlab').textContent=`Δώσε τιμή για «${ev.name}» (${ev.type}):`;$('#inbox').value='';$('#inbox').focus();
  $('#status').textContent='Αναμονή εισόδου…';waiting=null;
  const submit=()=>{const v=$('#inbox').value.trim();if(v==='')return;const parts=v.split(/\s+/);const first=parts.shift();pendingIn.unshift(...parts);inLog.push(first);
    $('#inrow').classList.remove('on');conAdd(first+'\n','in');waiting={val:first};$('#inbox').onkeydown=null;$('#inok').onclick=null;advance2(mode,ev);};
  $('#inbox').onkeydown=e=>{if(e.key==='Enter')submit();};$('#inok').onclick=submit;}
function advance2(mode){advance(mode==='step'||mode==='over'||mode==='out'?mode:'run');}
function act(mode){if(!gen||!running){if(!start())return;if(mode==='run'){advance('run');return;}advance('step');return;}if(paused||!$('#inrow').classList.contains('on'))advance(mode);}
$('#bRun').onclick=()=>act('run');$('#bStep').onclick=()=>act('step');$('#bOver').onclick=()=>act('over');$('#bOut').onclick=()=>act('out');
$('#bStop').onclick=()=>{if(!running)return;resetRun();conAdd('\n— Τερματίστηκε από τον χρήστη —\n','in');curLine=0;renderGutter();$('#status').textContent='Τερματίστηκε';setBtns();};
document.addEventListener('keydown',e=>{if(e.key==='F5'){e.preventDefault();act('run');}else if(e.key==='F10'){e.preventDefault();act('over');}else if(e.key==='F11'){e.preventDefault();act(e.shiftKey?'out':'step');}});
function setBtns(){const live=running;$('#bStop').disabled=!live;$('#bOver').disabled=$('#bOut').disabled=!(live&&paused);$('#bRun').textContent=live&&paused?'▶ Συνέχεια':'▶ Εκτέλεση';}

// ---- μεταβλητές & ίχνος ----
function cellStr(v){return v===undefined?'—':fmtVal(v);}
function arrHtml(a,prevKey){const [d0,d1]=a.dims;const cells=(i)=>cellStr(a.data[i]);
  if(a.dims.length===1){let h='<table class="arr"><tr><td class="i"></td>';for(let i=d0.lo;i<=d0.hi;i++)h+=`<td class="i">${i}</td>`;h+='</tr><tr><td class="i"></td>';
    for(let i=0;i<a.data.length;i++){const p=prevSnap[prevKey+'#'+i],c=cells(i);h+=`<td class="${p!==undefined&&p!==c?'chg':''}">${c}</td>`;}return h+'</tr></table>';}
  if(a.dims.length===2){const w=d1.hi-d1.lo+1;let h='<table class="arr"><tr><td class="i"></td>';for(let j=d1.lo;j<=d1.hi;j++)h+=`<td class="i">${j}</td>`;h+='</tr>';
    for(let i=0;i<=d0.hi-d0.lo;i++){h+=`<tr><td class="i">${d0.lo+i}</td>`;for(let j=0;j<w;j++){const k=i*w+j,p=prevSnap[prevKey+'#'+k],c=cells(k);h+=`<td class="${p!==undefined&&p!==c?'chg':''}">${c}</td>`;}h+='</tr>';}return h+'</table>';}
  return '<span class="muted">(πίνακας '+a.dims.length+' διαστάσεων)</span>';}
function typeName(t){return t.k==='ARRAY'?'ARRAY OF '+typeName(t.of):t.k==='POINTER'?'POINTER['+(t.to.k==='REC'?t.to.name:typeName(t.to))+']':t.k==='LIST'?'LIST OF '+t.of:t.k==='REC'?t.name:t.k;}
function heapHtml(){if(!it||!it.heap||!it.heap.length)return '';
  const refs=new Map();for(const f of it.frames)for(const [n,c] of f.vars){const v=c.val;if(v&&v.f)(refs.get(v.id)||refs.set(v.id,[]).get(v.id)).push(n);}
  let h=`<div class="frame"><h4>Σωρός (heap) — κόμβοι <span>${it.heap.length} δημιουργήθηκαν</span></h4><div class="heap">`;
  for(const n of it.heap){const fl=Object.entries(n.f).map(([k,c])=>{const v=c.val;const t=c.type;let s;
      if(v&&v.dims)s='['+v.data.map(cellStr).join(',')+']';else s=cellStr(v);
      const isp=t.k==='POINTER';return `<tr><td class="l">${k}</td><td class="l ${isp?'ptr':''}">${esc(s)}</td></tr>`;}).join('');
    const who=refs.get(n.id);h+=`<div class="node${who?' held':''}"><b>#${n.id} ${esc(n.type)}</b>${who?`<span class="own">◀ ${who.map(esc).join(', ')}</span>`:''}<table>${fl}</table></div>`;}
  return h+'</div><p class="muted" style="margin:6px 0 0">Οι κόμβοι με πράσινο περίγραμμα δείχνονται από κάποια μεταβλητή· οι υπόλοιποι έχουν «χαθεί» (δεν τους δείχνει κανείς).</p></div>';}
function snapshot(){const s={};if(!it)return s;it.frames.forEach((f,fi)=>{for(const [n,c] of f.vars){const v=c.val;const key=fi+':'+n;
  if(v&&v.dims){v.data.forEach((x,i)=>s[key+'#'+i]=cellStr(x));}else s[key]=cellStr(v);}});return s;}
function renderVars(){const el=$('#pVar');if(!it||!it.frames.length){el.innerHTML='<p class="muted">Ξεκίνα την εκτέλεση ή πάτα «Βήμα» για να δεις τις μεταβλητές.</p>';return;}
  let h='';if(it.consts.size)h+=`<div class="frame"><h4>Σταθερές</h4><table><tr>${[...it.consts].map(([k,v])=>`<th>${k}</th>`).join('')}</tr><tr>${[...it.consts].map(([k,v])=>`<td>${fmtVal(v)}</td>`).join('')}</tr></table></div>`;
  for(let fi=it.frames.length-1;fi>=0;fi--){const f=it.frames[fi];
    h+=`<div class="frame"><h4>${fi===it.frames.length-1?'▶ ':''}${esc(f.name)} <span>γραμμή ${f.line||'—'}</span></h4><table><tr><th class="l">Όνομα</th><th class="l">Τύπος</th><th class="l">Τιμή</th></tr>`;
    for(const [n,c] of f.vars){const v=c.val,t=typeName(c.type);
      const key=fi+':'+n;h+=`<tr><td class="l">${n}</td><td class="l">${t}</td><td class="l ${!(v&&v.dims)&&prevSnap[key]!==undefined&&prevSnap[key]!==cellStr(v)?'chg':''}">${v&&v.dims?arrHtml(v,key):cellStr(v)}</td></tr>`;}
    h+='</table></div>';}
  h+=heapHtml();el.innerHTML=h;prevSnap=snapshot();}
function recordTrace(line){if(!it||trace.length>=1500)return;const f=it.frames[it.frames.length-1];const row={n:trace.length+1,line,fn:f.name,v:{}};
  for(const [n,c] of f.vars){const v=c.val;if(v&&v.dims)row.v[n]='['+v.data.map(cellStr).join(',')+']';else row.v[n]=cellStr(v);if(!traceCols.includes(n))traceCols.push(n);}trace.push(row);}
function renderTrace(){const el=$('#pTr');if(!trace.length){el.innerHTML='<p class="muted">Το ίχνος γεμίζει καθώς εκτελείται ο αλγόριθμος: μία γραμμή ανά εντολή, με τις τιμές των μεταβλητών <b>πριν</b> εκτελεστεί η εντολή της γραμμής.</p>';return;}
  const rows=trace.slice(-300);let h=`<p class="muted">${trace.length>=1500?'Καταγράφηκαν τα πρώτα 1500 βήματα · ':''}Εμφανίζονται τα τελευταία ${rows.length} βήματα.</p><table><tr><th>#</th><th>Γρ.</th><th class="l">Υποπρ.</th>${traceCols.map(c=>`<th>${c}</th>`).join('')}</tr>`;
  let prev={};for(const r of rows){h+=`<tr><td>${r.n}</td><td>${r.line}</td><td class="l">${esc(r.fn)}</td>${traceCols.map(c=>{const v=r.v[c];const ch=prev[c]!==undefined&&prev[c]!==v;return `<td class="${ch?'chg':''}">${v===undefined?'':esc(v)}</td>`;}).join('')}</tr>`;prev=r.v;}
  el.innerHTML=h+'</table>';}

// ---- λεξικό ----
function renderDict(){const q=norm($('#dq').value.trim()).toLowerCase(),qq=$('#dq').value.trim().toLowerCase();
  const list=DICT.filter(d=>!qq||norm(d.t).toLowerCase().includes(q)||d.t.toLowerCase().includes(qq)||norm(d.d).toLowerCase().includes(q)||d.c.toLowerCase().includes(qq));
  let cat='',h='';for(const d of list){h+=`<div class="card"><span class="cat">${esc(d.c)}</span><h3>${esc(d.t)}</h3><div>${esc(d.d)}</div>`+
    (d.s?`<pre class="code">${esc(d.s)}</pre>`:'')+(d.e?`<div class="muted">Παράδειγμα:</div><pre class="code">${esc(d.e)}</pre>`:'')+
    (d.cc?`<div class="muted">Σε C: <code>${esc(d.cc)}</code></div>`:'')+(d.err?`<div class="er">⚠ ${esc(d.err)}</div>`:'')+
    (d.e?`<div style="margin-top:6px"><button data-ins="${DICT.indexOf(d)}">Εισαγωγή του παραδείγματος στον κώδικα</button></div>`:'')+'</div>';}
  $('#dlist').innerHTML=h||'<p class="muted">Δεν βρέθηκε όρος.</p>';
  $$('[data-ins]').forEach(b=>b.onclick=()=>{const t=DICT[+b.dataset.ins].e+'\n';const p=src.selectionStart;src.setRangeText(t,p,p,'end');src.focus();src.dispatchEvent(new Event('input'));});}
$('#dq').addEventListener('input',renderDict);

// ---- C ----
function renderC(){const ok=prog&&!diags.some(d=>d.sev==='error');$('#ccode').textContent=ok?toC(prog):'/* Διόρθωσε πρώτα τα λάθη του ψευδοκώδικα (tab «Προβλήματα») για να δημιουργηθεί ο κώδικας C. */';}
$('#bCopy').onclick=()=>{navigator.clipboard&&navigator.clipboard.writeText($('#ccode').textContent);$('#bCopy').textContent='Αντιγράφηκε ✔';setTimeout(()=>$('#bCopy').textContent='Αντιγραφή',1200);};

// ---- παραδείγματα ----
for(const k of Object.keys(EXAMPLES)){const o=document.createElement('option');o.value=k;o.textContent=k;$('#ex').appendChild(o);}
$('#ex').onchange=e=>{const k=e.target.value;if(!k)return;resetRun();src.value=EXAMPLES[k].code;$('#preIn').value=EXAMPLES[k].input||'';bps.clear();con.textContent='';errLine=0;
  compile();renderProblems();renderGutter();renderC();renderVars();renderTrace();setBtns();showTab('pCon');$('#status').textContent='Φορτώθηκε: '+k;e.target.value='';};
src.value=EXAMPLES[Object.keys(EXAMPLES)[0]].code;$('#preIn').value=EXAMPLES[Object.keys(EXAMPLES)[0]].input||'';
compile();renderProblems();renderGutter();renderC();renderVars();renderTrace();setBtns();

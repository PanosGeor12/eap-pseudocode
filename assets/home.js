// Ζωντανό παράδειγμα της αρχικής: η ίδια μηχανή με το IDE (assets/core.js).
{
const $=s=>document.querySelector(s),ps=$('#ps'),pv=$('#pv'),cv=$('#cv'),note=$('#cnote'),noteText=note.textContent;
const esc=s=>s.replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));
const KP=/^(ΑΛΓΟΡΙΘΜΟΣ|ΣΤΑΘΕΡΕΣ|ΔΕΔΟΜΕΝΑ|ΤΥΠΟΙ|ΑΡΧΗ|ΤΕΛΟΣ|ΕΑΝ|ΤΟΤΕ|ΑΛΛΙΩΣ|ΓΙΑ|ΕΩΣ|ΜΕ|ΒΗΜΑ|ΕΠΑΝΑΛΑΒΕ|ΕΝΟΣΩ|ΜΕΧΡΙ|ΔΙΑΒΑΣΕ|ΤΥΠΩΣΕ|ΣΥΝΑΡΤΗΣΗ|ΔΙΑΔΙΚΑΣΙΑ|ΔΙΕΠΑΦΗ|ΕΙΣΟΔΟΣ|ΕΞΟΔΟΣ|ΥΠΟΛΟΓΙΣΕ|ΣΥΝΑΡΤΗΣΗΣ|ΔΙΑΔΙΚΑΣΙΑΣ)$/,TP=/^(INTEGER|REAL|CHAR|BOOLEAN|STRING|ARRAY|OF|POINTER|EOLN|AND|OR|NOT|DIV|MOD|TRUE|FALSE|NIL)$/;
const KC=/^(if|else|for|while|do|return|include|define|struct)$/,TC=/^(int|float|char|void|static)$/;
const RE=/(\/\*.*?(?:\*\/|$)|\/\/.*)|("[^"]*"?)|([A-Za-z_Α-Ωα-ωΆ-ώ][\wΑ-Ωα-ωΆ-ώ]*)|(\d+(?:\.\d+)?)/g;
const paint=(l,K,T)=>{let o='',p=0;for(const m of l.matchAll(RE)){o+=esc(l.slice(p,m.index));p=m.index+m[0].length;const c=m[1]?'c':m[2]?'s':m[4]?'n':K.test(m[3])?'k':T.test(m[3])?'t':'';o+=c?`<span class="${c}">${esc(m[0])}</span>`:esc(m[0]);}return o+esc(l.slice(p));};
const show=(el,lines,K,T)=>{el.innerHTML=lines.map(l=>`<span class="l">${paint(l,K,T)}</span>`).join('');};
const build=t=>{const d=[],p=parse(lex(t,d),d);if(!d.some(x=>x.sev==='error'))check(p,d);return {p,err:d.find(x=>x.sev==='error')};};
const MARK=/ *\/\*@(\d+)\*\//g;
let map=new Map(),prog=null,shown=0;

function update(){
  const src=ps.value,lines=src.split('\n');show(pv,lines,KP,TP);shown=0;
  const {p,err}=build(src);prog=err?null:p;cv.style.opacity=err?.45:1;
  if(err){note.textContent='γρ. '+err.line+': '+err.msg;note.style.color='var(--er)';map=new Map();return;}
  note.textContent=noteText;note.style.color='';
  // κάθε γραμμή παίρνει ένα κρυφό σχόλιο με τον αριθμό της· τα σχόλια περνούν στη C, άρα δείχνουν ποια γραμμή έγινε ποια
  let out=toC(p).trimEnd().split('\n');map=new Map();
  if(!/\/\*[^*]*\n/.test(src)){const m=build(lines.map((l,i)=>l.includes('//')?l:l+' /*@'+(i+1)+'*/').join('\n'));
    if(!m.err){let k=0;for(const l of toC(m.p).trimEnd().split('\n')){const ids=[...l.matchAll(MARK)].map(x=>+x[1]),clean=l.replace(MARK,'').trimEnd();
      if(ids.length&&!clean.trim())continue;while(k<out.length&&out[k].trimEnd()!==clean)k++;for(const i of ids)map.set(i,k+1);k++;}}}
  show(cv,out,KC,TC);}
const mark=n=>{if(n===shown)return;shown=n;for(const e of document.querySelectorAll('.l.on'))e.classList.remove('on');const c=map.get(n);if(!c)return;
  const a=pv.children[n-1],b=cv.children[c-1];if(a)a.classList.add('on');if(b){b.classList.add('on');const x=$('#cbox'),y=b.offsetTop;if(y<x.scrollTop||y>x.scrollTop+x.clientHeight-40)x.scrollTop=y-60;}};
const caret=()=>mark(ps.value.slice(0,ps.selectionStart).split('\n').length);

// μία διαδρομή στις γραμμές για να φανεί η αντιστοίχιση· σταματά μόλις αγγίξει κάποιος το παράδειγμα
let tour=null;const stop=()=>{clearInterval(tour);tour=null;};
ps.addEventListener('input',()=>{stop();update();caret();});
for(const e of ['keyup','click','focus'])ps.addEventListener(e,()=>{stop();caret();});
ps.addEventListener('pointermove',e=>{if(e.pointerType!=='mouse')return;stop();mark(Math.floor((e.clientY-ps.getBoundingClientRect().top)/22)+1);});
cv.addEventListener('pointermove',e=>{const l=e.target.closest('.l');if(!l)return;const k=[...cv.children].indexOf(l)+1;for(const [a,b] of map)if(b===k){stop();mark(a);return;}});
ps.addEventListener('scroll',()=>{ps.scrollTop=0;ps.scrollLeft=0;});

$('#rf').addEventListener('submit',e=>{e.preventDefault();stop();const o=$('#ro');o.className='out';
  if(!prog){o.className='out bad';o.textContent='Διόρθωσε πρώτα το λάθος στον ψευδοκώδικα.';return;}
  const vals=$('#ri').value.split(/\s+/).filter(Boolean),it=new Interp(prog),g=it.main();it.maxSteps=200000;let w;
  try{for(;;){const r=g.next(w);w=undefined;if(r.done)break;if(r.value.ev==='need'){if(!vals.length){o.className='out bad';o.textContent='Το πρόγραμμα περιμένει κι άλλη τιμή για «'+r.value.name+'». Πρόσθεσέ την στο πεδίο.';return;}w=vals.shift();}}
    o.textContent=it.out.trim()||'Τελείωσε χωρίς να τυπώσει κάτι.';}
  catch(x){o.className='out bad';o.textContent=(x.line?'γρ. '+x.line+': ':'')+x.message;}});

// το κουμπί του hero παίρνει μαζί του ό,τι έγραψες στο παράδειγμα
const first=ps.value;$('.go').addEventListener('click',e=>{if(ps.value===first)return;const b=btoa(String.fromCharCode(...new TextEncoder().encode(ps.value))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=/g,'');e.currentTarget.href='ide/#p='+b;});

update();
if(!matchMedia('(prefers-reduced-motion: reduce)').matches&&map.size){const seq=[...map.keys()].sort((a,b)=>a-b);let i=0;tour=setInterval(()=>{if(i>=seq.length){stop();mark(9);return;}mark(seq[i++]);},620);}else mark(9);
}

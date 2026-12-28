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

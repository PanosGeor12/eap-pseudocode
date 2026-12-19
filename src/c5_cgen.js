// ===== Μετάφραση σε C (όπως στον «Οδηγό C – Μετατροπή ψευδοκώδικα σε C») =====
function toC(prog){
  const consts=new Map(prog.consts.map(c=>[c.name,c]));
  const gv=new Map();for(const d of prog.vars)for(const n of d.names)gv.set(n.name,d.type);
  const subs=new Map(prog.subs.map(s=>[s.name,s]));
  const recs=new Map((prog.types||[]).map(t=>[t.name,t]));
  const ctype=t=>t.k==='POINTER'?(t.to.k==='REC'?'struct '+t.to.name+' *':ctype(t.to)+' *'):t.k==='LIST'?'struct '+t.of+' *':({INTEGER:'int',REAL:'float',CHAR:'char',BOOLEAN:'int',STRING:'char'}[t.k]||'int');
  const ptype=e=>{switch(e.k){case 'var':{const t=scope.get(e.name);return t?(t.k==='ARRAY'&&e.idx.length?t.of:t):null;}
    case 'deref':{const b=ptype(e.base);return b&&b.k==='POINTER'?b.to:null;}
    case 'field':{const b=ptype(e.base);if(!b||b.k!=='POINTER'||b.to.k!=='REC')return null;const r=recs.get(b.to.name);const f=r&&r.fields.find(x=>x.name===e.field);if(!f)return null;return f.type.k==='ARRAY'&&e.idx.length?f.type.of:f.type;}}return null;};
  const ex=(e)=>{switch(e.k){case 'num':return e.isReal||!Number.isInteger(e.v)?String(e.v):String(e.v);case 'str':return JSON.stringify(e.v);case 'bool':return e.v?'1':'0';case 'eoln':return '"\\n"';case 'nil':return 'NULL';}return '';};
  let scope,derefs,curSub;
  const kindOf=(e)=>{ // 'int'|'float'|'str'|'char'
    if(e.k==='field'||e.k==='deref'){const t=ptype(e);return t?(t.k==='REAL'?'float':t.k==='CHAR'?'char':t.k==='STRING'?'str':'int'):'int';}
    switch(e.k){case 'num':return e.isReal?'float':'int';case 'str':return e.v.length===1?'char':'str';case 'eoln':return 'str';case 'bool':return 'int';
      case 'var':{const t=scope.get(e.name);if(t){const b=t.k==='ARRAY'?t.of:t;return b.k==='REAL'?'float':b.k==='CHAR'?'char':b.k==='STRING'?(t.k==='ARRAY'?'str':'str'):'int';}
        const c=consts.get(e.name);return c?kindOf(c.expr):'int';}
      case 'call':{const f=subs.get(e.name);return f&&f.rtype.k==='REAL'?'float':'int';}
      case 'un':return e.op==='NOT'?'int':kindOf(e.e);
      case 'bin':{if(['=','<>','<','<=','>','>=','AND','OR'].includes(e.op))return 'int';if(e.op==='/')return 'float';
        return kindOf(e.l)==='float'||kindOf(e.r)==='float'?'float':'int';}}return 'int';};
  const E=(e,top)=>{switch(e.k){
    case 'num':case 'str':case 'bool':case 'eoln':case 'nil':return ex(e);
    case 'deref':return '(*'+E(e.base)+')';
    case 'field':return E(e.base)+'->'+e.field+e.idx.map(i=>'['+E(i)+']').join('');
    case 'var':{let n=e.name;if(e.idx.length)n+=e.idx.map(i=>'['+E(i)+']').join('');return derefs.has(e.name)&&!e.idx.length?'(*'+n+')':n;}
    case 'call':{const f=subs.get(e.name);return e.name+'('+e.args.map(a=>E(a)).join(', ')+')';}
    case 'un':return e.op==='NOT'?'!('+E(e.e)+')':'-('+E(e.e)+')';
    case 'bin':{const m={'AND':'&&','OR':'||','=':'==','<>':'!=','DIV':'/','MOD':'%'};const op=m[e.op]||e.op;
      if(e.op==='/')return '((float)('+E(e.l)+')/('+E(e.r)+'))';
      if(e.op==='DIV')return '('+E(e.l)+' / '+E(e.r)+')';
      return '('+E(e.l)+' '+op+' '+E(e.r)+')';}}return '';};
  const fmt=k=>({int:'%d',float:'%f',char:'%c',str:'%s'}[k]);
  const ind=n=>'    '.repeat(n);
  function stmts(list,n){return list.map(s=>st(s,n)).join('');}
  function st(s,n){const I=ind(n);switch(s.k){
    case 'newnode':{const t=ptype(s.target);const tn=t&&t.k==='POINTER'&&t.to.k==='REC'?t.to.name:'?';return `${I}${E(s.target)} = (struct ${tn} *)malloc(sizeof(struct ${tn}));\n${I}if (${E(s.target)} == NULL) { printf("Δεν υπάρχει διαθέσιμη μνήμη\\n"); exit(1); }\n`;}
    case 'assign':{const tn=s.target.name;
      if(s.isRet||(curSub&&curSub.kind==='F'&&tn===curSub.name))return `${I}_res = ${E(s.expr)};\n`;
      const t=scope.get(tn);
      if(t&&(t.k==='STRING'||(t.k==='ARRAY'&&t.of.k==='STRING'))&&s.expr.k==='str')return `${I}strcpy(${E(s.target)}, ${E(s.expr)});\n`;
      return `${I}${E(s.target)} = ${E(s.expr)};\n`;}
    case 'read':return s.targets.map(t=>{const k=kindOf(t);const bt=scope.get(t.name);
      const isStr=bt&&(bt.k==='STRING');const ref=derefs.has(t.name)&&!t.idx.length?t.name:(isStr?E(t):'&'+E(t));
      return `${I}scanf("${k==='char'?' %c':fmt(k)}", ${ref});\n`;}).join('');
    case 'print':{let f='',a=[];for(const x of s.args){
      if(x.k==='eoln'){f+='\\n';continue;}
      if(x.k==='str'){f+=x.v.replace(/\\/g,'\\\\').replace(/"/g,'\\"').replace(/%/g,'%%');continue;}
      const k=kindOf(x);f+=fmt(k);a.push(E(x));}
      return `${I}printf("${f}"${a.length?', '+a.join(', '):''});\n`;}
    case 'if':return `${I}if (${E(s.cond)}) {\n${stmts(s.then,n+1)}${I}}`+(s.else?` else {\n${stmts(s.else,n+1)}${I}}`:'')+'\n';
    case 'while':return `${I}while (${E(s.cond)}) {\n${stmts(s.body,n+1)}${I}}\n`;
    case 'repeat':return `${I}do {\n${stmts(s.body,n+1)}${I}} while (!(${E(s.cond)}));  /* ΜΕΧΡΙ: η συνθήκη στη C είναι αντίστροφη */\n`;
    case 'for':{const step=s.step?E(s.step):'1';const neg=s.step&&((s.step.k==='un'&&s.step.op==='-')||(s.step.k==='num'&&s.step.v<0));
      const v=s.v;return `${I}for (${v} = ${E(s.from)}; ${v} ${neg?'>=':'<='} ${E(s.to)}; ${v} += ${step}) {\n${stmts(s.body,n+1)}${I}}\n`;}
    case 'pcall':{const f=subs.get(s.name);return `${I}${s.name}(${s.args.map((a,i)=>{const r=f&&f.params[i]&&f.params[i].ref;const t=a.e.k==='var'&&scope.get(a.e.name);
        const isArr=t&&t.k==='ARRAY';return (r&&!isArr&&!derefs.has(a.e.name))?'&'+E(a.e):(r&&derefs.has(a.e.name)&&!a.e.idx.length?a.e.name:E(a.e));}).join(', ')});\n`;}
  }return '';}
  const dimStr=t=>t.dims.map(([lo,hi])=>'['+E(hi)+'+1]').join('');
  const decl=(name,t,prefix='')=>{if(t.k==='ARRAY'){const b=t.of;return `${ctype(b)} ${name}${dimStr(t)}${b.k==='STRING'?'[64]':''}`;}
    return t.k==='STRING'?`char ${name}[64]`:`${ctype(t)} ${name}`;};
  let out='#include <stdio.h>\n#include <stdlib.h>\n#include <string.h>\n\n/* Οι πίνακες δηλώνονται με μέγεθος +1: έτσι οι δείκτες 1..N του ψευδοκώδικα\n   χρησιμοποιούνται αυτούσιοι (η θέση 0 μένει αχρησιμοποίητη). */\n\n';
  for(const c of prog.consts)out+=`#define ${c.name} ${E(c.expr)}\n`;
  if(prog.consts.length)out+='\n';
  scope=new Map(gv);derefs=new Set();curSub=null;
  if(recs.size){out+='/* Τύποι κόμβων (ενότητα ΤΥΠΟΙ) */\n';
    for(const t of recs.values())out+=`struct ${t.name};\n`;
    for(const t of recs.values()){out+=`struct ${t.name} {\n`;for(const f of t.fields)out+=ind(1)+decl(f.name,f.type)+';\n';out+='};\n\n';}}
  const gdecl=prog.vars.map(d=>d.names.map(nm=>decl(nm.name,d.type)+';').join(' ')).join('\n');
  // προτυπα + υποπρογράμματα
  const proto=[],bodies=[];
  for(const sb of prog.subs){
    scope=new Map(gv);derefs=new Set();curSub=sb;
    const params=sb.params.map(p=>{const t=sb.inT[p.name]||sb.outT[p.name]||{k:'INTEGER'};scope.set(p.name,t);
      if(t.k==='ARRAY')return decl(p.name,t);if(p.ref){derefs.add(p.name);return ctype(t)+' *'+p.name;}return decl(p.name,t);});
    for(const d of sb.vars)for(const nm of d.names)scope.set(nm.name,d.type);
    const ret=sb.kind==='F'?ctype(sb.rtype):'void';
    const head=`${ret} ${sb.name}(${params.join(', ')||'void'})`;proto.push(head+';');
    let b=head+'\n{\n';for(const d of sb.vars)for(const nm of d.names)b+=ind(1)+decl(nm.name,d.type)+';\n';
    if(sb.kind==='F')b+=ind(1)+ctype(sb.rtype)+' _res;  /* η τιμή που επιστρέφει η συνάρτηση */\n';
    b+=stmts(sb.body,1);if(sb.kind==='F')b+=ind(1)+'return _res;\n';b+='}\n';bodies.push(b);}
  if(gdecl)out+=gdecl+'\n\n';
  if(proto.length)out+=proto.join('\n')+'\n\n';
  scope=new Map(gv);derefs=new Set();curSub=null;
  out+='int main(void)\n{\n'+ind(1)+'system("chcp 1253"); /* ορθή εμφάνιση ελληνικών στο παράθυρο εξόδου */\n'+stmts(prog.body,1)+ind(1)+'system("PAUSE");\n'+ind(1)+'return 0;\n}\n';
  if(bodies.length)out+='\n'+bodies.join('\n');
  const TR={Α:'A',Β:'B',Γ:'G',Δ:'D',Ε:'E',Ζ:'Z',Η:'H',Θ:'TH',Ι:'I',Κ:'K',Λ:'L',Μ:'M',Ν:'N',Ξ:'X',Ο:'O',Π:'PI',Ρ:'R',Σ:'S',Τ:'T',Υ:'Y',Φ:'F',Χ:'CH',Ψ:'PS',Ω:'W'};
  out=out.replace(/"(?:\\.|[^"\\])*"|\/\*[\s\S]*?\*\/|[^"\/]+|\//g,m=>(m[0]==='"'||m.startsWith('/*'))?m:m.replace(/[Α-Ω]/g,c=>TR[c]||c));
  return out;
}

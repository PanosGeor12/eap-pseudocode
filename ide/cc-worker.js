// Μεταγλωττιστής C μέσα στον περιηγητή: Clang + LLD σε WebAssembly (@yowasp/clang, άδεια ISC).
// Μήνυμα εισόδου: {id, code}. Απαντήσεις: {id, progress:[έγιναν, σύνολο]} και στο τέλος {id, wasm | null, log, fail}.
const VER='22.0.0-git20695-13';
const SHIM=`#include <stdio.h>
#include <stdlib.h>
__attribute__((constructor)) static void ide_init(void) { setvbuf(stdout, NULL, _IONBF, 0); }
int system(const char *c) { (void)c; return 0; }
int getch(void) { return getchar(); }
int getche(void) { return getchar(); }
int _getch(void) { return getchar(); }
int _getche(void) { return getchar(); }
typedef struct { const char *f; unsigned l, c; } loc;
__attribute__((import_module("ide"), import_name("trap"))) void ide_trap(int kind, unsigned line, long v);
#define T(name, args, kind, val) _Noreturn void __ubsan_handle_##name##_abort args { ide_trap(kind, d->l, val); abort(); }
T(out_of_bounds, (loc *d, unsigned long v), 1, (long)v)
T(divrem_overflow, (loc *d, unsigned long a, unsigned long b), 2, 0)
T(type_mismatch_v1, (loc *d, unsigned long p), 3, 0)
`;
const HDR={'ide.h':'int system(const char *);\n',
  'conio.h':'#pragma once\nint getch(void);\nint getche(void);\nint _getch(void);\nint _getche(void);\n',
  'windows.h':'#pragma once\n#define SetConsoleOutputCP(x) ((void)0)\n#define SetConsoleCP(x) ((void)0)\n#define Sleep(x) ((void)0)\n'};
const ARGS=['clang','-std=gnu17','-O1','-Wall','-Wno-main-return-type','-Wno-error=implicit-int','-Wno-error=implicit-function-declaration','-Wno-error=int-conversion','-Wno-error=return-mismatch','-Wno-error=return-type','-Wno-error=incompatible-pointer-types',
  '-fsanitize=bounds,integer-divide-by-zero,null','-fno-sanitize-recover=all','-isystem','.','-include','ide.h','-Wl,-z,stack-size=8388608','main.c','ide_shim.c','-o','a.wasm'];

// Εφεδρική πηγή: το ίδιο πακέτο ως .tgz από το μητρώο του npm.
async function fromRegistry(progress){
  const r=await fetch(`https://registry.npmjs.org/@yowasp/clang/-/clang-${VER}.tgz`);if(!r.ok)throw Error('HTTP '+r.status);
  let got=0;const count=new TransformStream({transform(c,k){got+=c.length;progress(got,27e6);k.enqueue(c);}});
  const tar=new Uint8Array(await new Response(r.body.pipeThrough(count).pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  const files={},td=new TextDecoder();
  for(let p=0;p+512<=tar.length&&tar[p];){const str=(o,n)=>td.decode(tar.subarray(p+o,p+o+n)).replace(/\0.*$/s,'');
    const size=parseInt(str(124,12),8)||0;files[str(0,100).split('/').pop()]=tar.subarray(p+512,p+512+size);p+=512+Math.ceil(size/512)*512;}
  const base='https://toolchain.invalid/',net=self.fetch.bind(self);
  self.fetch=(u,o)=>{const s=String(u&&u.url||u);if(!s.startsWith(base))return net(u,o);const f=files[s.slice(base.length)];
    return Promise.resolve(f?new Response(f,{headers:{'content-type':s.endsWith('.wasm')?'application/wasm':'application/octet-stream','content-length':String(f.length)}}):new Response('',{status:404}));};
  const js=td.decode(files['bundle.js']).replaceAll('import.meta.url',JSON.stringify(base));
  return import(URL.createObjectURL(new Blob([js],{type:'text/javascript'})));}
const SOURCES=[()=>import(`https://cdn.jsdelivr.net/npm/@yowasp/clang@${VER}/gen/bundle.js`),()=>import(`https://unpkg.com/@yowasp/clang@${VER}/gen/bundle.js`),fromRegistry];

let tool=null;
async function compile(run,code,extra,progress){
  const td=new TextDecoder();let log='';
  try{const out=await run([...ARGS,...extra],{'main.c':code,'ide_shim.c':SHIM,...HDR},{stdout:null,stderr:b=>{if(b)log+=td.decode(b,{stream:true});},
      fetchProgress:({totalLength:t,doneLength:d})=>progress(d,t)});
    return {wasm:out['a.wasm'],log};}
  catch(e){if(e&&e.code!==undefined&&e.files!==undefined)return {wasm:null,log};throw e;}}
self.onmessage=async({data:{id,code}})=>{
  code=code.replace(/\bvoid(\s+main\s*\()/,'int $1'); // το «void main» των παλιών παραδειγμάτων· ίδιο μήκος, ίδιες στήλες
  const progress=(d,t)=>self.postMessage({id,progress:[d,t]});
  const go=async run=>{let r=await compile(run,code,[],progress);
    // όνομα συνάρτησης που υπάρχει ήδη στη βιβλιοθήκη (π.χ. read): δούλεψε με άλλο εσωτερικό όνομα
    const clash=[...new Set([...r.log.matchAll(/function signature mismatch: (\w+)/g)].map(m=>m[1]))].filter(n=>n!=='main'&&new RegExp('\\b'+n+'\\s*\\([^;{}]*\\)\\s*\\{').test(code));
    if(clash.length)r=await compile(run,code,clash.map(n=>`-D${n}=${n}_user`),progress);
    // συνάρτηση της βιβλιοθήκης χωρίς το #include της: κράτα την προειδοποίηση, αλλά σύνδεσε με τη σωστή δήλωση
    if(r.wasm&&/call to undeclared (library )?function/.test(r.log)){const q=await compile(run,code,['stdio.h','stdlib.h','string.h','math.h','ctype.h','time.h'].flatMap(h=>['-include',h]),progress);if(q.wasm)r.wasm=q.wasm;}
    return r;};
  let last;
  if(tool){try{self.postMessage({id,...await go(tool)});}catch(e){self.postMessage({id,wasm:null,log:'',fail:String(e&&e.message||e)});}return;}
  for(const src of SOURCES){try{const m=await src(progress);const r=await go(m.runClang);tool=m.runClang;self.postMessage({id,...r});return;}catch(e){last=e;}}
  self.postMessage({id,wasm:null,log:'',fail:String(last&&last.message||last),net:true});};

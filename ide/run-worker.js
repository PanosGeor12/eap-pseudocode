// Εκτελεί το μεταγλωττισμένο πρόγραμμα C (WebAssembly, WASI).
// Όταν το πρόγραμμα ζητά είσοδο που δεν έχει δοθεί, σταματά και ζητά γραμμή· μετά ξανατρέχει από την αρχή
// με όλη την είσοδο, χωρίς να ξαναστείλει όση έξοδο έχει ήδη εμφανιστεί.
let mod=null,stdin=new Uint8Array(0),eof=false,sent=0;const LIMIT=1<<20;const T0=BigInt(Date.now())*1000000n;
class Need{} class Exit{constructor(c){this.code=c;}} class Trap{constructor(k,l,v){this.kind=k;this.line=l;this.v=v;}} class TooMuch{}
function run(){
  let mem,pos=0,made=0,buf=[],size=0,last=performance.now(),rnd=1234567;
  const dv=()=>new DataView(mem.buffer),u8=()=>new Uint8Array(mem.buffer);
  const flush=()=>{if(size){const a=new Uint8Array(size);let o=0;for(const b of buf){a.set(b,o);o+=b.length;}buf=[];size=0;self.postMessage({out:a});}last=performance.now();};
  const emit=b=>{const skip=Math.min(b.length,Math.max(0,sent-made));made+=b.length;if(skip<b.length){const c=b.slice(skip);buf.push(c);size+=c.length;sent+=c.length;
      if(sent>LIMIT)throw new TooMuch();if(size>32768||performance.now()-last>60)flush();}};
  const io=(p,n,f)=>{let t=0;for(let i=0;i<n;i++){const d=dv(),a=d.getUint32(p+8*i,true),l=d.getUint32(p+8*i+4,true);const k=f(a,l);t+=k;if(k<l)break;}return t;};
  const zero2=(a,b)=>{dv().setUint32(a,0,true);dv().setUint32(b,0,true);return 0;};
  const wasi={
    fd_write(fd,p,n,r){dv().setUint32(r,io(p,n,(a,l)=>{emit(u8().slice(a,a+l));return l;}),true);return 0;},
    fd_read(fd,p,n,r){if(fd!==0)return 8;
      if(pos>=stdin.length&&!eof)throw new Need();
      dv().setUint32(r,io(p,n,(a,l)=>{const c=stdin.subarray(pos,pos+l);u8().set(c,a);pos+=c.length;return c.length;}),true);return 0;},
    fd_fdstat_get(fd,p){if(fd>2)return 8;const d=dv();for(let i=0;i<24;i+=8)d.setBigUint64(p+i,0n,true);d.setUint8(p,2);d.setBigUint64(p+8,0xffffffffn,true);return 0;},
    clock_time_get(id,pr,p){dv().setBigUint64(p,T0,true);return 0;},
    random_get(p,n){const m=u8();for(let i=0;i<n;i++){rnd=(rnd*1103515245+12345)&0x7fffffff;m[p+i]=rnd>>16;}return 0;},
    args_sizes_get:zero2,environ_sizes_get:zero2,args_get:()=>0,environ_get:()=>0,
    proc_exit(c){throw new Exit(c);}};
  const imports={ide:{trap(k,l,v){throw new Trap(k,l,Number(v));}}};
  for(const i of WebAssembly.Module.imports(mod))if(i.module!=='ide')(imports[i.module]=imports[i.module]||{})[i.name]=wasi[i.name]||(()=>8);
  let end={done:0};
  try{const inst=new WebAssembly.Instance(mod,imports);mem=inst.exports.memory;inst.exports._start();}
  catch(e){end=e instanceof Need?{need:true}:e instanceof Exit?{done:e.code}:e instanceof Trap?{trap:e.kind,line:e.line,v:e.v}:e instanceof TooMuch?{much:true}
    :{trap:/stack|recursion/i.test(e.message)?5:/bounds/i.test(e.message)?4:6,msg:e.message};}
  flush();self.postMessage(end);}
self.onmessage=async({data:d})=>{
  if(d.wasm)mod=await WebAssembly.compile(d.wasm);
  if(d.line!==undefined){const b=new TextEncoder().encode(d.line+'\n'),n=new Uint8Array(stdin.length+b.length);n.set(stdin);n.set(b,stdin.length);stdin=n;}
  if(d.eof)eof=true;
  run();};

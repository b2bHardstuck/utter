// The way round every router: a few public message relays, all used at once. Whatever one of them drops, another has already delivered. Only sealed packets of a duel ever pass through them.
const te=new TextEncoder(),td=new TextDecoder(),sub=()=>crypto.subtle;
const str=s=>{const b=typeof s==='string'?te.encode(s):s;return[b.length>>8,b.length&255,...b];};
const pkt=(h,...P)=>{let n=0;for(const p of P)n+=p.length;const N=n,L=[];do{let b=n&127;n>>=7;if(n)b|=128;L.push(b);}while(n);const u=new Uint8Array(1+L.length+N);u[0]=h;u.set(L,1);let o=1+L.length;for(const p of P){u.set(p,o);o+=p.length;}return u;};
// q: how much steady traffic it bears (0: only the odd message)
const RELAYS=()=>{const r=new URLSearchParams(location.search).get('relay');return r!==null?r.split(',').filter(Boolean).map(u=>({u,q:1})):[{u:'wss://broker.hivemq.com:8884/mqtt',q:1},{u:'wss://public.cloud.shiftr.io',q:1,n:'public',p:'public'},{u:'wss://broker.emqx.io:8084/mqtt',q:0}];};
class Line{
  constructor(R,o){this.R=R;this.o=o;this.q=o.q;this.up=false;this.k=0;this.dial();}
  dial(){clearTimeout(this.rt);if(this.R.end||this.w&&this.w.readyState<2)return;let w;try{w=this.w=new WebSocket(this.o.u,'mqtt');}catch{return this.again();}w.binaryType='arraybuffer';let B=new Uint8Array(0),gone=0;const g=setTimeout(()=>{if(!this.up)off();},9000),off=()=>{if(gone)return;gone=1;clearTimeout(g);clearInterval(this.pi);const u=this.up;if(this.w===w){this.up=false;this.w=null;}try{w.close();}catch{}if(u)this.R.on('down',this);this.again();};
    w.onopen=()=>{const W=this.R.will?.(),n=this.o.n;w.send(pkt(0x10,str('MQTT'),[4,2|(W?4:0)|(n?192:0),0,90],str('utter-'+Math.random().toString(36).slice(2,14)),W?str(W[0]):[],W?str(W[1]):[],n?str(n):[],n?str(this.o.p):[]));};
    w.onclose=w.onerror=off;
    w.onmessage=e=>{const a=new Uint8Array(e.data);if(B.length){const c=new Uint8Array(B.length+a.length);c.set(B);c.set(a,B.length);B=c;}else B=a;this.at=performance.now();
      for(;;){let i=1,l=0,k=0,b=128;while(i<B.length&&k<28&&b&128){b=B[i++];l|=(b&127)<<k;k+=7;}if(b&128||B.length<i+l){if(k>=28||l>262144)off();break;}const h=B[0]>>4,m=B.subarray(i,i+l);B=B.subarray(i+l);
        if(h===2){if(m[1]){off();return;}this.up=true;this.k=0;clearTimeout(g);for(const t of this.R.T.keys())this.sub(t);clearInterval(this.pi);this.pi=setInterval(()=>{if(performance.now()-this.at>75000)off();else if(w.readyState===1)w.send(pkt(0xC0));},25000);this.R.on('up',this);}
        else if(h===3){const n=m[0]<<8|m[1],t=td.decode(m.subarray(2,2+n)),q=B0(m,n);this.R.T.get(t)?.(q,this);}}};}
  again(){if(this.R.end)return;clearTimeout(this.rt);this.rt=setTimeout(()=>this.dial(),Math.min(20000,900*1.8**this.k++)+Math.random()*700);}
  sub(t){if(this.up)this.w.send(pkt(0x82,[0,1],str(t),[0]));}
  unsub(t){if(this.up)this.w.send(pkt(0xA2,[0,2],str(t)));}
  pub(t,b){if(!this.up||this.w.bufferedAmount>200000)return false;this.w.send(pkt(0x30,str(t),b));return true;}
}
const B0=(m,n)=>m.slice(2+n);
export class Relay{
  constructor(){this.T=new Map();this.F=new Set();this.L=[];}
  open(){if(this.L.length||this.end)return this;this.L=RELAYS().map(o=>new Line(this,o));addEventListener('online',()=>{for(const l of this.L){l.k=0;l.dial();}});return this;}
  on(t,l){for(const f of this.F)f(t,l);}
  get up(){return this.L.filter(l=>l.up).length;}
  listen(t,f){this.T.set(t,f);for(const l of this.L)l.sub(t);} leave(t){this.T.delete(t);for(const l of this.L)l.unsub(t);}
  pub(t,b,L=this.L){let n=0;for(const l of L)if(l.pub(t,b))n++;return n;}
}
// ---- sealing
const hex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');
export const hash=async s=>hex(await sub().digest('SHA-256',te.encode(s))).slice(0,24);
export const keyOf=async s=>sub().importKey('raw',await sub().digest('SHA-256',te.encode(s)),'AES-GCM',false,['encrypt','decrypt']);
export const seal=async(k,b)=>{const iv=crypto.getRandomValues(new Uint8Array(12)),c=new Uint8Array(await sub().encrypt({name:'AES-GCM',iv},k,typeof b==='string'?te.encode(b):b)),u=new Uint8Array(12+c.length);u.set(iv);u.set(c,12);return u;};
export const unseal=async(k,u)=>new Uint8Array(await sub().decrypt({name:'AES-GCM',iv:u.subarray(0,12)},k,u.subarray(12)));
const EC={name:'ECDH',namedCurve:'P-256'};
export class Purse{// a key pair for this visit, so that a challenge can only be read by the one it is for
  async make(){this.k=await sub().generateKey(EC,false,['deriveKey']);this.pub=btoa(String.fromCharCode(...new Uint8Array(await sub().exportKey('raw',this.k.publicKey))));this.M=new Map();return this;}
  with(p){if(!this.M.has(p))this.M.set(p,(async()=>sub().deriveKey({name:'ECDH',public:await sub().importKey('raw',Uint8Array.from(atob(p),c=>c.charCodeAt(0)),EC,false,[])},this.k.privateKey,{name:'AES-GCM',length:256},false,['encrypt','decrypt']))());return this.M.get(p);}
}
export {te,td};

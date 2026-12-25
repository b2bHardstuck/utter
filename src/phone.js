// A phone lying in a holder with a controller around it. The game stays the same; what changes is how much room there is, how strong the graphics are,
// and what a phone does by itself when nobody touches it: it dims, it turns, it keeps the sound off until the first tap.
const qs=new URLSearchParams(location.search);
export const PHONE=qs.has('phone')||matchMedia('(hover:none) and (pointer:coarse)').matches&&Math.min(screen.width,screen.height)<=620;
// a tablet has the room of a computer and the inside of a phone: same controller over the radio, same graphics
export const TOUCH=PHONE||matchMedia('(pointer:coarse)').matches&&navigator.maxTouchPoints>1||navigator.maxTouchPoints>1&&/Mac|iPad|Android/.test(navigator.userAgent);
// what a small screen does not show is not calculated: the time saved goes into sharpness
export const LIGHT={rt:.42,tr:.42,steps:72,at:3,spec:1,sh:2,vol:.18,dyn:130,den:.62,lod:9};
let wake=null;
export async function awake(on){try{if(on&&!wake&&document.visibilityState==='visible'){wake=await navigator.wakeLock?.request('screen');wake?.addEventListener?.('release',()=>{wake=null;});}else if(!on&&wake){const w=wake;wake=null;await w.release();}}catch{wake=null;}}
export function phone(G){const $=i=>document.getElementById(i);if(PHONE)document.body.classList.add('phone');
  const need=()=>G.playing&&!G.paused&&(TOUCH||G.pad?.on);setInterval(()=>awake(need()),2500);document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')awake(need());else if(TOUCH&&G.playing&&!G.paused&&!G.net)G.pause();});
  if(!TOUCH)return;/* the B button of some controllers is also the back button of the phone: in a duel it does not leave the page */const lock=()=>{if(G.playing&&!history.state?.utter)history.pushState({utter:1},'');};setInterval(lock,1500);addEventListener('popstate',()=>{if(G.playing)lock();});const turn=()=>{if(document.fullscreenElement)screen.orientation?.lock?.('landscape').catch(()=>{});};document.addEventListener('fullscreenchange',turn);
  const c=$('homeC'),say=()=>{const p=G.pad?.get?.(),s=G.audio?.c?.state!=='running';const t=G.pad?.no?'Controllers are blocked on this page. Open the game on its own website instead.':!p?'Play it with a controller. Pair one over Bluetooth, then press any button on it.':s?'Tap the screen once, so that sound and microphone can start.':'';if(c.textContent!==t)c.textContent=t;c.hidden=!t;};say();setInterval(say,600);}

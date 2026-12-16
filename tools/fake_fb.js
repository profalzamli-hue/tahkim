(function(){
const store = {}; const subs = [];
const snap = (path, data) => ({id:path.split('/').pop(), exists:data!==undefined, data:()=>data, metadata:{fromCache:false}});
const notify = () => subs.forEach(f => f());
function docRef(path){ return {path, get:async()=>snap(path, store[path]), set:async d=>{store[path]=JSON.parse(JSON.stringify(d)); notify();}, update:async d=>{ if(!store[path]) throw {code:'not-found'}; Object.assign(store[path],JSON.parse(JSON.stringify(d))); notify();}, delete:async()=>{delete store[path]; notify();}, onSnapshot:(cb)=>{const f=()=>cb(snap(path,store[path])); subs.push(f); setTimeout(f,0); return ()=>{}; } }; }
function collRef(name, filt){ const list=()=>Object.keys(store).filter(k=>k.startsWith(name+'/')&&k.split('/').length===2).map(k=>({id:k.split('/')[1],data:()=>store[k],exists:true})).filter(d=>!filt||d.data()[filt[0]]===filt[1]);
 return {doc:id=>docRef(name+'/'+id), where:(f,o,v)=>collRef(name,[f,v]), get:async()=>({docs:list(),metadata:{fromCache:false}}), onSnapshot:(cb)=>{const f=()=>cb({docs:list(),metadata:{fromCache:false}}); subs.push(f); setTimeout(f,0); return ()=>{};} }; }
window.__store = store;
const user = {uid:'u1', email:'profalzamli@gmail.com', emailVerified:true, displayName:'الزاملي', getIdToken:async()=>'t', reload:async()=>{}};
const authObj = {onAuthStateChanged:cb=>setTimeout(()=>cb(user),0), signOut:async()=>{}, languageCode:''};
window.firebase = {initializeApp(){}, auth:Object.assign(()=>authObj,{GoogleAuthProvider:function(){}}), firestore:()=>({doc:docRef, collection:n=>collRef(n)})};
})();

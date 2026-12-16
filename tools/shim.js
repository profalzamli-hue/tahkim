/* ===== طبقة Firebase: الدخول والموافقة وقاعدة البيانات (بديل claude.use) ===== */
(function(){
const CFG = {apiKey:"AIzaSyA7hkzTP0k4jYiJK_-XI8NqNFlACBjG5v0",authDomain:"tahkim-kku.firebaseapp.com",projectId:"tahkim-kku",storageBucket:"tahkim-kku.firebasestorage.app",messagingSenderId:"882986153023",appId:"1:882986153023:web:566e8912d3b59a1329b48a"};
const ADMIN_EMAIL = 'profalzamli@gmail.com', ADMIN_ROLE = 'محكم + مدير النظام';
firebase.initializeApp(CFG);
const auth = firebase.auth(), fsdb = firebase.firestore();
auth.languageCode = 'ar';
const TK = window.TK = {auth, fsdb, me:null, users:[], usersReady:false};
window.FIREBASE_MODE = true;
let resolveGate; const gateP = new Promise(r => resolveGate = r);

/* ---- واجهة البوابة ---- */
const css = document.createElement('style');
css.textContent = `#tkg{position:fixed;inset:0;z-index:99999;display:flex;align-items:center;justify-content:center;padding:16px;background:linear-gradient(160deg,#0B4A32,#126042 55%,#41926E);overflow:auto;font-family:inherit;direction:rtl}
#tkg .c{background:var(--card,#fff);color:var(--ink,#14211B);border-radius:18px;padding:26px 22px;width:100%;max-width:400px;box-shadow:0 20px 60px rgba(0,0,0,.35)}
#tkg h2{margin:0 0 4px;font-size:24px;color:var(--g900,#0B4A32)}#tkg p{margin:6px 0 14px;color:var(--muted,#56665E);font-size:15px;line-height:1.7}
#tkg .t{display:flex;gap:6px;margin:12px 0}#tkg .t button{flex:1;padding:10px;border:1px solid var(--rule,#DCE5E0);background:transparent;border-radius:10px;font:inherit;color:inherit;cursor:pointer}
#tkg .t button.on{background:#126042;color:#fff;border-color:#126042}
#tkg input{width:100%;box-sizing:border-box;padding:12px;margin:5px 0;border:1px solid var(--rule,#DCE5E0);border-radius:10px;font:inherit;background:var(--field,#fff);color:inherit}
#tkg .b{width:100%;padding:13px;margin-top:8px;border:0;border-radius:10px;font:inherit;font-weight:700;cursor:pointer;background:#D4500A;color:#fff}
#tkg .b.g{background:transparent;color:inherit;border:1px solid var(--rule,#DCE5E0);font-weight:600}
#tkg .l{background:none;border:0;color:#126042;font:inherit;cursor:pointer;padding:8px 0;text-decoration:underline}
#tkg .m{margin:8px 0;padding:10px 12px;border-radius:10px;font-size:14px;line-height:1.7}
#tkg .m.e{background:#FDE8E6;color:#B42318}#tkg .m.o{background:#E7F4EC;color:#0F5C3D}
#tkg .or{text-align:center;color:var(--muted,#56665E);margin:10px 0;font-size:13px}
.pbadge{background:#D4500A;color:#fff;border-radius:99px;padding:0 7px;margin-inline-start:6px;font-size:12px}`;
document.head.appendChild(css);
const gate = document.createElement('div'); gate.id = 'tkg'; document.body.appendChild(gate);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let mode = 'in', msg = null;
const AERR = {'auth/invalid-credential':'البريد أو كلمة المرور غير صحيحة.','auth/wrong-password':'كلمة المرور غير صحيحة.','auth/user-not-found':'لا يوجد حساب بهذا البريد.','auth/email-already-in-use':'هذا البريد مسجّل مسبقاً؛ ادخل بدل إنشاء حساب جديد.','auth/weak-password':'كلمة المرور ضعيفة؛ استخدم ٨ أحرف على الأقل.','auth/invalid-email':'البريد غير صحيح.','auth/too-many-requests':'محاولات كثيرة؛ انتظر قليلاً ثم أعد المحاولة.','auth/popup-closed-by-user':'أُغلقت نافذة Google قبل إتمام الدخول.','auth/network-request-failed':'تعذّر الاتصال بالإنترنت.','auth/missing-password':'أدخل كلمة المرور.'};
const errText = e => AERR[e && e.code] || ('تعذّرت العملية' + (e && e.code ? ' (' + e.code + ')' : '') + '.');
function card(html){ gate.innerHTML = '<div class="c">' + html + '</div>'; }
const mbox = () => msg ? `<div class="m ${msg.k}">${esc(msg.t)}</div>` : '';
function viewLogin(){
  const up = mode === 'up';
  card(`<h2>منصة تحكيم الخطط البحثية</h2><p>قسم العقيدة والمذاهب المعاصرة — جامعة الملك خالد</p>
  <div class="t"><button data-m="in" class="${up ? '' : 'on'}">دخول</button><button data-m="up" class="${up ? 'on' : ''}">حساب جديد</button></div>${mbox()}
  <form id="tkf">${up ? '<input id="tk-n" placeholder="الاسم الكامل" autocomplete="name" required>' : ''}
  <input id="tk-e" type="email" dir="ltr" placeholder="البريد الإلكتروني" autocomplete="email" required>
  <input id="tk-p" type="password" dir="ltr" placeholder="كلمة المرور" autocomplete="${up ? 'new-password' : 'current-password'}" required minlength="8">
  <button class="b" type="submit">${up ? 'إنشاء الحساب' : 'دخول'}</button></form>
  ${up ? '' : '<button class="l" id="tk-forgot" type="button">نسيت كلمة المرور؟</button>'}
  <div class="or">أو</div><button class="b g" id="tk-g" type="button">المتابعة بحساب Google</button>
  <p style="font-size:13px;margin:14px 0 0">الحسابات الجديدة تنتظر موافقة مشرف المنصة قبل أن ترى أي بيانات.</p>`);
  gate.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { mode = b.dataset.m; msg = null; viewLogin(); });
  gate.querySelector('#tkf').onsubmit = async ev => { ev.preventDefault(); msg = null;
    const e = gate.querySelector('#tk-e').value.trim(), p = gate.querySelector('#tk-p').value;
    try {
      if (up){ const n = gate.querySelector('#tk-n').value.trim(); if (!n){ msg = {k:'e', t:'أدخل اسمك.'}; return viewLogin(); }
        const cr = await auth.createUserWithEmailAndPassword(e, p); await cr.user.updateProfile({displayName:n}); await cr.user.sendEmailVerification(); }
      else await auth.signInWithEmailAndPassword(e, p);
    } catch(x){ msg = {k:'e', t:errText(x)}; viewLogin(); } };
  const fg = gate.querySelector('#tk-forgot'); if (fg) fg.onclick = async () => { const e = gate.querySelector('#tk-e').value.trim();
    if (!e){ msg = {k:'e', t:'اكتب بريدك في الخانة أولاً ثم اضغط «نسيت كلمة المرور».'}; return viewLogin(); }
    try { await auth.sendPasswordResetEmail(e); msg = {k:'o', t:'أُرسل رابط تغيير كلمة المرور إلى بريدك (راجع الرسائل غير المرغوبة أيضاً).'}; } catch(x){ msg = {k:'e', t:errText(x)}; } viewLogin(); };
  gate.querySelector('#tk-g').onclick = async () => { try { await auth.signInWithPopup(new firebase.auth.GoogleAuthProvider()); } catch(x){ msg = {k:'e', t:errText(x)}; viewLogin(); } };
}
function viewVerify(u){
  card(`<h2>تأكيد البريد</h2><p>أرسلنا رسالة تأكيد إلى <b dir="ltr">${esc(u.email)}</b>. افتحها واضغط الرابط، ثم ارجع هنا واضغط «تحققت».</p>${mbox()}
  <button class="b" id="tk-chk">تحققت</button><button class="b g" id="tk-re">أعد إرسال الرسالة</button><button class="l" id="tk-out">خروج</button>`);
  gate.querySelector('#tk-chk').onclick = async () => { await u.reload(); await u.getIdToken(true); if (auth.currentUser.emailVerified){ msg = null; onUser(auth.currentUser); } else { msg = {k:'e', t:'لم يتأكد البريد بعد.'}; viewVerify(u); } };
  gate.querySelector('#tk-re').onclick = async () => { try { await u.sendEmailVerification(); msg = {k:'o', t:'أُعيد إرسال الرسالة.'}; } catch(x){ msg = {k:'e', t:errText(x)}; } viewVerify(u); };
  gate.querySelector('#tk-out').onclick = () => auth.signOut();
}
function viewPending(u, st){
  const rej = st === 'rejected';
  card(`<h2>${rej ? 'تعذّر قبول الطلب' : 'طلبك بانتظار الموافقة'}</h2><p>${rej ? 'لم يُوافَق على طلب الانضمام لهذا الحساب. للاستفسار تواصل مع مشرف المنصة.' : 'سجّلنا طلبك بالحساب <b dir="ltr">' + esc(u.email) + '</b>. لا تظهر لك أي بيانات حتى يوافق مشرف المنصة ويحدد صفتك، وستُفتح المنصة هنا تلقائياً عند الموافقة.'}</p>
  <button class="l" id="tk-out">خروج</button>`);
  gate.querySelector('#tk-out').onclick = () => auth.signOut();
}
let unsubMe = null, started = false;
async function onUser(u){
  if (unsubMe){ unsubMe(); unsubMe = null; }
  if (!u){ TK.me = null; gate.style.display = 'flex'; return viewLogin(); }
  gate.style.display = 'flex';
  if (!u.emailVerified){ return viewVerify(u); }
  await u.getIdToken(true);
  const ref = fsdb.doc('users/' + u.uid);
  try {
    const s = await ref.get();
    if (!s.exists){
      const boot = (u.email || '').toLowerCase() === ADMIN_EMAIL;
      const d = boot ? {status:'approved', role:ADMIN_ROLE, sub:'all'} : {status:'pending'};
      await ref.set({email:(u.email || '').toLowerCase(), name:u.displayName || (u.email || '').split('@')[0], createdAt:Date.now(), ...d});
    }
  } catch(x){ msg = {k:'e', t:'تعذّر تسجيل طلبك: ' + errText(x)}; return viewLogin(); }
  unsubMe = ref.onSnapshot(s => {
    const d = s.data(); if (!d) return;
    if (d.status === 'approved'){ TK.me = {uid:u.uid, email:(u.email || '').toLowerCase(), ...d}; gate.style.display = 'none'; if (!started){ started = true; resolveGate(); } else if (TK.refresh) TK.refresh(); }
    else { if (started){ location.reload(); return; } gate.style.display = 'flex'; viewPending(u, d.status); }
  });
}
auth.onAuthStateChanged(onUser);
TK.signOut = () => auth.signOut().then(() => location.reload());

/* ---- بديل claude.use ---- */
function subOfMe(){ return TK.me.role === ADMIN_ROLE ? 'all' : (TK.me.sub || 'A'); }
function makeDb(){
  const sub = subOfMe();
  return {
    doc: p => fsdb.doc(p),
    collection: n => {
      const c = fsdb.collection(n);
      if (n === 'plans' && sub !== 'all'){ const q = c.where('sub', '==', sub); return {doc:id => c.doc(id), onSnapshot:(...a) => q.onSnapshot(...a), get:() => q.get()}; }
      return c;
    }
  };
}
const dlBlob = (name, blob) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500); return {ok:true}; };
window.claude = { use: async n => {
  if (n === 'downloads'){ const f = async (a, d, m) => { const o = (a && typeof a === 'object') ? a : {filename:a, data:d, mime:m}; const dd = o.data; return dlBlob(o.filename || o.name || 'file', dd instanceof Blob ? dd : new Blob([dd], {type:o.mime || o.type || 'application/octet-stream'})); }; return {save:f, download:f}; }
  if (n !== 'db' && n !== 'user') throw new Error('unavailable');
  await gateP;
  if (n === 'db') return makeDb();
  return { isOwner: async () => TK.me.role === ADMIN_ROLE, can: async () => TK.me.role !== 'مشاهد', me: async () => ({email:TK.me.email, name:TK.me.name}), id: async () => TK.me.email };
} };
})();

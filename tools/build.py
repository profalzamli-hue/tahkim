import re,sys
base=open('/home/claude/info/live92.html',encoding='utf-8').read()
def rep(s,old,new,cnt=1):
    assert s.count(old)==cnt,(old[:60],s.count(old))
    return s.replace(old,new)

PANEL='''      <div class="panel" id="backup-panel">
        <h2>نسخة البيانات</h2>
        <p class="muted">تصدير كل بيانات المنصة (الخطط والتحكيمات والقرارات والطلاب والإعدادات) في ملف JSON تحفظه عندك كنسخة احتياطية.</p>
        <div class="row"><button class="btn btn-primary" id="btn-export" type="button">تصدير نسخة JSON</button>
        <span id="imp-wrap" class="hidden"><input type="file" id="imp-file" accept=".json,application/json" style="display:none"><button class="btn btn-ghost" id="btn-import" type="button">استيراد نسخة</button></span></div>
        <p class="muted" id="imp-status"></p>
      </div>
      <div class="panel hidden" id="pending-panel">
        <h2>طلبات الانضمام والحسابات</h2>
        <p class="muted">من يسجّل حساباً جديداً لا يرى شيئاً حتى توافق عليه وتحدد صفته.</p>
        <div id="users-box" class="scroll"></div>
      </div>
'''
JS=r'''
/* ---------- backup / import / account approvals ---------- */
function buildExport(){
  const by = {};
  S.reviews.forEach(r => { const em = String(r.reviewer || '').toLowerCase(); if (!em) return; const {id, uid, planId, reviewer, ...rest} = r; (by[em] = by[em] || {reviewer:em, name:((S.members.find(m => (m.email||'').toLowerCase() === em) || {}).name) || '', items:{}}).items[planId] = rest; });
  return {kind:'tahkim-backup', v:1, at:new Date().toISOString(), config:{main:{members:S.members, advisors:S.advisors}, faculty:{rows:S.fac || []}, hours:S.hrs || {rows:[]}, students:{maxMaster:S.stuCfg && S.stuCfg.maxMaster, maxPhd:S.stuCfg && S.stuCfg.maxPhd}, drive:S.drive || {}}, plans:S.plansAll || S.plans, decisions:S.decisions, students:S.students, reviews:Object.values(by)};
}
async function exportAll(){
  if (!isAdmin()){ toast('التصدير من صلاحية مدير النظام.', true); return; }
  const data = buildExport(), blob = new Blob([JSON.stringify(data)], {type:'application/json'});
  const dl = (window.claude && claude.use) ? await claude.use('downloads').catch(() => null) : null;
  const name = 'tahkim-backup-' + new Date().toISOString().slice(0, 10) + '.json';
  if (dl){ try { await dl.save({filename:name, data:blob}); toast('حُفظت النسخة: ' + (data.plans || []).length + ' خطة، ' + data.reviews.length + ' محكّماً، ' + (data.students || []).length + ' طالباً.'); return; } catch(e){ if (e && e.code === 'declined') return; } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
}
async function importAll(file){
  const st = $('imp-status'); let d;
  try { d = JSON.parse(await file.text()); } catch(e){ toast('الملف ليس نسخة صالحة.', true); return; }
  if (!d || d.kind !== 'tahkim-backup'){ toast('هذا ليس ملف نسخة من المنصة.', true); return; }
  if (!confirm('سيُكتب في قاعدة البيانات: ' + (d.plans || []).length + ' خطة و' + (d.reviews || []).length + ' محكّماً و' + (d.students || []).length + ' طالباً. المتابعة؟')) return;
  const ops = [], db = TK.fsdb, clean = o => JSON.parse(JSON.stringify(o));
  const c = d.config || {};
  if (c.main) ops.push(['config/main', clean(c.main)]);
  if (c.faculty) ops.push(['config/faculty', clean(c.faculty)]);
  if (c.hours) ops.push(['config/hours', clean(c.hours)]);
  if (c.students) ops.push(['config/students', clean(c.students)]);
  if (c.drive && Object.keys(c.drive).length) ops.push(['config/drive', clean(c.drive)]);
  (d.plans || []).forEach(p => { const {id, ...r} = clean(p); r.sub = r.sub || 'A'; ops.push(['plans/' + id, r]); });
  Object.entries(d.decisions || {}).forEach(([id, v]) => ops.push(['decisions/' + id, clean(v)]));
  (d.students || []).forEach(s => { const {id, ...r} = clean(s); ops.push(['students/' + id, r]); });
  (d.reviews || []).forEach(r => ops.push(['reviews/' + String(r.reviewer).toLowerCase(), clean(r)]));
  let ok = 0, bad = 0; st.textContent = 'جارٍ الاستيراد...';
  for (let i = 0; i < ops.length; i += 10){ const res = await Promise.all(ops.slice(i, i + 10).map(([p, v]) => db.doc(p).set(v).then(() => 1, e => (console.warn(p, e), 0)))); res.forEach(x => x ? ok++ : bad++); st.textContent = 'تم ' + (ok + bad) + ' من ' + ops.length + '...'; }
  st.textContent = 'اكتمل الاستيراد: ' + ok + ' سجلاً' + (bad ? '، وفشل ' + bad : '') + '.'; toast(bad ? 'اكتمل مع أخطاء: ' + bad : 'اكتمل الاستيراد.', !!bad);
}
const sbEsc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function renderPending(){
  if (!window.FIREBASE_MODE || !isAdmin()) return; show('pending-panel', true);
  const box = $('users-box'); if (!box || box.contains(document.activeElement) && document.activeElement.tagName === 'SELECT') return;
  const U = (window.TK && TK.users) || [], pend = U.filter(u => u.status === 'pending'), roles = Object.keys(ROLE_LABEL);
  const opt = (a, sel) => a.map(([k, l]) => `<option value="${sbEsc(k)}"${k === sel ? ' selected' : ''}>${sbEsc(l)}</option>`).join('');
  const rOpts = sel => opt(roles.map(k => [k, ROLE_LABEL[k]]), sel), sOpts = sel => opt([['A', SUBS.A], ['B', SUBS.B], ['all', 'اللجنتان معاً']], sel);
  const mail = u => 'mailto:' + encodeURIComponent(u.email) + '?subject=' + encodeURIComponent('الموافقة على حسابك في منصة تحكيم الخطط البحثية') + '&body=' + encodeURIComponent('السلام عليكم ورحمة الله،\nتمت الموافقة على حسابك في منصة تحكيم الخطط البحثية بصفة: ' + (ROLE_LABEL[u.role] || u.role) + '.\nيمكنك الدخول من الرابط: ' + location.origin + location.pathname);
  const row = u => { const known = S.members.find(m => (m.email || '').toLowerCase() === u.email), r0 = u.role || (known && known.role) || 'محكم', s0 = u.sub || (known && known.sub) || 'A';
    if (u.status === 'approved') return `<tr><td><strong>${sbEsc(u.name)}</strong><br><small dir="ltr">${sbEsc(u.email)}</small></td><td>${sbEsc(ROLE_LABEL[u.role] || u.role)}</td><td><a class="btn btn-ghost btn-sm" href="${mail(u)}">أخبره بالبريد</a> <button class="btn btn-ghost btn-sm" data-ua="off" data-uid="${sbEsc(u.id)}" type="button">إيقاف</button></td></tr>`;
    return `<tr><td><strong>${sbEsc(u.name)}</strong><br><small dir="ltr">${sbEsc(u.email)}</small>${u.status === 'rejected' ? '<br><small class="muted">موقوف/مرفوض</small>' : ''}</td><td><select class="input" data-ur="${sbEsc(u.id)}">${rOpts(r0)}</select><select class="input" data-us="${sbEsc(u.id)}" style="margin-top:6px">${sOpts(s0)}</select></td><td><button class="btn btn-primary btn-sm" data-ua="ok" data-uid="${sbEsc(u.id)}" type="button">قبول</button> ${u.status === 'rejected' ? '' : `<button class="btn btn-ghost btn-sm" data-ua="no" data-uid="${sbEsc(u.id)}" type="button">رفض</button>`}</td></tr>`; };
  const ord = {pending:0, rejected:1, approved:2}, list = [...U].sort((a, b) => (ord[a.status] - ord[b.status]) || (b.createdAt || 0) - (a.createdAt || 0));
  box.innerHTML = list.length ? `<table class="stack"><thead><tr><th>الحساب</th><th>الصفة</th><th></th></tr></thead><tbody>${list.map(row).join('')}</tbody></table>` : '<p class="muted">لا توجد حسابات بعد.</p>';
  document.querySelectorAll('[data-tab="tab-admin"]').forEach(a => { let b = a.querySelector('.pbadge'); if (pend.length){ if (!b){ b = document.createElement('span'); b.className = 'pbadge'; a.appendChild(b); } b.textContent = pend.length; } else if (b) b.remove(); });
}
async function userAct(uid, act){
  const u = TK.users.find(x => x.id === uid); if (!u) return; const ref = TK.fsdb.doc('users/' + uid);
  if (act === 'ok'){
    const role = document.querySelector('[data-ur="' + uid + '"]').value, sub = document.querySelector('[data-us="' + uid + '"]').value;
    try { await ref.update({status:'approved', role, sub, approvedAt:Date.now(), approvedBy:S.email}); } catch(e){ toast('تعذّر الحفظ.', true); return; }
    await mutateConfig(ms => { const em = u.email.toLowerCase(), i = ms.findIndex(m => (m.email || '').toLowerCase() === em), dual = role === 'محكم + مدير النظام';
      if (i >= 0) Object.assign(ms[i], {role, sub, dual}); else ms.push({id:'m' + Date.now(), name:u.name, email:em, role, sub, dual}); });
    toast('قُبل الطلب. اضغط «أخبره بالبريد» لإبلاغه.');
  } else if (act === 'no' || act === 'off'){
    if (u.email === 'profalzamli@gmail.com'){ toast('لا يمكن إيقاف حساب المشرف الأساسي.', true); return; }
    try { await ref.update({status:'rejected'}); toast(act === 'off' ? 'أُوقف الحساب.' : 'رُفض الطلب.'); } catch(e){ toast('تعذّر الحفظ.', true); }
  }
}
function subUsers(){
  if (!window.FIREBASE_MODE || S._usersSub) return; S._usersSub = true; let first = true;
  TK.fsdb.collection('users').onSnapshot(s => { TK.users = s.docs.map(d => ({id:d.id, ...d.data()})); const n = TK.users.filter(u => u.status === 'pending').length; renderPending(); if (first && n){ toast('لديك ' + n + ' طلب انضمام بانتظار موافقتك (الإدارة والصلاحيات).'); } first = false; }, () => {});
}
$('btn-export').onclick = exportAll;
if (window.FIREBASE_MODE){ show('imp-wrap', true); $('btn-import').onclick = () => $('imp-file').click(); $('imp-file').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) importAll(f); }; }
$('users-box').onclick = e => { const b = e.target.closest('[data-ua]'); if (b) userAct(b.dataset.uid, b.dataset.ua); };
'''

def common(s):
    s=rep(s,'      <div class="panel">\n        <h2>أعضاء اللجنة</h2>',PANEL+'      <div class="panel">\n        <h2>أعضاء اللجنة</h2>')
    s=rep(s,"$('btn-drive-sync').onclick = () => syncDrive(true);",JS+"\n$('btn-drive-sync').onclick = () => syncDrive(true);")
    s=rep(s,"function renderAdmin(){\n","function renderAdmin(){\n  if (typeof renderPending === 'function') renderPending();\n")
    return s

# old platform: export only
old=common(base)
open('/home/claude/info/live93.html','w',encoding='utf-8').write(old)

# new site
s=common(base)
FB=''.join('<script src="https://www.gstatic.com/firebasejs/10.12.2/firebase-%s-compat.js"></script>\n'%n for n in ('app','auth','firestore'))
shim=open('/home/claude/site/shim.js',encoding='utf-8').read()
i=s.index('<script>\n')
s=s[:i]+FB+'<script>\n'+shim+'\n</script>\n'+s[i:]
s=rep(s,"  if (remembered && findMember(remembered)) enter(remembered);\n  else inp.focus();",
"  if (window.FIREBASE_MODE){ subUsers(); if (S.accountEmail && (S.isOwner || findMember(S.accountEmail))) enter(S.accountEmail); else { const er = $('login-error'); er.textContent = 'حسابك معتمد لكنه لم يُضف بعد إلى قائمة أعضاء اللجنة؛ أبلغ مشرف المنصة.'; er.style.display = 'block'; } }\n  else if (remembered && findMember(remembered)) enter(remembered);\n  else inp.focus();")
s=rep(s,"$('btn-logout').onclick = () => {\n  if (S.demo){ location.reload(); return; }","$('btn-logout').onclick = () => {\n  if (S.demo){ location.reload(); return; }\n  if (window.FIREBASE_MODE){ TK.signOut(); return; }")
s=s.replace('<title>','<title>',1)
import os
os.makedirs('/home/claude/site/out',exist_ok=True)
open('/home/claude/site/out/index.html','w',encoding='utf-8').write(s)
print(len(old),len(s))

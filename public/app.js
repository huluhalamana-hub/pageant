import { actJ, fmtn, fmt3, key, gs, gr, inR, vscoreG, vsRound, calc, colsCfg, sumData, buildDisplay, qcfgOf, qualPlan, vxCfg, grpOf, groupsOf, gVotes, vEnd } from './core.js?v=94';
import { qScreen } from './vtr.js?v=94';
const BUILD = 'v80'; // ต้องตรงกับ BUILD ใน worker.js: จอไลฟ์ที่เปิดค้างไว้ก่อนอัปเดตจะรีโหลดตัวเองให้ใช้โค้ดใหม่

const $ = s => document.querySelector(s), app = $('#app');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ph = (u, t) => u ? `<img src="${u}" alt="">` : esc(String(t || '').trim().slice(0, 1));
const th = (u, t) => `<span class="th">${ph(u, t)}</span>`;
function fit() { document.querySelectorAll('.sw').forEach(w => { const c = w.querySelector('.cv'); if (c) c.style.transform = `scale(${w.clientWidth / 1920})`; }); }

/* ---------- จอไลฟ์ ---------- */
const APP_V = 'v94';
const topbar = (t, back) => `<div class="top noprint"><div><b>${t}</b> <span class="mu" style="font-size:.7rem">${APP_V}</span></div><div class="row">${back ? '<button data-a="back">← ผู้ดูแลหลัก</button>' : ''}<button data-a="logout">ออกจากระบบ</button></div></div>`;
// ลำดับผู้เข้าประกวดของรอบนี้ (เหมือนฝั่งเซิร์ฟเวอร์ตอนกดถัดไป): ตัดคนที่ตกรอบแล้ว → เรียงตามเลขที่ → ถ้ามีลำดับประกาศจากรอบก่อนก็เรียงตามนั้น (รอบแรกเรียงตามเลขที่เสมอ)
// รอบแบทเทิล: คืนคู่ [ซ้าย, ขวา] ของคนนี้ (เรียงเหมือนบนจอ) ถ้าไม่มีคู่คืน null
function pairOf(p, rid, id) {
  const q = ((p.bat || {})[rid] || []).find(x => x[0] === id || x[1] === id), c = q && q.map(i => p.C.find(x => x.id === i));
  return c && c[0] && c[1] && inR(p, rid, c[0]) && inR(p, rid, c[1]) ? c : null;
}
// รอบที่ถูกย่อไว้ (จำในเครื่องนี้)
const RDC = new Set((() => { try { return JSON.parse(localStorage.getItem('rdc')) || []; } catch (e) { return []; } })());
function nextV(p) {
  if (p.annOn || p.mode === 'ranking') return '';
  const rid = p.round, act = p.C.filter(x => inR(p, rid, x)).map(x => x.id), a = p.ordC || [];
  let l = act;
  if (qcfgOf(p, rid).ob !== 'n' && a.length && !(p.rounds[0] && p.rounds[0].id === rid)) { const pos = new Map(a.map((x, i) => [x, i])); l = act.map((x, i) => ({x, k: pos.has(x) ? pos.get(x) : a.length, i})).sort((u, v) => u.k - v.k || u.i - v.i).map(u => u.x); }
  if (!l.length) return '';
  const paired = ((p.bat || {})[rid] || []).filter(q => q.every(x => l.includes(x))).flat();
  if (paired.length) l = paired.concat(l.filter(x => !paired.includes(x)));
  const i = l.indexOf(p.cur), pr = pairOf(p, rid, p.cur), after = i < 0 ? 0 : Math.max(...(pr ? pr.map(x => l.indexOf(x.id)) : [i])) + 1, nx = p.C.find(x => x.id === l[after]), np = nx && pairOf(p, rid, nx.id);
  const who = np ? np.map(x => `<b>${esc(x.country || x.name)}</b> <span class="mu">(หมายเลข ${esc(x.no)})</span>`).join(' ⭐ ') : nx ? `<b>${esc(nx.country || nx.name)}</b>${nx.country ? ` · ${esc(nx.name)}` : ''} <span class="mu">(หมายเลข ${esc(nx.no)})</span>` : '<b>— ไม่มีแล้ว (คนสุดท้ายของรอบนี้)</b>';
  return `<div style="margin:8px 0;padding:8px 10px;border:1px solid var(--bd);border-radius:10px"><span class="mu">${i < 0 ? 'ยังไม่ได้เลือกใคร · กดถัดไปจะขึ้น' : `ลำดับที่ ${i + 1}/${l.length} · คนถัดไป`}:</span> ${who}</div>`;
}
function lkV(p) {
  const r2 = (p.lnk || {})[p.round], rd2 = r2 && p.rounds.find(x => x.id === r2), c = p.cur && p.C.find(x => x.id === p.cur); if (!rd2 || !c || p.annOn || p.mode === 'ranking') return '';
  const rb = gr(p, r2, c.id), n2 = p.J.filter(j => gs(p, r2, c.id, j.id) != null).length;
  return `<div data-need="screen" style="margin:8px 0;padding:8px 10px;border:1px solid var(--gold);border-radius:10px"><b>🔗 รอบรวม · รอบที่ 2: ${esc(rd2.name)}</b> <span class="mu">กรรมการส่งรอบ 2 แล้ว ${n2}/${p.J.length}</span><div class="row" style="margin-top:6px"><button data-a="lkst" data-v="${p.lkst ? 0 : 1}" class="${p.lkst ? 'p' : ''}">${p.lkst ? '✓ เปิดให้คะแนนรอบ 2 อยู่ (กดปิด)' : 'เปิดให้กรรมการให้คะแนนรอบ 2'}</button><button data-a="lkrev" data-id="${c.id}" class="${rb.rev ? '' : 'p'}">${rb.rev ? 'ซ่อนคะแนนรอบ 2' : 'เปิดคะแนนรอบ 2'}</button></div><div class="mu" style="margin-top:4px">อัตโนมัติ: กรรมการส่งครบรอบ 1 → เปิดคะแนนรอบ 1 และเปิดให้คะแนนรอบ 2 เอง · ส่งครบรอบ 2 → เปิดคะแนนรอบ 2 เอง (ปุ่มข้างบนไว้แก้ด้วยมือ)</div></div>`;
}
function liveV(p) {
  const c = p.C.find(x => x.id === p.cur), rs = c ? gr(p, p.round, c.id) : null;
  const st = p.hide ? 'ซ่อนแถบคะแนนอยู่ (ชื่อรอบและโลโก้ที่เปิดไว้ยังแสดง)' : !c || !inR(p, p.round, c) ? 'แสดงเฉพาะชื่อรอบ (ยังไม่ได้เลือกผู้เข้าประกวด)' : qcfgOf(p, p.round).nm ? ({name: 'แถบรูปและชื่อของ ' + c.name, card: 'การ์ดชื่อของ ' + c.name + ' (เฟดหายเองตามเวลา)'}[p.pre] || 'จอว่างเปล่า') + ' (รอบนี้ไม่แสดงคะแนนบนจอ)' : rs.rev ? 'กำลังแสดงคะแนนของ ' + c.name : ({name: 'แสดงเฉพาะชื่อ รอเปิดคะแนน', dash: 'แสดงช่องคะแนนเป็นขีด รอเปิดคะแนน', none: 'จอว่างเปล่า รอเปิดคะแนน', card: 'การ์ดชื่อ (เฟดหายเองแล้วจอว่าง) รอเปิดคะแนน'})[p.pre || 'dash'];
  const pr = c && pairOf(p, p.round, c.id), stx = pr ? st.split(c.name).join(pr.map(x => x.name).join(' และ ')) : st;
  return `<p class="mu" style="margin:8px 0">สถานะจอตอนนี้: <b>${esc(stx)}</b><br>ชื่อรอบที่มุมซ้ายบนและโลโก้ (ถ้าเปิดไว้) แสดงตลอด ตอนยังไม่เลือกผู้เข้าประกวดหรือกดซ่อน จะไม่มีแถบหรือข้อความอื่นใดบนจอ ถ้าไม่ต้องการชื่อรอบ ปิดได้ที่แท็บจัดการ</p>
  ${lkV(p)}${nextV(p)}<div class="row"><button data-a="hide" class="${p.hide ? 'p' : ''}">${p.hide ? 'แสดงจอ' : 'ซ่อนจอทั้งหมด'}</button><button data-a="revcur" ${c ? '' : 'disabled'}>${rs && rs.rev ? 'ซ่อนคะแนนคนนี้' : 'เปิดคะแนนคนนี้'}</button><button data-a="prev">← คนก่อนหน้า</button><button data-a="next">คนถัดไป →</button></div>`;
}
function controlV(p) {
  const c = p.C.find(x => x.id === p.cur), rs = c ? gr(p, p.round, c.id) : null, rd = p.rounds.find(x => x.id === p.round) || {name: ''};
  const sub = c ? p.J.filter(j => gs(p, p.round, c.id, j.id) != null).length : 0;
  const pr = c && pairOf(p, p.round, c.id);
  const B = (a, v, t, on) => `<button data-a="${a}" data-v="${v}" class="${on ? 'p' : ''}">${t}</button>`;
  return dHTMLp(p) + `<div class="box" style="margin-top:10px;text-align:center">${pr ? `<div style="display:flex;gap:10px;align-items:flex-start">${pr.map(z => `<div style="flex:1;min-width:0"><div style="font-size:1.5rem;font-weight:700">${esc(z.country || z.name)}</div>${z.country ? `<div>${esc(z.name)}</div>` : ''}<div class="mu">หมายเลข ${esc(z.no)} · กรรมการส่งแล้ว ${p.J.filter(j => gs(p, p.round, z.id, j.id) != null).length}/${p.J.length}</div><div class="mu">${p.J.map(j => (gs(p, p.round, z.id, j.id) != null ? '✓' : '✗') + esc(j.name)).join(' ')}</div></div>`).join('<div style="font-size:1.5rem">⭐</div>')}</div><div class="mu">${esc(rd.name)}</div>` : c ? `<div class="jph"${c.img ? '' : ` style="font-size:${String(c.no ?? '').trim().length > 3 ? 1.5 : String(c.no ?? '').trim().length > 2 ? 2.2 : 3}rem"`}>${c.img ? ph(c.img, c.no) : esc(String(c.no ?? '').trim())}</div><div style="font-size:1.5rem;font-weight:700">${esc(c.country || c.name)}</div>${c.country ? `<div>${esc(c.name)}</div>` : ''}<div class="mu">หมายเลข ${esc(c.no)} · ${esc(rd.name)} · กรรมการส่งแล้ว ${sub}/${p.J.length}</div><div class="mu">${p.J.map(j => (gs(p, p.round, c.id, j.id) != null ? '✓' : '✗') + esc(j.name)).join(' ')}</div>` : '<div class="mu">ยังไม่ได้เลือกผู้เข้าประกวด</div>'}</div>
  ${lkV(p)}${nextV(p)}<div class="ctl"><button class="big ${rs && !rs.rev ? 'p' : ''}" data-a="revcur" ${c ? '' : 'disabled'}>${rs && rs.rev ? 'ซ่อนคะแนน' : 'เปิดคะแนน'}</button><button class="big ${p.hide ? 'p' : ''}" data-a="hide">${p.hide ? 'แสดงจอ' : 'ซ่อนจอทั้งหมด'}</button><button class="big" data-a="prev">← ก่อนหน้า</button><button class="big" data-a="next">ถัดไป →</button></div>
  <div class="row" data-need="screen" style="margin-top:10px;align-items:center"><span class="mu">กรรมการลงคะแนน (${esc(rd.name)}):</span>${B('jopen', '1', 'เปิดรับ', !qcfgOf(p, p.round).jc)}${B('jopen', '0', 'ปิดรับ', qcfgOf(p, p.round).jc)}</div>
  <div class="row" style="margin-top:10px">${B('mode', 'current', 'แสดงผู้เข้าประกวด', p.mode === 'current')}${B('mode', 'ranking', 'แสดงอันดับ', p.mode === 'ranking')}</div>
  ${p.mode === 'ranking' ? `<div class="row" style="margin-top:8px">${B('rank', 0, 'สรุปคะแนน', p.rank === 0)}${p.rounds.map(x => B('rank', x.id, esc(x.name), p.rank === x.id)).join('')}</div>` : ''}
  <p class="mu">ปุ่มลัดคีย์บอร์ด (ใช้ได้ในแท็บจอไลฟ์และควบคุมสด): เว้นวรรค = เปิด/ซ่อนคะแนน · H = ซ่อน/แสดงจอ · ลูกศรซ้าย/ขวา = คนก่อนหน้า/ถัดไป · R = สลับผู้เข้าประกวด/อันดับ</p>`;
}
function resultsV(p) {
  const n = p.J.length, d = sumData(p, p.rounds, {flat: true}), list = d.ranked.concat(d.rows.filter(r => r.tot == null)), C = colsCfg(p, false, n), cell0 = v => v == null ? '–' : fmtn(v); const cell = cell0, cell3 = v => v == null ? cell0(null) : fmt3(v);
  const inc = p.rounds.filter(x => x.inTotal !== false);
  return `<div class="box"><h2>สรุปผลทุกรอบ</h2><p class="mu">คะแนนแต่ละรอบเฉลี่ยกรรมการก่อน แล้วรวมรอบที่ติ๊ก "นับในคะแนนรวม" (${inc.map(x => esc(x.name)).join(', ') || 'ยังไม่ได้เลือกรอบ'}) แบบ${p.agg === 'sum' ? 'บวกรวม' : 'เฉลี่ย'} ${p.jw < 100 ? `ถ้ามีโหวต จะนำมารวมตามสัดส่วนกรรมการ ${p.jw}% / โหวต ${100 - p.jw}%` : 'ตอนนี้ใช้คะแนนกรรมการ 100% (ไม่คิดโหวต)'} เครื่องหมาย * คือรอบที่ไม่ถูกนับ</p>
  <div style="overflow-x:auto"><table><thead><tr><th class="n" rowspan="2">อันดับ</th><th class="n" rowspan="2">เลขที่</th><th class="stk" rowspan="2">ผู้เข้าประกวด</th>${p.rounds.map(r => `<th class="n" colspan="${actJ(p, r.id).length + 1 + (C.gv && vEnd(p, p.rounds)[p.rounds.indexOf(r)] ? 1 : 0)}">${esc(r.name)}${r.inTotal === false ? ' *' : ''}</th>`).join('')}<th class="n" colspan="${C.tail}">${C.tail > 1 ? 'คะแนนรวม' : 'รวม'}</th></tr><tr>${p.rounds.map((r, ri) => actJ(p, r.id).map(j => `<th class="n">${esc(j.name)}</th>`).join('') + '<th class="n">เฉลี่ย</th>' + (C.gv && vEnd(p, p.rounds)[ri] ? '<th class="n">โหวต</th>' : '')).join('')}${C.tail > 1 ? '<th class="n">คะแนนกรรมการ</th><th class="n">โหวต</th><th class="n">คะแนนโหวต</th><th class="n">รวม</th>' : ''}</tr></thead><tbody>${list.map(r => `<tr><td class="n">${r.rank || '–'}</td><td class="n">${esc(r.c.no)}</td><td>${esc(r.c.country ? r.c.country + ' · ' + r.c.name : r.c.name)}</td>${r.per.map((x, xi) => { const cell = r.gone[xi] ? () => '' : cell0, cl3 = r.gone[xi] ? () => '' : cell3; const aj = actJ(p, p.rounds[xi].id); return p.J.map((j, k) => aj.includes(j) ? `<td class="n">${cell(x && x.scores[k])}</td>` : '').join('') + `<td class="n"><b>${cl3(x && x.avg)}</b></td>` + (C.gv && vEnd(p, p.rounds)[xi] ? `<td class="n">${cl3(x && x.vote)}</td>` : ''); }).join('')}${C.tail > 1 ? `<td class="n">${cell3(r.jt)}</td><td class="n">${r.votes == null ? '–' : r.votes}</td><td class="n">${cell3(r.vsc)}</td><td class="n"><b>${cell3(r.tot)}</b></td>` : `<td class="n"><b>${cell3(r.tot)}</b></td>`}</tr>`).join('')}</tbody></table></div>
  <div class="row noprint" style="margin-top:10px"><button data-a="print">พิมพ์</button><button data-a="copy">คัดลอกตาราง</button><button data-a="csv">ดาวน์โหลด CSV</button></div>
  <p class="mu noprint">ไฟล์ CSV เปิดใน Excel หรือ Google Sheets ได้ (ภาษาไทยแสดงถูกต้อง)</p></div>`;
}
function historyV(p) {
  const L = p.log || [], f = v => v == null ? '–' : esc(v), tm = t => new Date(t).toLocaleString('th-TH', {dateStyle: 'short', timeStyle: 'medium', timeZone: 'Asia/Bangkok'});
  return `<div class="box"><h2>ประวัติการแก้ไขคะแนน</h2><p class="mu">บันทึกทุกครั้งที่แอดมินแก้หรือใส่คะแนนของกรรมการและโหวตในหน้าแอดมิน (ไม่รวมตอนกรรมการส่งคะแนนเอง) บันทึกที่เซิร์ฟเวอร์ ลบหรือแก้ย้อนหลังไม่ได้ เผื่อมีข้อสงสัยจากผู้เข้าประกวด</p>
  ${L.length ? `<div style="overflow-x:auto"><table><thead><tr><th>เวลา</th><th>ผู้แก้</th><th>รอบ</th><th>ผู้เข้าประกวด</th><th>รายการ</th><th class="n">จาก</th><th class="n">เป็น</th></tr></thead><tbody>${L.map(e => `<tr><td>${esc(tm(e.t))}</td><td>${esc(e.who)}</td><td>${esc(e.round)}</td><td>${esc(e.c)}</td><td>${esc(e.what)}</td><td class="n">${f(e.from)}</td><td class="n"><b>${f(e.to)}</b></td></tr>`).join('')}</tbody></table></div>` : '<p class="mu">ยังไม่มีการแก้ไข</p>'}</div>`;
}
function votesV(p) {
  const mr = p.vmode === 'round', inp = (id, v, dis) => `<input id="${id}" type="number" min="0" step="1" value="${v ?? ''}" ${dis ? 'disabled' : ''} style="width:110px;padding:7px">`;
  return `<div class="box"><h2>คะแนนโหวต</h2><p class="mu">โหมดตอนนี้: <b>${mr ? 'โหวตแยกแต่ละรอบ' : 'โหวตรวมครั้งเดียวทุกรอบ'}</b> (เปลี่ยนได้ที่แท็บจัดการ) กรอกเป็นจำนวนโหวตดิบ ระบบแปลงเป็นคะแนนเอง แล้วนำไปรวมในตารางสรุป${p.jw >= 100 ? '<br><b class="bad">ตอนนี้ตั้งสัดส่วนกรรมการ 100% โหวตจึงยังไม่ถูกนำไปคิด ปรับที่แท็บจัดการ</b>' : ''}</p>
  <div style="overflow-x:auto"><table><thead><tr><th class="stk">ผู้เข้าประกวด</th>${mr ? groupsOf(p, p.rounds).map(g => `<th class="n">${g.map(r => esc(r.name)).join(' + ')}</th>`).join('') : '<th class="n">โหวตรวม</th>'}<th class="n">คะแนนโหวต${mr ? ' (' + esc((p.rounds.find(x => x.id === p.round) || {}).name || '') + ')' : ''}</th></tr></thead><tbody>${p.C.map(c => { const v = mr ? vsRound(p, p.round, c) : vscoreG(p, c); return `<tr><td class="stk">${esc(c.country ? c.country + ' · ' + c.name : c.name)}</td>${mr ? groupsOf(p, p.rounds).map(g => { const h = g[g.length - 1].id; return `<td class="n">${inp('vr-' + h + '-' + c.id, gVotes(p, h, c.id), !inR(p, h, c))}</td>`; }).join('') : `<td class="n">${inp('va-' + c.id, c.votes)}</td>`}<td class="n">${v == null ? '–' : fmtn(v)}</td></tr>`; }).join('') || '<tr><td>ยังไม่มีผู้เข้าประกวด</td></tr>'}</tbody></table></div>
  <div class="row" style="margin-top:10px"><button class="p" data-a="savevotes">บันทึกโหวต</button></div></div>`;
}
/* ---------- CO-ADMIN: สิทธิ์ที่ติ๊กได้ต่อรหัส ---------- */
const COP = [
  ['edit', 'แก้ไขข้อมูลและตั้งค่า (ผู้เข้าประกวด กรรมการ รอบ สี โลโก้ การตั้งค่าจอ)'],
  ['scores', 'แก้ไขคะแนนกรรมการ / คะแนนโหวต'],
  ['advance', 'จัดการผู้เข้ารอบ (ติ๊กเข้ารอบ / ยกเลิกตกรอบ และเปลี่ยนรอบที่ใช้)'],
  ['screen', 'สั่งขึ้นจอ (เลือกคน ถัดไป แสดง/ซ่อนจอ เปิด/ซ่อนคะแนน โหมดตารางอันดับ ประกาศเข้ารอบ)']
];
const NEED = {
  edit: 'rdmove annLbls addcs addj editc editj jcode jdel del rdadd rdren rddel logoup logoclr preset aadd adel aph aphx img imgdel edall edsave edcancel edph edphx max jw sumPer sumSec sumScale introSec holdSec barScale cardScale annScale agg vm vmode pre big ns nsPal nsPos nsCol nsColReset lang',
  screen: 'hide toggle mode rank cur next prev rev revcur lkst lkrev ann jopen',
  advance: 'out rd qset gset lnkset bdraw bclear qord qsave qreset qreload qundo pkset',
  scores: 'edsc savesc clrsc savevotes pkclear'
};
const NEEDOF = {}; Object.entries(NEED).forEach(([k, s]) => s.split(' ').forEach(x => { NEEDOF[x] = k; }));
const can = k => !ST.co || !!(ST.perms && ST.perms[k]);
const canAny = (...ks) => ks.some(can);
function applyMe(me) { ST.role = me.role === 'co' ? 'admin' : me.role; ST.co = me.role === 'co'; ST.perms = me.perms || null; }
// ซ่อนปุ่ม/กล่องที่ CO-ADMIN คนนี้ไม่มีสิทธิ์ (เซิร์ฟเวอร์ตรวจสิทธิ์จริงอีกชั้นเสมอ)
function coFilter() {
  const hide = el => { el.style.display = 'none'; };
  const needOf = el => { const a = el.dataset.a, v = el.dataset.v; if (a === 'qdo') return can('screen') ? 'advance' : 'screen'; if (a === 'bulk') return ({hide: 'screen', show: 'screen', hideall: 'screen', out: 'advance', qual: 'advance', 'in': 'advance', del: 'edit'})[v]; return a === 'tab' ? null : NEEDOF[a]; };
  app.querySelectorAll('[data-a]').forEach(el => { const n = needOf(el); if (n && !can(n)) hide(el); });
  app.querySelectorAll('[data-need]').forEach(el => { if (!can(el.dataset.need)) hide(el); });
  app.querySelectorAll('[data-need-any]').forEach(el => { if (!canAny(...el.dataset.needAny.split(','))) hide(el); });
  app.querySelectorAll('[data-need-after]').forEach(el => { if (can(el.dataset.needAfter)) return; for (let x = el; x; x = x.nextElementSibling) hide(x); });
  const T = {v: ['scores'], m: ['edit', 'advance', 'screen'], c: ['screen', 'scores']};
  app.querySelectorAll('[data-a="tab"]').forEach(el => { const t = T[el.dataset.v]; if (t && !canAny(...t)) hide(el); });
}
const permBoxes = (cls, perms) => COP.map(([k, t]) => `<label style="margin:4px 0 0;color:var(--ink);display:flex;gap:8px;align-items:flex-start"><input type="checkbox" ${cls}="${k}" ${perms && perms[k] ? 'checked' : ''} style="width:auto;flex:none;margin-top:5px"><span>${t}</span></label>`).join('');
function resetBox() {
  return `<div class="box noprint"><h2>ล้างข้อมูลซ้อม</h2><p class="mu" style="margin:0 0 8px">ล้างแล้วเริ่มซ้อมใหม่ได้ทันที ไม่แตะรายชื่อผู้เข้าประกวด กรรมการ รหัส รูป และค่าตั้งต่าง ๆ ย้อนกลับไม่ได้</p>
    <label style="margin:4px 0 0;color:var(--ink)"><input type="checkbox" id="rs-sc" checked> คะแนนที่กรรมการให้</label>
    <label style="margin:4px 0 0;color:var(--ink)"><input type="checkbox" id="rs-st" checked> สถานะเปิดเผยคะแนน เข้ารอบ/ตกรอบ และการประกาศที่ค้างอยู่ (กลับไปรอบแรก ซ่อนจอ)</label>
    <label style="margin:4px 0 0;color:var(--ink)"><input type="checkbox" id="rs-vt" checked> คะแนนโหวต (Popular Vote)</label>
    <div class="row" style="margin-top:10px"><input id="rs-cf" placeholder="พิมพ์คำว่า ล้าง เพื่อยืนยัน" autocomplete="off"><button class="p" data-a="reset">ล้างข้อมูล</button></div></div>`;
}
function coBox(p) {
  const L = p.CO || [];
  return `<div class="box"><h2>รหัส CO-ADMIN</h2><p class="mu" style="margin:0 0 8px">รหัสผู้ช่วยแอดมินของเวทีนี้ ติ๊กได้ว่าแต่ละรหัสทำอะไรได้บ้าง (ติ๊กแล้วบันทึกทันที) CO-ADMIN จะไม่เห็นรหัสของกรรมการและไม่สามารถสร้าง/ลบ CO-ADMIN คนอื่นได้</p>
    ${L.map(c => `<div class="ci" data-co="${c.id}" style="align-items:flex-start"><div style="min-width:0;flex:1 1 260px"><b>${esc(c.name)}</b><div class="mu">รหัสเข้าระบบ: <b>${esc(c.code)}</b></div>${permBoxes('data-cop', c.perms)}</div><div class="btns"><button data-a="coren" data-id="${c.id}">แก้ชื่อ</button><button data-a="cocode" data-id="${c.id}">เปลี่ยนรหัส</button><button class="d" data-a="codel" data-id="${c.id}">ลบ</button></div></div>`).join('') || '<p class="mu">ยังไม่มี CO-ADMIN</p>'}
    <div style="margin-top:12px;padding-top:10px;border-top:1px solid var(--bd)"><b>เพิ่ม CO-ADMIN</b><div class="row" style="margin-top:6px"><input id="con" placeholder="ชื่อ เช่น STAGE MANAGER"><input id="coc" placeholder="รหัสเข้าระบบ (ตั้งเอง)"></div>${permBoxes('data-newcop', {screen: true})}<button class="p" data-a="coadd" style="margin-top:8px">เพิ่ม CO-ADMIN</button></div></div>`;
}
function copyOpts(list) {
  if (!list.length) return '';
  return `<label>คัดลอกจากเวทีก่อนหน้า (ไม่บังคับ)</label><select id="npf" style="width:100%;padding:10px;border:1px solid var(--bd);border-radius:10px;font:inherit;background:var(--bg);color:var(--ink)"><option value="0">ไม่คัดลอก (เวทีเปล่า)</option>${list.map(x => `<option value="${x.id}">${esc(x.name)}</option>`).join('')}</select>
    <div id="npparts" hidden style="margin-top:6px">${[['settings', 'การตั้งค่าจอไลฟ์และการคิดคะแนน (เวลา ขนาด ภาษา วิธีคิดคะแนน ฯลฯ)'], ['colors', 'สี'], ['logo', 'โลโก้'], ['contestants', 'ผู้เข้าประกวด (ชื่อ ประเทศ เลขที่ รูป — ไม่รวมคะแนน)'], ['judges', 'กรรมการ (ชื่อ รหัส รูป)'], ['rounds', 'รอบ (ชื่อรอบ และการนับรวม — ไม่รวมคะแนน)']].map(([k, t]) => `<label style="margin:4px 0 0;color:var(--ink);display:flex;gap:8px;align-items:flex-start"><input type="checkbox" data-npp="${k}" checked style="width:auto;flex:none;margin-top:5px"><span>${t}</span></label>`).join('')}<p class="mu" style="margin:6px 0 0">ไม่คัดลอก: คะแนน ผลเปิดคะแนน/ตกรอบ ประวัติ รหัส CO-ADMIN และสถานะหน้าจอตอนนั้น</p></div>`;
}
const SEL = new Set();
let FOLD = {}; try { FOLD = JSON.parse(localStorage.getItem('pg_fold') || '{}') || {}; } catch (e) {}
const saveFold = () => { try { localStorage.setItem('pg_fold', JSON.stringify(FOLD)); } catch (e) {} };
const elimRound = (p, c) => { for (const r of p.rounds) { if (r.id === p.round) break; if (gr(p, r.id, c.id).out) return r; } return null; };
function selUpd() {
  const p = ST.p, n = [...SEL].filter(i => p.C.some(c => c.id === i)).length, s = $('#seln'), al = $('#selall');
  if (s) s.textContent = 'เลือก ' + n + ' คน'; if (al) al.checked = n > 0 && n === p.C.length;
}
function bulkBar(p) {
  if (!p.C.length) return '';
  const n = [...SEL].filter(i => p.C.some(c => c.id === i)).length;
  return `<div class="row noprint" style="margin:4px 0 8px;padding:8px;border:1px dashed var(--bd);border-radius:10px"><label style="margin:0;display:flex;gap:6px;align-items:center;color:var(--ink)"><input type="checkbox" id="selall" style="width:auto" ${n && n === p.C.length ? 'checked' : ''}> เลือกทั้งหมด</label><span class="mu" id="seln">เลือก ${n} คน</span>
    <div class="btns"><button data-a="bulk" data-v="hide">ซ่อนคะแนน</button><button data-a="bulk" data-v="show">เปิดคะแนน</button><button class="p" data-a="bulk" data-v="qual">เข้ารอบ (ที่ไม่ติ๊กจะตกรอบ)</button><button data-a="bulk" data-v="in">ยกเลิกตกรอบ</button><button class="d" data-a="bulk" data-v="del">ลบ</button><button data-a="bulk" data-v="hideall">ซ่อนคะแนนทุกคน</button></div></div>`;
}
/* ---------- คัดผู้เข้ารอบ + ที่นั่ง Popular Vote ---------- */
let QS = {round: 0, ids: null}; // ติ๊กที่แอดมินแก้เองก่อนกดประกาศ (null = ใช้ตามที่ระบบคำนวณ)
const qdisp = c => c.country ? c.country + ' · ' + c.name : c.name;
const qualSel = (p, pl) => QS.round === p.round && QS.ids ? QS.ids : pl.sel;
const qualCnt = (p, pl, sel) => { const ed = sel !== pl.sel && (sel.size !== pl.sel.size || [...sel].some(i => !pl.sel.has(i))); return `ติ๊กเข้ารอบ <b>${sel.size}</b> คน · ตกรอบ <b>${pl.pool.length - sel.size}</b> คน${ed ? ' · <span class="bad">แก้เองจากที่ระบบคำนวณ</span>' : ''}`; };
/* ---------- VTR / รูปประกาศเข้ารอบ ---------- */
const VQ = {draw: 'กำลังวิ่งสุ่ม/ประกาศเข้ารอบ', list: 'กำลังแสดงรายชื่อผู้เข้ารอบ', vtr: 'กำลังเล่น VTR', vend: 'กำลังปิด VTR', judge: 'กำลังแนะนำกรรมการ'};
const tU = x => (x.th ? x.u + '&t=1' : x.u);
function vtrV(p) {
  const rd = p.rounds.find(x => x.id === p.round); if (!rd) return '';
  const vx = p.vx || {cfg: {}, items: [], qv: {}}, c = vxCfg(p, rd.id), items = (vx.items || []), qm = (vx.qv || {}).m;
  const opts = sel => `<option value="0" ${sel === 0 ? 'selected' : ''}>ทั่วไป (ไม่ผูกกับคน · เล่นเฉพาะ VTR)</option><option value="-1" ${sel === -1 ? 'selected' : ''}>พื้นหลังหน้ารายชื่อ</option><option value="-2" ${sel === -2 ? 'selected' : ''}>ฉากเปิด VTR (ขึ้นก่อน VTR)</option><option value="-3" ${sel === -3 ? 'selected' : ''}>ฉากปิด VTR (ขึ้นตอนกดปิด)</option>` + p.C.filter(cc => cc.id === sel || !used.has(cc.id)).map(cc => `<option value="${cc.id}" ${sel === cc.id ? 'selected' : ''}>${esc(cc.no)} ${esc(cc.country || cc.name)}</option>`).join('');
  const used = new Set(items.filter(y => y.cid > 0).map(y => y.cid)); // คนที่มี VTR แล้ว (1 คน = 1 ไฟล์) ไม่โชว์ในช่องเลือกของไฟล์อื่น
  const _rc = {}, pn = items.map(x => (_rc[x.rid] = (_rc[x.rid] || 0) + 1)); // ลำดับของไฟล์ภายในรอบของมันเอง
  const num = (k, w) => `<input type="number" data-vc="${k}" min="0" step="0.1" value="${c[k]}" style="width:${w || 74}px">`;
  const lbl = 'display:flex;gap:6px;align-items:center;margin:6px 0 0;color:var(--ink)';
  const sfc = FOLD['sub:vtrfiles'] !== false; // รายการไฟล์: ย่อไว้ก่อน จนกว่าจะกดขยายเอง
  return `<div class="box" data-need-any="edit,screen,advance"><h2>VTR และรูปประกาศเข้ารอบ · รอบ: ${esc(rd.name)}</h2>
    <p class="mu" style="margin:0 0 8px">อัปรูป 16:9 ที่มีชื่ออยู่ในรูปแล้ว แล้วเลือกว่าเป็นของใคร ไฟล์ที่อัปครั้งเดียวใช้ได้ทุกรอบ (คนที่ตกรอบแล้วจะไม่ขึ้นในรอบถัดไปเอง · วิดีโอ/รูปทั่วไปจะเล่นทุกรอบ ลบออกถ้าไม่อยากให้เล่น) รูปชุดเดียวใช้ทั้งตอนประกาศเข้ารอบ (วิ่งสุ่ม → ค้างรูปคนที่ประกาศ) และใน VTR (คนที่ไม่เข้ารอบจะถูกตัดออก) วิดีโอและรูปทั่วไปเล่นเฉพาะใน VTR</p>
    <div data-need="edit"><label class="btn" style="display:inline-block;cursor:pointer;padding:8px 14px;border:1px solid var(--bd);border-radius:10px">＋ เพิ่มรูป / วิดีโอ<input type="file" id="vf" accept="image/*,video/*,.mov,.mp4,.webm" multiple hidden></label> <span id="vst" class="mu"></span></div>
    <div class="sf${sfc ? ' c' : ''}" data-sf="vtrfiles">รายการไฟล์ (${items.filter(x => x.cid !== -10 && x.cid !== -20).length} ไฟล์)</div><div class="sfb" ${sfc ? 'hidden' : ''}>    ${sfc ? '' : items.length ? items.map((x, i) => x.cid === -10 || x.cid === -20 ? '' : `<div class="ci" style="align-items:center;margin-top:8px"><div class="l" style="gap:10px;min-width:0">${x.k === 'i' ? `<img src="${esc(tU(x))}" loading="lazy" decoding="async" alt="" style="width:96px;height:54px;object-fit:cover;border-radius:6px;background:#000;flex:none">` : '<div style="width:96px;height:54px;border-radius:6px;background:#000;color:#fff;display:flex;align-items:center;justify-content:center;font-size:12px;flex:none">วิดีโอ</div>'}<div style="min-width:0"><div class="mu" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${pn[i]}. ${esc(x.name)}${x.rid !== rd.id ? ` <span style="opacity:.7">(จากรอบ: ${esc((p.rounds.find(r => r.id === x.rid) || {}).name || '-')})</span>` : ''}</div><div data-need="edit" style="display:flex;gap:6px;flex-wrap:wrap;margin-top:4px"><input type="number" data-vi="pos" data-id="${x.id}" min="1" max="${_rc[x.rid]}" step="1" value="${pn[i]}" style="width:64px" title="ลำดับที่ — พิมพ์เลขที่ต้องการแล้วกด Enter ไฟล์จะย้ายไปอยู่ตำแหน่งนั้นทันที"><select data-vi="cid" data-id="${x.id}" style="max-width:210px">${opts(x.cid)}</select>${x.k === 'i' ? `<input type="number" data-vi="sec" data-id="${x.id}" min="0" step="0.5" placeholder="วินาที" value="${x.sec || ''}" style="width:84px" title="เวลาค้างของรูปนี้ใน VTR ว่าง = ใช้ค่ากลาง">` : ''}</div></div></div><div class="btns" data-need="edit"><button data-a="vmv" data-id="${x.id}" data-v="up">↑</button><button data-a="vmv" data-id="${x.id}" data-v="down">↓</button><button class="d" data-a="vdl" data-id="${x.id}">ลบ</button></div></div>`).join('') : '<p class="mu" style="margin:8px 0 0">ยังไม่มีไฟล์</p>'}</div>
    <div data-need="edit" style="margin-top:12px;padding-top:10px;border-top:1px solid var(--bd)">
      <div class="mu" style="margin-top:6px">รูปแบบประกาศเข้ารอบ (การ์ดชื่อ / สุ่มรูป / สุ่มรูปแล้วโชว์ตัว) ตั้งที่การ์ดของแต่ละรอบในกล่อง "รอบ"</div>
      <div class="row" style="align-items:center;margin-top:6px"><span class="mu">รูปคนเข้ารอบค้าง</span>${num('hold')}<span class="mu">วินาที แล้วกลับไปวิ่งสุ่มคนที่เหลือ</span></div>
      <div class="row" style="align-items:center;margin-top:6px"><span class="mu">ประกาศครบแล้วขึ้นรายชื่อ เรียงตาม</span><select data-vc="lo"><option value="ann" ${c.lo !== 'az' ? 'selected' : ''}>ลำดับเข้ารอบ</option><option value="az" ${c.lo === 'az' ? 'selected' : ''}>ตัวอักษร</option></select></div>
      <div class="row" style="align-items:center;margin-top:6px"><span class="mu">แต่ละบรรทัดในรายชื่อแสดง</span><select data-vc="ll"><option value="both" ${c.ll !== 'country' && c.ll !== 'name' ? 'selected' : ''}>ประเทศ (ตัวใหญ่) + ชื่อผู้เข้าประกวด (ตัวเล็กชิดขวา)</option><option value="country" ${c.ll === 'country' ? 'selected' : ''}>ประเทศอย่างเดียว</option><option value="name" ${c.ll === 'name' ? 'selected' : ''}>ชื่อผู้เข้าประกวดอย่างเดียว</option></select></div>
      <div class="row" style="align-items:center;margin-top:6px"><span class="mu">รายชื่อค้าง</span>${num('ls')}<span class="mu">วินาที (0 = ค้างจนกว่าจะสั่ง)</span></div>
      <label style="${lbl}"><input type="checkbox" data-vc="au" ${c.au ? 'checked' : ''} style="width:auto"> เข้า VTR อัตโนมัติหลังรายชื่อขึ้น</label>
      <div class="row" style="align-items:center;margin-top:6px"><span class="mu">รูปใน VTR ค้างชิ้นละ</span>${num('is')}<span class="mu">วินาที (วิดีโอเล่นจนจบ)</span></div>
      <div class="row" style="align-items:center;margin-top:6px"><span class="mu">เฟดดำเข้า</span>${num('fi', 60)}<span class="mu">ออก</span>${num('fo', 60)}<span class="mu">เฟดข้ามชิ้น</span>${num('fx', 60)}<span class="mu">วินาที</span></div>
      <div class="row" style="align-items:center;margin-top:6px"><span class="mu">เฟดดำก่อนขึ้นรูปคนที่ประกาศเข้ารอบ (ออก/เข้าช่วงละ)</span>${num('hf', 60)}<span class="mu">วินาที (0 = สลับทันที)</span></div>
      <label style="${lbl}"><input type="checkbox" data-vc="zm" ${c.zm ? 'checked' : ''} style="width:auto"> รูปใน VTR ซูมเข้าช้าๆ</label>
    </div>
    <div class="btns" data-need-any="screen,advance" style="margin-top:12px"><button class="p" data-a="vplay">▶ เล่น VTR (จบแล้วเฟดออกเอง)</button><button data-a="vopen">▶ เปิด VTR วนค้าง</button><button class="d" data-a="vclose">■ ปิด VTR</button>${qm ? `<span class="ok">· ${VQ[qm] || ''}</span>` : ''}</div>
    <p class="mu" style="margin:6px 0 0">ฉากเปิด/ปิด VTR: อัปรูปแล้วเลือกช่อง "ฉากเปิด VTR" / "ฉากปิด VTR" · ใช้อันที่อัปล่าสุด ค้างตามช่อง "วินาที" ของรูปนั้น (วิดีโอเล่นจนจบ)</p>
  </div>${judgeV(p, rd, qm)}${clipV(p)}`;
}
// กล่อง VTR กรรมการ: อัปแยกจาก VTR ปกติ (ไฟล์ cid = -10) จึงไม่ถูกเล่นตอนกด "เปิด VTR" เด็ดขาด
function judgeV(p, rd, qm) {
  const vx = p.vx || {cfg: {}, items: [], qv: {}}, all = vx.items || [], jl = all.filter(x => x.cid === -10);
  return `<div class="box" data-need-any="edit,screen,advance"><h2>VTR กรรมการ (แนะนำกรรมการ)</h2>
    <p class="mu" style="margin:0 0 8px">ใช้เฉพาะตอนกด "แนะนำกรรมการ" · ไฟล์ในกล่องนี้ <b>ไม่ขึ้นใน VTR ปกติ</b> · เรียงตามลำดับในรายการ · เฟด/ซูมใช้ค่าเดียวกับ VTR ของรอบนี้ · กดถัดไปเองทีละคน กดถัดไปหลังคนสุดท้ายจะเฟดดำออก</p>
    <div data-need="edit"><label class="btn" style="display:inline-block;cursor:pointer;padding:8px 14px;border:1px solid var(--bd);border-radius:10px">＋ เพิ่มรูป / วิดีโอกรรมการ<input type="file" id="vfj" accept="image/*,video/*,.mov,.mp4,.webm" multiple hidden></label> <span id="vstj" class="mu"></span></div>
    ${jl.length ? jl.map((x, i) => `<div class="ci" style="align-items:center;margin-top:8px"><div class="l" style="gap:10px;min-width:0">${x.k === 'i' ? `<img src="${esc(tU(x))}" loading="lazy" decoding="async" alt="" style="width:96px;height:54px;object-fit:cover;border-radius:6px;background:#000;flex:none">` : '<div style="width:96px;height:54px;border-radius:6px;background:#000;color:#fff;display:flex;align-items:center;justify-content:center;font-size:12px;flex:none">วิดีโอ</div>'}<div class="mu" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${i + 1}. ${esc(x.name)}</div></div><div class="btns" data-need="edit"><button data-a="jmv" data-id="${x.id}" data-v="up">↑</button><button data-a="jmv" data-id="${x.id}" data-v="down">↓</button><button class="d" data-a="vdl" data-id="${x.id}">ลบ</button></div></div>`).join('') : '<p class="mu" style="margin:8px 0 0">ยังไม่มีไฟล์กรรมการ</p>'}
    <div class="btns" data-need-any="screen,advance" style="margin-top:12px"><button class="p" data-a="iopen">▶ แนะนำกรรมการ</button><button data-a="iprev">◀ ก่อนหน้า</button><button data-a="inext">ถัดไป ▶</button><button class="d" data-a="iclose">■ ปิด</button>${qm === 'judge' ? `<span class="ok">· คนที่ ${((vx.qv || {}).ji || 0) + 1} / ${jl.length}</span>` : ''}</div>
  </div>`;
}
// กล่อง VTR แยก: คลิป/รูปที่กดเล่นทีละอัน ไม่ผูกกับรอบหรือผู้เข้าประกวด (ไฟล์ cid = -20) · กดเล่นแล้วเฟดเข้า เล่นอันเดียวจนจบ แล้วเฟดออกเอง
function clipV(p) {
  const vx = p.vx || {cfg: {}, items: [], qv: {}}, cl = (vx.items || []).filter(x => x.cid === -20), qv = vx.qv || {}, playing = qv.m === 'vtr' && qv.clip ? cl.find(x => x.id === +qv.clip) : null;
  const th = x => x.k === 'i' ? `<img src="${esc(tU(x))}" loading="lazy" decoding="async" alt="" style="width:96px;height:54px;object-fit:cover;border-radius:6px;background:#000;flex:none">` : '<div style="width:96px;height:54px;border-radius:6px;background:#000;color:#fff;display:flex;align-items:center;justify-content:center;font-size:12px;flex:none">วิดีโอ</div>';
  return `<div class="box" data-need-any="edit,screen,advance"><h2>VTR แยก (กดเลือกเล่นทีละอัน)</h2>
    <p class="mu" style="margin:0 0 8px">อัปคลิปหรือรูปได้หลายอัน ไม่ผูกกับรอบหรือผู้เข้าประกวด · กด ▶ อันไหน จอไลฟ์จะเฟดเข้า เล่นอันนั้นอันเดียวจนจบ แล้วเฟดออกเอง · <b>ไม่ปนใน VTR ปกติ</b> · รูปค้างตามช่อง "วินาที" (เว้นว่าง/0 = ใช้ค่าของรอบนี้) · กด ▶ อันใหม่ระหว่างเล่น = เฟดข้ามไปอันใหม่</p>
    <div data-need="edit"><label class="btn" style="display:inline-block;cursor:pointer;padding:8px 14px;border:1px solid var(--bd);border-radius:10px">＋ เพิ่มรูป / วิดีโอ<input type="file" id="vfc" accept="image/*,video/*,.mov,.mp4,.webm" multiple hidden></label> <span id="vstc" class="mu"></span></div>
    ${cl.length ? cl.map((x, i) => `<div class="ci" style="align-items:center;margin-top:8px"><div class="l" style="gap:10px;min-width:0">${th(x)}<div style="min-width:0"><div class="mu">${i + 1}.</div><input type="text" data-vi="name" data-id="${x.id}" value="${esc(x.name)}" maxlength="80" data-need="edit" style="width:100%;max-width:260px">${x.k === 'i' ? `<div class="row" data-need="edit" style="align-items:center;margin-top:4px"><span class="mu">ค้าง</span><input type="number" data-vi="sec" data-id="${x.id}" min="0" step="0.5" value="${x.sec || ''}" placeholder="ค่ารอบ" style="width:72px"><span class="mu">วินาที</span></div>` : ''}</div></div><div class="btns"><span data-need-any="screen,advance"><button class="p" data-a="cplay" data-id="${x.id}">${playing && playing.id === x.id ? '▶ เล่นซ้ำ' : '▶ เล่น'}</button></span><span data-need="edit"><button class="d" data-a="vdl" data-id="${x.id}">ลบ</button></span></div></div>`).join('') : '<p class="mu" style="margin:8px 0 0">ยังไม่มีไฟล์ (กด ＋ เพิ่มรูป / วิดีโอ)</p>'}
    <div class="btns" data-need-any="screen,advance" style="margin-top:12px"><button class="d" data-a="cstop">■ หยุด / เฟดออก</button>${playing ? `<span class="ok">· กำลังเล่น: ${esc(playing.name)}</span>` : ''}</div>
  </div>`;
}
const b64 = blob => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1] || ''); r.onerror = () => rej(new Error('อ่านไฟล์ไม่ได้')); r.readAsDataURL(blob); });
async function imgToJpeg(f) {
  const bmp = await createImageBitmap(f), s = Math.min(1, 1920 / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas'); // ย่อตามด้านยาว (รูปแนวตั้งก็ไม่ใหญ่เกิน)
  c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s);
  const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, c.width, c.height); x.drawImage(bmp, 0, 0, c.width, c.height);
  for (const q of [.88, .8, .72, .64, .55, .45, .35]) { const b = await new Promise(r => c.toBlob(r, 'image/jpeg', q)); if (b && b.size <= 8e5) return b; } // เป้าหมายไม่เกิน ~800 KB ต่อรูป
  throw new Error('รูปใหญ่เกินไป ลดขนาดรูปแล้วลองใหม่');
}
async function mkThumb(blob) {
  const bmp = await createImageBitmap(blob), s = Math.min(1, 320 / bmp.width), c = document.createElement('canvas');
  c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s); c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  return await new Promise(r => c.toBlob(r, 'image/jpeg', .7));
}
let thBusy = false; // สร้างรูปย่อให้ไฟล์เก่าที่ยังไม่มี ทีละไฟล์ ตอนกางรายการไฟล์ (ทำครั้งเดียวต่อไฟล์)
async function thBackfill() {
  if (thBusy) return; thBusy = true;
  try {
    for (const x of (((ST.p || {}).vx || {}).items || []).filter(y => y.k === 'i' && !y.th)) {
      try { const b = await (await fetch(x.u)).blob(); await api('admin/vthumb', {id: x.id, data: await b64(await mkThumb(b))}); x.th = true; } catch (e) {}
    }
    try { await load(); } catch (e) {} render();
  } finally { thBusy = false; }
}
// อุ่นแคชฝั่งเซิร์ฟเวอร์ด้วยการขอไฟล์ที่เพิ่งอัปด้วย URL (?v=) เดียวกับที่หน้า display ใช้ · วิดีโอขอไล่ทีละก้อนแบบ Range เหมือนที่เบราว์เซอร์ขอ · ทำเบื้องหลัง ไม่รอ
function warmVtr(u, kind, size) {
  if (!u) return;
  if (kind === 'img') { fetch(u).then(r => r.arrayBuffer()).catch(() => {}); return; }
  (async () => { for (let s = 0; s < size; s += 600000) { try { await (await fetch(u, {headers: {Range: `bytes=${s}-`}})).arrayBuffer(); } catch (e) { break; } } })();
}
let vBusy = false;
async function vtrUpload(files, cid = 0) {
  if (vBusy || !files.length) return; vBusy = true;
  const rid = ST.p.round, say = t => { const el = $(cid === -10 ? '#vstj' : cid === -20 ? '#vstc' : '#vst'); if (el) el.textContent = t; }, CH = 600000, bad = [], n = files.length; let ok = 0;
  try {
    for (let k = 0; k < n; k++) {
      const f = files[k], tag = `[${k + 1}/${n}] ${f.name}`;
      try {
        let kind, blob = f, mime = '';
        if ((f.type || '').startsWith('image/')) { kind = 'img'; say(tag + ': กำลังย่อรูป…'); blob = await imgToJpeg(f); }
        else if ((f.type || '').startsWith('video/') || /\.(mp4|mov|m4v|webm)$/i.test(f.name)) { kind = 'vid'; mime = f.type === 'video/webm' ? 'video/webm' : 'video/mp4'; if (f.size > 6e7) throw new Error('วิดีโอใหญ่เกิน 60 MB'); }
        else throw new Error('ไฟล์ไม่รองรับ');
        const total = Math.max(1, Math.ceil(blob.size / CH)), r = await api('admin/vnew', {rid, kind, mime, size: blob.size, name: f.name, cid});
        const putCh = async i => api('admin/vput', {id: r.id, idx: i, total, data: await b64(blob.slice(i * CH, (i + 1) * CH))});
        const rest = [...Array(total - 1).keys()]; let dn = 0, fail = null; say(`${tag}: 0/${total}`);
        await Promise.all(Array.from({length: Math.min(3, rest.length)}, async () => { while (rest.length && !fail) { const i = rest.shift(); try { await putCh(i); say(`${tag}: ${++dn}/${total}`); } catch (e) { fail = e; } } }));
        if (fail) throw fail;
        await putCh(total - 1); say(`${tag}: ${total}/${total}`);
        if (kind === 'img') { try { await api('admin/vthumb', {id: r.id, data: await b64(await mkThumb(blob))}); } catch (e) {} }
        ok++; try { await load(); } catch (e) {} render(); // ให้เห็นรูปที่อัปเสร็จแล้วทีละไฟล์
        try { const it2 = (((ST.p || {}).vx || {}).items || []).find(y => y.id === r.id); if (it2) warmVtr(it2.u, kind, blob.size); } catch (e) {}
      } catch (e) { bad.push(f.name + ': ' + e.message); }
    }
  } finally {
    vBusy = false; say(''); try { await load(); } catch (e) {} render();
    if (bad.length) alert(`อัปสำเร็จ ${ok}/${n} ไฟล์\nไม่สำเร็จ:\n` + bad.join('\n'));
  }
}
const GM = {'': 'ไม่ใช้ (คัดตามคะแนนรวมเหมือนเดิม)', all: 'ประกาศรวมทุกทวีป (ต่อเนื่อง ไม่แยกทวีป)', grp: 'ประกาศทีละทวีป (ขึ้นรายชื่อทั้งทวีปพร้อมกัน)', one: 'ประกาศทีละประเทศ เรียงตามทวีป (ใต้ชื่อโชว์ชื่อทวีป)', rr: 'ประกาศวนทวีป ทวีปละ 1 ประเทศ สลับไปเรื่อย ๆ'};
/* รอบแบทเทิล: สุ่มจับคู่แล้วล็อกทันที · กรรมการให้คะแนน 2 คนในคู่พร้อมกัน · จอขึ้นการ์ดชื่อซ้าย-ขวา + ดาวกลาง */
function lBox(p, x) {
  const cur = (p.lnk || {})[x.id] || 0;
  return `<div data-need="advance" style="margin:8px 0 0;padding:8px;border:1px solid var(--bd);border-radius:10px"><b>🔗 รอบรวม (ให้คะแนน 2 รอบต่อเนื่อง ผู้เข้าประกวดคนเดิม)</b><div class="mu" style="margin:4px 0">กรรมการให้คะแนนรอบนี้ก่อน ส่งครบแล้วระบบเปิดคะแนนและเปิดให้คะแนนรอบที่ 2 ให้เอง · จอขึ้นเลขเฉลี่ยทีละรอบ · ตารางและอันดับแยกรอบเหมือนเดิม</div><div class="row" style="align-items:center"><span class="mu">รอบที่ 2:</span><select data-lnk="${x.id}"><option value="0">ไม่ใช้รอบรวม</option>${p.rounds.filter(r => r.id !== x.id).map(r => `<option value="${r.id}" ${cur === r.id ? 'selected' : ''}>${esc(r.name)}</option>`).join('')}</select><button data-a="lnkset" data-id="${x.id}">บันทึก</button></div></div>`;
}
function bBox(p, x) {
  const pr = (p.bat || {})[x.id] || [], nm = id => { const c = p.C.find(z => z.id === id); return c ? esc(c.country ? c.country + ' · ' + c.name : c.name) : '(ลบแล้ว)'; };
  return `<div data-need="advance" style="margin:8px 0 0;padding:8px;border:1px solid var(--bd);border-radius:10px"><b>⚔️ รอบแบทเทิล (ให้คะแนน 2 คนพร้อมกัน)</b>`
    + (pr.length ? `<p class="mu" style="margin:6px 0 4px">🔒 คู่ถูกล็อกแล้ว ${pr.length} คู่ · ไล่ตามลำดับคู่ ทีละคู่ (เลือกคนไหนในคู่ก็ขึ้นทั้งสองคน)</p>${pr.map((q, i) => `<div class="ci"><div class="l"><b style="color:var(--gold)">${i + 1}</b>&nbsp; ${nm(q[0])} <span class="mu">&nbsp;⭐&nbsp;</span> ${nm(q[1])}</div></div>`).join('')}<div class="row" style="margin-top:6px"><button class="d" data-a="bclear" data-id="${x.id}">ปลดล็อก / ล้างคู่</button></div>`
      : `<p class="mu" style="margin:6px 0 4px">ยังไม่ได้จับคู่ · กดแล้วระบบสุ่มทั้งรอบและล็อกคู่ไว้ทันที ถ้าจำนวนคนเป็นเลขคี่ จะเหลือ 1 คนให้คะแนนเดี่ยวตามปกติ · ถ้าไม่จับคู่ รอบนี้เป็นรอบปกติ</p><div class="row"><button data-a="bdraw" data-id="${x.id}">🎲 สุ่มคู่และล็อก</button></div>`) + '</div>';
}
/* คัดผู้เข้ารอบรายทวีป: ทวีปละกี่คน + รูปแบบประกาศ + ลำดับทวีป (ใช้เฉพาะรอบที่ตั้ง) */
function gBox(p, x, c) {
  const labels = [...new Set(p.C.map(grpOf).filter(Boolean))].sort();
  return `<div data-need="advance" style="margin:8px 0 0;padding:8px;border:1px solid var(--bd);border-radius:10px"><b>🌏 คัดผู้เข้ารอบรายทวีป</b>
    <div class="row" style="margin-top:6px;align-items:center"><span class="mu">รูปแบบ</span><select data-gm="${x.id}">${Object.keys(GM).map(k => `<option value="${k}" ${c.gm === k ? 'selected' : ''}>${GM[k]}</option>`).join('')}</select></div>
    <div class="row" style="margin-top:6px;align-items:center"><span class="mu">ทวีปละ</span><input data-gn="${x.id}" type="number" min="0" max="1000" step="1" value="${c.gn || ''}" placeholder="กี่คน" style="max-width:100px;flex:none"><span class="mu">คน (รวมที่นั่ง Popular Vote ของทวีปนั้น · เปิด/ปิดที่ติ๊ก "ที่นั่ง Popular Vote" ด้านล่าง)</span></div>
    <div class="row" style="margin-top:6px;align-items:center"><span class="mu">ลำดับทวีป</span><input data-go="${x.id}" value="${esc((c.go || []).join(', '))}" placeholder="เช่น ASIA, EUROPE, AFRICA (ว่าง = เรียงตัวอักษร)"></div>
    <p class="mu" style="margin:6px 0 0">${labels.length ? 'ทวีป/ประเภทที่มีตอนนี้: <b>' + labels.map(esc).join(', ') + '</b> · ที่ไม่ได้ใส่ในลำดับจะต่อท้ายตามตัวอักษร' : 'ยังไม่มีใครมีทวีป/ประเภท — ใส่ที่รายชื่อผู้เข้าประกวด (ปุ่ม "แก้ไขชื่อ/เลขที่/รูป เป็นช่อง")'} · ใช้กับรอบที่ประกาศเข้ารอบเท่านั้น ลำดับให้คะแนนยังเรียงตามเลขที่/ตัวอักษรตามเดิม</p>
    <div class="row" style="margin-top:6px"><button data-a="gset" data-id="${x.id}">บันทึกการคัดรายทวีป</button></div></div>`;
}
function qRoundCfg(p, x) {
  const c = qcfgOf(p, x.id), vc = vxCfg(p, x.id), am = vc.rv ? (vc.sh ? 2 : 1) : 0;
  const amBox = `<div data-need="edit" style="margin-top:6px"><div class="row" style="align-items:center"><span class="mu">รูปแบบประกาศเข้ารอบ</span><select data-am="${x.id}"><option value="0" ${am === 0 ? 'selected' : ''}>ประกาศแบบการ์ดชื่อ</option><option value="1" ${am === 1 ? 'selected' : ''}>ประกาศแบบสุ่มรูป (ไม่โชว์ตัว)</option><option value="2" ${am === 2 ? 'selected' : ''}>ประกาศแบบสุ่มรูปแล้วโชว์ตัว</option></select></div></div>`;
  return amBox + gBox(p, x, c) + bBox(p, x) + lBox(p, x) + `<div data-need="advance" style="margin-top:6px"><div class="row" style="align-items:center"><span class="mu">ผู้เข้ารอบ</span><input data-qn="${x.id}" type="number" min="0" max="1000" step="1" value="${c.n0 || ''}" placeholder="ว่าง = ไม่คัด" style="max-width:110px;flex:none"><span class="mu">คน</span><label style="margin:0;color:var(--ink);display:flex;gap:6px;align-items:center"><input type="checkbox" data-qp="${x.id}" ${c.pv ? 'checked' : ''} style="width:auto"> ที่นั่ง Popular Vote</label><span class="mu">รางวัล Social Media</span><select data-qs="${x.id}"><option value="0">ไม่มี</option>${p.C.filter(k => inR(p, x.id, k)).map(k => `<option value="${k.id}" ${c.sm === k.id ? 'selected' : ''}>${esc(k.no)} ${esc(k.country || k.name)}</option>`).join('')}</select><button data-a="qset" data-id="${x.id}">บันทึก</button></div><label style="margin:6px 0 0;color:var(--ink);display:flex;gap:6px;align-items:center"><input type="checkbox" data-qm="${x.id}" ${c.nm ? 'checked' : ''} style="width:auto"> ไม่แสดงคะแนน</label><label style="margin:6px 0 0;color:var(--ink);display:flex;gap:6px;align-items:center"><input type="checkbox" data-qg="${x.id}" ${c.ge ? 'checked' : ''} style="width:auto"> จบกลุ่มที่รอบนี้ (รอบถัดไปไม่เอาคะแนนรอบนี้มารวม แม้ไม่ได้คัดคน)</label><label style="margin:6px 0 0;color:var(--ink);display:flex;gap:6px;align-items:center"><input type="checkbox" data-qj="${x.id}" ${c.jc ? 'checked' : ''} style="width:auto"> ปิดรับคะแนนกรรมการรอบนี้ (กรรมการลงไม่ได้ จนกว่าจะเปิดรับ)</label><div style="margin:8px 0 0;padding:8px;border:1px solid var(--bd);border-radius:10px"><label style="margin:0;color:var(--ink);display:flex;gap:6px;align-items:center"><input type="checkbox" data-pkr="${x.id}" ${c.pk ? 'checked' : ''} style="width:auto"> โหมดติ๊กเลือกคน (กรรมการติ๊กเลือกคนที่ผ่าน แทนการกดคะแนน)</label><div class="row" style="margin-top:6px;align-items:center"><span class="mu">กรรมการเลือกได้</span><input data-pkn="${x.id}" type="number" min="0" max="1000" step="1" value="${c.pn || ''}" placeholder="ว่าง = ไม่จำกัด" style="max-width:110px;flex:none"><span class="mu">คน ต่อกรรมการ 1 ท่าน</span><button data-a="pkset" data-id="${x.id}">บันทึก</button></div><p class="mu" style="margin:6px 0 0">เปิดแล้ว กรรมการจะเห็นรายชื่อผู้เข้าประกวดที่เหลือในรอบนี้ทั้งหมดให้ติ๊ก (ไม่ต้องรอแอดมินเลือกคนขึ้นจอทีละคน) ส่งแล้วล็อก · การคัดผู้เข้ารอบจะเรียงตามจำนวนกรรมการที่เลือกคนนั้น</p></div>${p.rounds[0] && p.rounds[0].id !== x.id ? `<div style="margin:8px 0 0;padding:8px;border:1px solid var(--bd);border-radius:10px"><div class="mu" style="margin-bottom:6px">ลำดับให้คะแนนรอบนี้</div><div class="btns" style="margin:0"><button data-a="qord" data-id="${x.id}" data-v="n" class="${c.ob === 'n' ? 'p' : ''}">${c.ob === 'n' ? '● ' : '○ '}ให้คะแนนเรียงตามเลขที่</button><button data-a="qord" data-id="${x.id}" data-v="a" class="${c.ob !== 'n' ? 'p' : ''}">${c.ob !== 'n' ? '● ' : '○ '}ให้คะแนนเรียงลำดับเข้ารอบก่อนหน้า</button></div>${c.ob !== 'n' && !(p.ordR || []).includes(x.id) ? '<p class="mu" style="margin:6px 0 0">ยังไม่มีลำดับประกาศจากรอบก่อน → ตอนนี้เรียงตามเลขที่ไปก่อน</p>' : ''}</div>` : ''}<p class="mu" style="margin:2px 0 0">รอบที่ตั้งจำนวนผู้เข้ารอบจะจบกลุ่มเอง · รอบที่ไม่คัดคน (ทุกคนผ่าน) คะแนนจะรวมกับรอบถัดไปในตารางสรุป</p>${c.nm ? '<p class="mu" style="margin:2px 0 0">กรรมการให้คะแนนปกติและเข้าตารางสรุปปกติ · คนสุดท้ายเฟดแล้ว ถ้ากรรมการส่งครบ จะซ่อนจอแล้วไปรอบถัดไปเอง (ถ้าตั้งจำนวนผู้เข้ารอบไว้ จะรอประกาศเข้ารอบก่อน) · ต้องตั้ง "การ์ดชื่อ" (วินาที) มากกว่า 0</p>' : ''}</div>`;
}
function annBar(p) {
  return `<div class="noprint" style="margin:6px 0 10px;padding:8px;border:1px dashed var(--bd);border-radius:10px"><div class="row" style="align-items:center;margin-bottom:4px"><span class="mu">ขนาดการ์ดประกาศบนจอ (% · 100 = ปกติ)</span><input id="annScale" type="number" min="30" max="200" value="${p.annScale || 100}" style="max-width:90px;flex:none"><button data-a="annScale">บันทึก</button></div><div class="row noprint" style="align-items:center;margin:6px 0 2px"><span class="mu">ป้าย Winner (ว่าง = ค่าเริ่มต้น) · ป้ายรองชนะเลิศอันดับ 1–9 ล็อกไว้ ขึ้นแทนข้อความเล็กใต้เส้น (ชื่อใหญ่ → แทนชื่อประเทศ / ประเทศใหญ่ → แทนชื่อคน) รูปแบบบนจอตามตั้งค่า "ก่อนเปิดคะแนน จอแสดง" · กล่องประกาศไม่แสดงรูป</span></div><div class="row"><input id="lblW" placeholder="WINNER" value="${esc(p.lblW || '')}" maxlength="40"><button data-a="annLbls" style="flex:none">บันทึกป้าย Winner</button></div><div class="row" style="align-items:center;margin:6px 0 2px"><span class="mu">ประกาศผลกี่คน (1–10)</span><input id="winN" type="number" min="1" max="10" step="1" value="${p.winN || 3}" style="max-width:90px;flex:none"></div><label class="mu" style="display:flex;gap:6px;align-items:center;margin:4px 0"><input type="checkbox" id="winSkip1" ${p.winSkip1 === 0 ? '' : 'checked'}> ข้ามรองอันดับ 1 (ประกาศรองอันดับ 2 แล้วประกาศผู้ชนะเลย)</label><div class="btns" style="margin-top:6px"><button data-a="annwin">🏆 ประกาศผล (รอง → Winner)</button><button class="p" data-a="ann" data-v="start">▶ เริ่มประกาศเข้ารอบ</button><button data-a="ann" data-v="stop">หยุดประกาศ</button>${p.annOn ? `<button data-a="prev">◀ ก่อนหน้า</button><button class="p" data-a="next">ถัดไป ▶</button>` : ''}</div>${p.annOn ? `<div style="margin-top:8px"><b>ลำดับประกาศ</b><ol style="margin:4px 0 0;padding-left:22px">${(p.annIds || []).map((id, i) => { const c = p.C.find(x => x.id === id); return c ? `<li style="${i === p.annI ? 'color:var(--gold);font-weight:700' : i < p.annI ? 'opacity:.5' : ''}">${esc(c.country ? c.country + ' · ' + c.name : c.name)}${i === p.annI ? ' ◀ กำลังขึ้นจอ' : i === p.annI + 1 ? ' (คนถัดไป)' : ''}</li>` : ''; }).join('')}</ol></div><div class="mu" style="margin-top:6px">กำลังประกาศเข้ารอบ: ขึ้นการ์ดแล้ว ${Math.max(0, p.annI + 1)}/${p.annN} คน · กด "ถัดไป" เพื่อขึ้นการ์ดคนต่อไป (การ์ดค้างตามเวลา "การ์ดชื่อ" ที่ตั้งไว้ แล้วเฟดหายเอง) · พอการ์ดคนสุดท้ายเฟดหาย ระบบจะซ่อนจอแล้วไปรอบถัดไปให้เอง (หรือกดถัดไปหลังคนสุดท้ายเพื่อจบทันที)</div>` : ''}</div>`;
}
// สรุปสถานะโหมดติ๊กเลือกคน: กรรมการส่งแล้วกี่คน ใครเลือกใครบ้าง ปุ่มปลดล็อก
function pkBox(p, rd, pl) {
  const aj = p.J.filter(j => !(rd.noJ || []).includes(j.id)), done = (p.pkJ || {})[rd.id] || [], cfg = pl.cfg, nmOf = id => { const c = p.C.find(x => x.id === id); return c ? esc(qdisp(c)) : ''; };
  return `<div style="margin:8px 0;padding:8px;border:1px solid var(--bd);border-radius:10px"><div><b>โหมดติ๊กเลือกคน</b> · กรรมการเลือกแล้ว <b>${aj.filter(j => done.includes(j.id)).length}/${aj.length}</b> ท่าน · เลือกได้ ${cfg.pn ? `ไม่เกิน <b>${cfg.pn}</b> คน` : 'ไม่จำกัดจำนวน'}</div>
    ${aj.map(j => { const ok = done.includes(j.id), ids = (p.pkBy || {})[rd.id + ':' + j.id] || []; return `<details style="margin-top:4px"><summary>${ok ? '<span class="ok">✓</span>' : '<span class="bad">✗</span>'} ${esc(j.name)} ${ok ? `<span class="mu">(เลือก ${ids.length} คน)</span>` : '<span class="mu">(ยังไม่ส่ง)</span>'}</summary>${ok ? `<div class="mu" style="margin:4px 0 0 18px">${ids.map(nmOf).join(' · ')}</div><div class="btns" style="margin:6px 0 0 18px"><button class="d" data-a="pkclear" data-jid="${j.id}">ปลดล็อกให้เลือกใหม่</button></div>` : ''}</details>`; }).join('')}
    ${aj.length && done.length < aj.length ? '<p class="bad" style="margin:6px 0 0">กรรมการยังเลือกไม่ครบ ผลด้านล่างคิดจากคนที่ส่งแล้วตอนนี้ (กด "รีเฟรชคะแนนล่าสุด" เพื่อดูล่าสุด)</p>' : ''}</div>`;
}
const qList = (pl, fn) => !pl.gm ? pl.pool.map(fn).join('') : pl.gOrder.map(g => { const m = pl.pool.filter(x => grpOf(x.c) === g), b = pl.byG[g] || {};
  return `<div class="mu" style="margin:12px 0 4px"><b style="color:var(--gold)">${esc(g || 'ไม่ระบุทวีป')}</b> · ${m.length} คน · เข้ารอบ <b style="color:var(--ink)">${(b.sel || []).length}</b> คน</div>` + m.map(fn).join(''); }).join('');
function qualV(p) {
  const rd = p.rounds.find(x => x.id === p.round); if (!rd) return '';
  const head = `<div class="box" data-need="advance"><h2>คัดผู้เข้ารอบ · ${esc(rd.name)}</h2>${annBar(p)}${p.undo && p.undo.rid === p.round ? '<div class="btns noprint" style="margin:6px 0 0"><button data-a="qundo">↩ ย้อนกลับการประกาศเข้ารอบล่าสุด</button></div>' : ''}`;
  const cfg = qcfgOf(p, rd.id), pl = qualPlan(p, rd.id), sel = qualSel(p, pl), nm = id => { const c = p.C.find(x => x.id === id); return c ? esc(qdisp(c)) : ''; };
  let h = head + `<p class="mu" style="margin:0 0 8px">${cfg.pk ? 'เรียงตามจำนวนกรรมการที่ติ๊กเลือกคนนั้นในรอบนี้ (เสมอ → คะแนนเฉลี่ย → โหวต) ' : 'เรียงตามคะแนนกรรมการเฉลี่ยของรอบนี้ '}แล้วตัดที่จำนวนที่ตั้ง · คนที่โหวตสูงสุดมีสิทธิ์พิเศษ: ถ้าอยู่ในอันดับที่ผ่านอยู่แล้วไม่ต้องทำอะไร ถ้าไม่ถึงจะได้เป็นที่นั่งสุดท้าย และคนอันดับสุดท้ายของคะแนนตกรอบแทน (ไม่ส่งสิทธิ์ต่อให้โหวตอันดับ 2) · เสมอที่ขอบตัด ดูโหวตก่อน ถ้ายังเท่ากันให้แอดมินติ๊กเลือกเอง · ผลนี้เห็นเฉพาะหน้าแอดมิน ยังไม่ขึ้นจอจนกว่าจะกด "ประกาศเข้ารอบ"</p>
    <p class="mu" style="margin:0 0 6px">ค่าที่ตั้งไว้: ${pl.gm ? `คัดรายทวีป ทวีปละ <b>${cfg.gn}</b> คน (รวมที่นั่ง Popular Vote ของทวีป) · ที่นั่ง Popular Vote <b>${cfg.pv ? 'เปิด' : 'ปิด'}</b> · ประกาศแบบ: <b>${esc(GM[cfg.gm])}</b>` : cfg.n0 ? `เข้ารอบ <b>${cfg.n0}</b> คน (รวมที่นั่ง Popular Vote) · ที่นั่ง Popular Vote <b>${cfg.pv ? 'เปิด' : 'ปิด'}</b>` : '<b>ไม่ได้ตั้งจำนวนผู้เข้ารอบ</b>'} · แก้ได้ที่กล่อง "รอบ" ด้านบน (ช่อง "ผู้เข้ารอบ" ของแต่ละรอบ)</p>`;
  if (cfg.pk) h += pkBox(p, rd, pl);
  if (cfg.gm && !pl.gm) h += `<p class="bad" style="margin:6px 0 0">ตั้งคัดรายทวีปไว้ แต่ยังไม่มีใครมีทวีป/ประเภท จึงคัดตามจำนวนรวมเหมือนเดิม (ใส่ทวีปที่รายชื่อผู้เข้าประกวด)</p>`;
  if (!pl.pool.length) return h + '<p class="mu">ไม่มีผู้เข้าประกวดเหลืออยู่ในรอบนี้</p></div>';
  if (pl.need) return h + '<p class="mu">รอบนี้ไม่ได้ตั้งจำนวนผู้เข้ารอบ = ไม่คัดคนออกอัตโนมัติ (รอบสุดท้ายก็ปล่อยว่างได้) ถ้าต้องการให้คัด ไปใส่จำนวนที่กล่อง "รอบ" ด้านบน</p></div>';
  const W = t => `<p class="bad" style="margin:6px 0 0">${t}</p>`;
  if (pl.from && pl.from.length) h += `<p class="mu" style="margin:6px 0 0">คิดคะแนนรวมจากรอบ: <b>${pl.from.map(esc).join(' + ')} + ${esc(rd.name)}</b> (รอบก่อนหน้าไม่ได้คัดคน ทุกคนผ่านมา จึงนับคะแนนรวมกัน)</p>`;
  if (pl.miss && !cfg.pk) h += W(`กรรมการยังให้คะแนนไม่ครบ ${pl.miss} คน จากทั้งหมด ${pl.pool.length} คน ผลด้านล่างคิดจากคะแนนที่มีตอนนี้ (ถ้ากรรมการบางท่านไม่มา กดประกาศได้เมื่อพร้อม)`);
  if (cfg.pv && pl.pvNone) h += W('ยังไม่ได้กรอกโหวตของรอบนี้ (แท็บโหวต) จึงยังไม่มีที่นั่ง Popular Vote ตอนนี้คัดจากคะแนนกรรมการล้วน');
  if (pl.pvTie.length) h += W(`โหวตสูงสุดเท่ากัน ${pl.pvTie.length} คน (${pl.pvTie.map(nm).join(', ')}) ระบบให้คนที่คะแนนกรรมการสูงกว่าก่อน ปรับติ๊กเองได้`);
  if (pl.tie.length) h += W(`เสมอที่ขอบตัดทั้งคะแนนและโหวต: ${pl.tie.map(nm).join(', ')} ระบบเรียงตามเลขที่ไว้ให้ก่อน แอดมินเลือกเองแล้วติ๊กแก้ได้`);
  if (pl.all) h += '<p class="mu" style="margin:6px 0 0">จำนวนที่ตั้งมากกว่าหรือเท่ากับคนที่เหลือในรอบนี้ ทุกคนเข้ารอบ</p>';
  h += `<div style="margin-top:8px">${qList(pl, (x, i) => { const c = x.c, t = pl.tag[c.id], on = sel.has(c.id), tie = pl.tie.includes(c.id);
    return `<div class="ci ${on ? '' : 'out'}"><div class="l"><input type="checkbox" data-q="${c.id}" ${on ? 'checked' : ''} style="width:auto;flex:none">${th(c.img, c.name)}<div style="min-width:0"><span class="mu">#${i + 1}</span> <b style="color:var(--gold)">${esc(c.no)}</b> ${esc(qdisp(c))}${t === 'sm' ? ' <span class="chip">Social Media</span>' : t === 'pv' ? ' <span class="chip">ที่นั่ง Popular Vote</span>' : t === 'pvin' ? ' <span class="chip">โหวตสูงสุด (อยู่ในอันดับที่ผ่านอยู่แล้ว)</span>' : ''}${tie ? ' <span class="chip" style="color:var(--bad)">เสมอที่ขอบตัด</span>' : ''}<div class="mu">${cfg.pk ? `กรรมการเลือก <b style="color:var(--ink)">${x.pk}</b>/${pl.nj} · ` : ''}เฉลี่ย ${x.avg == null ? '–' : fmtn(x.avg)} · ${cfg.pk ? '' : `กรรมการให้แล้ว ${x.cnt}/${pl.nj} · `}โหวต ${x.votes == null ? '–' : x.votes}</div></div></div></div>`; })}</div>
    <div class="mu" id="qcnt" style="margin-top:6px">${qualCnt(p, pl, sel)}</div>
    <div class="btns" style="margin-top:8px"><button class="p" data-a="qdo">▶ ประกาศเข้ารอบ</button><button data-a="qsave">บันทึกผลเข้า/ตกรอบ (ยังไม่ประกาศ)</button><button data-a="qreset">รีเซ็ตตามที่ระบบคำนวณ</button><button data-a="qreload">รีเฟรชคะแนนล่าสุด</button></div>
    <p class="mu">กด "ประกาศเข้ารอบ" ปุ่มเดียว: ระบบบันทึกว่าใครเข้า/ตกรอบ แล้วสุ่มลำดับและเริ่มประกาศบนจอเหมือนเดิม (กด "ถัดไป" ทีละคน) · หน้านี้ไม่รีเฟรชเอง ถ้ามีคะแนนเข้าเพิ่มให้กด "รีเฟรชคะแนนล่าสุด"</p></div>`;
  return h;
}
async function qualRun(announce) {
  try { await load(); } catch (e) {}
  const p = ST.p, pl = qualPlan(p, p.round), sel = qualSel(p, pl);
  if (!pl.pool.length) return alert('ไม่มีผู้เข้าประกวดเหลืออยู่ในรอบนี้');
  if (pl.need) return alert('ตั้งจำนวนผู้เข้ารอบก่อน แล้วกดบันทึก');
  if (!sel.size) return alert('ยังไม่ได้ติ๊กผู้เข้ารอบ');
  const out = pl.pool.filter(x => !sel.has(x.c.id));
  // เช็กลิสต์ก่อนประกาศ: เตือนในหน้าต่างยืนยันเดียวกัน (ไม่ขวาง กดตกลงต่อได้)
  const warns = [], tt = pl.tie || [];
  if (pl.miss) warns.push(`กรรมการยังให้คะแนนไม่ครบ ${pl.miss} คน (จากทั้งหมด ${pl.pool.length} คน)`);
  if (pl.gm) pl.gOrder.forEach(g => { const m = pl.pool.filter(x => grpOf(x.c) === g), want = Math.min(pl.cfg.gn, m.length), got = m.filter(x => sel.has(x.c.id)).length; if (got !== want) warns.push(`ทวีป ${g || 'ไม่ระบุ'}: ตั้งไว้ ${want} คน แต่ติ๊กอยู่ ${got} คน`); });
  else if (pl.cfg.n0 && !pl.all && sel.size !== pl.cfg.n0) warns.push(`ตั้งไว้เข้ารอบ ${pl.cfg.n0} คน แต่ติ๊กอยู่ ${sel.size} คน`);
  if (tt.length > 1 && tt.some(id => sel.has(id)) && tt.some(id => !sel.has(id))) warns.push('เสมอที่ขอบตัด (คะแนนและโหวตเท่ากัน) ตรวจอีกทีว่าเลือกถูกคนแล้ว: ' + pl.pool.filter(x => tt.includes(x.c.id)).map(x => qdisp(x.c)).join(', '));
  if (announce) {
    const vc = vxCfg(p, p.round);
    if (vc.rv) { const have = new Set(((p.vx || {}).items || []).filter(x => x.k === 'i' && x.cid > 0).map(x => x.cid)), nm = pl.pool.filter(x => sel.has(x.c.id) && !have.has(x.c.id)); if (nm.length) warns.push('ยังไม่มีรูปประกาศของ ' + nm.map(x => qdisp(x.c)).join(', ')); }
    if (p.annOn) warns.push('กำลังประกาศเข้ารอบอยู่ ถ้ากดต่อจะเริ่มประกาศใหม่ตั้งแต่ต้น');
  }
  if (!confirm((warns.length ? `⚠ มี ${warns.length} ข้อที่ควรเช็กก่อนประกาศ\n${warns.map(w => '• ' + w).join('\n')}\n\n` : '') + `เข้ารอบ ${sel.size} คน · ตกรอบ ${out.length} คน${out.length ? '\n(ตกรอบ: ' + out.map(x => qdisp(x.c)).join(', ') + ')' : ''}${announce ? '\nจากนั้นเริ่มประกาศเข้ารอบบนจอไลฟ์ทันที' : ''}\nตกลงไหม?`)) return render();
  try { await api('admin/qualify', {ids: [...sel]}); } catch (e) { alert(e.message); try { await load(); } catch (er) {} return render(); }
  QS = {round: 0, ids: null};
  if (announce) return act('annstart', {});
  try { await load(); } catch (e) {} render();
}
/* ---------- แก้ไขผู้เข้าประกวดเป็นช่อง (หลายคนพร้อมกัน) ---------- */
let EDC = null; // {pg, rows:[{id,no,country,name,img,o:{no,country,name}}]}
const edActive = p => { if (EDC && EDC.pg !== p.id) EDC = null; return !!EDC; };
const edChanged = r => r.no !== r.o.no || r.country !== r.o.country || r.name !== r.o.name || r.grp !== r.o.grp;
const edRowsV = () => '<div class="addr addh"><span>เลขที่</span><span>รูป</span><span>ประเทศ</span><span>ชื่อ</span><span>ทวีป/ประเภท</span><span></span></div>' + EDC.rows.map((r, i) => `<div class="addr"><input class="a-no" data-ei="${i}" data-ef="no" inputmode="numeric" placeholder="เลขที่" value="${esc(r.no)}"><div class="aph a-ph"><button class="ap" data-a="edph" data-id="${i}" title="เปลี่ยนรูป">${r.img ? `<img src="${r.img}" alt="">` : '+'}</button>${r.img ? `<button class="aphx" data-a="edphx" data-id="${i}" title="ลบรูป">×</button>` : ''}</div><input class="a-ct" data-ei="${i}" data-ef="country" placeholder="ประเทศ (ไม่บังคับ)" value="${esc(r.country)}"><input class="a-nm" data-ei="${i}" data-ef="name" placeholder="ชื่อ" value="${esc(r.name)}"><input class="a-gp" list="grpdl" data-ei="${i}" data-ef="grp" placeholder="ทวีป/ประเภท" value="${esc(r.grp)}"><span class="a-dl"></span></div>`).join('');
const refreshEd = () => { const t = $('#edt'); if (t) t.innerHTML = edRowsV(); };
const edSyncImgs = () => { EDC.rows.forEach(r => { const c = ST.p.C.find(x => x.id === r.id); if (c) r.img = c.img; }); };
function editBoxV(p) {
  return `<p class="mu" style="margin:0 0 8px">แก้เลขที่ ประเทศ ชื่อ ในช่องได้เลยหลายคนพร้อมกัน แล้วกด <b>บันทึกทั้งหมด</b> ครั้งเดียว · รูป: แตะวงกลมเพื่อเปลี่ยน กด × เพื่อลบ (รูปบันทึกทันทีที่เลือก/ลบ ไม่ต้องรอปุ่มบันทึก)</p><div id="edt">${edRowsV()}</div>
    <div class="row" style="margin-top:8px"><button class="p" data-a="edsave">บันทึกทั้งหมด</button><button data-a="edcancel">ยกเลิก</button></div>`;
}
function edStart(focusId) {
  const p = ST.p; EDC = {pg: p.id, rows: p.C.map(c => { const o = {no: String(c.no ?? ''), country: c.country || '', name: c.name, grp: c.grp || ''}; return {id: c.id, img: c.img, ...o, o}; })};
  render();
  if (focusId) setTimeout(() => { const i = EDC ? EDC.rows.findIndex(r => r.id === focusId) : -1, el = i >= 0 && document.querySelector(`[data-ei="${i}"][data-ef="name"]`); if (el) { el.scrollIntoView({block: 'center'}); el.focus(); } }, 0);
}
const FOLD_DEF = ['VTR และรูปประกาศเข้ารอบ', 'ล้างข้อมูลซ้อม', 'รหัส CO-ADMIN', 'สีและโลโก้บนจอไลฟ์', 'กรรมการ', 'ลิงก์จอไลฟ์สำหรับ OBS']; // ย่อไว้ให้ก่อนเมื่อยังไม่เคยกดเอง (กล่องที่ยาว/ไม่ได้ใช้บ่อย)
function foldInit() {
  let n = 0;
  app.querySelectorAll(':scope > .box > h2:first-child').forEach(h => {
    const bx = h.parentElement, ttl = h.textContent.split(' · ')[0].trim(), key = view + ':' + ttl, fb = document.createElement('div'); fb.className = 'fb';
    [...bx.childNodes].slice(1).forEach(nd => fb.appendChild(nd)); bx.appendChild(fb);
    h.classList.add('fold'); h.dataset.fk = key; n++;
    if (key in FOLD ? FOLD[key] : FOLD_DEF.includes(ttl)) { h.classList.add('c'); fb.hidden = true; }
  });
  const f1 = app.querySelector(':scope > .box > h2.fold');
  if (n > 1 && f1) f1.parentElement.insertAdjacentHTML('beforebegin', '<div class="row noprint" style="margin-bottom:10px"><button data-a="foldall" data-v="1">ย่อทั้งหมด</button><button data-a="foldall" data-v="0">ขยายทั้งหมด</button></div>');
}
function foldToggle(h) {
  const fb = h.nextElementSibling; if (!fb || !fb.classList.contains('fb')) return;
  const c = !fb.hidden; fb.hidden = c; h.classList.toggle('c', c); FOLD[h.dataset.fk] = c; saveFold(); fit(); if (c) h.scrollIntoView({block: 'nearest'});
}
function foldAll(on) {
  app.querySelectorAll('h2.fold').forEach(h => { const fb = h.nextElementSibling; if (!fb) return; fb.hidden = on; h.classList.toggle('c', on); FOLD[h.dataset.fk] = on; }); saveFold(); fit();
}
function manageV(p) {
  const rd = p.rounds.find(x => x.id === p.round) || {name: ''}, n = p.J.length;
  const B = (a, v, t, on) => `<button data-a="${a}" data-v="${v}" class="${on ? 'p' : ''}">${t}</button>`;
  return `<div class="box" data-need="edit"><h2>สีและโลโก้บนจอไลฟ์</h2>${dHTMLp(p, true)}
    <div class="row" style="margin-top:10px">${PRE.map((x, i) => `<button data-a="preset" data-id="${i}"><span style="display:inline-block;width:12px;height:12px;border-radius:50%;background:${x[1]};margin-right:6px;vertical-align:middle"></span>${x[0]}</button>`).join('')}</div>
    <div class="row" style="margin-top:8px"><label style="flex:1">สีหลัก<input id="c1" type="color" value="${p.col.c1}" style="padding:2px;height:42px"></label><label style="flex:1">สีพื้นแถบ<input id="c2" type="color" value="${p.col.c2}" style="padding:2px;height:42px"></label><label style="flex:1">สีตัวหนังสือ<input id="c3" type="color" value="${p.col.c3}" style="padding:2px;height:42px"></label></div>
    <label>ภาษาป้ายบนจอ</label><div class="row">${B('lang', 'th', 'ไทย', (p.lang || 'th') === 'th')}${B('lang', 'en', 'English', p.lang === 'en')}</div><label><input type="checkbox" id="showlogo" style="width:auto" ${p.showLogo ? 'checked' : ''}> แสดงโลโก้บนจอ</label><label><input type="checkbox" id="showround" style="width:auto" ${p.showRound !== false ? 'checked' : ''}> แสดงชื่อรอบที่มุมซ้ายบนจอตลอด (กด "ใช้รอบนี้" แล้วขึ้นทันที)</label><div class="row"><button data-a="logoup">อัปโหลดโลโก้</button>${p.logo ? '<button class="d" data-a="logoclr">ลบโลโก้</button>' : ''}</div></div>
  <div class="box" data-need="edit"><h2>การแสดงผลและคะแนน</h2><div class="row">${B('mode', 'current', 'แสดงผู้เข้าประกวดปัจจุบัน', p.mode === 'current')}${B('mode', 'ranking', 'แสดงอันดับ', p.mode === 'ranking')}</div>
    ${p.mode === 'ranking' ? `<label>อันดับที่จะแสดง</label><div class="row">${B('rank', 0, 'สรุปคะแนน (รอบที่ติ๊ก)', p.rank === 0)}${p.rounds.map(x => B('rank', x.id, esc(x.name), p.rank === x.id)).join('')}</div>` : ''}
    <label>ก่อนเปิดคะแนน จอแสดง</label><div class="row">${B('pre', 'name', 'เฉพาะรูปและชื่อ', p.pre === 'name')}${B('pre', 'dash', 'ช่องคะแนนเป็นขีด', (p.pre || 'dash') === 'dash')}${B('pre', 'none', 'ว่างจนกว่าจะเปิดคะแนน', p.pre === 'none')}${B('pre', 'card', 'การ์ดชื่อโปร่งใส', p.pre === 'card')}</div><label><input type="checkbox" id="preimg" style="width:auto" ${p.preImg !== false ? 'checked' : ''}> แสดงรูปในแถบรูปและชื่อ (ไม่ติ๊ก = เหลือแต่ตัวหนังสือ · พอเปิดคะแนนรูปขึ้นเหมือนเดิม)</label><label><input type="checkbox" id="avgonly" style="width:auto" ${p.avgOnly ? 'checked' : ''}> ตอนเปิดคะแนน โชว์แค่ตัวเลขค่าเฉลี่ยที่มุมขวาบน (ไม่แสดงแถบกรรมการ · ขนาดปรับที่ "ขนาดแถบคะแนน")</label><label>ตัวใหญ่บนการ์ดชื่อและแถบชื่อ</label><div class="row">${B('big', 'country', 'ประเทศตัวใหญ่', (p.big || 'country') === 'country')}${B('big', 'name', 'ชื่อตัวใหญ่', p.big === 'name')}</div>
    <label>สไตล์แถบรูปและชื่อ</label><div class="row">${B('bs', 'classic', 'แบบเดิม', (p.bs || 'classic') === 'classic')}${B('bs', 'xmas', '🎄 คริสต์มาส (หมวกซานต้า + โบว์)', p.bs === 'xmas')}</div>
    <label>สไตล์การ์ดชื่อ</label><div class="row">${B('ns', 'classic', 'แบบเดิม (กลางจอ)', (p.ns || 'classic') === 'classic')}${B('ns', 'usa', 'แถบดาว', p.ns === 'usa')}</div>
  ${p.ns === 'usa' ? `<label>ตำแหน่งแถบดาว</label><div class="row">${B('nsPos', 'l', 'ล่างซ้าย (ดาวซ้าย แถบวิ่งไปขวา)', p.nsPos !== 'r')}${B('nsPos', 'r', 'ล่างขวา (ดาวขวา แถบวิ่งไปซ้าย)', p.nsPos === 'r')}</div>` : ''}
    ${p.ns === 'usa' ? `<label>ชุดสีแถบดาว</label><div class="row">${B('nsPal', 'usa', 'USA ฟ้า-แดง', (p.nsPal || 'usa') === 'usa')}${B('nsPal', 'gold', 'ทอง', p.nsPal === 'gold')}${B('nsPal', 'emerald', 'เขียว', p.nsPal === 'emerald')}${B('nsPal', 'violet', 'ม่วง', p.nsPal === 'violet')}${B('nsPal', 'custom', 'กำหนดเอง', p.nsPal === 'custom')}</div>
    ${p.ns === 'usa' && p.nsPal === 'custom' ? (() => { const cc = nsCols(p.nsCol), L = ['ดาว · ด้านบน', 'ดาว · ด้านล่าง', 'แถบสี · ซ้าย', 'แถบสี · ขวา', 'ตัวใหญ่ · ซ้าย', 'ตัวใหญ่ · ขวา', 'ตัวแถวล่าง']; return `<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px">${L.map((t, i) => `<div style="display:flex;align-items:center;gap:8px"><input type="color" id="nsc${i}" value="${cc[i]}" style="width:52px;height:40px;padding:2px;flex:none"><span>${t}</span></div>`).join('')}</div><div class="row" style="margin-top:8px"><button data-a="nsCol" class="p">บันทึกสี</button><button data-a="nsColReset">คืนค่าสีเริ่มต้น</button></div>`; })() : ''}<p class="mu">แถวบน = ตัวที่เลือก "ตัวใหญ่" ไว้ด้านบน · แถวล่าง = อีกอย่าง (ถ้าไม่มีประเทศจะแสดงแถวเดียว)</p>` : ''}
    <label>การ์ดชื่อค้างไว้ก่อนเฟดหาย (วินาที · 0 = ค้างไว้ไม่เฟดเอง)</label><div class="row"><input id="introSec" type="number" min="0" max="600" step="0.5" value="${p.introSec}" style="max-width:120px;flex:none"><button data-a="introSec">บันทึก</button></div>
    <label>คะแนนค้างไว้ก่อนเฟดออก (วินาที · 0 = ค้างไว้ไม่เฟดเอง)</label><div class="row"><input id="holdSec" type="number" min="0" max="600" step="0.5" value="${p.holdSec}" style="max-width:120px;flex:none"><button data-a="holdSec">บันทึก</button></div><label>ขนาดการ์ดชื่อบนจอ (% · 100 = ปกติ)</label><div class="row"><input id="cardScale" type="number" min="30" max="150" value="${p.cardScale}" style="max-width:120px;flex:none"><button data-a="cardScale">บันทึก</button></div>
    <label>ขนาดตารางคะแนนรวมบนจอ (% · 100 = ปกติ · ตารางอยู่กึ่งกลางจอเสมอ)</label><div class="row"><input id="sumScale" type="number" min="30" max="150" value="${p.sumScale}" style="max-width:120px;flex:none"><button data-a="sumScale">บันทึก</button></div>
    <label>ขนาดแถบคะแนนบนจอ (% · 100 = ปกติ)</label><div class="row"><input id="barScale" type="number" min="30" max="150" value="${p.barScale}" style="max-width:120px;flex:none"><button data-a="barScale">บันทึก</button></div>
    <label>ตารางคะแนนรวม: แสดงทีละกี่คน (ต่อ 1 หน้าต่าง)</label><div class="row"><input id="sumPer" type="number" min="1" max="20" value="${p.sumPer}" style="max-width:120px;flex:none"><button data-a="sumPer">บันทึก</button></div>
    <label>ตารางคะแนนรวม: แต่ละหน้าต่างแสดงกี่วินาที (0 = ค้างหน้าแรกไว้ ไม่เปลี่ยนหน้า ไม่เฟดเอง)</label><div class="row"><input id="sumSec" type="number" min="0" max="600" step="0.5" value="${p.sumSec}" style="max-width:120px;flex:none"><button data-a="sumSec">บันทึก</button></div>
    <p class="mu">เรียงจากคะแนนรวมมาก→น้อย เช่น มี 24 คน ตั้ง 10 คน = หน้าต่าง 1 (อันดับ 1-10) → 2 (11-20) → 3 (21-24) พอหน้าต่างสุดท้ายครบเวลาจะเฟดหายไปเลย ตัวอย่างในหน้าแอดมินแสดงเฉพาะหน้าต่างแรก</p>
    <p class="mu">เวลาทั้งสองค่าทำงานบนจอไลฟ์จริง (ตัวอย่างในหน้าแอดมินแสดงค้างไว้ไม่เฟดเอง) การ์ดชื่อใช้เฉพาะเมื่อเลือกโหมด "การ์ดชื่อ" ด้านบน</p>
    <label>คะแนนรวม คิดแบบ</label><div class="row">${B('agg', 'avg', 'เฉลี่ยทุกรอบ', p.agg === 'avg')}${B('agg', 'sum', 'บวกรวมทุกรอบ', p.agg === 'sum')}</div>
    <label><input type="checkbox" id="auto" style="width:auto" ${p.auto ? 'checked' : ''}> เปิดคะแนนอัตโนมัติเมื่อกรรมการส่งครบ</label>
    <label>คะแนนเต็ม</label><div class="row"><input id="max" type="number" value="${p.max}" style="max-width:120px;flex:none"><button data-a="max">บันทึก</button></div>
    <label>สัดส่วน: กรรมการ <b>${p.jw}%</b> · โหวต <b>${100 - p.jw}%</b></label><div class="row"><input id="jw" type="number" min="0" max="100" value="${p.jw}" style="max-width:120px;flex:none"><button data-a="jw">บันทึก (% ของกรรมการ)</button></div><p class="mu">วิธีคิด: เอาคะแนนกรรมการของแต่ละรอบมาเฉลี่ยก่อน แล้วรวมรอบที่ติ๊กไว้ ถ้าไม่มีโหวต (หรือตั้งกรรมการ 100%) นั่นคือคะแนนรวมเลย ถ้ามีโหวต เอาคะแนนกรรมการที่เฉลี่ยแล้วมาคิดกับคะแนนโหวตตามสัดส่วน (กรรมการ ${p.jw}% + โหวต ${100 - p.jw}%) แล้วค่อยรวม กรอกโหวตที่แท็บ "โหวต"</p>
    <label>การนับโหวต</label><div class="row">${B('vmode', 'all', 'โหวตรวมครั้งเดียวทุกรอบ', (p.vmode || 'all') === 'all')}${B('vmode', 'round', 'โหวตแยกแต่ละรอบ', p.vmode === 'round')}</div>
    <label>แปลงจำนวนโหวตเป็นคะแนน</label><div class="row">${B('vm', 'share', 'สัดส่วนจากโหวตรวม', p.vm === 'share')}${B('vm', 'top', 'อิงคนโหวตสูงสุด', p.vm === 'top')}</div>
    <p class="mu">${p.vm === 'share' ? `สัดส่วนจากโหวตรวม: คะแนนโหวต = โหวตของคนนั้น ÷ โหวตรวมของทุกคน x ${p.max} เช่น โหวตรวม 1600 ได้ 1000 → ${fmtn(1000 / 1600 * p.max)}, 500 → ${fmtn(500 / 1600 * p.max)}, 100 → ${fmtn(100 / 1600 * p.max)}` : `อิงคนโหวตสูงสุด: คนโหวตมากสุดได้เต็ม ${p.max} คนอื่นตามสัดส่วน เช่น 1000 → ${p.max}, 500 → ${fmtn(p.max / 2)}, 100 → ${fmtn(p.max / 10)}`}</p></div>
  <div class="box" data-need-any="edit,advance"><h2>รอบ</h2><p class="mu" style="margin:0 0 8px">กด "ใช้รอบนี้" แล้วจอจะถูกซ่อนไว้ก่อน (เหมือนกด "ซ่อนจอทั้งหมด") กด "แสดงจอ" เมื่อพร้อมให้คนแรกขึ้น</p>${p.rounds.map((x, xi) => `<div class="ci ${RDC.has(x.id) ? 'rdc' : ''}"><div style="flex:1 1 100%;min-width:0"><div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap"><b>${esc(x.name)} ${x.id === p.round ? '<span class="ok">· กำลังใช้</span>' : ''}</b><div class="btns"><button data-a="rdfold" data-id="${x.id}">${RDC.has(x.id) ? '＋ ขยาย' : '－ ย่อ'}</button><button data-a="rdmove" data-id="${x.id}" data-v="-1" ${xi === 0 ? 'disabled' : ''}>▲ เลื่อนขึ้น</button><button data-a="rdmove" data-id="${x.id}" data-v="1" ${xi === p.rounds.length - 1 ? 'disabled' : ''}>▼ เลื่อนลง</button></div></div><label data-need="edit" style="margin:4px 0 0;color:var(--ink)"><input type="checkbox" data-t="${x.id}" ${x.inTotal !== false ? 'checked' : ''} style="width:auto"> นับในคะแนนรวม</label>${p.J.length ? `<div data-need="edit" style="margin-top:6px"><label style="margin:0 0 4px;color:var(--ink);display:flex;gap:6px;align-items:center"><input type="checkbox" data-skall="${x.id}" ${p.J.every(j => (x.noJ || []).includes(j.id)) ? 'checked' : ''} style="width:auto"> รอบนี้ไม่มีการให้คะแนน (เดินโชว์ · ใช้คะแนนรอบก่อน)</label><span class="mu">หรือเลือกเป็นรายคน — ไม่ให้คะแนนรอบนี้:</span> ${p.J.map(j => `<label style="display:inline-flex;gap:4px;align-items:center;margin:2px 10px 0 0;color:var(--ink)"><input type="checkbox" data-sk="${x.id}:${j.id}" ${(x.noJ || []).includes(j.id) ? 'checked' : ''} style="width:auto"> ${esc(j.name)}</label>`).join('')}</div>` : ''}${qRoundCfg(p, x)}</div><div class="btns">${x.id === p.round ? '' : `<button data-a="rd" data-id="${x.id}">ใช้รอบนี้</button>`}<button data-a="rdren" data-id="${x.id}">เปลี่ยนชื่อ</button><button class="d" data-a="rddel" data-id="${x.id}">ลบ</button></div></div>`).join('')}
    <div class="row" data-need="edit" style="margin-top:10px"><input id="rn" placeholder="ชื่อรอบ เช่น รอบชุดราตรี"><button class="p" data-a="rdadd">เพิ่มรอบ</button></div></div>
  ${qualV(p)}${vtrV(p)}<div class="box"><h2>ผู้เข้าประกวด · รอบ: ${esc(rd.name)}</h2>${edActive(p) ? editBoxV(p) : '<div class="row noprint" data-need="edit" style="margin:0 0 8px"><button data-a="edall">✎ แก้ไขชื่อ/เลขที่/รูป เป็นช่อง (หลายคนพร้อมกัน)</button></div>' + bulkBar(p) + (p.C.map(c => {
    const rs = gr(p, p.round, c.id), k = calc(p, p.round, c), got = p.J.filter(j => gs(p, p.round, c.id, j.id) != null).length, cu = c.id === p.cur, gone = !inR(p, p.round, c), er = gone ? elimRound(p, c) : null;
    const ed = editing === c.id ? `<div class="box" style="margin:8px 0"><div class="mu">แก้คะแนนรอบ ${esc(rd.name)} ของ ${esc(c.name)} (เต็ม ${p.max}) เว้นว่าง = ยังไม่ให้</div><div class="row" style="margin-top:6px">${p.J.map(j => `<label style="flex:1;min-width:100px">${esc(j.name)}<input id="se-${j.id}" type="number" step="0.01" value="${gs(p, p.round, c.id, j.id) ?? ''}"></label>`).join('')}</div><div class="row" style="margin-top:8px"><button class="p" data-a="savesc" data-id="${c.id}">บันทึกคะแนน</button><button data-a="edsc" data-id="0">ปิด</button></div></div>` : '';
    return `<div class="ci ${gone ? 'out' : ''}"><div class="l"><input type="checkbox" data-s="${c.id}" ${SEL.has(c.id) ? 'checked' : ''} style="width:auto;flex:none">${th(c.img, c.name)}<div style="min-width:0"><b style="color:var(--gold)">${esc(c.no)}</b> ${esc(c.country || c.name)}${c.country ? ` <span class="mu">· ${esc(c.name)}</span>` : ''}${c.grp ? ` <span class="chip">${esc(c.grp)}</span>` : ''}${rs.rev ? ' <span class="ok">· เปิดแล้ว</span>' : ''}${gone ? ` <span class="chip">ตกรอบแล้ว (${esc(er.name)})</span>` : rs.out ? ' <span class="chip" style="color:var(--bad)">ตกรอบ · ไม่ไปรอบถัดไป</span>' : ''}<div class="mu">กรรมการให้แล้ว ${got}/${n}${got ? ' · เฉลี่ยรอบนี้ ' + fmtn(k.avg) : ''}${cu && !gone ? ' · กำลังให้คะแนน' : ''}</div></div></div>
    <div class="btns">${cu || gone ? '' : `<button data-a="cur" data-id="${c.id}">ให้คะแนนคนนี้</button>`}${gone ? '' : `<button data-a="rev" data-id="${c.id}" class="${cu && !rs.rev ? 'p' : ''}">${rs.rev ? 'ซ่อนคะแนน' : 'เปิดคะแนน'}</button><button data-a="edsc" data-id="${c.id}">ใส่/แก้คะแนน</button>${got ? `<button class="d" data-a="clrsc" data-id="${c.id}">ล้างคะแนน</button>` : ''}`}${gone ? `<button data-a="out" data-id="${c.id}" data-r="${er.id}">ยกเลิกตกรอบ</button>` : `${rs.out ? `<button data-a="out" data-id="${c.id}">ยกเลิกตกรอบ</button>` : ''}`}<button data-a="img" data-k="C" data-id="${c.id}">รูป</button>${c.img ? `<button data-a="imgdel" data-k="C" data-id="${c.id}">ลบรูป</button>` : ''}<button data-a="editc" data-id="${c.id}">แก้ไข</button><button class="d" data-a="del" data-id="${c.id}">ลบ</button></div></div>${ed}`;
  }).join('') || '<p class="mu">ยังไม่มีผู้เข้าประกวด</p>')}
    <h2 data-need-after="edit" style="margin:16px 0 2px">เพิ่มผู้เข้าประกวด</h2><p class="mu" style="margin:0 0 8px">กรอกแค่ชื่อก็เพิ่มได้ ส่วนรูป ประเทศ เลขที่ ใส่หรือไม่ใส่ก็ได้ (เว้นเลขที่ไว้ ระบบรันเลขต่อให้เอง) วางข้อมูลจาก Excel / Google Sheets ลงช่องไหนก็ได้ แล้วค่อยกลับมาแก้ทีหลังได้</p>
    ${grpDL(p)}<div id="addt">${addRowsV()}</div>
    <div class="row" style="margin-top:6px"><button data-a="aadd" data-v="1">+ เพิ่มแถว</button><button data-a="aadd" data-v="5">+ 5 แถว</button><button class="p" data-a="addcs">เพิ่มทั้งหมด (<span id="addn">${addCount()}</span> คน)</button></div>
    <p class="mu">"ตกรอบ" ใช้เมื่อบางคนไม่ได้ไปต่อ เขายังอยู่ในรอบนี้ (ยังเห็นคะแนนของรอบนี้) แต่จะไม่มีชื่ออยู่ในทุกรอบถัดไป (เรียงจากบนลงล่างในรายการรอบ) ผู้เข้าประกวดที่เพิ่มใหม่จะอยู่ในทุกรอบ และรอบที่เพิ่มใหม่จะดึงผู้เข้าประกวดทุกคนที่ยังไม่ตกรอบเข้ามาเอง ถ้ากดผิด กด "ยกเลิกตกรอบ" ได้ที่รอบเดิมหรือรอบถัดไป</p></div>
  ${ST.co ? '' : coBox(p)}${ST.co ? '' : resetBox()}<div class="box" data-need="edit"><h2>กรรมการ</h2>${p.J.map(j => `<div class="ci"><div class="l">${th(j.img, j.name)}<div>${esc(j.name)}<div class="mu">รหัสเข้าระบบ: <b>${j.code == null ? '••••' : esc(j.code)}</b></div></div></div><div class="btns"><button data-a="editj" data-id="${j.id}">แก้ชื่อ</button><button data-a="img" data-k="J" data-id="${j.id}">รูป</button>${j.img ? `<button data-a="imgdel" data-k="J" data-id="${j.id}">ลบรูป</button>` : ''}<button data-a="jcode" data-id="${j.id}">แก้รหัส</button><button class="d" data-a="jdel" data-id="${j.id}">ลบ</button></div></div>`).join('') || '<p class="mu">ยังไม่มีกรรมการ</p>'}
    <div class="row" style="margin-top:10px"><input id="jnm" placeholder="ชื่อกรรมการ"><input id="jcd" placeholder="รหัสเข้าระบบ (ตั้งเอง)"><button class="p" data-a="addj">เพิ่ม</button></div>
    ${p.C.some(c => c.grp) ? `<label><input type="checkbox" id="sumg" style="width:auto" ${p.sumG ? 'checked' : ''}> ตารางคะแนนรวม: แยกเป็นหน้าละทวีป (จัดอันดับใหม่ในทวีป · ลำดับทวีปตามที่ตั้งในรอบ · ไม่ติ๊ก = ตารางรวมปกติ)</label>` : ''}
    <label><input type="checkbox" id="showjn" style="width:auto" ${p.showJN !== false ? 'checked' : ''}> แสดงชื่อกรรมการใต้รูปในตารางคะแนนรวม (ไม่ติ๊ก = แสดงแต่รูป)</label>
    <p class="mu">รหัสกรรมการตั้งเองได้ ไม่ซ้ำกันในเวทีเดียวกัน กรรมการแต่ละคนเห็นแค่คะแนนที่ตัวเองให้จนกว่าจะเปิดคะแนน และเมื่อกด "ยืนยัน" แล้วคะแนนจะล็อก กรรมการแก้เองไม่ได้ ถ้าต้องแก้ แอดมินแก้ให้ได้ที่ปุ่ม "ใส่/แก้คะแนน"</p></div>`;
}

/* ---------- กรรมการ (ปุ่มกดแบบเครื่องคิดเลข) ---------- */
function stkFit() {
  const a = document.getElementById('stk'), b = document.getElementById('stks'); if (!a || !b) return;
  const f = () => { b.style.height = a.offsetHeight + 'px'; document.documentElement.style.setProperty('--stkh', a.offsetHeight + 'px'); };
  f(); if (window.ResizeObserver) new ResizeObserver(f).observe(a); else addEventListener('resize', f);
}
function adminV() {
  const p = ST.p;
  app.innerHTML = '<div class="stk noprint" id="stk">' + topbar(esc(p.name) + ' · ' + (ST.co ? 'CO-ADMIN' : 'แอดมิน'), ST.fromSuper) + `<div class="tabs noprint"><button data-a="tab" data-v="d" class="${view === 'd' ? 'on' : ''}">จอไลฟ์</button><button data-a="tab" data-v="c" class="${view === 'c' ? 'on' : ''}">ควบคุมสด</button><button data-a="tab" data-v="r" class="${view === 'r' ? 'on' : ''}">สรุปผล</button><button data-a="tab" data-v="v" class="${view === 'v' ? 'on' : ''}">โหวต</button><button data-a="tab" data-v="h" class="${view === 'h' ? 'on' : ''}">ประวัติแก้ไข</button><button data-a="tab" data-v="m" class="${view === 'm' ? 'on' : ''}">จัดการ</button></div></div><div class="stks noprint" id="stks"></div>` + (view === 'd' ? dHTMLp(p) + liveV(p) + linkBox(p) : view === 'c' ? controlV(p) : view === 'r' ? resultsV(p) : view === 'v' ? votesV(p) : view === 'h' ? historyV(p) : manageV(p));
  if (ST.co) coFilter();
  foldInit(); fit();
  stkFit();
}

/* ====== ส่วนเชื่อมกับเซิร์ฟเวอร์ (API) ====== */
const Q = new URLSearchParams(location.search);
const PRE = [['ทอง', '#e3b95a', '#1c1006', '#f4e9d3'], ['ชมพู', '#ff8fb8', '#2a0f1e', '#fff0f6'], ['ฟ้า', '#6fc3ff', '#0b1b2e', '#eaf6ff'], ['เขียว', '#6fe0a6', '#0b2a1c', '#eafff4'], ['ม่วง', '#c79bff', '#1b1030', '#f5eeff']];
let ST = {code: '', pg: 0, role: null, fromSuper: false, co: false, perms: null, p: null, list: [], sel: null};
let view = 'd', editing = 0, timer = null;
const SK = 'pg_sess2';

/* ---------- ตารางเพิ่มผู้เข้าประกวดหลายคน (ร่างเก็บไว้ในหน้า ไม่หายเวลาวาดหน้าใหม่) ---------- */
const MAXADD = 60, blankAdd = n => Array.from({length: n}, () => ({no: '', country: '', name: '', grp: '', img: null}));
let ADD = blankAdd(5);
const grpDL = p => `<datalist id="grpdl">${[...new Set(p.C.map(c => c.grp).filter(Boolean))].sort().map(g => `<option value="${esc(g)}">`).join('')}</datalist>`;
const addCount = () => ADD.filter(r => r.name.trim()).length;
const addRowsV = () => '<div class="addr addh"><span>เลขที่</span><span>รูป</span><span>ประเทศ</span><span>ชื่อ</span><span>ทวีป/ประเภท</span><span></span></div>' + ADD.map((r, i) => `<div class="addr"><input class="a-no" data-i="${i}" data-f="no" inputmode="numeric" placeholder="เลขที่" value="${esc(r.no)}"><div class="aph a-ph"><button class="ap" data-a="aph" data-id="${i}" title="เลือกรูป (ไม่บังคับ)">${r.img ? `<img src="${r.img}" alt="">` : '+'}</button>${r.img ? `<button class="aphx" data-a="aphx" data-id="${i}" title="เอารูปออก">×</button>` : ''}</div><input class="a-ct" data-i="${i}" data-f="country" placeholder="ประเทศ (ไม่บังคับ)" value="${esc(r.country)}"><input class="a-nm" data-i="${i}" data-f="name" placeholder="ชื่อ" value="${esc(r.name)}"><input class="a-gp" list="grpdl" data-i="${i}" data-f="grp" placeholder="ทวีป/ประเภท (ไม่บังคับ)" value="${esc(r.grp || '')}"><button class="d a-dl" data-a="adel" data-id="${i}" title="ลบแถว">✕</button></div>`).join('');
const refreshAdd = () => { const t = $('#addt'); if (t) t.innerHTML = addRowsV(); const n = $('#addn'); if (n) n.textContent = addCount(); };
const saveSess = () => localStorage.setItem(SK, JSON.stringify({code: ST.code, pg: ST.pg, role: ST.role, fromSuper: ST.fromSuper}));
const clearSess = () => localStorage.removeItem(SK);
const poll = (fn, ms) => { clearInterval(timer); timer = setInterval(() => fn().catch(() => {}), ms); };

async function api(path, body) {
  const h = {'content-type': 'application/json', 'x-pg': String(ST.pg || 0)};
  if (ST.code) h['x-pass'] = ST.code;
  const r = await fetch('/api/' + path, {method: body ? 'POST' : 'GET', headers: h, body: body ? JSON.stringify(body) : undefined});
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(d.error || 'เกิดข้อผิดพลาด'), {status: r.status});
  return d;
}
const pub = async path => (await fetch('/api/' + path)).json();

/* ---------- วาดจอไลฟ์จากข้อมูลที่เซิร์ฟเวอร์ส่งมา ---------- */
/* ชื่อบรรทัดใหญ่/เล็ก: [ใหญ่, เล็ก] ตามตั้งค่า big (ไม่มีประเทศ = ชื่อบรรทัดเดียว) */
const nm2 = d => { const c = d.c; return !c.country ? [c.name, ''] : d.big === 'name' ? [c.name, c.country] : [c.country, c.name]; };
/* ขนาดช่องกรรมการ: ถึง 8 คนช่องหดตามจำนวนในพื้นที่ 920px (เหมือนเดิม) เกิน 8 คนคงขนาดช่องไว้ที่ ~102px แล้วขยายแถบยาวออกไปแทน (extra) ส่วนเกินจอให้ตัวย่ออัตโนมัติใน barHTML จัดการ */
function barDims(b) {
  const n = b.judges.length, col = Math.min(190, Math.max(102, Math.floor(920 / (n + 1)))), extra = b.cols ? Math.max(0, (n + 1) * col - 920) : 0;
  const ni = !b.c.img, W = (b.cols ? 1680 : 760) - (ni ? 120 : 0) + extra, left = ni ? (1920 - W) / 2 : 150 - extra / 2;
  return {n, col, extra, ni, W, left};
}
function barCore(b, L) {
  const {n, col, ni, W, left} = barDims(b), R = b.R;
  const jp = Math.max(40, Math.min(92, col - 14)), jn = Math.max(13, Math.min(22, Math.round(col * .15))), jsz = Math.max(22, Math.min(48, Math.round(col * .36))), t0 = n * .3 + .2;
  const jc = b.judges.map((j, i) => { const v = R ? R.scores[i] : null; return `<div class="jc" style="width:${col}px"><div class="jp">${ph(j.img, j.name)}</div><div class="jn">${esc(j.name)}</div><div class="js ${v == null ? 'dim' : ''}" ${v != null ? `style="animation-delay:${i * .3}s"` : ''}>${v == null ? '–' : fmtn(v)}</div></div>`; }).join('');
  const av = `<div class="jc av" style="width:${col}px"><div class="jp ic bars"><b style="height:30%"></b><b style="height:60%"></b><b style="height:90%"></b></div><div class="jn">${esc(L.avg)}</div><div class="js ${R ? '' : 'dim'}" style="${col < 150 ? `font-size:${Math.round(jsz * .82)}px;` : ''}${R ? `animation-delay:${t0}s` : ''}">${R ? fmt3(R.avg) : '–'}</div></div>`;
  // ไม่มีรูป: ไม่วาดวงกลมรูป ย่อแถบลง แล้วจัดทั้งแถบให้อยู่กึ่งกลางจอ (มีรูป: ตำแหน่งเดิม ซึ่งรวมวงกลมรูปแล้วก็อยู่กึ่งกลางพอดี)
  const xm = b.bs === 'xmas';
  return `<div class="bar${ni ? ' ni' : ''}${b.cols ? '' : ' nc'}${xm ? ' xm' : ''}" style="left:${left}px;width:${W}px;--jp:${jp}px;--jn:${jn}px;--js:${jsz}px">${xm ? '<i class="xm-gl"></i><i class="xm-sp s1"></i><i class="xm-sp s2"></i><i class="xm-sp s3"></i>' : ''}${ni ? '' : `<div class="cph"><img src="${b.c.img}" alt=""></div>`}<div class="info"><div class="cn2">${esc(nm2(b)[0])}</div>${(b.lbl || nm2(b)[1]) ? `<div class="cc">${esc(b.lbl || nm2(b)[1])}</div>` : ''}</div>${b.cols ? `<div class="jrow">${jc}${av}</div>` : ''}${xm ? '<img class="xm-hat" src="/xm-hat.png" alt=""><img class="xm-bow" src="/xm-bow.png" alt="">' : ''}</div>`;
}
function barHTML(b, L, z) {
  if (b.ao) return `<div class="scl" style="transform:scale(${+Math.max(.3, (z || 100) / 100).toFixed(3)});transform-origin:right top"><div class="bar ao${b.lg ? ' lg' : ''}"><div class="aon">${fmt3(b.R.avg)}</div></div></div>`;
  const W = barDims(b).W, s = Math.min((z || 100) / 100, 1880 / W);
  return `<div class="scl" style="transform:scale(${+s.toFixed(3)});transform-origin:50% 1000px">${barCore(b, L)}</div>`;
}
/* แบ่งตารางคะแนนรวมเป็นหน้าต่างละ per คน (หน้าละกี่คนตั้งได้ที่แท็บจัดการ) */
const sumPages = s => s.gp ? Math.max(1, s.gp.length) : Math.max(1, Math.ceil(s.rows.length / (s.per || 10)));
const sumPage = (s, i) => { if (s.gp) { const x = s.gp[Math.min(Math.max(0, i | 0), s.gp.length - 1)]; return {...s, title: s.title + (x.g ? ' · ' + x.g : ''), rows: x.rows, cap: x.rows.length}; } const per = s.per || 10, n = s.rows.length, np = sumPages(s); i = Math.min(Math.max(0, i | 0), np - 1); return {...s, rows: s.rows.slice(i * per, (i + 1) * per), cap: Math.min(per, n)}; };
function sumVMHTML(s, L, z) {
  const {n, single, show, C, J, rows} = s, gv = i => C.gv && (!s.ve || s.ve[i]) ? 1 : 0, grp = s.grp, tl2 = grp && C.tail === 1 ? 0 : C.tail, pv = s.pv ? 1 : 0, pvW = 110;
  // ไม่มีใครมีรูปเลย → ตัดคอลัมน์รูปออก (pc=0) ตารางจะแคบลงและยังอยู่กึ่งกลางจอ
  const pc = rows.some(r => r.c.img) ? 1 : 0, lead = 2 + pc, fx = 56 + 56 * pc, c0 = lead + 1, rc = [], tc = [], pq = [], nc = (() => { let col = c0, i = 0; (grp || [show.length]).forEach((len, gx) => { for (let k = 0; k < len; k++) { rc[i] = col; col += C.g - C.gv + gv(i); i++; } tc[gx] = grp && (len > 1 || C.gv) ? col++ : 0; pq[gx] = grp && s.pgv && s.pgv[gx] ? col++ : 0; }); return col - c0 + tl2; })(), gaps = (nc + lead - 1 + pv) * 6, avail = 1760 - fx - gaps - pv * pvW; let nameW = 300, cw = Math.floor((avail - nameW) / nc);
  if (cw < 56) { nameW = 150; cw = Math.floor((avail - nameW) / nc); }
  cw = Math.max(30, Math.min(118, cw));
  const W = 80 + fx + nameW + nc * cw + gaps + pv * pvW, H = 178 + (pc ? 72 : 59) * (s.cap || rows.length), k = Math.min((z || 100) / 100, 1880 / W, 1040 / H), fs = Math.max(16, Math.min(32, Math.round(cw * .36))), hs = Math.max(10, Math.min(20, Math.round(cw * .17))), pw = Math.max(18, Math.min(40, cw - 6));
  const tpl = `56px ${pc ? '56px ' : ''}${nameW}px repeat(${nc}, ${cw}px)${pv ? ` ${pvW}px` : ''}`;
  // หัวตาราง 2 แถวอยู่ใน grid เดียว ช่องที่ผสาน 2 แถว (ชื่อตาราง, TOTAL, POPULAR VOTE) วางกึ่งกลางช่อง เส้นนอนใต้แถวบนจึงไม่ลากผ่านช่องที่ผสาน
  const leadW = fx + nameW + (lead - 1) * 6, tl = [...String(s.title)].length, tfs = Math.max(24, Math.min(54, Math.floor((leadW - 20) / (tl * .66))));
  const ts = c0 + nc - tl2, ps = ts + tl2;
  const BI = '<i class="bi"><b style="height:35%"></b><b style="height:65%"></b><b style="height:100%"></b></i>', GL = '<svg class="gl" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="12" cy="12" r="9.5"/><ellipse cx="12" cy="12" rx="4" ry="9.5"/><path d="M2.5 12h19M4 7.5h16M4 16.5h16"/></svg>';
  const last = []; if (grp) { let i = 0; grp.forEach((len, gx) => { i += len; last[i - 1] = gx; }); }
  // ช่องคะแนนรวมของกลุ่ม (กลุ่มที่รวมหลายรอบ): ต่อท้ายรอบสุดท้ายของกลุ่ม
  const gtc = (r, xi) => { const gx = last[xi]; if (gx == null) return ''; const gn = r.gone && r.gone[xi - grp[gx] + 1]; let o = '';
    if (tc[gx]) { const v = r.gt && r.gt[gx]; o += `<span class="sc${gn ? '' : ' bd'} av">${gn ? '' : v == null ? '–' : fmt3(v)}</span>`; }
    if (pq[gx]) { const v = r.pg && r.pg[gx]; o += `<span class="sc${gn ? '' : ' bd'}" style="font-size:${Math.min(fs, 26)}px">${gn ? '' : v == null ? '–' : v.toLocaleString('en-US')}</span>`; }
    return o; };
  const cell = (c, r, t, cls) => `<span class="${cls}" style="grid-column:${c}${t ? ` / span ${t}` : ''};grid-row:${r}">`;
  let h = `<span class="rk-t mg" style="grid-column:1 / span ${lead};grid-row:1 / span 2;font-size:${tfs}px">${esc(s.title)}</span>`;
  show.forEach((r, i) => {
    const c = rc[i], hf = Math.max(11, Math.min(Math.round(hs * 1.15), Math.floor(C.g * (cw + 6) / (Math.max(4, [...String(r.name)].length) * .68))));
    h += `<span class="rh g bd hb" style="grid-column:${c} / span ${C.g - C.gv + gv(i)};grid-row:1;font-size:${hf}px;white-space:nowrap">${esc(r.name)}</span>`;
    J.forEach((j, k2) => { h += `<div class="jh ${k2 === 0 ? 'bd' : ''}" style="grid-column:${c + k2};grid-row:2"><div class="ph2">${ph(j.img, j.name)}</div>${s.jn === false ? '' : `<div class="nm">${esc(j.name)}</div>`}</div>`; });
    h += `${cell(c + n, 2, 0, n ? 'rh g' : 'rh g bd')}${esc(L.avg)}</span>`;
    if (gv(i)) h += `${cell(c + n + 1, 2, 0, 'rh')}${esc(L.rv)}</span>`;
  });
  (grp || []).forEach((len, gx) => { if (tc[gx]) h += `<span class="rh g bd ic" style="grid-column:${tc[gx]};grid-row:1 / span 2">${BI}${esc(L.tot)}</span>`; if (pq[gx]) h += `<span class="rh g bd ic pvh" style="grid-column:${pq[gx]};grid-row:1 / span 2;font-size:${Math.max(11, Math.min(hs, 16))}px">${GL}${esc(L.votes)}</span>`; });
  if (C.tail > 1) h += `${cell(ts, 1, C.tail, 'rh g bd hb')}${esc(L.total)}</span>${cell(ts, 2, 0, 'rh bd')}${esc(L.jtot)}</span>${cell(ts + 1, 2, 0, 'rh')}${esc(L.votes)}</span>${cell(ts + 2, 2, 0, 'rh')}${esc(L.vsc)}</span>${cell(ts + 3, 2, 0, 'rh g ic')}${BI}${esc(L.tot)}</span>`;
  else if (tl2 === 1) h += `<span class="rh g bd ic" style="grid-column:${ts};grid-row:1 / span 2">${BI}${esc(L.tot)}</span>`;
  if (pv) h += `<span class="rh g bd ic pvh" style="grid-column:${ps};grid-row:1 / span 2;font-size:${Math.max(12, Math.min(hs, 18))}px">${GL}${esc(L.votes)}</span>`;
  const head = `<div class="rrow hd h2 hg" style="grid-template-columns:${tpl}">${h}</div>`;
  const body = rows.map((r, i) => r.sm ? `<div class="rrow" style="grid-template-columns:${tpl};--fs:${fs}px;animation-delay:${i * .1}s"><span class="rn"></span>${pc ? `<span class="rp">${ph(r.c.img, r.c.name)}</span>` : ''}<span class="rtn">${(n2 => n2[1] ? esc(n2[0]) + `<small>${esc(n2[1])}</small>` : esc(n2[0]))(nm2({c: r.c, big: s.big}))}</span><span class="sc bd smx" style="grid-column:span ${nc + pv}">SOCIAL MEDIA</span></div>` : `<div class="rrow" style="grid-template-columns:${tpl};--fs:${fs}px;animation-delay:${i * .1}s"><span class="rn">${r.rank}</span>${pc ? `<span class="rp">${ph(r.c.img, r.c.name)}</span>` : ''}<span class="rtn">${(n2 => n2[1] ? esc(n2[0]) + `<small>${esc(n2[1])}</small>` : esc(n2[0]))(nm2({c: r.c, big: s.big}))}</span>${r.per.map((x, xi) => (r.gone && r.gone[xi] ? J.map((j, k2) => `<span class="sc ${k2 === 0 && !(xi > 0 && r.gone[xi - 1]) ? 'bd' : ''}"></span>`).join('') + `<span class="sc av${J.length || (xi > 0 && r.gone[xi - 1]) ? '' : ' bd'}"></span>` + (gv(xi) ? '<span class="sc"></span>' : '') : J.map((j, k2) => `<span class="sc ${k2 === 0 ? 'bd' : ''}">${x && x.scores[k2] != null ? fmtn(x.scores[k2]) : '–'}</span>`).join('') + `<span class="sc${J.length ? '' : ' bd'} av">${x ? fmt3(x.avg) : '–'}</span>` + (gv(xi) ? `<span class="sc">${x && x.vote != null ? fmt3(x.vote) : '–'}</span>` : '')) + gtc(r, xi)).join('')}${C.tail > 1 ? `<span class="sc bd av">${fmt3(r.jt)}</span><span class="sc">${r.votes == null ? '–' : r.votes.toLocaleString('en-US')}</span><span class="sc">${r.vsc == null ? '–' : fmt3(r.vsc)}</span><span class="sc av">${fmt3(r.tot)}</span>` : tl2 === 1 ? `<span class="sc bd av">${fmt3(r.tot)}</span>` : ''}${pv ? `<span class="sc bd" style="font-size:${Math.min(fs, 26)}px">${r.pvv == null ? '–' : r.pvv.toLocaleString('en-US')}</span>` : ''}</div>`).join('');
  return `<div class="rkw" style="left:${(1920 - W) / 2}px;width:${W}px;transform:translateY(-50%) scale(${+k.toFixed(4)})"><div class="rkp" style="width:${W}px;--hs:${hs}px;--pw:${pw}px">${head}${body}</div></div>`;
}
/* รอบแบทเทิล: การ์ดชื่อสไตล์ดาว 2 ใบ ซ้าย-ขวา · ดาวของทั้งสองใบหันเข้าหากลางจอ (ใบซ้ายกลับด้าน) · เปิดคะแนนแล้วขึ้นคะแนนเฉลี่ยเหนือการ์ด */
/* รอบรวม: ดาวตรงกลางเหมือนรอบแบทเทิล ไม่มีแถบ ขึ้นเลขเฉลี่ยของรอบนั้นเหนือดาว */
function lkHTML(d, z) {
  const k = Math.max(.3, (z || 100) / 100), cu = d.pal === 'custom' ? nsCols(d.col) : null;
  const cap = '<div class="us-fx"><i class="us-fg"></i><img class="us-fs" src="/us-star.png" alt=""></div>' + (cu
    ? '<div class="us-c0"><img class="us-ns" src="/us-star.png" alt=""><span class="us-nc"></span></div><div class="us-rv"><div class="us-capw"><img class="us-cap" src="/us-cap.png" alt=""><span class="us-ct"></span><span class="us-cb"></span></div></div>'
    : '<div class="us-c0"><img class="us-ns" src="/us-star.png" alt=""></div><div class="us-rv"><img class="us-cap" src="/us-cap.png" alt=""></div>');
  return `<div class="btw lkw" style="transform:scale(${k});transform-origin:50% 1010px"><div class="ncard usa btm" data-pal="${esc(d.pal || 'usa')}"${cu ? ` style="--s1:${cu[0]};--s2:${cu[1]};--b1:${cu[2]};--b2:${cu[3]};--ta:${cu[4]};--tb:${cu[5]};--tc:${cu[6]}"` : ''}><div class="bt-cap">${cap}</div><div class="bt-n c" data-n="${d.n}"><span class="us-t1">${fmt3(d.avg)}</span></div></div></div>`;
}
function btHTML(d, z) {
  const k = Math.max(.3, (z || 100) / 100), all = [d.a.c, d.b.c], Z = 600, cu = d.pal === 'custom' ? nsCols(d.col) : null;
  const nm = x => nm2({c: x.c, big: d.big}), lens = [d.a, d.b].map(x => [...nm(x)[0]].length);
  let fs = usFs(Math.max(...lens));
  for (const x of [d.a, d.b]) { const t = nm(x)[0]; while (fs > 26 && usTw(t, fs, 700, .015) > Z) fs -= 2; }
  const s2 = x => { const t = nm(x)[1]; if (!t) return 34; let p = 34; while (p > 18 && usTw(t, p, 600, .07) > Z) p -= 1; return p; };
  const p2 = Math.min(s2(d.a), s2(d.b));
  const side = (x, l) => { const [big, sub] = nm(x);
    return `<div class="us-bar btb ${l ? 'l' : 'r'}"><span class="us-sh"></span><div class="us-row"><span class="us-t1" style="font-size:${fs}px">${esc(big)}</span></div><div class="us-row b">${sub ? `<span class="us-t2" style="font-size:${p2}px">${esc(sub)}</span>` : ''}</div></div>`; };
  const num = (x, l) => x.avg != null ? `<div class="bt-n ${l ? 'l' : 'r'}"><span class="us-t1">${fmt3(x.avg)}</span></div>` : '';
  const fx = '<div class="us-fx"><i class="us-fg"></i><img class="us-fs" src="/us-star.png" alt=""></div>';
  const cap = fx + (cu
    ? '<div class="us-c0"><img class="us-ns" src="/us-star.png" alt=""><span class="us-nc"></span></div><div class="us-rv"><div class="us-capw"><img class="us-cap" src="/us-cap.png" alt=""><span class="us-ct"></span><span class="us-cb"></span></div></div>'
    : '<div class="us-c0"><img class="us-ns" src="/us-star.png" alt=""></div><div class="us-rv"><img class="us-cap" src="/us-cap.png" alt=""></div>');
  return `<div class="btw" style="transform:scale(${k});transform-origin:50% 1010px"><div class="ncard usa btm" data-pal="${esc(d.pal || 'usa')}"${cu ? ` style="--s1:${cu[0]};--s2:${cu[1]};--b1:${cu[2]};--b2:${cu[3]};--ta:${cu[4]};--tb:${cu[5]};--tc:${cu[6]}"` : ''}>${side(d.a, true)}${side(d.b, false)}<div class="bt-cap">${cap}</div>${num(d.a, true)}${num(d.b, false)}</div></div>`;
}
/* รายชื่อผู้เข้ารอบทั้งทวีป (ประกาศทีละทวีป) · ใช้แผงเดียวกับตารางอันดับ จึงเฟดเข้า/ออกเหมือนกัน */
function glistHTML(g, z) {
  const rows = g.rows, n = rows.length, cols = n > 8 ? 2 : 1, per = Math.ceil(n / cols), pc = rows.some(r => r.img) ? 1 : 0;
  const colW = pc ? 640 : 560, W = cols * colW + (cols - 1) * 36 + 80, H = 150 + 76 * per, k = Math.min(Math.max(.3, (z || 100) / 100), 1880 / W, 1040 / H);
  const item = (r, i) => `<div class="rrow glr" style="grid-template-columns:${pc ? '60px ' : ''}1fr;animation-delay:${i * .12}s">${pc ? `<span class="rp" style="width:60px;height:60px">${ph(r.img, r.name)}</span>` : ''}<span class="rtn">${(n2 => n2[1] ? esc(n2[0]) + `<small>${esc(n2[1])}</small>` : esc(n2[0]))(nm2({c: r, big: g.big}))}</span></div>`;
  const col = c => `<div>${rows.slice(c * per, (c + 1) * per).map((r, i) => item(r, c * per + i)).join('')}</div>`;
  return `<div class="rkw glw" style="left:${(1920 - W) / 2}px;width:${W}px;transform:translateY(-50%) scale(${+k.toFixed(4)})"><div class="rkp gl" style="width:${W}px"><h1>${esc(g.title || '')}</h1><div class="glg" style="grid-template-columns:repeat(${cols},1fr)">${Array.from({length: cols}, (_, c) => col(c)).join('')}</div></div></div>`;
}
const usFs = n => n > 26 ? 36 : n > 20 ? 44 : n > 14 ? 52 : 60;
let usCtx = null;
/* ความกว้างข้อความ (px ที่ขนาดจริงบนผืน 1920) วัดด้วยฟอนต์เดียวกับจอ — ใช้หาแถบกว้างคงที่ตามชื่อยาวสุด */
function usTw(txt, px, wt, ls) {
  if (!usCtx) usCtx = document.createElement('canvas').getContext('2d');
  usCtx.font = `${wt} ${px}px "Nunito Sans","Prompt",system-ui,sans-serif`;
  try { usCtx.fontStretch = 'expanded'; } catch (e) {}
  return usCtx.measureText(String(txt).toUpperCase()).width + [...String(txt)].length * ls * px;
}
function usBarW(d) {
  const sets = [...(d.all || []), d.c].map(c => nm2({c, big: d.big})), own = d.lbl ? [d.lbl] : [];
  let m = 0;
  for (const [a, b] of sets) m = Math.max(m, usTw(a, usFs([...a].length), 700, .015), b ? usTw(b, 34, 600, .07) : 0);
  for (const t of own) m = Math.max(m, usTw(t, 34, 600, .07));
  return Math.ceil(m * 1.06) + 12 + 290;
}
const NS_DEF = ['#3d7bff', '#ff3d5a', '#0a2a9a', '#c4121f', '#0a3aa8', '#c4121f', '#ffffff'];
const nsCols = s => { const a = String(s || '').split(','); return NS_DEF.map((df, i) => /^#[0-9a-f]{6}$/i.test(a[i] || '') ? a[i] : df); };
/* การ์ดชื่อสไตล์ดาว (ใช้ทั้งการ์ดชื่อปกติและรอบแบทเทิล) · rt = กลับด้านทั้งชิ้น (ดาวอยู่ขวา แถบวิ่งไปซ้าย) */
function usaNcard(d, rt) {
  const big = nm2(d)[0], len = d.fl || [...big].length, sub = d.lbl || nm2(d)[1], fs = usFs(len), cu = d.pal === 'custom' ? nsCols(d.col) : null;
  return `<div class="ncard usa${rt ? ' rt' : ''}" data-pal="${esc(d.pal || 'usa')}"${cu ? ` style="--s1:${cu[0]};--s2:${cu[1]};--b1:${cu[2]};--b2:${cu[3]};--ta:${cu[4]};--tb:${cu[5]};--tc:${cu[6]}"` : ''}><div class="us-wrap" style="--bw:${usBarW(d)}px"><div class="us-fx"><i class="us-fg"></i><img class="us-fs" src="/us-star.png" alt=""><i class="us-fl"></i></div>${cu ? '<div class="us-c0"><img class="us-ns" src="/us-star.png" alt=""><span class="us-nc"></span><span class="us-shs"></span></div><div class="us-rv"><div class="us-capw"><img class="us-cap" src="/us-cap.png" alt=""><span class="us-ct"></span><span class="us-cb"></span></div><span class="us-shc"></span>' : '<div class="us-c0"><img class="us-ns" src="/us-star.png" alt=""><span class="us-shs"></span></div><div class="us-rv"><img class="us-cap" src="/us-cap.png" alt=""><span class="us-shc"></span>'}<div class="us-bar" style="width:${usBarW(d)}px"><span class="us-sh"></span><div class="us-row"><span class="us-tw"><span class="us-t1" style="font-size:${fs}px">${esc(big)}</span></span></div><div class="us-row">${sub ? `<span class="us-tw us-tw2"><span class="us-t2">${esc(sub)}</span></span>` : ''}</div></div></div></div></div>`;
}
function cardHTML(d, z) {
  const c = d.c, big = nm2(d)[0], len = [...big].length, s = (z || 100) / 100, sub = d.lbl || nm2(d)[1];
  if (d.ns === 'usa') {
    const rt = d.pos === 'r'; return `<div class="scl" style="transform:scale(${s});transform-origin:${rt ? 1830 : 90}px 990px">${usaNcard(d, rt)}</div>`;
  }
  const fs = len > 22 ? 46 : len > 16 ? 58 : len > 11 ? 70 : 86;
  return `<div class="scl" style="transform:scale(${s});transform-origin:50% 990px"><div class="ncard"><div class="n1" style="font-size:${fs}px">${esc(big)}</div>${sub ? `<i></i><div class="n2">${esc(sub)}</div>` : ''}</div></div>`;
}
const partOf = vm => vm.lk ? lkHTML(vm.lk, (vm.z || {}).card) : vm.bt ? btHTML(vm.bt, (vm.z || {}).card) : vm.glist ? glistHTML(vm.glist, (vm.z || {}).glist) : vm.bar ? barHTML(vm.bar, vm.L, (vm.z || {}).bar) : vm.card ? cardHTML(vm.card, (vm.z || {}).card) : vm.sum ? sumVMHTML(sumPage(vm.sum, vm.pg || 0), vm.L, (vm.z || {}).sum) : '';
function innerVM(vm) {
  let h = '';
  if (vm.chip) h += `<div class="stg">${esc(vm.chip)}</div>`;
  if (vm.logo !== null && vm.logo !== undefined) h += `<div class="lg${vm.logo ? '' : ' ph'}">${vm.logo ? `<img src="${vm.logo}" alt="">` : 'LOGO'}</div>`;
  h += partOf(vm);
  return h;
}
const varsOf = vm => `--c1:${vm.col.c1};--c2:${vm.col.c2};--c3:${vm.col.c3}`;
/* ตัวอย่างจอในหน้าแอดมิน: ทำตามเวลาค้างของการ์ดชื่อ/คะแนนเหมือนจอไลฟ์จริง */
const pv = {part: '', t0: 0, exp: false, tm: 0, timed: 0, vm: null};
function pvVM(p) {
  const vm = buildDisplay(p), part = partOf(vm), timed = vm.lk ? vm.t.hold : vm.bt ? (vm.bt.rev ? vm.t.hold : vm.t.intro) : vm.card || vm.glist ? vm.t.intro : vm.bar ? (vm.bar.R ? vm.t.hold : vm.t.intro) : 0;
  if (part !== pv.part) { pv.part = part; pv.t0 = Date.now(); pv.exp = false; }
  if (timed > 0 && !pv.exp && Date.now() - pv.t0 >= timed * 1000) pv.exp = true;
  pv.timed = timed; pv.vm = vm;
  return timed > 0 && pv.exp ? {...vm, bar: null, card: null, glist: null, bt: null, lk: null} : vm;
}
function pvArm() {
  clearTimeout(pv.tm);
  const sw = document.querySelector('.sw[data-live]'); if (!sw || !(pv.timed > 0) || pv.exp) return;
  pv.tm = setTimeout(async () => {
    const part = pv.part, cv = sw.querySelector('.cv'); if (!cv || !document.contains(sw)) return;
    await fadeOut(cv, false);
    if (pv.part !== part || !document.contains(sw)) return;
    pv.exp = true; cv.innerHTML = innerVM({...pv.vm, bar: null, card: null, glist: null, bt: null, lk: null});
  }, Math.max(0, pv.t0 + pv.timed * 1000 - Date.now()));
}
const dHTMLp = (p, force) => { const vm = force ? buildDisplay(p, {force}) : pvVM(p); return `<div class="sw"${force ? '' : ' data-live="1"'} style="${varsOf(vm)}"><div class="cv">${innerVM(vm)}</div></div>`; };

/* เฟดออก 1 วินาที (ใช้ทั้งจอไลฟ์จริงและตัวอย่างในหน้าแอดมิน) */
async function fadeOut(cv, scoresOnly) {
  const bar = cv && cv.querySelector('.bar'), pan = cv && cv.querySelector('.rkp'), card = cv && cv.querySelector('.ncard'), btw = cv && cv.querySelector('.btw');
  if (!bar && !pan && !card && !btw) return false;
  if (btw) { btw.classList.add('fo'); btw.querySelectorAll('.ncard').forEach(e => { e.style.animationDelay = '0s'; e.classList.add('fo'); }); } else if (bar) {
    bar.querySelectorAll(scoresOnly ? '.js:not(.dim)' : '.js').forEach(e => { e.style.animationDelay = '0s'; e.classList.add('fo'); });
    if (!scoresOnly) { bar.style.animationDelay = '0s'; bar.classList.add('fo'); }
  } else if (card) {
    card.style.animationDelay = '0s'; card.classList.add('fo');
  } else {
    const rows = [...pan.querySelectorAll('.rrow:not(.hd)')], n = rows.length, st = n > 1 ? .4 / (n - 1) : 0;
    rows.forEach((e, i) => { e.style.animationDelay = ((n - 1 - i) * st) + 's'; e.classList.add('fo'); });
    pan.style.animationDelay = '0s'; pan.classList.add('fo');
  }
  await new Promise(res => setTimeout(res, 1050));
  return true;
}
/* ---------- หน้าจอไลฟ์สาธารณะ (/?display=1&pg=เลขเวที พื้นหลังโปร่งใสเสมอ) ---------- */
function displayMode() {
  document.body.classList.add('disp'); if (!Q.get('bg')) document.body.classList.add('tr');
  app.innerHTML = '<div class="cv" id="cv"></div><div id="qv"></div>';
  const qs = qScreen($('#qv'));
  const cv = $('#cv'), pg = +Q.get('pg') || 0; let last = -1, lastKey = '';
  const fitD = () => { const k = Math.min(innerWidth / 1920, innerHeight / 1080); cv.style.transform = `translate(${(innerWidth - 1920 * k) / 2}px,${(innerHeight - 1080 * k) / 2}px) scale(${k})`; }; // จัดกลางจอเมื่อหน้าต่างไม่ใช่สัดส่วน 16:9
  fitD(); addEventListener('resize', fitD);
  let lastPart = '', lastBid = '', busy = false, gen = 0, timer = 0, expired = '', latest = null, pidx = 0, skey = '';
  // หมดเวลาค้าง: เฟดออกแล้วจอว่าง (ไม่แสดงซ้ำจนกว่าเนื้อหาจะเปลี่ยน)
  const expire = async (g, part, vm) => {
    if (g !== gen) return;
    await fadeOut(cv, false); if (g !== gen) return;
    expired = part; const sh = {...vm, bar: null, card: null, sum: null, glist: null, bt: null, lk: null}, h = innerVM(sh);
    lastKey = varsOf(vm) + h; lastPart = ''; lastBid = ''; cv.innerHTML = h;
  };
  // ตารางคะแนนรวม: หมดเวลาหน้าต่างนี้ → เฟดออกแล้วขึ้นหน้าต่างถัดไป
  const nextPage = async g => {
    if (g !== gen) return;
    if (busy) { timer = setTimeout(() => nextPage(g), 300); return; }
    busy = true;
    try { pidx++; await apply(latest); } catch (e) {} finally { busy = false; }
  };
  const apply = async vm0 => {
    const sk = vm0.sum ? JSON.stringify(vm0.sum) : '';
    if (sk !== skey) { skey = sk; pidx = 0; }
    const np = vm0.sum ? sumPages(vm0.sum) : 1; if (pidx >= np) pidx = np - 1;
    const vm = {...vm0, pg: pidx};
    const part = partOf(vm), timed = vm.lk ? vm.t.hold : vm.bt ? (vm.bt.rev ? vm.t.hold : vm.t.intro) : vm.card || vm.glist ? vm.t.intro : vm.bar ? (vm.bar.R ? vm.t.hold : vm.t.intro) : vm.sum ? vm.sum.sec : 0;
    if (part !== expired) expired = '';
    const isExp = !!timed && part === expired, sh = isExp ? {...vm, bar: null, card: null, sum: null, glist: null, bt: null, lk: null} : vm;
    const html = innerVM(sh), k = varsOf(vm) + html, shownPart = isExp ? '' : part;
    if (k !== lastKey) {
      // แอนิเมชันออก (ย้อนกลับของตอนเข้า) เมื่อแถบคะแนน/การ์ดชื่อ/ตารางอันดับเปลี่ยนหรือถูกซ่อน
      const bid = !isExp && vm.bar ? vm.bar.c.no + '|' + vm.bar.c.name : !isExp && vm.bt ? 'bt|' + vm.bt.a.c.no + '|' + vm.bt.a.c.name + '|' + vm.bt.b.c.name : '';
      const still = !!(vm.bt && bid && bid === lastBid); // คู่เดิมบนจอ: อัปเดตเฉย ๆ ไม่เล่นอนิเมชันเข้าซ้ำ
      clearTimeout(timer);
      if (shownPart !== lastPart && !still) await fadeOut(cv, bid && bid === lastBid);
      lastBid = bid; lastKey = k; lastPart = shownPart; const g = ++gen;
      cv.setAttribute('style', cv.getAttribute('style').replace(/--c\d:[^;]*;?/g, '') + ';' + varsOf(vm)); cv.innerHTML = html;
      if (still) cv.querySelector('.btw')?.classList.add('still');
      if (timed > 0 && !isExp) timer = setTimeout(() => (vm.sum && pidx + 1 < np ? nextPage(g) : expire(g, part, vm)), timed * 1000);
    }
  };
  const tick = async () => {
    if (busy) return; busy = true;
    try {
      const r = await pub('rev?pg=' + pg);
  if (r.b && r.b !== BUILD) { let t = 0; try { t = +sessionStorage.getItem('rl') || 0; } catch (e) {} if (Date.now() - t > 60000) { try { sessionStorage.setItem('rl', String(Date.now())); } catch (e) {} location.reload(); return; } } // มีเวอร์ชันใหม่: รีโหลดเอง (กันวนซ้ำ: ไม่เกินนาทีละครั้ง)
  if (r.rev === undefined || r.rev === last) return;
      const vm = await pub('display?pg=' + pg); last = r.rev; latest = vm;
      qs.update(vm.q || null, vm.sn);
      await apply(vm);
    } catch (e) {} finally { busy = false; }
  };
  tick(); setInterval(tick, 2000);
}

/* ---------- เข้าสู่ระบบ ---------- */
const TT_URL = 'https://www.tiktok.com/@moohong.org'; // ใส่ลิงก์ TikTok ของ MHO ตรงนี้ เช่น 'https://www.tiktok.com/@xxxx' (ว่างไว้ = MHO เป็นข้อความเฉย ๆ ไม่มีลิงก์)
async function loginV(msg, cached) {
  const keep = $('#code') ? $('#code').value : '';
  let list = ST.list; if (!cached || !list.length) { try { const r = await pub('pageants'); if (Array.isArray(r)) list = r; else msg = r.error || 'เซิร์ฟเวอร์ผิดพลาด'; } catch (e) { msg = 'เชื่อมต่อเซิร์ฟเวอร์ไม่ได้'; } if (!Array.isArray(list)) list = []; ST.list = list; }
  if (ST.sel === null || (ST.sel !== 0 && !list.some(x => x.id === ST.sel))) ST.sel = list[0] ? list[0].id : 0;
  const sc0 = $('.pgl') ? $('.pgl').scrollTop : -1;
  app.innerHTML = `<div class="lgn"><h1>Pageant Scoring System</h1><div class="box"><label style="margin-top:0">เลือกเวที (เลื่อนหาแล้วแตะที่ชื่อ)</label><div class="pgl">${list.map(p => `<button data-pg="${p.id}" class="${ST.sel === p.id ? 'p' : ''}">${esc(p.name)}</button>`).join('')}<button data-pg="0" class="${ST.sel === 0 ? 'p' : ''}" style="font-style:italic">ผู้ดูแลหลัก</button></div>
    <label>${ST.sel === 0 ? 'รหัสผู้ดูแลหลัก' : 'รหัส (กรรมการหรือแอดมินเวที)'}</label><input id="code" type="password" autocomplete="off" placeholder="รหัส"><div style="margin-top:10px"><button class="p" id="go" style="width:100%">เข้าสู่ระบบ</button></div><div class="bad" id="lm" style="text-align:center">${esc(msg || '')}</div></div><div class="pres">Presented by ${TT_URL.startsWith('https://') || TT_URL.startsWith('http://') ? `<a href="${esc(TT_URL)}" target="_blank" rel="noopener noreferrer">MHO</a>` : 'MHO'}</div></div>`;
  { const l = $('.pgl'), on = l.querySelector('button.p'); if (sc0 >= 0) l.scrollTop = sc0; else if (on) l.scrollTop = Math.max(0, on.offsetTop - l.clientHeight / 2 + on.offsetHeight / 2); }
  document.querySelectorAll('[data-pg]').forEach(b => b.onclick = () => { ST.sel = +b.dataset.pg; loginV('', true); });
  $('#code').value = keep;
  const go = async () => {
    const code = $('#code').value.trim(); if (!code) return;
    ST.code = code; ST.pg = ST.sel;
    try { const me = await api('me'); applyMe(me); ST.fromSuper = false; if (me.role === 'super') ST.pg = 0; saveSess(); start(); }
    catch (e) { ST.code = ''; ST.role = null; loginV(e.status === 401 ? 'รหัสไม่ถูกต้อง' : e.status ? e.message : 'เชื่อมต่อเซิร์ฟเวอร์ไม่ได้'); }
  };
  $('#go').onclick = go; $('#code').onkeydown = e => { if (e.key === 'Enter') go(); };
}
function logout() { clearInterval(timer); clearSess(); ST = {code: '', pg: 0, role: null, fromSuper: false, p: null, list: [], sel: ST.sel}; view = 'd'; editing = 0; ADD = blankAdd(5); loginV(); }

/* ---------- ผู้ดูแลหลัก ---------- */
async function superLoad() { ST.list = (await api('super')).pageants; }
function superV() {
  app.innerHTML = topbar('ผู้ดูแลหลัก') + `<div class="box"><h2>เวทีทั้งหมด</h2>${ST.list.map(p => `<div class="ci"><div><b>${esc(p.name)}</b><div class="mu">รหัสแอดมินเวที: <b>${esc(p.adm)}</b> · กรรมการ ${p.judges} คน · ผู้เข้าประกวด ${p.contestants} คน</div></div><div class="btns"><button class="p" data-a="enter" data-id="${p.id}">เข้าไปจัดการ</button><button data-a="pgren" data-id="${p.id}">เปลี่ยนชื่อ</button><button data-a="pgcode" data-id="${p.id}">เปลี่ยนรหัสแอดมิน</button><button class="d" data-a="pgdel" data-id="${p.id}">ลบ</button></div></div>`).join('') || '<p class="mu">ยังไม่มีเวที</p>'}
    <h2 style="margin-top:14px">เพิ่มเวทีใหม่</h2><div class="row"><input id="npn" placeholder="ชื่อเวที เช่น Miss Hong"><input id="npc" placeholder="รหัสแอดมินเวที (ตั้งเอง)"></div>${copyOpts(ST.list)}<div class="row" style="margin-top:10px"><button class="p" data-a="pgadd">เพิ่มเวที</button></div>
    <p class="mu">ส่งรหัสแอดมินให้ผู้จัดเวทีนั้น เขาจะตั้งค่ารอบ ผู้เข้าประกวด กรรมการและรหัสกรรมการ สี และโลโก้ได้เองโดยไม่ต้องผ่านคุณ และมองไม่เห็นข้อมูลของเวทีอื่น</p></div>`;
}
async function sact(a, body) { try { await api('super/' + a, body); await superLoad(); } catch (e) { alert(e.message); } superV(); }

/* ---------- แอดมินเวที ---------- */
async function load() { ST.p = await api('admin'); }
function fadeKind(a, b) {
  if (a === 'step' || a === 'cur' || a === 'rd' || a === 'annstart' || a === 'annwin' || a === 'annstop') return 'all';
  if (a === 'settings' && b && b.k === 'hide' && b.v === '1') return 'all';
  if ((a === 'reveal' || a === 'revmany') && b && b.on === false) return 'scores';
  return null;
}
// รวมค่าตั้งคัดผู้เข้ารอบ/แสดงแค่ชื่อของรอบหนึ่งจากหน้าจอ (over = ค่าที่เพิ่งเปลี่ยน)
function qArgs(id, over) {
  const q = s => document.querySelector(`[data-${s}="${id}"]`);
  return {id, n: q('qn').value, sm: q('qs') ? +q('qs').value : undefined, pv: q('qp').checked, nm: q('qm').checked, ge: q('qg').checked, ...(over || {})};
}
async function act(a, body) {
  const fk = fadeKind(a, body), pv = fk ? document.querySelector('.sw .cv') : null;
  try { await Promise.all([api('admin/' + a, body || {}), pv ? fadeOut(pv, fk === 'scores') : 0]); } catch (e) { alert(e.message); } try { await load(); } catch (e) {} render(); }
function linkBox(p) {
  const u = `${location.origin}/?display=1&pg=${p.id}`;
  return `<div class="box noprint" style="margin-top:12px"><h2>ลิงก์จอไลฟ์สำหรับ OBS</h2><p class="mu">ใน OBS เพิ่มแหล่งภาพแบบ Browser ใส่ลิงก์นี้ ขนาด 1920 x 1080 พื้นหลังโปร่งใสให้อัตโนมัติ ซ้อนบนภาพกล้องได้เลย</p><input readonly value="${esc(u)}" onclick="this.select()"><p class="mu" style="margin-top:8px">เปิดในเบราว์เซอร์ธรรมดาจะเห็นพื้นหลังเป็นสีขาว ซึ่งปกติ ถ้าอยากดูบนพื้นเข้มตอนทดสอบ ต่อท้ายลิงก์ด้วย &amp;bg=1</p></div>`;
}
function tableData(p) {
  const n = p.J.length, d = sumData(p, p.rounds, {flat: true}), list = d.ranked.concat(d.rows.filter(r => r.tot == null)), C = colsCfg(p, false, n), c = v => v == null ? '' : fmtn(v), c3 = v => v == null ? '' : fmt3(v);
  const hdr = ['อันดับ', 'เลขที่', 'ผู้เข้าประกวด'].concat(...p.rounds.map((r, ri) => actJ(p, r.id).map(j => r.name + ' ' + j.name).concat(r.name + ' เฉลี่ย', C.gv && vEnd(p, p.rounds)[ri] ? [r.name + ' โหวต'] : [])), C.tail > 1 ? ['คะแนนกรรมการ', 'โหวต', 'คะแนนโหวต', 'รวม'] : ['รวม']);
  const rows = list.map(r => [r.rank || '', r.c.no, r.c.country ? r.c.country + ' ' + r.c.name : r.c.name].concat(...r.per.map((x, xi) => p.J.flatMap((j, k) => actJ(p, p.rounds[xi].id).includes(j) ? [c(x && x.scores[k])] : []).concat(c3(x && x.avg), C.gv && vEnd(p, p.rounds)[xi] ? [c3(x && x.vote)] : [])), C.tail > 1 ? [c3(r.jt), r.votes ?? '', c3(r.vsc), c3(r.tot)] : [c3(r.tot)]));
  return [hdr].concat(rows);
}
function copyTable() {
  const t = tableData(ST.p).map(r => r.join('\t')).join('\n');
  (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => alert('คัดลอกแล้ว วางใน Excel หรือ Google Sheets ได้'), () => alert('คัดลอกไม่ได้ ใช้ปุ่มดาวน์โหลด CSV หรือพิมพ์แทน'));
}
function csvTable() {
  const q = v => { v = String(v ?? ''); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
  const csv = '\ufeff' + tableData(ST.p).map(r => r.map(q).join(',')).join('\r\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], {type: 'text/csv;charset=utf-8'})); a.download = `สรุปคะแนน-${ST.p.name}.csv`; document.body.appendChild(a); a.click(); a.remove();
}
/* หน้าต่างครอบรูป (สี่เหลี่ยมจัตุรัส): ลากเลื่อน ซูมด้วยแถบเลื่อน/ล้อเมาส์/บีบนิ้ว เริ่มต้นอยู่ตรงกลางเหมือนที่ระบบเคยตัดให้เอง ได้ null ถ้ายกเลิก */
function cropDialog(bmp) {
  return new Promise(res => {
    const S = Math.max(200, Math.min(340, innerWidth - 64, innerHeight - 300)), OUT = 240, w = bmp.width, h = bmp.height, base = S / Math.min(w, h);
    let z = 1, ox = (S - w * base) / 2, oy = (S - h * base) / 2, lastD = 0;
    const ov = document.createElement('div'); ov.tabIndex = -1;
    ov.style.cssText = 'position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,.88);display:flex;align-items:center;justify-content:center;padding:16px;outline:none';
    ov.innerHTML = `<div style="background:#111;border:1px solid #333;border-radius:16px;padding:16px;display:flex;flex-direction:column;gap:12px;align-items:center;max-width:100%">
      <div style="color:#fff;font-size:16px;text-align:center">ลากรูปเพื่อเลือกส่วนที่ต้องการ · ซูมด้วยแถบเลื่อนหรือบีบนิ้ว</div>
      <div style="position:relative;width:${S}px;height:${S}px"><canvas width="${S}" height="${S}" style="width:${S}px;height:${S}px;display:block;border-radius:8px;touch-action:none;cursor:grab"></canvas><div style="position:absolute;inset:0;border-radius:50%;box-shadow:0 0 0 2px rgba(255,255,255,.8);pointer-events:none"></div></div>
      <div style="color:#aaa;font-size:13px;text-align:center">วงกลม = ส่วนที่ขึ้นบนแถบผู้เข้าประกวด · สี่เหลี่ยม = รูปกรรมการ</div>
      <input type="range" min="100" max="400" value="100" style="width:100%">
      <div class="row" style="justify-content:center"><button data-cx="0">ยกเลิก</button><button class="p" data-cx="1">ตกลง</button></div></div>`;
    document.body.appendChild(ov);
    const cv = ov.querySelector('canvas'), ctx = cv.getContext('2d'), rg = ov.querySelector('input');
    const clamp = () => { const sc = base * z; ox = Math.min(0, Math.max(S - w * sc, ox)); oy = Math.min(0, Math.max(S - h * sc, oy)); };
    const draw = () => { clamp(); const sc = base * z; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, S, S); ctx.drawImage(bmp, ox, oy, w * sc, h * sc); };
    const setZ = nz => { nz = Math.min(4, Math.max(1, nz)); const sc = base * z, cx = (S / 2 - ox) / sc, cy = (S / 2 - oy) / sc; z = nz; const s2 = base * z; ox = S / 2 - cx * s2; oy = S / 2 - cy * s2; rg.value = Math.round(z * 100); draw(); };
    const pts = new Map(), dist = () => { const [a, b] = [...pts.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
    cv.onpointerdown = e => { cv.setPointerCapture(e.pointerId); pts.set(e.pointerId, {x: e.clientX, y: e.clientY}); if (pts.size === 2) lastD = dist(); cv.style.cursor = 'grabbing'; };
    cv.onpointermove = e => {
      const pr = pts.get(e.pointerId); if (!pr) return;
      const dx = e.clientX - pr.x, dy = e.clientY - pr.y; pr.x = e.clientX; pr.y = e.clientY;
      if (pts.size === 1) { ox += dx; oy += dy; draw(); }
      else if (pts.size === 2) { const d = dist(); if (lastD > 0) setZ(z * d / lastD); lastD = d; }
    };
    const up = e => { pts.delete(e.pointerId); lastD = 0; cv.style.cursor = 'grab'; };
    cv.onpointerup = up; cv.onpointercancel = up;
    cv.addEventListener('wheel', e => { e.preventDefault(); setZ(z * (e.deltaY < 0 ? 1.1 : 1 / 1.1)); }, {passive: false});
    rg.oninput = () => setZ(rg.value / 100);
    const done = ok => {
      let d = null;
      if (ok) { const sc = base * z, ss = S / sc, c = document.createElement('canvas'); c.width = c.height = OUT; c.getContext('2d').drawImage(bmp, Math.min(Math.max(0, -ox / sc), w - ss), Math.min(Math.max(0, -oy / sc), h - ss), ss, ss, 0, 0, OUT, OUT); d = c.toDataURL('image/jpeg', .8); }
      ov.remove(); res(d);
    };
    ov.addEventListener('click', e => { const b = e.target.closest('[data-cx]'); if (b) done(b.dataset.cx === '1'); });
    ov.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape') done(false); });
    draw(); ov.focus();
  });
}
function pick(logo, cb) {
  const f = document.createElement('input'); f.type = 'file'; f.accept = 'image/*';
  f.onchange = async () => {
    const file = f.files[0]; if (!file) return;
    try {
      const b = await createImageBitmap(file); let data;
      if (logo) { const c = document.createElement('canvas'), s = Math.min(1, 400 / b.width); c.width = Math.round(b.width * s); c.height = Math.round(b.height * s); c.getContext('2d').drawImage(b, 0, 0, c.width, c.height); data = c.toDataURL('image/png'); }
      else { data = await cropDialog(b); if (!data) return; }
      await cb(data);
    } catch (e) { alert('ใส่รูปไม่สำเร็จ'); }
  };
  f.click();
}
const numOrNull = v => { v = String(v ?? '').trim(); return v === '' ? '' : v; };
const onClick = async e => {
  if (ST.role === 'judge') { const jb = e.target.closest('[data-jf]'); if (jb && jb.dataset.jf) { jf = jb.dataset.jf; return judgeRender(); } }
  const sf = e.target.closest('[data-sf]'); if (sf) { const b = sf.nextElementSibling, c = !b.hidden; b.hidden = c; sf.classList.toggle('c', c); FOLD['sub:' + sf.dataset.sf] = c; saveFold(); if (!c && sf.dataset.sf === 'vtrfiles') { render(); thBackfill(); } return; }
  const fh = e.target.closest('h2.fold'); if (fh) return foldToggle(fh);
  if (ST.role === 'judge') { const pb = e.target.closest('[data-pk]'); if (pb) return pkToggle(+pb.dataset.pk); if (e.target.closest('[data-pkok]')) return pkSubmit(); }
  const kb = e.target.closest('[data-k]');
  if (kb && !kb.dataset.a) { if (ST.role === 'judge') press(kb.dataset.k); return; }
  const b = e.target.closest('[data-a]'); if (!b) return;
  const a = b.dataset.a, id = +b.dataset.id, v = b.dataset.v, p = ST.p;
  if (a === 'logout') return logout();
  if (a === 'back') { ST.role = 'super'; ST.pg = 0; ST.fromSuper = false; ST.p = null; saveSess(); await superLoad().catch(() => {}); return render(); }
  if (a === 'tab') { view = v; return render(); }
  if (a === 'print') return window.print();
  if (a === 'copy') return copyTable();
  if (a === 'csv') return csvTable();
  if (a === 'edsc') { editing = editing === id ? 0 : id; return render(); }
  // ผู้ดูแลหลัก
  if (a === 'enter') { ST.pg = id; ST.role = 'admin'; ST.co = false; ST.perms = null; ST.fromSuper = true; view = 'm'; editing = 0; ADD = blankAdd(5); saveSess(); try { await load(); } catch (er) { alert(er.message); } render(); return start(true); }
  if (a === 'pgadd') { const from = +(($('#npf') || {}).value || 0), parts = {}; if (from) document.querySelectorAll('input[data-npp]').forEach(x => { parts[x.dataset.npp] = x.checked; }); return sact('pgadd', {name: $('#npn').value, adm: $('#npc').value, from, parts}); }
  if (a === 'pgren') { const x = ST.list.find(y => y.id === id), n = prompt('ชื่อเวที', x.name); return n === null ? null : sact('pgren', {id, name: n}); }
  if (a === 'pgcode') { const x = ST.list.find(y => y.id === id), n = prompt('รหัสแอดมินเวทีใหม่', x.adm); return n === null ? null : sact('pgcode', {id, adm: n}); }
  if (a === 'pgdel') { if (!confirm('ลบเวทีนี้และข้อมูลทั้งหมด (ลบแล้วกู้คืนไม่ได้)?')) return; return sact('pgdel', {id}); }
  // แอดมินเวที
  const st = (k, val) => act('settings', {k, v: val});
  if (['mode', 'agg', 'vm', 'vmode', 'pre', 'big', 'ns', 'bs', 'nsPal', 'nsPos', 'lang', 'rank'].includes(a)) return st(a, v);
  if (a === 'nsCol') return st('nsCol', [0, 1, 2, 3, 4, 5, 6].map(i => ($('#nsc' + i) || {}).value || NS_DEF[i]).join(','));
  if (a === 'nsColReset') return st('nsCol', '');
  if (a === 'toggle') return st('mode', p.mode === 'ranking' ? 'current' : 'ranking');
  if (a === 'hide') return st('hide', p.hide ? '0' : '1');
  if (a === 'max') return st('max', $('#max').value);
  if (a === 'jw') return st('jw', $('#jw').value);
  if (['introSec', 'holdSec', 'sumPer', 'sumSec', 'barScale', 'cardScale', 'annScale', 'sumScale'].includes(a)) return st(a, $('#' + a).value);
  if (a === 'preset') { const x = PRE[id]; return st('colors', [x[1], x[2], x[3]].join(',')); }
  if (a === 'logoup') return pick(true, async d => { try { await api('admin/img', {kind: 'logo', data: d}); await api('admin/settings', {k: 'showLogo', v: '1'}); } catch (er) { alert(er.message); } await load(); render(); });
  if (a === 'logoclr') return act('img', {kind: 'logo', data: ''});
  if (a === 'rd') return act('rd', {id});
  if (a === 'rdadd') return act('rdadd', {name: $('#rn').value});
  if (a === 'rdren') { const x = p.rounds.find(y => y.id === id), n = prompt('ชื่อรอบ', x.name); return n === null ? null : act('rdren', {id, name: n}); }
  if (a === 'rddel') { if (p.rounds.length < 2) return alert('ต้องมีอย่างน้อย 1 รอบ'); if (!confirm('ลบรอบนี้และคะแนนทั้งหมดของรอบ?')) return; return act('rddel', {id}); }
  if (a === 'cur') return act('cur', {id});
  if (a === 'rev' || a === 'revcur') {
    const cid = a === 'revcur' ? p.cur : id, r = gr(p, p.round, cid);
    if (!cid) return;
    if (!r.rev && cid === p.cur && p.J.some(j => gs(p, p.round, cid, j.id) == null) && !confirm('กรรมการยังส่งไม่ครบ เปิดคะแนนเลยไหม?')) return;
    return act('reveal', {id: cid, on: !r.rev});
  }
  if (a === 'foldall') return foldAll(v === '1');
  if (a === 'coadd') { const perms = {}; document.querySelectorAll('input[data-newcop]').forEach(x => { perms[x.dataset.newcop] = x.checked; }); return act('coadd', {name: $('#con').value, code: $('#coc').value, perms}); }
  if (a === 'coren') { const c = (p.CO || []).find(x => x.id === id), n = prompt('ชื่อ CO-ADMIN', c ? c.name : ''); return n === null ? null : act('coedit', {id, name: n}); }
  if (a === 'cocode') { const n = prompt('รหัสเข้าระบบใหม่ของ CO-ADMIN'); return n === null ? null : act('cocode', {id, code: n}); }
  if (a === 'codel') { if (!confirm('ลบ CO-ADMIN คนนี้? (รหัสนี้จะใช้เข้าระบบไม่ได้อีก)')) return; return act('codel', {id}); }
  if (a === 'out') return act('out', {id, round: b.dataset.r ? +b.dataset.r : 0});
  if (a === 'bulk') {
    const sel = [...SEL].filter(i => p.C.some(c => c.id === i));
    if (v === 'hideall') { const ids = p.C.filter(c => inR(p, p.round, c) && gr(p, p.round, c.id).rev).map(c => c.id); if (!ids.length) return alert('ตอนนี้ยังไม่มีใครที่เปิดคะแนนอยู่'); return act('revmany', {ids, on: false}); }
    if (!sel.length) return alert('ยังไม่ได้เลือกผู้เข้าประกวด (ติ๊กหน้าชื่อ หรือกด "เลือกทั้งหมด")');
    const inr = sel.filter(i => inR(p, p.round, p.C.find(c => c.id === i)));
    if (v === 'hide') return act('revmany', {ids: inr, on: false});
    if (v === 'show') return act('revmany', {ids: inr, on: true});
    if (v === 'qual') { if (!inr.length) return alert('ไม่มีคนที่ติ๊กอยู่ในรอบนี้'); const m = p.C.filter(c => inR(p, p.round, c)).length - inr.length; if (!confirm(`ผู้เข้ารอบ ${inr.length} คน อีก ${m} คนที่ไม่ได้ติ๊กจะตกรอบ ตกลงไหม?`)) return; return act('qualify', {ids: inr}); }
    if (v === 'in') return act('outmany', {ids: inr, on: false});
    if (v === 'del') { if (!confirm(`ลบผู้เข้าประกวด ${sel.length} คน และคะแนนทุกรอบ? (กู้คืนไม่ได้)`)) return; SEL.clear(); return act('delmany', {ids: sel}); }
    return;
  }
  if (a === 'annLbls') { await st('lblW', $('#lblW').value); return; }
  if (a === 'annwin') { const n = Math.min(10, Math.max(1, Math.floor(+$('#winN').value || 3))); const sk = $('#winSkip1') && $('#winSkip1').checked; if (!confirm(`เริ่มประกาศผล ${n} คน ไล่จากอันดับ ${n} ขึ้นไปจนถึง Winner${sk && n >= 2 ? ' (ข้ามรองอันดับ 1)' : ''} ?`)) return; return act('annwin', {n, skip1: sk ? 1 : 0}); }
  if (a === 'ann') return act(v === 'start' ? 'annstart' : 'annstop', {});
  if (a === 'vopen') return act('vopen');
  if (a === 'vplay') return act('vplay');
  if (a === 'cplay') return act('vplay', {clip: id});
  if (a === 'cstop') return act('vstop');
  if (a === 'vclose') return act('vclose');
  if (a === 'iopen' || a === 'inext' || a === 'iprev' || a === 'iclose') return act(a);
  if (a === 'vmv') return act('vmove', {id, dir: v});
  if (a === 'jmv') { const its = (ST.p.vx || {}).items || [], me = its.find(x => x.id === id); if (!me) return; const js = its.filter(x => x.cid === -10 && x.rid === me.rid), k = js.findIndex(x => x.id === id), nb = js[b.dataset.v === 'up' ? k - 1 : k + 1]; if (!nb) return; const pos = its.filter(x => x.rid === me.rid).findIndex(x => x.id === nb.id) + 1; return act('vmove', {id, to: pos}); }
  if (a === 'vdl') { if (!confirm('ลบไฟล์นี้?')) return; return act('vdel', {id}); }
  if (a === 'qord') return act('qord', {id, ob: v === 'n' ? 'n' : 'a'});
  if (a === 'jopen') return act('jopen', {id: ST.p.round, closed: v === '0'});
  if (a === 'pkset') return act('pkset', {id, on: document.querySelector(`[data-pkr="${id}"]`).checked, n: document.querySelector(`[data-pkn="${id}"]`).value});
  if (a === 'pkclear') { if (!confirm('ปลดล็อกให้กรรมการท่านนี้เลือกใหม่? สิ่งที่เลือกไว้จะถูกลบ')) return; return act('pkclear', {id: ST.p.round, jid: +b.dataset.jid}); }
  if (a === 'qset') { QS = {round: 0, ids: null}; return act('qset', qArgs(id)); }
  if (a === 'rdfold') { RDC.has(id) ? RDC.delete(id) : RDC.add(id); b.closest('.ci').classList.toggle('rdc', RDC.has(id)); b.textContent = RDC.has(id) ? '＋ ขยาย' : '－ ย่อ'; try { localStorage.setItem('rdc', JSON.stringify([...RDC])); } catch (e) {} return; }
  if (a === 'rdmove') return act('rdmove', {id, dir: +v});
  if (a === 'lnkset') return act('lnkset', {id, to: (document.querySelector(`[data-lnk="${id}"]`) || {}).value || 0});
  if (a === 'lkst') return act('lkst', {on: v === '1'});
  if (a === 'lkrev') { const r2 = (p.lnk || {})[p.round], r = gr(p, r2, id); if (!r2) return; if (!r.rev && p.J.some(j => gs(p, r2, id, j.id) == null) && !confirm('กรรมการยังส่งรอบ 2 ไม่ครบ เปิดคะแนนเลยไหม?')) return; return act('reveal', {id, lk: 1, on: !r.rev}); }
  if (a === 'bdraw') { if (!confirm('สุ่มจับคู่ทั้งรอบและล็อกไว้เลย ใช่ไหม?')) return; return act('bdraw', {id}); }
  if (a === 'bclear') { if (!confirm('ปลดล็อกและล้างคู่ทั้งหมดของรอบนี้? (คะแนนที่ให้ไปแล้วไม่หาย)')) return; return act('bclear', {id}); }
  if (a === 'gset') { QS = {round: 0, ids: null}; const q = k => document.querySelector(`[data-${k}="${id}"]`); return act('gset', {id, gm: q('gm').value, gn: q('gn').value, go: q('go').value.split(/[,;\n]/).map(v => v.trim()).filter(Boolean)}); }
  if (a === 'qreset') { QS = {round: 0, ids: null}; return render(); }
  if (a === 'qreload') { try { await load(); } catch (er) { alert(er.message); } return render(); }
  if (a === 'qundo') { if (!confirm('ย้อนกลับการประกาศเข้ารอบล่าสุด?\n- ผลเข้า/ตกรอบกลับเป็นก่อนกดประกาศ\n- ลำดับประกาศที่สุ่มไว้ถูกล้าง และจอหยุดประกาศ\n(คะแนน โหวต และรายชื่อผู้เข้าประกวดไม่ถูกแตะ)')) return; QS = {round: 0, ids: null}; return act('qundo', {}); }
  if (a === 'qsave' || a === 'qdo') return qualRun(a === 'qdo');
  if (a === 'reset') {
    const o = {scores: $('#rs-sc').checked, status: $('#rs-st').checked, votes: $('#rs-vt').checked, confirm: $('#rs-cf').value.trim()};
    if (!o.scores && !o.status && !o.votes) return alert('ยังไม่ได้ติ๊กสิ่งที่จะล้าง');
    if (o.confirm !== 'ล้าง') return alert('พิมพ์คำว่า ล้าง ในช่องยืนยันก่อน');
    if (!confirm('ล้างข้อมูลที่เลือกทั้งหมดของเวทีนี้ ย้อนกลับไม่ได้ ตกลงไหม?')) return;
    return act('reset', o);
  }
  if (a === 'next' || a === 'prev') return act('step', {dir: a});
  if (a === 'clrsc') { const c = p.C.find(x => x.id === id), rn = (p.rounds.find(x => x.id === p.round) || {}).name || '', got = p.J.filter(j => gs(p, p.round, id, j.id) != null).length; if (!c || !confirm(`ล้างคะแนนรอบ ${rn} ของ ${c.country ? c.country + ' · ' : ''}${c.name} ทั้งหมด (${got} กรรมการ)?\nคะแนนที่เปิดบนจออยู่จะถูกซ่อน และบันทึกในประวัติแก้ไข`)) return; editing = 0; return act('clearscores', {id}); }
  if (a === 'savesc') { const scores = {}; p.J.forEach(j => { scores[j.id] = $('#se-' + j.id).value; }); editing = 0; return act('setscores', {id, scores}); }
  if (a === 'img') return pick(false, async d => { try { await api('admin/img', {kind: b.dataset.k === 'C' ? 'contestant' : 'judge', id, data: d}); } catch (er) { alert(er.message); } await load(); render(); });
  if (a === 'del') { if (!confirm('ลบผู้เข้าประกวดคนนี้และคะแนนทุกรอบ?')) return; return act('delc', {id}); }
  if (a === 'editc') return edStart(id);
  if (a === 'edall') return edStart(0);
  if (a === 'edcancel') { if (EDC && EDC.rows.some(edChanged) && !confirm('ยกเลิกการแก้ที่ยังไม่ได้บันทึก?')) return; EDC = null; return render(); }
  if (a === 'edsave') {
    if (!EDC) return;
    const ch = EDC.rows.filter(edChanged);
    if (ch.some(r => !r.name.trim())) return alert('มีแถวที่ชื่อว่าง กรุณากรอกชื่อ');
    if (!ch.length) { EDC = null; return render(); }
    b.disabled = true;
    try { await api('admin/editcs', {rows: ch.map(r => ({id: r.id, no: r.no, name: r.name, country: r.country, grp: r.grp}))}); EDC = null; } catch (er) { alert(er.message); b.disabled = false; return; }
    try { await load(); } catch (er) {} return render();
  }
  if (a === 'edph') return pick(false, async d => { const r = EDC && EDC.rows[id]; if (!r) return; try { await api('admin/img', {kind: 'contestant', id: r.id, data: d}); await load(); edSyncImgs(); } catch (er) { alert(er.message); } refreshEd(); });
  if (a === 'edphx') { const r = EDC && EDC.rows[id]; if (!r || !confirm('ลบรูปของ ' + (r.name || 'คนนี้') + '?')) return; try { await api('admin/img', {kind: 'contestant', id: r.id, data: ''}); await load(); edSyncImgs(); } catch (er) { alert(er.message); } return refreshEd(); }
  if (a === 'imgdel') { if (!confirm('ลบรูปนี้?')) return; return act('img', {kind: b.dataset.k === 'C' ? 'contestant' : 'judge', id, data: ''}); }
  if (a === 'aadd') { ADD.push(...blankAdd(Math.max(0, Math.min(+v || 1, MAXADD - ADD.length)))); return refreshAdd(); }
  if (a === 'adel') { ADD.splice(id, 1); if (!ADD.length) ADD = blankAdd(1); return refreshAdd(); }
  if (a === 'aphx') { if (ADD[id]) { ADD[id].img = null; refreshAdd(); } return; }
  if (a === 'aph') return pick(false, d => { if (ADD[id]) { ADD[id].img = d; refreshAdd(); } });
  if (a === 'addcs') {
    const bad = ADD.findIndex(r => !r.name.trim() && (r.no.trim() || r.country.trim() || r.img));
    if (bad >= 0) return alert('แถวที่ ' + (bad + 1) + ' ยังไม่ได้กรอกชื่อ');
    const rows = ADD.filter(r => r.name.trim());
    if (!rows.length) return alert('กรอกชื่อผู้เข้าประกวดอย่างน้อย 1 คน');
    b.disabled = true;
    // ส่งทีละ 15 คน (กันชนลิมิตจำนวน query ต่อคำขอของ Cloudflare) ถ้าล้มกลางทาง แถวที่บันทึกแล้วจะถูกเอาออกจากตาราง กดซ้ำได้โดยไม่ซ้ำคน
    let done = 0, warn = '', fail = '';
    try { for (; done < rows.length; done += 15) { const r = await api('admin/addcs', {rows: rows.slice(done, done + 15)}); warn = warn || r.warn || ''; } done = rows.length; } catch (er) { fail = er.message; }
    const saved = new Set(rows.slice(0, done)); ADD = ADD.filter(r => !saved.has(r)); if (!fail || !ADD.length) ADD = fail ? ADD : blankAdd(5);
    if (fail) alert(fail + (done ? '\n(บันทึกไปแล้ว ' + done + ' คน ที่เหลือยังอยู่ในตาราง แก้แล้วกด "เพิ่มทั้งหมด" ได้เลย)' : '')); else if (warn) alert(warn);
    try { await load(); } catch (er) {}
    return render();
  }
  if (a === 'addj') return act('addj', {name: $('#jnm').value, code: $('#jcd').value});
  if (a === 'jcode') { const j = p.J.find(x => x.id === id), n = prompt('รหัสเข้าระบบใหม่', j.code); return n === null ? null : act('jcode', {id, code: n}); }
  if (a === 'editj') { const j = p.J.find(x => x.id === id), n = prompt('ชื่อกรรมการ', j.name); return n === null ? null : act('editj', {id, name: n}); }
  if (a === 'jdel') { if (!confirm('ลบกรรมการคนนี้และคะแนนที่เขาให้?')) return; return act('delj', {id}); }
  if (a === 'savevotes') {
    const mr = p.vmode === 'round', V = {};
    const rd = el => { const x = $('#' + el); return !x || x.disabled ? undefined : String(x.value).trim(); };
    p.C.forEach(c => { if (mr) groupsOf(p, p.rounds).forEach(g => { const t = rd('vr-' + g[g.length - 1].id + '-' + c.id); if (t !== undefined) g.forEach((r, i) => { (V[r.id] = V[r.id] || {})[c.id] = i === g.length - 1 ? t : ''; }); }); else { const t = rd('va-' + c.id); if (t !== undefined) V[c.id] = t; } });
    return act('savevotes', {votes: V});
  }
};
const onInput = e => {
  if (e.target.dataset && e.target.dataset.ef && EDC) { const r = EDC.rows[+e.target.dataset.ei]; if (r) r[e.target.dataset.ef] = e.target.value; return; }
  const t = e.target, f = t.dataset && t.dataset.f, r = f && ADD[+t.dataset.i]; if (!r || ST.role !== 'admin') return;
  r[f] = t.value; if (f === 'name') { const n = $('#addn'); if (n) n.textContent = addCount(); }
};
// วางข้อมูลหลายบรรทัด/หลายคอลัมน์จากสเปรดชีต: 1 คอลัมน์ = ลงช่องที่วาง · 2 คอลัมน์ = ประเทศ, ชื่อ · 3 คอลัมน์ = เลขที่, ประเทศ, ชื่อ · 4 คอลัมน์ = เลขที่, ประเทศ, ชื่อ, ทวีป/ประเภท
const onPaste = e => {
  const t = e.target, f = t.dataset && t.dataset.f; if (!f || !ADD[+t.dataset.i] || ST.role !== 'admin') return;
  const tx = ((e.clipboardData || window.clipboardData).getData('text') || '').replace(/\r/g, '').replace(/\n+$/, ''); if (!/[\t\n]/.test(tx)) return;
  e.preventDefault();
  const lines = tx.split('\n').filter(l => l.trim() !== ''), k = Math.max(...lines.map(l => l.split('\t').length)), cols = k === 1 ? [f] : k === 2 ? ['country', 'name'] : k === 3 ? ['no', 'country', 'name'] : ['no', 'country', 'name', 'grp'], i0 = +t.dataset.i;
  while (ADD.length < Math.min(MAXADD, i0 + lines.length)) ADD.push(...blankAdd(1));
  lines.forEach((l, li) => { const r = ADD[i0 + li]; if (r) l.split('\t').slice(0, cols.length).forEach((x, ci) => { r[cols[ci]] = x.trim(); }); });
  if (i0 + lines.length > MAXADD) alert('วางได้สูงสุด ' + MAXADD + ' แถว ส่วนที่เกินถูกตัดออก');
  refreshAdd();
};
const onChange = async e => {
  const t0 = e.target;
  if (t0.id === 'npf') { const d = $('#npparts'); if (d) d.hidden = !(+t0.value); return; }
  if (ST.role !== 'admin') return; const t = e.target;
  if (t.dataset && t.dataset.cop) { const row = t.closest('[data-co]'), perms = {}; row.querySelectorAll('input[data-cop]').forEach(x => { perms[x.dataset.cop] = x.checked; }); return act('coedit', {id: +row.dataset.co, perms}); }
  if (t.dataset && t.dataset.s) { const i = +t.dataset.s; if (t.checked) SEL.add(i); else SEL.delete(i); return selUpd(); }
  if (t.id === 'selall') { ST.p.C.forEach(c => { if (t.checked) SEL.add(c.id); else SEL.delete(c.id); }); document.querySelectorAll('input[data-s]').forEach(x => { x.checked = t.checked; }); return selUpd(); }
  if (['c1', 'c2', 'c3'].includes(t.id)) return act('settings', {k: 'colors', v: ['c1', 'c2', 'c3'].map(i => $('#' + i).value).join(',')});
  if (t.dataset && t.dataset.qp) { QS = {round: 0, ids: null}; const rid = +t.dataset.qp; return act('qset', qArgs(rid, {pv: t.checked})); }
  if (t.dataset && t.dataset.qg) { QS = {round: 0, ids: null}; const rid = +t.dataset.qg; return act('qset', qArgs(rid, {ge: t.checked})); }
  if (t.dataset && t.dataset.pkr) { const rid = +t.dataset.pkr; return act('pkset', {id: rid, on: t.checked, n: document.querySelector(`[data-pkn="${rid}"]`).value}); }
  if (t.dataset && t.dataset.qj) return act('jopen', {id: +t.dataset.qj, closed: t.checked});
  if (t.dataset && t.dataset.qm) { QS = {round: 0, ids: null}; const rid = +t.dataset.qm; return act('qset', qArgs(rid, {nm: t.checked})); }
  if (t.dataset && t.dataset.q) { const p = ST.p, pl = qualPlan(p, p.round); if (!(QS.round === p.round && QS.ids)) QS = {round: p.round, ids: new Set(pl.sel)}; const i = +t.dataset.q; if (t.checked) QS.ids.add(i); else QS.ids.delete(i); const row = t.closest('.ci'); if (row) row.classList.toggle('out', !t.checked); const q = $('#qcnt'); if (q) q.innerHTML = qualCnt(p, pl, QS.ids); return; }
  if (t.id === 'showlogo') return act('settings', {k: 'showLogo', v: t.checked ? '1' : '0'});
  if (t.id === 'preimg') return act('settings', {k: 'preImg', v: t.checked ? '1' : '0'});
  if (t.id === 'avgonly') return act('settings', {k: 'avgOnly', v: t.checked ? '1' : '0'});
  if (t.id === 'sumg') return act('settings', {k: 'sumG', v: t.checked ? '1' : '0'});
  if (t.id === 'showjn') return act('settings', {k: 'showJN', v: t.checked ? '1' : '0'});
  if (t.id === 'showround') return act('settings', {k: 'showRound', v: t.checked ? '1' : '0'});
  if (t.id === 'auto') return act('settings', {k: 'auto', v: t.checked ? '1' : '0'});
  if (t.dataset && t.dataset.skall) return act('rjskip', {id: +t.dataset.skall, all: true, on: t.checked});
  if (t.dataset && t.dataset.sk) { const [rr, jj] = t.dataset.sk.split(':'); return act('rjskip', {id: +rr, jid: +jj, on: t.checked}); }
  if (t.id === 'vf') { const fs = [...t.files]; t.value = ''; return vtrUpload(fs); }
  if (t.id === 'vfc') { const fs = [...t.files]; t.value = ''; return vtrUpload(fs, -20); }
  if (t.id === 'vfj') { const fs = [...t.files]; t.value = ''; return vtrUpload(fs, -10); }
  if (t.dataset && t.dataset.am) { const rid = +t.dataset.am, m = +t.value, cfg = {...vxCfg(ST.p, rid), rv: m > 0 ? 1 : 0, sh: m === 2 ? 1 : 0}; return act('vset', {id: rid, cfg}); }
  if (t.dataset && t.dataset.vc) { const cfg = {...vxCfg(ST.p, ST.p.round)}; document.querySelectorAll('[data-vc]').forEach(x => { cfg[x.dataset.vc] = x.type === 'checkbox' ? (x.checked ? 1 : 0) : x.value; }); return act('vset', {id: ST.p.round, cfg}); }
  if (t.dataset && t.dataset.vi === 'cid') { // เลือกคนให้ไฟล์นี้ → ไฟล์ถัดลงไปที่ยัง "ทั่วไป" (ยังไม่ผูกใคร) ไล่ใส่คนถัดไปตามเลขที่ให้เอง หยุดเมื่อเจอไฟล์ที่ผูกแล้ว
    const id = +t.dataset.id, c = +t.value, P = ST.p, items = (P.vx || {}).items || [], me = items.findIndex(x => x.id === id), plan = [{id, cid: c}];
    if (c > 0 && me >= 0) {
      const used = new Set(items.filter(y => y.cid > 0 && y.id !== id).map(y => y.cid)); used.add(c);
      const all = P.C.slice().sort((x, y) => x.no - y.no || x.id - y.id); let k = all.findIndex(x => x.id === c);
      for (let j = me + 1; j < items.length && items[j].rid === items[me].rid && items[j].cid === 0; j++) {
        let nx = null; while (++k < all.length) if (inR(P, P.round, all[k]) && !used.has(all[k].id)) { nx = all[k]; break; }
        if (!nx) break; used.add(nx.id); plan.push({id: items[j].id, cid: nx.id});
      }
    }
    try { for (const x of plan) await api('admin/vedit', x); } catch (e) { alert(e.message); } try { await load(); } catch (e) {} return render();
  }
  if (t.dataset && t.dataset.vi === 'pos') { const to = Math.floor(+t.value); if (!(to >= 1)) return render(); return act('vmove', {id: +t.dataset.id, to}); }
  if (t.dataset && t.dataset.vi) return act('vedit', {id: +t.dataset.id, [t.dataset.vi]: t.value});
  if (t.dataset && t.dataset.t) return act('intotal', {id: +t.dataset.t, on: t.checked});
};

/* ---------- กรรมการ (ปุ่มกดแบบเครื่องคิดเลข) ---------- */
let JD = null, kv = '', kv2 = '', jf = 'a', jmsg = '', jkey = '', jbusy = false;
async function judgeLoad() {
  JD = await api('judge');
  if (JD.lk && JD.lk.stage === 1 && JD.current) { // รอบรวม: แอดมินเปิดให้คะแนนรอบที่ 2 → จอกรรมการเปลี่ยนเป็นรอบ 2 ของคนเดิม
    JD.isLk = true; JD.round = JD.lk.name + ' · รอบที่ 2'; JD.mine = JD.lk.mine; JD.current = {...JD.current, revealed: JD.lk.revealed}; JD.skip = JD.lk.skip; if (JD.partner) { JD.partner = {...JD.partner, revealed: JD.lk.pRevealed}; JD.mine2 = JD.lk.pMine; } else JD.mine2 = null;
  }
}
// ตารางคะแนนรวมบนจอกรรมการ (ชุดเดียวกับที่จอไลฟ์กำลังโชว์ อ่านง่ายบนมือถือ เลื่อนดูได้ทุกอันดับ)
function rankV(s, d) {
  const cols = s.single ? [] : s.show, cell = v => v == null ? '–' : fmtn(v);
  return `<div class="box"><div class="mu" style="text-align:center">${esc(d.pgName)}</div><h2 style="text-align:center">${esc(s.title)}</h2><div style="overflow-x:auto"><table><thead><tr><th class="n">#</th><th>ผู้เข้าประกวด</th>${cols.map(r => `<th class="n">${esc(r.name)}</th>`).join('')}<th class="n">รวม</th></tr></thead><tbody>${s.rows.map(r => `<tr><td class="n"><b>${r.rank}</b></td><td class="stk">${esc(r.c.country ? r.c.country + ' · ' + r.c.name : r.c.name)}</td>${r.sm ? `<td colspan="${cols.length + 1}" style="text-align:center"><b>SOCIAL MEDIA</b></td>` : cols.map((x, i) => `<td class="n">${cell(r.per[i] && r.per[i].avg)}</td>`).join('') + `<td class="n"><b>${cell(r.tot)}</b></td>`}</tr>`).join('')}</tbody></table></div></div>`;
}
function judgeRender() {
  const d = JD, c = d.current, mine = d.mine, k2 = d.round + ':' + (c ? c.id : 0) + ':' + (d.partner ? d.partner.id : 0);
  if (jkey !== k2) { jkey = k2; kv = mine == null ? '' : String(mine); kv2 = d.mine2 == null ? '' : String(d.mine2); jf = mine == null ? 'a' : 'b'; jmsg = ''; }
  if (d.skip && !d.ranking) { app.innerHTML = topbar('กรรมการ: ' + esc(d.name)) + `<div class="box" style="text-align:center"><div class="mu">${esc(d.pgName)} · ${esc(d.round)}</div><p class="mu" style="margin-top:14px">รอบนี้คุณไม่ต้องให้คะแนน</p></div>`; return; }
  if (d.ranking) { app.innerHTML = topbar('กรรมการ: ' + esc(d.name)) + rankV(d.ranking, d); return; }
  if (d.pick && d.pick.on) return pickRender();
  if (c && d.partner) return battleRender();
  app.innerHTML = topbar('กรรมการ: ' + esc(d.name)) + `<div class="box" style="text-align:center"><div class="mu">${esc(d.pgName)} · ${esc(d.round)}</div>` + (!c ? '<p class="mu">รอผู้ดูแลเลือกผู้เข้าประกวด…</p>' : `${c.img ? `<div class="jph" style="margin-top:8px">${ph(c.img)}</div>` : ''}<div style="font-size:2.2rem;font-weight:700;line-height:1.2;text-transform:uppercase;margin-top:${c.img ? 0 : 14}px">${esc(c.country || c.name)}</div>${c.country ? `<div style="font-size:1.4rem;font-weight:500;line-height:1.25;margin-top:2px;text-transform:uppercase">${esc(c.name)}</div>` : ''}`
    + (c.revealed ? `<p class="mu">เปิดคะแนนแล้ว แก้ไขไม่ได้ คะแนนที่คุณให้: ${mine ?? '-'}</p>` : mine != null ? `<div class="val">${fmtn(mine)}</div><p class="ok" style="margin:6px 0">ส่งคะแนนแล้ว ล็อกเรียบร้อย แก้ไขไม่ได้</p><p class="mu">ถ้าต้องแก้ไข ให้แจ้งผู้ดูแล</p>` : d.closed ? '<p class="mu" style="margin-top:14px">ยังไม่เปิดให้ลงคะแนนรอบนี้ รอผู้ดูแลเปิด…</p>' : `<div class="val">${kv === '' ? '<span class="mu">–</span>' : esc(kv)}</div><div class="mu">คะแนนเต็ม ${d.max}</div><div class="kp">${'123456789'.split('').map(k => `<button data-k="${k}">${k}</button>`).join('')}<button data-k="max">${d.max}</button><button data-k=".">.</button><button data-k="0">0</button><button data-k="del">⌫</button><button class="cf" data-k="ok">ยืนยัน</button></div><p class="bad" style="margin:8px 0 0">${esc(jmsg)}</p>`)) + '</div>';
}
/* ---------- กรรมการ: รอบแบทเทิล (ให้คะแนน 2 คนพร้อมกัน ใส่ครบทั้งคู่แล้วกดส่งครั้งเดียว) ---------- */
const bLocked = d => d.mine != null && (!d.partner || d.mine2 != null);
function battleRender() {
  const d = JD, c = d.current, q = d.partner, rev = c.revealed || q.revealed, y = window.scrollY, lock = bLocked(d);
  const box = (x, v, mine, f) => { const sent = mine != null, on = !rev && !sent && !lock && jf === f;
    return `<div data-jf="${sent || rev ? '' : f}" style="flex:1;min-width:0;border:2px solid ${on ? 'var(--gold)' : 'var(--bd)'};border-radius:14px;padding:10px 6px;background:${on ? 'rgba(255,255,255,.04)' : 'transparent'}">${x.img ? `<div class="jph" style="width:72px;height:72px;font-size:2rem">${ph(x.img)}</div>` : ''}<div style="font-size:1.15rem;font-weight:700;line-height:1.15;text-transform:uppercase;word-break:break-word">${esc(x.country || x.name)}</div>${x.country ? `<div style="font-size:.9rem;line-height:1.2;text-transform:uppercase" class="mu">${esc(x.name)}</div>` : ''}<div class="val" style="font-size:2.4rem">${sent ? fmtn(mine) : v === '' ? '<span class="mu">–</span>' : esc(v)}</div>${sent ? '<div class="ok" style="font-size:.8rem">ส่งแล้ว 🔒</div>' : ''}</div>`; };
  app.innerHTML = topbar('กรรมการ: ' + esc(d.name)) + `<div class="box" style="text-align:center"><div class="mu">${esc(d.pgName)} · ${esc(d.round)} · ⚔️ แบทเทิล</div><div style="display:flex;gap:8px;align-items:stretch;margin-top:8px">${box(c, kv, d.mine, 'a')}<div style="align-self:center;font-weight:800;color:var(--gold)">VS</div>${box(q, kv2, d.mine2, 'b')}</div>`
    + (rev ? `<p class="mu" style="margin-top:10px">เปิดคะแนนแล้ว แก้ไขไม่ได้ · คะแนนที่คุณให้: ${d.mine ?? '-'} / ${d.mine2 ?? '-'}</p>` : lock ? '<p class="ok" style="margin:10px 0 4px">ส่งคะแนนทั้ง 2 คนแล้ว ล็อกเรียบร้อย แก้ไขไม่ได้</p><p class="mu">ถ้าต้องแก้ไข ให้แจ้งผู้ดูแล</p>' : d.closed ? '<p class="mu" style="margin-top:14px">ยังไม่เปิดให้ลงคะแนนรอบนี้ รอผู้ดูแลเปิด…</p>'
      : `<div class="mu" style="margin-top:8px">แตะช่องของแต่ละคนเพื่อใส่คะแนน · คะแนนเต็ม ${d.max}</div><div class="kp">${'123456789'.split('').map(k => `<button data-k="${k}">${k}</button>`).join('')}<button data-k="max">${d.max}</button><button data-k=".">.</button><button data-k="0">0</button><button data-k="del">⌫</button><button class="cf" data-k="ok">ส่งคะแนนทั้ง 2 คน</button></div><p class="bad" style="margin:8px 0 0">${esc(jmsg)}</p>`) + '</div>';
  window.scrollTo(0, y);
}
/* ---------- กรรมการ: โหมดติ๊กเลือกคน ---------- */
let pkSel = new Set(), pkKey = '';
function pickRender() {
  const d = JD, pk = d.pick, y = window.scrollY, k = d.round + ':' + pk.list.map(x => x.id).join(',');
  if (pkKey !== k) { pkKey = k; pkSel = new Set(pk.mine); jmsg = ''; }
  const nm = x => esc(x.country ? x.country + ' · ' + x.name : x.name), top = topbar('กรรมการ: ' + esc(d.name)), hd = `<div class="mu">${esc(d.pgName)} · ${esc(d.round)}</div>`;
  let h;
  if (pk.done) {
    const mine = pk.list.filter(x => pk.mine.includes(x.id));
    h = `<div class="box" style="text-align:center">${hd}<p class="ok" style="margin:10px 0 4px">ส่งการเลือกแล้ว ล็อกเรียบร้อย (${mine.length} คน) แก้ไขไม่ได้</p><p class="mu">ถ้าต้องแก้ไข ให้แจ้งผู้ดูแล</p></div><div class="box"><b>คนที่คุณเลือก</b>${mine.map(x => `<div class="ci"><div class="l">${th(x.img, x.no)}<div><b style="color:var(--gold)">${esc(x.no)}</b> ${nm(x)}</div></div></div>`).join('')}</div>`;
  } else if (d.closed) {
    h = `<div class="box" style="text-align:center">${hd}<p class="mu" style="margin-top:14px">ยังไม่เปิดให้ลงคะแนนรอบนี้ รอผู้ดูแลเปิด…</p></div>`;
  } else if (!pk.list.length) {
    h = `<div class="box" style="text-align:center">${hd}<p class="mu" style="margin-top:14px">ไม่มีผู้เข้าประกวดในรอบนี้</p></div>`;
  } else {
    const n = pk.n, c = pkSel.size;
    h = `<div class="box" style="text-align:center">${hd}<div style="font-size:1.2rem;font-weight:700;margin-top:6px">ติ๊กเลือกผู้เข้าประกวด</div><div class="mu">${n ? `เลือกได้ไม่เกิน ${n} คน` : 'เลือกกี่คนก็ได้'} · แตะที่ชื่อเพื่อเลือก/ยกเลิก</div></div>`
      + `<div>${pk.list.map(x => { const on = pkSel.has(x.id); return `<button class="pkb ${on ? 'p' : ''}" data-pk="${x.id}"><span class="ck">${on ? '✓' : ''}</span>${th(x.img, x.no)}<span style="min-width:0"><b>${esc(x.no)}</b> ${nm(x)}</span></button>`; }).join('')}</div>`
      + `<div class="pkbar"><div class="mu" style="text-align:center">เลือกแล้ว <b style="color:var(--ink)">${c}</b>${n ? ' / ' + n : ''} คน</div><p class="bad" style="margin:4px 0;text-align:center">${esc(jmsg)}</p><button class="cf big" style="width:100%" data-pkok="1">ยืนยันการเลือก</button></div>`;
  }
  app.innerHTML = top + h; window.scrollTo(0, y);
}
function pkToggle(id) {
  const pk = JD && JD.pick; if (!pk || pk.done || JD.closed || jbusy) return;
  jmsg = '';
  if (pkSel.has(id)) pkSel.delete(id);
  else if (pk.n && pkSel.size >= pk.n) jmsg = `เลือกครบ ${pk.n} คนแล้ว ยกเลิกคนอื่นก่อนถ้าจะเปลี่ยน`;
  else pkSel.add(id);
  pickRender();
}
async function pkSubmit() {
  const pk = JD && JD.pick; if (!pk || pk.done || JD.closed || jbusy) return;
  const c = pkSel.size; jmsg = '';
  if (!c) { jmsg = 'กรุณาเลือกอย่างน้อย 1 คน'; return pickRender(); }
  if (!confirm((pk.n && c < pk.n ? `คุณเลือกเพียง ${c} จาก ${pk.n} คน
` : '') + `ยืนยันส่งการเลือก ${c} คน?
ส่งแล้วแก้ไขเองไม่ได้`)) return;
  jbusy = true;
  try { await api('pick', {ids: [...pkSel]}); await judgeLoad(); }
  catch (e) { jmsg = e.status === 409 || e.status === 400 ? e.message : 'ส่งไม่สำเร็จ กรุณาลองอีกครั้ง'; if (e.status === 409) { try { await judgeLoad(); } catch (x) {} } }
  jbusy = false; judgeRender();
}
async function press(k) {
  const d = JD, c = d.current, two = !!(c && d.partner); if (d.skip || d.closed || !c || c.revealed || (two && d.partner.revealed) || bLocked(d) || jbusy) return;
  jmsg = '';
  if (two) { if (jf === 'a' && d.mine != null) jf = 'b'; if (jf === 'b' && d.mine2 != null) jf = 'a'; }
  const B = two && jf === 'b', get = () => B ? kv2 : kv, put = x => { if (B) kv2 = x; else kv = x; }, bad = x => x === '' || x === '.' || isNaN(+x);
  if (k === 'del') put(get().slice(0, -1));
  else if (k === 'max') put(String(d.max));
  else if (k === '.') { if (!get().includes('.')) put((get() || '0') + '.'); }
  else if (k === 'ok') {
    if (two ? ((d.mine == null && bad(kv)) || (d.mine2 == null && bad(kv2))) : bad(kv)) { jmsg = two ? 'กรุณากรอกคะแนนให้ครบทั้ง 2 คน' : 'กรุณากรอกคะแนน'; if (two) jf = d.mine == null && bad(kv) ? 'a' : 'b'; }
    else {
      jbusy = true;
      try { await api('score', two ? {score: d.mine == null ? kv : undefined, score2: d.mine2 == null ? kv2 : undefined, lk: d.isLk ? 1 : undefined} : {score: kv, lk: d.isLk ? 1 : undefined}); await judgeLoad(); }
      catch (e) { jmsg = e.status === 409 ? e.message : 'ส่งไม่สำเร็จ กรุณาลองอีกครั้ง'; if (e.status === 409) { try { await judgeLoad(); } catch (x) {} } }
      jbusy = false;
    }
  } else {
    const cv0 = get(); let n = cv0 === '0' ? k : cv0 + k;
    // ถ้าต่อเลขแล้วเกินคะแนนเต็ม (เช่น เต็ม 10 กด 9 แล้วกด 5 = 95) ให้เติมจุดทศนิยมให้เอง เป็น 9.5
    if (cv0 !== '' && cv0 !== '0' && !cv0.includes('.') && +n > d.max) n = cv0 + '.' + k;
    if (/^\d*\.?\d{0,2}$/.test(n) && +n <= d.max) put(n);
  }
  judgeRender();
}

/* ---------- เริ่มต้น ---------- */
function render() {
  document.body.classList.toggle('jd', ST.role === 'judge');
  if (!ST.role) return loginV();
  if (ST.role === 'super') return superV();
  if (ST.role === 'admin') { const r = adminV(); pvArm(); return r; }
  if (JD) judgeRender();
}
async function start(fromEnter) {
  clearInterval(timer);
  try {
    if (ST.role === 'super') { await superLoad(); render(); }
    else if (ST.role === 'admin') {
      await load(); if (!fromEnter) render();
      poll(async () => {
        if (editing || view === 'v' || view === 'm' || (document.activeElement && /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName))) return;
        const r = await pub('rev?pg=' + ST.pg); if (r.rev !== ST.p.rev) { await load(); render(); }
      }, 4000);
    } else {
      await judgeLoad(); render();
      poll(async () => { const r = await pub('rev?pg=' + ST.pg); if (r.rev !== JD.rev && !jbusy) { await judgeLoad(); render(); } }, 3000);
    }
  } catch (e) { logout(); }
}
async function boot() {
  if (Q.get('display')) return displayMode();
  app.addEventListener('click', onClick); app.addEventListener('change', onChange); app.addEventListener('input', onInput); app.addEventListener('paste', onPaste);
  addEventListener('resize', fit);
  addEventListener('keydown', e => {
    if (ST.role !== 'admin' || (view !== 'd' && view !== 'c')) return;
    const t = e.target; if (t && /INPUT|TEXTAREA|SELECT/.test(t.tagName)) return;
    const a = {' ': 'revcur', h: 'hide', H: 'hide', ArrowRight: 'next', ArrowLeft: 'prev', r: 'toggle', R: 'toggle'}[e.key]; if (!a) return;
    e.preventDefault(); onClick({target: {closest: s => s === '[data-a]' ? {dataset: {a, id: '', v: ''}} : null}});
  });
  let s = null; try { s = JSON.parse(localStorage.getItem(SK) || 'null'); } catch (e) {}
  if (!s || !s.code) return loginV();
  ST.code = s.code; ST.pg = s.pg; ST.role = s.role; ST.fromSuper = !!s.fromSuper;
  try {
    const me = await api('me');
    if (me.role === 'super') { if (!ST.fromSuper) { ST.role = 'super'; ST.pg = 0; } else ST.role = 'admin'; ST.co = false; ST.perms = null; } else { applyMe(me); ST.fromSuper = false; ST.pg = me.pg; }
    start();
  } catch (e) { clearSess(); ST.code = ''; ST.role = null; loginV(); }
}
boot();

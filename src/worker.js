import { buildDisplay, qualPlan, summaryVM, inR, grpOf, grpList } from '../public/core.js';

const J = (d, s = 200) => new Response(JSON.stringify(d), { status: s, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const eq = (a, b) => { if (!a || !b || a.length !== b.length) return false; let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i); return r === 0; };
const txt = (s, n = 100) => String(s ?? '').trim().slice(0, n);
// ชื่อทุกอย่าง (เวที/รอบ/ผู้เข้าประกวด/ประเทศ/กรรมการ) บังคับเป็นตัวพิมพ์ใหญ่ ไม่ว่าจะพิมพ์เล็กมา (ไทยไม่กระทบ) รหัสเข้าระบบไม่แตะ
const nm = (s, n = 100) => txt(s, n).toUpperCase();
const UP = s => String(s ?? '').toUpperCase();
const r2 = n => Math.round(n * 100) / 100;
const BUILD = 'v82'; // เลขเวอร์ชัน: จอไลฟ์เทียบกับของตัวเอง ถ้าไม่ตรง (มีการอัปเดตระบบ) จะรีโหลดหน้าเอง
const DEF = { max: '10', jw: '100', vm: 'share', agg: 'avg', vmode: 'all', rank: '0', mode: 'current', hide: '0', pre: 'dash', big: 'country', ns: 'classic', bs: 'classic', nsPal: 'usa', nsCol: '', nsPos: 'l', preImg: '1', avgOnly: '0', noj: '{}', annWin: '0', annLbl: '[]', lblW: '', winN: '3', winSkip1: '1', introSec: '4', holdSec: '0', sumPer: '10', sumSec: '8', showPV: '1', showJN: '1', sumScale: '100', barScale: '100', cardScale: '100', annScale: '100', lang: 'th', showLogo: '0', showRound: '1', auto: '0', c1: '#e3b95a', c2: '#1c1006', c3: '#f4e9d3', round: '0', cur: '0', ann: '[]', annAt: '0', annI: '-1', annEnd: '0', qcfg: '{}', cgrp: '{}', bat: '{}', lnk: '{}', lkst: '0', rord: '[]', sumG: '0', annG: '', annSt: '[]', ord: '{}', vx: '{}', qv: '{}', annPre: '{}' };
const HEX = /^#[0-9a-fA-F]{6}$/;

// ---------- CO-ADMIN: รหัสผู้ช่วยแอดมินของแต่ละเวที ติ๊กสิทธิ์ได้ (edit=แก้ไขข้อมูล/ตั้งค่า, scores=แก้คะแนน, advance=จัดการผู้เข้ารอบ, screen=สั่งขึ้นจอ) ----------
let coReady = null;
const ensureCo = env => (coReady = coReady || env.DB.prepare('CREATE TABLE IF NOT EXISTS coadmins (id INTEGER PRIMARY KEY AUTOINCREMENT, pg INTEGER NOT NULL, name TEXT NOT NULL, code TEXT NOT NULL, perms TEXT NOT NULL DEFAULT \'{}\')').run().catch(e => { coReady = null; throw e; }));
// VTR / รูปประกาศเข้ารอบ: ไฟล์เก็บใน D1 เป็นก้อนๆ (รูปและวิดีโอเกิน 2 MB ต่อแถวไม่ได้) สร้างตารางตอนใช้ครั้งแรก
const VCH = 600000; // ไบต์ต่อก้อน (ฝั่งแอดมินแบ่งไฟล์ตามค่านี้ ห้ามเปลี่ยนโดยไม่แก้ฝั่งแอดมิน)
let vtrReady = null;
const ensureVtr = env => (vtrReady = vtrReady || env.DB.batch([
  env.DB.prepare('CREATE TABLE IF NOT EXISTS vtr_items (id INTEGER PRIMARY KEY AUTOINCREMENT, pg INTEGER NOT NULL, rid INTEGER NOT NULL, kind TEXT NOT NULL, mime TEXT NOT NULL, name TEXT NOT NULL DEFAULT \'\', size INTEGER NOT NULL DEFAULT 0, cid INTEGER NOT NULL DEFAULT 0, sec REAL NOT NULL DEFAULT 0, pos INTEGER NOT NULL DEFAULT 0, ready INTEGER NOT NULL DEFAULT 0, updated INTEGER NOT NULL DEFAULT 0)'),
  env.DB.prepare('CREATE TABLE IF NOT EXISTS vtr_blobs (item INTEGER NOT NULL, idx INTEGER NOT NULL, data TEXT NOT NULL, PRIMARY KEY (item, idx))'),
]).catch(e => { vtrReady = null; throw e; }));
// โหมดติ๊กเลือกคน: picks = กรรมการคนไหนติ๊กใคร / pick_done = กรรมการคนไหนกดยืนยันส่งแล้ว (ล็อก) สร้างตารางตอนใช้ครั้งแรก
let pkReady = null;
const ensurePk = env => (pkReady = pkReady || env.DB.batch([
  env.DB.prepare('CREATE TABLE IF NOT EXISTS picks (round_id INTEGER NOT NULL, contestant_id INTEGER NOT NULL, judge_id INTEGER NOT NULL, PRIMARY KEY (round_id, contestant_id, judge_id))'),
  env.DB.prepare('CREATE TABLE IF NOT EXISTS pick_done (round_id INTEGER NOT NULL, judge_id INTEGER NOT NULL, PRIMARY KEY (round_id, judge_id))'),
]).catch(e => { pkReady = null; throw e; }));
// ลบข้อมูลติ๊กเลือกเมื่อลบผู้เข้าประกวด/กรรมการ/รอบ/ล้างข้อมูลซ้อม (kind: c / j / r / pg)
const pkWipe = async (env, kind, ids) => {
  try {
    await ensurePk(env); const db = env.DB;
    for (const id of [].concat(ids)) {
      if (kind === 'c') await db.prepare('DELETE FROM picks WHERE contestant_id=?').bind(id).run();
      else if (kind === 'j') { await db.prepare('DELETE FROM picks WHERE judge_id=?').bind(id).run(); await db.prepare('DELETE FROM pick_done WHERE judge_id=?').bind(id).run(); }
      else if (kind === 'r') { await db.prepare('DELETE FROM picks WHERE round_id=?').bind(id).run(); await db.prepare('DELETE FROM pick_done WHERE round_id=?').bind(id).run(); }
      else if (kind === 'pg') { const q = 'SELECT id FROM rounds WHERE pg=?'; await db.prepare(`DELETE FROM picks WHERE round_id IN (${q})`).bind(id).run(); await db.prepare(`DELETE FROM pick_done WHERE round_id IN (${q})`).bind(id).run(); }
    }
  } catch (e) {}
};
const jparse = (t, d) => { try { const o = JSON.parse(t); return o && typeof o === 'object' ? o : d; } catch (e) { return d; } };
const VXD = { rv: 0, sh: 0, hold: 5, lo: 'ann', ll: 'both', ls: 8, au: 1, is: 5, fi: 0.6, fo: 0.6, fx: 0.5, hf: 0.5, zm: 1 };
const vxClean = c => {
  const n = (v, lo, hi, d) => { v = +v; return Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.round(v * 10) / 10)) : d; };
  c = c || {};
  return { rv: c.rv ? 1 : 0, sh: c.sh ? 1 : 0, hold: n(c.hold, 1, 60, VXD.hold), lo: c.lo === 'az' ? 'az' : 'ann', ll: ['country', 'name'].includes(c.ll) ? c.ll : 'both', ls: n(c.ls, 0, 120, VXD.ls), au: c.au ? 1 : 0, is: n(c.is, 1, 120, VXD.is), fi: n(c.fi, 0, 5, VXD.fi), fo: n(c.fo, 0, 5, VXD.fo), fx: n(c.fx, 0, 5, VXD.fx), hf: n(c.hf, 0, 5, VXD.hf), zm: c.zm ? 1 : 0 };
};
const PKEYS = ['edit', 'scores', 'advance', 'screen'];
const parsePerms = s => { let o = {}; try { o = JSON.parse(s || '{}') || {}; } catch (e) {} const r = {}; PKEYS.forEach(k => (r[k] = !!o[k])); return r; };
const cleanPerms = o => { const r = {}; PKEYS.forEach(k => (r[k] = !!(o && o[k]))); return JSON.stringify(r); };
// สิทธิ์ที่แต่ละคำสั่งต้องใช้ (admin = เฉพาะแอดมินเวที/ผู้ดูแลหลัก CO-ADMIN ทำไม่ได้) คำสั่งที่ไม่อยู่ในรายการ CO-ADMIN จะทำไม่ได้
const PERM = {
  addc: 'edit', addcs: 'edit', editc: 'edit', editcs: 'edit', delc: 'edit', delmany: 'edit', addj: 'edit', editj: 'edit', jcode: 'edit', delj: 'edit', rdadd: 'edit', rdren: 'edit', rddel: 'edit', intotal: 'edit', rjskip: 'edit', img: 'edit',
  setscores: 'scores', clearscores: 'scores', savevotes: 'scores', pkclear: 'scores', pkset: 'advance',
  out: 'advance', outmany: 'advance', rd: 'advance', qualify: 'advance', qundo: 'advance', qset: 'advance', qord: 'advance', gset: 'advance', lnkset: 'advance', rdmove: 'edit', lkst: 'screen', bdraw: 'advance', bclear: 'advance',
  vnew: 'edit', vput: 'edit', vedit: 'edit', vmove: 'edit', vdel: 'edit', vset: 'edit', vopen: 'screen', vplay: 'screen', vstop: 'screen', vclose: 'screen', iopen: 'screen', inext: 'screen', iprev: 'screen', iclose: 'screen',
  cur: 'screen', annwin: 'screen', step: 'screen', reveal: 'screen', revmany: 'screen', annstart: 'screen', annstop: 'screen', jopen: 'screen',
  coadd: 'admin', coedit: 'admin', cocode: 'admin', codel: 'admin',
};
const SCREEN_KEYS = ['hide', 'mode', 'rank'];
// ค่าตั้งที่การกด "ประกาศเข้ารอบ" เปลี่ยน (ค่าเริ่มต้นไว้คืนค่าเวลาย้อนกลับ) ใช้กับปุ่มย้อนกลับ
const U_KEYS = { annG: '', annSt: '[]', ann: '[]', annI: '-1', annAt: '0', annEnd: '0', annWin: '0', hide: '0', mode: 'current', qv: '{}', ord: '{}' };
const undoSet = s => { const o = {}; for (const k of Object.keys(U_KEYS)) o[k] = s[k] ?? U_KEYS[k]; return o; };

const nojOf = s => { try { const o = JSON.parse(s.noj); return o && typeof o === 'object' ? o : {}; } catch (e) { return {}; } };
async function needScored(env, pg, rid, cid, s) {
  const sk = (nojOf(s)[rid] || []).map(Number);
  const js = (await env.DB.prepare('SELECT id FROM judges WHERE pg=?').bind(pg).all()).results.map(x => x.id).filter(id => !sk.includes(id));
  const got = (await env.DB.prepare('SELECT judge_id FROM scores WHERE round_id=? AND contestant_id=?').bind(rid, cid).all()).results.map(x => x.judge_id);
  return { t: js.length, n: js.filter(id => got.includes(id)).length };
}
async function getS(env, pg) {
  const o = { ...DEF };
  (await env.DB.prepare('SELECT key,value FROM settings WHERE pg=?').bind(pg).all()).results.forEach(r => (o[r.key] = r.value));
  return o;
}
// ทวีป/ประเภทของผู้เข้าประกวด เก็บเป็น JSON ใน settings (cgrp = {รหัสผู้เข้าประกวด: ชื่อทวีป}) ไม่ต้องแก้ตารางฐานข้อมูล
const grpClean = v => String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, 40).toUpperCase();
async function putGrp(env, pg, upd) { // upd = [[cid, label]] label ว่าง = ลบ
  if (!upd.length) return;
  const s = await getS(env, pg), live = new Set((await env.DB.prepare('SELECT id FROM contestants WHERE pg=?').bind(pg).all()).results.map(x => String(x.id))), o = {}, cur = jparse(s.cgrp, {});
  for (const k of Object.keys(cur)) if (live.has(k)) o[k] = cur[k];
  for (const [cid, g] of upd) { const v = grpClean(g); if (v) o[cid] = v; else delete o[cid]; }
  await setS(env, pg, 'cgrp', JSON.stringify(o));
}
const setS = async (env, pg, k, v) => {
  const put = (kk, vv) => env.DB.prepare('INSERT INTO settings(pg,key,value) VALUES(?,?,?) ON CONFLICT(pg,key) DO UPDATE SET value=excluded.value').bind(pg, kk, String(vv)).run();
  await put(k, v);
  if (k === 'cur') await put('lkst', '0'); // เปลี่ยนคน → รอบรวมกลับไปให้คะแนนรอบแรกก่อน
  if (k === 'cur' || (k === 'hide' && String(v) === '0')) await put('curAt', Date.now()); // เวลาที่คนนี้ขึ้นจอ ใช้นับเวลาการ์ดชื่อก่อนไปรอบถัดไปอัตโนมัติ
};
const bump = (env, pg) => env.DB.prepare('UPDATE pageants SET rev=rev+1 WHERE id=?').bind(pg).run();
const logE = (env, pg, who, round, c, what, from, to) => env.DB.prepare('INSERT INTO log(pg,t,who,round,c,what,from_v,to_v) VALUES(?,?,?,?,?,?,?,?)').bind(pg, Date.now(), who, round, c, what, from == null ? null : String(from), to == null ? null : String(to)).run();

// ภาพรวมข้อมูลของเวที (รูปแบบเดียวกับหน้าเว็บ) ใช้เฉพาะฝั่งเซิร์ฟเวอร์ ห้ามส่งออกตรง ๆ ให้หน้าจอสาธารณะ
async function vtrSnap(env, pg, s) {
  const cfg = jparse(s.vx, {}), qv = jparse(s.qv, {});
  let items = [];
  try {
    await ensureVtr(env);
    items = (await env.DB.prepare('SELECT id,rid,kind,mime,name,cid,sec,pos,updated,(SELECT 1 FROM vtr_blobs b WHERE b.item=vtr_items.id AND b.idx=-1) th FROM vtr_items WHERE pg=? AND ready=1 ORDER BY rid,pos,id').bind(pg).all()).results.map(x => ({ id: x.id, rid: x.rid, k: x.kind === 'vid' ? 'v' : 'i', cid: x.cid, sec: x.sec, name: x.name, th: !!x.th, u: `/api/vtr/${x.id}?v=${x.updated}` }));
  } catch (e) {}
  const out = {}; for (const k of Object.keys(cfg)) out[k] = vxClean(cfg[k]);
  return { cfg: out, items, qv: qv.m ? qv : {} };
}
async function snapshot(env, pgId, opt = {}) {
  const db = env.DB, P = await db.prepare('SELECT id,name,adm,rev FROM pageants WHERE id=?').bind(pgId).first();
  if (!P) return null;
  const s = await getS(env, pgId);
  const rounds = await rdList(env, pgId);
  const cs = (await db.prepare('SELECT id,no,name,country,votes FROM contestants WHERE pg=? ORDER BY no,id').bind(pgId).all()).results;
  const js = (await db.prepare('SELECT id,name,code FROM judges WHERE pg=? ORDER BY id').bind(pgId).all()).results;
  const sc = (await db.prepare('SELECT s.round_id,s.contestant_id,s.judge_id,s.score FROM scores s JOIN rounds r ON r.id=s.round_id WHERE r.pg=?').bind(pgId).all()).results;
  const rs = (await db.prepare('SELECT x.round_id,x.contestant_id,x.revealed,x.is_out,x.votes FROM results x JOIN rounds r ON r.id=x.round_id WHERE r.pg=?').bind(pgId).all()).results;
  const im = {};
  (await db.prepare("SELECT kind,id,updated FROM images WHERE (kind='contestant' AND id IN (SELECT id FROM contestants WHERE pg=?)) OR (kind='judge' AND id IN (SELECT id FROM judges WHERE pg=?)) OR (kind='logo' AND id=?)").bind(pgId, pgId, pgId).all()).results.forEach(r => (im[r.kind + r.id] = r.updated));
  const iu = (k, id) => (im[k + id] ? `/api/img/${k}/${id}?v=${im[k + id]}` : null);
  let round = +s.round; if (!rounds.some(r => r.id === round)) round = rounds[0] ? rounds[0].id : 0;
  const cg = jparse(s.cgrp, {});
  const p = {
    id: P.id, name: UP(P.name), rev: P.rev, max: +s.max, jw: +s.jw, vm: s.vm, agg: s.agg, vmode: s.vmode, rank: +s.rank, mode: s.mode, hide: s.hide === '1', pre: s.pre, big: s.big === 'name' ? 'name' : 'country', ns: s.ns === 'usa' ? 'usa' : 'classic', bs: s.bs === 'xmas' ? 'xmas' : 'classic', nsPal: ['usa', 'gold', 'emerald', 'violet', 'custom'].includes(s.nsPal) ? s.nsPal : 'usa', nsCol: /^#[0-9a-fA-F]{6}(,#[0-9a-fA-F]{6}){6}$/.test(s.nsCol || '') ? s.nsCol : '', nsPos: s.nsPos === 'r' ? 'r' : 'l', preImg: s.preImg !== '0', avgOnly: s.avgOnly === '1', introSec: +s.introSec, holdSec: +s.holdSec, sumPer: +s.sumPer, sumSec: +s.sumSec, showPV: s.showPV === '1', showJN: s.showJN === '1', sumG: s.sumG === '1', sumScale: +s.sumScale, barScale: +s.barScale, cardScale: +s.cardScale, annScale: +s.annScale, lang: s.lang,
    showLogo: s.showLogo === '1', showRound: s.showRound === '1', auto: s.auto === '1', col: { c1: s.c1, c2: s.c2, c3: s.c3 }, logo: iu('logo', pgId), round, cur: +s.cur,
    annOn: +s.annAt > 0, annIds: +s.annAt > 0 ? (() => { try { return JSON.parse(s.ann); } catch (e) { return []; } })() : [], annN: (() => { try { return JSON.parse(s.ann).length; } catch (e) { return 0; } })(), annI: +s.annI,
    lblW: s.lblW, winN: Math.min(10, Math.max(1, +s.winN || 3)), winSkip1: s.winSkip1 === '0' ? 0 : 1,
    lnk: Object.fromEntries(Object.entries(jparse(s.lnk, {})).filter(([k, v]) => rounds.some(r => r.id === +k) && rounds.some(r => r.id === +v)).map(([k, v]) => [k, +v])), lkst: s.lkst === '1' ? 1 : 0,
    bat: Object.fromEntries(Object.entries(jparse(s.bat, {})).map(([k, v]) => [k, (v && v.pairs) || []])), annG: +s.annAt > 0 ? (s.annG || '') : '', annSt: +s.annAt > 0 && s.annG === 'grp' ? jparse(s.annSt, []) : [],
    annL: +s.annAt > 0 && (s.annWin === '1' || s.annG) ? ((() => { try { return JSON.parse(s.annLbl); } catch (e) { return []; } })()[+s.annI] || '') : '',
    annId: +s.annAt > 0 ? ((() => { try { return JSON.parse(s.ann); } catch (e) { return []; } })()[+s.annI] || 0) : 0,
    vx: await vtrSnap(env, pgId, s),
    ordC: (() => { try { const o = JSON.parse(s.ord) || {}; return Array.isArray(o[+s.round]) ? o[+s.round] : []; } catch (e) { return []; } })(), ordR: (() => { try { return Object.keys(JSON.parse(s.ord) || {}).map(Number); } catch (e) { return []; } })(),
    undo: (() => { const u = jparse(s.undoQ, null); return u && u.rid && u.rid === round ? { rid: u.rid, at: u.at || 0 } : null; })(),
    qcfg: (() => { try { const o = JSON.parse(s.qcfg); return o && typeof o === 'object' ? o : {}; } catch (e) { return {}; } })(),
    rounds: rounds.map(r => ({ id: r.id, name: UP(r.name), inTotal: !!r.in_total, noJ: nojOf(s)[r.id] || [] })),
    C: cs.map(c => ({ id: c.id, no: c.no, name: UP(c.name), country: UP(c.country), grp: UP(String(cg[c.id] || '')), votes: c.votes, img: iu('contestant', c.id) })),
    J: js.map(j => ({ id: j.id, name: UP(j.name), img: iu('judge', j.id), ...(opt.codes ? { code: j.code } : {}) })),
    sc: {}, res: {},
  };
  if (opt.codes) { await ensureCo(env); p.CO = (await db.prepare('SELECT id,name,code,perms FROM coadmins WHERE pg=? ORDER BY id').bind(pgId).all()).results.map(x => ({ id: x.id, name: UP(x.name), code: x.code, perms: parsePerms(x.perms) })); }
  sc.forEach(x => { p.sc[x.round_id + ':' + x.contestant_id + ':' + x.judge_id] = x.score; });
  // โหมดติ๊กเลือกคน: pk[รอบ:คน] = จำนวนกรรมการที่ติ๊ก / pkJ[รอบ] = กรรมการที่ส่งแล้ว / pkBy[รอบ:กรรมการ] = คนที่กรรมการคนนั้นติ๊ก (ใช้ฝั่งแอดมิน ไม่ส่งขึ้นจอสาธารณะ)
  p.pk = {}; p.pkJ = {}; p.pkBy = {};
  try {
    await ensurePk(env);
    (await db.prepare('SELECT x.round_id,x.contestant_id,x.judge_id FROM picks x JOIN rounds r ON r.id=x.round_id WHERE r.pg=?').bind(pgId).all()).results.forEach(x => { const k = x.round_id + ':' + x.contestant_id, k2 = x.round_id + ':' + x.judge_id; p.pk[k] = (p.pk[k] || 0) + 1; (p.pkBy[k2] = p.pkBy[k2] || []).push(x.contestant_id); });
    (await db.prepare('SELECT x.round_id,x.judge_id FROM pick_done x JOIN rounds r ON r.id=x.round_id WHERE r.pg=?').bind(pgId).all()).results.forEach(x => { (p.pkJ[x.round_id] = p.pkJ[x.round_id] || []).push(x.judge_id); });
  } catch (e) {}
  rs.forEach(x => { p.res[x.round_id + ':' + x.contestant_id] = { rev: !!x.revealed, votes: x.votes, out: !!x.is_out }; });
  return p;
}

// ตรวจสิทธิ์: ผู้ดูแลหลัก (SUPER_PASSWORD) / แอดมินเวที (รหัสของเวที) / กรรมการ (รหัสที่แอดมินเวทีตั้ง) พร้อมกันเดารหัส
async function auth(req, env) {
  const pass = (req.headers.get('x-pass') || '').trim(), pg = parseInt(req.headers.get('x-pg') || '0', 10) || 0;
  if (!pass) return { err: 401 };
  const ip = req.headers.get('cf-connecting-ip') || 'x', now = Date.now();
  const f = await env.DB.prepare('SELECT COUNT(*) n FROM attempts WHERE ip=? AND t>?').bind(ip, now - 600000).first();
  if (f.n >= 40) return { err: 429 };
  let id = null;
  if (env.SUPER_PASSWORD && eq(pass, env.SUPER_PASSWORD)) id = { role: 'super', pg };
  else if (pg) {
    const P = await env.DB.prepare('SELECT id,name,adm FROM pageants WHERE id=?').bind(pg).first();
    if (P) {
      if (eq(pass.toUpperCase(), String(P.adm).toUpperCase())) id = { role: 'admin', pg, name: UP(P.name) };
      else { const j = await env.DB.prepare('SELECT id,name FROM judges WHERE pg=? AND upper(code)=upper(?)').bind(pg, pass).first(); if (j) id = { role: 'judge', pg, jid: j.id, name: UP(j.name), pgName: UP(P.name) };
        else { await ensureCo(env); const co = await env.DB.prepare('SELECT id,name,perms FROM coadmins WHERE pg=? AND upper(code)=upper(?)').bind(pg, pass).first(); if (co) id = { role: 'co', pg, coId: co.id, name: UP(co.name), pgName: UP(P.name), perms: parsePerms(co.perms) }; } }
    }
  }
  if (!id) { await env.DB.prepare('INSERT INTO attempts(ip,t) VALUES(?,?)').bind(ip, now).run(); if (Math.random() < .05) await env.DB.prepare('DELETE FROM attempts WHERE t<?').bind(now - 3600000).run(); return { err: 401 }; }
  return { id };
}

const own = (env, table, id, pg) => env.DB.prepare(`SELECT * FROM ${table} WHERE id=? AND pg=?`).bind(id, pg).first();
const ownRound = (env, id, pg) => own(env, 'rounds', id, pg);
const codeTaken = async (env, pg, code, exceptId, exceptCo) => {
  const P = await env.DB.prepare('SELECT adm FROM pageants WHERE id=?').bind(pg).first();
  if (P && String(P.adm).toUpperCase() === code.toUpperCase()) return true;
  const j = await env.DB.prepare('SELECT id FROM judges WHERE pg=? AND upper(code)=upper(?) AND id<>?').bind(pg, code, exceptId || 0).first();
  if (j) return true;
  await ensureCo(env);
  return !!(await env.DB.prepare('SELECT id FROM coadmins WHERE pg=? AND upper(code)=upper(?) AND id<>?').bind(pg, code, exceptCo || 0).first());
};
// ตกรอบในรอบก่อนหน้า (รอบเรียงตาม id) = ไม่อยู่ในรอบนี้
// ลำดับรอบ: เรียงตาม settings.rord (เลื่อนขึ้น/ลงได้) รอบที่ไม่อยู่ในรายการ (สร้างใหม่) ต่อท้ายตามเลขรอบ
async function rdList(env, pg) {
  const rows = (await env.DB.prepare('SELECT * FROM rounds WHERE pg=? ORDER BY id').bind(pg).all()).results;
  const rv = await env.DB.prepare("SELECT value FROM settings WHERE pg=? AND key='rord'").bind(pg).first(), o = jparse(rv ? rv.value : '[]', []);
  const pos = new Map((Array.isArray(o) ? o : []).map((x, i) => [+x, i]));
  return rows.map((r, i) => ({ r, k: pos.has(r.id) ? pos.get(r.id) : 1e9 + i })).sort((a, b) => a.k - b.k).map(x => x.r);
}
const idsBefore = async (env, pg, rid) => { const l = (await rdList(env, pg)).map(x => x.id), i = l.indexOf(+rid); return i < 0 ? [] : l.slice(0, i); };
const nextRound = async (env, pg, rid) => { const l = await rdList(env, pg), i = l.findIndex(x => x.id === +rid); return i >= 0 && i + 1 < l.length ? l[i + 1] : null; };
const elimBefore = async (env, pg, rid, cid) => { const b = await idsBefore(env, pg, rid); if (!b.length) return false; return !!(await env.DB.prepare(`SELECT 1 x FROM results WHERE contestant_id=? AND is_out=1 AND round_id IN (${b.map(() => '?').join(',')}) LIMIT 1`).bind(cid, ...b).first()); };
const ownIds = async (env, pg, raw) => {
  const ids = [...new Set((Array.isArray(raw) ? raw : []).map(Number).filter(n => Number.isInteger(n) && n > 0))].slice(0, 500), ok = [];
  for (let i = 0; i < ids.length; i += 50) {
    const ch = ids.slice(i, i + 50);
    (await env.DB.prepare(`SELECT id FROM contestants WHERE pg=? AND id IN (${ch.map(() => '?').join(',')})`).bind(pg, ...ch).all()).results.forEach(r => ok.push(r.id));
  }
  return ok;
};
// ลำดับให้คะแนนของรอบ: ถ้าไม่ได้เลือก "ตามเลขที่" และรอบก่อนเคยประกาศเข้ารอบไว้ → เรียงตามลำดับที่ประกาศ (คนที่ไม่อยู่ในลำดับนั้น เช่น เพิ่มทีหลัง ต่อท้ายตามเลขที่) ไม่งั้นเรียงตามเลขที่
// ===== รอบแบทเทิล: ให้คะแนน 2 คนพร้อมกัน · คู่สุ่มแล้วล็อกไว้ใน settings.bat = {รหัสรอบ: {pairs: [[a,b],...]}} (คนที่เหลือเดี่ยวให้คะแนนปกติ) =====
const batOf = (s, rid) => { const o = jparse(s.bat, {})[rid]; return o && Array.isArray(o.pairs) ? o.pairs : []; };
const partnerOf = (s, rid, cid, ok) => { for (const [a, b] of batOf(s, rid)) { if (a === cid && (!ok || ok.has(b))) return b; if (b === cid && (!ok || ok.has(a))) return a; } return 0; };
const orderedIds = async (env, pg, rid, s) => { // รอบแบทเทิล: เรียงตามคู่ (A1,B1,A2,B2,…) แล้วคนเดี่ยวต่อท้าย
  s = s || await getS(env, pg); const ids = await orderedIds0(env, pg, rid, s), pr = batOf(s, rid); if (!pr.length) return ids;
  const has = new Set(ids), out = [], used = new Set(); pr.forEach(([a, b]) => { if (has.has(a) && has.has(b) && !used.has(a) && !used.has(b)) { out.push(a, b); used.add(a); used.add(b); } });
  return out.concat(ids.filter(x => !used.has(x)));
};
const orderedIds0 = async (env, pg, rid, s) => {
  const ids = await activeIds(env, pg, rid); s = s || await getS(env, pg);
  let q = {}, o = {}; try { q = JSON.parse(s.qcfg) || {}; } catch (e) {} try { o = JSON.parse(s.ord) || {}; } catch (e) {}
  const a = o[rid]; if ((q[rid] || {}).ob === 'n' || !Array.isArray(a) || !a.length) return ids;
  const fr = (await rdList(env, pg))[0]; if (fr && fr.id === +rid) return ids; // รอบแรกของเวที ไม่มีรอบก่อนหน้า เรียงตามเลขที่เสมอ (กันลำดับประกาศเก่าที่ค้างอยู่ เช่นหลังลบรอบ/ทดลองประกาศ)
  const pos = new Map(a.map((x, i) => [x, i]));
  return ids.map((x, i) => ({ x, k: pos.has(x) ? pos.get(x) : a.length, i })).sort((u, v) => u.k - v.k || u.i - v.i).map(u => u.x);
};
const firstContestant = async (env, pg, roundId) => { const l = await orderedIds(env, pg, roundId); return l.length ? l[0] : 0; };
const curRound = async (env, pg, s) => {
  const r = s ? await ownRound(env, +s.round, pg) : null;
  return r || (await rdList(env, pg))[0] || null;
};
const activeIds = async (env, pg, rid) => { const b = await idsBefore(env, pg, rid), ne = b.length ? ` AND NOT EXISTS (SELECT 1 FROM results e WHERE e.contestant_id=c.id AND e.is_out=1 AND e.round_id IN (${b.map(() => '?').join(',')}))` : ''; return (await env.DB.prepare('SELECT c.id FROM contestants c WHERE c.pg=?' + ne + ' ORDER BY c.no,c.id').bind(pg, ...b).all()).results.map(x => x.id); };
// ซ่อนจออัตโนมัติ: เมื่อคะแนนของ "คนสุดท้ายของรอบ" เปิดอยู่บนจอและตั้งเวลาค้างไว้ (holdSec > 0) พอคะแนนเฟดหายแล้วให้ตั้ง hide=1 เอง
// ahAt = เวลาที่คะแนนคนสุดท้ายเริ่มโชว์ (0 = ไม่มีอะไรรอซ่อน) เซิร์ฟเวอร์เป็นคนเช็กตอนมีคนโพลล์ /api/rev จึงไม่ต้องเปิดหน้าแอดมินค้างไว้
const ahSet = (env, pg, v) => setS(env, pg, 'ahAt', v);
async function lastShown(env, pg, s) {
  if (+s.annAt > 0 || !(+s.holdSec > 0) || s.mode !== 'current' || s.hide === '1' || !+s.cur) return false; // กำลังประกาศอยู่ ห้ามซ่อนจอเอง
  const rd = await curRound(env, pg, s); if (!rd) return false;
  const l = await orderedIds(env, pg, rd.id, s); if (!l.length || !(l[l.length - 1] === +s.cur || l[l.length - 1] === partnerOf(s, rd.id, +s.cur))) return false; // คนสุดท้ายตามลำดับจริงของรอบ (แบทเทิล: คู่สุดท้ายก็นับ) (รอบหลังเรียงตามลำดับประกาศเข้ารอบ ไม่ใช่ตามเลขที่)
  const rs = await env.DB.prepare('SELECT revealed FROM results WHERE round_id=? AND contestant_id=?').bind(rd.id, +s.cur).first();
  return !!(rs && rs.revealed);
}
async function armAH(env, pg) { await ahSet(env, pg, (await lastShown(env, pg, await getS(env, pg))) ? Date.now() : 0); }
async function autoHide(env, pg, at) {
  const s = await getS(env, pg);
  if (!(await lastShown(env, pg, s))) { await ahSet(env, pg, 0); return false; }
  if (Date.now() < at + +s.holdSec * 1000 + 1500) return false;
  await ahSet(env, pg, 0); await setS(env, pg, 'hide', '1'); await bump(env, pg);
  return true;
}
// จบการประกาศเข้ารอบ: ซ่อนจอ แล้วไปรอบถัดไป (คนแรกของรอบนั้น) เหมือนกดเริ่มรอบใหม่ จอยังซ่อนอยู่จนกว่าจะกด "แสดงจอ"
async function finishAnn(env, pg) {
  const s = await getS(env, pg), rd = await curRound(env, pg, s);
  if (s.annWin === '1') { await setS(env, pg, 'annAt', 0); await setS(env, pg, 'annEnd', 0); await setS(env, pg, 'annWin', '0'); await setS(env, pg, 'hide', '1'); return; }
  await setS(env, pg, 'annAt', 0); await setS(env, pg, 'annEnd', 0);
  await goNextRound(env, pg, rd); await annRestore(env, pg, s);
}
// จบประกาศเข้ารอบ: คืนจอกลับไปเป็นสถานะก่อนกดประกาศ (hide / mode) ไม่ตัดเข้ารายชื่อ/VTR เอง
// ยกเว้นก่อนประกาศเปิด VTR (หรือรายชื่อ) ค้างอยู่ ก็กลับไปเล่น VTR ตามเดิม
async function annRestore(env, pg, s) {
  const pre = jparse(s.annPre, null); await setS(env, pg, 'annPre', '{}');
  if (!pre || typeof pre !== 'object') return;
  const q = pre.qv || {};
  await setS(env, pg, 'mode', pre.mode || 'current');
  await setS(env, pg, 'qv', ['vtr', 'list'].includes(q.m) ? JSON.stringify({ ...q, ts: Date.now() }) : '{}');
  await setS(env, pg, 'hide', pre.hide === '1' ? '1' : '0');
}
// ซ่อนจอ แล้วไปรอบถัดไป (คนแรกของรอบนั้น) จอยังซ่อนอยู่จนกว่าจะกด "แสดงจอ"
async function goNextRound(env, pg, rd) {
  await setS(env, pg, 'hide', '1');
  const nx = rd ? await nextRound(env, pg, rd.id) : null;
  if (nx) { await setS(env, pg, 'round', nx.id); await setS(env, pg, 'cur', await firstContestant(env, pg, nx.id)); }
}
// รอบที่ตั้ง "แสดงแค่การ์ดชื่อ": การ์ดคนสุดท้ายขึ้นแล้วเฟด + กรรมการส่งคะแนนคนสุดท้ายครบ → ซ่อนจอแล้วไปรอบถัดไปเอง
// ถ้ารอบนั้นตั้งจำนวนผู้เข้ารอบไว้และยังมีคนต้องคัดออก จะรอประกาศเข้ารอบก่อน (ประกาศจบแล้วไปรอบถัดไปเอง)
async function nmAutoNext(env, pg) {
  const s = await getS(env, pg); if (s.hide === '1' || +s.annAt > 0 || s.mode === 'ranking') return false;
  const rd = await curRound(env, pg, s); if (!rd) return false;
  let q = {}; try { q = JSON.parse(s.qcfg) || {}; } catch (e) {}
  const cfg = q[rd.id] || {}; if (!cfg.nm) return false;
  if (!(+s.introSec > 0) || Date.now() < (+s.curAt || 0) + +s.introSec * 1000 + 3500) return false;
  const ids = await orderedIds(env, pg, rd.id, s); if (!ids.length || !(+s.cur === ids[ids.length - 1] || partnerOf(s, rd.id, +s.cur) === ids[ids.length - 1])) return false;
  if (cfg.gm && +cfg.gn > 0) return false; // คัดรายทวีป: รอประกาศเข้ารอบก่อน
  if (+cfg.n > 0 && +cfg.n < ids.length) return false;
  const { t, n } = await needScored(env, pg, rd.id, +s.cur, s);
  if (!(t > 0 && n >= t)) return false;
  await goNextRound(env, pg, rd); await bump(env, pg); return true;
}
// การ์ดคนสุดท้ายขึ้นจอแล้ว (annEnd = เวลาที่เริ่มขึ้น) พอการ์ดเฟดหายแล้วให้จบการประกาศเอง เซิร์ฟเวอร์เช็กตอนมีคนโพลล์ /api/rev
// โหมดรูปเต็มจอ: จบการประกาศ → รายชื่อ/VTR เล่นต่อบนจอเอง (จดรายชื่อไว้ใน qv) ปิดสถานะประกาศ แล้วไปรอบใหม่ทันที
async function qvDetach(env, pg, s, rd, qv, ts) {
  await setS(env, pg, 'annAt', 0); await setS(env, pg, 'annEnd', 0); await goNextRound(env, pg, rd); await annRestore(env, pg, s);
}
async function annAutoEnd(env, pg, at) {
  const s = await getS(env, pg);
  if (!(+s.annAt > 0)) { await setS(env, pg, 'annEnd', 0); return false; }
  if (s.annWin === '1') return false;
  const qv = jparse(s.qv, {});
  if (qv.m) { // โหมดรูปเต็มจอ: คนสุดท้ายประกาศแล้ว รูปค้างครบเวลา → ขึ้นรายชื่อ + สลับรอบใหม่เอง
    if (qv.m !== 'draw') { await setS(env, pg, 'annEnd', 0); return false; }
    const hold = vxClean(jparse(s.vx, {})[qv.rid]).hold;
    if (Date.now() < at + hold * 1000 + 800) return false;
    const rd = await curRound(env, pg, s); if (!rd) return false;
    await qvDetach(env, pg, s, rd, qv, at + hold * 1000); await bump(env, pg); return true;
  }
  if (!(+s.introSec > 0) || Date.now() < at + +s.introSec * 1000 + 3500) return false;
  await finishAnn(env, pg); await bump(env, pg); return true;
}
const setReveal = (env, rid, cid, on) => env.DB.prepare('INSERT INTO results(round_id,contestant_id,revealed) VALUES(?,?,?) ON CONFLICT(round_id,contestant_id) DO UPDATE SET revealed=excluded.revealed').bind(rid, cid, on ? 1 : 0).run();

async function judgeSubmit(env, me, b) {
  const pg = me.pg, s = await getS(env, pg); let rd = await curRound(env, pg, s);
  const c = +s.cur ? await own(env, 'contestants', +s.cur, pg) : null;
  if (!rd || !c) return J({ error: 'ยังไม่มีผู้เข้าประกวดที่เปิดให้ให้คะแนน' }, 409);
  let rdA = rd; const lnk0 = +jparse(s.lnk, {})[rd.id] || 0; // รอบรวม: รอบนี้ผูกกับรอบที่ 2 (ให้คะแนนรอบ 2 ได้เมื่อแอดมินสั่งเปิด)
  if (b.lk) { if (!lnk0 || s.lkst !== '1') return J({ error: 'ยังไม่เปิดให้ให้คะแนนรอบที่ 2 รอผู้ดูแลเปิด' }, 409); rdA = rd; rd = await ownRound(env, lnk0, pg); if (!rd) return J({ error: 'ไม่พบรอบที่ 2' }, 409); }
  if (await elimBefore(env, pg, rd.id, c.id)) return J({ error: 'ผู้เข้าประกวดคนนี้ไม่ได้อยู่ในรอบนี้' }, 409);
  if ((nojOf(s)[rd.id] || []).map(Number).includes(me.jid)) return J({ error: 'รอบนี้คุณไม่ต้องให้คะแนน' }, 409);
  try { if (((JSON.parse(s.qcfg) || {})[rd.id] || {}).jc) return J({ error: 'ยังไม่เปิดให้ลงคะแนนรอบนี้ รอผู้ดูแลเปิด' }, 409); } catch (e) {}
  // รอบแบทเทิล: คู่ของคนปัจจุบัน (ให้คะแนน 2 คนในครั้งเดียว: score = คนปัจจุบัน, score2 = คู่)
  const pid = partnerOf(s, rdA.id, c.id, new Set(await activeIds(env, pg, rd.id))), tg = [{ id: c.id, v: b.score }]; // แบทเทิล+รอบรวม: ใช้คู่ที่ล็อกไว้ของรอบแรกกับรอบที่ 2 ด้วย
  if (pid) tg.push({ id: pid, v: b.score2 });
  const max = +s.max, todo = [];
  for (const t of tg) {
    const rs = await env.DB.prepare('SELECT revealed FROM results WHERE round_id=? AND contestant_id=?').bind(rd.id, t.id).first();
    if (rs && rs.revealed) return J({ error: 'เปิดคะแนนแล้ว แก้ไขไม่ได้' }, 409);
    const had = await env.DB.prepare('SELECT 1 x FROM scores WHERE round_id=? AND contestant_id=? AND judge_id=?').bind(rd.id, t.id, me.jid).first();
    if (had) continue; // ส่งไปแล้ว (เช่นแอดมินปลดล็อกแค่คนเดียว) ข้ามได้
    const v = r2(Number(t.v));
    if (t.v === '' || t.v == null || !Number.isFinite(v) || v < 0 || v > max) return J({ error: `คะแนนต้องอยู่ระหว่าง 0 ถึง ${max}` + (pid ? ' (ใส่ให้ครบทั้ง 2 คน)' : '') }, 400);
    todo.push({ id: t.id, v });
  }
  if (!todo.length) return J({ error: 'ส่งคะแนนไปแล้ว ล็อกแล้ว แก้ไขเองไม่ได้ ถ้าต้องแก้ให้แจ้งผู้ดูแล' }, 409);
  const rr = await env.DB.batch(todo.map(t => env.DB.prepare('INSERT INTO scores(round_id,contestant_id,judge_id,score) VALUES(?,?,?,?) ON CONFLICT(round_id,contestant_id,judge_id) DO NOTHING').bind(rd.id, t.id, me.jid, t.v)));
  if (rr.some(r => r.meta.changes !== 1)) return J({ error: 'ส่งคะแนนไปแล้ว ล็อกแล้ว แก้ไขเองไม่ได้ ถ้าต้องแก้ให้แจ้งผู้ดูแล' }, 409);
  let nm = false; try { nm = !!((JSON.parse(s.qcfg) || {})[rd.id] || {}).nm; } catch (e) {} // รอบแสดงแค่การ์ดชื่อ: เปิดคะแนนอัตโนมัติเมื่อกรรมการครบ (เข้าตารางสรุปปกติ แต่ไม่ขึ้นแถบบนจอ)
  if (s.auto === '1' || nm || lnk0) { // รอบรวม: เปิดคะแนนอัตโนมัติทันทีที่กรรมการส่งครบของแต่ละรอบ (รอบ 1 ครบ → เปิด + เปิดให้คะแนนรอบ 2 · รอบ 2 ครบ → เปิด)
    let all = true; for (const t of tg) { const { t: tt, n } = await needScored(env, pg, rd.id, t.id, s); if (!(tt > 0 && n >= tt)) all = false; }
    if (all) { for (const t of tg) await setReveal(env, rd.id, t.id, 1); if (lnk0 && !b.lk) await setS(env, pg, 'lkst', '1'); if (!nm) await armAH(env, pg); } // แบทเทิล: เปิดพร้อมกันทั้งคู่เมื่อกรรมการครบทั้ง 2 คน
  }
  await bump(env, pg);
  return J({ ok: true, score: todo.length ? todo[0].v : null });
}

// กรรมการติ๊กเลือกคน (รอบที่เปิดโหมดติ๊กเลือกคน): ส่งได้ครั้งเดียว ล็อกเหมือนคะแนน แก้ต้องให้แอดมินปลดล็อก
async function judgePick(env, me, b) {
  const pg = me.pg, s = await getS(env, pg), rd = await curRound(env, pg, s);
  if (!rd) return J({ error: 'ยังไม่มีรอบที่เปิดอยู่' }, 409);
  const qc = jparse(s.qcfg, {})[rd.id] || {};
  if (!qc.pk) return J({ error: 'รอบนี้ไม่ได้เปิดให้ติ๊กเลือกคน' }, 409);
  if (qc.jc) return J({ error: 'ยังไม่เปิดให้ลงคะแนนรอบนี้ รอผู้ดูแลเปิด' }, 409);
  if ((nojOf(s)[rd.id] || []).map(Number).includes(me.jid)) return J({ error: 'รอบนี้คุณไม่ต้องให้คะแนน' }, 409);
  const sn = await snapshot(env, pg), ok = new Set(sn.C.filter(c => inR(sn, rd.id, c)).map(c => c.id));
  const ids = [...new Set((Array.isArray(b.ids) ? b.ids : []).map(Number))], n = Math.max(0, Math.floor(+qc.pn || 0));
  if (!ids.length) return J({ error: 'กรุณาเลือกอย่างน้อย 1 คน' }, 400);
  if (ids.some(i => !ok.has(i))) return J({ error: 'มีผู้เข้าประกวดที่ไม่ได้อยู่ในรอบนี้' }, 400);
  if (n && ids.length > n) return J({ error: `เลือกได้ไม่เกิน ${n} คน` }, 400);
  await ensurePk(env);
  const r = await env.DB.prepare('INSERT INTO pick_done(round_id,judge_id) VALUES(?,?) ON CONFLICT DO NOTHING').bind(rd.id, me.jid).run();
  if (r.meta.changes !== 1) return J({ error: 'ส่งการเลือกไปแล้ว ล็อกแล้ว แก้เองไม่ได้ ถ้าต้องแก้ให้แจ้งผู้ดูแล' }, 409);
  await env.DB.batch(ids.map(i => env.DB.prepare('INSERT OR IGNORE INTO picks(round_id,contestant_id,judge_id) VALUES(?,?,?)').bind(rd.id, i, me.jid)));
  await bump(env, pg);
  return J({ ok: true, n: ids.length });
}

async function adminAction(env, a, b, pg, role, me) {
  const db = env.DB, who = role === 'super' ? 'ผู้ดูแลหลัก' : role === 'co' ? 'CO-ADMIN ' + UP((me && me.name) || '') : 'แอดมินเวที', id = +b.id || 0;
  const s = await getS(env, pg), rd = await curRound(env, pg, s);
  const bad = m => J({ error: m }, 400);
  if (role === 'co') {
    const need = a === 'settings' ? (SCREEN_KEYS.includes(b.k) ? 'screen' : 'edit') : PERM[a];
    if (!need || need === 'admin' || !(me && me.perms && me.perms[need])) return J({ error: 'CO-ADMIN นี้ไม่ได้รับอนุญาตให้ทำคำสั่งนี้' }, 403);
  }
  if (['rd', 'cur'].includes(a) && +s.annAt > 0) { await setS(env, pg, 'annAt', 0); await setS(env, pg, 'annEnd', 0); await setS(env, pg, 'qv', '{}'); }
  switch (a) {
    case 'coadd': {
      await ensureCo(env);
      const name = nm(b.name), code = txt(b.code, 40); if (!name || !code) return bad('กรอกชื่อและรหัสของ CO-ADMIN');
      if ((await db.prepare('SELECT COUNT(*) n FROM coadmins WHERE pg=?').bind(pg).first()).n >= 30) return bad('เพิ่ม CO-ADMIN ได้ไม่เกิน 30 คนต่อเวที');
      if (await codeTaken(env, pg, code)) return bad('รหัสนี้ถูกใช้แล้วในเวทีนี้');
      await db.prepare('INSERT INTO coadmins(pg,name,code,perms) VALUES(?,?,?,?)').bind(pg, name, code, cleanPerms(b.perms)).run(); break;
    }
    case 'coedit': {
      await ensureCo(env);
      const c = await db.prepare('SELECT id FROM coadmins WHERE id=? AND pg=?').bind(id, pg).first(); if (!c) return bad('ไม่พบ CO-ADMIN');
      if (b.name != null) { const name = nm(b.name); if (!name) return bad('กรุณากรอกชื่อ'); await db.prepare('UPDATE coadmins SET name=? WHERE id=?').bind(name, id).run(); }
      if (b.perms) await db.prepare('UPDATE coadmins SET perms=? WHERE id=?').bind(cleanPerms(b.perms), id).run(); break;
    }
    case 'cocode': {
      await ensureCo(env);
      const c = await db.prepare('SELECT id FROM coadmins WHERE id=? AND pg=?').bind(id, pg).first(); if (!c) return bad('ไม่พบ CO-ADMIN');
      const code = txt(b.code, 40); if (!code || (await codeTaken(env, pg, code, 0, id))) return bad('รหัสว่างหรือซ้ำ');
      await db.prepare('UPDATE coadmins SET code=? WHERE id=?').bind(code, id).run(); break;
    }
    case 'codel': {
      await ensureCo(env);
      await db.prepare('DELETE FROM coadmins WHERE id=? AND pg=?').bind(id, pg).run(); break;
    }
    case 'addc': {
      const name = nm(b.name); if (!name) return bad('กรุณากรอกชื่อ');
      const no = parseInt(b.no, 10) || (await db.prepare('SELECT COALESCE(MAX(no),0)+1 n FROM contestants WHERE pg=?').bind(pg).first()).n;
      const ri = await db.prepare('INSERT INTO contestants(pg,no,name,country) VALUES(?,?,?,?)').bind(pg, no, name, nm(b.country) || null).run();
      if (grpClean(b.grp)) await putGrp(env, pg, [[Number(ri.meta && ri.meta.last_row_id), b.grp]]); break;
    }
    case 'addcs': {
      // เพิ่มผู้เข้าประกวดหลายคนพร้อมรูป (ไม่บังคับ) ในครั้งเดียว ใช้ D1 batch เพื่อไม่ให้ชนลิมิตจำนวน query ต่อคำขอ
      const rows = Array.isArray(b.rows) ? b.rows : [];
      if (!rows.length) return bad('ไม่มีรายชื่อที่จะเพิ่ม');
      if (rows.length > 30) return bad('เพิ่มได้ครั้งละไม่เกิน 30 คน');
      const list = [];
      for (const r of rows) {
        const name = nm(r && r.name); if (!name) return bad('มีแถวที่ยังไม่ได้กรอกชื่อ');
        const img = r.img || null;
        if (img && (typeof img !== 'string' || img.length > 450000 || !/^data:image\/(jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(img))) return bad('รูปของ "' + name + '" ไม่ถูกต้องหรือใหญ่เกินไป');
        list.push({ no: Math.min(parseInt(r.no, 10) || 0, 99999), name, country: nm(r.country) || null, grp: grpClean(r.grp), img });
      }
      // เลขที่ที่เว้นว่าง = เลขของแถวก่อนหน้า + 1 (แถวแรกต่อจากเลขสูงสุดที่มีอยู่)
      let cur = (await db.prepare('SELECT COALESCE(MAX(no),0) n FROM contestants WHERE pg=?').bind(pg).first()).n;
      for (const r of list) { if (r.no <= 0) r.no = cur + 1; cur = r.no; }
      const ins = await db.batch(list.map(r => db.prepare('INSERT INTO contestants(pg,no,name,country) VALUES(?,?,?,?)').bind(pg, r.no, r.name, r.country)));
      const now = Date.now(), imgs = [];
      ins.forEach((res, i) => { const cid = Number(res.meta && res.meta.last_row_id); if (cid && list[i].img) imgs.push(db.prepare('INSERT INTO images(kind,id,data,updated) VALUES(?,?,?,?) ON CONFLICT(kind,id) DO UPDATE SET data=excluded.data, updated=excluded.updated').bind('contestant', cid, list[i].img, now)); });
      const gu = []; ins.forEach((res, i) => { const cid = Number(res.meta && res.meta.last_row_id); if (cid && list[i].grp) gu.push([cid, list[i].grp]); });
      if (gu.length) await putGrp(env, pg, gu);
      let warn = '';
      if (imgs.length) { try { await db.batch(imgs); } catch (e) { warn = 'เพิ่มรายชื่อแล้ว แต่บันทึกรูปไม่สำเร็จ ลองใส่รูปทีหลังที่ปุ่ม "รูป" ของแต่ละคน'; } }
      await bump(env, pg);
      return J(warn ? { ok: true, warn } : { ok: true });
    }
    case 'editcs': { // แก้ไขผู้เข้าประกวดหลายคนในครั้งเดียว (เลขที่ ชื่อ ประเทศ) ส่งมาเฉพาะแถวที่เปลี่ยน
      const rows = Array.isArray(b.rows) ? b.rows : [];
      if (!rows.length) return bad('ไม่มีรายการที่แก้');
      if (rows.length > 100) return bad('แก้ได้ครั้งละไม่เกิน 100 คน');
      const mine = new Map((await db.prepare('SELECT id,no FROM contestants WHERE pg=?').bind(pg).all()).results.map(x => [x.id, x.no])), ops = [], gu = [];
      for (const r of rows) {
        const cid = Number(r && r.id); if (!mine.has(cid)) return bad('ไม่พบผู้เข้าประกวดบางคน (อาจถูกลบไปแล้ว) รีเฟรชหน้าแล้วลองใหม่');
        const name = nm(r.name); if (!name) return bad('มีแถวที่ชื่อว่าง กรุณากรอกชื่อ');
        const no = parseInt(r.no, 10); // เว้นเลขที่ว่าง = คงเลขเดิม
        ops.push(db.prepare('UPDATE contestants SET no=?,name=?,country=? WHERE id=? AND pg=?').bind(Number.isFinite(no) ? Math.min(Math.max(no, 0), 99999) : mine.get(cid), name, nm(r.country) || null, cid, pg));
        if ('grp' in r) gu.push([cid, r.grp]);
      }
      for (let i = 0; i < ops.length; i += 40) await db.batch(ops.slice(i, i + 40));
      await putGrp(env, pg, gu);
      break;
    }
    case 'editc': {
      if (!(await own(env, 'contestants', id, pg))) return bad('ไม่พบผู้เข้าประกวด');
      const name = nm(b.name); if (!name) return bad('กรุณากรอกชื่อ');
      await db.prepare('UPDATE contestants SET no=?,name=?,country=? WHERE id=?').bind(parseInt(b.no, 10) || 0, name, nm(b.country) || null, id).run();
      if ('grp' in b) await putGrp(env, pg, [[id, b.grp]]); break;
    }
    case 'delc': {
      if (!(await own(env, 'contestants', id, pg))) return bad('ไม่พบผู้เข้าประกวด');
      await db.prepare('DELETE FROM scores WHERE contestant_id=?').bind(id).run(); await pkWipe(env, 'c', id);
      await db.prepare('DELETE FROM results WHERE contestant_id=?').bind(id).run();
      await db.prepare("DELETE FROM images WHERE kind='contestant' AND id=?").bind(id).run();
      await db.prepare('DELETE FROM contestants WHERE id=?').bind(id).run();
      if (+s.cur === id) await setS(env, pg, 'cur', 0); break;
    }
    case 'addj': {
      const name = nm(b.name), code = txt(b.code, 40); if (!name || !code) return bad('กรอกชื่อและรหัสเข้าระบบของกรรมการ');
      if (await codeTaken(env, pg, code)) return bad('รหัสนี้ถูกใช้แล้วในเวทีนี้');
      await db.prepare('INSERT INTO judges(pg,name,code) VALUES(?,?,?)').bind(pg, name, code).run(); break;
    }
    case 'editj': {
      if (!(await own(env, 'judges', id, pg))) return bad('ไม่พบกรรมการ');
      const name = nm(b.name); if (!name) return bad('กรุณากรอกชื่อ');
      await db.prepare('UPDATE judges SET name=? WHERE id=?').bind(name, id).run(); break;
    }
    case 'jcode': {
      if (!(await own(env, 'judges', id, pg))) return bad('ไม่พบกรรมการ');
      const code = txt(b.code, 40); if (!code || (await codeTaken(env, pg, code, id))) return bad('รหัสว่างหรือซ้ำ');
      await db.prepare('UPDATE judges SET code=? WHERE id=?').bind(code, id).run(); break;
    }
    case 'delj': {
      if (!(await own(env, 'judges', id, pg))) return bad('ไม่พบกรรมการ');
      await db.prepare('DELETE FROM scores WHERE judge_id=?').bind(id).run(); await pkWipe(env, 'j', id);
      await db.prepare("DELETE FROM images WHERE kind='judge' AND id=?").bind(id).run();
      await db.prepare('DELETE FROM judges WHERE id=?').bind(id).run(); break;
    }
    case 'rdadd': {
      const name = nm(b.name); if (!name) return bad('กรุณากรอกชื่อรอบ');
      await db.prepare('INSERT INTO rounds(pg,name) VALUES(?,?)').bind(pg, name).run(); break;
    }
    case 'rdmove': { // เลื่อนลำดับรอบขึ้น/ลง (dir -1 = ขึ้น, 1 = ลง) · คะแนนและการตั้งค่าของรอบไม่หาย
      const l = (await rdList(env, pg)).map(x => x.id), i = l.indexOf(id); if (i < 0) return bad('ไม่พบรอบ');
      const j = i + (+b.dir < 0 ? -1 : 1); if (j < 0 || j >= l.length) break;
      [l[i], l[j]] = [l[j], l[i]]; await setS(env, pg, 'rord', JSON.stringify(l)); break;
    }
    case 'rdren': {
      if (!(await ownRound(env, id, pg))) return bad('ไม่พบรอบ');
      const name = nm(b.name); if (!name) return bad('กรุณากรอกชื่อรอบ');
      await db.prepare('UPDATE rounds SET name=? WHERE id=?').bind(name, id).run(); break;
    }
    case 'rddel': {
      if (!(await ownRound(env, id, pg))) return bad('ไม่พบรอบ');
      if ((await db.prepare('SELECT COUNT(*) n FROM rounds WHERE pg=?').bind(pg).first()).n < 2) return bad('ต้องมีอย่างน้อย 1 รอบ');
      await db.prepare('DELETE FROM scores WHERE round_id=?').bind(id).run(); await pkWipe(env, 'r', id);
      await db.prepare('DELETE FROM results WHERE round_id=?').bind(id).run();
      try { await ensureVtr(env); const keep = await db.prepare('SELECT id FROM rounds WHERE pg=? AND id<>? ORDER BY id LIMIT 1').bind(pg, id).first(); if (keep) await db.prepare('UPDATE vtr_items SET rid=? WHERE rid=? AND pg=?').bind(keep.id, id, pg).run(); await db.prepare('DELETE FROM vtr_blobs WHERE item IN (SELECT id FROM vtr_items WHERE rid=? AND pg=?)').bind(id, pg).run(); await db.prepare('DELETE FROM vtr_items WHERE rid=? AND pg=?').bind(id, pg).run(); } catch (e) {}
      await db.prepare('DELETE FROM rounds WHERE id=?').bind(id).run();
      if (+s.rank === id) await setS(env, pg, 'rank', 0);
      if (rd && rd.id === id) { const f = (await rdList(env, pg))[0]; await setS(env, pg, 'round', f.id); await setS(env, pg, 'cur', await firstContestant(env, pg, f.id)); }
      break;
    }
    case 'rd': { // เริ่มรอบใหม่ แล้วกลับไปคนที่ 1 ของรอบนั้น
      if (!(await ownRound(env, id, pg))) return bad('ไม่พบรอบ');
      await setS(env, pg, 'round', id); await setS(env, pg, 'cur', await firstContestant(env, pg, id));
      await setS(env, pg, 'hide', '1'); break; // ซ่อนจอทั้งหมดไว้ก่อน จนกว่าจะกด "แสดงจอ" คนแรกถึงจะขึ้น
    }
    case 'intotal': {
      if (!(await ownRound(env, id, pg))) return bad('ไม่พบรอบ');
      await db.prepare('UPDATE rounds SET in_total=? WHERE id=?').bind(b.on ? 1 : 0, id).run(); break;
    }
    case 'rjskip': {
      if (!(await ownRound(env, id, pg))) return bad('ไม่พบรอบ');
      const o = nojOf(s);
      if (b.all) { const ids = (await db.prepare('SELECT id FROM judges WHERE pg=?').bind(pg).all()).results.map(x => x.id); if (b.on && ids.length) o[id] = ids; else delete o[id]; await setS(env, pg, 'noj', JSON.stringify(o)); break; }
      const jid = +b.jid; if (!(await own(env, 'judges', jid, pg))) return bad('ไม่พบกรรมการ');
      const l = (o[id] || []).map(Number).filter(x => x !== jid); if (b.on) l.push(jid);
      if (l.length) o[id] = l; else delete o[id];
      await setS(env, pg, 'noj', JSON.stringify(o)); break;
    }
    case 'cur': {
      if (!(await own(env, 'contestants', id, pg))) return bad('ไม่พบผู้เข้าประกวด');
      await setS(env, pg, 'cur', id); break;
    }
    case 'step': {
      if (+s.annAt > 0) { // กำลังประกาศเข้ารอบ: ถัดไป/ก่อนหน้า = เลื่อนการ์ดชื่อ (ถัดไปหลังคนสุดท้าย = จบการประกาศ)
        let ids = []; try { ids = JSON.parse(s.ann); } catch (e) {}
        const i = +s.annI, ni = b.dir === 'prev' ? Math.max(-1, i - 1) : i + 1, qv = jparse(s.qv, {});
        if (qv.m) { // โหมดรูปประกาศเข้ารอบ: วิ่งสุ่ม → ประกาศทีละคน → รายชื่อ → VTR (ถัดไป = ข้ามไปขั้นต่อไป ก่อนหน้า = ย้อนกลับมาวิ่งสุ่ม)
          const now = Date.now();
          if (qv.m === 'draw' && vxClean(jparse(s.vx, {})[qv.rid]).sh) { // โหมดมีช่วงโชว์ตัว: วิ่งสุ่ม → รูปคนที่ประกาศ (ค้างจนกดถัดไป) → จอว่าง → วิ่งสุ่มต่อ (bl: 0 = ค้างรูป, 1 = จอว่าง, 2 = วิ่งสุ่มหลังโชว์ตัว)
            const bl = +qv.bl || 0, put = (ai, nb) => Promise.all([setS(env, pg, 'annI', ai), setS(env, pg, 'qv', JSON.stringify({ m: 'draw', rid: qv.rid, ts: now, bl: nb }))]);
            if (b.dir === 'prev') { if (i >= 0) { if (bl === 0) await put(i - 1, i === 0 ? 0 : 2); else if (bl === 2) await put(i, 1); else await put(i, 0); } }
            else if (i < 0) await put(0, 0);
            else if (bl === 0) await put(i, 1);
            else if (bl === 2) await put(i + 1, 0);
            else if (i + 1 >= ids.length) { await setS(env, pg, 'annAt', 0); await setS(env, pg, 'annEnd', 0); await goNextRound(env, pg, rd); await annRestore(env, pg, s); break; }
            else await put(i, 2);
            await setS(env, pg, 'annEnd', 0); break;
          }
          if (b.dir === 'prev') { await setS(env, pg, 'annI', ni); await setS(env, pg, 'qv', JSON.stringify({ m: 'draw', rid: qv.rid, ts: now })); }
          else if (qv.m === 'draw') {
            if (ni >= ids.length) { // ประกาศครบ: รายชื่อ/VTR เล่นต่อบนจอเอง (จดรายชื่อไว้ใน qv) แล้วปิดสถานะประกาศ + ไปรอบใหม่ทันที
              await setS(env, pg, 'annAt', 0); await setS(env, pg, 'annEnd', 0); await goNextRound(env, pg, rd); await annRestore(env, pg, s); break;
            }
            else { await setS(env, pg, 'annI', ni); await setS(env, pg, 'qv', JSON.stringify({ m: 'draw', rid: qv.rid, ts: now })); }
          } else if (qv.m === 'list') await setS(env, pg, 'qv', JSON.stringify({ m: 'vtr', rid: qv.rid, ts: now }));
          await setS(env, pg, 'annEnd', b.dir !== 'prev' && qv.m === 'draw' && ni === ids.length - 1 ? Date.now() : 0); break;
        }
        let nj = ni; // ประกาศทีละทวีป: ถัดไป/ก่อนหน้า = ข้ามไปจบที่คนสุดท้ายของทวีปถัดไป/ก่อนหน้า (จอขึ้นรายชื่อทั้งทวีป)
        if (s.annG === 'grp') { const st = jparse(s.annSt, []); nj = b.dir === 'prev' ? Math.max(-1, ...st.filter(x => x < i), -1) : (st.find(x => x > i) ?? ids.length); }
        if (nj >= ids.length) await finishAnn(env, pg); else { await setS(env, pg, 'annI', nj); await setS(env, pg, 'annEnd', nj === ids.length - 1 ? Date.now() : 0); }
        break;
      }
      const l = await orderedIds(env, pg, rd.id, s);
      if (!l.length) break;
      const i = l.indexOf(+s.cur), pr = rd ? partnerOf(s, rd.id, +s.cur, new Set(l)) : 0; // แบทเทิล: ถัดไป/ก่อนหน้า = ข้ามทีละคู่ (ไม่หยุดที่คนที่เป็นคู่กัน)
      if (pr) {
        const lead = x => { const q = partnerOf(s, rd.id, x, new Set(l)); return q && l.indexOf(q) < l.indexOf(x) ? q : x; };
        let tgt = +s.cur;
        if (b.dir === 'prev') { let k = i - 1; while (k >= 0 && l[k] === pr) k--; tgt = k >= 0 ? lead(l[k]) : lead(l[0]); }
        else { let k = i + 1; while (k < l.length && l[k] === pr) k++; tgt = k < l.length ? l[k] : (l.indexOf(pr) > i ? pr : +s.cur); if (k >= l.length) tgt = +s.cur; }
        await setS(env, pg, 'cur', tgt); break;
      }
      await setS(env, pg, 'cur', b.dir === 'prev' ? l[Math.max(0, i < 0 ? 0 : i - 1)] : l[Math.min(l.length - 1, i + 1)]); break;
    }
    case 'reveal': {
      if (!(await own(env, 'contestants', id, pg))) return bad('ไม่พบผู้เข้าประกวด');
      if (b.lk) { const r2 = rd ? +jparse(s.lnk, {})[rd.id] || 0 : 0; if (!r2 || !(await ownRound(env, r2, pg))) return bad('รอบนี้ไม่ได้ตั้งรอบรวม'); await setReveal(env, r2, id, b.on); { const pid = partnerOf(s, rd.id, id, new Set(await activeIds(env, pg, r2))); if (pid) await setReveal(env, r2, pid, b.on); } break; } // รอบรวม: เปิด/ซ่อนคะแนนรอบที่ 2
      await setReveal(env, rd.id, id, b.on);
      { const pid = rd ? partnerOf(s, rd.id, id, new Set(await activeIds(env, pg, rd.id))) : 0; if (pid) await setReveal(env, rd.id, pid, b.on); } // แบทเทิล: เปิด/ปิดคะแนนพร้อมกันทั้งคู่
      break;
    }
    case 'out': {
      if (!(await own(env, 'contestants', id, pg))) return bad('ไม่พบผู้เข้าประกวด');
      const tr = +b.round ? await ownRound(env, +b.round, pg) : rd; if (!tr) return bad('ไม่พบรอบ');
      const x = await db.prepare('SELECT is_out FROM results WHERE round_id=? AND contestant_id=?').bind(tr.id, id).first();
      await db.prepare('INSERT INTO results(round_id,contestant_id,revealed,is_out) VALUES(?,?,0,?) ON CONFLICT(round_id,contestant_id) DO UPDATE SET is_out=excluded.is_out').bind(tr.id, id, x && x.is_out ? 0 : 1).run(); break;
    }
    case 'outmany': {
      const ids = await ownIds(env, pg, b.ids); if (!rd || !ids.length) break;
      await db.batch(ids.map(cid => db.prepare('INSERT INTO results(round_id,contestant_id,revealed,is_out) VALUES(?,?,0,?) ON CONFLICT(round_id,contestant_id) DO UPDATE SET is_out=excluded.is_out').bind(rd.id, cid, b.on ? 1 : 0))); break;
    }
    case 'qualify': { // ติ๊กผู้เข้ารอบ: คนในรอบนี้ที่ไม่ได้ติ๊กจะตกรอบ (ไม่ไปทุกรอบถัดไป)
      const ids = await ownIds(env, pg, b.ids); if (!rd) break;
      if (!ids.length) return bad('ยังไม่ได้ติ๊กผู้เข้ารอบ');
      const yes = new Set(ids), act = await activeIds(env, pg, rd.id);
      // รางวัล Social Media ให้คนที่ตกรอบไปแล้ว: ล้างสถานะตกรอบของรอบก่อนๆ ให้กลับเข้ามา
      const smId = +(jparse(s.qcfg, {})[rd.id] || {}).sm || 0; let back = [];
      if (smId && yes.has(smId) && !act.includes(smId)) {
        const before = new Set(await idsBefore(env, pg, rd.id));
        back = (await db.prepare('SELECT round_id FROM results WHERE contestant_id=? AND is_out=1').bind(smId).all()).results.map(x => x.round_id).filter(r => before.has(r));
      }
      // จดสถานะก่อนบันทึก ไว้ให้ปุ่มย้อนกลับ (ผลเข้า/ตกรอบเดิมของคนในรอบนี้ + ค่าตั้งจอประกาศ)
      try {
        const had = new Map((await db.prepare('SELECT contestant_id,is_out FROM results WHERE round_id=?').bind(rd.id).all()).results.map(x => [x.contestant_id, x.is_out ? 1 : 0]));
        await setS(env, pg, 'undoQ', JSON.stringify({ rid: rd.id, at: Date.now(), res: act.map(cid => ({ cid, out: had.get(cid) || 0 })), back, bc: smId, set: undoSet(s) }));
      } catch (e) {}
      if (back.length) { await db.batch(back.map(r => db.prepare('UPDATE results SET is_out=0 WHERE round_id=? AND contestant_id=?').bind(r, smId))); act.push(smId); }
      if (act.length) await db.batch(act.map(cid => db.prepare('INSERT INTO results(round_id,contestant_id,revealed,is_out) VALUES(?,?,0,?) ON CONFLICT(round_id,contestant_id) DO UPDATE SET is_out=excluded.is_out').bind(rd.id, cid, yes.has(cid) ? 0 : 1)));
      break;
    }
    case 'qset': { // ตั้งจำนวนผู้เข้ารอบ (รวมที่นั่ง Popular Vote) และเปิด/ปิดที่นั่งโหวตของแต่ละรอบ เก็บเป็น JSON ใน settings ไม่ต้องแก้ตารางฐานข้อมูล
      if (!(await ownRound(env, id, pg))) return bad('ไม่พบรอบ');
      const n = b.n === '' || b.n == null ? 0 : Number(b.n);
      if (!Number.isInteger(n) || n < 0 || n > 1000) return bad('จำนวนผู้เข้ารอบต้องเป็นจำนวนเต็ม 0 ขึ้นไป (0 = ยังไม่ตั้ง)');
      let q = {}; try { q = JSON.parse(s.qcfg) || {}; } catch (e) {}
      const live = new Set((await db.prepare('SELECT id FROM rounds WHERE pg=?').bind(pg).all()).results.map(x => String(x.id))), o = {};
      for (const k of Object.keys(q)) if (live.has(k)) o[k] = q[k];
      o[id] = { ...(q[id] || {}), n, sm: b.sm === undefined ? +(q[id] || {}).sm || 0 : Math.floor(+b.sm) || 0, pv: !!b.pv, nm: !!b.nm, ge: !!b.ge };
      await setS(env, pg, 'qcfg', JSON.stringify(o)); break;
    }
    case 'pkset': { // เปิด/ปิดโหมดติ๊กเลือกคนของรอบนี้ + จำนวนที่กรรมการเลือกได้ (0 = ไม่จำกัด)
      if (!(await ownRound(env, id, pg))) return bad('ไม่พบรอบ');
      const n = b.n === '' || b.n == null ? 0 : Number(b.n);
      if (!Number.isInteger(n) || n < 0 || n > 1000) return bad('จำนวนที่เลือกได้ต้องเป็นจำนวนเต็ม 0 ขึ้นไป (ว่าง/0 = ไม่จำกัด)');
      let q = {}; try { q = JSON.parse(s.qcfg) || {}; } catch (e) {}
      q[id] = { ...(q[id] || {}), pk: !!b.on, pn: n };
      await setS(env, pg, 'qcfg', JSON.stringify(q)); break;
    }
    case 'pkclear': { // ปลดล็อกการติ๊กเลือกของกรรมการคนหนึ่งในรอบนี้ (ลบที่เลือกไว้ ให้เลือกใหม่ได้) บันทึกลงประวัติ
      const rdn = await db.prepare('SELECT name FROM rounds WHERE id=? AND pg=?').bind(id, pg).first(); if (!rdn) return bad('ไม่พบรอบ');
      const jid = +b.jid; if (!(await own(env, 'judges', jid, pg))) return bad('ไม่พบกรรมการ');
      await ensurePk(env);
      const jn = (await db.prepare('SELECT name FROM judges WHERE id=?').bind(jid).first()).name;
      const cnt = (await db.prepare('SELECT COUNT(*) n FROM picks WHERE round_id=? AND judge_id=?').bind(id, jid).first()).n;
      await db.prepare('DELETE FROM picks WHERE round_id=? AND judge_id=?').bind(id, jid).run();
      await db.prepare('DELETE FROM pick_done WHERE round_id=? AND judge_id=?').bind(id, jid).run();
      await logE(env, pg, who, UP(rdn.name), '-', 'ปลดล็อกการติ๊กเลือกของ ' + UP(jn), cnt + ' คน', null); break;
    }
    case 'qord': { // ลำดับให้คะแนนของรอบนี้: a = ตามลำดับที่ประกาศเข้ารอบก่อนหน้า (ค่าเริ่มต้น) / n = ตามเลขที่
      if (!(await ownRound(env, id, pg))) return bad('ไม่พบรอบ');
      let q = {}; try { q = JSON.parse(s.qcfg) || {}; } catch (e) {}
      q[id] = { ...(q[id] || {}), ob: b.ob === 'n' ? 'n' : 'a' };
      await setS(env, pg, 'qcfg', JSON.stringify(q)); break;
    }
    case 'bdraw': { // รอบแบทเทิล: สุ่มจับคู่ผู้เข้าประกวดที่ยังอยู่ในรอบ แล้วล็อกคู่ไว้ทันที (สุ่มใหม่ไม่ได้จนกว่าจะกดปลดล็อก) · เลขคี่ = เหลือ 1 คนให้คะแนนเดี่ยวปกติ
      if (!(await ownRound(env, id, pg))) return bad('ไม่พบรอบ');
      const bt = jparse(s.bat, {}); if ((bt[id] || {}).pairs && bt[id].pairs.length) return bad('รอบนี้สุ่มคู่และล็อกไว้แล้ว ถ้าจะสุ่มใหม่ให้กดปลดล็อกก่อน');
      const ids = (await activeIds(env, pg, id)).slice(); if (ids.length < 2) return bad('ต้องมีผู้เข้าประกวดในรอบอย่างน้อย 2 คน');
      for (let i = ids.length - 1; i > 0; i--) { const k = Math.floor(Math.random() * (i + 1)); [ids[i], ids[k]] = [ids[k], ids[i]]; }
      const pairs = []; for (let i = 0; i + 1 < ids.length; i += 2) pairs.push([ids[i], ids[i + 1]]);
      bt[id] = { pairs, ts: Date.now() }; await setS(env, pg, 'bat', JSON.stringify(bt)); await setS(env, pg, 'cur', pairs[0][0]); break;
    }
    case 'bclear': { // ปลดล็อกคู่ของรอบ (ลบคู่ทั้งหมด) · คะแนนที่ให้ไปแล้วไม่หาย
      if (!(await ownRound(env, id, pg))) return bad('ไม่พบรอบ');
      const bt = jparse(s.bat, {}); delete bt[id]; await setS(env, pg, 'bat', JSON.stringify(bt)); break;
    }
    case 'lnkset': { // รอบรวม: ผูกรอบนี้ (รอบแรก) กับรอบที่ 2 · to = 0 → ยกเลิก
      if (!(await ownRound(env, id, pg))) return bad('ไม่พบรอบ');
      const to = +b.to || 0, o = jparse(s.lnk, {});
      if (to) { if (to === id || !(await ownRound(env, to, pg))) return bad('เลือกรอบที่ 2 ไม่ถูกต้อง'); o[id] = to; } else delete o[id];
      await setS(env, pg, 'lnk', JSON.stringify(o)); await setS(env, pg, 'lkst', '0'); break;
    }
    case 'lkst': { await setS(env, pg, 'lkst', b.on ? '1' : '0'); break; } // รอบรวม: เปิด/ปิดให้กรรมการให้คะแนนรอบที่ 2
    case 'gset': { // ตั้งค่าคัดผู้เข้ารอบรายทวีปของรอบนี้: gm = '' (ปิด · คัดตามคะแนนรวมเหมือนเดิม) / all (ประกาศรวมทุกทวีป) / grp (ประกาศทีละทวีป) / one (ประกาศทีละประเทศ เรียงตามทวีป) · gn = จำนวนผู้เข้ารอบต่อทวีป · go = ลำดับทวีป
      if (!(await ownRound(env, id, pg))) return bad('ไม่พบรอบ');
      const gm = ['all', 'grp', 'one', 'rr'].includes(b.gm) ? b.gm : '', gn = b.gn === '' || b.gn == null ? 0 : Number(b.gn);
      if (!Number.isInteger(gn) || gn < 0 || gn > 1000) return bad('จำนวนต่อทวีปต้องเป็นจำนวนเต็ม 0 ขึ้นไป');
      if (gm && !gn) return bad('ใส่จำนวนผู้เข้ารอบต่อทวีปก่อน');
      const go = Array.isArray(b.go) ? [...new Set(b.go.map(grpClean).filter(Boolean))].slice(0, 30) : [];
      let q = {}; try { q = JSON.parse(s.qcfg) || {}; } catch (e) {}
      q[id] = { ...(q[id] || {}), gm, gn, go };
      await setS(env, pg, 'qcfg', JSON.stringify(q)); break;
    }
    case 'vset': { // ตั้งค่า VTR / รูปประกาศเข้ารอบ ของรอบนี้
      if (!(await ownRound(env, id, pg))) return bad('ไม่พบรอบ');
      const o = jparse(s.vx, {}); o[id] = vxClean(b.cfg);
      const live = new Set((await db.prepare('SELECT id FROM rounds WHERE pg=?').bind(pg).all()).results.map(x => String(x.id)));
      for (const k of Object.keys(o)) if (!live.has(k)) delete o[k];
      await setS(env, pg, 'vx', JSON.stringify(o)); break;
    }
    case 'vnew': { // เริ่มอัปโหลดไฟล์ 1 ไฟล์ (รูปแปลงเป็น JPEG แล้วจากหน้าแอดมิน) ได้เลขไฟล์กลับไป แล้วส่งก้อนด้วย vput
      await ensureVtr(env);
      const rid = +b.rid; if (!(await ownRound(env, rid, pg))) return bad('ไม่พบรอบ');
      const kind = b.kind === 'vid' ? 'vid' : 'img', size = Math.floor(+b.size);
      const mime = kind === 'img' ? 'image/jpeg' : b.mime === 'video/webm' ? 'video/webm' : 'video/mp4';
      if (!(size > 0) || size > (kind === 'img' ? 4e6 : 6e7)) return bad(kind === 'img' ? 'รูปใหญ่เกิน 4 MB' : 'วิดีโอใหญ่เกิน 60 MB');
      const cnt = (await db.prepare('SELECT COUNT(*) n FROM vtr_items WHERE pg=?').bind(pg).first()).n; if (cnt >= 200) return bad('ไฟล์ VTR เต็มแล้ว (200 ไฟล์ต่อเวที)');
      const mp = (await db.prepare('SELECT COALESCE(MAX(pos),0) m FROM vtr_items WHERE pg=? AND rid=?').bind(pg, rid).first()).m;
      const r = await db.prepare('INSERT INTO vtr_items(pg,rid,kind,mime,name,size,pos,ready,updated,cid) VALUES(?,?,?,?,?,?,?,0,?,?)').bind(pg, rid, kind, mime, txt(b.name, 80), size, mp + 1, Date.now(), [-10, -20].includes(+b.cid) ? +b.cid : 0).run();
      return J({ ok: true, id: r.meta.last_row_id });
    }
    case 'vput': { // ส่งไฟล์ทีละก้อน (ก้อนละไม่เกิน VCH ไบต์ เป็น base64) ก้อนสุดท้ายเสร็จ = พร้อมใช้
      await ensureVtr(env);
      const it = await db.prepare('SELECT id,size,ready FROM vtr_items WHERE id=? AND pg=?').bind(id, pg).first(); if (!it) return bad('ไม่พบไฟล์');
      const idx = Math.floor(+b.idx), total = Math.floor(+b.total), want = Math.ceil(it.size / VCH);
      if (it.ready || total !== want || !(idx >= 0 && idx < total)) return bad('ก้อนไฟล์ไม่ถูกต้อง');
      if (typeof b.data !== 'string' || b.data.length > 830000 || !/^[A-Za-z0-9+/=]+$/.test(b.data)) return bad('ก้อนไฟล์ไม่ถูกต้อง');
      await db.prepare('INSERT OR REPLACE INTO vtr_blobs(item,idx,data) VALUES(?,?,?)').bind(id, idx, b.data).run();
      if (idx < total - 1) return J({ ok: true });
      const have = (await db.prepare('SELECT COUNT(*) n FROM vtr_blobs WHERE item=?').bind(id).first()).n;
      if (have !== total) return bad('อัปโหลดไม่ครบ ลองใหม่อีกครั้ง');
      await db.prepare('UPDATE vtr_items SET ready=1, updated=? WHERE id=?').bind(Date.now(), id).run(); break;
    }
    case 'vthumb': { // เก็บรูปย่อของรูป VTR (ไม่เกิน ~100 KB)
      await ensureVtr(env);
      const it = await db.prepare('SELECT id,kind FROM vtr_items WHERE id=? AND pg=? AND ready=1').bind(id, pg).first(); if (!it || it.kind !== 'img') return bad('ไม่พบไฟล์');
      if (typeof b.data !== 'string' || b.data.length > 140000 || !/^[A-Za-z0-9+/=]+$/.test(b.data)) return bad('รูปย่อไม่ถูกต้อง');
      await db.prepare('INSERT OR REPLACE INTO vtr_blobs(item,idx,data) VALUES(?,-1,?)').bind(id, b.data).run(); break;
    }
    case 'vedit': { // เปลี่ยนผู้เข้าประกวดที่ผูก (0 = ทั่วไป, -1 = พื้นหลังรายชื่อ) และเวลาค้างของรูปชิ้นนี้
      await ensureVtr(env);
      const it = await db.prepare('SELECT id FROM vtr_items WHERE id=? AND pg=?').bind(id, pg).first(); if (!it) return bad('ไม่พบไฟล์');
      if ('cid' in b) { const c = Math.floor(+b.cid) || 0; if (c > 0 && !(await own(env, 'contestants', c, pg))) return bad('ไม่พบผู้เข้าประกวด'); await db.prepare('UPDATE vtr_items SET cid=? WHERE id=?').bind(c < 0 ? ([-2, -3, -10, -20].includes(c) ? c : -1) : c, id).run(); }
      if ('name' in b) await db.prepare('UPDATE vtr_items SET name=? WHERE id=?').bind(txt(b.name, 80), id).run();
      if ('sec' in b) { const v = +b.sec; await db.prepare('UPDATE vtr_items SET sec=? WHERE id=?').bind(Number.isFinite(v) ? Math.min(120, Math.max(0, v)) : 0, id).run(); }
      break;
    }
    case 'vmove': {
      await ensureVtr(env);
      const it = await db.prepare('SELECT id,rid FROM vtr_items WHERE id=? AND pg=?').bind(id, pg).first(); if (!it) return bad('ไม่พบไฟล์');
      const l = (await db.prepare('SELECT id FROM vtr_items WHERE pg=? AND rid=? ORDER BY pos,id').bind(pg, it.rid).all()).results.map(x => x.id);
      const i = l.indexOf(id);
      if (b.to != null) { const to = Math.min(l.length, Math.max(1, Math.floor(+b.to) || 0)) - 1; if (to === i) break; l.splice(i, 1); l.splice(to, 0, id); } // พิมพ์เลขลำดับ: ย้ายไปตำแหน่งนั้นตรงๆ คนอื่นเลื่อนตาม
      else { const j = b.dir === 'up' ? i - 1 : i + 1; if (j < 0 || j >= l.length) break; [l[i], l[j]] = [l[j], l[i]]; }
      await db.batch(l.map((x, k) => db.prepare('UPDATE vtr_items SET pos=? WHERE id=?').bind(k + 1, x))); break;
    }
    case 'vdel': {
      await ensureVtr(env);
      const it = await db.prepare('SELECT id FROM vtr_items WHERE id=? AND pg=?').bind(id, pg).first(); if (!it) return bad('ไม่พบไฟล์');
      await db.prepare('DELETE FROM vtr_blobs WHERE item=?').bind(id).run(); await db.prepare('DELETE FROM vtr_items WHERE id=?').bind(id).run(); break;
    }
    case 'vplay': { // เล่น VTR ครั้งเดียว: เฟดเข้า → เล่นจนจบ → เฟดออกเอง (จอแจ้งกลับด้วย /api/vdone เพื่อล้างสถานะ ไม่ให้เล่นซ้ำตอนรีเฟรช) · ใส่ clip = เลขไฟล์ใน "VTR แยก" จะเล่นเฉพาะไฟล์นั้น (ไม่ผูกรอบ/คน)
      if (b.clip != null) {
        await ensureVtr(env);
        const it = await db.prepare('SELECT id FROM vtr_items WHERE id=? AND pg=? AND cid=-20 AND ready=1').bind(+b.clip, pg).first(); if (!it) return bad('ไม่พบไฟล์ VTR แยก');
        await setS(env, pg, 'qv', JSON.stringify({ m: 'vtr', rid: rd ? rd.id : 0, ts: Date.now(), once: 1, clip: it.id })); break;
      }
      if (!rd) break;
      await setS(env, pg, 'qv', JSON.stringify({ m: 'vtr', rid: rd.id, ts: Date.now(), once: 1 })); break;
    }
    case 'vstop': { await setS(env, pg, 'qv', '{}'); break; } // หยุด/เฟดออกทันที (ไม่เล่นฉากปิด VTR)
    case 'vopen': { // เปิด VTR ของรอบนี้ทันที (ค้างจนกว่าจะกดปิด)
      if (!rd) break;
      await setS(env, pg, 'qv', JSON.stringify({ m: 'vtr', rid: rd.id, ts: Date.now() })); break;
    }
    case 'iopen': { // เปิดจอแนะนำกรรมการ (รูป cid = -10 เรียงตามลำดับที่อัป) กดถัดไป/ก่อนหน้าเอง
      await ensureVtr(env);
      const n = (await db.prepare('SELECT COUNT(*) n FROM vtr_items WHERE pg=? AND cid=-10 AND ready=1').bind(pg).first()).n;
      if (!n) return bad('ยังไม่มีรูปแนะนำกรรมการ (อัปรูปแล้วเลือก “แนะนำกรรมการ”)');
      await setS(env, pg, 'qv', JSON.stringify({ m: 'judge', rid: rd ? rd.id : 0, ts: Date.now(), ji: 0 })); break;
    }
    case 'inext': case 'iprev': {
      const qv = jparse(s.qv, {}); if (qv.m !== 'judge') break;
      await ensureVtr(env);
      const n = (await db.prepare('SELECT COUNT(*) n FROM vtr_items WHERE pg=? AND cid=-10 AND ready=1').bind(pg).first()).n;
      const ji = (+qv.ji || 0) + (a === 'inext' ? 1 : -1);
      if (ji >= n) await setS(env, pg, 'qv', '{}'); // เกินคนสุดท้าย = ปิด (เฟดดำออก)
      else await setS(env, pg, 'qv', JSON.stringify({ ...qv, ji: Math.max(0, ji) }));
      break;
    }
    case 'iclose': { await setS(env, pg, 'qv', '{}'); break; }
    case 'vclose': { // ปิด VTR/จอรูป: ถ้ามีฉากปิด VTR → เล่นฉากปิดก่อนแล้วเฟดดำออก · ถ้ากำลังประกาศเข้ารอบอยู่ ถือว่าจบการประกาศ (ไปรอบถัดไปเหมือนกดถัดไปหลังคนสุดท้าย)
      const qv0 = jparse(s.qv, {});
      let hasClose = false; if (qv0.m === 'vtr') { await ensureVtr(env); hasClose = !!(await db.prepare('SELECT id FROM vtr_items WHERE pg=? AND cid=-3 AND ready=1 LIMIT 1').bind(pg).first()); }
      await setS(env, pg, 'qv', hasClose ? JSON.stringify({ m: 'vend', rid: qv0.rid, ts: Date.now() }) : '{}');
      if (+s.annAt > 0) await finishAnn(env, pg); break;
    }
    case 'jopen': { // เปิด/ปิดให้กรรมการลงคะแนนเป็นรอบ (ปิด = กรรมการกดส่งคะแนนไม่ได้จนกว่าจะเปิด) เก็บรวมใน qcfg ของรอบนั้น
      if (!(await ownRound(env, id, pg))) return bad('ไม่พบรอบ');
      let q = {}; try { q = JSON.parse(s.qcfg) || {}; } catch (e) {}
      q[id] = { ...(q[id] || {}), jc: !!b.closed };
      await setS(env, pg, 'qcfg', JSON.stringify(q)); break;
    }
    case 'qundo': { // ย้อนกลับการประกาศเข้ารอบครั้งล่าสุด: คืนผลเข้า/ตกรอบ ล้างลำดับประกาศ หยุดจอ ไม่แตะคะแนน/โหวต/ข้อมูลผู้เข้าประกวด
      const u = jparse(s.undoQ, null);
      if (!u || !u.rid) return bad('ไม่มีรายการให้ย้อนกลับ');
      if (!rd || rd.id !== u.rid) return bad('ย้อนกลับไม่ได้แล้ว เพราะระบบไปรอบอื่นแล้ว');
      const rows = Array.isArray(u.res) ? u.res : [];
      if (rows.length) await db.batch(rows.map(r => db.prepare('UPDATE results SET is_out=? WHERE round_id=? AND contestant_id=?').bind(r.out ? 1 : 0, u.rid, r.cid)));
      if (Array.isArray(u.back) && u.back.length) await db.batch(u.back.map(r => db.prepare('UPDATE results SET is_out=1 WHERE round_id=? AND contestant_id=?').bind(r, u.bc)));
      for (const k of Object.keys(U_KEYS)) if (u.set && u.set[k] != null) await setS(env, pg, k, u.set[k]);
      await setS(env, pg, 'undoQ', '{}');
      await logE(env, pg, who, rd.name, '-', 'ย้อนกลับการประกาศเข้ารอบ', null, null);
      break;
    }
    case 'annstart': { // ประกาศผู้เข้ารอบ: คนได้ที่นั่ง Popular Vote (ถ้ามี) ขึ้นก่อน ที่เหลือสุ่มลำดับ แล้วขึ้นการ์ดชื่อทีละคนอัตโนมัติ (ลำดับในรอบถัดไปยังเรียงตามเลขที่เหมือนเดิม)
      if (!rd) break;
      try { // จดค่าตั้งจอก่อนเริ่มประกาศ ไว้ให้ปุ่มย้อนกลับ (ถ้ามีรายการจาก qualify อยู่แล้วของรอบนี้ แค่อัปเดตส่วนค่าตั้ง)
        const u0 = jparse(s.undoQ, null), u = u0 && u0.rid === rd.id ? u0 : { rid: rd.id, res: [] };
        await setS(env, pg, 'undoQ', JSON.stringify({ ...u, at: Date.now(), set: undoSet(s) }));
      } catch (e) {}
      const outs = new Set((await db.prepare('SELECT contestant_id FROM results WHERE round_id=? AND is_out=1').bind(rd.id).all()).results.map(x => x.contestant_id));
      const ids = (await activeIds(env, pg, rd.id)).filter(x => !outs.has(x));
      if (!ids.length) return bad('ยังไม่มีผู้เข้ารอบให้ประกาศ');
      for (let i = ids.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [ids[i], ids[j]] = [ids[j], ids[i]]; }
      // รอบที่มีที่นั่ง Popular Vote: ประกาศคนได้ที่นั่งโหวตก่อนเป็นคนแรก ที่เหลือสุ่มเหมือนเดิม (ถ้าแอดมินติ๊กเอาคนนั้นออก ก็ไม่ขึ้นก่อน)
      // รอบที่ตั้ง "คัดรายทวีป": all = รวมทุกทวีป (ที่นั่งโหวตของแต่ละทวีปขึ้นก่อน ที่เหลือสุ่ม) · one = ทีละคน เรียงตามทวีป (ในทวีปเดียวกันคนที่นั่งโหวตขึ้นก่อน ที่เหลือสุ่ม ใต้ชื่อโชว์ชื่อทวีป) · grp = ทีละทวีป (ขึ้นรายชื่อทั้งทวีปพร้อมกัน)
      let gx = null;
      try {
        const snap = await snapshot(env, pg), pl = snap && qualPlan(snap, rd.id);
        if (pl && pl.gm && !pl.need) {
          const gOf = new Map(snap.C.map(c => [c.id, grpOf(c)])), order = pl.gOrder.filter(g => ids.some(id => gOf.get(id) === g)), pvs = order.map(g => (pl.byG[g] || {}).pvId).filter(id => id && ids.includes(id));
          if (pl.gm === 'all') { for (const id of pvs.slice().reverse()) { const k = ids.indexOf(id); if (k > 0) { ids.splice(k, 1); ids.unshift(id); } } }
          else {
            const seq = [], lbl = [], st = [];
            for (const g of order) { const m = ids.filter(id => gOf.get(id) === g), pv = (pl.byG[g] || {}).pvId, mm = pv && m.includes(pv) ? [pv, ...m.filter(x => x !== pv)] : m; mm.forEach(id => { seq.push(id); lbl.push(g); }); st.push(seq.length - 1); }
            if (pl.gm === 'rr') { // วนทวีป: หยิบทวีปละ 1 คนตามลำดับทวีป จนหมดทุกทวีป (ทวีปที่หมดแล้วข้าม)
              const q = order.map(g => [g, seq.filter((id, i) => lbl[i] === g)]); seq.length = 0; lbl.length = 0;
              while (q.some(x => x[1].length)) for (const [g, m] of q) if (m.length) { seq.push(m.shift()); lbl.push(g); }
            }
            ids.splice(0, ids.length, ...seq); gx = { m: pl.gm, lbl, st };
          }
          if (!gx) gx = { m: 'all' };
        } else if (pl && pl.pvId && !pl.need && !pl.all) { const k = ids.indexOf(pl.pvId); if (k > 0) { ids.splice(k, 1); ids.unshift(pl.pvId); } }
      } catch (e) {}
      // เก็บลำดับที่ประกาศไว้เป็นลำดับให้คะแนนของรอบถัดไป (รอบถัดไปจะเรียงตามนี้ ถ้าไม่ได้เลือก "ตามเลขที่")
      const nx = await nextRound(env, pg, rd.id);
      if (nx && !gx) { // ประกาศรายทวีป: ลำดับให้คะแนนรอบถัดไปเรียงตามเลขที่/ตัวอักษรเหมือนเดิม (ไม่เอาลำดับประกาศไปใช้)
        let oo = {}; try { oo = JSON.parse(s.ord) || {}; } catch (e) {}
        const live = new Set((await db.prepare('SELECT id FROM rounds WHERE pg=?').bind(pg).all()).results.map(x => String(x.id))), on = {};
        for (const k of Object.keys(oo)) if (live.has(k)) on[k] = oo[k];
        on[nx.id] = ids.slice(); await setS(env, pg, 'ord', JSON.stringify(on));
      }
      await setS(env, pg, 'annPre', JSON.stringify({ hide: s.hide, mode: s.mode, qv: jparse(s.qv, {}) }));
      await setS(env, pg, 'annWin', '0'); await setS(env, pg, 'annG', gx && gx.lbl ? gx.m : ''); await setS(env, pg, 'annSt', JSON.stringify(gx && gx.m === 'grp' ? gx.st : [])); if (gx && gx.lbl) await setS(env, pg, 'annLbl', JSON.stringify(gx.lbl)); await setS(env, pg, 'ann', JSON.stringify(ids)); await setS(env, pg, 'annI', -1); await setS(env, pg, 'annAt', Date.now());
      await setS(env, pg, 'hide', '0'); await setS(env, pg, 'mode', 'current');
      // เปิดโหมดรูปประกาศเข้ารอบ ถ้ารอบนี้ติ๊กไว้และมีรูปที่ผูกกับผู้เข้าประกวดอย่างน้อย 1 รูป
      let qvOn = {};
      try {
        await ensureVtr(env);
        const cf = vxClean(jparse(s.vx, {})[rd.id]);
        const n = (await db.prepare("SELECT COUNT(*) n FROM vtr_items WHERE pg=? AND ready=1 AND kind='img' AND cid>0").bind(pg).first()).n;
        if (cf.rv && n > 0 && !(gx && gx.m === 'grp')) qvOn = { m: 'draw', rid: rd.id, ts: Date.now() };
      } catch (e) {}
      await setS(env, pg, 'qv', JSON.stringify(qvOn)); break;
    }
    case 'annwin': {
      const snap = await snapshot(env, pg), sm = snap && summaryVM({ ...snap, rank: 0 });
      const wn = Math.min(10, Math.max(1, Math.floor(+b.n || +s.winN || 3)));
      const top = sm ? sm.rows.filter(r => !snap.round || (inR(snap, snap.round, r.c) && !snap.res[snap.round + ':' + r.c.id]?.out)).slice(0, wn) : []; if (!top.length) return bad('ยังไม่มีคะแนนให้จัดอันดับ');
      await setS(env, pg, 'winN', wn);
      // ป้าย: อันดับ 1 = Winner (แก้ข้อความได้) / อันดับ 2-10 = รองชนะเลิศอันดับ 1-9 ล็อกไว้ตามภาษาของจอ
      const en = s.lang === 'en', ORD = ['', '1ST', '2ND', '3RD', '4TH', '5TH', '6TH', '7TH', '8TH', '9TH'];
      const T = Array.from({ length: 10 }, (_, i) => i === 0 ? (s.lblW || (en ? 'WINNER' : 'ผู้ชนะ')) : en ? ORD[i] + ' RUNNER-UP' : 'รองชนะเลิศอันดับ ' + i);
      const skip1 = b.skip1 !== undefined ? !!+b.skip1 : s.winSkip1 !== '0'; await setS(env, pg, 'winSkip1', skip1 ? '1' : '0');
      // ข้ามรองอันดับ 1: ประกาศรองอันดับ 2 → ผู้ชนะเลย (อันดับ 2 = คู่จับมือ ไม่ประกาศแยก)
      const seq = top.map((r, i) => ({ id: r.c.id, l: T[i] })).filter((x, i) => !(skip1 && top.length >= 2 && i === 1)).reverse();
      await setS(env, pg, 'annG', ''); await setS(env, pg, 'annSt', '[]'); await setS(env, pg, 'ann', JSON.stringify(seq.map(x => x.id))); await setS(env, pg, 'annLbl', JSON.stringify(seq.map(x => x.l))); await setS(env, pg, 'annWin', '1');
      await setS(env, pg, 'annI', -1); await setS(env, pg, 'annAt', Date.now()); await setS(env, pg, 'annEnd', 0); await setS(env, pg, 'qv', '{}');
      await setS(env, pg, 'hide', '0'); await setS(env, pg, 'mode', 'current'); break;
    }
    case 'annstop': { await setS(env, pg, 'annPre', '{}'); await setS(env, pg, 'qv', '{}'); await setS(env, pg, 'annAt', 0); await setS(env, pg, 'annEnd', 0); await setS(env, pg, 'hide', '1'); break; }
    case 'reset': { // ล้างข้อมูลซ้อม (เฉพาะแอดมินเวที/ผู้ดูแลหลัก — ไม่อยู่ใน PERM จึง CO-ADMIN สั่งไม่ได้) ไม่แตะรายชื่อ กรรมการ รหัส รูป ค่าตั้ง
      if (String(b.confirm || '').trim() !== 'ล้าง') return bad('พิมพ์คำว่า ล้าง เพื่อยืนยัน');
      const sc = !!b.scores, st = !!b.status, vt = !!b.votes;
      if (!sc && !st && !vt) return bad('ยังไม่ได้เลือกสิ่งที่จะล้าง');
      const RID = 'SELECT id FROM rounds WHERE pg=?';
      if (sc) { await db.prepare(`DELETE FROM scores WHERE round_id IN (${RID})`).bind(pg).run(); await pkWipe(env, 'pg', pg); }
      if (vt) { await db.prepare(`UPDATE results SET votes=NULL WHERE round_id IN (${RID})`).bind(pg).run(); await db.prepare('UPDATE contestants SET votes=NULL WHERE pg=?').bind(pg).run(); }
      if (st) {
        await db.prepare(`UPDATE results SET revealed=0, is_out=0 WHERE round_id IN (${RID})`).bind(pg).run();
        await setS(env, pg, 'ord', '{}'); await setS(env, pg, 'qv', '{}'); await setS(env, pg, 'ahAt', 0); // ลบลำดับประกาศเข้ารอบเก่า/จอรูปที่ค้างด้วย ไม่งั้นลำดับให้คะแนนรอบหลังซ้อมยังเพี้ยน
        const r1 = (await rdList(env, pg))[0];
        if (r1) { await setS(env, pg, 'round', r1.id); await setS(env, pg, 'cur', await firstContestant(env, pg, r1.id)); }
        await setS(env, pg, 'hide', '1'); await setS(env, pg, 'ann', '[]'); await setS(env, pg, 'annAt', 0); await setS(env, pg, 'annEnd', 0); await setS(env, pg, 'annI', -1); await setS(env, pg, 'undoQ', '{}');
      }
      await logE(env, pg, who, '(ทั้งเวที)', '-', 'ล้างข้อมูลซ้อม', null, [sc && 'คะแนน', st && 'สถานะ', vt && 'โหวต'].filter(Boolean).join(', '));
      break;
    }
    case 'revmany': {
      const ids = await ownIds(env, pg, b.ids); if (!rd || !ids.length) break;
      await db.batch(ids.map(cid => db.prepare('INSERT INTO results(round_id,contestant_id,revealed) VALUES(?,?,?) ON CONFLICT(round_id,contestant_id) DO UPDATE SET revealed=excluded.revealed').bind(rd.id, cid, b.on ? 1 : 0))); break;
    }
    case 'delmany': {
      const ids = await ownIds(env, pg, b.ids); if (!ids.length) break;
      await pkWipe(env, 'c', ids);
      for (let i = 0; i < ids.length; i += 40) {
        const ch = ids.slice(i, i + 40), q = ch.map(() => '?').join(',');
        await db.batch([
          db.prepare(`DELETE FROM scores WHERE contestant_id IN (${q})`).bind(...ch),
          db.prepare(`DELETE FROM results WHERE contestant_id IN (${q})`).bind(...ch),
          db.prepare(`DELETE FROM images WHERE kind='contestant' AND id IN (${q})`).bind(...ch),
          db.prepare(`DELETE FROM contestants WHERE id IN (${q})`).bind(...ch)
        ]);
      }
      if (ids.includes(+s.cur)) await setS(env, pg, 'cur', 0); break;
    }
    case 'setscores': {
      const c = await own(env, 'contestants', id, pg); if (!c) return bad('ไม่พบผู้เข้าประกวด');
      const max = +s.max, sc = b.scores || {}, js = (await db.prepare('SELECT id,name FROM judges WHERE pg=?').bind(pg).all()).results;
      const okv = v => v === '' || v == null || (v !== true && !Number.isNaN(Number(v)) && Number(v) >= 0 && Number(v) <= max);
      if (!js.every(j => okv(sc[j.id]))) return bad(`คะแนนต้องอยู่ระหว่าง 0 ถึง ${max}`);
      const old = {}; (await db.prepare('SELECT judge_id,score FROM scores WHERE round_id=? AND contestant_id=?').bind(rd.id, id).all()).results.forEach(x => (old[x.judge_id] = x.score));
      for (const j of js) {
        if (!(j.id in sc)) continue;
        const nw = sc[j.id] === '' || sc[j.id] == null ? null : r2(Number(sc[j.id])), o = old[j.id] ?? null;
        if (o === nw) continue;
        await logE(env, pg, who, rd.name, c.name, 'คะแนนของ ' + j.name, o, nw);
        if (nw === null) await db.prepare('DELETE FROM scores WHERE round_id=? AND contestant_id=? AND judge_id=?').bind(rd.id, id, j.id).run();
        else await db.prepare('INSERT INTO scores(round_id,contestant_id,judge_id,score) VALUES(?,?,?,?) ON CONFLICT(round_id,contestant_id,judge_id) DO UPDATE SET score=excluded.score').bind(rd.id, id, j.id, nw).run();
      }
      break;
    }
    case 'clearscores': { // ล้างคะแนนกรรมการทั้งหมดของผู้เข้าประกวดคนนี้ในรอบที่ใช้อยู่ (บันทึกลงประวัติทุกคน) และซ่อนคะแนนที่เปิดอยู่ กรรมการส่งใหม่ได้ถ้าเป็นคนที่กำลังให้คะแนน
      const c = await own(env, 'contestants', id, pg); if (!c) return bad('ไม่พบผู้เข้าประกวด'); if (!rd) return bad('ไม่พบรอบ');
      const old = (await db.prepare('SELECT s.score,j.name FROM scores s JOIN judges j ON j.id=s.judge_id WHERE s.round_id=? AND s.contestant_id=?').bind(rd.id, id).all()).results;
      if (!old.length) break;
      for (const x of old) await logE(env, pg, who, rd.name, c.name, 'คะแนนของ ' + x.name, x.score, null);
      await db.prepare('DELETE FROM scores WHERE round_id=? AND contestant_id=?').bind(rd.id, id).run();
      await setReveal(env, rd.id, id, 0); break;
    }
    case 'savevotes': {
      const mr = s.vmode === 'round', V = b.votes || {};
      const num = v => (v === '' || v == null ? null : (v !== true && Number.isFinite(Number(v)) && Number(v) >= 0 ? Math.round(Number(v)) : undefined));
      const cs = (await db.prepare('SELECT id,name FROM contestants WHERE pg=?').bind(pg).all()).results;
      const rds = (await db.prepare('SELECT id,name FROM rounds WHERE pg=?').bind(pg).all()).results;
      const ops = [];
      if (mr) { for (const r of rds) for (const c of cs) { const raw = (V[r.id] || {})[c.id]; if (raw === undefined) continue; const v = num(raw); if (v === undefined) return bad('จำนวนโหวตต้องเป็นตัวเลขไม่ติดลบ'); ops.push({ r, c, v }); } }
      else { for (const c of cs) { const raw = V[c.id]; if (raw === undefined) continue; const v = num(raw); if (v === undefined) return bad('จำนวนโหวตต้องเป็นตัวเลขไม่ติดลบ'); ops.push({ c, v }); } }
      for (const o of ops) {
        if (mr) {
          const old = (await db.prepare('SELECT votes FROM results WHERE round_id=? AND contestant_id=?').bind(o.r.id, o.c.id).first());
          const ov = old ? old.votes : null; if (ov === o.v) continue;
          await logE(env, pg, who, o.r.name, o.c.name, 'โหวต', ov, o.v);
          await db.prepare('INSERT INTO results(round_id,contestant_id,revealed,votes) VALUES(?,?,0,?) ON CONFLICT(round_id,contestant_id) DO UPDATE SET votes=excluded.votes').bind(o.r.id, o.c.id, o.v).run();
        } else {
          const ov = (await db.prepare('SELECT votes FROM contestants WHERE id=?').bind(o.c.id).first()).votes; if (ov === o.v) continue;
          await logE(env, pg, who, '(ทั้งงาน)', o.c.name, 'โหวตรวม', ov, o.v);
          await db.prepare('UPDATE contestants SET votes=? WHERE id=?').bind(o.v, o.c.id).run();
        }
      }
      break;
    }
    case 'settings': {
      const k = b.k, v = String(b.v ?? '');
      const bool = x => (x === '1' || x === 'true' ? '1' : '0');
      if (k === 'mode' && ['current', 'ranking'].includes(v)) await setS(env, pg, k, v);
      else if (k === 'agg' && ['avg', 'sum'].includes(v)) await setS(env, pg, k, v);
      else if (k === 'vm' && ['share', 'top'].includes(v)) await setS(env, pg, k, v);
      else if (k === 'vmode' && ['all', 'round'].includes(v)) await setS(env, pg, k, v);
      else if (k === 'pre' && ['name', 'dash', 'none', 'card'].includes(v)) await setS(env, pg, k, v);
      else if (k === 'big' && ['country', 'name'].includes(v)) await setS(env, pg, k, v);
      else if (k === 'ns' && ['classic', 'usa'].includes(v)) await setS(env, pg, k, v);
      else if (k === 'bs' && ['classic', 'xmas'].includes(v)) await setS(env, pg, k, v);
      else if (k === 'nsPos' && ['l', 'r'].includes(v)) await setS(env, pg, k, v);
  else if (k === 'nsPal' && ['usa', 'gold', 'emerald', 'violet', 'custom'].includes(v)) await setS(env, pg, k, v);
      else if (k === 'nsCol' && (v === '' || /^#[0-9a-fA-F]{6}(,#[0-9a-fA-F]{6}){6}$/.test(v))) await setS(env, pg, k, v);
      else if (k === 'sumPer' && v !== '' && Number(v) >= 1 && Number(v) <= 20) await setS(env, pg, k, Math.round(Number(v)));
      else if (['introSec', 'holdSec', 'sumSec'].includes(k) && v !== '' && Number(v) >= 0 && Number(v) <= 600) await setS(env, pg, k, Math.round(Number(v) * 10) / 10);
      else if (k === 'annScale' && v !== '' && Number(v) >= 30 && Number(v) <= 200) await setS(env, pg, k, Math.round(Number(v)));
      else if (['barScale', 'cardScale', 'sumScale'].includes(k) && v !== '' && Number(v) >= 30 && Number(v) <= 150) await setS(env, pg, k, Math.round(Number(v)));
      else if (k === 'lblW') await setS(env, pg, k, String(v ?? '').trim().slice(0, 40));
      else if (k === 'lang' && ['th', 'en'].includes(v)) await setS(env, pg, k, v);
      else if (['auto', 'hide', 'showLogo', 'showRound', 'showPV', 'showJN', 'preImg', 'avgOnly', 'sumG'].includes(k)) await setS(env, pg, k, bool(v));
      else if (k === 'max' && Number(v) >= 1 && Number(v) <= 1000) await setS(env, pg, k, Number(v));
      else if (k === 'jw' && v !== '' && Number(v) >= 0 && Number(v) <= 100) await setS(env, pg, k, Math.round(Number(v)));
      else if (k === 'rank' && (Number(v) === 0 || (await ownRound(env, Number(v), pg)))) await setS(env, pg, k, Number(v));
      else if (k === 'colors') { const c = v.split(','); if (c.length !== 3 || !c.every(x => HEX.test(x))) return bad('สีไม่ถูกต้อง'); await setS(env, pg, 'c1', c[0]); await setS(env, pg, 'c2', c[1]); await setS(env, pg, 'c3', c[2]); }
      else return bad('ค่าไม่ถูกต้อง');
      break;
    }
    case 'img': {
      const kind = b.kind, tid = kind === 'logo' ? pg : id;
      if (!['contestant', 'judge', 'logo'].includes(kind)) return bad('ไม่ถูกต้อง');
      if (kind === 'contestant' && !(await own(env, 'contestants', tid, pg))) return bad('ไม่พบผู้เข้าประกวด');
      if (kind === 'judge' && !(await own(env, 'judges', tid, pg))) return bad('ไม่พบกรรมการ');
      if (!b.data) await db.prepare('DELETE FROM images WHERE kind=? AND id=?').bind(kind, tid).run();
      else {
        if (typeof b.data !== 'string' || b.data.length > 450000 || !/^data:image\/(jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(b.data)) return bad('รูปไม่ถูกต้องหรือใหญ่เกินไป');
        await db.prepare('INSERT INTO images(kind,id,data,updated) VALUES(?,?,?,?) ON CONFLICT(kind,id) DO UPDATE SET data=excluded.data, updated=excluded.updated').bind(kind, tid, b.data, Date.now()).run();
      }
      break;
    }
    default: return J({ error: 'not found' }, 404);
  }
  if (['reveal', 'revmany', 'clearscores', 'step', 'cur', 'rd', 'rddel', 'settings', 'out', 'outmany', 'delc', 'delmany'].includes(a)) await armAH(env, pg);
  await bump(env, pg);
  return J({ ok: true });
}


// ลบเวทีและข้อมูลทั้งหมดของเวที (ใช้ทั้งตอนลบเวทีและตอนคัดลอกล้มเหลว)
async function deletePageant(env, id) {
  const db = env.DB; await ensureCo(env);
  await db.prepare('DELETE FROM scores WHERE round_id IN (SELECT id FROM rounds WHERE pg=?)').bind(id).run(); await pkWipe(env, 'pg', id);
  await db.prepare('DELETE FROM results WHERE round_id IN (SELECT id FROM rounds WHERE pg=?)').bind(id).run();
  await db.prepare("DELETE FROM images WHERE (kind='contestant' AND id IN (SELECT id FROM contestants WHERE pg=?)) OR (kind='judge' AND id IN (SELECT id FROM judges WHERE pg=?)) OR (kind='logo' AND id=?)").bind(id, id, id).run();
  for (const t of ['rounds', 'contestants', 'judges', 'log', 'coadmins']) await db.prepare(`DELETE FROM ${t} WHERE pg=?`).bind(id).run();
  try { await ensureVtr(env); await db.prepare('DELETE FROM vtr_blobs WHERE item IN (SELECT id FROM vtr_items WHERE pg=?)').bind(id).run(); await db.prepare('DELETE FROM vtr_items WHERE pg=?').bind(id).run(); } catch (e) {}
  await db.prepare('DELETE FROM settings WHERE pg=?').bind(id).run();
  await db.prepare('DELETE FROM pageants WHERE id=?').bind(id).run();
}

// คัดลอกข้อมูลจากเวทีเดิมไปเวทีใหม่ตามที่ติ๊ก: settings=การตั้งค่าไลฟ์/คะแนน colors=สี logo=โลโก้ contestants=ผู้เข้าประกวด(+รูป) judges=กรรมการ(+รหัส+รูป) rounds=ทำที่ผู้เรียกแล้ว
// ไม่คัดลอก: คะแนน ผลการเปิดคะแนน/ตกรอบ ประวัติ CO-ADMIN และสถานะหน้าจอขณะนั้น (รอบที่ใช้ คนปัจจุบัน ซ่อนจอ โหมด)
async function copyParts(env, from, to, parts) {
  const db = env.DB, now = Date.now(), RUNTIME = new Set(['round', 'cur', 'hide', 'mode', 'rank', 'ahAt', 'qcfg', 'curAt', 'vx', 'qv', 'ord', 'cgrp', 'bat', 'lnk', 'lkst', 'rord', 'annG', 'annSt']), COL = new Set(['c1', 'c2', 'c3']);
  const st = (await db.prepare('SELECT key,value FROM settings WHERE pg=?').bind(from).all()).results.filter(x => !RUNTIME.has(x.key) && (COL.has(x.key) ? parts.colors : x.key === 'showLogo' ? parts.logo : parts.settings));
  for (let i = 0; i < st.length; i += 40) await db.batch(st.slice(i, i + 40).map(x => db.prepare('INSERT INTO settings(pg,key,value) VALUES(?,?,?) ON CONFLICT(pg,key) DO UPDATE SET value=excluded.value').bind(to, x.key, x.value)));
  if (parts.settings && parts.rounds) { // ค่าคัดผู้เข้ารอบผูกกับรหัสรอบ: รอบใหม่ได้รหัสใหม่ จึงจับคู่ตามลำดับรอบแล้วแปลงรหัสให้
    const q = await db.prepare("SELECT value FROM settings WHERE pg=? AND key='qcfg'").bind(from).first();
    if (q) {
      let o = {}; try { o = JSON.parse(q.value) || {}; } catch (e) {}
      const fr = await rdList(env, from), tr = await rdList(env, to), m = {};
      fr.forEach((x, i) => { if (tr[i] && o[x.id]) m[tr[i].id] = o[x.id]; });
      if (Object.keys(m).length) await setS(env, to, 'qcfg', JSON.stringify(m));
    }
  }
  if (parts.logo) await db.prepare("INSERT INTO images(kind,id,data,updated) SELECT 'logo', ?, data, ? FROM images WHERE kind='logo' AND id=?").bind(to, now, from).run();
  const jobs = [];
  if (parts.contestants) jobs.push({ kind: 'contestant', rows: (await db.prepare('SELECT id,no,name,country FROM contestants WHERE pg=? ORDER BY no,id').bind(from).all()).results, ins: x => db.prepare('INSERT INTO contestants(pg,no,name,country) VALUES(?,?,?,?)').bind(to, x.no, x.name, x.country) });
  if (parts.judges) jobs.push({ kind: 'judge', rows: (await db.prepare('SELECT id,name,code FROM judges WHERE pg=? ORDER BY id').bind(from).all()).results, ins: x => db.prepare('INSERT INTO judges(pg,name,code) VALUES(?,?,?)').bind(to, x.name, x.code) });
  const oldG = parts.contestants ? jparse(((await db.prepare("SELECT value FROM settings WHERE pg=? AND key='cgrp'").bind(from).first()) || {}).value, {}) : {}, newG = []; // ทวีปของผู้เข้าประกวดตามไปด้วย (รหัสคนใหม่ ≠ รหัสเดิม)
  for (const j of jobs) {
    for (let i = 0; i < j.rows.length; i += 40) {
      const ch = j.rows.slice(i, i + 40), res = await db.batch(ch.map(j.ins)), imgs = [];
      if (j.kind === 'contestant') res.forEach((r, k) => { const nid = Number(r.meta && r.meta.last_row_id); if (nid && oldG[ch[k].id]) newG.push([nid, oldG[ch[k].id]]); });
      res.forEach((r, k) => { const nid = Number(r.meta && r.meta.last_row_id); if (nid) imgs.push(db.prepare("INSERT INTO images(kind,id,data,updated) SELECT ?, ?, data, ? FROM images WHERE kind=? AND id=?").bind(j.kind, nid, now, j.kind, ch[k].id)); });
      if (imgs.length) await db.batch(imgs);
    }
  }
  if (newG.length) await putGrp(env, to, newG);
}

async function superAction(env, a, b) {
  const db = env.DB, id = +b.id || 0;
  if (a === 'pgadd') {
    const name = nm(b.name), adm = txt(b.adm, 40); if (!name || !adm) return J({ error: 'กรอกชื่อเวทีและรหัสแอดมิน' }, 400);
    const from = +b.from || 0, parts = (b.parts && typeof b.parts === 'object') ? b.parts : {};
    if (from) {
      if (!(await db.prepare('SELECT id FROM pageants WHERE id=?').bind(from).first())) return J({ error: 'ไม่พบเวทีที่จะคัดลอก' }, 404);
      if (parts.judges && (await db.prepare('SELECT id FROM judges WHERE pg=? AND upper(code)=upper(?)').bind(from, adm).first())) return J({ error: 'รหัสแอดมินซ้ำกับรหัสกรรมการที่คัดลอกมา กรุณาตั้งรหัสอื่น' }, 400);
    }
    const r = await db.prepare('INSERT INTO pageants(name,adm) VALUES(?,?)').bind(name, adm).run();
    const pid = Number(r.meta.last_row_id);
    try {
      let rounds = 0;
      if (from && parts.rounds) {
        const rs = await rdList(env, from);
        if (rs.length) { await db.batch(rs.map(x => db.prepare('INSERT INTO rounds(pg,name,in_total) VALUES(?,?,?)').bind(pid, x.name, x.in_total))); rounds = rs.length; }
      }
      if (!rounds) await db.prepare("INSERT INTO rounds(pg,name) VALUES(?,'รอบที่ 1')").bind(pid).run();
      if (from) await copyParts(env, from, pid, parts);
    } catch (e) { await deletePageant(env, pid); return J({ error: 'คัดลอกเวทีไม่สำเร็จ ลองใหม่อีกครั้ง' }, 500); }
    return J({ ok: true, id: pid });
  }
  const P = await db.prepare('SELECT id FROM pageants WHERE id=?').bind(id).first(); if (!P) return J({ error: 'ไม่พบเวที' }, 404);
  if (a === 'pgren') { const n = nm(b.name); if (!n) return J({ error: 'กรุณากรอกชื่อ' }, 400); await db.prepare('UPDATE pageants SET name=? WHERE id=?').bind(n, id).run(); }
  else if (a === 'pgcode') {
    const c = txt(b.adm, 40); if (!c) return J({ error: 'กรุณากรอกรหัส' }, 400);
    if ((await db.prepare('SELECT id FROM judges WHERE pg=? AND upper(code)=upper(?)').bind(id, c).first()) || (await ensureCo(env), await db.prepare('SELECT id FROM coadmins WHERE pg=? AND upper(code)=upper(?)').bind(id, c).first())) return J({ error: 'รหัสนี้ซ้ำกับรหัสกรรมการหรือ CO-ADMIN ของเวทีนี้' }, 400);
    await db.prepare('UPDATE pageants SET adm=? WHERE id=?').bind(c, id).run();
  } else if (a === 'pgdel') {
    await deletePageant(env, id);
    return J({ ok: true });
  } else return J({ error: 'not found' }, 404);
  await bump(env, id);
  return J({ ok: true });
}

// แคชฝั่งเซิร์ฟเวอร์ (Cloudflare Cache API) สำหรับรูป/วิดีโอ VTR: เปิดซ้ำไม่ต้องอ่าน D1 + แปลง base64 ใหม่ (คีย์รวม ?v= จึงอัปเดตอัตโนมัติเมื่อไฟล์เปลี่ยน · ใช้ได้บนโดเมนของตัวเอง ไม่ทำงานบน *.workers.dev)
const ckey = (url, rg) => new Request(url.origin + '/__vc' + url.pathname + url.search + (rg ? '|' + encodeURIComponent(rg) : ''));
const fromCache = h => { const hd = new Headers(h.headers), cr = hd.get('x-cr'), st = +hd.get('x-st') || 200; hd.delete('x-cr'); hd.delete('x-st'); if (cr) hd.set('content-range', cr); return new Response(h.body, { status: st, headers: hd }); };
const toCache = (ctx, ck, body, h, st) => { try { const hd = new Headers(h); hd.set('x-st', String(st)); if (h['content-range']) hd.set('x-cr', h['content-range']); hd.delete('content-range'); ctx.waitUntil(caches.default.put(ck, new Response(body, { status: 200, headers: hd }))); } catch (e) {} };
const cget = async ck => { try { const h = await caches.default.match(ck); return h ? fromCache(h) : null; } catch (e) { return null; } };

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    if (!url.pathname.startsWith('/api/')) { // ไฟล์หน้าเว็บ (.js/.html) ให้เบราว์เซอร์/OBS ถามเซิร์ฟเวอร์ทุกครั้งว่าเปลี่ยนไหม ไม่งั้นจอ display อาจใช้ vtr.js เวอร์ชันเก่าค้างแคชแล้วทำงานไม่ตรงกับแอดมิน
        const ar = await env.ASSETS.fetch(req), ct = ar.headers.get('content-type') || '';
        if (!/javascript|html/.test(ct)) return ar;
        const h = new Headers(ar.headers); h.set('cache-control', 'no-cache'); return new Response(ar.body, { status: ar.status, statusText: ar.statusText, headers: h });
      }
    const p = url.pathname.slice(5), m = req.method;
    try {
      // ---------- สาธารณะ (ไม่ต้องล็อกอิน) ----------
      if (p === 'pageants' && m === 'GET') return J((await env.DB.prepare('SELECT id,name FROM pageants ORDER BY id').all()).results.map(x => ({ ...x, name: UP(x.name) })));
      if (p === 'rev' && m === 'GET') {
        const pgId = +url.searchParams.get('pg') || 0;
        const r = await env.DB.prepare("SELECT rev,(SELECT value FROM settings WHERE pg=pageants.id AND key='ahAt') ah,(SELECT value FROM settings WHERE pg=pageants.id AND key='annEnd') ae,(SELECT value FROM settings WHERE pg=pageants.id AND key='qcfg') qc FROM pageants WHERE id=?").bind(pgId).first();
        if (!r) return J({ error: 'ไม่พบเวที' }, 404);
        let chg = false;
        if (+r.ah > 0 && (await autoHide(env, pgId, +r.ah))) chg = true;
        if (+r.ae > 0 && (await annAutoEnd(env, pgId, +r.ae))) chg = true;
        if (r.qc && r.qc.includes('"nm":true') && (await nmAutoNext(env, pgId))) chg = true;
        if (chg) return J({ rev: (await env.DB.prepare('SELECT rev FROM pageants WHERE id=?').bind(pgId).first()).rev, b: BUILD });
        return J({ rev: r.rev, b: BUILD });
      }
      if (p === 'display' && m === 'GET') {
        const sn = await snapshot(env, +url.searchParams.get('pg') || 0); if (!sn) return J({ error: 'ไม่พบเวที' }, 404);
        return J({ ...buildDisplay(sn), sn: Date.now() });
      }
      if (p === 'vdone' && m === 'POST') { // จอแจ้งว่าเล่น VTR (แบบครั้งเดียว) จบแล้ว: ล้างสถานะเฉพาะเมื่อยังเป็นรอบเล่นเดิม (ts ตรงกัน) จึงไม่มีผลกับการเปิดครั้งใหม่
        const b = await req.json().catch(() => ({})), pgx = +b.pg || 0; if (!pgx) return J({ ok: true });
        const qv = jparse((await getS(env, pgx)).qv, {});
        if (((qv.m === 'vtr' && qv.once) || qv.m === 'vend') && +qv.ts === +b.ts) { await setS(env, pgx, 'qv', '{}'); await bump(env, pgx); }
        return J({ ok: true });
      }
      const vm = p.match(/^vtr\/(\d+)$/);
      if (vm && m === 'GET') { // รูป/วิดีโอ VTR: รองรับ Range เพื่อให้วิดีโอกรอได้ ส่งทีละไม่เกิน ~3 MB
        const ck = url.searchParams.get('v') ? ckey(url, req.headers.get('range') || '') : null;
        if (ck) { const hit = await cget(ck); if (hit) return hit; }
        await ensureVtr(env);
        const it = await env.DB.prepare('SELECT id,mime,size FROM vtr_items WHERE id=? AND ready=1').bind(+vm[1]).first();
        if (!it) return new Response('', { status: 404 });
        if (url.searchParams.get('t')) { // รูปย่อ (เก็บเป็นก้อน idx = -1) ใช้ในหน้าแอดมิน
          const tb = await env.DB.prepare('SELECT data FROM vtr_blobs WHERE item=? AND idx=-1').bind(it.id).first(); if (!tb) return new Response('', { status: 404 });
          const tbo = Uint8Array.from(atob(tb.data), c => c.charCodeAt(0)), th = { 'content-type': 'image/jpeg', 'cache-control': 'public, max-age=31536000, immutable' };
          if (ck) toCache(ctx, ck, tbo, th, 200);
          return new Response(tbo, { headers: th });
        }
        let s0 = 0, e0 = it.size - 1, part = false; const rg = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get('range') || '');
        if (rg && (rg[1] !== '' || rg[2] !== '')) { part = true; if (rg[1] === '') { s0 = Math.max(0, it.size - +rg[2]); } else { s0 = +rg[1]; if (rg[2] !== '') e0 = Math.min(e0, +rg[2]); } }
        if (s0 > e0 || s0 >= it.size) return new Response('', { status: 416, headers: { 'content-range': `bytes */${it.size}` } });
        const CAP = VCH; if (e0 - s0 + 1 > CAP && (part || it.size > 2 * VCH)) { e0 = s0 + CAP - 1; part = true; } // ส่งทีละก้อนเดียว (Worker แพ็กเกจฟรีมีเวลาประมวลผลต่อคำขอน้อย)
        const c0 = Math.floor(s0 / VCH), c1 = Math.floor(e0 / VCH);
        const rows = (await env.DB.prepare('SELECT idx,data FROM vtr_blobs WHERE item=? AND idx BETWEEN ? AND ? ORDER BY idx').bind(it.id, c0, c1).all()).results;
        const out = new Uint8Array(e0 - s0 + 1); let w = 0;
        for (const r of rows) { const bin = atob(r.data), base = r.idx * VCH, a = Math.max(0, s0 - base), z = Math.min(bin.length, e0 - base + 1); for (let k = a; k < z; k++) out[w++] = bin.charCodeAt(k); }
        const h = { 'content-type': it.mime, 'accept-ranges': 'bytes', 'cache-control': 'public, max-age=31536000, immutable', 'content-length': String(out.length) };
        if (part) h['content-range'] = `bytes ${s0}-${e0}/${it.size}`;
        if (ck) toCache(ctx, ck, out, h, part ? 206 : 200);
        return part ? new Response(out, { status: 206, headers: h }) : new Response(out, { headers: h });
      }
      const im = p.match(/^img\/(contestant|judge|logo)\/(\d+)$/);
      if (im && m === 'GET') {
        const ck = url.searchParams.get('v') ? ckey(url, '') : null;
        if (ck) { const hit = await cget(ck); if (hit) return hit; }
        const r = await env.DB.prepare('SELECT data FROM images WHERE kind=? AND id=?').bind(im[1], +im[2]).first();
        if (!r) return new Response('', { status: 404 });
        const mt = r.data.startsWith('data:image/png') ? 'image/png' : 'image/jpeg';
        const ib = Uint8Array.from(atob(r.data.split(',')[1]), c => c.charCodeAt(0)), ih = { 'content-type': mt, 'cache-control': 'public, max-age=31536000, immutable' };
        if (ck) toCache(ctx, ck, ib, ih, 200);
        return new Response(ib, { headers: ih });
      }
      // ---------- ต้องล็อกอิน ----------
      const a = await auth(req, env); if (a.err) return J({ error: a.err === 429 ? 'ลองรหัสผิดหลายครั้งเกินไป กรุณารอ 10 นาที' : 'รหัสไม่ถูกต้อง' }, a.err);
      const me = a.id;
      if (p === 'me') return J({ role: me.role, pg: me.pg, name: me.name || '', pgName: me.pgName || '', jid: me.jid || 0, perms: me.perms || null });
      if (me.role === 'judge') {
        if (p === 'judge' && m === 'GET') {
          const s = await getS(env, me.pg), rd = await curRound(env, me.pg, s), c = +s.cur ? await own(env, 'contestants', +s.cur, me.pg) : null;
          const rs = c && rd ? await env.DB.prepare('SELECT revealed,is_out FROM results WHERE round_id=? AND contestant_id=?').bind(rd.id, c.id).first() : null;
          const mine = c && rd ? await env.DB.prepare('SELECT score FROM scores WHERE round_id=? AND contestant_id=? AND judge_id=?').bind(rd.id, c.id, me.jid).first() : null;
          const hasImg = c ? await env.DB.prepare("SELECT updated FROM images WHERE kind='contestant' AND id=?").bind(c.id).first() : null;
          const ok = c && rd && !(await elimBefore(env, me.pg, rd.id, c.id));
          const pid = ok ? partnerOf(s, rd.id, c.id, new Set(await activeIds(env, me.pg, rd.id))) : 0, pc = pid ? await own(env, 'contestants', pid, me.pg) : null;
          const rs2 = pc ? await env.DB.prepare('SELECT revealed FROM results WHERE round_id=? AND contestant_id=?').bind(rd.id, pc.id).first() : null;
          const mine2 = pc ? await env.DB.prepare('SELECT score FROM scores WHERE round_id=? AND contestant_id=? AND judge_id=?').bind(rd.id, pc.id, me.jid).first() : null;
          const hasImg2 = pc ? await env.DB.prepare("SELECT updated FROM images WHERE kind='contestant' AND id=?").bind(pc.id).first() : null;
          // ตอนจอไลฟ์กำลังโชว์ตารางคะแนนรวม ส่งข้อมูลชุดเดียวกันให้จอกรรมการด้วย (เฉพาะคะแนนที่เปิดแล้ว เหมือนจอสาธารณะ)
          let ranking = null;
          if (s.mode === 'ranking') { const sn = await snapshot(env, me.pg); ranking = sn ? buildDisplay(sn).sum : null; }
          let pick = null;
          if (rd) { const qc = jparse(s.qcfg, {})[rd.id] || {}; if (qc.pk) { await ensurePk(env); const sn = await snapshot(env, me.pg);
            pick = { on: true, n: Math.max(0, Math.floor(+qc.pn || 0)),
              list: sn.C.filter(x => inR(sn, rd.id, x)).map(x => ({ id: x.id, no: x.no, name: x.name, country: x.country, img: x.img })),
              mine: (await env.DB.prepare('SELECT contestant_id FROM picks WHERE round_id=? AND judge_id=?').bind(rd.id, me.jid).all()).results.map(x => x.contestant_id),
              done: !!(await env.DB.prepare('SELECT 1 x FROM pick_done WHERE round_id=? AND judge_id=?').bind(rd.id, me.jid).first()) }; } }
          let lk = null; { const r2 = rd && c && ok ? +jparse(s.lnk, {})[rd.id] || 0 : 0, rr2 = r2 ? await ownRound(env, r2, me.pg) : null;
            if (rr2) { const m2 = await env.DB.prepare('SELECT score FROM scores WHERE round_id=? AND contestant_id=? AND judge_id=?').bind(rr2.id, c.id, me.jid).first(), v2 = await env.DB.prepare('SELECT revealed FROM results WHERE round_id=? AND contestant_id=?').bind(rr2.id, c.id).first();
              const pm = pc ? await env.DB.prepare('SELECT score FROM scores WHERE round_id=? AND contestant_id=? AND judge_id=?').bind(rr2.id, pc.id, me.jid).first() : null, pv = pc ? await env.DB.prepare('SELECT revealed FROM results WHERE round_id=? AND contestant_id=?').bind(rr2.id, pc.id).first() : null;
              lk = { pMine: pm ? pm.score : null, pRevealed: !!(pv && pv.revealed), on: true, name: UP(rr2.name), stage: s.lkst === '1' ? 1 : 0, mine: m2 ? m2.score : null, revealed: !!(v2 && v2.revealed), skip: (nojOf(s)[rr2.id] || []).map(Number).includes(me.jid) }; } }
          return J({ pick, ranking, lk, name: me.name, pgName: me.pgName, max: +s.max, round: rd ? UP(rd.name) : '', rev: (await env.DB.prepare('SELECT rev FROM pageants WHERE id=?').bind(me.pg).first()).rev,
            current: ok ? { id: c.id, no: c.no, name: UP(c.name), country: UP(c.country), img: hasImg ? `/api/img/contestant/${c.id}?v=${hasImg.updated}` : null, revealed: !!(rs && rs.revealed) } : null, partner: pc ? { id: pc.id, no: pc.no, name: UP(pc.name), country: UP(pc.country), img: hasImg2 ? `/api/img/contestant/${pc.id}?v=${hasImg2.updated}` : null, revealed: !!(rs2 && rs2.revealed) } : null, mine2: mine2 ? mine2.score : null, mine: mine ? mine.score : null, skip: !!rd && (nojOf(s)[rd.id] || []).map(Number).includes(me.jid), closed: !!rd && (() => { try { return !!(((JSON.parse(s.qcfg) || {})[rd.id]) || {}).jc; } catch (e) { return false; } })() });
        }
        if (p === 'score' && m === 'POST') return judgeSubmit(env, me, await req.json());
        if (p === 'pick' && m === 'POST') return judgePick(env, me, await req.json());
        return J({ error: 'ไม่มีสิทธิ์' }, 403);
      }
      if (me.role === 'super' && p === 'super' && m === 'GET') {
        const l = (await env.DB.prepare('SELECT g.id,g.name,g.adm,(SELECT COUNT(*) FROM judges WHERE pg=g.id) judges,(SELECT COUNT(*) FROM contestants WHERE pg=g.id) contestants FROM pageants g ORDER BY g.id').all()).results.map(x => ({ ...x, name: UP(x.name) }));
        return J({ pageants: l });
      }
      if (me.role === 'super' && p.startsWith('super/') && m === 'POST') return superAction(env, p.slice(6), await req.json());
      // แอดมินเวที หรือ ผู้ดูแลหลักที่เข้าไปจัดการเวที (ส่ง x-pg)
      const pg = me.pg; if (!pg) return J({ error: 'ไม่ได้เลือกเวที' }, 400);
      if (me.role === 'super' && !(await env.DB.prepare('SELECT id FROM pageants WHERE id=?').bind(pg).first())) return J({ error: 'ไม่พบเวที' }, 404);
      if (p === 'admin' && m === 'GET') {
        const sn = await snapshot(env, pg, { codes: me.role !== 'co' }); if (!sn) return J({ error: 'ไม่พบเวที' }, 404);
        sn.log = (await env.DB.prepare('SELECT t,who,round,c,what,from_v,to_v FROM log WHERE pg=? ORDER BY id DESC LIMIT 300').bind(pg).all()).results.map(x => ({ t: x.t, who: x.who, round: x.round, c: x.c, what: x.what, from: x.from_v == null ? null : isNaN(+x.from_v) ? x.from_v : +x.from_v, to: x.to_v == null ? null : isNaN(+x.to_v) ? x.to_v : +x.to_v }));
        return J(sn);
      }
      if (p.startsWith('admin/') && m === 'POST') return adminAction(env, p.slice(6), await req.json(), pg, me.role, me);
      return J({ error: 'not found' }, 404);
    } catch (e) { console.error(e); return J({ error: 'เซิร์ฟเวอร์ผิดพลาด: ' + String((e && e.message) || e).slice(0, 160) }, 500); }
  },
};

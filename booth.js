/* หน้าบูธ: ทีมงานใส่รหัสแขก แขกยืนหน้าตรงให้วัดโครงหน้าประมาณ 2 วินาที แล้วยิ้มและกดถ่ายเอง คะแนนและแถบรูปถูกส่งเบื้องหลัง
   ใช้รหัสสถานี ซึ่งส่งคะแนนได้แต่ดูไม่ได้ หน้านี้จึงไม่แสดงคะแนน */
{
const KEY = 'bme-booth', mem = Object.assign({key:'', station:'1', device:'', cap:4}, (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } })());
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch {} };
let memes = {m:presetMeme('m'), f:presetMeme('f')}, guest = null, shots = [], slot = 0, busy = false;
const FINAL = () => $('final').checked, show = v => { for (const x of ['ask', 'play1', 'result']) $(x).hidden = x !== v; $('card').hidden = v !== 'result' || FINAL(); $('play').hidden = !$('card').hidden; $('shoot').hidden = v === 'result'; $('cancel').hidden = v !== 'play1'; if (v !== 'play1') { press = null; reading?.stop(); reading = null; } lock(busy); if (v === 'ask') { $('code').value = ''; $('redo').hidden = true; $('code').focus({preventScroll:true}); } };
// ปุ่มถ่ายรูปเห็นตลอด แต่กดได้เมื่อเรียกแขกแล้ว แขกกดเองทุกรูป ไม่มีนับถอยหลัง
let reading = null, press = null, openAt = 0, keyAt = 0; // press = สิ่งที่ปุ่มถ่ายทำตอนนี้
function button(label, todo, on) { $('start').textContent = label; $('start').disabled = !on; $('todo').textContent = todo; }
function lock(on) {
  $('n').disabled = on; if (!guest) return button('ถ่ายรูป', on ? '' : 'พิมพ์รหัสแขกให้ครบ 3 หลักก่อน แล้วปุ่มถ่ายรูปจะกดได้', false);
  if (on) return button('กำลังถ่าย', '', false); if (reading && !reading.done) return button('ทำหน้าปกติสักครู่', 'ยืนคนเดียว ถอดหมวกและแว่น หน้าตรง ระบบวัดเสร็จแล้วจะบอกให้ยิ้ม', false);
  button('ถ่ายรูป', 'ยิ้มหรือทำท่าได้เลย ไม่มีผลต่อคะแนน พร้อมแล้วกดถ่าย', true);
}
const shoot = () => { if (!$('start').disabled && !$('shoot').hidden && performance.now() > openAt) press?.(); };
$('start').onclick = $('play').onclick = shoot;
// กดจากระยะไกลได้ด้วยคีย์บอร์ดไร้สายหรือรีโมตพรีเซนต์
addEventListener('keydown', e => {
  if (e.repeat || !['Space', 'Enter', 'PageDown', 'ArrowRight'].includes(e.code) || $('shoot').hidden || !press) return;
  if (e.target.closest('input, select, summary, button:not(#start)')) return; e.preventDefault(); if (performance.now() > keyAt) shoot();
});
const flash = () => { beep(1200, .15); $('play').classList.remove('flash'); void $('play').offsetWidth; $('play').classList.add('flash'); };

/* ---------- คิวส่งข้อมูล: เก็บในเครื่องก่อนส่ง เน็ตหลุดหรือปิดหน้าแล้วข้อมูลไม่หาย ---------- */
let pending = [], sending = false;
const showPending = t => say('pend', t || (pending.length ? `รอส่ง ${pending.length} รายการ` : 'ส่งข้อมูลครบแล้ว'));
async function queue(msg) { pending.push({...msg, nonce:crypto.randomUUID()}); await demoDb.set('pending', pending); flush(); }
async function flush() {
  if (sending) return; sending = true;
  while (pending.length) {
    showPending(); try { await api({...pending[0], key:mem.key}, 3); }
    catch (e) { if (!(e instanceof Refused)) { showPending(`เน็ตมีปัญหา เก็บไว้ในเครื่อง ${pending.length} รายการ กำลังลองใหม่`); await sleep(5000); continue; } say('msg', `รหัส ${pending[0].code}: ${e.message}`); if (/รหัสสถานี/.test(e.message)) break; }
    pending.shift(); await demoDb.set('pending', pending);
  }
  sending = false; showPending();
}
onbeforeunload = e => { if (pending.length) e.preventDefault(); };

/* ---------- เรียกแขก ---------- */
let again = null; // แขกที่ถ่ายครบแล้วแต่รูปเสียหรือหาย ถ่ายใหม่ได้โดยไม่แตะคะแนน
function ready(g, redo = false) {
  guest = g; g.redo = redo; slot = 0; say('msg', ''); say('who', `${g.nick} BME รุ่น ${g.gen}`); $('meme').hidden = !CONFIG.BOOTH_MEME; if (CONFIG.BOOTH_MEME) paintMeme($('meme'), memes[g.g]); $('nBox').hidden = FINAL();
  $('n').replaceChildren(...Array.from({length:mem.cap}, (_, i) => el('option', {value:i + 1, textContent:`${i + 1} รูป`}))); $('n').value = Math.min(mem.cap, g.bgs.length || 1); stand();
}
$('redo').onclick = () => ready(again, true);
$('code').oninput = () => { say('msg', ''); if (/^\d{3}$/.test($('code').value.trim())) $('find').requestSubmit(); }; // ครบ 3 หลักแล้วเรียกเอง
$('find').onsubmit = async e => {
  e.preventDefault(); const code = $('code').value.trim(); if (busy) return; if (!/^\d+$/.test(code)) return say('msg', 'พิมพ์รหัสเป็นตัวเลข เช่น 001'); busy = true; $('redo').hidden = true; say('msg', 'กำลังค้นหา');
  try {
    const g = await api({a:'who', key:mem.key, code, round:FINAL() ? 'final' : ''}, 3), max = FINAL() ? CONFIG.FINAL_TRIES : CONFIG.MAX_TRIES;
    g.tries += pending.filter(p => p.a === 'score' && p.id === g.id && p.round === (FINAL() ? 'final' : '')).length;
    g.scored ||= pending.some(p => p.a === 'score' && p.id === g.id);
    if (g.tries >= max) { say('msg', `${g.nick} รหัส ${g.code} ถ่ายรูปคิดคะแนนครบ ${max} ครั้งแล้ว`); if (!FINAL() && ['', 'wait'].includes(g.strip) && g.scored) { again = g; $('redo').hidden = false; } }
    else ready(g);
  } catch (x) { say('msg', DEMO && x instanceof Refused ? `ไม่พบรหัส ${code} ในเบราว์เซอร์นี้ ลงทะเบียนที่หน้าแขกก่อน หรือกดปุ่มลองถ่ายด้านบน` : why(x)); $('code').select(); } busy = false; lock(false);
};
// โหมดทดลอง: ถ่ายได้โดยไม่ต้องลงทะเบียนก่อน
$('try').hidden = !DEMO; $('try').onclick = async e => {
  const g = e.target.dataset.g; if (!g || busy) return; busy = true; let code;
  try { code = (await api({a:'reg', id:crypto.randomUUID(), form:{first:'แขก', last:'ทดลอง', nick:'แขกทดลอง', gen:CONFIG.MAX_GEN, g, senior:'ไม่มี', junior:'ไม่มี', lineId:'', line:[]}})).code; } catch (x) { say('msg', why(x)); }
  busy = false; if (code) { $('code').value = code; $('find').requestSubmit(); }
};
const hint = t => say('hint', t);
$('cancel').onclick = () => { if (press?.end) return press.end(); if (busy) return; guest = null; say('msg', ''); show('ask'); };

/* ---------- รูปแรก คิดคะแนน ---------- */
function stand() { // เริ่มวัดโครงหน้าตั้งแต่ยืน วัดเสร็จแล้วปุ่มถ่ายจึงกดได้
  reading?.stop(); document.activeElement?.blur(); openAt = 0; keyAt = performance.now() + 800; // กันกด Enter ซ้ำหลังพิมพ์รหัส
  reading = guest.redo ? null : measure(hint, ok => { if (ok) beep(880, .12); if (!busy) lock(false); }, guest.g, memes[guest.g].f); show('play1'); press = play;
}
async function play() {
  if (busy || !guest) return; busy = true; lock(true); say('msg', '');
  if (guest.redo) { flash(); const c = el('canvas', {width:720, height:960, focusY:.47}); cover(c.getContext('2d'), $('cam'), 720, 960); shots = [{photo:c, bg:bgOf(0)}]; }
  else {
    const r = await reading.take(); if (!r) { busy = false; return lock(false); } // มีคนอื่นอยู่ในภาพ หรือเพิ่งเปลี่ยนคน
    reading.stop(); reading = null;
    flash(); guest.tries++; shots = [{photo:r.pic, bg:bgOf(0)}];
    queue({a:'score', id:guest.id, code:guest.code, n:guest.tries, sim:r.sim, avg:r.avg, jpg:toJpeg(r.pic, .88), round:FINAL() ? 'final' : '', station:+mem.station});
  }
  say('got', FINAL() ? `${guest.nick} ครั้งที่ ${guest.tries} จาก ${CONFIG.FINAL_TRIES}` : `บันทึกรูปของ ${guest.nick} แล้ว`);
  $('after').hidden = FINAL(); $('finalActs').hidden = !FINAL(); $('again').hidden = guest.tries >= CONFIG.FINAL_TRIES;
  if (!FINAL()) { $('qr').innerHTML = qrSvg(new URL('.', location.href).href.split(/[?#]/)[0] + '?p=' + guest.id); $('result').querySelector('details').open = false; $('card').removeAttribute('src'); if (+$('n').value > 1) await extras(); draw(); }
  busy = false; show('result');
}
const bgOf = i => { const b = guest.bgs[i] || guest.bgs[guest.bgs.length - 1]; return b === 'none' || BACKGROUNDS.some(x => x.id === b) ? b : BACKGROUNDS[0].id; }; // พื้นหลังที่แขกเลือกไว้ในมือถือ
async function extras() { // รูปที่ 2 ถึง 4 ไม่คิดคะแนน กดถ่ายทีละรูป หรือกดพอแค่นี้
  busy = true; $('n').disabled = true; $('play').classList.add('wide'); $('cancel').textContent = 'พอแค่นี้'; const n = +$('n').value; shots.length = 1; setTimeout(() => cutFirst().catch(() => {}), 300);
  for (let k = 1; k < n; k++) {
    hint(k === 1 ? 'ชวนเพื่อนเข้ามาได้เลย พร้อมแล้วกดถ่าย' : 'เปลี่ยนท่า แล้วกดถ่าย'); button(`ถ่ายรูปที่ ${k + 1} จาก ${n}`, 'กดปุ่มนี้ แตะที่ภาพ หรือกด Space, Enter หรือปุ่มถัดไปบนรีโมตพรีเซนต์', true); openAt = performance.now() + 600; // กันกดเบิ้ล
    const go = await new Promise(ok => { press = () => ok(true); press.end = () => ok(false); }); press = null; if (!go) break;
    flash(); const c = el('canvas', {width:960, height:720}); cover(c.getContext('2d'), $('cam'), 960, 720); shots[k] = {photo:c, bg:bgOf(k)};
  }
  $('play').classList.remove('wide'); $('cancel').textContent = 'ยกเลิก'; hint(''); busy = false; press = null;
}
const cutFirst = async () => { const s = shots[0]; s.man ||= await cutOut(s.photo); }; // ตัดพื้นหลังรูปแรกระหว่างรอกดรูปถัดไป
$('retake').onclick = async () => { if (busy) return; show('play1'); await extras(); draw(); show('result'); };
$('again').onclick = stand;

/* ---------- แถบรูป ---------- */
let work = Promise.resolve();
function draw() { // work = Promise ของแถบรูปล่าสุด
  const set = shots, g = guest, photos = set.map(s => s.photo); slot = Math.min(slot, set.length - 1); const cur = set[slot]; $('retake').hidden = set.length < 2; say('bgT', `พื้นหลังของรูปที่ ${slot + 1}`);
  bgSlots($('slots'), set.map(s => s.bg), slot, i => { slot = i; draw(); }, photos); bgChips($('bgs'), cur.bg, id => { cur.bg = id; draw(); }, cur.photo);
  work = work.catch(() => {}).then(async () => { for (const s of set) if (!s.man && s.bg !== 'none') s.man = await cutOut(s.photo).catch(e => { console.error(e); return null; }); const c = await makeStrip({shots:set, code:g.code}); if (guest === g) $('card').src = toJpeg(c, .8); return c; });
}
$('done').onclick = () => { // ไม่ต้องรอส่ง เรียกคนถัดไปได้ทันที
  if (!guest || busy) return; const g = guest, w = work; guest = null; slot = 0; say('msg', ''); show('ask'); w.then(c => queue({a:'strip', id:g.id, code:g.code, jpg:toJpeg(c, .92)})).catch(e => { console.error(e); say('msg', `ทำแถบรูปของรหัส ${g.code} ไม่สำเร็จ เรียกรหัสนี้อีกครั้งแล้วกดถ่ายรูปใหม่`); });
};
$('done2').onclick = () => { guest = null; show('ask'); };

/* ---------- ตั้งค่าเครื่อง ---------- */
async function camera() {
  await Cam.open($('cam'), 'user', mem.device).catch(e => { if (!mem.device) throw e; mem.device = ''; return Cam.open($('cam')); }); const now = Cam.stream.getVideoTracks()[0].getSettings();
  $('device').replaceChildren(...(await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'videoinput').map((d, i) => el('option', {value:d.deviceId, textContent:d.label || `กล้อง ${i + 1}`, selected:d.deviceId === now.deviceId})));
}
$('device').onchange = async () => { mem.device = $('device').value; keep(); try { await camera(); } catch (e) { say('msg', camError(e)); } };
$('cap').value = mem.cap; $('cap').onchange = () => { mem.cap = +$('cap').value; keep(); };
$('final').onchange = () => { if (busy) { $('final').checked = !$('final').checked; return; } document.body.classList.toggle('final', FINAL()); guest = null; say('askT', FINAL() ? 'ถ่ายตัดสิน พิมพ์รหัสคนที่คะแนนเท่ากัน' : 'พิมพ์รหัสของแขก'); show('ask'); };
$('logout').onclick = () => { mem.key = ''; keep(); location.reload(); };
$('login').onsubmit = async e => {
  e.preventDefault(); const b = $('login').querySelector('.go'); b.disabled = true; mem.key = $('key').value.trim(); mem.station = $('station').value; say('loginErr', 'กำลังเตรียมกล้องและโมเดล');
  try {
    await api({a:'station', key:mem.key}, 3); keep(); await Model.load(); await camera(); const c = await api({a:'config', key:mem.key}); for (const g of ['m', 'f']) memes[g] = readMeme(g, c.memes?.[g]);
    $('login').hidden = true; $('app').hidden = false; say('where', `เครื่องที่ ${mem.station}`); show('ask'); pending = [...await demoDb.get('pending') || [], ...pending]; flush(); Model.seg().catch(() => {});
  } catch (x) { console.error(x); say('loginErr', x.name && /NotAllowed|NotFound|NotReadable|Overconstrained/.test(x.name) ? camError(x) : why(x)); } b.disabled = false;
};
$('demo').hidden = !DEMO; $('key').value = DEMO ? 'demo' : mem.key; $('station').value = mem.station; $('login').hidden = false;
}

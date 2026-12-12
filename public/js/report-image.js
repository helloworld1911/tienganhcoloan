// Ảnh kết quả gửi phụ huynh: vẽ bằng canvas ngay trên trình duyệt rồi tải về PNG.
//  - studentReport(d, opts): phiếu kết quả của một học sinh (dữ liệu từ /dashboard/student/:id)
//  - classReport(d, opts):   bảng điểm cả lớp (dữ liệu từ /report/class/:id)
import { topicLabel } from './ui.js';

const C = {
  ink: '#1f2a44', ink2: '#3d4a66', muted: '#6b7591', line: '#e8e4da', paper: '#f6f4ef', card: '#ffffff',
  accent: '#ff6b4a', accent2: '#ffb84d', accentSoft: '#fff0eb', blue: '#3156d3', blueSoft: '#eaf0ff',
  good: '#14966d', goodSoft: '#e3f6ef', bad: '#d93b41', badSoft: '#fdecec', warn: '#b7791f', warnSoft: '#fff6e0',
};
const FONT = "'Be Vietnam Pro', system-ui, 'Segoe UI', Roboto, sans-serif";
const SCALE = 2; // ảnh nét trên điện thoại
const SITE = 'tienganhcoloan.pvaa.workers.dev';

// ---------- xếp loại theo thang 10
export function level(p) {
  if (p == null) return { name: 'Chưa làm', fg: C.muted, bg: '#f1efe9' };
  const v = p / 10;
  if (v >= 8) return { name: 'Giỏi', fg: C.good, bg: C.goodSoft };
  if (v >= 6.5) return { name: 'Khá', fg: C.blue, bg: C.blueSoft };
  if (v >= 5) return { name: 'Trung bình', fg: C.warn, bg: C.warnSoft };
  return { name: 'Cần cố gắng', fg: C.bad, bg: C.badSoft };
}
const s10 = (p) => (p == null ? '—' : (Math.round(+p) / 10).toFixed(1));
const avg = (a) => { const v = a.filter((x) => x != null).map(Number); return v.length ? v.reduce((x, y) => x + y, 0) / v.length : null; };
const vnDate = (v, withYear = false) => {
  const t = v ? new Date(v) : new Date();
  if (isNaN(t)) return '';
  const vn = new Date(t.getTime() + 7 * 3600e3);
  const dd = String(vn.getUTCDate()).padStart(2, '0'), mm = String(vn.getUTCMonth() + 1).padStart(2, '0');
  return withYear ? `${dd}/${mm}/${vn.getUTCFullYear()}` : `${dd}/${mm}`;
};
export const fileSlug = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').replace(/[^\w-]+/g, '-').replace(/^-+|-+$/g, '').toLowerCase();

// ---------- tiện ích vẽ
async function fontsReady() {
  try { await Promise.all([400, 500, 600, 700, 800].map((w) => document.fonts.load(`${w} 20px 'Be Vietnam Pro'`, 'Tiếng Việt'))); } catch { /* dùng phông dự phòng */ }
}
function makeCanvas(w, h) {
  const cv = document.createElement('canvas');
  cv.width = Math.round(w * SCALE); cv.height = Math.round(h * SCALE);
  const ctx = cv.getContext('2d');
  ctx.scale(SCALE, SCALE);
  ctx.textBaseline = 'alphabetic';
  return { cv, ctx };
}
const font = (ctx, size, weight = 400) => { ctx.font = `${weight} ${size}px ${FONT}`; };
function rr(ctx, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function fillRR(ctx, x, y, w, h, r, color) { rr(ctx, x, y, w, h, r); ctx.fillStyle = color; ctx.fill(); }
function text(ctx, s, x, y, { size = 16, weight = 400, color = C.ink, align = 'left', max } = {}) {
  font(ctx, size, weight); ctx.fillStyle = color; ctx.textAlign = align;
  ctx.fillText(max ? fit(ctx, s, max) : s, x, y);
}
function fit(ctx, s, max) {
  s = String(s ?? '');
  if (ctx.measureText(s).width <= max) return s;
  while (s.length > 1 && ctx.measureText(s + '…').width > max) s = s.slice(0, -1);
  return s.trimEnd() + '…';
}
function wrap(ctx, s, max, maxLines = 99) {
  const words = String(s ?? '').split(/\s+/).filter(Boolean); const lines = []; let cur = '';
  for (const w of words) {
    const t = cur ? cur + ' ' + w : w;
    if (ctx.measureText(t).width <= max || !cur) cur = t; else { lines.push(cur); cur = w; }
  }
  if (cur) lines.push(cur);
  if (lines.length > maxLines) { const keep = lines.slice(0, maxLines); keep[maxLines - 1] = fit(ctx, lines.slice(maxLines - 1).join(' '), max); return keep; }
  return lines;
}
function shadowCard(ctx, x, y, w, h, r = 18) {
  ctx.save(); ctx.shadowColor = 'rgba(31,42,68,.10)'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 6;
  fillRR(ctx, x, y, w, h, r, C.card); ctx.restore();
}
function chip(ctx, label, x, y, { fg, bg, size = 14, align = 'left', padX = 12, h = 28 } = {}) {
  font(ctx, size, 700); const w = ctx.measureText(label).width + padX * 2;
  const x0 = align === 'right' ? x - w : align === 'center' ? x - w / 2 : x;
  fillRR(ctx, x0, y, w, h, h / 2, bg); text(ctx, label, x0 + w / 2, y + h / 2 + size * 0.36, { size, weight: 700, color: fg, align: 'center' });
  return w;
}
function header(ctx, W, title, subtitle, h = 210) {
  const g = ctx.createLinearGradient(0, 0, W, h); g.addColorStop(0, '#1f2a44'); g.addColorStop(1, '#2c3d66');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, h);
  // trang trí nhẹ
  ctx.save(); ctx.globalAlpha = 0.10; ctx.fillStyle = C.accent2;
  ctx.beginPath(); ctx.arc(W - 70, 30, 150, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = 0.08; ctx.fillStyle = C.accent; ctx.beginPath(); ctx.arc(W - 250, h + 20, 110, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  fillRR(ctx, 56, 48, 64, 64, 16, C.accent2);
  text(ctx, 'L', 88, 93, { size: 38, weight: 800, color: C.ink, align: 'center' });
  text(ctx, 'Tiếng Anh cô Loan', 140, 78, { size: 30, weight: 800, color: '#fff' });
  text(ctx, SITE, 140, 106, { size: 15, weight: 500, color: 'rgba(255,255,255,.6)' });
  ctx.save(); font(ctx, 15, 700); ctx.letterSpacing = '3px'; ctx.fillStyle = C.accent2; ctx.textAlign = 'left'; ctx.fillText(subtitle.toUpperCase(), 56, 158); ctx.restore();
  if (title) text(ctx, title, 56, 192, { size: 22, weight: 600, color: '#fff', max: W - 112 });
}
function footer(ctx, W, y) {
  ctx.strokeStyle = C.line; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(56, y); ctx.lineTo(W - 56, y); ctx.stroke();
  text(ctx, `Cập nhật ngày ${vnDate(null, true)} · Điểm thang 10, lấy lần làm cao nhất của mỗi bài`, 56, y + 32, { size: 14, color: C.muted });
  text(ctx, SITE, W - 56, y + 32, { size: 14, weight: 600, color: C.blue, align: 'right' });
}
const toBlob = (cv) => new Promise((res) => cv.toBlob(res, 'image/png'));

// ================================================================ PHIẾU KẾT QUẢ MỘT HỌC SINH
/** Gom các lượt làm bài giao: mỗi bài lấy lần cao nhất. */
export function studentSummary(d) {
  const by = new Map();
  for (const t of d.attempts.filter((x) => x.kind === 'assignment')) {
    const k = t.assignment_id ?? 't:' + t.title;
    const o = by.get(k) || { title: t.title, best: null, last: null, tries: 0, pending: false };
    o.tries++; if (t.percent != null && (o.best == null || +t.percent > o.best)) o.best = +t.percent;
    if (!o.last || new Date(t.submitted_at) > new Date(o.last)) o.last = t.submitted_at;
    if (t.needs_grading) o.pending = true;
    by.set(k, o);
  }
  const items = [...by.values()].sort((a, b) => new Date(a.last) - new Date(b.last));
  const graded = items.filter((x) => !x.pending); // bài chờ chấm tự luận chưa tính điểm
  const mean = avg(graded.map((x) => x.best));
  const first = graded.slice(0, 3), last = graded.slice(-3);
  const delta = graded.length >= 4 ? avg(last.map((x) => x.best)) - avg(first.map((x) => x.best)) : null;
  const topics = (d.topics || []).filter((t) => t.topic && t.max > 0).map((t) => ({ name: topicLabel(t.topic), p: (t.earned / t.max) * 100, n: t.n })).filter((t) => t.n >= 3);
  const strong = [...topics].sort((a, b) => b.p - a.p).filter((t) => t.p >= 70).slice(0, 3);
  const weak = [...topics].sort((a, b) => a.p - b.p).filter((t) => t.p < 70).slice(0, 3);
  const practice = d.attempts.filter((x) => x.kind === 'practice').length;
  return { items, graded, mean, delta, strong, weak, practice, pending: d.pendingAssignments || 0, classAvg: d.classAvg };
}
export function autoComment(d, sum = studentSummary(d)) {
  const name = d.student.full_name.trim().split(/\s+/).pop();
  if (!sum.items.length) return `${name} chưa làm bài nào trên hệ thống. Phụ huynh vui lòng nhắc con đăng nhập và hoàn thành các bài cô giao.`;
  const m = s10(sum.mean); const parts = [];
  const weak = sum.weak.map((t) => t.name.toLowerCase()).join(', ');
  if (sum.mean >= 80) parts.push(`${name} học rất tốt, điểm trung bình ${m}/10. Cô mong con tiếp tục giữ vững phong độ.`);
  else if (sum.mean >= 65) parts.push(`${name} có kết quả khá (${m}/10).${weak ? ` Con cần luyện thêm phần ${weak} để tiến bộ hơn.` : ' Con cố gắng thêm để đạt loại giỏi nhé.'}`);
  else if (sum.mean >= 50) parts.push(`${name} đạt mức trung bình (${m}/10).${weak ? ` Con cần ôn lại phần ${weak}.` : ''} Phụ huynh nhắc con làm bài đầy đủ và xem kĩ phần giải thích sau mỗi bài.`);
  else parts.push(`Kết quả của ${name} còn thấp (${m}/10).${weak ? ` Con cần ôn lại phần ${weak}.` : ''} Cô mong gia đình nhắc con dành thêm thời gian luyện tập mỗi ngày.`);
  if (sum.delta != null && Math.abs(sum.delta) >= 5) parts.push(sum.delta > 0 ? `Điểm các bài gần đây đã tăng ${(sum.delta / 10).toFixed(1)} điểm so với đầu kì, con đang tiến bộ.` : `Điểm các bài gần đây giảm ${(-sum.delta / 10).toFixed(1)} điểm so với đầu kì, con cần tập trung hơn.`);
  if (sum.pending) parts.push(`Hiện con còn ${sum.pending} bài chưa làm.`);
  return parts.join(' ');
}

export async function studentReport(d, { comment } = {}) {
  await fontsReady();
  const W = 1080, P = 56, IW = W - P * 2;
  const sum = studentSummary(d);
  const s = d.student;
  const chartItems = sum.graded.slice(-10);
  const rows = sum.items.slice(-8).reverse();
  const cmt = comment ?? autoComment(d, sum);
  // đo chiều cao trước khi vẽ
  const meas = makeCanvas(10, 10).ctx; font(meas, 19, 400);
  const cmtLines = wrap(meas, cmt, IW - 64);
  const hasTopics = sum.strong.length || sum.weak.length;
  const topicH = hasTopics ? 70 + Math.max(sum.strong.length, sum.weak.length, 1) * 58 + 20 : 0;
  const H = 210 + 130 + 30 + 130 + 40 + (chartItems.length ? 360 + 40 : 0) + (rows.length ? 70 + rows.length * 60 + 30 + 40 : 0) + (topicH ? topicH + 40 : 0) + (70 + cmtLines.length * 31 + 34) + 40 + 70;
  const { cv, ctx } = makeCanvas(W, H);
  ctx.fillStyle = C.paper; ctx.fillRect(0, 0, W, H);
  header(ctx, W, '', 'Phiếu kết quả học tập');

  // --- thẻ học sinh (đè lên dải đầu)
  let y = 170;
  shadowCard(ctx, P, y, IW, 150, 20);
  text(ctx, s.full_name, P + 32, y + 62, { size: 36, weight: 800, max: IW - 260 });
  text(ctx, `Lớp ${s.class_name || '—'}  ·  Tài khoản: ${s.username}`, P + 32, y + 100, { size: 18, color: C.muted, max: IW - 260 });
  const lv = level(sum.mean);
  chip(ctx, sum.items.length ? `Xếp loại: ${lv.name}` : 'Chưa có điểm', P + 32, y + 114, { fg: lv.fg, bg: lv.bg, size: 13, h: 26 });
  // vòng điểm
  const cx = P + IW - 95, cy = y + 75, R = 56;
  ctx.lineWidth = 12; ctx.strokeStyle = '#efece4'; ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.stroke();
  if (sum.mean != null) { ctx.strokeStyle = lv.fg; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(cx, cy, R, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * sum.mean) / 100); ctx.stroke(); ctx.lineCap = 'butt'; }
  text(ctx, s10(sum.mean), cx, cy + 10, { size: 32, weight: 800, color: C.ink, align: 'center' });
  text(ctx, 'điểm TB', cx, cy + 32, { size: 13, weight: 600, color: C.muted, align: 'center' });
  y += 150 + 30;

  // --- 4 ô số liệu
  const kp = [
    [String(sum.items.length), 'bài đã làm', C.ink],
    [String(sum.pending), 'bài đang chờ làm', sum.pending ? C.bad : C.good],
    [sum.classAvg == null ? '—' : s10(sum.classAvg), 'điểm TB của lớp', C.ink],
    [sum.delta == null ? '—' : (sum.delta >= 0 ? '▲ ' : '▼ ') + (Math.abs(sum.delta) / 10).toFixed(1), 'tiến bộ (đầu → gần đây)', sum.delta == null ? C.ink : sum.delta >= 0 ? C.good : C.bad],
  ];
  const kw = (IW - 3 * 16) / 4;
  kp.forEach(([v, l, col], i) => {
    const x = P + i * (kw + 16);
    shadowCard(ctx, x, y, kw, 130, 16);
    text(ctx, v, x + 24, y + 66, { size: 38, weight: 800, color: col });
    text(ctx, l, x + 24, y + 102, { size: 16, color: C.muted, max: kw - 40 });
  });
  y += 130 + 40;

  // --- biểu đồ điểm
  if (chartItems.length) {
    shadowCard(ctx, P, y, IW, 360, 18);
    text(ctx, 'Điểm các bài gần đây', P + 32, y + 46, { size: 22, weight: 700 });
    text(ctx, 'thang 10', P + 32 + (font(ctx, 22, 700), ctx.measureText('Điểm các bài gần đây').width) + 12, y + 46, { size: 15, color: C.muted });
    const gx = P + 72, gy = y + 80, gw = IW - 104, gh = 220;
    for (let v = 0; v <= 10; v += 2) {
      const yy = gy + gh - (v / 10) * gh;
      ctx.strokeStyle = v === 0 ? '#d9d4c7' : '#f0ede6'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(gx, yy); ctx.lineTo(gx + gw, yy); ctx.stroke();
      text(ctx, String(v), gx - 14, yy + 5, { size: 13, color: C.muted, align: 'right' });
    }
    const n = chartItems.length, slot = gw / Math.max(n, 5), bw = Math.min(56, slot * 0.6);
    chartItems.forEach((it, i) => {
      const x = gx + slot * i + (slot - bw) / 2; const v = it.best ?? 0; const bh = Math.max(4, (v / 100) * gh);
      const l = level(it.best);
      const g = ctx.createLinearGradient(0, gy + gh - bh, 0, gy + gh); g.addColorStop(0, l.fg); g.addColorStop(1, l.fg + 'aa');
      rr(ctx, x, gy + gh - bh, bw, bh, 8); ctx.fillStyle = g; ctx.fill();
      text(ctx, s10(it.best), x + bw / 2, gy + gh - bh - 10, { size: 15, weight: 700, color: C.ink, align: 'center' });
      text(ctx, vnDate(it.last), x + bw / 2, gy + gh + 26, { size: 13, color: C.muted, align: 'center' });
    });
    if (sum.classAvg != null) {
      const yy = gy + gh - (sum.classAvg / 100) * gh;
      ctx.save(); ctx.setLineDash([7, 6]); ctx.strokeStyle = C.accent; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(gx, yy); ctx.lineTo(gx + gw, yy); ctx.stroke(); ctx.restore();
      // chú thích đường TB lớp ở góc phải tiêu đề, không đè lên cột
      const lx = P + IW - 32; text(ctx, `TB lớp ${s10(sum.classAvg)}`, lx, y + 46, { size: 15, weight: 700, color: C.accent, align: 'right' });
      font(ctx, 15, 700); const lw = ctx.measureText(`TB lớp ${s10(sum.classAvg)}`).width;
      ctx.save(); ctx.setLineDash([7, 6]); ctx.strokeStyle = C.accent; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(lx - lw - 52, y + 41); ctx.lineTo(lx - lw - 10, y + 41); ctx.stroke(); ctx.restore();
    }
    y += 360 + 40;
  }

  // --- bảng chi tiết
  if (rows.length) {
    const th = 70 + rows.length * 60 + 30;
    shadowCard(ctx, P, y, IW, th, 18);
    text(ctx, 'Chi tiết các bài gần nhất', P + 32, y + 46, { size: 22, weight: 700 });
    let ry = y + 70;
    rows.forEach((it, i) => {
      if (i % 2 === 0) fillRR(ctx, P + 16, ry, IW - 32, 56, 12, '#faf8f3');
      text(ctx, vnDate(it.last), P + 36, ry + 35, { size: 16, weight: 600, color: C.muted });
      text(ctx, it.title, P + 110, ry + 35, { size: 17, weight: 500, color: C.ink, max: IW - 110 - 300 });
      text(ctx, it.pending ? '…' : s10(it.best), P + IW - 200, ry + 36, { size: 20, weight: 800, color: it.pending ? C.warn : level(it.best).fg, align: 'right' });
      const l = it.pending ? { name: 'Chờ cô chấm', fg: C.warn, bg: C.warnSoft } : level(it.best); chip(ctx, l.name, P + IW - 36, ry + 14, { fg: l.fg, bg: l.bg, size: 13, h: 28, align: 'right' });
      ry += 60;
    });
    y += th + 40;
  }

  // --- chuyên đề
  if (hasTopics) {
    shadowCard(ctx, P, y, IW, topicH, 18);
    const colW = (IW - 64 - 32) / 2;
    [[sum.strong, '💪 Làm tốt', C.good], [sum.weak, '📌 Cần ôn thêm', C.bad]].forEach(([list, title, col], k) => {
      const x = P + 32 + k * (colW + 32);
      text(ctx, title, x, y + 46, { size: 20, weight: 700, color: col });
      if (!list.length) text(ctx, k ? 'Không có phần nào dưới 7 điểm 👍' : 'Chưa có phần nào trên 7 điểm', x, y + 94, { size: 16, color: C.muted });
      list.forEach((t, i) => {
        const yy = y + 76 + i * 58;
        text(ctx, t.name, x, yy + 18, { size: 16, weight: 600, max: colW - 70 });
        text(ctx, s10(t.p), x + colW, yy + 18, { size: 16, weight: 800, color: col, align: 'right' });
        fillRR(ctx, x, yy + 28, colW, 10, 5, '#f0ede6'); fillRR(ctx, x, yy + 28, Math.max(10, (colW * t.p) / 100), 10, 5, col);
      });
    });
    y += topicH + 40;
  }

  // --- nhận xét của cô
  const ch = 70 + cmtLines.length * 31 + 34;
  fillRR(ctx, P, y, IW, ch, 18, C.accentSoft); fillRR(ctx, P, y, 8, ch, 4, C.accent);
  text(ctx, '✍️ Nhận xét của cô', P + 32, y + 46, { size: 20, weight: 700, color: C.accent });
  cmtLines.forEach((l, i) => text(ctx, l, P + 32, y + 86 + i * 31, { size: 19, color: C.ink2 }));
  y += ch + 40;

  footer(ctx, W, y);
  return { canvas: cv, blob: await toBlob(cv), filename: `ket-qua-${fileSlug(s.full_name)}-${fileSlug(s.class_name || '')}.png` };
}

// ================================================================ BẢNG ĐIỂM CẢ LỚP
export async function classReport(d, { count = 5 } = {}) {
  await fontsReady();
  const as = d.assignments.slice(-count);
  const map = new Map(d.best.map((b) => [`${b.user_id}-${b.assignment_id}`, b.best]));
  const P = 56, nameW = 270, colW = 132, avgW = 120, sttW = 56;
  const W = Math.max(1080, P * 2 + 32 + sttW + nameW + as.length * colW + avgW);
  const IW = W - P * 2;
  const meas = makeCanvas(10, 10).ctx; font(meas, 14, 600);
  const heads = as.map((a) => wrap(meas, a.title, colW - 16, 3));
  const headH = 40 + Math.max(1, ...heads.map((h) => h.length)) * 19 + 24;
  const rowH = 50;
  const students = d.students.map((s) => {
    const sc = as.map((a) => map.get(`${s.id}-${a.id}`) ?? null);
    return { ...s, sc, mean: avg(sc) };
  });
  const tableH = headH + Math.max(1, students.length) * rowH + 24;
  const H = 210 + 40 + tableH + 40 + 60 + 40 + 70;
  const { cv, ctx } = makeCanvas(W, H);
  ctx.fillStyle = C.paper; ctx.fillRect(0, 0, W, H);
  header(ctx, W, `Lớp ${d.class.name} · ${students.length} học sinh · ${as.length} bài gần nhất`, 'Bảng điểm lớp');

  let y = 210 + 40;
  shadowCard(ctx, P, y, IW, tableH, 18);
  const x0 = P + 16;
  const colX = (i) => x0 + sttW + nameW + i * colW;
  // đầu bảng
  fillRR(ctx, x0, y + 16, IW - 32, headH - 24, 12, C.ink);
  text(ctx, 'STT', x0 + sttW / 2, y + 16 + (headH - 24) / 2 + 6, { size: 15, weight: 700, color: '#fff', align: 'center' });
  text(ctx, 'Họ tên', x0 + sttW + 14, y + 16 + (headH - 24) / 2 + 6, { size: 15, weight: 700, color: '#fff' });
  as.forEach((a, i) => {
    const cx = colX(i) + colW / 2; const lines = heads[i];
    const top = y + 16 + ((headH - 24) - (lines.length * 19 + 22)) / 2 + 16;
    lines.forEach((l, k) => text(ctx, l, cx, top + k * 19, { size: 14, weight: 600, color: '#fff', align: 'center' }));
    text(ctx, `mở ${vnDate(a.opened_at)}`, cx, top + lines.length * 19 + 4, { size: 12, weight: 500, color: C.accent2, align: 'center' });
  });
  text(ctx, 'Điểm TB', colX(as.length) + avgW / 2, y + 16 + (headH - 24) / 2 + 6, { size: 15, weight: 700, color: C.accent2, align: 'center' });
  // các dòng
  let ry = y + headH;
  if (!students.length) text(ctx, 'Lớp chưa có học sinh', W / 2, ry + 34, { size: 17, color: C.muted, align: 'center' });
  students.forEach((s, i) => {
    if (i % 2 === 1) fillRR(ctx, x0, ry, IW - 32, rowH, 10, '#faf8f3');
    text(ctx, String(i + 1), x0 + sttW / 2, ry + 32, { size: 16, weight: 600, color: C.muted, align: 'center' });
    text(ctx, s.full_name, x0 + sttW + 14, ry + 32, { size: 17, weight: 600, max: nameW - 24 });
    s.sc.forEach((v, k) => {
      const cx = colX(k) + colW / 2; const l = level(v);
      if (v == null) text(ctx, '—', cx, ry + 32, { size: 17, color: '#b9b3a5', align: 'center' });
      else { fillRR(ctx, cx - 34, ry + 10, 68, 30, 15, l.bg); text(ctx, s10(v), cx, ry + 31, { size: 16, weight: 800, color: l.fg, align: 'center' }); }
    });
    const l = level(s.mean); const cx = colX(as.length) + avgW / 2;
    if (s.mean == null) text(ctx, '—', cx, ry + 32, { size: 17, color: '#b9b3a5', align: 'center' });
    else { fillRR(ctx, cx - 38, ry + 8, 76, 34, 17, l.fg); text(ctx, s10(s.mean), cx, ry + 31, { size: 17, weight: 800, color: '#fff', align: 'center' }); }
    ry += rowH;
  });
  y += tableH + 40;
  // chú thích
  let lx = P;
  [[{ name: 'Giỏi: từ 8 điểm' }, level(85)], [{ name: 'Khá: 6,5 – 7,9' }, level(70)], [{ name: 'Trung bình: 5 – 6,4' }, level(55)], [{ name: 'Cần cố gắng: dưới 5' }, level(30)], [{ name: '— chưa làm' }, level(null)]]
    .forEach(([t, l]) => { lx += chip(ctx, t.name, lx, y + 10, { fg: l.fg, bg: l.bg, size: 14, h: 32 }) + 12; });
  y += 60 + 40;
  footer(ctx, W, y);
  return { canvas: cv, blob: await toBlob(cv), filename: `bang-diem-${fileSlug(d.class.name)}.png` };
}

// ================================================================ TẢI VỀ / SAO CHÉP / ĐÓNG GÓI ZIP
export function download(blob, filename) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
}
export async function copyImage(blob) {
  if (!navigator.clipboard || !window.ClipboardItem) throw new Error('Trình duyệt chưa hỗ trợ sao chép ảnh – cô bấm “Tải ảnh” nhé.');
  await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
}
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = (u8) => { let c = 0xffffffff; for (let i = 0; i < u8.length; i++) c = CRC[(c ^ u8[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
/** Gói nhiều file thành .zip (không nén – ảnh PNG vốn đã nén). files: [{ name, blob }] */
export async function zip(files) {
  const enc = new TextEncoder(); const parts = []; const central = []; let off = 0;
  for (const f of files) {
    const data = new Uint8Array(await f.blob.arrayBuffer()); const name = enc.encode(f.name); const crc = crc32(data);
    const lh = new DataView(new ArrayBuffer(30));
    lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true); lh.setUint16(8, 0, true);
    lh.setUint32(14, crc, true); lh.setUint32(18, data.length, true); lh.setUint32(22, data.length, true); lh.setUint16(26, name.length, true);
    parts.push(lh, name, data);
    const ch = new DataView(new ArrayBuffer(46));
    ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true);
    ch.setUint32(16, crc, true); ch.setUint32(20, data.length, true); ch.setUint32(24, data.length, true); ch.setUint16(28, name.length, true); ch.setUint32(42, off, true);
    central.push(ch, name);
    off += 30 + name.length + data.length;
  }
  const cdSize = central.reduce((s, p) => s + p.byteLength, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true); end.setUint32(12, cdSize, true); end.setUint32(16, off, true);
  return new Blob([...parts, ...central, end], { type: 'application/zip' });
}

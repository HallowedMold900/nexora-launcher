'use strict';
/* Мелочи оконной оболочки: прогресс на значке панели задач и запоминание размера/положения окна. Чистые функции. */

/* Общий прогресс активных задач окна «Загрузки» для win.setProgressBar: -1 — убрать, >1 — «идёт, но сколько осталось неизвестно» */
function taskbarProgress(s) {
  const active = ((s && s.tasks) || []).filter(t => t.state === 'active');
  if (!active.length) return { value: -1, mode: 'none' };
  const known = active.filter(t => t.total > 0);
  if (!known.length) return { value: 2, mode: 'indeterminate' };
  const value = known.reduce((a, t) => a + Math.min(1, Math.max(0, t.done / t.total)), 0) / known.length;
  return { value, mode: s.paused ? 'paused' : 'normal' };
}

/* Сохранённые границы окна применяются, только если окно будет видно на одном из подключённых мониторов */
function restoreBounds(saved, workAreas, min = { width: 720, height: 560 }) {
  const def = { width: 1100, height: 720, maximized: false };
  if (!saved || !Number.isFinite(saved.width) || !Number.isFinite(saved.height)) return def;
  const out = { width: Math.max(min.width, Math.round(saved.width)), height: Math.max(min.height, Math.round(saved.height)), maximized: !!saved.maximized };
  if (Number.isFinite(saved.x) && Number.isFinite(saved.y)) {
    const area = (workAreas || []).find(a => Math.min(saved.x + out.width, a.x + a.width) - Math.max(saved.x, a.x) >= 120 && saved.y >= a.y - 8 && saved.y <= a.y + a.height - 80);
    if (area) { out.x = Math.round(saved.x); out.y = Math.round(saved.y); out.width = Math.min(out.width, area.width); out.height = Math.min(out.height, area.height); }
  }
  return out;
}
module.exports = { taskbarProgress, restoreBounds };

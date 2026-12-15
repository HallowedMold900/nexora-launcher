'use strict';
/*
 * Менеджер загрузок Nexora Launcher.
 * Не зависит от Electron. Все скачивания проходят через chunk(n): он ждёт, пока загрузки не поставлены на паузу,
 * и выдерживает общий лимит скорости. Операции (установка мода, модпака, игры, Java…) регистрируются как задачи —
 * из них строится список в окне «Загрузки».
 */
const sleepDefault = ms => new Promise(r => setTimeout(r, ms));

class DownloadManager {
  constructor({ emit = () => {}, now = Date.now, sleep = sleepDefault, keep = 25 } = {}) {
    this.emit = emit; this.now = now; this.sleep = sleep; this.keep = keep;
    this.paused = false; this.pauseEpoch = 0; this.limit = 0; // байт/с, 0 — без ограничения
    this._free = 0; this._gate = null; this._wake = null;
    this._samples = []; this._tasks = []; this._seq = 0; this._timer = null; this._dirty = false; this._lastEmit = 0;
  }

  /* ---- управление ---- */
  setLimit(bytesPerSec) { const n = Math.round(+bytesPerSec); this.limit = n > 0 ? Math.min(n, 2 ** 40) : 0; this._free = 0; this._changed(true); }
  pause() { if (this.paused) return; this.paused = true; this.pauseEpoch++; this._gate = new Promise(r => { this._wake = r; }); this._changed(true); }
  resume() { if (!this.paused) return; this.paused = false; const w = this._wake; this._gate = this._wake = null; if (w) w(); this._changed(true); }
  async gate() { while (this.paused) await this._gate; }

  // Вызывается для каждого полученного куска: пауза, затем лимит скорости (куски всех загрузок делят одну «очередь» пропускной способности)
  async chunk(n) {
    await this.gate();
    if (this.limit > 0 && n > 0) {
      const t = this.now(), start = Math.max(this._free, t);
      this._free = start + n / this.limit * 1000;
      if (start > t) await this.sleep(start - t);
      await this.gate();
    }
    this._sample(n);
  }
  _sample(n) { const t = this.now(); this._samples.push([t, n]); while (this._samples.length && this._samples[0][0] < t - 3000) this._samples.shift(); }
  speed() {
    const t = this.now(), s = this._samples.filter(x => x[0] >= t - 3000);
    if (!s.length) return 0;
    const span = Math.max(1000, t - s[0][0]);
    return Math.round(s.reduce((a, x) => a + x[1], 0) / (span / 1000));
  }

  /* ---- задачи ---- */
  // opts: { unit: 'bytes'|'items'|'percent', retry: () => Promise }
  start(title, opts = {}) {
    const t = { id: ++this._seq, title: String(title), state: 'active', done: 0, total: 0, unit: opts.unit || 'bytes', label: '', error: '', tries: 0, retry: opts.retry || null, started: this.now() };
    this._tasks.push(t);
    while (this._tasks.length > this.keep) { const i = this._tasks.findIndex(x => x.state !== 'active'); if (i < 0) break; this._tasks.splice(i, 1); }
    this._changed(true);
    const self = this;
    return {
      id: t.id,
      update(done, total, label, unit) { if (t.state !== 'active') return; t.done = Math.max(0, done || 0); if (total !== undefined) t.total = total || 0; if (label !== undefined) t.label = String(label); if (unit) t.unit = unit; self._changed(); },
      retrying(name, n, max, msg) { t.tries++; t.label = `повтор ${n}/${max}: ${name}`; t.error = ''; t.warn = msg ? String(msg).slice(0, 160) : ''; self._changed(true); },
      finish() { if (t.state !== 'active') return; t.state = 'done'; if (t.total) t.done = t.total; t.label = ''; t.warn = ''; self._changed(true); },
      fail(err) { if (t.state !== 'active') return; t.state = 'error'; t.error = String((err && err.message) || err || 'Ошибка').slice(0, 300); self._changed(true); },
    };
  }
  // «Ленивая» задача: в списке появляется только когда что-то реально скачивается (activate()). Нужна для запуска игры:
  // если все файлы уже на месте, в окне «Загрузки» не должно появляться пустых строк.
  lazy(title, opts = {}) {
    let t = null, pend = null; const self = this, ensure = () => { if (!t) { t = self.start(title, opts); if (pend) t.update(...pend); } return t; };
    return {
      get active() { return !!t; },
      activate: ensure,
      update(...a) { if (t) t.update(...a); else pend = a; },
      retrying(...a) { ensure().retrying(...a); },
      finish() { if (t) t.finish(); },
      fail(err) { if (t) t.fail(err); },
    };
  }
  retry(id) {
    const t = this._tasks.find(x => x.id === id && x.state === 'error');
    if (!t || !t.retry) return false;
    const fn = t.retry; this._tasks.splice(this._tasks.indexOf(t), 1); this._changed(true);
    Promise.resolve().then(fn).catch(() => {}); // новая задача создаётся самой операцией
    return true;
  }
  clear() { this._tasks = this._tasks.filter(x => x.state === 'active'); this._changed(true); }
  active() { return this._tasks.filter(x => x.state === 'active').length; }

  snapshot() {
    return { paused: this.paused, limit: this.limit, speed: this.speed(), active: this.active(),
      tasks: this._tasks.map(t => ({ id: t.id, title: t.title, state: t.state, done: t.done, total: t.total, unit: t.unit, label: t.label, error: t.error, warn: t.warn || '', tries: t.tries, retryable: !!t.retry })) };
  }

  // события в окно — не чаще чем раз в 150 мс (последнее состояние обязательно уходит)
  _changed(force) {
    this._dirty = true;
    const t = this.now(), wait = 150 - (t - this._lastEmit);
    if (force || wait <= 0) { if (this._timer) { clearTimeout(this._timer); this._timer = null; } this._flush(); }
    else if (!this._timer) this._timer = setTimeout(() => { this._timer = null; this._flush(); }, wait);
  }
  _flush() { if (!this._dirty) return; this._dirty = false; this._lastEmit = this.now(); try { this.emit(this.snapshot()); } catch {} }
}

module.exports = { DownloadManager };

(() => {
  'use strict';
  const send = (m) => window.ipc.postMessage(JSON.stringify(m));
  const list = document.getElementById('list');
  const sum = document.getElementById('sum');
  const box = document.getElementById('box');

  const size = (n) => {
    if (n == null) return '';
    const u = ['Б', 'КБ', 'МБ', 'ГБ'];
    let i = 0, v = n;
    while (v >= 1024 && i < u.length - 1) { v /= 1024; i++; }
    return (i === 0 ? v : v.toFixed(v >= 100 ? 0 : 1)) + ' ' + u[i];
  };
  const eta = (s) => (s < 60 ? s + ' с' : s < 3600 ? Math.floor(s / 60) + ' мин' : Math.floor(s / 3600) + ' ч ' + Math.floor((s % 3600) / 60) + ' мин');
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

  function set(d) {
    const items = d.items.slice(0, 20);
    list.textContent = '';
    if (!items.length) list.append(el('div', 'empty', 'Загрузок пока нет.'));
    let totalSpeed = 0;
    for (const i of items) {
      const row = el('div', 'item');
      const top = el('div', 'top');
      top.append(el('div', 'name', i.name));
      let metaText = '', err = false;
      if (i.state === 'in_progress') {
        totalSpeed += i.speed || 0;
        metaText = size(i.received) + (i.total ? ' из ' + size(i.total) : '') + (i.speed ? ' · ' + size(i.speed) + '/с' : '') + (i.eta ? ' · осталось ' + eta(i.eta) : '');
        const b = el('button', '', 'Отмена');
        b.addEventListener('click', () => send({ cmd: 'download_cancel', id: i.id }));
        top.append(b);
      } else if (i.state === 'completed') {
        metaText = size(i.received || i.total) + ' · готово';
        const b = el('button', '', 'Показать в папке');
        b.addEventListener('click', () => send({ cmd: 'download_show', id: i.id }));
        top.append(b);
      } else {
        metaText = i.state === 'cancelled' ? 'Отменено' : 'Не удалось загрузить';
        err = true;
      }
      row.append(top, el('div', 'meta' + (err ? ' err' : ''), metaText));
      if (i.state === 'in_progress') {
        const bar = el('div', 'bar' + (i.progress == null ? ' unknown' : ''));
        const fill = document.createElement('i');
        if (i.progress != null) fill.style.width = Math.round(i.progress * 100) + '%';
        bar.append(fill);
        row.append(bar);
      }
      list.append(row);
    }
    sum.textContent = totalSpeed ? size(totalSpeed) + '/с' : '';
    send({ cmd: 'menu_size', height: Math.ceil(box.getBoundingClientRect().height) + 2 });
  }

  window.dl = { set };
  document.getElementById('all').addEventListener('click', () => { send({ cmd: 'menu_close' }); send({ cmd: 'open_internal', page: 'downloads' }); });
  document.getElementById('clear').addEventListener('click', () => send({ cmd: 'downloads_clear_finished' }));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') send({ cmd: 'menu_close' }); });
  set({ items: [] });
})();

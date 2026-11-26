(() => {
  'use strict';
  const send = (m) => window.ipc.postMessage(JSON.stringify(m));
  const form = document.getElementById('f');
  const q = document.getElementById('q');
  const box = document.getElementById('sites');
  const dlg = document.getElementById('add');
  const dTitle = document.getElementById('add-title');
  const dUrl = document.getElementById('add-url');
  const dErr = document.getElementById('add-err');
  let max = 12;

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const input = q.value.trim();
    if (input) send({ cmd: 'navigate', input });
  });

  const hostOf = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (_) { return u; } };

  // Ярлыки — только те, что добавил пользователь. Данные сайтов выводим через textContent.
  function render(sites) {
    box.textContent = '';
    sites.forEach((s, i) => {
      const host = hostOf(s.url);
      const name = (s.title && s.title.trim()) || host;
      const wrap = document.createElement('div');
      wrap.className = 'site';
      const b = document.createElement('button');
      b.className = 'open';
      b.title = s.url;
      const tile = document.createElement('span');
      tile.className = 'tile';
      tile.textContent = (Array.from(host)[0] || '?').toUpperCase();
      const label = document.createElement('span');
      label.className = 'name';
      label.textContent = name;
      b.append(tile, label);
      b.addEventListener('click', () => send({ cmd: 'navigate', input: s.url }));
      const x = document.createElement('button');
      x.className = 'del';
      x.title = 'Удалить ярлык';
      x.setAttribute('aria-label', 'Удалить ярлык ' + name);
      x.textContent = '×';
      x.addEventListener('click', () => send({ cmd: 'site_remove', index: i }));
      wrap.append(b, x);
      box.append(wrap);
    });
    if (sites.length < max) {
      const wrap = document.createElement('div');
      wrap.className = 'site';
      const b = document.createElement('button');
      b.className = 'open';
      const tile = document.createElement('span');
      tile.className = 'tile plus';
      tile.textContent = '+';
      const label = document.createElement('span');
      label.className = 'name';
      label.textContent = 'Добавить сайт';
      b.append(tile, label);
      b.addEventListener('click', openDialog);
      wrap.append(b);
      box.append(wrap);
    }
  }

  function openDialog() {
    dErr.textContent = '';
    dTitle.value = '';
    dUrl.value = '';
    dlg.hidden = false;
    dUrl.focus();
  }
  const closeDialog = () => { dlg.hidden = true; q.focus(); };
  document.getElementById('add-cancel').addEventListener('click', closeDialog);
  document.getElementById('add-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const url = dUrl.value.trim();
    if (!url) { dErr.textContent = 'Введите адрес сайта'; return; }
    send({ cmd: 'site_add', title: dTitle.value.trim(), url });
    closeDialog();
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !dlg.hidden) closeDialog(); });

  window.nexoPage = {
    update(kind, data) {
      if (kind === 'newtab' && data && Array.isArray(data.sites)) {
        max = data.max || max;
        render(data.sites);
      } else if (kind === 'notice' && data && !data.ok) {
        dErr.textContent = data.text;
        dlg.hidden = false;
      }
    },
  };
  render([]);
  send({ cmd: 'page_data' });
  q.focus();
})();

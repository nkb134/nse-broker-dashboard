// Type-ahead broker picker, used by the header search and the compare view.

import { D, search, logo, titleCase, compact, esc } from './data.js';

export function attachSearch(input, list, onPick) {
  let hits = [], active = -1;

  const close = () => { list.hidden = true; input.setAttribute('aria-expanded', 'false'); active = -1; };
  const paint = () => {
    list.innerHTML = hits.length
      ? hits.map((b, i) => `<li role="option" id="${list.id}-${i}" data-i="${i}" aria-selected="${i === active}">
          ${logo(b, 24)}<span class="who"><b>${esc(b.a || titleCase(b.n))}</b>
          <small>${b.a ? esc(titleCase(b.n)) + ', member code' : 'Member code'} ${esc(b.c || '–')}${b.s ? ', ' + esc(b.s) : ''}</small></span>
          <span class="num">${b.t[D.last] == null ? 'no data' : compact(b.t[D.last]) + ' clients'}</span></li>`).join('')
      : '<li class="none">No broker matches that. Try part of the registered name or the member code.</li>';
    list.hidden = false;
    input.setAttribute('aria-expanded', 'true');
    if (active >= 0) input.setAttribute('aria-activedescendant', `${list.id}-${active}`);
    else input.removeAttribute('aria-activedescendant');
  };
  const pick = (i) => { const b = hits[i]; if (!b) return; input.value = ''; close(); input.blur(); onPick(b); };

  input.addEventListener('input', () => {
    if (!input.value.trim()) return close();
    hits = search(input.value); active = hits.length ? 0 : -1; paint();
  });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') return close();
    if (list.hidden || !hits.length) return;
    if (e.key === 'ArrowDown') { active = (active + 1) % hits.length; paint(); e.preventDefault(); }
    else if (e.key === 'ArrowUp') { active = (active - 1 + hits.length) % hits.length; paint(); e.preventDefault(); }
    else if (e.key === 'Enter') { pick(Math.max(active, 0)); e.preventDefault(); }
  });
  list.addEventListener('mousedown', (e) => {
    const li = e.target.closest('li[data-i]');
    if (li) { e.preventDefault(); pick(+li.dataset.i); }
  });
  input.addEventListener('blur', () => setTimeout(close, 120));
}

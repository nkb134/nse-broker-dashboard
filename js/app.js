import { load, D } from './data.js';
import { destroyAll } from './charts.js';
import { attachSearch } from './search.js';
import { renderIndustry } from './view-industry.js';
import { renderBroker } from './view-broker.js';
import { renderCompare } from './view-compare.js';

const view = document.getElementById('view');

function route() {
  destroyAll();
  const [name, arg] = location.hash.replace(/^#\/?/, '').split('/');
  let nav = 'industry';
  if (name === 'broker' && D.byId.has(arg)) { renderBroker(view, D.byId.get(arg)); nav = ''; }
  else if (name === 'compare') { renderCompare(view, (arg || '').split(',').filter((id) => D.byId.has(id))); nav = 'compare'; }
  else renderIndustry(view);
  document.querySelectorAll('[data-nav]').forEach((a) => {
    if (a.dataset.nav === nav) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
}

let lastHash = null;
function onHash() {
  const moved = location.hash !== lastHash;
  lastHash = location.hash;
  route();
  if (moved) window.scrollTo(0, 0);
}

load().then(() => {
  document.getElementById('snapshot').textContent = D.snapshot;
  attachSearch(document.getElementById('q'), document.getElementById('q-list'), (b) => { location.hash = `#/broker/${b.id}`; });
  window.addEventListener('hashchange', onHash);
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', route); // charts read colors at draw time
  onHash();
}).catch((err) => {
  view.innerHTML = '<p class="empty">The broker data did not load. Reload the page to try again.</p>';
  console.error(err);
});

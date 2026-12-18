const API = 'https://api.github.com';

/** Retourne l'URL si elle est en http(s), sinon null. */
export function safeUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : null;
  } catch {
    return null;
  }
}

/** Récupère tous les dépôts publics (pagination par 100). */
export async function fetchAllRepos(user) {
  const repos = [];
  for (let page = 1; page <= 10; page++) {
    const res = await fetch(`${API}/users/${encodeURIComponent(user)}/repos?per_page=100&sort=updated&page=${page}`, {
      headers: { Accept: 'application/vnd.github+json' },
    });
    if (!res.ok) {
      throw new Error(res.status === 403 ? 'limite de requêtes GitHub atteinte, réessaie dans quelques minutes' : `GitHub a répondu ${res.status}`);
    }
    const batch = await res.json();
    repos.push(...batch);
    if (batch.length < 100) break;
  }
  return repos;
}

function el(tag, cls, text) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text != null) node.textContent = text;
  return node;
}

function link(label, href, cls) {
  const a = el('a', cls, label);
  a.href = href;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  return a;
}

const hue = (text) => [...text].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7);

function buildCard(repo, featured, index) {
  const isFeatured = Object.hasOwn(featured, repo.name);
  const demo = safeUrl(isFeatured ? featured[repo.name] : repo.homepage);
  const card = el('article', 'card glass reveal');
  card.style.setProperty('--h', hue(repo.name));
  card.style.setProperty('--d', `${Math.min(index, 8) * 60}ms`);

  const thumb = el('div', 'thumb');
  thumb.append(el('span', 'glyph', repo.name.slice(0, 2).toUpperCase()), el('span', 'badge', isFeatured ? '✧ Featured' : demo ? 'Web demo' : 'Repository'));

  const meta = el('p', 'meta');
  meta.append(
    el('span', null, repo.language || 'Langage non précisé'),
    el('span', null, `★ ${repo.stargazers_count}`),
    el('span', null, `⑂ ${repo.forks_count}`),
    el('span', null, new Date(repo.updated_at).toLocaleDateString('fr-FR')),
  );

  const actions = el('div', 'row left');
  if (demo) actions.append(link('Voir le projet', demo, 'btn sm'));
  const source = safeUrl(repo.html_url);
  if (source) actions.append(link('Code source', source, 'btn sm ghost'));

  card.append(thumb, el('h3', null, repo.name), el('p', 'desc', repo.description || 'Pas de description pour ce dépôt.'), meta, actions);
  return card;
}

/** Affiche les projets filtrés et triés. Retourne le nombre de cartes affichées. */
export function renderProjects(grid, repos, { filter = 'ALL', sort = 'desc', featured = {} } = {}) {
  const list = repos
    .filter((r) => filter === 'ALL' || (r.language || '').toUpperCase() === filter)
    .sort((a, b) => {
      const fa = Object.hasOwn(featured, a.name);
      const fb = Object.hasOwn(featured, b.name);
      if (fa !== fb) return fa ? -1 : 1; // projets mis en avant d'abord
      const diff = new Date(a.updated_at) - new Date(b.updated_at);
      return sort === 'asc' ? diff : -diff;
    });
  grid.replaceChildren(...list.map((repo, i) => buildCard(repo, featured, i)));
  return list.length;
}

/** Affiche les langages réellement présents dans les dépôts. */
export function renderSkills(container, repos) {
  const counts = new Map();
  for (const r of repos) if (r.language) counts.set(r.language, (counts.get(r.language) || 0) + 1);
  const entries = [...counts].sort((a, b) => b[1] - a[1]);
  if (!entries.length) {
    container.textContent = 'Aucun langage détecté dans les dépôts publics.';
    return;
  }
  const max = entries[0][1];
  container.replaceChildren(
    ...entries.map(([lang, n]) => {
      const block = el('div', 'skill glass reveal');
      block.style.setProperty('--h', hue(lang));
      block.style.setProperty('--w', `${Math.max(12, (n / max) * 100)}%`);
      block.append(el('strong', null, lang), el('span', null, `${n} dépôt${n > 1 ? 's' : ''}`), el('i', 'bar'));
      return block;
    }),
  );
}

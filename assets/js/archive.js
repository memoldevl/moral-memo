(() => {
  'use strict';
  const search = document.querySelector('#search');
  const filters = document.querySelectorAll('[data-cast]');
  const list = document.querySelector('#seasons');
  const count = document.querySelector('#count');
  const empty = document.querySelector('.empty');
  const params = new URLSearchParams(location.search);
  const month = new Intl.DateTimeFormat('th-TH-u-ca-gregory', {year:'numeric', month:'long'});
  const state = MM.load();
  let cast = [...filters].find(b => b.dataset.cast === params.get('cast'))?.dataset.cast || '';
  search.value = params.get('q') || '';

  function card(ep) {
    const link = document.createElement('a');
    link.className = 'compact card';
    link.dataset.ep = ep.id;
    link.href = 'episodes/' + ep.id + '/index.html';
    link.innerHTML = '<img loading="lazy" decoding="async" alt=""><div><p class="edition"></p>' +
      '<h3 lang="en"></h3><div class="stats"><span></span><span>' +
      '<svg class="ic" aria-hidden="true"><use href="assets/img/icons.svg#star"/></svg><b></b></span></div></div>' +
      '<svg class="ic" aria-hidden="true"><use href="assets/img/icons.svg#next"/></svg>';
    link.querySelector('img').src = 'episodes/' + ep.id + '/thumb.jpg';
    link.querySelector('.edition').textContent = 'EP ' + ep.number + ' · ' + ep.title_sub;
    link.querySelector('h3').textContent = ep.title_en;
    link.querySelector('.stats span').textContent = ep.vocab.length + ' คำศัพท์';
    link.querySelector('b').textContent = MM.episodeSummary(ep.id, state).starsSum + '/9 ดาว';
    return link;
  }

  function setup(episodes) {
    // Build search strings once. Keep the cards for reuse as the user types.
    for (const ep of episodes) {
      ep.search = [ep.title_en, ep.title_th, ep.title_sub, ep.moral, ...ep.vocab.flat()].join(' ').toLowerCase();
    }
    function render() {
      filters.forEach(button => button.setAttribute('aria-pressed', button.dataset.cast === cast));
      const q = search.value.trim().toLowerCase();
      const groups = new Map();
      let matches = 0;
      for (const ep of episodes) {
        if ((cast && !ep.cast.includes(cast)) || !ep.search.includes(q)) continue;
        const key = ep.date?.slice(0, 7) || '';
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(ep);
        matches++;
      }
      count.textContent = matches + ' ตอน';
      empty.hidden = matches > 0;
      const fragment = document.createDocumentFragment();
      for (const key of [...groups.keys()].sort().reverse()) {
        const season = document.createElement('section');
        season.dataset.season = key;
        season.innerHTML = '<h2></h2><div class="season-list"></div>';
        season.querySelector('h2').textContent = key ? month.format(new Date(key + '-01T12:00:00')) : 'ยังไม่ระบุ';
        const grid = season.querySelector('.season-list');
        for (const ep of groups.get(key)) {
          ep.card ||= card(ep);
          grid.append(ep.card);
        }
        fragment.append(season);
      }
      list.replaceChildren(fragment);
    }
    function change() {
      render();
      const next = new URL(location.href);
      for (const [key, value] of [['cast', cast], ['q', search.value]]) {
        if (value) next.searchParams.set(key, value);
        else next.searchParams.delete(key);
      }
      history.replaceState(null, '', next);
    }
    search.oninput = change;
    for (const button of filters) {
      button.onclick = () => {
        cast = button.dataset.cast === cast ? '' : button.dataset.cast;
        change();
      };
    }
    empty.querySelector('button').onclick = () => {
      search.value = cast = '';
      change();
      search.focus();
    };
    render();
  }

  MM.index().then(setup).catch(() => {
    list.innerHTML = '<p class="card">โหลดนิทานไม่ได้ในตอนนี้ <a href="episodes.html">ลองอีกครั้ง</a></p>';
  });
})();

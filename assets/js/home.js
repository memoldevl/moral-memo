(() => {
  'use strict';
  const state = MM.load();
  const summary = id => MM.episodeSummary(id, state);
  const played = Object.keys(state.episodes).reverse();
  document.querySelector('#tally').textContent = played.reduce((n, id) => n + summary(id).starsSum, 0);

  // Older mm_state_v1 saves have best scores but no last-played pointer.
  if (state.resume || played.length) {
    MM.index().then(episodes => {
      const byId = new Map(episodes.map(ep => [ep.id, ep]));
      const ep = [state.resume?.id, state.lastEpisode, ...played].map(id => byId.get(id)).find(Boolean);
      if (!ep) return;
      const pending = state.resume?.id === ep.id ? state.resume.game : null;
      const game = pending || ['listen', 'match', 'sentence'].find(key => !state.episodes[ep.id]?.[key]);
      const card = document.querySelector('#resume');
      const base = 'episodes/' + ep.id + '/';
      card.querySelector('a').href = base + 'index.html' + (game ? '#play-' + game : '#games');
      card.querySelector('img').src = base + 'thumb.jpg';
      card.querySelector('.edition').textContent = 'EP ' + ep.number + ' · ' + ep.title_sub;
      card.querySelector('h3').textContent = ep.title_en;
      const names = {listen: 'ฟังแล้วเลือกคำ', match: 'จับคู่คำศัพท์', sentence: 'เรียงประโยค'};
      const status = pending ? state.resume.done.length + '/' + state.resume.order.length + (game === 'match' ? ' คู่' : ' ข้อ')
        : summary(ep.id).starsSum + '/9 ดาว';
      card.querySelector('.th').textContent = (names[game] || 'ทบทวนอีกครั้ง') + ' · ' + status;
      card.hidden = false;
    }).catch(() => {}); // The static episode cards still work offline.
  }

  const viewer = document.querySelector('#viewer');
  const player = viewer.querySelector('.player');
  viewer.querySelector('button').onclick = () => viewer.close();
  viewer.onclose = () => player.replaceChildren();
  viewer.onclick = event => { if (event.target === viewer) viewer.close(); };

  for (const card of document.querySelectorAll('.ep-card')) {
    const score = summary(card.dataset.ep);
    card.querySelector('[data-stars]').textContent = score.starsSum + '/9 ดาว · ' + score.points + ' แต้ม';
    card.querySelector('.watch').onclick = () => {
      MM.stop();
      viewer.querySelector('h2').textContent = card.querySelector('h3').textContent;
      viewer.querySelector('a').href = card.querySelector('h3 a').href + '#games';
      player.replaceChildren(card.querySelector('template').content.cloneNode(true));
      viewer.showModal();
      player.querySelector('video')?.play().catch(() => {});
    };

    const track = card.querySelector('.track');
    if (!track) continue;
    const dots = card.querySelectorAll('.dots i');
    const arrows = card.querySelectorAll('[data-dir]');
    let index = 0;
    function sync() {
      const next = Math.round(track.scrollLeft / track.clientWidth);
      if (index !== next) MM.stop();
      index = next;
      arrows[0].disabled = index === 0;
      arrows[1].disabled = index === dots.length - 1;
      dots.forEach((dot, i) => dot.classList.toggle('current', i === index));
    }
    track.addEventListener('scroll', sync, {passive:true});
    arrows.forEach(button => {
      button.onclick = () => track.scrollTo({left: (index + Number(button.dataset.dir)) * track.clientWidth});
    });
    sync();
  }
})();

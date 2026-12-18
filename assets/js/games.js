// Each episode contains its lesson and three focused game views, linked by hash.
(() => {
  'use strict';
  const ep = JSON.parse(document.querySelector('#game-data').textContent);
  const stage = document.querySelector('.game-stage');
  const lesson = document.querySelector('main.wrap');
  const games = ['listen', 'match', 'sentence'];
  const icon = name => '<svg class="ic" aria-hidden="true"><use href="../../assets/img/icons.svg#' + name + '"/></svg>';
  const $ = selector => stage.querySelector(selector);
  const gameCard = key => document.getElementById('game-' + key);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let timer;

  function shuffle(values) {
    const a = values.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
  function button(className, text, action) {
    const el = document.createElement('button');
    el.className = className;
    el.textContent = text;
    el.onclick = action;
    return el;
  }
  function updatePointsUI() {
    MM.renderScore();
    const state = MM.load();
    const s = MM.episodeSummary(ep.id, state);
    document.querySelector('#ep-points-value').textContent = 'ตอนนี้เก็บได้ ' + s.points + ' แต้ม · ' + s.starsSum + '/9 ดาว';
    for (const el of document.querySelectorAll('[data-best]')) {
      const best = state.episodes[ep.id]?.[el.dataset.best];
      const pending = state.resume?.id === ep.id && state.resume.game === el.dataset.best;
      el.textContent = pending ? 'เล่นต่อจากที่ค้างไว้' : best ? best.stars + '/3 ดาว · ' + best.points + ' แต้ม' : '';
    }
  }
  document.querySelector('#reset-btn').onclick = () => {
    if (confirm('ลบแต้ม ดาว และเกมที่เล่นค้างไว้ของทุกตอนในเบราว์เซอร์นี้ไหม?')) {
      MM.resetAll();
      updatePointsUI();
    }
  };

  function start(game, replay = false) {
    const card = gameCard(game);
    const items = game === 'sentence' ? ep.sentences : ep.vocab;
    const size = items.length;
    const max = size * 10;
    const saved = MM.load().resume;
    const resume = !replay && saved?.id === ep.id && saved.game === game && saved.order?.length === size;
    // Indices keep partial runs compact. Only completed games affect the best scores.
    const run = resume ? saved : {
      id: ep.id, game, order: shuffle(items.map((_, i) => i)), done: [], missed: [], placed: [], points: 0
    };
    let locked = false;
    let result;
    function save() {
      const state = MM.load();
      state.resume = run;
      MM.save(state);
    }
    save();
    stage.dataset.game = game;
    stage.dataset.accent = card.dataset.accent;
    stage.innerHTML = `
      <header class="game-head">
        <a class="icon-btn" href="#games" aria-label="กลับไปเลือกเกม">${icon('back')}</a>
        <div><small>EP ${ep.number}</small><h1></h1></div>
        <div class="points"><span class="coin">${icon('star')}</span><b id="score"></b> แต้ม</div>
      </header>
      <div class="play">
        <progress aria-label="ความคืบหน้า" max="${size}" value="0"></progress>
        <div class="progress-row"><span></span><span></span></div>
        <div class="coach"><div class="buddy"></div>
          <div class="bubble card" role="status"><b></b><p></p></div>
        </div>
        <div class="board"></div>
        <p class="hint">ครั้งแรกได้ 10 แต้ม · ลองใหม่ได้ 5 แต้ม</p>
      </div>`;
    $('h1').textContent = card.querySelector('h3').textContent;
    $('.buddy').append(card.querySelector('.face').cloneNode(true));
    const board = $('.board');
    const buddy = $('.buddy');
    const bubble = $('.bubble');
    function progress() {
      $('#score').textContent = run.points;
      $('progress').value = run.done.length;
      const unit = {listen:'คำ', match:'คู่', sentence:'ประโยค'}[game];
      $('.progress-row span').textContent = 'ทำแล้ว ' + run.done.length + '/' + size + ' ' + unit;
    }
    function say(title, text, mood = '') {
      bubble.querySelector('b').textContent = title;
      bubble.querySelector('p').textContent = text;
      buddy.className = 'buddy';
      void buddy.offsetWidth;
      if (mood) buddy.classList.add(mood);
      bubble.dataset.mood = mood;
    }
    function retry(index, tip) {
      if (!run.missed.includes(index)) run.missed.push(index);
      save();
      say('ใกล้แล้ว ลองอีกทีนะ', tip, 'think');
    }
    function correct(index, next) {
      locked = true;
      const award = run.missed.includes(index) ? 5 : 10;
      run.points += award;
      run.done.push(index);
      run.placed = [];
      if (run.done.length === size) {
        result = MM.recordResult(ep.id, game, run.points, max);
        updatePointsUI();
      } else {
        save();
      }
      progress();
      const score = $('.points');
      score.classList.remove('bump');
      void score.offsetWidth;
      score.classList.add('bump');
      say('เก่งมาก! +' + award + ' แต้ม', game === 'sentence' ? 'เรียงได้ครบแล้ว' : items[index].en + ' · ' + items[index].th, 'happy');
      timer = setTimeout(() => {
        locked = false;
        if (result) finish();
        else next();
      }, reduced.matches ? 150 : 650);
    }

    function listen(index) {
      const word = items[index];
      say('ได้ยินคำไหนเอ่ย?', 'แตะลำโพงเพื่อฟังอีกครั้ง');
      board.innerHTML = `<button class="listen-again btn" aria-label="ฟังคำศัพท์">${icon('sound')}</button>
        <div class="options-grid" lang="en"></div>`;
      const play = $('.listen-again');
      play.dataset.audio = word.audio;
      const others = shuffle(items.filter(v => v.en !== word.en)).slice(0, 3);
      for (const option of shuffle([word, ...others])) {
        const choice = button('opt-btn tile', option.en, () => {
          if (locked) return;
          if (option.en === word.en) {
            choice.classList.add('correct');
            correct(index, question);
          } else {
            choice.disabled = true;
            choice.classList.add('retry');
            retry(index, 'ฟังอีกครั้ง แล้วเลือกคำที่ได้ยิน');
          }
        });
        $('.options-grid').append(choice);
      }
      MM.play(word.audio, play);
    }

    function match() {
      const rounds = Math.ceil(size / 5);
      const perRound = Math.ceil(size / rounds);
      const round = Math.floor(run.done.length / perRound);
      const ids = run.order.slice(round * perRound, (round + 1) * perRound);
      const previous = run.done.filter(id => ids.includes(id));
      const remaining = ids.filter(id => !previous.includes(id));
      const left = shuffle(remaining);
      let right = shuffle(remaining);
      for (let i = 0; i < 12 && right.length > 1 && right.some((id, j) => left[j] === id); i++) {
        right = shuffle(remaining);
      }
      $('.progress-row span:last-child').textContent = 'รอบ ' + (round + 1) + '/' + rounds;
      say('จับคู่คำศัพท์กัน', 'แตะคำอังกฤษ แล้วเลือกคำแปล');
      board.innerHTML = '<div class="match-cols"><b lang="en">English</b><b>ความหมาย</b></div>';
      const grid = $('.match-cols');
      function markPair(row) {
        const tick = document.createElement('span');
        tick.className = 'pair-check';
        tick.style.gridRow = (row + 2) + ' / span 1';
        tick.innerHTML = icon('check');
        grid.append(tick);
      }
      previous.forEach((_, row) => markPair(row));
      let selected;
      function select(tile) {
        if (locked) return;
        if (selected) {
          selected.classList.remove('selected');
          selected.setAttribute('aria-pressed', 'false');
        }
        if (tile === selected) { selected = null; return; }
        const id = Number(tile.dataset.id);
        if (tile.dataset.side === 'en') MM.play(items[id].audio);
        if (!selected || selected.dataset.side === tile.dataset.side) {
          selected = tile;
          selected.classList.add('selected');
          selected.setAttribute('aria-pressed', 'true');
          return;
        }

        const pair = [selected, tile];
        const enId = Number(pair.find(t => t.dataset.side === 'en').dataset.id);
        selected = null;
        if (pair[0].dataset.id !== pair[1].dataset.id) {
          locked = true;
          retry(enId, 'ลองจับคู่ใหม่ ยังเก็บแต้มได้');
          pair.forEach(t => t.classList.add('retry'));
          timer = setTimeout(() => {
            pair.forEach(t => t.classList.remove('retry'));
            locked = false;
          }, 460);
          return;
        }

        // Reorder each side independently, keeping the solved pair on a common grid row.
        const tiles = [...grid.querySelectorAll('button')];
        const before = tiles.map(t => t.getBoundingClientRect().top);
        pair.forEach(t => {
          t.disabled = true;
          t.classList.add('matched');
          t.style.order = previous.length;
        });
        markPair(previous.length);
        previous.push(id);
        if (!reduced.matches) {
          tiles.forEach((t, i) => {
            const delta = before[i] - t.getBoundingClientRect().top;
            if (delta) t.animate([{transform:'translateY(' + delta + 'px)'}, {transform:'none'}],
              {duration:340, easing:'cubic-bezier(.2,.8,.2,1)'});
          });
        }
        correct(id, () => { if (previous.length === ids.length) question(); });
      }
      // Two columns with independent order. Grid auto-placement keeps long translations aligned.
      for (const [side, words] of [['en', left], ['th', right]]) {
        [...previous, ...words].forEach((id, i) => {
          const tile = button('match-tile tile', items[id][side], () => select(tile));
          tile.dataset.side = side;
          tile.dataset.id = id;
          tile.dataset.key = items[id].en;
          tile.lang = side;
          tile.setAttribute('aria-pressed', 'false');
          tile.disabled = previous.includes(id);
          tile.classList.toggle('matched', tile.disabled);
          tile.style.order = tile.disabled ? i : i + 10;
          grid.append(tile);
        });
      }
    }

    function sentence(index) {
      const q = items[index];
      const normalize = text => text.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, '').replace(/\s+/g, ' ').trim();
      const words = q.en.replace(/[“”]/g, '"').split(/\s+/).filter(Boolean);
      const pool = shuffle(words.map((_, i) => i));
      const placed = run.placed;
      const prompt = () => say('เรียงประโยคกัน', q.th);
      prompt();
      board.innerHTML = `
        <div class="chip-row answer" lang="en" aria-label="ประโยคของคุณ"></div>
        <div class="chip-row bank" lang="en"></div>
        <div class="sentence-actions"><button class="btn check">ตรวจคำตอบ</button>
          <button class="text-btn clear">เริ่มเรียงใหม่</button></div>
        <p class="feedback" role="status"></p>`;
      const check = $('.check');
      function render() {
        $('.answer').replaceChildren();
        $('.bank').replaceChildren();
        placed.forEach((id, i) => {
          $('.answer').append(button('word-chip placed', words[id], () => {
            if (!locked) { placed.splice(i, 1); render(); }
          }));
        });
        for (const id of pool) {
          const chip = button('word-chip', words[id], () => {
            if (!locked) { placed.push(id); render(); }
          });
          chip.disabled = placed.includes(id);
          $('.bank').append(chip);
        }
        check.disabled = placed.length !== words.length;
        $('.clear').disabled = !placed.length;
        $('.feedback').textContent = 'แตะคำในประโยคเพื่อนำออก';
        save();
      }
      render();
      $('.clear').onclick = () => {
        if (!locked) { placed.length = 0; render(); prompt(); }
      };
      check.onclick = () => {
        if (locked) return;
        if (normalize(placed.map(i => words[i]).join(' ')) === normalize(q.en)) {
          check.disabled = true;
          $('.feedback').textContent = 'ถูกต้อง เก่งมาก!';
          correct(index, question);
        } else {
          retry(index, q.th);
          $('.feedback').textContent = 'ลองสลับคำอีกนิด เริ่มด้วย “' + words[0] + '”';
        }
      };
    }

    function question() {
      MM.stop();
      progress();
      const index = run.order[run.done.length];
      ({listen, match, sentence})[game](index);
      window.scrollTo({top:0, behavior:'instant'});
    }

    function finish() {
      MM.stop();
      const next = games[games.indexOf(game) + 1];
      const nextCard = next && gameCard(next);
      const first = size - run.missed.length;
      $('.play').remove();
      const box = document.createElement('section');
      box.className = 'result-screen';
      box.innerHTML = `
        <div class="finale">
          <img src="thumb.jpg" alt="">
          <div class="stars" role="img" aria-label="${result.stars} จาก 3 ดาว"></div>
        </div>
        <h2><mark>เก่งมาก!</mark></h2>
        <p>${first === size ? 'ถูกทุกข้อตั้งแต่ครั้งแรกเลย' : 'เล่นครบทุกข้อแล้ว ฝึกอีกครั้งเมื่อพร้อมนะ'}</p>
        <div class="scores card">
          <span><b>${run.points}/${max}</b>แต้มรอบนี้</span>
          <span><b>${first}/${size}</b>ถูกครั้งแรก</span>
          <span><b>${result.total}</b>แต้มสะสม</span>
        </div>
        <div class="result-actions">
          <a class="btn" href="${nextCard ? '#play-' + next : '../../episodes.html'}">
            ${nextCard ? 'เกมต่อไป · ' + nextCard.querySelector('h3').textContent : 'เลือกนิทานตอนอื่น'} ${icon('arrow')}
          </a>
          <button class="text-btn replay">${icon('replay')} เล่นอีกครั้ง</button>
          <a href="#games" class="text-btn">กลับบทเรียน</a>
        </div>
        <div class="review"><h3>${game === 'sentence' ? 'ทบทวนประโยค' : 'ทบทวนคำศัพท์'}</h3></div>`;
      stage.append(box);
      for (let i = 0; i < 3; i++) {
        const star = document.createElement('span');
        star.className = i < result.stars ? 'earned' : '';
        star.style.setProperty('--i', i);
        star.innerHTML = icon('star');
        $('.stars').append(star);
      }
      $('.replay').onclick = () => start(game, true);
      const review = lesson.querySelector(game === 'sentence' ? '.transcript' : '.words').cloneNode(true);
      $('.review').append(review);
      const moral = lesson.querySelector('.moral');
      if (moral) box.append(moral.cloneNode(true));
      window.scrollTo({top:0, behavior:'instant'});
    }
    question();
  }

  function route() {
    clearTimeout(timer);
    MM.stop();
    const game = location.hash.replace(/^#play-/, '');
    const playing = games.includes(game) && !!gameCard(game);
    const wasPlaying = !stage.hidden;
    stage.hidden = !playing;
    lesson.hidden = !!playing;
    document.querySelector('.topbar').hidden = !!playing;
    document.querySelector('footer').hidden = !!playing;
    if (playing) start(game);
    else {
      updatePointsUI();
      if (wasPlaying) {
        stage.replaceChildren();
        const target = document.getElementById(location.hash.slice(1)) || gameCard(stage.dataset.game) || lesson;
        target.scrollIntoView({behavior:'instant'});
      }
    }
  }
  window.addEventListener('hashchange', route);
  route();
})();

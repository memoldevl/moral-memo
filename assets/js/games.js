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
      el.textContent = best ? `ดีที่สุด ${best.stars}/3 ดาว · ${best.points} แต้ม` : '';
      if (pending) {
        const line = document.createElement('span');
        line.className = 'resume-line';
        line.textContent = `เล่นค้างไว้ ${state.resume.done.length}/${state.resume.order.length} · แตะเพื่อเล่นต่อ`;
        el.append(line);
      }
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
    const state = MM.load();
    const saved = state.resume;
    const best = state.episodes[ep.id]?.[game];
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
        <div><small>EP ${ep.number}</small><h1></h1><small class="game-best"></small></div>
        <button class="icon-btn sfx-toggle" aria-pressed="false" aria-label="เปิด/ปิดเสียงเอฟเฟกต์">${icon('sound')}</button>
        <div class="points"><span class="coin">${icon('star')}</span><b id="score"></b> แต้ม</div>
      </header>
      <div class="play">
        <progress aria-label="ความคืบหน้า" max="${size}" value="0"></progress>
        <div class="progress-row"><span></span><span></span></div>
        <div class="question-nav">
          <button class="text-btn prev" aria-label="ย้อนกลับ">${icon('back')} ย้อนกลับ</button>
          <div role="status"><b></b><small hidden></small></div>
          <button class="text-btn next" aria-label="ถัดไป">ถัดไป ${icon('next')}</button>
        </div>
        <div class="coach"><div class="buddy"></div>
          <div class="bubble card" role="status"><b></b><p></p></div>
        </div>
        <div class="board"></div>
        <button class="btn practice-btn" aria-label="ลองทำใหม่" hidden>${icon('replay')} ลองทำใหม่</button>
        <p class="hint">ครั้งแรกได้ 10 แต้ม · ลองใหม่ได้ 5 แต้ม</p>
      </div>`;
    $('h1').textContent = card.querySelector('h3').textContent;
    if (best) $('.game-best').textContent = `ดีที่สุด ${best.points} แต้ม`;
    const sfxBtn = $('.sfx-toggle');
    const showSfx = () => { sfxBtn.setAttribute('aria-pressed', String(!MM.sfxOff())); sfxBtn.classList.toggle('muted', MM.sfxOff()); };
    showSfx();
    sfxBtn.onclick = () => { MM.toggleSfx(); showSfx(); MM.sfx('tap'); };
    $('.buddy').append(card.querySelector('.face').cloneNode(true));
    const liveBoard = $('.board');
    const practice = $('.practice-btn');
    const buddy = $('.buddy');
    const bubble = $('.bubble');
    const prev = $('.prev');
    const next = $('.next');
    let viewed = run.done.length;
    let mode = 'live';
    let prompt;

    function navigation() {
      prev.disabled = locked || viewed === 0;
      next.disabled = locked || mode === 'live';
      $('.question-nav b').textContent = `ข้อ ${viewed + 1}/${size}`;
      const label = $('.question-nav small');
      label.hidden = mode === 'live';
      label.textContent = mode === 'practice' ? 'ฝึกซ้ำ · ไม่นับแต้ม' : 'ข้อที่ทำแล้ว ✓';
      practice.hidden = mode !== 'completed';
      $('.hint').hidden = mode !== 'live';
    }

    function view(position, practicing = false) {
      if (locked || position < 0 || position > run.done.length) return;
      MM.stop();
      // Keep the live tiles, their handlers and any partial answer intact.
      if (mode === 'live') {
        prompt = [bubble.querySelector('b').textContent, bubble.querySelector('p').textContent, bubble.dataset.mood];
      }
      viewed = position;
      mode = viewed === run.done.length ? 'live' : practicing ? 'practice' : 'completed';
      next.classList.remove('ready');
      if (mode === 'live') {
        $('.board').replaceWith(liveBoard);
        say(...prompt);
        if (game === 'listen') MM.play($('.listen-again').dataset.audio, $('.listen-again'));
      } else {
        // Discard practice selections and pointer handlers on every navigation.
        $('.board').replaceWith(liveBoard.cloneNode(false));
        renderGame(run.done[viewed]);
      }
      const focused = document.activeElement;
      navigation();
      if (focused === prev && prev.disabled) next.focus();
      if (focused === next && next.disabled) prev.focus();
      if (practicing) $('.board button:enabled').focus();
    }
    prev.onclick = () => view(viewed - 1);
    next.onclick = () => view(viewed + 1);
    practice.onclick = () => view(viewed, true);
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
      MM.sfx('wrong');
      if (mode === 'live') {
        if (!run.missed.includes(index)) run.missed.push(index);
        save();
      }
      say('ใกล้แล้ว ลองอีกทีนะ', tip, 'think');
    }
    function correct(index, {answer, complete = true} = {}) {
      MM.sfx('correct');
      const feedback = game === 'sentence' ? 'เรียงได้ครบแล้ว' : items[index].en + ' · ' + items[index].th;
      if (mode === 'practice') {
        say('เก่งมาก!', feedback, 'happy');
        if (complete) {
          next.classList.add('ready');
          next.focus();
        }
        return;
      }
      locked = true;
      navigation();
      // Preserve the exact accepted chip order or listening choices across reloads.
      if (answer) (run.answers ??= {})[index] = answer;
      const award = run.missed.includes(index) ? 5 : 10;
      run.points += award;
      run.done.push(index);
      run.placed = [];
      if (run.done.length === size) {
        result = MM.recordResult(ep.id, game, run.points, max);
        if (result.isNewBest) $('.game-best').textContent = `ดีที่สุด ${run.points} แต้ม`;
        updatePointsUI();
      } else {
        save();
      }
      progress();
      const score = $('.points');
      score.classList.remove('bump');
      void score.offsetWidth;
      score.classList.add('bump');
      say('เก่งมาก! +' + award + ' แต้ม', feedback, 'happy');
      timer = setTimeout(() => {
        locked = false;
        if (result) finish();
        else {
          viewed = run.done.length;
          navigation();
          if (complete) question();
        }
      }, reduced.matches ? 150 : 650);
    }

    function listen(index) {
      const word = items[index];
      const completed = mode === 'completed';
      if (completed) say(word.en, word.th);
      else say('ได้ยินคำไหนเอ่ย?', 'แตะลำโพงเพื่อฟังอีกครั้ง');
      $('.board').innerHTML = `<button class="listen-again btn" aria-label="ฟังคำศัพท์">${icon('sound')}</button>
        <div class="options-grid" lang="en"></div>`;
      const play = $('.listen-again');
      play.dataset.audio = word.audio;
      const others = run.order.filter(id => items[id].en !== word.en);
      const choices = (completed && run.answers?.[index]) || shuffle([index, ...shuffle(others).slice(0, 3)]);
      const grid = $('.options-grid');
      for (const id of choices) {
        const choice = button('opt-btn tile', items[id].en, () => {
          if (locked || completed) return;
          if (id === index) {
            choice.classList.add('correct');
            for (const option of grid.children) option.disabled = true;
            correct(index, {answer: choices});
          } else {
            choice.disabled = true;
            choice.classList.add('retry');
            retry(index, 'ฟังอีกครั้ง แล้วเลือกคำที่ได้ยิน');
          }
        });
        choice.disabled = completed;
        if (completed && id === index) choice.classList.add('correct');
        grid.append(choice);
      }
      MM.play(word.audio, play);
    }

    function match(index) {
      const completed = mode === 'completed';
      const rounds = Math.ceil(size / 5);
      const perRound = Math.ceil(size / rounds);
      const round = Math.floor(viewed / perRound);
      const ids = run.order.slice(round * perRound, (round + 1) * perRound);
      const previous = mode === 'practice' ? [] : run.done.filter(id => ids.includes(id));
      const remaining = completed ? [] : ids.filter(id => !previous.includes(id));
      const left = shuffle(remaining);
      let right = shuffle(remaining);
      for (let i = 0; i < 12 && right.length > 1 && right.some((id, j) => left[j] === id); i++) {
        right = shuffle(remaining);
      }
      if (mode === 'live') $('.progress-row span:last-child').textContent = 'รอบ ' + (round + 1) + '/' + rounds;
      if (completed) say(items[index].en, items[index].th);
      else say('จับคู่คำศัพท์กัน', 'แตะคำอังกฤษ แล้วเลือกคำแปล');
      $('.board').innerHTML = '<div class="match-cols"><b lang="en">English</b><b>ความหมาย</b></div>';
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
        if (locked || completed) return;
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
          navigation();
          retry(enId, mode === 'practice' ? 'ลองจับคู่ใหม่' : 'ลองจับคู่ใหม่ ยังเก็บแต้มได้');
          pair.forEach(t => t.classList.add('retry'));
          timer = setTimeout(() => {
            pair.forEach(t => t.classList.remove('retry'));
            locked = false;
            navigation();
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
        correct(id, {complete: previous.length === ids.length});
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
          if (completed && id === index) tile.classList.add('viewed');
          tile.style.order = tile.disabled ? i : i + 10;
          grid.append(tile);
        });
      }
    }

    function sentence(index) {
      const q = items[index];
      const board = $('.board');
      const normalize = text => text.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, '').replace(/\s+/g, ' ').trim();
      const words = q.en.replace(/[“”]/g, '"').split(/\s+/).filter(Boolean);
      if (mode === 'completed') {
        say('เรียงประโยค', q.th);
        board.innerHTML = '<div class="chip-row answer correct" lang="en" aria-label="ประโยคที่ถูกต้อง"></div>';
        const order = run.answers?.[index] ?? words.keys();
        for (const id of order) {
          const chip = button('word-chip placed', words[id]);
          chip.disabled = true;
          $('.answer').append(chip);
        }
        return;
      }
      const pool = shuffle(words.map((_, i) => i));
      const placed = mode === 'practice' ? [] : run.placed;
      const prompt = () => say('เรียงประโยคกัน', q.th);
      prompt();
      board.innerHTML = `
        <div class="chip-row answer" lang="en" aria-label="ประโยคของคุณ"></div>
        <div class="chip-row bank" lang="en"></div>
        <div class="sentence-actions"><button class="btn check">ตรวจคำตอบ</button>
          <button class="text-btn clear">เริ่มเรียงใหม่</button></div>
        <p class="feedback" role="status"></p>`;
      const check = $('.check');
      const answer = $('.answer');
      const bank = $('.bank');
      let drag;
      let dragged = false;

      // Measure the live rows without moving any tiles while the pointer is down.
      function insertionAt(x, y) {
        const box = answer.getBoundingClientRect();
        if (x < box.left || x > box.right || y < box.top || y > box.bottom) return -1;
        let rowDistance = Infinity, distance = Infinity;
        let slot = 0, left = 14, top = answer.clientHeight / 2;
        for (const [i, chip] of [...answer.children].entries()) {
          const rect = chip.getBoundingClientRect();
          const dy = Math.max(rect.top - y, y - rect.bottom, 0);
          const dx = Math.max(rect.left - x, x - rect.right, 0);
          if (dy > rowDistance || (dy === rowDistance && dx >= distance)) continue;
          rowDistance = dy;
          distance = dx;
          const after = x > rect.left + rect.width / 2;
          slot = after ? i + 1 : i;
          left = chip.offsetLeft + (after ? chip.offsetWidth + 4 : -4);
          top = chip.offsetTop + chip.offsetHeight / 2;
        }
        answer.style.setProperty('--caret-x', left + 'px');
        answer.style.setProperty('--caret-y', top + 'px');
        return slot;
      }

      function moveWord(id, to) {
        const from = placed.indexOf(id);
        if (from !== -1) placed.splice(from, 1);
        if (to !== -1) placed.splice(to, 0, id);
        render();
      }

      function wordChip(id, position = -1) {
        const inAnswer = position !== -1;
        const chip = button(inAnswer ? 'word-chip placed' : 'word-chip', words[id], e => {
          // A short touch drag can still generate a click on the re-rendered tile.
          if (dragged && e.detail) return;
          if (!locked && !drag) { MM.sfx('tap'); moveWord(id, inAnswer ? -1 : placed.length); }
        });
        if (inAnswer) chip.onkeydown = e => {
          if (locked || drag || !['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
          e.preventDefault();
          const to = position + (e.key === 'ArrowLeft' ? -1 : 1);
          if (to < 0 || to >= placed.length) return;
          moveWord(id, to);
          answer.children[to].focus();
        };
        chip.onpointerdown = e => {
          if (locked || drag || chip.disabled || !e.isPrimary || e.button !== 0) return;
          chip.setPointerCapture(e.pointerId);
          dragged = false;
          drag = {chip, id, position, pointerId: e.pointerId, x: e.clientX, y: e.clientY};
        };
        return chip;
      }

      board.onpointermove = e => {
        if (e.pointerId !== drag?.pointerId) return;
        const {clientX: x, clientY: y} = e;
        if (!drag.copy) {
          if (Math.hypot(x - drag.x, y - drag.y) < 6) return;
          const copy = document.createElement('span');
          copy.className = 'word-chip word-float';
          copy.textContent = words[drag.id];
          copy.lang = 'en';
          copy.setAttribute('aria-hidden', 'true');
          board.append(copy);
          dragged = true;
          MM.sfx('pick');
          drag.copy = copy;
          drag.chip.classList.add('dragging');
        }
        const half = Math.ceil(drag.copy.offsetWidth / 2);
        drag.copy.style.left = Math.max(half, Math.min(innerWidth - half, x)) + 'px';
        drag.copy.style.top = Math.max(0, y - drag.copy.offsetHeight - 32) + 'px';
        answer.classList.toggle('inserting', insertionAt(x, y) !== -1);
      };
      board.onpointerup = board.onpointercancel = board.onlostpointercapture = e => {
        if (e.pointerId !== drag?.pointerId) return;
        const {chip, copy, id, position} = drag;
        drag = null;
        if (!copy) return; // Leave taps to the button's native click.
        copy.remove();
        chip.classList.remove('dragging');
        answer.classList.remove('inserting');
        if (e.type !== 'pointerup') return;
        let to = insertionAt(e.clientX, e.clientY);
        // The source still occupies a slot until we commit the drop.
        if (position !== -1 && to > position) to--;
        MM.sfx('drop');
        moveWord(id, to);
      };

      function render() {
        answer.replaceChildren(...placed.map(wordChip));
        bank.replaceChildren();
        for (const id of pool) {
          const chip = wordChip(id);
          chip.disabled = placed.includes(id);
          bank.append(chip);
        }
        check.disabled = placed.length !== words.length;
        $('.clear').disabled = !placed.length;
        $('.feedback').textContent = 'แตะหรือลากคำมาวาง · ลากเพื่อสลับตำแหน่ง';
        if (mode === 'live') save();
      }
      render();
      $('.clear').onclick = () => {
        if (!locked && !drag) { placed.length = 0; render(); prompt(); }
      };
      check.onclick = () => {
        if (locked || drag) return;
        if (normalize(placed.map(i => words[i]).join(' ')) === normalize(q.en)) {
          answer.classList.add('correct');
          for (const control of board.querySelectorAll('button')) control.disabled = true;
          $('.feedback').textContent = 'ถูกต้อง เก่งมาก!';
          correct(index, {answer: placed});
        } else {
          retry(index, q.th);
          $('.feedback').textContent = 'ลองสลับคำอีกนิด เริ่มด้วย “' + words[0] + '”';
        }
      };
    }

    const renderGame = {listen, match, sentence}[game];
    function question() {
      MM.stop();
      progress();
      renderGame(run.order[run.done.length]);
      window.scrollTo({top:0, behavior:'instant'});
    }

    function finish() {
      MM.stop();
      MM.sfx('finish');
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
    navigation();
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

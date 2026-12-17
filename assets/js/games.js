// Moral Memo — generic game engines, driven by per-episode data.json embedded in the page
(function(){
  "use strict";

  function shuffle(arr){
    var a = arr.slice();
    for(var i=a.length-1;i>0;i--){
      var j = Math.floor(Math.random()*(i+1));
      var t=a[i]; a[i]=a[j]; a[j]=t;
    }
    return a;
  }

  function normalize(s){
    return (s||"").toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, "").replace(/\s+/g," ").trim();
  }

  function el(tag, cls, html){
    var e = document.createElement(tag);
    if(cls) e.className = cls;
    if(html !== undefined) e.innerHTML = html;
    return e;
  }

  function playAudio(src){
    try{
      var a = new Audio(src);
      a.play().catch(function(){});
    }catch(e){}
  }

  var CONFETTI_COLORS = ["#ef8d3c", "#5f9e6f", "#3d4f82", "#8b6fb0", "#e0a53a"];

  function burstConfetti(container){
    for(var i=0;i<16;i++){
      var p = el("div", "confetti-piece");
      p.style.left = (Math.random()*100) + "%";
      p.style.background = CONFETTI_COLORS[i % CONFETTI_COLORS.length];
      p.style.animationDelay = (Math.random()*0.15) + "s";
      container.appendChild(p);
      (function(piece){ setTimeout(function(){ piece.remove(); }, 1200); })(p);
    }
  }

  function resultScreen(container, points, maxPoints, onPlayAgain, avatarSrc){
    var pct = maxPoints > 0 ? points / maxPoints : 0;
    var stars = pct >= 0.9 ? 3 : (pct >= 0.6 ? 2 : 1);
    var starSpans = "";
    for(var i=0;i<3;i++){ starSpans += "<span>" + (i < stars ? "★" : "☆") + "</span>"; }
    var msg = stars === 3 ? "เก่งมาก! สุดยอดไปเลย" : (stars === 2 ? "เก่งมาก! ใกล้เต็มแล้ว" : "ลองอีกทีได้นะ สู้ๆ");
    container.innerHTML = "";
    container.style.position = "relative";
    var box = el("div", "result-screen");
    if(avatarSrc){
      var av = el("img", "avatar");
      av.src = avatarSrc; av.alt = "";
      box.appendChild(av);
    }
    box.appendChild(el("div", "stars", starSpans));
    box.appendChild(el("div", "msg", msg));
    box.appendChild(el("div", "pts", "ได้ " + points + " / " + maxPoints + " คะแนน"));
    var btn = el("button", "btn", "เล่นอีกครั้ง");
    btn.onclick = onPlayAgain;
    box.appendChild(btn);
    container.appendChild(box);
    if(stars >= 2) burstConfetti(container);
    return stars;
  }

  function updatePointsUI(epId){
    var badge = document.querySelector(".points-badge[data-total]");
    if(badge && window.MM) badge.textContent = "แต้มรวม: " + MM.totalPoints() + " คะแนน";
    if(epId && window.MM){
      var panel = document.getElementById("ep-points-value");
      if(panel){
        var s = MM.episodeSummary(epId);
        panel.textContent = s.points + " คะแนน · " + s.starsSum + "/" + s.maxStars + " ดาว";
      }
    }
  }

  // ---------- Game 1: Listen & pick ----------
  function initListenGame(root, epId, vocab, avatarSrc){
    var stage = root.querySelector(".game-stage");
    var allWords = vocab.map(function(v){return v.en;});

    function buildQuestions(){
      return shuffle(vocab).map(function(v){
        var distractors = shuffle(allWords.filter(function(w){return w !== v.en;})).slice(0,3);
        var options = shuffle([v.en].concat(distractors));
        return {vocab: v, options: options};
      });
    }

    function run(){
      var questions = buildQuestions();
      var qi = 0, points = 0, maxPoints = questions.length * 10;

      function showQuestion(){
        if(qi >= questions.length){
          resultScreen(stage, points, maxPoints, run, avatarSrc);
          var r = MM.recordResult(epId, "listen", points, maxPoints);
          updatePointsUI(epId);
          return;
        }
        var q = questions[qi];
        stage.innerHTML = "";
        var head = el("div", "progress-row", "คำที่ " + (qi+1) + " / " + questions.length);
        stage.appendChild(head);
        var playRow = el("div");
        var pb = el("button", "play-btn", "▶");
        pb.setAttribute("aria-label","ฟังคำศัพท์");
        pb.onclick = function(){ playAudio(q.vocab.audio); };
        playRow.appendChild(pb);
        playRow.appendChild(el("span", null, "&nbsp; กดฟังแล้วเลือกคำที่ถูกต้อง"));
        stage.appendChild(playRow);
        var grid = el("div", "options-grid");
        var attempted = false, answered = false;
        q.options.forEach(function(opt){
          var b = el("button", "opt-btn", opt);
          b.onclick = function(){
            if(answered) return;
            if(opt === q.vocab.en){
              answered = true;
              b.classList.add("correct");
              points += attempted ? 5 : 10;
              setTimeout(function(){ qi++; showQuestion(); }, 500);
            }else{
              b.classList.add("wrong");
              b.disabled = true;
              attempted = true;
            }
          };
          grid.appendChild(b);
        });
        stage.appendChild(grid);
        setTimeout(function(){ playAudio(q.vocab.audio); }, 150);
      }
      showQuestion();
    }
    root.querySelector(".game-start").onclick = run;
  }

  // ---------- Game 2: Match English <-> Thai ----------
  function initMatchGame(root, epId, vocab, avatarSrc){
    var stage = root.querySelector(".game-stage");

    function run(){
      var pairs = shuffle(vocab);
      var points = 0, maxPoints = pairs.length * 10;
      var matchedCount = 0, firstTryLeft = {};
      pairs.forEach(function(p){ firstTryLeft[p.en] = true; });

      stage.innerHTML = "";
      var head = el("div", "progress-row", "แตะคำอังกฤษ แล้วแตะคำแปลไทยให้ตรงกัน");
      stage.appendChild(head);
      var cols = el("div", "match-cols");
      var leftCol = el("div", "match-col");
      var rightCol = el("div", "match-col");
      cols.appendChild(leftCol); cols.appendChild(rightCol);
      stage.appendChild(cols);

      var leftTiles = shuffle(pairs.map(function(p){return {key:p.en, label:p.en};}));
      var rightTiles = shuffle(pairs.map(function(p){return {key:p.en, label:p.th};}));
      var selectedLeft = null, selectedRight = null;
      var tileEls = {left:{}, right:{}};

      function makeTile(info, side){
        var b = el("button", "match-tile", info.label);
        b.dataset.key = info.key;
        b.onclick = function(){
          if(b.classList.contains("matched")) return;
          if(side === "left"){
            if(selectedLeft) selectedLeft.classList.remove("selected");
            selectedLeft = b; b.classList.add("selected");
          }else{
            if(selectedRight) selectedRight.classList.remove("selected");
            selectedRight = b; b.classList.add("selected");
          }
          tryMatch();
        };
        tileEls[side][info.key] = tileEls[side][info.key] || [];
        tileEls[side][info.key].push(b);
        return b;
      }
      leftTiles.forEach(function(t){ leftCol.appendChild(makeTile(t, "left")); });
      rightTiles.forEach(function(t){ rightCol.appendChild(makeTile(t, "right")); });

      function tryMatch(){
        if(!selectedLeft || !selectedRight) return;
        if(selectedLeft.dataset.key === selectedRight.dataset.key){
          var key = selectedLeft.dataset.key;
          points += firstTryLeft[key] ? 10 : 5;
          selectedLeft.classList.add("matched"); selectedLeft.classList.remove("selected");
          selectedRight.classList.add("matched"); selectedRight.classList.remove("selected");
          selectedLeft.disabled = true; selectedRight.disabled = true;
          matchedCount++;
          selectedLeft = null; selectedRight = null;
          if(matchedCount >= pairs.length){
            setTimeout(function(){
              resultScreen(stage, points, maxPoints, run, avatarSrc);
              MM.recordResult(epId, "match", points, maxPoints);
              updatePointsUI(epId);
            }, 400);
          }
        }else{
          var l = selectedLeft, r = selectedRight;
          firstTryLeft[l.dataset.key] = false;
          l.classList.add("wrong-flash"); r.classList.add("wrong-flash");
          setTimeout(function(){
            l.classList.remove("wrong-flash","selected");
            r.classList.remove("wrong-flash","selected");
          }, 450);
          selectedLeft = null; selectedRight = null;
        }
      }
    }
    root.querySelector(".game-start").onclick = run;
  }

  // ---------- Game 3: Sentence builder ----------
  function initSentenceGame(root, epId, lines, avatarSrc){
    var stage = root.querySelector(".game-stage");

    function run(){
      var questions = shuffle(lines);
      var qi = 0, points = 0, maxPoints = questions.length * 10;

      function showQuestion(){
        if(qi >= questions.length){
          resultScreen(stage, points, maxPoints, run, avatarSrc);
          MM.recordResult(epId, "sentence", points, maxPoints);
          updatePointsUI(epId);
          return;
        }
        var q = questions[qi];
        var words = q.en.replace(/[“”]/g,'"').split(/\s+/).filter(Boolean);
        var target = normalize(q.en);
        var chips = shuffle(words.map(function(w, idx){ return {w:w, id:idx}; }));
        var placed = [];
        var attempted = false;

        stage.innerHTML = "";
        stage.appendChild(el("div", "progress-row", "ประโยคที่ " + (qi+1) + " / " + questions.length));
        stage.appendChild(el("div", "line-row", "<div class=\"text\"><p class=\"th\">" + q.th + "</p></div>"));
        var answerRow = el("div", "chip-row answer");
        var chipRow = el("div", "chip-row");
        stage.appendChild(answerRow);
        stage.appendChild(chipRow);
        var checkBtn = el("button", "btn small", "ตรวจคำตอบ");
        checkBtn.style.marginTop = "10px";
        stage.appendChild(checkBtn);
        var feedback = el("div", "progress-row");
        feedback.style.marginTop = "8px";
        stage.appendChild(feedback);

        function renderAnswer(){
          answerRow.innerHTML = "";
          placed.forEach(function(c){
            var chip = el("button", "word-chip placed", c.w);
            chip.onclick = function(){
              placed = placed.filter(function(x){return x.id !== c.id;});
              renderAnswer(); renderChips();
            };
            answerRow.appendChild(chip);
          });
        }
        function renderChips(){
          chipRow.innerHTML = "";
          chips.forEach(function(c){
            var used = placed.some(function(p){return p.id === c.id;});
            var chip = el("button", "word-chip" + (used ? " used" : ""), c.w);
            chip.disabled = used;
            chip.onclick = function(){
              if(used) return;
              placed.push(c);
              renderAnswer(); renderChips();
            };
            chipRow.appendChild(chip);
          });
        }
        renderAnswer(); renderChips();

        checkBtn.onclick = function(){
          var attemptStr = normalize(placed.map(function(c){return c.w;}).join(" "));
          if(attemptStr === target){
            points += attempted ? 5 : 10;
            feedback.textContent = "ถูกต้อง! 🎉";
            feedback.style.color = "#2e6a45";
            checkBtn.disabled = true;
            setTimeout(function(){ qi++; showQuestion(); }, 700);
          }else{
            attempted = true;
            feedback.textContent = "ยังไม่ถูก ลองสลับคำดูอีกครั้งนะ";
            feedback.style.color = "#e06565";
          }
        };
      }
      showQuestion();
    }
    root.querySelector(".game-start").onclick = run;
  }

  window.MMGames = {
    initListenGame: initListenGame,
    initMatchGame: initMatchGame,
    initSentenceGame: initSentenceGame,
    updatePointsUI: updatePointsUI
  };
})();

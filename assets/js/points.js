// Moral Memo — points & progress (localStorage only, prefix "mm_")
(function(global){
  var KEY = "mm_state_v1";

  function load(){
    try{
      var raw = localStorage.getItem(KEY);
      if(!raw) return {episodes:{}};
      var data = JSON.parse(raw);
      if(!data.episodes) data.episodes = {};
      return data;
    }catch(e){ return {episodes:{}}; }
  }

  function save(state){
    try{ localStorage.setItem(KEY, JSON.stringify(state)); }catch(e){}
  }

  function starsFromPct(pct){
    if(pct >= 0.9) return 3;
    if(pct >= 0.6) return 2;
    return 1;
  }

  // record a game result; only keeps the BEST score/stars per episode+game
  // returns {points, stars, isNewBest, total}
  function recordResult(epId, gameId, points, maxPoints){
    var state = load();
    if(!state.episodes[epId]) state.episodes[epId] = {};
    var prev = state.episodes[epId][gameId];
    var pct = maxPoints > 0 ? (points / maxPoints) : 0;
    var stars = starsFromPct(pct);
    var isNewBest = !prev || points > prev.points;
    if(isNewBest){
      state.episodes[epId][gameId] = {points: points, stars: stars, maxPoints: maxPoints};
    }
    state.lastEpisode = epId;
    delete state.resume;
    save(state);
    return {
      points: points,
      stars: stars,
      isNewBest: isNewBest,
      total: totalPoints()
    };
  }

  function totalPoints(){
    var state = load();
    var total = 0;
    Object.keys(state.episodes).forEach(function(ep){
      Object.keys(state.episodes[ep]).forEach(function(g){
        total += state.episodes[ep][g].points || 0;
      });
    });
    return total;
  }

  function episodeSummary(epId, state = load()){
    var ep = state.episodes[epId] || {};
    var games = ["listen", "match", "sentence"];
    var points = 0, starsSum = 0, played = 0;
    games.forEach(function(g){
      if(ep[g]){ points += ep[g].points || 0; starsSum += ep[g].stars || 0; played++; }
    });
    return {points: points, starsSum: starsSum, played: played, maxStars: games.length * 3};
  }

  function resetAll(){
    save({episodes:{}});
  }

  function renderTotalBadge(el){
    if(!el) return;
    el.textContent = "แต้มรวม: " + totalPoints() + " คะแนน";
  }

  global.MM = {
    load: load, save: save,
    recordResult: recordResult,
    totalPoints: totalPoints,
    episodeSummary: episodeSummary,
    resetAll: resetAll,
    renderTotalBadge: renderTotalBadge
  };
})(window);

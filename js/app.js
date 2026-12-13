// Master render, public API for inline onclick handlers, boot. Must load last.
"use strict";

// ---------- Master render ----------
function render(){
  var el = document.getElementById('app');
  var html;
  if(app.screen==='home'){ html = renderHome(); }
  else if(app.screen==='time'){ html = renderTimeStep(); }
  else if(app.screen==='players'){ html = renderPlayersStep(); }
  else if(app.screen==='format'){ html = renderFormatStep(); }
  else if(app.screen==='names'){ html = renderNamesStep(); }
  else if(app.screen==='play'){
    if(!game){ app.screen='home'; html = renderHome(); }
    else { html = game.ended ? renderSummary() : renderPlay(); }
  } else { html = renderHome(); }
  el.innerHTML = html;
}

// ---------- Public API ----------
window.App = {
  home: goHome,
  newGame: newGameFlow,
  openGame: openGame,
  deleteGame: deleteGame,
  wipe: wipeEverything,
  setTime: setTimeBudget,
  setCount: setPlayerCount,
  setCourts: setCourts,
  setCourtsLive: setCourtsLive,
  setFormat: setFormat,
  setRoundLen: setRoundLen,
  setTarget: setTarget,
  back: goBack,
  next: goNext,
  startGame: function(){
    var raw = (document.getElementById('namesArea')||{}).value || '';
    var names = raw.split('\n').map(function(s){ return s.trim(); }).filter(Boolean);
    if(names.length===0){
      names = Array.from({length:app.draft.playerCount}).map(function(_,i){ return 'Player '+(i+1); });
    }
    if(names.length<4){ alert('You need at least 4 players.'); return; }
    startSession(names);
  },
  stepScore: stepScore,
  confirmRound: confirmRound,
  toggleEdit: toggleEditRound,
  editScore: editScore,
  toggleExcluded: toggleRoundExcluded,
  startTimer: startTimer,
  pauseTimer: pauseTimer,
  resetTimer: resetTimer,
  toggle: function(key){ ui[key]=!ui[key]; render(); },
  remove: removePlayer,
  rename: renamePlayer,
  renameGame: renameGame,
  addNew: function(){
    var inp = document.getElementById('newPlayerName');
    var v = inp.value.trim();
    if(v) addPlayer(v);
    inp.value='';
  },
  requestEnd: requestEndGame,
  resolveEnd: resolveEndDecision,
  resume: resumeGame,
  copy: copySummary
};

// ---------- Boot ----------
(function boot(){
  var lsData = loadFromLocalStorage();
  if(lsData && lsData.app && lsData.games){
    applyLoadedData(lsData);
    idbSave(lsData); // mirror into IndexedDB too, in case it was the one that was empty
    render();
    return;
  }
  // localStorage had nothing usable — show a fresh app immediately so the UI
  // isn't stuck blank, then check IndexedDB in the background and swap in
  // its data if it turns out to have something localStorage lost.
  app = freshApp(); games = [];
  render();
  idbLoad(function(idbData){
    if(idbData && idbData.app && idbData.games){
      applyLoadedData(idbData);
      try{ localStorage.setItem(STORAGE_KEY, JSON.stringify(idbData)); }catch(e){}
      render();
    }
  });
})();

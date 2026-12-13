// User actions: navigation, setup wizard, scoring, editing rounds, players, end game.
"use strict";

// ---------- Navigation ----------
function goScreen(s){ app.screen=s; render(); saveAll(); }
function goBack(){
  var idx = SETUP_STEPS.indexOf(app.screen);
  if(idx>0) goScreen(SETUP_STEPS[idx-1]);
  else goScreen('home');
}
function goNext(){
  var idx = SETUP_STEPS.indexOf(app.screen);
  if(idx>=0 && idx<SETUP_STEPS.length-1) goScreen(SETUP_STEPS[idx+1]);
}
function goHome(){
  stopTimerCompletely(); stopClock();
  app.activeGameId=null; game=null; pendingEndDecision=false; editingRoundNum=null;
  goScreen('home');
}
function newGameFlow(){
  app.draft = freshDraft();
  goScreen('time');
}
function openGame(id){
  var g = games.find(function(x){ return x.id===id; });
  if(!g) return;
  app.activeGameId=id;
  game=g;
  editingRoundNum=null;
  if(!g.ended) startClock();
  goScreen('play');
}
function deleteGame(id){
  if(!confirm('Delete this game for good? Round history cannot be recovered.')) return;
  games = games.filter(function(g){ return g.id!==id; });
  if(app.activeGameId===id){
    stopTimerCompletely(); stopClock();
    app.activeGameId=null; game=null;
  }
  render(); saveAll();
}
function wipeEverything(){
  if(!confirm('Delete absolutely all games and history on this device?')) return;
  wipeAll();
  stopTimerCompletely(); stopClock();
  app = freshApp(); games=[]; game=null; pendingEndDecision=false; editingRoundNum=null;
  render();
}

// ---------- Wizard setters ----------
function setTimeBudget(min){ app.draft.timeBudgetMin=min; render(); saveAll(); }
function setPlayerCount(n){ app.draft.playerCount=Math.max(4,n); render(); saveAll(); }
function setCourts(n){ app.draft.courts=Math.max(1,n||1); render(); saveAll(); }
function setFormat(fmt){
  app.draft.format=fmt;
  var rec = recommend(app.draft.timeBudgetMin, app.draft.playerCount, app.draft.courts);
  if(fmt==='time' && !app.draft._roundLenSet) app.draft.roundLengthMin = rec.roundLen;
  if(fmt==='points' && !app.draft._targetSet) app.draft.pointsTarget = rec.target;
  render(); saveAll();
}
function setRoundLen(v){ app.draft.roundLengthMin=v; app.draft._roundLenSet=true; render(); saveAll(); }
function setTarget(v){ app.draft.pointsTarget=v; app.draft._targetSet=true; render(); saveAll(); }

function startSession(names){
  var id = app.nextGameId++;
  var newGame = {
    id:id,
    name:'Game '+id,
    createdAt: Date.now(),
    config:{
      timeBudgetMin:app.draft.timeBudgetMin, playerCount:app.draft.playerCount, courts:app.draft.courts||1,
      format:app.draft.format, pointsTarget:app.draft.pointsTarget, roundLengthMin:app.draft.roundLengthMin
    },
    players: names.map(function(n, i){
      return { id:i+1, name:n, played:0, lastPlayedRound:-1 };
    }),
    rounds: [],
    nextId: names.length+1,
    sessionStartedAt: Date.now(),
    ended:false
  };
  games.push(newGame);
  game = newGame;
  app.activeGameId = id;
  generateNextRound();
  goScreen('play');
  startClock();
}

// ---------- Live (current open round) scoring ----------
function stepScore(mi, team, delta){
  var round = currentOpenRound();
  if(!round || !round.matches[mi]) return;
  var r = round.matches[mi];
  var key = team==='A'?'scoreA':'scoreB';
  var other = team==='A'?r.scoreB:r.scoreA;
  var val = r[key]+delta;
  if(val<0) val=0;
  if(game.config.format==='points'){
    var target = game.config.pointsTarget;
    if(val>target) val=target;
    if(delta>0 && other>=target) return;
  }
  r[key]=val;
  render(); saveAll();
}

function matchDone(m){
  return m.scoreA>=game.config.pointsTarget || m.scoreB>=game.config.pointsTarget;
}
function canConfirm(r){
  if(game.config.format==='points') return r.matches.every(matchDone);
  return true;
}

function confirmRound(){
  var r = currentOpenRound();
  if(!r || !canConfirm(r)) return;
  r.finished = true;
  generateNextRound();
  render(); saveAll();
}

// ---------- Editing an already-finished round ----------
function toggleEditRound(num){
  editingRoundNum = (editingRoundNum===num) ? null : num;
  render();
}
function editScore(num, mi, team, delta){
  var round = roundByNum(num);
  if(!round || !round.matches[mi]) return;
  var r = round.matches[mi];
  var key = team==='A'?'scoreA':'scoreB';
  var val = r[key]+delta;
  if(val<0) val=0;
  if(game.config.format==='points' && val>game.config.pointsTarget) val=game.config.pointsTarget;
  r[key]=val;
  render(); saveAll();
}
function toggleRoundExcluded(num){
  var r = roundByNum(num);
  if(!r) return;
  r.excluded = !r.excluded;
  render(); saveAll();
}

function addPlayer(name){
  game.players.push({id:game.nextId++, name:name, played:0, lastPlayedRound:-1});
  render(); saveAll();
}
function removePlayer(id){
  var open = currentOpenRound();
  if(open && roundPlayers(open).indexOf(id)>=0){
    alert('This player is currently on court — remove them after this round.');
    return;
  }
  game.players = game.players.filter(function(p){ return p.id!==id; });
  render(); saveAll();
}
function renamePlayer(id, name){
  var p = playerById(id);
  if(p) p.name = name || p.name;
  saveAll();
}
function setCourtsLive(n){
  game.config.courts = Math.max(1,n||1);
  render(); saveAll();
}
function renameGame(name){
  if(name && name.trim()) game.name = name.trim();
  saveAll();
}

// ---------- End game ----------
function requestEndGame(){
  var open = currentOpenRound();
  if(open){ pendingEndDecision = true; render(); }
  else { finalizeEnd(); }
}
function resolveEndDecision(include){
  var open = currentOpenRound();
  if(open){
    open.finished = true;
    open.excluded = !include;
  }
  pendingEndDecision=false;
  finalizeEnd();
}
function finalizeEnd(){
  game.ended = true;
  stopTimerCompletely();
  stopClock();
  render(); saveAll();
}
function resumeGame(){
  game.ended = false;
  startClock();
  render(); saveAll();
}

function copySummary(){
  var text = buildSummaryText();
  var ta = document.getElementById('summaryText');
  if(ta){
    ta.select(); ta.setSelectionRange(0,999999);
    try{ document.execCommand('copy'); flashCopied(); return; }catch(e){}
  }
  if(navigator.clipboard && navigator.clipboard.writeText){
    navigator.clipboard.writeText(text).then(flashCopied).catch(function(){ alert(text); });
  } else {
    alert(text);
  }
}
function flashCopied(){
  var btn = document.getElementById('copyBtn');
  if(btn){ var old=btn.textContent; btn.textContent='Copied ✓'; setTimeout(function(){ btn.textContent=old; },1500); }
}

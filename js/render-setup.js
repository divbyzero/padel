// Views: home screen and setup wizard steps.
"use strict";

// ---------- Render: home ----------
function gameMeta(g){
  var savedGame = game, savedRounds; // temporarily point `game` at g to reuse deriveStats/sortedStandings
  var prevGame = game;
  game = g;
  var rows = sortedStandings();
  game = prevGame;
  if(g.ended){
    var champ = rows.length ? rows[0].p.name : '—';
    return 'Finished · '+g.players.length+' players · champion: '+champ;
  }
  return 'Live · '+g.players.length+' players · round '+Math.max(1,g.rounds.length);
}

function renderHome(){
  var sorted = games.slice().sort(function(a,b){ return b.createdAt-a.createdAt; });
  var list = sorted.length ? sorted.map(function(g){
    return '<div class="game-row">'+
      '<div class="game-main" onclick="App.openGame('+g.id+')">'+
        '<div class="game-name">'+esc(g.name)+'</div>'+
        '<div class="game-meta">'+esc(gameMeta(g))+' · '+fmtDate(g.createdAt)+'</div>'+
      '</div>'+
      '<span class="status-pill '+(g.ended?'status-done':'status-live')+'">'+(g.ended?'Finished':'Live')+'</span>'+
      '<button class="del-btn" onclick="App.deleteGame('+g.id+')">×</button>'+
    '</div>';
  }).join('') : '<div class="empty-state">No games yet</div>';

  return '<div class="top"><h1>Padel — Game Planner</h1></div>'+
    '<button class="btn btn-primary" onclick="App.newGame()" style="margin-bottom:18px;">+ New Game</button>'+
    '<div class="card"><div class="section-head"><h2>My Games</h2></div>'+list+'</div>'+
    (games.length ? '<button class="btn btn-danger" style="width:100%;" onclick="App.wipe()">Delete everything and start fresh</button>' : '')+
    '<p class="footer-note">Data is stored locally in this browser, on this device.</p>';
}

// ---------- Render: setup steps ----------
function renderStepDots(){
  var idx = SETUP_STEPS.indexOf(app.screen);
  return '<div class="steps">'+SETUP_STEPS.map(function(s,i){
    var cls = i===idx?'active':(i<idx?'done':'');
    return '<div class="d '+cls+'"></div>';
  }).join('')+'</div>';
}
function renderHeader(title){
  return '<div class="top"><button class="back-link" onclick="App.home()">‹ My Games</button>'+renderStepDots()+'</div>'+
    '<h1 style="margin-bottom:18px;">'+title+'</h1>';
}

function renderTimeStep(){
  var presets=[60,90,120,180];
  return renderHeader('How much time do we have')+
    '<div class="info">Next, the app will suggest which match format fits fairly for everyone.</div>'+
    '<div class="card">'+
    '<div class="field"><label>Time available</label>'+
    '<div class="chips">'+presets.map(function(m){
      return '<button class="chip '+(app.draft.timeBudgetMin===m?'active':'')+'" onclick="App.setTime('+m+')">'+(m/60)+' h</button>';
    }).join('')+'</div>'+
    '<label style="margin-top:10px;">Or enter custom minutes</label>'+
    '<input type="number" min="15" step="5" value="'+app.draft.timeBudgetMin+'" onchange="App.setTime(parseInt(this.value||0,10))">'+
    '</div>'+
    '<button class="btn btn-primary" onclick="App.next()">Next</button>'+
    '</div>';
}

function renderPlayersStep(){
  var chips=[4,5,6,7,8,9,10,12,16];
  var courtChips=[1,2,3,4];
  var n=app.draft.playerCount, c=app.draft.courts||1, eff=effectiveCourts(c,n);
  var hint = eff<c
    ? 'With '+n+' players only '+eff+' court'+(eff>1?'s':'')+' can be filled (4 players per court).'
    : (n-eff*4>0
      ? 'Each round '+(eff*4)+' play on '+eff+' court'+(eff>1?'s':'')+', '+(n-eff*4)+' rest — the bench rotates fairly.'
      : 'Each round all '+n+' players are on court.');
  return renderHeader('Players &amp; courts')+
    '<div class="card">'+
    '<div class="field"><label>How many players today</label>'+
    '<div class="chips">'+chips.map(function(n){
      return '<button class="chip '+(app.draft.playerCount===n?'active':'')+'" onclick="App.setCount('+n+')">'+n+'</button>';
    }).join('')+'</div>'+
    '<label style="margin-top:10px;">Or enter a custom number (minimum 4)</label>'+
    '<input type="number" min="4" value="'+app.draft.playerCount+'" onchange="App.setCount(parseInt(this.value||4,10))">'+
    '</div>'+
    '<div class="field"><label>Courts playing at the same time</label>'+
    '<div class="chips">'+courtChips.map(function(k){
      return '<button class="chip '+(c===k?'active':'')+'" onclick="App.setCourts('+k+')">'+k+'</button>';
    }).join('')+'</div>'+
    '<div class="faint">'+hint+'</div>'+
    '</div>'+
    '<div class="btn-row">'+
    '<button class="btn btn-ghost" onclick="App.back()">Back</button>'+
    '<button class="btn btn-primary" onclick="App.next()">Next</button>'+
    '</div></div>';
}

function renderFormatStep(){
  var rec = recommend(app.draft.timeBudgetMin, app.draft.playerCount, app.draft.courts);
  var fmt = app.draft.format;
  var pointsSelected = fmt==='points';
  var timeSelected = fmt==='time';
  var roundLens=[8,10,12,15,20,25];
  var targets=[2,3,4,5];

  return renderHeader('Match format')+
    '<div class="info">'+rec.reason+'</div>'+

    '<div class="fmt-card '+(pointsSelected?'selected':'')+'" onclick="App.setFormat(\'points\')">'+
      '<div class="fh"><h3>Points / games</h3>'+(rec.suggestedFormat==='points'?'<span class="badge">recommended</span>':'')+'</div>'+
      '<ul>'+
        '<li>Lively competitive scoring, always a clear winner</li>'+
        '<li>Match length varies — some players may end up with fewer matches</li>'+
        '<li>Works well with fewer players and plenty of time</li>'+
      '</ul>'+
      (pointsSelected? '<div class="fmt-sub"><label>First to how many games wins</label><div class="chips">'+
        targets.map(function(t){ return '<button class="chip '+(app.draft.pointsTarget===t?'active':'')+'" onclick="event.stopPropagation(); App.setTarget('+t+')">to '+t+'</button>'; }).join('')+
        '</div></div>' : '')+
    '</div>'+

    '<div class="fmt-card '+(timeSelected?'selected':'')+'" onclick="App.setFormat(\'time\')">'+
      '<div class="fh"><h3>Time-based</h3>'+(rec.suggestedFormat==='time'?'<span class="badge">recommended</span>':'')+'</div>'+
      '<ul>'+
        '<li>Each round has a fixed length — the schedule stays predictable</li>'+
        '<li>Everyone is guaranteed equal playing time</li>'+
        '<li>Works well with more players or limited time</li>'+
      '</ul>'+
      (timeSelected? '<div class="fmt-sub"><label>Round length</label><div class="chips">'+
        roundLens.map(function(m){ return '<button class="chip '+(app.draft.roundLengthMin===m?'active':'')+'" onclick="event.stopPropagation(); App.setRoundLen('+m+')">'+m+' min</button>'; }).join('')+
        '</div></div>' : '')+
    '</div>'+

    '<div class="btn-row" style="margin-top:6px;">'+
    '<button class="btn btn-ghost" onclick="App.back()">Back</button>'+
    '<button class="btn btn-primary" '+(fmt?'':'disabled')+' onclick="App.next()">Next</button>'+
    '</div>';
}

function renderNamesStep(){
  return renderHeader('Player names')+
    '<div class="card">'+
    '<div class="field"><label>One per line (optional — otherwise Player 1, 2, 3…). Currently set for '+app.draft.playerCount+'.</label>'+
    '<textarea id="namesArea" placeholder="Alex\nBella\nChris\nDana"></textarea>'+
    '</div>'+
    '<div class="btn-row">'+
    '<button class="btn btn-ghost" onclick="App.back()">Back</button>'+
    '<button class="btn btn-primary" onclick="App.startGame()">Start game</button>'+
    '</div></div>';
}

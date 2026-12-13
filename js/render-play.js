// Views: live play screen, history, players & settings, summary.
"use strict";

// ---------- Render: play ----------
function elapsedText(){
  if(!game.sessionStartedAt) return '';
  var elapsedMin = Math.floor((Date.now()-game.sessionStartedAt)/60000);
  return elapsedMin+' / '+game.config.timeBudgetMin+' min elapsed';
}

function renderHero(){
  var r = currentOpenRound();
  var N = game.players.length;
  if(!r) return '<div class="card"><p class="muted">No round set up yet.</p></div>';
  var sittingCount = r.sitting.length;
  var isPoints = game.config.format==='points';
  var confirmOk = canConfirm(r);
  var multi = r.matches.length>1;
  var target = game.config.pointsTarget;
  var dotsHtml = function(score){
    var out='';
    for(var i=0;i<target;i++) out += '<div class="dot '+(i<score?'filled':'')+'"></div>';
    return out;
  };
  var sideHtml = function(m, mi, team){
    var mine = team==='A'?m.scoreA:m.scoreB, other = team==='A'?m.scoreB:m.scoreA;
    var plusOff = r.finished || (isPoints && (mine>=target || other>=target));
    return '<div class="score-box">'+(isPoints?'<div class="dots">'+dotsHtml(mine)+'</div>':'')+
      '<div class="score-controls">'+
      '<button class="stepper" '+(r.finished||mine<=0?'disabled':'')+' onclick="App.stepScore('+mi+',\''+team+'\',-1)">−</button>'+
      '<div class="score-num">'+mine+'</div>'+
      '<button class="stepper" '+(plusOff?'disabled':'')+' onclick="App.stepScore('+mi+',\''+team+'\',1)">+</button>'+
      '</div></div>';
  };

  var courtsHtml = r.matches.map(function(m, mi){
    return '<div class="court-block">'+
      (multi ? '<div class="court-label">Court '+m.court+(isPoints&&matchDone(m)?' · done':'')+'</div>' : '')+
      '<div class="matchup">'+
        '<div class="team"><div class="names">'+esc(playerName(m.teamA[0]))+' + '+esc(playerName(m.teamA[1]))+'</div></div>'+
        '<div class="net"></div>'+
        '<div class="team"><div class="names">'+esc(playerName(m.teamB[0]))+' + '+esc(playerName(m.teamB[1]))+'</div></div>'+
      '</div>'+
      '<div class="score-row">'+sideHtml(m,mi,'A')+'<div class="spacer"></div>'+sideHtml(m,mi,'B')+'</div>'+
    '</div>';
  }).join('');

  var scoreHtml = '';
  if(!isPoints){
    ensureTimerForRound(r);
    var remainMs = timerRemainingMs();
    var done = remainMs<=0;
    scoreHtml += '<div class="timer-box">'+
      '<div class="timer-num '+(done?'done':'')+'">'+fmtClock(remainMs/1000)+'</div>'+
      '<div class="timer-controls">'+
      (timerState.running
        ? '<button class="btn btn-ghost" onclick="App.pauseTimer()">Pause</button>'
        : '<button class="btn" onclick="App.startTimer()">'+(done?'Restart':'Start')+'</button>')+
      '<button class="btn btn-ghost" onclick="App.resetTimer()">Reset</button>'+
      '</div></div>';
  }

  return '<div class="card">'+
    '<div class="hero-top"><span class="label">Round '+r.num+(r.finished?' · finished':'')+'</span>'+
    '<span class="label">On court '+(N-sittingCount)+' of '+N+'</span></div>'+
    courtsHtml+
    scoreHtml+
    (sittingCount>0 ? '<div class="bench"><span class="faint">Bench:</span>'+
      r.sitting.map(function(id){ return '<span class="tag">'+esc(playerName(id))+'</span>'; }).join('')+
      '</div>' : '')+
    '<div class="confirm-wrap"><button class="btn btn-primary" '+(r.finished||!confirmOk?'disabled':'')+' onclick="App.confirmRound()">'+
      (r.finished?'Round finished':'Confirm score &amp; next round')+'</button></div>'+
  '</div>';
}

function renderStandings(){
  var rows = sortedStandings();
  var topPts = rows.length ? rows[0].pts : 0;
  return '<div class="card"><div class="section-head" onclick="App.toggle(\'standings\')">'+
    '<h2>Standings</h2><span class="chevron '+(ui.standings?'open':'')+'">▸</span></div>'+
    '<div class="collapsible '+(ui.standings?'open':'')+'">'+
    '<table><thead><tr><th class="name-col">Player</th><th>GP</th><th>W</th><th>D</th><th>L</th><th>+/-</th><th>Pts</th></tr></thead><tbody>'+
    rows.map(function(row){
      var p = row.p;
      return '<tr class="'+(row.pts===topPts && topPts>0?'leader':'')+'">'+
        '<td class="name">'+esc(p.name)+(row.live?' <span class="live-dot" title="Currently on court — round not confirmed yet">●</span>':'')+'</td>'+
        '<td>'+row.gp+'</td>'+
        '<td>'+row.wins+'</td>'+
        '<td>'+row.draws+'</td>'+
        '<td>'+row.losses+'</td>'+
        '<td>'+fmtDiff(row.diff)+'</td>'+
        '<td class="pts">'+row.pts+'</td>'+
      '</tr>';
    }).join('')+
    '</tbody></table></div></div>';
}

function renderRoundEditPanel(r){
  var isPoints = game.config.format==='points';
  var target = isPoints ? game.config.pointsTarget : 99;
  var multi = r.matches.length>1;
  return '<div class="edit-panel">'+
    r.matches.map(function(m, mi){
      return '<div class="matchup-mini"'+(mi>0?' style="margin-top:12px;"':'')+'>'+(multi?'Court '+m.court+': ':'')+
        esc(playerName(m.teamA[0]))+' + '+esc(playerName(m.teamA[1]))+' &nbsp;vs&nbsp; '+esc(playerName(m.teamB[0]))+' + '+esc(playerName(m.teamB[1]))+'</div>'+
      '<div class="edit-score-row">'+
        '<div class="edit-score-box">'+
          '<button class="stepper sm" '+(m.scoreA<=0?'disabled':'')+' onclick="App.editScore('+r.num+','+mi+',\'A\',-1)">−</button>'+
          '<div class="score-num sm">'+m.scoreA+'</div>'+
          '<button class="stepper sm" '+(isPoints&&m.scoreA>=target?'disabled':'')+' onclick="App.editScore('+r.num+','+mi+',\'A\',1)">+</button>'+
        '</div>'+
        '<div class="spacer"></div>'+
        '<div class="edit-score-box">'+
          '<button class="stepper sm" '+(m.scoreB<=0?'disabled':'')+' onclick="App.editScore('+r.num+','+mi+',\'B\',-1)">−</button>'+
          '<div class="score-num sm">'+m.scoreB+'</div>'+
          '<button class="stepper sm" '+(isPoints&&m.scoreB>=target?'disabled':'')+' onclick="App.editScore('+r.num+','+mi+',\'B\',1)">+</button>'+
        '</div>'+
      '</div>';
    }).join('')+
    '<label class="edit-toggle"><input type="checkbox" '+(r.excluded?'':'checked')+' onchange="App.toggleExcluded('+r.num+')"> Count this round in standings</label>'+
    '<div class="btn-row" style="margin-top:12px;">'+
    '<button class="btn btn-ghost" style="width:100%;" onclick="App.toggleEdit('+r.num+')">Done</button>'+
    '</div>'+
  '</div>';
}

function renderHistory(){
  if(game.rounds.length===0) return '';
  return '<div class="card"><div class="section-head" onclick="App.toggle(\'history\')">'+
    '<h2>Round history</h2><span class="chevron '+(ui.history?'open':'')+'">▸</span></div>'+
    '<div class="collapsible '+(ui.history?'open':'')+'">'+
    game.rounds.slice().reverse().map(function(r){
      var multi = r.matches.length>1;
      var editBtn = r.finished ? '<button class="hist-edit-btn" onclick="App.toggleEdit('+r.num+')">'+(editingRoundNum===r.num?'Close':'Edit')+'</button>' : '';
      var row = r.matches.map(function(m, mi){
        var scoreHtml = r.finished
          ? '<span class="hist-score '+(r.excluded?'excluded':'')+'">'+m.scoreA+'–'+m.scoreB+'</span>'+(r.excluded&&mi===0?'<span class="hist-tag">excluded</span>':'')
          : '<span class="hist-pending">live</span>';
        return '<div class="hist-item"><span class="hist-num">'+(mi===0?'#'+r.num:'')+'</span>'+
          '<span class="hist-mid">'+(multi?'<span class="faint">C'+m.court+'</span> ':'')+esc(matchLabel(m,'+'))+'</span>'+
          scoreHtml+(mi===0?editBtn:(r.finished?'<span class="hist-edit-btn" style="visibility:hidden;">Edit</span>':''))+'</div>';
      }).join('');
      var panel = (r.finished && editingRoundNum===r.num) ? renderRoundEditPanel(r) : '';
      return '<div class="hist-row-wrap">'+row+panel+'</div>';
    }).join('')+
    '</div></div>';
}

function renderManage(){
  return '<div class="card"><div class="section-head" onclick="App.toggle(\'manage\')">'+
    '<h2>Players &amp; settings</h2><span class="chevron '+(ui.manage?'open':'')+'">▸</span></div>'+
    '<div class="collapsible '+(ui.manage?'open':'')+'">'+
    '<div class="field" style="margin-top:12px;"><label>Game name</label>'+
    '<input type="text" value="'+esc(game.name)+'" onchange="App.renameGame(this.value)"></div>'+
    '<div class="field"><label>Courts (applies from the next round)</label><div class="chips">'+
    [1,2,3,4].map(function(k){
      return '<button class="chip '+((game.config.courts||1)===k?'active':'')+'" onclick="App.setCourtsLive('+k+')">'+k+'</button>';
    }).join('')+'</div></div>'+
    '<div class="plist">'+
    game.players.map(function(p){
      return '<div class="prow"><input type="text" value="'+esc(p.name)+'" onchange="App.rename('+p.id+', this.value)">'+
        '<button class="rm" onclick="App.remove('+p.id+')">×</button></div>';
    }).join('')+
    '</div>'+
    '<div class="btn-row" style="margin-bottom:14px;">'+
    '<input type="text" id="newPlayerName" placeholder="New player\'s name" style="flex:1;">'+
    '<button class="btn" onclick="App.addNew()">Add</button>'+
    '</div>'+
    '<button class="btn btn-danger" onclick="App.deleteGame('+game.id+')">Delete this game</button>'+
    '</div></div>';
}

function renderEndModal(){
  if(!pendingEndDecision) return '';
  var open = currentOpenRound();
  if(!open) return '';
  return '<div class="modal-overlay"><div class="modal">'+
    '<h3>Round '+open.num+' isn\'t finished yet</h3>'+
    '<p>Current score: '+open.matches.map(function(m){ return (open.matches.length>1?'court '+m.court+' ':'')+m.scoreA+'–'+m.scoreB; }).join(', ')+'. Count it in the final standings, or keep it for history only, without affecting W/D/L? You can still edit or flip this later from Round history.</p>'+
    '<div class="btn-row">'+
    '<button class="btn btn-ghost" onclick="App.resolveEnd(false)">Exclude</button>'+
    '<button class="btn btn-primary" onclick="App.resolveEnd(true)">Count as is</button>'+
    '</div></div></div>';
}

function renderPlay(){
  return '<div class="top"><button class="back-link" onclick="App.home()">‹ My Games</button>'+
    '<button class="btn btn-danger btn-sm" onclick="App.requestEnd()">End Game</button></div>'+
    '<div class="hero-top" style="margin-top:-10px; margin-bottom:12px;"><span class="elapsed">'+esc(game.name)+' · '+elapsedText()+'</span><span class="elapsed">Round '+game.rounds.length+'</span></div>'+
    renderHero()+renderStandings()+renderHistory()+renderManage()+
    '<p class="footer-note">Progress is saved in this browser on this device. Made a scoring mistake on an earlier round? Open "Round history" and tap Edit next to it.</p>'+
    renderEndModal();
}

function renderSummary(){
  var rows = sortedStandings();
  var finishedRounds = game.rounds.filter(function(r){ return r.finished && !r.excluded; });
  var champ = rows.length ? rows[0] : null;
  return '<div class="top"><button class="back-link" onclick="App.home()">‹ My Games</button></div>'+
    '<h1 style="margin-bottom:14px;">'+esc(game.name)+' — Results</h1>'+
    '<div class="card summary-hero">'+
    (champ ? '<div class="faint">Top performer</div><div class="big">'+esc(champ.p.name)+'</div><div class="muted">'+champ.pts+' pts · '+champ.wins+' wins from '+champ.gp+' matches</div>' : '<div class="muted">No matches played</div>')+
    '<div class="faint" style="margin-top:10px;">Rounds played: '+finishedRounds.length+'</div>'+
    '</div>'+
    renderStandings()+
    renderHistory()+
    '<div class="card">'+
    '<label>Text to share in chat</label>'+
    '<textarea class="copytext" id="summaryText" readonly>'+esc(buildSummaryText())+'</textarea>'+
    '<div class="btn-row" style="margin-top:10px;">'+
    '<button class="btn" id="copyBtn" onclick="App.copy()">Copy</button>'+
    '</div></div>'+
    '<div class="btn-row">'+
    '<button class="btn btn-ghost" onclick="App.resume()">Resume game</button>'+
    '<button class="btn btn-danger" onclick="App.deleteGame('+game.id+')">Delete game</button>'+
    '</div>'+
    '<div class="btn-row" style="margin-top:10px;">'+
    '<button class="btn btn-primary" onclick="App.newGame()">+ New Game</button>'+
    '</div>';
}

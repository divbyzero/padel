// Derived standings: always recomputed from round scores, never stored.
"use strict";

// ---------- Derived stats (always recomputed from round scores, never stored —
// this means editing any past round's score automatically keeps standings correct) ----------
function deriveStats(){
  var map = {};
  game.players.forEach(function(p){ map[p.id] = {wins:0,draws:0,losses:0,gamesFor:0,gamesAgainst:0}; });
  game.rounds.forEach(function(r){
    if(!r.finished || r.excluded) return;
    r.matches.forEach(function(m){
      var aScore=m.scoreA, bScore=m.scoreB;
      m.teamA.forEach(function(id){ if(map[id]){ map[id].gamesFor+=aScore; map[id].gamesAgainst+=bScore; } });
      m.teamB.forEach(function(id){ if(map[id]){ map[id].gamesFor+=bScore; map[id].gamesAgainst+=aScore; } });
      if(aScore!==bScore){
        var aWon = aScore>bScore;
        (aWon?m.teamA:m.teamB).forEach(function(id){ if(map[id]) map[id].wins++; });
        (aWon?m.teamB:m.teamA).forEach(function(id){ if(map[id]) map[id].losses++; });
      } else {
        matchPlayers(m).forEach(function(id){ if(map[id]) map[id].draws++; });
      }
    });
  });
  return map;
}
function sortedStandings(){
  var map = deriveStats();
  var openR = currentOpenRound();
  var liveIds = {};
  if(openR){ roundPlayers(openR).forEach(function(id){ liveIds[id]=true; }); }
  return game.players.map(function(p){
    var s = map[p.id] || {wins:0,draws:0,losses:0,gamesFor:0,gamesAgainst:0};
    var pts = s.wins*2 + s.draws*1;
    var diff = s.gamesFor-s.gamesAgainst;
    var gp = s.wins+s.draws+s.losses; // confirmed rounds only — always equals W+D+L
    return { p:p, gp:gp, wins:s.wins, draws:s.draws, losses:s.losses, diff:diff, pts:pts, live:!!liveIds[p.id] };
  }).sort(function(x,y){
    if(y.pts!==x.pts) return y.pts-x.pts;
    if(y.diff!==x.diff) return y.diff-x.diff;
    if(y.wins!==x.wins) return y.wins-x.wins;
    return x.gp-y.gp;
  });
}
function buildSummaryText(){
  var rows = sortedStandings();
  var finishedRounds = game.rounds.filter(function(r){ return r.finished && !r.excluded; });
  var lines = [];
  lines.push('Padel results — '+game.name);
  lines.push('Rounds played: '+finishedRounds.length);
  lines.push('');
  lines.push('Standings:');
  rows.forEach(function(row, i){
    lines.push((i+1)+'. '+row.p.name+' — GP: '+row.gp+', W: '+row.wins+', D: '+row.draws+', L: '+row.losses+', +/-: '+fmtDiff(row.diff)+', Pts: '+row.pts);
  });
  lines.push('');
  lines.push('Round by round:');
  game.rounds.forEach(function(r){
    var multi = r.matches.length>1;
    r.matches.forEach(function(m){
      var scoreTxt = r.finished ? (m.scoreA+'-'+m.scoreB+(r.excluded?' (excluded)':'')) : '(in progress)';
      lines.push('Round '+r.num+(multi?' · court '+m.court:'')+': '+matchLabel(m)+' — '+scoreTxt);
    });
  });
  return lines.join('\n');
}

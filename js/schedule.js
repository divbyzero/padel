// Format recommendation and round-robin rotation across courts.
"use strict";

// ---------- Recommendation ----------
function recommend(timeMin, players, courts){
  var desiredGamesPerPlayer = 3;
  var onCourt = 4*effectiveCourts(courts, players);
  var desiredRounds = Math.ceil(players*desiredGamesPerPlayer/onCourt);
  var idealRoundLen = Math.max(8, Math.min(25, Math.floor(timeMin/Math.max(1,desiredRounds))));
  var avgPointsMatchMin = 22;
  var estRoundsPoints = Math.max(1, Math.floor(timeMin/avgPointsMatchMin));
  var avgGamesPerPlayerPoints = (estRoundsPoints*onCourt/players);

  var suggestedFormat, reason;
  if(avgGamesPerPlayerPoints < desiredGamesPerPlayer-0.5 && players>=7){
    suggestedFormat='time';
    reason='With '+players+' players and '+timeMin+' min, "points" format risks running unpredictably — some players could end up with noticeably fewer matches. Timed rounds guarantee a fair, predictable number of games for everyone.';
  } else if(timeMin>=90 && players<=6){
    suggestedFormat='points';
    reason='Fewer players, plenty of time — a "points" format gives a livelier, more competitive score without rushing.';
  } else {
    suggestedFormat='time';
    reason='A fixed round length keeps the schedule inside your '+timeMin+'-minute budget with '+players+' players.';
  }
  var suggestedTarget = timeMin>=150 ? 4 : 3;
  return { suggestedFormat:suggestedFormat, reason:reason, roundLen:idealRoundLen, target:suggestedTarget };
}

// ---------- Scheduling (rotation) ----------
function computeCounts(){
  var partner={}, opp={};
  game.rounds.forEach(function(r){
    r.matches.forEach(function(m){
      var a1=m.teamA[0], a2=m.teamA[1], b1=m.teamB[0], b2=m.teamB[1];
      var pk1=pairKey(a1,a2), pk2=pairKey(b1,b2);
      partner[pk1]=(partner[pk1]||0)+1;
      partner[pk2]=(partner[pk2]||0)+1;
      [[a1,b1],[a1,b2],[a2,b1],[a2,b2]].forEach(function(pair){
        var k=pairKey(pair[0],pair[1]);
        opp[k]=(opp[k]||0)+1;
      });
    });
  });
  return {partner:partner, opp:opp};
}

function currentOpenRound(){
  if(!game || game.rounds.length===0) return null;
  var last = game.rounds[game.rounds.length-1];
  return last.finished ? null : last;
}
function roundByNum(num){
  return game.rounds.find(function(r){ return r.num===num; });
}

// Cost of one 2v2 match: repeated partnerships weigh 10x more than repeated opponents.
function matchCost(a1,a2,b1,b2,partner,opp){
  var c = ((partner[pairKey(a1,a2)]||0)+(partner[pairKey(b1,b2)]||0))*10;
  [[a1,b1],[a1,b2],[a2,b1],[a2,b2]].forEach(function(pr){ c += (opp[pairKey(pr[0],pr[1])]||0); });
  return c;
}

// Split the selected players (4 per court) into matches with minimal total cost.
// Up to 3 courts (12 players) this is an exhaustive search with pruning;
// beyond that, a randomized search (exhaustive would be too slow).
function bestPartition(ids, partner, opp){
  ids = shuffle(ids.slice()); // random tie-breaking
  var best=null, bestScore=Infinity;
  if(ids.length<=12){
    var acc=[];
    (function rec(rest, score){
      if(score>=bestScore) return;
      if(rest.length===0){ bestScore=score; best=acc.slice(); return; }
      var a=rest[0];
      for(var i=1;i<rest.length;i++){
        var b=rest[i];
        var rem1=rest.filter(function(_,k){ return k!==0 && k!==i; });
        for(var j=0;j<rem1.length;j++) for(var k=j+1;k<rem1.length;k++){
          var c=rem1[j], d=rem1[k];
          var rem2=rem1.filter(function(_,x){ return x!==j && x!==k; });
          acc.push({teamA:[a,b], teamB:[c,d]});
          rec(rem2, score+matchCost(a,b,c,d,partner,opp));
          acc.pop();
        }
      }
    })(ids, 0);
    return best;
  }
  for(var t=0;t<500;t++){
    var perm = shuffle(ids.slice()), ms=[], total=0;
    for(var g=0; g<perm.length; g+=4){
      var p=perm.slice(g,g+4);
      var opts=[[[p[0],p[1]],[p[2],p[3]]],[[p[0],p[2]],[p[1],p[3]]],[[p[0],p[3]],[p[1],p[2]]]];
      var bo=null, bc=Infinity;
      opts.forEach(function(o){ var c=matchCost(o[0][0],o[0][1],o[1][0],o[1][1],partner,opp); if(c<bc){ bc=c; bo=o; } });
      ms.push({teamA:bo[0], teamB:bo[1]}); total+=bc;
    }
    if(total<bestScore){ bestScore=total; best=ms; }
  }
  return best;
}

function generateNextRound(){
  var N = game.players.length;
  if(N<4) return;
  var courts = effectiveCourts(game.config.courts, N);
  var roundNum = game.rounds.length+1;
  var counts = computeCounts();

  // Fairness: fewest games played first, then longest wait on the bench.
  var pool = game.players.slice().sort(function(a,b){
    if(a.played!==b.played) return a.played-b.played;
    var waitA = roundNum-(a.lastPlayedRound<0?0:a.lastPlayedRound);
    var waitB = roundNum-(b.lastPlayedRound<0?0:b.lastPlayedRound);
    if(waitA!==waitB) return waitB-waitA;
    return Math.random()-0.5;
  });

  var playing = pool.slice(0, courts*4);
  var sitting = pool.slice(courts*4).map(function(p){ return p.id; });
  var matches = bestPartition(playing.map(function(p){ return p.id; }), counts.partner, counts.opp)
    .map(function(m, i){ return { court:i+1, teamA:m.teamA, teamB:m.teamB, scoreA:0, scoreB:0 }; });
  playing.forEach(function(p){ p.played++; p.lastPlayedRound=roundNum; });

  game.rounds.push({ num:roundNum, matches:matches, sitting:sitting, finished:false, excluded:false });
}

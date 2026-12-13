// Formatting/escaping helpers and small shared utilities.
"use strict";

// ---------- Utilities ----------
function esc(s){ return String(s).replace(/[&<>"']/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
function pairKey(a,b){ return a<b ? a+'_'+b : b+'_'+a; }
function playerById(id){ return game.players.find(function(p){ return p.id===id; }); }
function playerName(id){ var p=playerById(id); return p ? p.name : '?'; }
function fmtClock(sec){
  sec = Math.max(0, Math.ceil(sec));
  var m = Math.floor(sec/60), s = sec%60;
  return (m<10?'0':'')+m+':'+(s<10?'0':'')+s;
}
function fmtDate(ts){
  var d = new Date(ts);
  return d.toLocaleDateString('en-GB',{day:'numeric',month:'short'})+', '+d.toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'});
}
function fmtDiff(n){ return n>0 ? ('+'+n) : String(n); }
function matchPlayers(m){ return m.teamA.concat(m.teamB); }
function matchLabel(m, sep){
  sep = sep || ' + ';
  return playerName(m.teamA[0])+sep+playerName(m.teamA[1])+' vs '+playerName(m.teamB[0])+sep+playerName(m.teamB[1]);
}
function roundPlayers(r){ var out=[]; r.matches.forEach(function(m){ out=out.concat(matchPlayers(m)); }); return out; }
function shuffle(arr){
  for(var i=arr.length-1;i>0;i--){ var j=Math.floor(Math.random()*(i+1)); var t=arr[i]; arr[i]=arr[j]; arr[j]=t; }
  return arr;
}
// How many courts can actually be used this round (each court needs 4 players).
function effectiveCourts(courts, players){ return Math.max(1, Math.min(courts||1, Math.floor(players/4))); }

function beep(){
  try{
    var Ctx = window.AudioContext || window.webkitAudioContext;
    var ctx = new Ctx();
    [0,0.25].forEach(function(t){
      var o = ctx.createOscillator(), g = ctx.createGain();
      o.type='sine'; o.frequency.value=880;
      g.gain.setValueAtTime(0.001, ctx.currentTime+t);
      g.gain.exponentialRampToValueAtTime(0.3, ctx.currentTime+t+0.02);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime+t+0.2);
      o.connect(g); g.connect(ctx.destination);
      o.start(ctx.currentTime+t); o.stop(ctx.currentTime+t+0.22);
    });
  }catch(e){}
}

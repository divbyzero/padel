// Per-round countdown, timestamp-based (survives locked/throttled tabs).
"use strict";

// ---------- Timer (timestamp-based so it survives a locked screen / throttled tab) ----------
function ensureTimerForRound(round){
  if(!timerState || timerState.roundNum!==round.num){
    clearTimerInterval();
    timerState = {
      roundNum: round.num,
      durationMs: game.config.roundLengthMin*60000,
      running:false,
      startAt:null,
      accumulatedMs:0,
      beeped:false,
      intervalId:null
    };
  }
}
function timerRemainingMs(){
  if(!timerState) return 0;
  var used = timerState.accumulatedMs + (timerState.running ? (Date.now()-timerState.startAt) : 0);
  return Math.max(0, timerState.durationMs-used);
}
function clearTimerInterval(){
  if(timerState && timerState.intervalId){ clearInterval(timerState.intervalId); timerState.intervalId=null; }
}
function stopTimerCompletely(){ clearTimerInterval(); timerState=null; }
function startTimer(){
  if(!timerState || timerState.running) return;
  timerState.running=true;
  timerState.startAt=Date.now();
  timerState.beeped=false;
  if(!timerState.intervalId) timerState.intervalId=setInterval(tickTimer,1000);
  render();
}
function pauseTimer(){
  if(timerState && timerState.running){
    timerState.accumulatedMs += Date.now()-timerState.startAt;
    timerState.running=false;
    timerState.startAt=null;
  }
  clearTimerInterval();
  render();
}
function resetTimer(){
  if(!timerState) return;
  clearTimerInterval();
  timerState.accumulatedMs=0;
  timerState.running=false;
  timerState.startAt=null;
  timerState.beeped=false;
  render();
}
function tickTimer(){
  if(!timerState) return;
  if(timerRemainingMs()<=0 && timerState.running){
    timerState.accumulatedMs = timerState.durationMs;
    timerState.running=false;
    timerState.startAt=null;
    clearTimerInterval();
    if(!timerState.beeped){ beep(); timerState.beeped=true; }
  }
  render();
}

function startClock(){
  if(clockInterval) clearInterval(clockInterval);
  clockInterval = setInterval(function(){ if(app.screen==='play' && game && !game.ended) render(); }, 30000);
}
function stopClock(){ if(clockInterval){ clearInterval(clockInterval); clockInterval=null; } }

// When the tab/screen comes back from being hidden or locked, timers may have been
// throttled by the OS — force an immediate recompute from real timestamps.
document.addEventListener('visibilitychange', function(){
  if(!document.hidden && app) render();
});
window.addEventListener('pageshow', function(){ if(app) render(); });
window.addEventListener('focus', function(){ if(app) render(); });

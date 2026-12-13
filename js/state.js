// Global state + persistence (localStorage + IndexedDB).
"use strict";

var STORAGE_KEY = 'paddle-planner-v4';
var SETUP_STEPS = ['time','players','format','names'];

var app = null;
var games = [];
var game = null;

var ui = { standings:true, history:false, manage:false };
var editingRoundNum = null;      // which finished round's score panel is open
var timerState = null;           // {roundNum, durationMs, running, startAt, accumulatedMs, beeped, intervalId}
var clockInterval = null;
var pendingEndDecision = false;

// ---------- Persistence ----------
// We keep two independent copies of the data: localStorage (fast, synchronous)
// and IndexedDB (a separate storage bucket that Safari is less aggressive about
// clearing). If one gets wiped by the browser, the other can heal it back.
var IDB_NAME = 'paddle-planner-db', IDB_STORE = 'kv', IDB_KEY = 'state';
function idbOpen(cb){
  try{
    if(!window.indexedDB){ cb(new Error('no idb')); return; }
    var req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = function(e){ e.target.result.createObjectStore(IDB_STORE); };
    req.onsuccess = function(e){ cb(null, e.target.result); };
    req.onerror = function(){ cb(new Error('idb open failed')); };
  }catch(e){ cb(e); }
}
function idbSave(payload){
  idbOpen(function(err, db){
    if(err) return;
    try{
      var tx = db.transaction(IDB_STORE,'readwrite');
      tx.objectStore(IDB_STORE).put(payload, IDB_KEY);
    }catch(e){}
  });
}
function idbLoad(cb){
  idbOpen(function(err, db){
    if(err){ cb(null); return; }
    try{
      var tx = db.transaction(IDB_STORE,'readonly');
      var req = tx.objectStore(IDB_STORE).get(IDB_KEY);
      req.onsuccess = function(){ cb(req.result || null); };
      req.onerror = function(){ cb(null); };
    }catch(e){ cb(null); }
  });
}

function saveAll(){
  var payload = { app: app, games: games };
  try{ localStorage.setItem(STORAGE_KEY, JSON.stringify(payload)); }catch(e){}
  idbSave(payload);
}
function loadFromLocalStorage(){
  try{
    var raw = localStorage.getItem(STORAGE_KEY);
    if(raw) return JSON.parse(raw);
  }catch(e){}
  return null;
}
function wipeAll(){
  try{ localStorage.removeItem(STORAGE_KEY); }catch(e){}
  idbOpen(function(err, db){
    if(err) return;
    try{ db.transaction(IDB_STORE,'readwrite').objectStore(IDB_STORE).delete(IDB_KEY); }catch(e){}
  });
}

function freshApp(){
  return { screen:'home', activeGameId:null, nextGameId:1, draft: freshDraft() };
}
function freshDraft(){
  return { timeBudgetMin:120, playerCount:8, courts:1, format:null, pointsTarget:3, roundLengthMin:12 };
}

function applyLoadedData(data){
  app = data.app;
  games = data.games;
  // Migrate games saved before multi-court support (one match per round, scores on the round).
  games.forEach(function(g){
    if(!g.config.courts) g.config.courts = 1;
    g.rounds.forEach(function(r){
      if(!r.matches){
        r.matches = [{ court:1, teamA:r.teamA, teamB:r.teamB, scoreA:r.scoreA||0, scoreB:r.scoreB||0 }];
        delete r.teamA; delete r.teamB; delete r.scoreA; delete r.scoreB;
      }
    });
  });
  if(app.draft && !app.draft.courts) app.draft.courts = 1;
  if(app.activeGameId!=null){
    game = games.find(function(g){ return g.id===app.activeGameId; }) || null;
    if(!game){ app.activeGameId=null; app.screen='home'; }
  }
  if(app.screen==='play' && game && !game.ended) startClock();
}

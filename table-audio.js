(() => {
 const prefs = JSON.parse(localStorage.getItem('tableSoundPrefs') || '{}');
 const toggle = document.querySelector('#soundToggle');
 if (!toggle) return;
 let muted = prefs.muted === true || prefs.track === 'off';
 let ctx, phase = 'lobby', meld = false, island = '', request = 0, atTable = false, unlocked = false;
 const musicEl = new Audio();
 musicEl.loop = true;
 musicEl.preload = 'auto';
 musicEl.volume = 0.22;
 musicEl.playsInline = true;
 musicEl.setAttribute('playsinline', '');
 musicEl.setAttribute('webkit-playsinline', '');
 musicEl.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;opacity:0;pointer-events:none';
 document.body.appendChild(musicEl);
 if (navigator.audioSession) navigator.audioSession.type = 'playback';
 if (!muted) {
  musicEl.src = '/audio/login.m4a';
  musicEl.dataset.key = 'login';
 }
 const cache = new Map();
 function buffer(key) {
  if (!cache.has(key)) cache.set(key, fetch('/audio/' + key + '.wav').then(response => {
   if (!response.ok) throw Error();
   return response.arrayBuffer();
  }).then(bytes => ctx.decodeAudioData(bytes)).catch(error => {
   cache.delete(key);
   throw error;
  }));
  return cache.get(key);
 }
 function play(bytes, repeat, volume) {
  const source = ctx.createBufferSource();
  const gain = ctx.createGain();
  source.buffer = bytes;
  source.loop = repeat;
  gain.gain.value = volume;
  source.connect(gain).connect(ctx.destination);
  source.onended = () => { source.disconnect(); gain.disconnect(); };
  source.start();
  return source;
 }
 function paintToggle() {
  toggle.textContent = muted ? '静音' : '声音';
  toggle.setAttribute('aria-pressed', muted ? 'false' : 'true');
 }
 function track() {
  if (muted) return 'off';
  if (!atTable) return 'login';
  if (['lobby', 'ended', 'finished'].includes(phase)) return 'lobby';
  if (island === 'volcano') return 'volcano';
  if (island === 'lie') return 'lie';
  if (island === 'night') return 'night';
  if (island === 'swap') return 'swap';
  if (phase === 'vote' && !meld) return 'showdown';
  return 'plain';
 }
 function music() {
  const key = track();
  if (!unlocked || document.hidden || key === 'off') {
   musicEl.pause();
   return;
  }
  const file = '/audio/' + key + (key === 'showdown' ? '.wav' : '.m4a');
  if (musicEl.dataset.key !== key) {
   musicEl.src = file;
   musicEl.dataset.key = key;
  }
  const started = musicEl.play();
  if (started) started.catch(() => {});
 }
 musicEl.addEventListener('canplay', () => {
  if (unlocked && !muted && musicEl.paused) musicEl.play().catch(() => {});
 });
 async function effect(key) {
  if (muted || !ctx || ctx.state !== 'running' || document.hidden) return;
  try {
   const bytes = await buffer(key);
   if (!document.hidden && !muted) play(bytes, false, 0.45);
  } catch {}
 }
 function tryAuto() {
  if (muted || document.hidden) return;
  unlocked = true;
  if (navigator.audioSession) navigator.audioSession.type = 'playback';
  const started = musicEl.play();
  if (started) started.catch(() => { unlocked = false; });
 }
 tryAuto();
 window.addEventListener('pageshow', tryAuto);
 let holdToggle = false;
 function gesture(event) {
  if (!unlocked && event.target?.closest?.('#soundToggle')) holdToggle = true;
  unlocked = true;
  if (navigator.audioSession) navigator.audioSession.type = 'playback';
  music();
  try {
   ctx ??= new (window.AudioContext || window.webkitAudioContext)();
   if (ctx.state !== 'running') ctx.resume().catch(() => {});
  } catch {}
 }
 document.addEventListener('pointerdown', gesture, {capture: true, passive: true});
 document.addEventListener('touchend', gesture, {capture: true, passive: true});
 document.addEventListener('keydown', gesture);
 document.addEventListener('visibilitychange', () => {
  if (document.hidden || !ctx) { music(); return; }
  if (ctx.state !== 'running') ctx.resume().then(music).catch(() => {});
  else music();
 });
 function save() {
  localStorage.setItem('tableSoundPrefs', JSON.stringify({muted}));
  paintToggle();
  music();
 }
 toggle.onclick = () => {
  if (holdToggle) {
   holdToggle = false;
   muted = false;
   save();
   return;
  }
  muted = !muted;
  save();
 };
 paintToggle();
 function transition(old, next) {
  atTable = true;
  phase = next.phase || 'lobby';
  island = next.island || '';
  meld = phase === 'vote' && !!next.meld;
  music();
  if (!old) { effect('join'); return; }
  if (old.round !== next.round) { effect('deal'); return; }
  if ((old.people?.length || 0) < (next.people?.length || 0)) { effect('join'); return; }
  if (old.stage === next.stage) {
   if (next.people?.some((person, index) => person.ready && !old.people?.[index]?.ready)) effect('ready');
   return;
  }
  if (next.phase === 'vote') { if (!next.meld) effect('propose'); }
  else if (old.phase === 'vote' && next.phase === 'take') effect('reject');
  else if (next.phase === 'discard') effect('reject');
  else if (['ended', 'finished'].includes(next.phase)) effect(next.result === '流局' ? 'discard' : 'win');
  else if (next.phase === 'compose') effect(next.remaining < old.remaining ? 'draw' : 'claim');
  else if (next.phase === 'take') effect('discard');
 }
 window.tableAudio = {effect, transition, gate() {
  atTable = false;
  phase = 'lobby';
  island = '';
  music();
 }};
})();

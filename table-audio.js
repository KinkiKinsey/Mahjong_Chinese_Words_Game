(() => {
 const prefs = JSON.parse(localStorage.getItem('tableSoundPrefs') || '{}');
 const musicBtn = document.querySelector('#soundToggle');
 const fxBtn = document.querySelector('#fxToggle');
 if (!musicBtn || !fxBtn) return;
 let musicMuted = prefs.musicMuted === true || prefs.muted === true;
 let fxMuted = prefs.fxMuted === true;
 let ctx, phase = 'lobby', meld = false, island = '', request = 0, atTable = false, unlocked = false, narrating = false, heard = false;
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
 if (!musicMuted) {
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
  musicBtn.textContent = musicMuted ? '背景关' : '背景';
  musicBtn.setAttribute('aria-pressed', musicMuted ? 'false' : 'true');
  fxBtn.textContent = fxMuted ? '按键关' : '按键';
  fxBtn.setAttribute('aria-pressed', fxMuted ? 'false' : 'true');
 }
 function track() {
  if (musicMuted) return 'off';
  if (narrating) return 'volcano';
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
 musicEl.addEventListener('playing', () => { heard = true; });
 musicEl.addEventListener('canplay', () => {
  if (unlocked && !musicMuted && musicEl.paused) musicEl.play().then(() => { heard = true; }).catch(() => {});
 });
 let fade = 0;
 function fadeTo(target, done) {
  cancelAnimationFrame(fade);
  const step = () => {
   const now = musicEl.volume;
   if (Math.abs(target - now) < 0.02) {
    musicEl.volume = target;
    done?.();
    return;
   }
   musicEl.volume = Math.max(0, Math.min(0.22, now + Math.sign(target - now) * 0.015));
   fade = requestAnimationFrame(step);
  };
  fade = requestAnimationFrame(step);
 }
 function narrate(on) {
  if (navigator.audioSession) navigator.audioSession.type = 'playback';
  unlocked = true;
  if (on) {
   narrating = true;
   musicEl.volume = 0;
   music();
   const started = musicEl.play();
   if (started) started.then(() => { heard = true; }).catch(() => {});
   fadeTo(musicMuted ? 0 : 0.22);
   return;
  }
  fadeTo(0, () => {
   narrating = false;
   musicEl.volume = 0.22;
   music();
  });
 }
 async function effect(key) {
  if (fxMuted || !ctx || ctx.state !== 'running' || document.hidden || !key) return;
  try {
   const bytes = await buffer(key);
   if (!document.hidden && !fxMuted) play(bytes, false, 0.45);
  } catch {}
 }
 function voice(id) {
  if (fxMuted || !id) return;
  const audio = new Audio('/audio/lines/' + id + '.m4a');
  audio.volume = 1;
  audio.play().catch(() => {});
 }
 function tryAuto() {
  if (musicMuted || document.hidden || !musicEl.src) return;
  if (navigator.audioSession) navigator.audioSession.type = 'playback';
  const started = musicEl.play();
  if (started) started.then(() => { unlocked = true; heard = true; }).catch(() => {});
 }
 tryAuto();
 window.addEventListener('pageshow', tryAuto);
 function gesture(event) {
  if (event.target?.closest?.('#soundToggle, #fxToggle, #create, #solo, #storyNext, #storySkip')) return;
  unlocked = true;
  if (navigator.audioSession) navigator.audioSession.type = 'playback';
  if (!musicMuted) music();
  if (fxMuted) return;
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
  localStorage.setItem('tableSoundPrefs', JSON.stringify({musicMuted, fxMuted}));
  paintToggle();
  music();
 }
 musicBtn.onclick = () => {
  musicMuted = !musicMuted;
  unlocked = true;
  save();
 };
 fxBtn.onclick = () => {
  fxMuted = !fxMuted;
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
 window.tableAudio = {effect, voice, transition, narrate, gate() {
  atTable = false;
  phase = 'lobby';
  island = '';
  music();
 }};
})();

(() => {
 const tracks = ['lantern', 'teahouse', 'showdown'];
 const prefs = JSON.parse(localStorage.getItem('tableSoundPrefs') || '{}');
 const picker = document.querySelector('#musicPick');
 const fx = document.querySelector('#tileSounds');
 if (!picker || !fx) return;
 picker.value = ['auto', 'off', ...tracks].includes(prefs.track) ? prefs.track : 'auto';
 fx.checked = prefs.fx !== false;
 let ctx, loop, active = '', desired = '', phase = 'lobby', meld = false, request = 0;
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
 function track() {
  if (picker.value !== 'auto') return picker.value;
  if (phase === 'lobby') return 'lantern';
  if (phase === 'vote' && !meld) return 'showdown';
  return 'teahouse';
 }
 async function music() {
  const key = track();
  if (!ctx || ctx.state !== 'running' || document.hidden || key === 'off') {
   request++;
   desired = '';
   loop?.stop();
   loop = null;
   active = '';
   return;
  }
  if (key === active || key === desired) {
   if (key === active && desired !== key) { request++; desired = key; }
   return;
  }
  desired = key;
  const turn = ++request;
  try {
   const bytes = await buffer(key);
   if (turn !== request) return;
   loop?.stop();
   loop = play(bytes, true, 0.19);
   active = key;
  } catch {
   if (turn === request) desired = '';
  }
 }
 async function effect(key) {
  if (!ctx || ctx.state !== 'running' || !fx.checked || document.hidden) return;
  try {
   const bytes = await buffer(key);
   if (!document.hidden && fx.checked) play(bytes, false, 0.45);
  } catch {}
 }
 function gesture() {
  try {
   ctx ??= new (window.AudioContext || window.webkitAudioContext)();
   if (ctx.state !== 'running') ctx.resume().then(music).catch(() => {});
   else music();
  } catch {}
 }
 document.addEventListener('pointerdown', gesture, {passive: true});
 document.addEventListener('keydown', gesture);
 document.addEventListener('visibilitychange', () => {
  if (document.hidden || !ctx) { music(); return; }
  if (ctx.state !== 'running') ctx.resume().then(music).catch(() => {});
  else music();
 });
 function save() {
  localStorage.setItem('tableSoundPrefs', JSON.stringify({track: picker.value, fx: fx.checked}));
  music();
 }
 picker.onchange = fx.onchange = save;
 function transition(old, next) {
  phase = next.phase || 'lobby';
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
 window.tableAudio = {effect, transition};
})();

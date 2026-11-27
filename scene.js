// Paint only confirmed changes. The visual layer owns no turn or score state.
export function transition(previous, next) {
  if (!previous || previous.code !== next.code || previous.match !== next.match ||
      previous.round !== next.round || previous.island !== next.island) return '';
  if (next.island === 'volcano' && next.ashes > previous.ashes && next.burn) return 'ember';
  if (next.island === 'lie' && next.phase === 'discard' && previous.phase === 'doubt') return 'reveal';
  if (next.island === 'swap' && next.phase === 'take' &&
      ['cover', 'aim'].includes(previous.phase) && next.notice !== previous.notice) return 'trade';
  if (next.river.length > previous.river.length) return 'land';
  return '';
}

export function updateScene(previous, next) {
  const app = document.getElementById('app');
  if (!app) return;
  app.dataset.scene = next.phase === 'lobby' || next.phase === 'finished' ? 'stage' : (next.island || 'plain');
  const river = document.getElementById('flatRiver');
  const kind = transition(previous, next);
  if (!kind || !next.island || !river || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const effects = {
    land: [{transform: 'translateY(-18px)', opacity: .2}, {transform: 'translateY(0)', opacity: 1}],
    ember: [{boxShadow: 'inset 0 -8px #ffc174'}, {boxShadow: 'inset 0 0 transparent'}],
    reveal: [{transform: 'scaleX(.94)'}, {transform: 'scaleX(1)'}],
    trade: [{transform: 'translateX(-8px)'}, {transform: 'translateX(3px)'}, {transform: 'none'}]
  };
  river.getAnimations().forEach(animation => animation.cancel());
  river.animate(effects[kind], {duration: kind === 'land' ? 150 : 260, easing: 'ease-out'});
}

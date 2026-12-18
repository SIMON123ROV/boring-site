// Sound made for this site: a low room tone under the fleet, and the jump. Starts only after Enter is pressed.
(function () {
  const J = window.JUMP_SOUND, H = window.HUM_SOUND, $ = id => document.getElementById(id);
  const ok = () => !(window.__boringSound && window.__boringSound.muted) && !matchMedia('(prefers-reduced-motion: reduce)').matches;
  let hum = null;
  const startHum = () => {if (hum || !H || !ok()) return; hum = new Audio('data:audio/mpeg;base64,' + H); hum.loop = true; hum.volume = .22; hum.play().catch(() => {hum = null})};
  $('enter') && $('enter').addEventListener('click', startHum);
  window.__jumpSound = at => {if (!J || !ok()) return; startHum(); const a = new Audio('data:audio/mpeg;base64,' + J); a.volume = .55; if (at) a.currentTime = at; a.play().catch(() => {})};
  document.addEventListener('visibilitychange', () => {if (hum) document.hidden ? hum.pause() : hum.play().catch(() => {})});
})();

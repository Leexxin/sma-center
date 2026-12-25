/* Local visual preferences only; never reads cookies or calls a backend. */
(() => {
  const root = document.documentElement;
  const themeKey = 'sma-center:christmas:enabled';
  const motionKey = 'sma-center:christmas:motion';
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const read = (key) => { try { return localStorage.getItem(key) !== 'off'; } catch { return true; } };
  const save = (key, value) => { try { localStorage.setItem(key, value ? 'on' : 'off'); } catch { /* Storage may be disabled. */ } };
  let enabled = read(themeKey), motion = read(motionKey);
  function render() {
    root.dataset.christmas = enabled ? 'on' : 'off';
    root.dataset.christmasMotion = motion && !reduced.matches ? 'on' : 'off';
    root.dataset.christmasPaused = document.hidden ? 'true' : 'false';
    document.querySelectorAll('[data-holiday-theme]').forEach(button => {
      button.setAttribute('aria-pressed', String(enabled));
      button.innerHTML = `<span aria-hidden="true">✦</span> ${enabled ? '圣诞模式' : '开启圣诞'}`;
    });
    document.querySelectorAll('[data-holiday-motion]').forEach(button => {
      button.hidden = !enabled;
      button.disabled = reduced.matches;
      button.setAttribute('aria-pressed', String(motion && !reduced.matches));
      const label = reduced.matches ? '已减少动效' : motion ? '暂停飘雪' : '开启飘雪';
      button.setAttribute('aria-label', label);
      button.textContent = label;
    });
  }
  document.addEventListener('click', event => {
    const target = event.target instanceof Element ? event.target.closest('button') : null;
    if (target?.hasAttribute('data-holiday-theme')) { enabled = !enabled; save(themeKey, enabled); render(); }
    if (target?.hasAttribute('data-holiday-motion')) { motion = !motion; save(motionKey, motion); render(); }
  });
  window.addEventListener('storage', event => {
    if (event.key === themeKey || event.key === motionKey || event.key === null) { enabled = read(themeKey); motion = read(motionKey); render(); }
  });
  document.addEventListener('visibilitychange', render);
  reduced.addEventListener('change', render);
  render();
})();

const mmss = (s) => [s / 60, s % 60].map((n) => String(Math.floor(n)).padStart(2, '0')).join(':');

export const initSeekbar = (audio, bar, progress, seekTip, time) => {
  const showTime = () => {
    const dur = Number.isFinite(audio.duration) ? audio.duration : 0;
    time.textContent = `${mmss(audio.currentTime)} / ${mmss(dur)}`;
  };
  showTime();
  for (const ev of ['timeupdate', 'loadedmetadata', 'emptied']) audio.addEventListener(ev, showTime);

  audio.addEventListener('timeupdate', () => {
    const ratio = audio.currentTime / audio.duration;
    progress.style.width = `${Number.isFinite(ratio) ? ratio * 100 : 0}%`;
    if (progress.classList.contains('no-anim')) {
      progress.offsetWidth; // commit snap before re-enabling transition
      progress.classList.remove('no-anim');
    }
  });
  const snap = () => progress.classList.add('no-anim');
  audio.addEventListener('seeking', snap);
  audio.addEventListener('emptied', snap);

  const offsetAt = (e) => {
    const rect = bar.getBoundingClientRect();
    return Math.min(Math.max(e.clientX - rect.left, 0), rect.width);
  };
  const timeAt = (e) => (offsetAt(e) / bar.clientWidth) * audio.duration;

  bar.addEventListener('pointerdown', (e) => {
    if (Number.isFinite(audio.duration)) audio.currentTime = timeAt(e);
  });
  bar.addEventListener('pointermove', (e) => {
    const ok = Number.isFinite(audio.duration);
    seekTip.classList.toggle('none', !ok);
    if (!ok) return;
    seekTip.textContent = mmss(timeAt(e));
    seekTip.style.left = `${offsetAt(e)}px`;
  });
  bar.addEventListener('pointerleave', () => seekTip.classList.add('none'));
};

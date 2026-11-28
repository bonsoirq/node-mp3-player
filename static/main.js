const $ = (selector) => document.querySelector(selector);

const audio = $('#audio');
const nav = $('#navigation');
const content = $('#content');
const bar = $('#playtime_bg');
const progress = $('#playtime');
const playBtn = $('#a_play');
const pauseBtn = $('#a_pause');
const nowPlaying = $('#now-playing');
const prevBtn = $('#a_prev');
const nextBtn = $('#a_next');
const seekTip = $('#seek-tip');

let shown = { album: null, songs: [] };
let queue = shown;
let current = -1;

const post = async (url, params = {}) => {
  const res = await fetch(url, { method: 'POST', body: new URLSearchParams(params) });
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  return res.json();
};

const div = (className, text) => {
  const el = document.createElement('div');
  el.className = className;
  el.textContent = text;
  return el;
};

const stripExt = (file) => file.replace(/\.[^.]+$/, '');

const showAlbum = (album, files) => {
  shown = { album, songs: files.map((f) => f.file) };
  content.replaceChildren(...shown.songs.map((file, i) => {
    const el = div('song', stripExt(file));
    el.dataset.index = i;
    return el;
  }));
};

const play = (i) => {
  if (i < 0 || i >= queue.songs.length) return;
  current = i;
  audio.src = ['mp3', queue.album, queue.songs[i]].map(encodeURIComponent).join('/');
  nowPlaying.textContent = `${queue.album} — ${stripExt(queue.songs[i])}`;
  audio.play().catch(console.error);
  updateSkip();
};

const updateSkip = () => {
  for (const [btn, label, i] of [[prevBtn, 'Previous', current - 1], [nextBtn, 'Next', current + 1]]) {
    const song = queue.songs[i];
    btn.disabled = !song;
    btn.dataset.tip = song ? `${label}: ${stripExt(song)}` : '';
  }
};

const mmss = (s) => [s / 60, s % 60].map((n) => String(Math.floor(n)).padStart(2, '0')).join(':');

content.addEventListener('click', (e) => {
  const song = e.target.closest('.song');
  if (!song) return;
  queue = shown;
  play(Number(song.dataset.index));
});

nav.addEventListener('click', (e) => {
  const album = e.target.closest('.album')?.textContent;
  if (album === undefined) return;
  post('update', { album })
    .then(({ files }) => showAlbum(album, files))
    .catch(console.error);
});

playBtn.addEventListener('click', () => {
  if (audio.src) audio.play().catch(console.error);
  else play(0);
});
pauseBtn.addEventListener('click', () => audio.pause());
prevBtn.addEventListener('click', () => play(current - 1));
nextBtn.addEventListener('click', () => play(current + 1));

const setPlaying = (playing) => {
  playBtn.classList.toggle('none', playing);
  pauseBtn.classList.toggle('none', !playing);
};
audio.addEventListener('play', () => setPlaying(true));
audio.addEventListener('pause', () => setPlaying(false));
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

post('scan')
  .then(({ directories, files }) => {
    nav.append(...directories.map((d) => div('nav_elt album', d)));
    if (directories.length) {
      showAlbum(directories[0], files);
      queue = shown;
    }
  })
  .catch(console.error);

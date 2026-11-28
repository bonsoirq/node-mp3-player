const $ = (selector) => document.querySelector(selector);

const audio = $('#audio');
const nav = $('#navigation');
const content = $('#content');
const bar = $('#playtime_bg');
const progress = $('#playtime');
const playBtn = $('#a_play');
const pauseBtn = $('#a_pause');
const nowPlaying = $('#now-playing');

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
};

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
});
pauseBtn.addEventListener('click', () => audio.pause());
$('#a_prev').addEventListener('click', () => play(current - 1));
$('#a_next').addEventListener('click', () => play(current + 1));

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

bar.addEventListener('pointerdown', (e) => {
  if (!Number.isFinite(audio.duration)) return;
  const rect = bar.getBoundingClientRect();
  audio.currentTime = ((e.clientX - rect.left) / rect.width) * audio.duration;
});

post('scan')
  .then(({ directories, files }) => {
    nav.append(...directories.map((d) => div('nav_elt album', d)));
    if (directories.length) showAlbum(directories[0], files);
  })
  .catch(console.error);

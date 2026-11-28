import { initSeekbar } from './seekbar.js';
import { initVisualiser } from './visualiser.js';

const $ = (selector) => document.querySelector(selector);

const audio = $('#audio');
const nav = $('#navigation');
const content = $('#content');
const playBtn = $('#a_play');
const pauseBtn = $('#a_pause');
const nowPlaying = $('#now-playing');
const prevBtn = $('#a_prev');
const nextBtn = $('#a_next');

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
  markPlaying();
};

const markPlaying = () => {
  const same = shown.album === queue.album;
  for (const el of content.children) {
    const on = same && Number(el.dataset.index) === current;
    el.classList.toggle('playing', on);
    el.toggleAttribute('aria-current', on);
  }
  for (const el of nav.querySelectorAll('.album')) {
    el.classList.toggle('active', el.textContent === shown.album);
  }
};

const play = (i) => {
  if (i < 0 || i >= queue.songs.length) return;
  current = i;
  audio.src = ['mp3', queue.album, queue.songs[i]].map(encodeURIComponent).join('/');
  const title = stripExt(queue.songs[i]);
  nowPlaying.textContent = `${queue.album} — ${title}`;
  if ('mediaSession' in navigator) {
    navigator.mediaSession.metadata = new MediaMetadata({ title, album: queue.album });
  }
  audio.play().catch(console.error);
  updateSkip();
  markPlaying();
};

const resume = () => {
  if (audio.src) audio.play().catch(console.error);
  else play(0);
};

const seekBy = (s) => {
  if (Number.isFinite(audio.duration)) audio.currentTime = Math.min(Math.max(audio.currentTime + s, 0), audio.duration);
};

const updateSkip = () => {
  for (const [btn, label, i] of [[prevBtn, 'Previous', current - 1], [nextBtn, 'Next', current + 1]]) {
    const song = queue.songs[i];
    btn.disabled = !song;
    btn.dataset.tip = song ? `${label}: ${stripExt(song)}` : '';
  }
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

playBtn.addEventListener('click', resume);
pauseBtn.addEventListener('click', () => audio.pause());
prevBtn.addEventListener('click', () => play(current - 1));
nextBtn.addEventListener('click', () => play(current + 1));

const setPlaying = (playing) => {
  playBtn.classList.toggle('none', playing);
  pauseBtn.classList.toggle('none', !playing);
};
audio.addEventListener('play', () => setPlaying(true));
audio.addEventListener('pause', () => setPlaying(false));
audio.addEventListener('ended', () => play(current + 1));

if ('mediaSession' in navigator) {
  for (const [action, handler] of [
    ['play', resume],
    ['pause', () => audio.pause()],
    ['previoustrack', () => play(current - 1)],
    ['nexttrack', () => play(current + 1)],
    ['seekto', (d) => { audio.currentTime = d.seekTime; }],
  ]) navigator.mediaSession.setActionHandler(action, handler);
}

document.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.altKey || e.metaKey || e.target.closest('button, input')) return;
  if (e.key === ' ') audio.paused ? resume() : audio.pause();
  else if (e.key === 'ArrowLeft') e.shiftKey ? play(current - 1) : seekBy(-5);
  else if (e.key === 'ArrowRight') e.shiftKey ? play(current + 1) : seekBy(5);
  else return;
  e.preventDefault();
});

initSeekbar(audio, $('#playtime_bg'), $('#playtime'), $('#seek-tip'), $('#time'));
initVisualiser(audio, $('#visualiser'));

post('scan')
  .then(({ directories, files }) => {
    nav.append(...directories.map((d) => div('nav_elt album', d)));
    if (directories.length) {
      showAlbum(directories[0], files);
      queue = shown;
    }
  })
  .catch(console.error);

const socket = io();
const nameInput = document.getElementById('name');
const colorInput = document.getElementById('color');
const buzzBtn = document.getElementById('buzz');
const statusEl = document.getElementById('status');
const overlay = document.getElementById('overlay');
const buzzName = document.getElementById('buzz-name');
const countdownEl = document.getElementById('countdown');
const lastEl = document.getElementById('last');
const ytIdInput = document.getElementById('ytId');
const loadBtn = document.getElementById('load');
const syncBtn = document.getElementById('sync');

let player;
let localLocked = false;
let countdownTimer = null;

const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
function playBuzzerTone(duration = 0.2, frequency = 440) {
  const o = audioCtx.createOscillator();
  const g = audioCtx.createGain();
  o.type = 'sine';
  o.frequency.value = frequency;
  g.gain.value = 0.0001;
  o.connect(g);
  g.connect(audioCtx.destination);
  o.start();
  g.gain.exponentialRampToValueAtTime(0.2, audioCtx.currentTime + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + duration);
  setTimeout(() => o.stop(), duration * 1000 + 50);
}

function onYouTubeIframeAPIReady() {
  player = new YT.Player('player', {
    height: '360',
    width: '640',
    videoId: '',
    events: { 'onReady': () => { statusEl.textContent = 'Player prêt'; } }
  });
}
window.onYouTubeIframeAPIReady = onYouTubeIframeAPIReady;

loadBtn.addEventListener('click', () => {
  const id = ytIdInput.value.trim();
  if (!id) return alert('Entre un YouTube video id (après le = dans l\'URL)');
  if (player && player.loadVideoById) {
    player.loadVideoById(id);
    statusEl.textContent = 'Vidéo chargée: ' + id;
  }
});

buzzBtn.addEventListener('click', () => {
  const name = (nameInput.value || 'Anonyme').trim();
  const color = colorInput.value || '#ff3b30';
  if (localLocked) return;
  if (audioCtx.state === 'suspended') audioCtx.resume();
  socket.emit('buzz', { name, color });
});

socket.on('buzzed', ({ player }) => {
  try { if (player && player.pauseVideo) player.pauseVideo(); } catch(e){}
  overlay.classList.remove('hidden');
  buzzName.textContent = player.name;
  buzzName.style.color = player.color || '#000';
  playBuzzerTone(0.25, 880);
  let secondsLeft = 5;
  countdownEl.textContent = secondsLeft;
  if (countdownTimer) clearInterval(countdownTimer);
  countdownTimer = setInterval(() => {
    secondsLeft -= 1;
    countdownEl.textContent = secondsLeft;
    if (secondsLeft <= 0) clearInterval(countdownTimer);
  }, 1000);
  localLocked = true;
  buzzBtn.disabled = true;
  statusEl.textContent = `${player.name} a buzzé`;
  lastEl.textContent = `${player.name} (${new Date().toLocaleTimeString()})`;
  lastEl.style.color = player.color || '#000';
});

socket.on('resume', () => {
  overlay.classList.add('hidden');
  try { if (player && player.playVideo) player.playVideo(); } catch(e){}
  localLocked = false;
  buzzBtn.disabled = false;
  statusEl.textContent = 'Prêt';
});

socket.on('state', ({ buzzLock, lastBuzz }) => {
  if (buzzLock) { localLocked = true; buzzBtn.disabled = true; }
  else { localLocked = false; buzzBtn.disabled = false; }
  if (lastBuzz) {
    lastEl.textContent = `${lastBuzz.player.name} (${new Date(lastBuzz.time).toLocaleTimeString()})`;
    lastEl.style.color = lastBuzz.player.color || '#000';
  }
});

socket.on('buzzBlocked', () => {
  statusEl.textContent = 'Buzz bloqué — en attente';
  setTimeout(() => { if (!localLocked) statusEl.textContent = 'Prêt'; }, 1000);
});

syncBtn.addEventListener('click', () => {
  if (!player || !player.getCurrentTime) return alert('Charge une vidéo avant.');
  const time = player.getCurrentTime();
  const playing = player.getPlayerState && player.getPlayerState() === YT.PlayerState.PLAYING;
  socket.emit('syncTime', { time, playing, source: nameInput.value || 'host' });
});

socket.on('syncTime', ({ time, playing, source }) => {
  if (!player || !player.seekTo) return;
  try {
    player.seekTo(time, true);
    if (playing) player.playVideo(); else player.pauseVideo();
    statusEl.textContent = `Synced to ${source} @ ${time.toFixed(1)}s`;
  } catch (e) { console.warn('sync failed', e); }
});

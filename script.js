/* script.js
   - Updates the digital clock every second using the device's Date()
   - Implements a high-resolution stopwatch with Start/Stop/Reset/Lap
   - Prevents multiple Starts and manages UI state
   - Optional 12/24-hour toggle and Light/Dark theme
   - Small beep sounds on lap using Web Audio API
*/

// ----- Clock elements -----
const timeEl = document.getElementById('time');
const ampmEl = document.getElementById('ampm');
const dateEl = document.getElementById('date');
const formatToggle = document.getElementById('formatToggle');
const themeToggle = document.getElementById('themeToggle');

// ----- Stopwatch elements -----
const swTimeEl = document.getElementById('sw-time');
const swStartBtn = document.getElementById('sw-start');
const swStopBtn = document.getElementById('sw-stop');
const swResetBtn = document.getElementById('sw-reset');
const swLapBtn = document.getElementById('sw-lap');
const lapList = document.getElementById('lap-list');

// ----- Clock logic -----
let use24Hour = false; // default 12-hour

// Load saved preferences (if any)
if (localStorage.getItem('use24Hour') === 'true') {
  use24Hour = true;
  formatToggle.checked = true;
}
if (localStorage.getItem('theme') === 'light') {
  document.body.classList.add('light');
  themeToggle.checked = true;
}

formatToggle.addEventListener('change', () => {
  use24Hour = formatToggle.checked;
  localStorage.setItem('use24Hour', use24Hour);
  updateClock();
});

themeToggle.addEventListener('change', () => {
  if (themeToggle.checked) {
    document.body.classList.add('light');
    localStorage.setItem('theme', 'light');
  } else {
    document.body.classList.remove('light');
    localStorage.setItem('theme', 'dark');
  }
});

function pad(n, digits = 2) {
  return String(n).padStart(digits, '0');
}

function updateClock() {
  const now = new Date();
  let hours = now.getHours();
  const minutes = now.getMinutes();
  const seconds = now.getSeconds();

  let ampm = '';
  if (!use24Hour) {
    ampm = hours >= 12 ? 'PM' : 'AM';
    hours = hours % 12;
    hours = hours === 0 ? 12 : hours; // convert 0 -> 12
  }

  timeEl.textContent = `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
  ampmEl.textContent = ampm;

  // show date in a friendly format
  dateEl.textContent = now.toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric'
  });
}

// Start clock
updateClock();
setInterval(updateClock, 1000);

// ----- Stopwatch logic -----
let swStartTime = 0;    // timestamp when started (performance.now)
let swElapsed = 0;      // elapsed time in ms when paused
let swRafId = null;     // requestAnimationFrame id
let swRunning = false;  // running flag
let laps = [];

function formatTime(ms) {
  // ms is milliseconds
  const totalSeconds = Math.floor(ms / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const milliseconds = ms % 1000;
  return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}.${pad(milliseconds, 3)}`;
}

function renderSwTime(ms) {
  swTimeEl.textContent = formatTime(ms);
}

function step(timestamp) {
  if (!swStartTime) swStartTime = timestamp - swElapsed;
  const elapsed = timestamp - swStartTime;
  renderSwTime(Math.floor(elapsed));
  swRafId = requestAnimationFrame(step);
}

function startStopwatch() {
  if (swRunning) return; // prevent multiple starts
  swRunning = true;
  swStartTime = 0; // let step set the base
  swRafId = requestAnimationFrame(step);
  swStartBtn.disabled = true;
  swStopBtn.disabled = false;
  swResetBtn.disabled = false;
  swLapBtn.disabled = false;
}

function stopStopwatch() {
  if (!swRunning) return;
  swRunning = false;
  cancelAnimationFrame(swRafId);
  // compute elapsed so far and store
  // performance.now equivalent: use Date.now offset via step's usage
  // To ensure consistency, read displayed time by parsing string would be messy,
  // So calculate elapsed from swStartTime using performance.now()
  // Here use a safe fallback: record elapsed from step by using performance.now() - (swStartTime || performance.now())
  // We'll compute elapsed by reading displayed text to avoid mismatch
  const parts = swTimeEl.textContent.split(/[.:]/).map(Number);
  // parts: [HH,MM,SS,mmm]
  const hh = parts[0] || 0;
  const mm = parts[1] || 0;
  const ss = parts[2] || 0;
  const mss = parts[3] || 0;
  swElapsed = ((hh * 3600) + (mm * 60) + ss) * 1000 + mss;

  swStartBtn.disabled = false;
  swStopBtn.disabled = true;
}

function resetStopwatch() {
  swRunning = false;
  cancelAnimationFrame(swRafId);
  swElapsed = 0;
  swStartTime = 0;
  renderSwTime(0);
  laps = [];
  lapList.innerHTML = '';
  swStartBtn.disabled = false;
  swStopBtn.disabled = true;
  swResetBtn.disabled = true;
  swLapBtn.disabled = true;
}

function lapStopwatch() {
  // record current elapsed time
  // parse displayed time for accuracy
  const text = swTimeEl.textContent;
  const ms = parseDisplayedToMs(text);
  laps.unshift(ms); // newest first
  renderLaps();
  playBeep(0.06, 600, 0.05);
}

function parseDisplayedToMs(text) {
  // format: HH:MM:SS.mmm
  const [hms, mss] = text.split('.');
  const [hh, mm, ss] = hms.split(':').map(Number);
  const ms = Number(mss) || 0;
  return ((hh * 3600) + (mm * 60) + ss) * 1000 + ms;
}

function renderLaps() {
  lapList.innerHTML = '';
  laps.forEach((t, i) => {
    const li = document.createElement('li');
    li.textContent = `Lap ${laps.length - i}: ${formatTime(t)}`;
    lapList.appendChild(li);
  });
}

// ----- Small beep utility using Web Audio API -----
let audioCtx = null;
function ensureAudio() {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
}
function playBeep(duration = 0.08, frequency = 440, volume = 0.05) {
  try{
    ensureAudio();
    const o = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    o.type = 'sine';
    o.frequency.value = frequency;
    g.gain.value = volume;
    o.connect(g);
    g.connect(audioCtx.destination);
    o.start();
    g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + duration);
    o.stop(audioCtx.currentTime + duration);
  }catch(e){/* Audio may be blocked by browser until user interacts; ignore silently */}
}

// ----- Button wiring -----
swStartBtn.addEventListener('click', () => {
  startStopwatch();
});

swStopBtn.addEventListener('click', () => {
  stopStopwatch();
});

swResetBtn.addEventListener('click', () => {
  resetStopwatch();
});

swLapBtn.addEventListener('click', () => {
  lapStopwatch();
});

// Safety: handle page visibility change to pause raf when hidden
document.addEventListener('visibilitychange', () => {
  if (document.hidden && swRunning) {
    // pause
    stopStopwatch();
  }
});

// Initialize UI state
renderSwTime(0);
swStopBtn.disabled = true;
swResetBtn.disabled = true;
swLapBtn.disabled = true;

// Optional: keyboard shortcuts
document.addEventListener('keydown', (e) => {
  if (e.code === 'Space') {
    e.preventDefault();
    if (!swRunning) startStopwatch(); else stopStopwatch();
  }
  if (e.key.toLowerCase() === 'l') {
    if (!swLapBtn.disabled) lapStopwatch();
  }
});

// Done

// The Sound button and its panel, Pause, and the way the buttons step aside:
// a few seconds after the mouse stops, they fade out and the pointer hides,
// so only the scene is left. Any movement brings them back.

const soundControl = document.getElementById("sound-control");
const soundPanel = document.getElementById("sound-panel");
const volumeSlider = document.getElementById("volume");
const sleepButtons = [...document.querySelectorAll("[data-sleep-minutes]")];
const sleepStatus = document.getElementById("sleep-status");
const soundOffButton = document.getElementById("sound-off");
const startSoundButton = document.getElementById("start-sound");
const pauseButton = document.getElementById("pause");

const idleSeconds = 4;
const volumeStorageKey = "sleeper-volume";
let idleTimer = null;

function isPanelOpen() {
  return soundPanel.classList.contains("is-open");
}

function setPanelOpen(open) {
  soundPanel.classList.toggle("is-open", open);
  soundButton.setAttribute("aria-expanded", String(open));
}

// Browsers only allow sound after a click, so the first click turns sound
// on as well as opening the panel. After that it just opens and closes it.
soundButton.addEventListener("click", () => {
  if (!sound.on) {
    setSoundOn(true);
    setPanelOpen(true);
    return;
  }
  setPanelOpen(!isPanelOpen());
});

// The button under the title hides once it is pressed, so the focus moves to
// the Sound button, which stays.
startSoundButton.addEventListener("click", () => {
  setSoundOn(true);
  if (isPaused) setPaused(false);
  soundButton.focus({ focusVisible: false });
});

soundOffButton.addEventListener("click", () => {
  setSoundOn(false);
  setPanelOpen(false);
  soundButton.focus();
});

document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape" || !isPanelOpen()) return;
  setPanelOpen(false);
  soundButton.focus();
});

document.addEventListener("pointerdown", (event) => {
  if (!soundControl.contains(event.target)) setPanelOpen(false);
});

// The volume is remembered between visits. Storage is refused in some
// private windows and for pages opened from disk; then it just isn't kept.
function loadVolume() {
  try {
    const saved = localStorage.getItem(volumeStorageKey);
    if (saved !== null) return Number(saved);
  } catch {}
  return sound.listenerVolume;
}

function saveVolume(share) {
  try {
    localStorage.setItem(volumeStorageKey, String(share));
  } catch {}
}

function applyVolume() {
  const share = volumeSlider.value / 100;
  setListenerVolume(share);
  volumeSlider.style.setProperty("--fill", `${volumeSlider.value}%`);
  return share;
}

volumeSlider.value = Math.round(loadVolume() * 100);
applyVolume();
volumeSlider.addEventListener("input", () => saveVolume(applyVolume()));

function chooseSleep(minutes) {
  setSleepTimer(minutes);
  for (const button of sleepButtons) {
    const isChosen = Number(button.dataset.sleepMinutes) === minutes;
    button.setAttribute("aria-pressed", String(isChosen));
  }
  sleepStatus.textContent = "";
  if (sleep.fadesAt !== null) {
    const fadedAt = new Date(sleep.fadesAt + sleepFadeSeconds * 1000);
    const time = fadedAt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    sleepStatus.textContent = `Fades out by ${time}`;
  }
}

for (const button of sleepButtons) {
  button.addEventListener("click", () => chooseSleep(Number(button.dataset.sleepMinutes)));
}

function setPaused(paused) {
  isPaused = paused;
  pauseButton.textContent = paused ? "Play" : "Pause";
  // This button also starts a paused scene, and says so before it does.
  startSoundButton.textContent = paused ? "Play with sound" : "Turn on the sound";
  document.body.classList.toggle("is-paused", paused);
  setSoundPaused(paused);
  // A new journey normally waits for the tunnel to end. Paused, it need not.
  newJourneyButton.disabled = !paused && timeline.stage === "tunnel";
}

pauseButton.addEventListener("click", () => setPaused(!isPaused));

// The space bar pauses, as in any player, unless a control has the focus and
// wants the key for itself.
document.addEventListener("keydown", (event) => {
  if (event.key !== " " || event.repeat || event.target.closest("button, input, a")) return;
  event.preventDefault();
  setPaused(!isPaused);
});

function noticeActivity() {
  if (sleep.state !== "awake") {
    wakeUp();
    chooseSleep(0);
  }
  document.body.classList.remove("is-idle");
  waitForIdle();
}

function waitForIdle() {
  clearTimeout(idleTimer);
  idleTimer = setTimeout(goIdle, idleSeconds * 1000);
}

// The buttons stay while someone is using them: with the panel open, or
// with keyboard focus on one of them. They also stay until the train has
// left, so a visitor sees them, and while the scene is paused. On touch
// screens they always stay, because nothing there hints that a tap would
// bring them back.
function goIdle() {
  if (window.matchMedia("(pointer: coarse)").matches) return;
  const isUnderway = document.body.classList.contains("is-underway");
  if (isPanelOpen() || isPaused || !isUnderway) {
    waitForIdle();
    return;
  }
  const focused = document.activeElement;
  if (focused && focused.closest(".buttons") && focused.matches(":focus-visible")) {
    waitForIdle();
    return;
  }
  document.body.classList.add("is-idle");
}

for (const type of ["pointermove", "pointerdown", "keydown", "wheel", "touchstart"]) {
  window.addEventListener(type, noticeActivity, { passive: true });
}
noticeActivity();

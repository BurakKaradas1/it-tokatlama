"use strict";

const HOLE_COUNT = 9;
const GAME_SECONDS = 60;
const CRITTERS = {
  it:    { emoji: "🐶", points: 10, weight: 70 },
  altin: { emoji: "🌟", points: 30, weight: 8 },
  kedi:  { emoji: "🐱", points: -20, weight: 22 },
};

const board = document.getElementById("board");
const scoreEl = document.getElementById("score");
const timeEl = document.getElementById("time");
const comboEl = document.getElementById("combo");
const bestEl = document.getElementById("best");
const overlay = document.getElementById("overlay");
const messageEl = document.getElementById("message");
const startBtn = document.getElementById("start");

const holes = [];
let score = 0;
let combo = 1;
let timeLeft = GAME_SECONDS;
let running = false;
let spawnTimer = null;
let clockTimer = null;
let best = Number(localStorage.getItem("it-tokatlama-best")) || 0;
bestEl.textContent = best;

// --- Ses (WebAudio, dosya gerekmez) ---
let audio = null;
function sound(freq, duration, type = "square", volume = 0.15) {
  try {
    audio ||= new (window.AudioContext || window.webkitAudioContext)();
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, audio.currentTime);
    osc.frequency.exponentialRampToValueAtTime(freq / 3, audio.currentTime + duration);
    gain.gain.setValueAtTime(volume, audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + duration);
    osc.connect(gain).connect(audio.destination);
    osc.start();
    osc.stop(audio.currentTime + duration);
  } catch { /* ses desteklenmiyorsa sessiz devam */ }
}

// --- Tahta ---
for (let i = 0; i < HOLE_COUNT; i++) {
  const hole = document.createElement("div");
  hole.className = "hole";
  const critter = document.createElement("div");
  critter.className = "critter";
  hole.appendChild(critter);
  board.appendChild(hole);
  const state = { el: hole, critter, kind: null, busy: false, hideTimer: null };
  critter.addEventListener("pointerdown", (e) => { e.preventDefault(); slap(state); });
  holes.push(state);
}

function pickKind() {
  const total = Object.values(CRITTERS).reduce((s, c) => s + c.weight, 0);
  let r = Math.random() * total;
  for (const [kind, c] of Object.entries(CRITTERS)) {
    if ((r -= c.weight) < 0) return kind;
  }
  return "it";
}

// Oyun ilerledikçe hızlanır
function difficulty() {
  const progress = 1 - timeLeft / GAME_SECONDS; // 0 → 1
  return {
    spawnEvery: 900 - progress * 550, // ms
    stayFor: 1100 - progress * 600,   // ms
  };
}

function spawn() {
  if (!running) return;
  const free = holes.filter((h) => !h.kind && !h.busy);
  if (free.length) {
    const h = free[Math.floor(Math.random() * free.length)];
    h.kind = pickKind();
    h.critter.textContent = CRITTERS[h.kind].emoji;
    h.critter.classList.remove("slapped");
    h.el.classList.add("up");
    h.hideTimer = setTimeout(() => escape(h), difficulty().stayFor);
  }
  spawnTimer = setTimeout(spawn, difficulty().spawnEvery);
}

function hide(h) {
  clearTimeout(h.hideTimer);
  h.el.classList.remove("up");
  h.kind = null;
}

function escape(h) {
  // Kaçan it komboyu bozar; kaçan kedi sorun değil
  if (h.kind && h.kind !== "kedi") setCombo(1);
  hide(h);
}

function slap(h) {
  if (!running || !h.kind) return;
  const c = CRITTERS[h.kind];
  let gained;
  if (c.points > 0) {
    gained = c.points * combo;
    setCombo(Math.min(combo + 1, 5));
    sound(h.kind === "altin" ? 900 : 500, 0.15);
  } else {
    gained = c.points;
    setCombo(1);
    sound(150, 0.4, "sawtooth", 0.2);
    board.classList.remove("shake");
    void board.offsetWidth;
    board.classList.add("shake");
  }
  score = Math.max(0, score + gained);
  scoreEl.textContent = score;
  showPop(h.el, gained);

  h.critter.classList.add("slapped");
  clearTimeout(h.hideTimer);
  h.kind = null;
  h.busy = true;
  setTimeout(() => { h.el.classList.remove("up"); h.busy = false; }, 300);
}

function showPop(holeEl, value) {
  const pop = document.createElement("div");
  pop.className = "pop" + (value < 0 ? " bad" : "");
  pop.textContent = (value > 0 ? "+" : "") + value + (value > 0 ? " ŞAP!" : "");
  holeEl.appendChild(pop);
  setTimeout(() => pop.remove(), 700);
}

function setCombo(v) {
  combo = v;
  comboEl.textContent = "x" + combo;
}

function start() {
  score = 0;
  timeLeft = GAME_SECONDS;
  scoreEl.textContent = 0;
  timeEl.textContent = timeLeft;
  setCombo(1);
  holes.forEach(hide);
  overlay.classList.add("hidden");
  running = true;
  spawn();
  clockTimer = setInterval(() => {
    timeLeft--;
    timeEl.textContent = timeLeft;
    if (timeLeft <= 0) end();
  }, 1000);
}

function end() {
  running = false;
  clearTimeout(spawnTimer);
  clearInterval(clockTimer);
  holes.forEach(hide);
  let text = `Süre doldu! Puanın: <b>${score}</b>`;
  if (score > best) {
    best = score;
    localStorage.setItem("it-tokatlama-best", best);
    bestEl.textContent = best;
    text += "<br />🏆 Yeni rekor!";
  }
  messageEl.innerHTML = text;
  startBtn.textContent = "Tekrar oyna";
  overlay.classList.remove("hidden");
}

startBtn.addEventListener("click", start);

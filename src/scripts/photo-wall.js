import { photos as entries } from '../data/photos';

const photos = entries.map(photo => ({ ...photo }));
if (!photos.length) throw new Error('照片目录里面没有图片');
for (let index = photos.length - 1; index > 0; index--) {
  const other = Math.floor(Math.random() * (index + 1));
  [photos[index], photos[other]] = [photos[other], photos[index]];
}

const wall = document.querySelector('#wall');
const canvas = document.querySelector('#canvas');
const viewer = document.querySelector('#viewer');
const viewerImage = document.querySelector('#viewer-image');
const camera = { x: 0, y: 0, scale: 1 };
const world = { width: 0, height: 608 };
const browsePosition = document.querySelector('#browse-position');
const autoplayToggle = document.querySelector('#autoplay-toggle');
const autoplayLabel = document.querySelector('#autoplay-label');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const pointers = new Set();
const cards = [];
let active = null;
let multiTouch = false;
let currentPhoto = 0;
let previousPhoto = null;
let autoEnabled = !reducedMotion.matches;
let autoFrame = 0;
let lastAutoTime = 0;
let resumeAt = performance.now() + 1200;
let hoveredPhoto = false;
let windowFocused = document.hasFocus();

const modulo = (value, period) => ((value % period) + period) % period;

function updateInstance(instance) {
  const { card, element } = instance;
  const left = -camera.x / camera.scale;
  const x = card.x + Math.floor((left - 24 - card.x - card.width) / world.width + 1) * world.width;
  const y = card.y;
  if (instance.x !== x) element.style.left = `${x}px`;
  if (instance.y !== y) element.style.top = `${y}px`;
  if (instance.z !== card.z) element.style.zIndex = String(card.z);
  Object.assign(instance, { x, y, z: card.z });
  return { x, y };
}

function createPhotos() {
  for (const card of cards) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'wall-photo';
    button.dataset.index = String(card.index);
    button.dataset.id = card.id;
    button.dataset.initialX = String(card.initial.x);
    button.dataset.initialY = String(card.initial.y);
    button.style.width = `${card.width}px`;
    button.style.transform = `rotate(${card.angle}deg)`;
    button.setAttribute('aria-label', `查看照片 ${card.index + 1}：${card.photo.alt}`);
    const image = document.createElement('img');
    image.alt = card.photo.alt;
    image.width = card.photo.width;
    image.height = card.photo.height;
    image.draggable = false;
    image.decoding = 'async';
    const pin = document.createElement('span');
    pin.className = 'photo-pin';
    pin.setAttribute('aria-hidden', 'true');
    const number = document.createElement('span');
    number.className = 'photo-number';
    number.textContent = `${String(card.index + 1).padStart(2, '0')} / ${photos.length}`;
    button.append(image, pin, number);
    canvas.append(button);
    const instance = { card, element: button, image };
    card.instance = instance;
    button.instance = instance;
  }
}

function renderPhotos() {
  const width = wall.clientWidth;
  const height = wall.clientHeight;
  const left = -camera.x / camera.scale;
  const top = -camera.y / camera.scale;
  const right = left + width / camera.scale;
  const bottom = top + height / camera.scale;
  for (const card of cards) {
    const instance = card.instance;
    const point = updateInstance(instance);
    const { element, image } = instance;
    const visible = point.x + card.width > left - 10 && point.x < right + 10 && point.y + card.height > top - 10 && point.y < bottom + 10;
    if (instance.visible !== visible) {
      element.tabIndex = visible ? 0 : -1;
      element.setAttribute('aria-hidden', String(!visible));
      instance.visible = visible;
    }
    const nearby = point.x + card.width > left - 180 && point.x < right + 180 && point.y + card.height > top - 180 && point.y < bottom + 180;
    if (nearby && !image.hasAttribute('src')) image.src = card.photo.thumb;
  }
}

function renderCamera() {
  constrainCamera();
  canvas.style.transform = `translate(${camera.x}px, ${camera.y}px) scale(${camera.scale})`;
  wall.dataset.scale = String(camera.scale);
  wall.dataset.cameraX = String(camera.x);
  wall.dataset.cameraY = String(camera.y);
  const distance = world.width * camera.scale;
  browsePosition.value = String(Math.floor(-camera.x / distance * 1000));
  browsePosition.setAttribute('aria-valuetext', `${Math.round(Number(browsePosition.value) / 10)}%`);
  browsePosition.style.setProperty('--progress', `${Number(browsePosition.value) / 10}%`);
  renderPhotos();
  updateAutoplayState();
}

function constrainCamera() {
  camera.x = -modulo(-camera.x, world.width * camera.scale);
  camera.y = (wall.clientHeight - world.height * camera.scale) / 2;
}

function fitCamera() {
  const progress = -camera.x / (world.width * camera.scale);
  camera.scale = Math.min(1, (wall.clientHeight - 24) / world.height);
  camera.x = -progress * world.width * camera.scale;
  renderCamera();
}

function openPhoto(index) {
  suspendAutoplay();
  currentPhoto = modulo(index, photos.length);
  const photo = photos[currentPhoto];
  viewerImage.src = photo.full;
  viewerImage.alt = photo.alt;
  document.querySelector('#viewer-name').textContent = photo.filename;
  document.querySelector('#viewer-dimensions').textContent = `${photo.width} × ${photo.height}`;
  document.querySelector('#viewer-index').textContent = `${String(currentPhoto + 1).padStart(2, '0')} / ${photos.length}`;
  if (!viewer.open) {
    previousPhoto = document.activeElement?.dataset.index ?? String(currentPhoto);
    viewer.showModal();
    document.querySelector('#viewer-close').focus();
  }
}

const rows = [[], []];
const rowLengths = [0, 0];
for (let index = 0; index < photos.length; index++) {
  const photo = photos[index];
  const row = rowLengths[0] <= rowLengths[1] ? 0 : 1;
  const height = 240;
  const width = (height - 8) * photo.width / photo.height + 8;
  const initial = { x: 0, y: 32 + row * 280 };
  const card = { id: photo.id, index, photo, width, height, angle: Math.sin(index * 2.5 + .5) * 1.8, initial, z: index + 1 };
  rows[row].push(card);
  rowLengths[row] += width + 32;
  cards.push(card);
}
world.width = Math.max(...rowLengths);
for (const row of rows) {
  const spacing = (world.width - row.reduce((sum, card) => sum + card.width, 0)) / row.length;
  let x = 32;
  for (const card of row) {
    card.initial.x = x;
    card.x = x;
    card.y = card.initial.y;
    x += card.width + spacing;
  }
}
wall.dataset.worldWidth = String(world.width);
wall.dataset.worldHeight = String(world.height);
createPhotos();
if (cards.length !== photos.length) throw new Error('照片布局数量与清单不一致');

function endPan() {
  wall.classList.remove('panning');
}

wall.addEventListener('pointerdown', event => {
  if (event.button !== 0 && event.button !== 1) return;
  suspendAutoplay();
  if (event.button === 1) event.preventDefault();
  pointers.add(event.pointerId);
  wall.setPointerCapture(event.pointerId);
  if (pointers.size > 1) {
    endPan();
    active = null;
    multiTouch = true;
    renderCamera();
    return;
  }
  const card = event.button === 1 ? null : event.target.closest('.wall-photo')?.instance.card;
  active = { id: event.pointerId, card, startX: event.clientX, startY: event.clientY, cameraX: camera.x, moved: false };
});

wall.addEventListener('pointermove', event => {
  if (!pointers.has(event.pointerId)) return;
  if (multiTouch) return;
  if (!active || active.id !== event.pointerId) return;
  const dx = event.clientX - active.startX;
  const dy = event.clientY - active.startY;
  if (!active.moved && Math.hypot(dx, dy) < 6) return;
  if (!active.moved) {
    active.moved = true;
    wall.classList.add('panning');
  }
  camera.x = active.cameraX + dx;
  renderCamera();
});

function finishPointer(event) {
  suspendAutoplay();
  pointers.delete(event.pointerId);
  if (multiTouch) {
    if (pointers.size === 0) multiTouch = false;
    endPan();
    active = null;
    renderCamera();
    return;
  }
  if (!active || active.id !== event.pointerId) return;
  const finished = active;
  endPan();
  active = null;
  if (event.type !== 'pointercancel' && !finished.moved && finished.card) {
    openPhoto(finished.card.index);
  }
  renderCamera();
}
wall.addEventListener('pointerup', finishPointer);
wall.addEventListener('pointercancel', finishPointer);
wall.addEventListener('wheel', event => {
  suspendAutoplay();
  event.preventDefault();
  if (event.ctrlKey || event.metaKey) return;
  const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? wall.clientWidth : 1;
  camera.x -= (Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY) * unit;
  renderCamera();
}, { passive: false });
wall.addEventListener('click', event => {
  const element = event.target.closest('.wall-photo');
  if (event.detail === 0 && element) openPhoto(Number(element.dataset.index));
});
wall.addEventListener('keydown', event => {
  suspendAutoplay();
  const offsets = { ArrowLeft: [-20, 0], ArrowRight: [20, 0], ArrowUp: [0, -20], ArrowDown: [0, 20] };
  if (offsets[event.key] && event.target === wall) {
    event.preventDefault();
    camera.x -= offsets[event.key][0] * 5;
    camera.y -= offsets[event.key][1] * 5;
    renderCamera();
  } else if (event.target === wall && ['Home', 'End'].includes(event.key)) {
    event.preventDefault();
    camera.x = event.key === 'Home' ? 0 : -world.width * camera.scale * .999;
    renderCamera();
  }
});

document.querySelector('#photo-count').textContent = `${photos.length} 张照片`;
browsePosition.addEventListener('input', () => {
  suspendAutoplay();
  camera.x = -world.width * camera.scale * Math.min(Number(browsePosition.value), 999) / 1000;
  renderCamera();
});
document.querySelector('#viewer-close').addEventListener('click', () => viewer.close());
document.querySelector('#previous').addEventListener('click', () => openPhoto(currentPhoto - 1));
document.querySelector('#next').addEventListener('click', () => openPhoto(currentPhoto + 1));
viewer.addEventListener('click', event => { if (event.target === viewer) viewer.close(); });
viewer.addEventListener('keydown', event => {
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    event.preventDefault();
    openPhoto(currentPhoto + (event.key === 'ArrowLeft' ? -1 : 1));
  }
});
viewer.addEventListener('close', () => {
  suspendAutoplay();
  wall.querySelector(`.wall-photo[data-index="${previousPhoto}"][aria-hidden="false"]`)?.focus({ preventScroll: true });
});
window.addEventListener('resize', () => {
  suspendAutoplay();
  fitCamera();
});
window.addEventListener('blur', () => {
  windowFocused = false;
  suspendAutoplay();
  endPan();
  active = null;
  multiTouch = false;
  pointers.clear();
  renderCamera();
});
window.addEventListener('focus', () => { windowFocused = true; suspendAutoplay(); updateAutoplayState(); queueAutoplay(); });
document.addEventListener('visibilitychange', () => { suspendAutoplay(); updateAutoplayState(); queueAutoplay(); });
wall.addEventListener('pointerover', event => {
  if (event.pointerType === 'mouse' && event.target.closest('.wall-photo')) hoveredPhoto = true;
});
wall.addEventListener('pointerout', event => {
  if (event.pointerType === 'mouse') hoveredPhoto = Boolean(event.relatedTarget?.closest?.('.wall-photo'));
});
reducedMotion.addEventListener('change', event => {
  if (event.matches) autoEnabled = false;
  updateAutoplayState();
});

function suspendAutoplay() {
  resumeAt = performance.now() + 3500;
}

function autoplayState() {
  if (!autoEnabled) return 'manual';
  if (world.width * camera.scale <= wall.clientWidth) return 'paused';
  if (document.hidden || !windowFocused || !document.hasFocus() || document.querySelector('dialog[open]') || active || multiTouch || hoveredPhoto || document.activeElement?.matches('.wall-photo') || performance.now() < resumeAt) return 'paused';
  return 'playing';
}

function updateAutoplayState() {
  const state = autoplayState();
  if (wall.dataset.autoscroll !== state) {
    wall.dataset.autoscroll = state;
    autoplayToggle.setAttribute('aria-pressed', String(autoEnabled));
    autoplayToggle.setAttribute('aria-label', autoEnabled ? '暂停自动滚动' : '开启自动滚动');
    autoplayLabel.textContent = { playing: '自动漫游', paused: '停留片刻', manual: '自动播放' }[state];
  }
}

function queueAutoplay() {
  if (autoFrame || !autoEnabled || document.hidden) return;
  lastAutoTime = 0;
  autoFrame = requestAnimationFrame(autoplayTick);
}

function autoplayTick(time) {
  autoFrame = 0;
  const elapsed = lastAutoTime ? Math.min((time - lastAutoTime) / 1000, .05) : 0;
  lastAutoTime = time;
  if (autoplayState() === 'playing') {
    camera.x -= 24 * elapsed;
    renderCamera();
  }
  updateAutoplayState();
  if (autoEnabled && !document.hidden) autoFrame = requestAnimationFrame(autoplayTick);
}

autoplayToggle.addEventListener('click', () => {
  autoEnabled = !autoEnabled;
  if (autoEnabled) {
    resumeAt = 0;
    queueAutoplay();
  } else {
    cancelAnimationFrame(autoFrame);
    autoFrame = 0;
  }
  updateAutoplayState();
});
fitCamera();
resumeAt = performance.now() + 1200;
updateAutoplayState();
queueAutoplay();

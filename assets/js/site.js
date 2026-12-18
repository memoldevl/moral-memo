// Shared clip player. Stop the previous line, word or reel before starting another.
(() => {
  'use strict';
  const clip = new Audio();
  clip.preload = 'auto';
  let active;

  // Phones felt a lag between tap and sound: the clip was only fetched on tap.
  // Clips are ~11 KB, so warm every clip on the page into memory once it is idle.
  const blobs = new Map();
  const warm = src => {
    if (blobs.has(src)) return;
    blobs.set(src, null);
    fetch(src).then(r => (r.ok ? r.blob() : null)).then(b => {
      if (b) blobs.set(src, URL.createObjectURL(b));
    }).catch(() => {});
  };
  const warmPage = () => {
    const srcs = [...new Set([...document.querySelectorAll('[data-audio]')].map(b => b.dataset.audio))];
    srcs.slice(0, 120).forEach(warm);
  };
  if ('requestIdleCallback' in window) requestIdleCallback(warmPage, { timeout: 1500 });
  else setTimeout(warmPage, 600);
  // Late-rendered buttons (games, archive) warm on first touch.
  document.addEventListener('pointerdown', event => {
    const button = event.target.closest('[data-audio]');
    if (button) warm(button.dataset.audio);
  }, { passive: true });

  MM.stop = () => {
    clip.pause();
    active?.classList.remove('is-playing');
    active = null;
    document.querySelectorAll('video').forEach(video => video.pause());
    const frame = document.querySelector('.media iframe');
    if (frame) {
      frame.remove();
      document.querySelector('.load-reel').hidden = false;
    }
  };
  MM.play = (src, button) => {
    const toggle = button && button === active && !clip.paused;
    MM.stop();
    if (toggle) return;
    clip.src = blobs.get(src) || src;
    active = button;
    active?.classList.add('is-playing');
    clip.play().catch(error => {
      if (error.name !== 'AbortError') active?.classList.remove('is-playing');
    });
  };
  clip.onended = MM.stop;
  document.addEventListener('click', event => {
    const reel = event.target.closest('.load-reel');
    if (reel) {
      MM.stop();
      reel.hidden = true;
      const player = reel.parentElement;
      player.append(player.querySelector('template').content.cloneNode(true));
    }
    const button = event.target.closest('[data-audio]');
    if (button) MM.play(button.dataset.audio, button);
  });
  document.addEventListener('play', event => {
    if (event.target.tagName === 'VIDEO') {
      clip.pause();
      active?.classList.remove('is-playing');
      active = null;
    }
  }, true);

  MM.renderScore = () => {
    document.querySelector('[data-total]').textContent = MM.totalPoints().toLocaleString('th-TH');
  };
  MM.renderScore();
  window.addEventListener('pagehide', MM.stop);
  window.addEventListener('pageshow', event => {
    if (event.persisted) location.reload();
  });

  MM.index = async () => {
    const response = await fetch('episodes.json');
    if (!response.ok) throw new Error('Missing episode index');
    return response.json();
  };
})();

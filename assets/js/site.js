// Shared clip player. Stop the previous line, word or reel before starting another.
(() => {
  'use strict';
  const clip = new Audio();
  let active;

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
    clip.src = src;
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

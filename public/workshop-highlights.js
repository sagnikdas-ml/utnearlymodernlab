const gallery = document.querySelector('[data-workshop-slideshow]');

if (gallery) {
  const viewport = gallery.querySelector('[data-workshop-viewport]');
  const slides = [...gallery.querySelectorAll('[data-workshop-slide]')];
  const status = gallery.querySelector('[data-workshop-status]');
  const previous = gallery.querySelector('[data-workshop-previous]');
  const next = gallery.querySelector('[data-workshop-next]');
  const toggle = gallery.querySelector('[data-workshop-toggle]');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let active = 0;
  let playing = !reducedMotion.matches;
  let timer;
  let scrollTimer;
  let programmaticScroll = false;
  let programmaticScrollTimer;

  function updateStatus() {
    status.textContent = `Photo ${active + 1} of ${slides.length}`;
  }

  function setActivePhoto() {
    slides.forEach((slide, index) => {
      if (index === active) {
        slide.dataset.workshopActive = '';
        slide.style.setProperty('--workshop-photo', `url("${slide.querySelector('img').src}")`);
      } else {
        delete slide.dataset.workshopActive;
        slide.style.removeProperty('--workshop-photo');
      }
    });
  }

  function show(index) {
    active = (index + slides.length) % slides.length;
    setActivePhoto();
    programmaticScroll = Math.abs(viewport.scrollLeft - active * viewport.clientWidth) > 1;
    clearTimeout(programmaticScrollTimer);
    if (programmaticScroll) {
      programmaticScrollTimer = setTimeout(() => { programmaticScroll = false; }, 1000);
    }
    viewport.scrollTo({
      left: active * viewport.clientWidth,
      behavior: reducedMotion.matches ? 'auto' : 'smooth',
    });
    updateStatus();
  }

  function schedule() {
    clearTimeout(timer);
    timer = undefined;
    if (!playing || document.hidden) return;
    timer = setTimeout(() => {
      show(active + 1);
      schedule();
    }, 7000);
  }

  function setPlaying(value) {
    playing = value;
    toggle.textContent = playing ? 'Pause slideshow' : 'Resume slideshow';
    toggle.setAttribute('aria-label', playing ? 'Pause slideshow' : 'Resume slideshow');
    schedule();
  }

  function syncScrollPosition() {
    if (programmaticScroll) return;
    const index = Math.round(viewport.scrollLeft / viewport.clientWidth);
    if (index !== active) {
      active = Math.max(0, Math.min(slides.length - 1, index));
      setActivePhoto();
      updateStatus();
      schedule();
    }
  }

  previous.addEventListener('click', event => { event.preventDefault(); show(active - 1); schedule(); });
  next.addEventListener('click', event => { event.preventDefault(); show(active + 1); schedule(); });
  toggle.addEventListener('click', event => { event.preventDefault(); setPlaying(!playing); });
  viewport.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft') { event.preventDefault(); show(active - 1); schedule(); }
    if (event.key === 'ArrowRight') { event.preventDefault(); show(active + 1); schedule(); }
  });
  viewport.addEventListener('scroll', () => {
    clearTimeout(scrollTimer);
    scrollTimer = setTimeout(syncScrollPosition, 120);
  }, { passive: true });
  viewport.addEventListener('scrollend', () => {
    clearTimeout(programmaticScrollTimer);
    if (programmaticScroll) clearTimeout(scrollTimer);
    programmaticScroll = false;
  }, { passive: true });
  document.addEventListener('visibilitychange', schedule);
  window.addEventListener('resize', () => {
    viewport.scrollTo({ left: active * viewport.clientWidth, behavior: 'auto' });
  });

  setActivePhoto();
  setPlaying(playing);
}

// ─── Scroll animations ───────────────────────────────────────────────────────
const animObserver = new IntersectionObserver(
  function(entries) {
    entries.forEach(function(entry) {
      if (entry.isIntersecting) {
        entry.target.classList.add('visible');
      }
    });
  },
  { threshold: 0.08, rootMargin: '0px 0px -40px 0px' }
);

document.querySelectorAll('.animate').forEach(function(el) {
  animObserver.observe(el);
});

// ─── Scrollspy ───────────────────────────────────────────────────────────────
var sections  = Array.from(document.querySelectorAll('section[id]'));
var navLinks  = Array.from(document.querySelectorAll('#nav-links a[href^="#"]'));
var navHeight = 64;

window.addEventListener('scroll', function() {
  var scrollY  = window.scrollY;
  var current  = '';

  sections.forEach(function(section) {
    if (scrollY >= section.offsetTop - navHeight - 20) {
      current = section.getAttribute('id');
    }
  });

  // Bottom of page: the last section (Contact) is too short to ever scroll
  // under the navbar, so its threshold is unreachable - force it active here.
  if (window.innerHeight + scrollY >= document.documentElement.scrollHeight - 2) {
    current = sections[sections.length - 1].getAttribute('id');
  }

  navLinks.forEach(function(link) {
    var active = link.getAttribute('href') === '#' + current;
    link.classList.toggle('active', active);
  });
}, { passive: true });

// ─── Hamburger menu ──────────────────────────────────────────────────────────
var hamburger   = document.getElementById('hamburger');
var navLinksEl  = document.getElementById('nav-links');

function setMenu(open) {
  hamburger.classList.toggle('open', open);
  navLinksEl.classList.toggle('open', open);
  hamburger.setAttribute('aria-expanded', String(open));
}

hamburger.addEventListener('click', function() {
  setMenu(!navLinksEl.classList.contains('open'));
});

navLinksEl.querySelectorAll('a').forEach(function(link) {
  link.addEventListener('click', function() { setMenu(false); });
});

// Close the mobile menu on Escape
document.addEventListener('keydown', function(e) {
  if (e.key === 'Escape' && navLinksEl.classList.contains('open')) {
    setMenu(false);
    hamburger.focus();
  }
});

// ─── Project previews ────────────────────────────────────────────────────────
(function() {
  var ICONS = {
    play:  '<path d="M7 4l13 8-13 8z" fill="currentColor"/>',
    pause: '<path d="M7 4h4v16H7zM14 4h4v16h-4z" fill="currentColor"/>',
    zoom:  '<path d="M9 3H3v6M15 3h6v6M9 21H3v-6M15 21h6v-6"/>',
    prev:  '<path d="M15 5l-7 7 7 7"/>',
    next:  '<path d="M9 5l7 7-7 7"/>',
    close: '<path d="M5 5l14 14M19 5L5 19"/>'
  };
  function icon(name) {
    return '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true" focusable="false">' + ICONS[name] + '</svg>';
  }
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var viewer  = document.getElementById('viewer');
  var stages  = [];

  document.querySelectorAll('[data-stage]').forEach(function(el) {
    var video   = el.querySelector('.stage-video');
    var img     = el.querySelector('.stage-img');
    var screen  = el.querySelector('.stage-screen');
    var playBtn = el.querySelector('[data-act="play"]');
    var zoomBtn = el.querySelector('[data-act="zoom"]');
    var liveBtn = el.querySelector('.stage-live');
    var thumbs  = Array.from(el.querySelectorAll('.thumb'));
    var stage   = { el: el, index: 0, inView: false, paused: reduced, thumbs: thumbs };
    var frame   = null;

    function item() { return thumbs[stage.index].dataset; }

    function sync() {
      var isVideo = item().type === 'video' && !frame;
      playBtn.hidden = !isVideo;
      zoomBtn.hidden = !!frame;
      playBtn.innerHTML = icon(stage.paused ? 'play' : 'pause');
      playBtn.setAttribute('aria-label', stage.paused ? 'Play video' : 'Pause video');
      if (isVideo && stage.inView && !stage.paused && !(viewer && viewer.open)) {
        // The file is only downloaded once the preview is on screen
        if (video.getAttribute('src') !== item().src) video.src = item().src;
        var p = video.play();
        if (p) p.catch(function() {});
      } else {
        video.pause();
      }
    }

    function show(i) {
      closeLive();
      stage.index = (i + thumbs.length) % thumbs.length;
      thumbs.forEach(function(t, n) { t.setAttribute('aria-pressed', String(n === stage.index)); });
      video.pause();
      video.hidden = true;
      img.src = item().poster;
      img.alt = item().alt;
      img.hidden = false;
      video.setAttribute('aria-label', item().alt);
      sync();
    }

    function closeLive() {
      if (!frame) return;
      frame.remove();
      frame = null;
      liveBtn.lastChild.textContent = stage.liveLabel;
    }

    function fit() {
      if (frame) frame.style.transform = 'scale(' + screen.clientWidth / 390 + ')';
    }

    // Keep the still on top until the clip really has a frame to show
    video.addEventListener('playing', function() { video.hidden = false; img.hidden = true; });

    thumbs.forEach(function(t, n) {
      t.addEventListener('click', function() {
        if (!reduced) stage.paused = false;
        show(n);
      });
    });
    playBtn.addEventListener('click', function() { stage.paused = !stage.paused; sync(); });
    zoomBtn.innerHTML = icon('zoom');
    zoomBtn.addEventListener('click', function() { openViewer(stage); });

    if (liveBtn) {
      stage.liveLabel = liveBtn.lastChild.textContent;
      liveBtn.addEventListener('click', function() {
        if (frame) { closeLive(); sync(); return; }
        frame = document.createElement('iframe');
        frame.className = 'stage-frame';
        frame.title = 'Live demo with sample data';
        frame.src = liveBtn.dataset.live;
        screen.appendChild(frame);
        liveBtn.lastChild.textContent = 'Close the demo';
        fit();
        sync();
      });
      new ResizeObserver(fit).observe(screen);
    }

    new IntersectionObserver(function(entries) {
      stage.inView = entries[entries.length - 1].isIntersecting;
      sync();
    }, { threshold: 0.35 }).observe(screen);

    stage.show = show;
    stage.sync = sync;
    stages.push(stage);
    sync();
  });

  // ── Enlarged viewer ──
  var current = null;
  function render() {
    var d = current.thumbs[current.index].dataset;
    var box = viewer.querySelector('.viewer-media');
    var node = document.createElement(d.type === 'video' ? 'video' : 'img');
    if (d.type === 'video') {
      node.muted = true; node.loop = true; node.playsInline = true; node.controls = true;
      node.autoplay = !reduced;
      node.poster = d.poster;
      node.setAttribute('aria-label', d.alt);
    } else {
      node.alt = d.alt;
    }
    node.className = current.el.classList.contains('stage-phone') ? 'is-phone' : 'is-window';
    node.src = d.src;
    box.replaceChildren(node);
    viewer.querySelector('.viewer-caption').textContent = d.alt;
  }
  function step(n) { current.show(current.index + n); render(); }
  function openViewer(stage) {
    current = stage;
    viewer.showModal();
    render();
    stages.forEach(function(s) { s.sync(); });
  }
  if (viewer) {
    viewer.querySelectorAll('[data-view]').forEach(function(b) {
      b.innerHTML = icon(b.dataset.view);
      b.addEventListener('click', function() {
        if (b.dataset.view === 'close') viewer.close();
        else step(b.dataset.view === 'next' ? 1 : -1);
      });
    });
    viewer.addEventListener('click', function(e) { if (e.target === viewer) viewer.close(); });
    viewer.addEventListener('keydown', function(e) {
      if (e.target.tagName === 'VIDEO') return;
      if (e.key === 'ArrowRight') step(1);
      if (e.key === 'ArrowLeft') step(-1);
    });
    viewer.addEventListener('close', function() {
      viewer.querySelector('.viewer-media').replaceChildren();
      stages.forEach(function(s) { s.sync(); });
    });
  }

  // ── Facial recognition: measured coverage per threshold ──
  var DATA = [
    { t: '0.35', matched: 74, marks: 748 },
    { t: '0.40', matched: 73, marks: 683 },
    { t: '0.45', matched: 71, marks: 588 }
  ];
  var range = document.getElementById('fr-threshold');
  if (range) {
    var dots = document.querySelectorAll('#fr-dots i');
    var update = function() {
      var d = DATA[range.value];
      document.getElementById('fr-value').textContent = d.t;
      document.getElementById('fr-matched').textContent = d.matched;
      document.getElementById('fr-marks').textContent = d.marks;
      range.setAttribute('aria-valuetext', d.t);
      dots.forEach(function(dot, i) { dot.classList.toggle('off', i >= d.matched); });
    };
    range.addEventListener('input', update);
    update();
  }
})();

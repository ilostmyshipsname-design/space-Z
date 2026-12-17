(function () {
  'use strict';

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xffffff);

  const camera = new THREE.PerspectiveCamera(45, innerWidth / innerHeight, 0.1, 100);
  let dist = 4.2;
  const target = new THREE.Vector3(0, 0, 0);

  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(innerWidth, innerHeight);
  document.body.appendChild(renderer.domElement);

  const globe = new THREE.Group();
  const R = 1.6;
  const lineMat = new THREE.LineBasicMaterial({ color: 0x3355aa });

  for (let lat = -75; lat <= 75; lat += 15) {
    const phi = THREE.MathUtils.degToRad(90 - lat);
    const r = R * Math.sin(phi);
    const y = R * Math.cos(phi);
    const pts = [];
    for (let a = 0; a <= 72; a++) {
      const t = (a / 72) * Math.PI * 2;
      pts.push(new THREE.Vector3(r * Math.cos(t), y, r * Math.sin(t)));
    }
    globe.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), lineMat));
  }

  for (let lon = 0; lon < 180; lon += 15) {
    const pts = [];
    const axis = new THREE.Vector3(0, 1, 0);
    for (let a = 0; a <= 72; a++) {
      const t = (a / 72) * Math.PI * 2;
      const v = new THREE.Vector3(Math.sin(t), Math.cos(t), 0).multiplyScalar(R);
      v.applyAxisAngle(axis, THREE.MathUtils.degToRad(lon));
      pts.push(v);
    }
    globe.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), lineMat));
  }

  const s = 0.85;
  const py = -0.35;
  const sqMat = new THREE.LineBasicMaterial({ color: 0xd4611e });
  const square = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(-s, py, -s),
    new THREE.Vector3(s, py, -s),
    new THREE.Vector3(s, py, s),
    new THREE.Vector3(-s, py, s),
    new THREE.Vector3(-s, py, -s)
  ]);
  globe.add(new THREE.Line(square, sqMat));

  scene.add(globe);

  const zone = document.getElementById('gestures');
  const active = new Map();
  let lastPinch = 0;

  function rotateGlobe(dx, dy) {
    globe.rotation.y += dx * 0.006;
    globe.rotation.x += dy * 0.006;
  }

  zone.addEventListener('touchstart', function (e) {
    for (const t of e.changedTouches) {
      active.set(t.identifier, { x: t.clientX, y: t.clientY, px: t.clientX, py: t.clientY });
    }
    e.preventDefault();
  }, { passive: false });

  zone.addEventListener('touchmove', function (e) {
    let dx = 0, dy = 0, count = 0;
    for (const t of e.changedTouches) {
      const p = active.get(t.identifier);
      if (!p) continue;
      dx += t.clientX - p.px;
      dy += t.clientY - p.py;
      p.px = t.clientX;
      p.py = t.clientY;
      count++;
    }

    const total = active.size;

    if (total === 1) {
      rotateGlobe(dx, dy);
    } else if (total >= 2) {
      const ids = Array.from(active.keys());
      const a = active.get(ids[0]);
      const b = active.get(ids[1]);
      const pinch = Math.hypot(a.x - b.x, a.y - b.y);
      if (lastPinch > 0) {
        dist = Math.max(2, Math.min(9, dist * (lastPinch / pinch)));
      }
      lastPinch = pinch;
      target.x = Math.max(-1.5, Math.min(1.5, target.x - (dx / count) * 0.0016 * dist));
      target.y = Math.max(-1.5, Math.min(1.5, target.y + (dy / count) * 0.0016 * dist));
    }
    e.preventDefault();
  }, { passive: false });

  function endTouch(e) {
    for (const t of e.changedTouches) {
      active.delete(t.identifier);
    }
    if (active.size < 2) lastPinch = 0;
  }
  zone.addEventListener('touchend', endTouch);
  zone.addEventListener('touchcancel', endTouch);

  let dragging = false;
  let mx = 0, my = 0;
  zone.addEventListener('mousedown', function (e) { dragging = true; mx = e.clientX; my = e.clientY; });
  addEventListener('mousemove', function (e) {
    if (!dragging) return;
    rotateGlobe(e.clientX - mx, e.clientY - my);
    mx = e.clientX; my = e.clientY;
  });
  addEventListener('mouseup', function () { dragging = false; });
  addEventListener('wheel', function (e) {
    dist = Math.max(2, Math.min(9, dist * (1 + e.deltaY * 0.001)));
  }, { passive: true });

  let scale = 1;
  let spinning = false;

  const bSpin = document.getElementById('b-spin');
  bSpin.addEventListener('click', function () {
    spinning = !spinning;
    bSpin.classList.toggle('on', spinning);
  });

  document.getElementById('b-tilt').addEventListener('click', function () {
    globe.rotation.z += Math.PI / 12;
  });
  document.getElementById('b-out').addEventListener('click', function () {
    scale = Math.max(0.4, scale * 0.9);
  });
  document.getElementById('b-in').addEventListener('click', function () {
    scale = Math.min(2.5, scale * 1.1);
  });
  document.getElementById('b-reset').addEventListener('click', function () {
    globe.rotation.set(0, 0, 0);
    scale = 1;
    target.set(0, 0, 0);
    dist = 4.2;
    spinning = false;
    bSpin.classList.remove('on');
  });

  function updateCamera() {
    camera.position.set(target.x, target.y, dist);
    camera.lookAt(target);
  }

  let last = performance.now();
  function tick(now) {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    if (spinning) globe.rotation.y += dt * 0.5;
    globe.scale.setScalar(scale);
    updateCamera();
    renderer.render(scene, camera);
    requestAnimationFrame(tick);
  }

  addEventListener('resize', function () {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
  });

  setTimeout(function () {
    const h = document.getElementById('hint');
    if (h) h.style.opacity = '0';
  }, 6000);

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(function () {});
  }

  updateCamera();
  requestAnimationFrame(tick);
})();

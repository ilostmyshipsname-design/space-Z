(function () {
  'use strict';

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0b0e14);
  scene.fog = new THREE.Fog(0x0b0e14, 8, 30);

  const camera = new THREE.PerspectiveCamera(72, innerWidth / innerHeight, 0.1, 100);
  const EYE = 1.6;
  const player = {
    x: 0, z: 0,
    yaw: 0,
    pitch: 0
  };

  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(innerWidth, innerHeight);
  document.body.appendChild(renderer.domElement);

  function box(w, h, d, color, x, y, z, ry) {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      new THREE.MeshLambertMaterial({ color: color })
    );
    mesh.position.set(x, y, z);
    if (ry) mesh.rotation.y = ry;
    return mesh;
  }

  const ROOM = 12, HALF = ROOM / 2, WALL_H = 3.2;

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(ROOM, ROOM),
    new THREE.MeshLambertMaterial({ color: 0x2a2f3a })
  );
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);

  const ceiling = floor.clone();
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = WALL_H;
  scene.add(ceiling);

  scene.add(box(ROOM, WALL_H, 0.2, 0x39445c, 0, WALL_H / 2, -HALF));
  scene.add(box(ROOM, WALL_H, 0.2, 0x39445c, 0, WALL_H / 2, HALF));
  scene.add(box(0.2, WALL_H, ROOM, 0x45335c, -HALF, WALL_H / 2, 0));
  scene.add(box(0.2, WALL_H, ROOM, 0x45335c, HALF, WALL_H / 2, 0));

  scene.add(box(1.4, 0.9, 1.4, 0x6e5a3a, -3, 0.45, -3.5));
  scene.add(box(1.4, 0.9, 1.4, 0x3a5a6e, 3.2, 0.45, -2));
  scene.add(box(0.8, 2.2, 0.8, 0x5c6e3a, -2, 1.1, 3.8));

  scene.add(new THREE.AmbientLight(0xffffff, 0.55));
  const lamp = new THREE.PointLight(0xfff2d8, 0.9, 22);
  lamp.position.set(0, WALL_H - 0.4, 0);
  scene.add(lamp);

  const lookZone = document.getElementById('look');
  const stick = document.getElementById('stick');
  const knob = document.getElementById('stick-knob');

  const lookState = { id: null, lastX: 0, lastY: 0 };
  const LOOK_SPEED = 0.0032;
  const PITCH_MAX = Math.PI / 2 - 0.05;

  lookZone.addEventListener('touchstart', function (e) {
    const t = e.changedTouches[0];
    lookState.id = t.identifier;
    lookState.lastX = t.clientX;
    lookState.lastY = t.clientY;
    e.preventDefault();
  }, { passive: false });

  lookZone.addEventListener('touchmove', function (e) {
    for (const t of e.changedTouches) {
      if (t.identifier !== lookState.id) continue;
      player.yaw -= (t.clientX - lookState.lastX) * LOOK_SPEED;
      player.pitch -= (t.clientY - lookState.lastY) * LOOK_SPEED;
      player.pitch = Math.max(-PITCH_MAX, Math.min(PITCH_MAX, player.pitch));
      lookState.lastX = t.clientX;
      lookState.lastY = t.clientY;
    }
    e.preventDefault();
  }, { passive: false });

  function endLook(e) {
    for (const t of e.changedTouches) {
      if (t.identifier === lookState.id) lookState.id = null;
    }
  }
  lookZone.addEventListener('touchend', endLook);
  lookZone.addEventListener('touchcancel', endLook);

  const stickState = { id: null, cx: 0, cy: 0, x: 0, y: 0 };
  const STICK_MAX = 48;

  stick.addEventListener('touchstart', function (e) {
    const t = e.changedTouches[0];
    const r = stick.getBoundingClientRect();
    stickState.id = t.identifier;
    stickState.cx = r.left + r.width / 2;
    stickState.cy = r.top + r.height / 2;
    e.preventDefault();
  }, { passive: false });

  stick.addEventListener('touchmove', function (e) {
    for (const t of e.changedTouches) {
      if (t.identifier !== stickState.id) continue;
      let dx = t.clientX - stickState.cx;
      let dy = t.clientY - stickState.cy;
      const len = Math.hypot(dx, dy);
      if (len > STICK_MAX) { dx = (dx / len) * STICK_MAX; dy = (dy / len) * STICK_MAX; }
      stickState.x = dx / STICK_MAX;
      stickState.y = dy / STICK_MAX;
      knob.style.transform = 'translate(calc(-50% + ' + dx + 'px), calc(-50% + ' + dy + 'px))';
    }
    e.preventDefault();
  }, { passive: false });

  function endStick(e) {
    for (const t of e.changedTouches) {
      if (t.identifier === stickState.id) {
        stickState.id = null;
        stickState.x = 0;
        stickState.y = 0;
        knob.style.transform = 'translate(-50%, -50%)';
      }
    }
  }
  stick.addEventListener('touchend', endStick);
  stick.addEventListener('touchcancel', endStick);

  const keys = {};
  addEventListener('keydown', function (e) { keys[e.code] = true; });
  addEventListener('keyup', function (e) { keys[e.code] = false; });

  const SPEED = 3.2;
  const MARGIN = 0.6;
  let last = performance.now();
  const hint = document.getElementById('hint');

  function movePlayer(dt) {
    let fx = 0, fz = 0;
    if (keys['KeyW'] || keys['ArrowUp']) fz -= 1;
    if (keys['KeyS'] || keys['ArrowDown']) fz += 1;
    if (keys['KeyA'] || keys['ArrowLeft']) fx -= 1;
    if (keys['KeyD'] || keys['ArrowRight']) fx += 1;
    fx += stickState.x;
    fz += stickState.y;

    const len = Math.hypot(fx, fz);
    if (len > 1) { fx /= len; fz /= len; }

    const sin = Math.sin(player.yaw), cos = Math.cos(player.yaw);
    const vx = (fx * cos + fz * sin) * SPEED;
    const vz = (fz * cos - fx * sin) * SPEED;

    const nx = player.x + vx * dt;
    const nz = player.z + vz * dt;

    nx = Math.max(-HALF + MARGIN, Math.min(HALF - MARGIN, nx));
    nz = Math.max(-HALF + MARGIN, Math.min(HALF - MARGIN, nz));
    player.x = nx;
    player.z = nz;
  }

  function updateCamera() {
    camera.position.set(player.x, EYE, player.z);
    camera.rotation.order = 'YXZ';
    camera.rotation.y = player.yaw;
    camera.rotation.x = player.pitch;
  }

  function tick(now) {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    movePlayer(dt);
    updateCamera();
    renderer.render(scene, camera);
    requestAnimationFrame(tick);
  }

  addEventListener('resize', function () {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
  });

  setTimeout(function () { hint.style.opacity = '0'; }, 5000);

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(function () {});
  }

  updateCamera();
  requestAnimationFrame(tick);
})();

(function () {
  "use strict";

  const canvas = document.getElementById("code-field-canvas");
  if (!canvas || !window.THREE) return;

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
  camera.position.z = 8;

  const renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: "low-power",
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setClearColor(0x000000, 0);

  const amount = 150;
  const positions = new Float32Array(amount * 3);
  const origins = [];
  const sizes = new Float32Array(amount);
  const colors = new Float32Array(amount * 3);
  const blue = new THREE.Color(0x60a5fa);
  const cyan = new THREE.Color(0x38bdf8);
  const violet = new THREE.Color(0xa78bfa);

  for (let index = 0; index < amount; index += 1) {
    const x = (Math.random() - 0.5) * 13;
    const y = (Math.random() - 0.5) * 7;
    const z = (Math.random() - 0.5) * 4;
    origins.push({ x, y, z });
    positions[index * 3] = x;
    positions[index * 3 + 1] = y;
    positions[index * 3 + 2] = z;
    sizes[index] = index % 17 === 0 ? 0.11 : 0.045 + Math.random() * 0.035;

    const color = index % 17 === 0
      ? violet
      : index % 5 === 0
        ? cyan
        : blue;
    colors[index * 3] = color.r;
    colors[index * 3 + 1] = color.g;
    colors[index * 3 + 2] = color.b;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));

  const material = new THREE.PointsMaterial({
    size: 0.07,
    sizeAttenuation: true,
    vertexColors: true,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });
  scene.add(new THREE.Points(geometry, material));

  const pointer = { x: 0, y: 0 };
  const target = { x: 0, y: 0 };

  function resize() {
    const width = canvas.clientWidth || 1;
    const height = canvas.clientHeight || 1;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }

  function move(event) {
    target.x = (event.clientX / window.innerWidth - 0.5) * 2;
    target.y = (event.clientY / window.innerHeight - 0.5) * 2;
  }

  function render(time) {
    const elapsed = time * 0.00035;
    pointer.x += (target.x - pointer.x) * 0.04;
    pointer.y += (target.y - pointer.y) * 0.04;

    for (let index = 0; index < amount; index += 1) {
      const origin = origins[index];
      const dx = origin.x / 6 - pointer.x;
      const dy = origin.y / 4 - pointer.y;
      const distance = Math.sqrt(dx * dx + dy * dy);
      const influence = Math.max(0, 1 - distance / 0.85);
      const push = reduceMotion ? 0 : influence * influence * 0.22;
      const wave = reduceMotion ? 0 : Math.sin(elapsed + index * 0.47) * 0.018;

      positions[index * 3] = origin.x + dx * push;
      positions[index * 3 + 1] = origin.y + dy * push + wave;
      positions[index * 3 + 2] = origin.z + influence * 0.25;
    }

    geometry.attributes.position.needsUpdate = true;
    scene.rotation.y += (pointer.x * 0.035 - scene.rotation.y) * 0.02;
    scene.rotation.x += (-pointer.y * 0.025 - scene.rotation.x) * 0.02;
    renderer.render(scene, camera);
    requestAnimationFrame(render);
  }

  window.addEventListener("resize", resize, { passive: true });
  window.addEventListener("pointermove", move, { passive: true });
  resize();
  requestAnimationFrame(render);
})();

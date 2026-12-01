(function () {
  "use strict";

  const canvas = document.getElementById("academic-orbit");
  if (!canvas || !window.THREE) return;

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
  camera.position.set(0, 0, 8);

  const renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: "low-power",
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
  renderer.setClearColor(0x000000, 0);

  const constellation = new THREE.Group();
  scene.add(constellation);

  const points = [];
  const palette = [0x60a5fa, 0x38bdf8, 0xa78bfa, 0xf59e0b, 0x34d399];
  const count = 34;

  for (let i = 0; i < count; i += 1) {
    const angle = (i / count) * Math.PI * 2;
    const ring = i % 3;
    const radius = 1.25 + ring * 0.72;
    const point = new THREE.Vector3(
      Math.cos(angle) * radius,
      Math.sin(angle) * radius * 0.72,
      (ring - 1) * 0.42 + Math.sin(angle * 2) * 0.18
    );
    points.push(point);

    const geometry = new THREE.SphereGeometry(i % 7 === 0 ? 0.085 : 0.045, 10, 8);
    const material = new THREE.MeshBasicMaterial({
      color: palette[i % palette.length],
      transparent: true,
      opacity: i % 7 === 0 ? 0.95 : 0.7,
    });
    const node = new THREE.Mesh(geometry, material);
    node.position.copy(point);
    constellation.add(node);
  }

  const linePositions = [];
  for (let i = 0; i < points.length; i += 1) {
    const next = points[(i + 1) % points.length];
    linePositions.push(points[i].x, points[i].y, points[i].z, next.x, next.y, next.z);
    if (i % 3 === 0) {
      const cross = points[(i + 7) % points.length];
      linePositions.push(points[i].x, points[i].y, points[i].z, cross.x, cross.y, cross.z);
    }
  }

  const lines = new THREE.LineSegments(
    new THREE.BufferGeometry().setAttribute(
      "position",
      new THREE.Float32BufferAttribute(linePositions, 3)
    ),
    new THREE.LineBasicMaterial({
      color: 0x3b82f6,
      transparent: true,
      opacity: 0.22,
    })
  );
  constellation.add(lines);

  const core = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.48, 1),
    new THREE.MeshBasicMaterial({
      color: 0x60a5fa,
      wireframe: true,
      transparent: true,
      opacity: 0.62,
    })
  );
  constellation.add(core);

  const pointer = { x: 0, y: 0 };
  let frame = 0;

  function resize() {
    const width = canvas.clientWidth || 1;
    const height = canvas.clientHeight || 1;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }

  function onPointerMove(event) {
    pointer.x = (event.clientX / window.innerWidth - 0.5) * 2;
    pointer.y = (event.clientY / window.innerHeight - 0.5) * 2;
  }

  function render() {
    frame += 1;
    constellation.rotation.y += reducedMotion ? 0 : 0.0017;
    constellation.rotation.x += (pointer.y * 0.12 - constellation.rotation.x) * 0.025;
    constellation.rotation.z += (pointer.x * 0.08 - constellation.rotation.z) * 0.025;
    core.rotation.x += reducedMotion ? 0 : 0.004;
    core.rotation.y -= reducedMotion ? 0 : 0.006;
    renderer.render(scene, camera);
    if (!reducedMotion || frame === 1) requestAnimationFrame(render);
  }

  window.addEventListener("resize", resize, { passive: true });
  window.addEventListener("pointermove", onPointerMove, { passive: true });
  resize();
  render();
})();

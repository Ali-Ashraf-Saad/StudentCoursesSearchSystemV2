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
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
  renderer.setClearColor(0x000000, 0);

  const orb = new THREE.Group();
  scene.add(orb);

  const palette = [
    new THREE.Color(0x60a5fa),
    new THREE.Color(0x38bdf8),
    new THREE.Color(0xa78bfa),
    new THREE.Color(0x34d399),
  ];
  const pointer = { x: 0, y: 0 };
  const target = { x: 0, y: 0 };

  function createParticleLayer(count, radius, shellDepth, size, opacity, phase) {
    const positions = new Float32Array(count * 3);
    const origins = [];
    const colors = new Float32Array(count * 3);

    for (let index = 0; index < count; index += 1) {
      const y = 1 - (index / (count - 1)) * 2;
      const ringRadius = Math.sqrt(Math.max(0, 1 - y * y));
      const theta = Math.PI * (3 - Math.sqrt(5)) * index + phase;
      const jitter = (Math.random() - 0.5) * shellDepth;
      const origin = {
        x: Math.cos(theta) * ringRadius * radius + jitter,
        y: y * radius + jitter,
        z: Math.sin(theta) * ringRadius * radius + jitter,
      };
      origins.push(origin);
      positions[index * 3] = origin.x;
      positions[index * 3 + 1] = origin.y;
      positions[index * 3 + 2] = origin.z;

      const color = palette[index % palette.length];
      colors[index * 3] = color.r;
      colors[index * 3 + 1] = color.g;
      colors[index * 3 + 2] = color.b;
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    const material = new THREE.PointsMaterial({
      size,
      sizeAttenuation: true,
      vertexColors: true,
      transparent: true,
      opacity,
      depthWrite: false,
    });
    const points = new THREE.Points(geometry, material);
    orb.add(points);
    return { points, positions, origins };
  }

  const sphere = createParticleLayer(240, 2.25, 0.08, 0.065, 0.62, 0);
  const innerSphere = createParticleLayer(75, 1.25, 0.04, 0.09, 0.48, 1.8);

  function createOrbit(count, radius, tilt, color, pointSize) {
    const positions = new Float32Array(count * 3);
    const origins = [];
    const colors = new Float32Array(count * 3);
    const orbitColor = new THREE.Color(color);

    for (let index = 0; index < count; index += 1) {
      const angle = (index / count) * Math.PI * 2;
      const origin = {
        x: Math.cos(angle) * radius,
        y: Math.sin(angle) * radius * Math.cos(tilt),
        z: Math.sin(angle) * radius * Math.sin(tilt),
      };
      origins.push(origin);
      positions[index * 3] = origin.x;
      positions[index * 3 + 1] = origin.y;
      positions[index * 3 + 2] = origin.z;
      colors[index * 3] = orbitColor.r;
      colors[index * 3 + 1] = orbitColor.g;
      colors[index * 3 + 2] = orbitColor.b;
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    const points = new THREE.Points(
      geometry,
      new THREE.PointsMaterial({
        size: pointSize,
        sizeAttenuation: true,
        vertexColors: true,
        transparent: true,
        opacity: 0.7,
        depthWrite: false,
      })
    );
    orb.add(points);
    return { points, positions, origins };
  }

  const orbitA = createOrbit(100, 2.95, 0.35, 0x38bdf8, 0.075);
  const orbitB = createOrbit(82, 3.2, -0.72, 0xa78bfa, 0.06);

  const core = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.36, 1),
    new THREE.MeshBasicMaterial({
      color: 0x60a5fa,
      wireframe: true,
      transparent: true,
      opacity: 0.42,
    })
  );
  orb.add(core);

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

  function deform(layer, influenceScale) {
    const { positions, origins } = layer;
    for (let index = 0; index < origins.length; index += 1) {
      const origin = origins[index];
      const dx = origin.x / 3.6 - pointer.x;
      const dy = origin.y / 3.2 - pointer.y;
      const distance = Math.sqrt(dx * dx + dy * dy);
      const influence = Math.max(0, 1 - distance / 0.7) * influenceScale;
      positions[index * 3] = origin.x + dx * influence;
      positions[index * 3 + 1] = origin.y + dy * influence;
      positions[index * 3 + 2] = origin.z + influence * 0.8;
    }
    layer.points.geometry.attributes.position.needsUpdate = true;
  }

  function render(time) {
    const elapsed = time * 0.00025;
    pointer.x += (target.x - pointer.x) * 0.035;
    pointer.y += (target.y - pointer.y) * 0.035;

    if (!reduceMotion) {
      deform(sphere, 0.3);
      deform(innerSphere, 0.18);
    }

    orb.rotation.y += (pointer.x * 0.12 - orb.rotation.y) * 0.02;
    orb.rotation.x += (-pointer.y * 0.08 - orb.rotation.x) * 0.02;
    sphere.points.rotation.y = elapsed * 0.16;
    innerSphere.points.rotation.y = -elapsed * 0.3;
    orbitA.points.rotation.z = elapsed * 0.35;
    orbitB.points.rotation.x = elapsed * 0.25;
    core.rotation.x = elapsed * 0.5;
    core.rotation.y = -elapsed * 0.7;

    renderer.render(scene, camera);
    requestAnimationFrame(render);
  }

  window.addEventListener("resize", resize, { passive: true });
  window.addEventListener("pointermove", move, { passive: true });
  resize();
  requestAnimationFrame(render);
})();

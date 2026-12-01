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

  const columns = 22;
  const rows = 12;
  const amount = columns * rows;
  const spacingX = 0.52;
  const spacingY = 0.46;
  const positions = new Float32Array(amount * 3);
  const origins = [];
  const colors = new Float32Array(amount * 3);
  const sizes = new Float32Array(amount);
  const blue = new THREE.Color(0x60a5fa);
  const cyan = new THREE.Color(0x38bdf8);
  const violet = new THREE.Color(0xa78bfa);

  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const index = row * columns + column;
      const x = (column - (columns - 1) / 2) * spacingX;
      const y = (row - (rows - 1) / 2) * spacingY;
      const z = ((row + column) % 4) * 0.035;
      origins.push({ x, y, z });
      positions[index * 3] = x;
      positions[index * 3 + 1] = y;
      positions[index * 3 + 2] = z;
      sizes[index] = (row + column) % 11 === 0 ? 0.12 : 0.075;

      const color = (row + column) % 11 === 0
        ? violet
        : (row * 3 + column) % 7 === 0
          ? cyan
          : blue;
      colors[index * 3] = color.r;
      colors[index * 3 + 1] = color.g;
      colors[index * 3 + 2] = color.b;
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("aColor", new THREE.BufferAttribute(colors, 3));
  geometry.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));

  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexColors: true,
    uniforms: {
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 1.5) },
    },
    vertexShader: `
      attribute vec3 aColor;
      attribute float aSize;
      varying vec3 vColor;
      uniform float uPixelRatio;

      void main() {
        vColor = aColor;
        vec4 modelPosition = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * modelPosition;
        gl_PointSize = aSize * uPixelRatio * (330.0 / -modelPosition.z);
      }
    `,
    fragmentShader: `
      varying vec3 vColor;

      void main() {
        float distanceFromCenter = distance(gl_PointCoord, vec2(0.5));
        float edge = 1.0 - smoothstep(0.42, 0.5, distanceFromCenter);
        if (edge <= 0.0) discard;
        gl_FragColor = vec4(vColor, edge * 0.72);
      }
    `,
  });

  const points = new THREE.Points(geometry, material);
  scene.add(points);

  const pointer = { x: 0, y: 0 };
  const pulse = { x: 0, y: 0, started: -Infinity };
  const clock = new THREE.Clock();

  function resize() {
    const width = canvas.clientWidth || 1;
    const height = canvas.clientHeight || 1;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    material.uniforms.uPixelRatio.value = Math.min(window.devicePixelRatio || 1, 1.5);
  }

  function getWorldPointer(event) {
    return {
      x: (event.clientX / window.innerWidth - 0.5) * columns * spacingX,
      y: -(event.clientY / window.innerHeight - 0.5) * rows * spacingY,
    };
  }

  function move(event) {
    const world = getWorldPointer(event);
    pointer.x = world.x;
    pointer.y = world.y;
  }

  function press(event) {
    const world = getWorldPointer(event);
    pulse.x = world.x;
    pulse.y = world.y;
    pulse.started = clock.getElapsedTime();
  }

  function render() {
    const elapsed = clock.getElapsedTime();
    const pulseAge = elapsed - pulse.started;

    for (let index = 0; index < amount; index += 1) {
      const origin = origins[index];
      const dx = origin.x - pointer.x;
      const dy = origin.y - pointer.y;
      const distance = Math.sqrt(dx * dx + dy * dy);
      const mouseInfluence = reduceMotion ? 0 : Math.max(0, 1 - distance / 1.35);
      const mousePush = mouseInfluence * mouseInfluence * 0.22;

      const pulseDistance = Math.sqrt(
        (origin.x - pulse.x) ** 2 + (origin.y - pulse.y) ** 2
      );
      const pulseWave = reduceMotion || pulseAge < 0
        ? 0
        : Math.max(0, 1 - Math.abs(pulseDistance - pulseAge * 2.5) / 0.42);
      const wavePush = pulseWave * 0.18;
      const normalX = distance > 0 ? dx / distance : 0;
      const normalY = distance > 0 ? dy / distance : 0;
      const rippleX = pulseDistance > 0 ? (origin.x - pulse.x) / pulseDistance : 0;
      const rippleY = pulseDistance > 0 ? (origin.y - pulse.y) / pulseDistance : 0;

      positions[index * 3] = origin.x + normalX * mousePush + rippleX * wavePush;
      positions[index * 3 + 1] = origin.y + normalY * mousePush + rippleY * wavePush;
      positions[index * 3 + 2] = origin.z + (mouseInfluence + pulseWave) * 0.18;
    }

    geometry.attributes.position.needsUpdate = true;
    points.rotation.y += (pointer.x * 0.008 - points.rotation.y) * 0.02;
    points.rotation.x += (-pointer.y * 0.006 - points.rotation.x) * 0.02;
    renderer.render(scene, camera);
    requestAnimationFrame(render);
  }

  window.addEventListener("resize", resize, { passive: true });
  window.addEventListener("pointermove", move, { passive: true });
  window.addEventListener("pointerdown", press, { passive: true });
  resize();
  requestAnimationFrame(render);
})();

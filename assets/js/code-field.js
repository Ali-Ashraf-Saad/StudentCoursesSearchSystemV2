(function () {
  "use strict";

  const canvas = document.getElementById("code-field-canvas");
  if (!canvas || !window.THREE) return;

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
  camera.position.z = 8;

  const renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: "low-power",
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setClearColor(0x000000, 0);

  const field = new THREE.Group();
  scene.add(field);

  const snippets = [
    ["const course = await search()", 0x60a5fa],
    ["if (gpa >= 2.0)", 0x34d399],
    ["exam.room = 'B-204'", 0xf59e0b],
    ["SELECT * FROM courses", 0xa78bfa],
    ["<StudentPortal />", 0x38bdf8],
    ["term: '2026/2027'", 0x60a5fa],
    ["function calculateGPA()", 0x34d399],
    ["return committee.schedule", 0xf59e0b],
    ["git commit -m 'study'", 0xa78bfa],
    ["{ department: 'CS' }", 0x38bdf8],
    ["Array.from(subjects)", 0x60a5fa],
    ["// keep learning", 0xf59e0b],
  ];

  function makeCodeTexture(text, color) {
    const codeCanvas = document.createElement("canvas");
    codeCanvas.width = 560;
    codeCanvas.height = 72;
    const context = codeCanvas.getContext("2d");
    context.font = "600 24px monospace";
    context.fillStyle = "#0f172a";
    context.fillRect(0, 0, codeCanvas.width, codeCanvas.height);
    context.strokeStyle = "rgba(148, 163, 184, 0.24)";
    context.strokeRect(0.5, 0.5, codeCanvas.width - 1, codeCanvas.height - 1);
    context.fillStyle = "#" + color.toString(16).padStart(6, "0");
    context.fillText(text, 24, 45);
    return new THREE.CanvasTexture(codeCanvas);
  }

  const anchors = [];
  snippets.forEach(([text, color], index) => {
    const material = new THREE.SpriteMaterial({
      map: makeCodeTexture(text, color),
      transparent: true,
      opacity: index % 4 === 0 ? 0.68 : 0.34,
      depthWrite: false,
    });
    const sprite = new THREE.Sprite(material);
    const angle = (index / snippets.length) * Math.PI * 2;
    const radius = 2.2 + (index % 3) * 0.75;
    sprite.position.set(
      Math.cos(angle) * radius * 1.35,
      Math.sin(angle) * radius * 0.72,
      (index % 5) - 2
    );
    sprite.scale.set(2.35, 0.3, 1);
    field.add(sprite);
    anchors.push(sprite.position.clone());
  });

  const linePositions = [];
  for (let index = 0; index < anchors.length; index += 1) {
    const next = anchors[(index + 1) % anchors.length];
    linePositions.push(
      anchors[index].x, anchors[index].y, anchors[index].z,
      next.x, next.y, next.z
    );
    if (index % 3 === 0) {
      const linked = anchors[(index + 4) % anchors.length];
      linePositions.push(
        anchors[index].x, anchors[index].y, anchors[index].z,
        linked.x, linked.y, linked.z
      );
    }
  }

  field.add(new THREE.LineSegments(
    new THREE.BufferGeometry().setAttribute(
      "position",
      new THREE.Float32BufferAttribute(linePositions, 3)
    ),
    new THREE.LineBasicMaterial({
      color: 0x3b82f6,
      transparent: true,
      opacity: 0.16,
    })
  ));

  const pointer = { x: 0, y: 0 };

  function resize() {
    const width = canvas.clientWidth || 1;
    const height = canvas.clientHeight || 1;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }

  function move(event) {
    pointer.x = (event.clientX / window.innerWidth - 0.5) * 2;
    pointer.y = (event.clientY / window.innerHeight - 0.5) * 2;
  }

  function render() {
    field.rotation.y += (pointer.x * 0.12 - field.rotation.y) * 0.025;
    field.rotation.x += (-pointer.y * 0.08 - field.rotation.x) * 0.025;
    if (!reducedMotion) field.rotation.z += 0.00035;
    renderer.render(scene, camera);
    if (!reducedMotion) requestAnimationFrame(render);
  }

  window.addEventListener("resize", resize, { passive: true });
  window.addEventListener("pointermove", move, { passive: true });
  resize();
  render();
})();

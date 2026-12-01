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
    ["GPA", 0x60a5fa],
    ["SQL", 0xa78bfa],
    ["exam", 0xf59e0b],
    ["CS", 0x34d399],
  ];

  function makeCodeTexture(text, color) {
    const codeCanvas = document.createElement("canvas");
    codeCanvas.width = 280;
    codeCanvas.height = 72;
    const context = codeCanvas.getContext("2d");
    context.font = "700 25px monospace";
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
    const angle = (index / snippets.length) * Math.PI * 2 + Math.PI / 4;
    const radius = 2.55;
    sprite.position.set(
      Math.cos(angle) * radius * 1.35,
      Math.sin(angle) * radius * 0.72,
      index % 2 === 0 ? -0.35 : 0.35
    );
    sprite.scale.set(1.15, 0.3, 1);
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

  function makeGlyphTexture(text) {
    const glyphCanvas = document.createElement("canvas");
    glyphCanvas.width = 360;
    glyphCanvas.height = 180;
    const context = glyphCanvas.getContext("2d");
    context.font = "700 132px monospace";
    context.fillStyle = "#60a5fa";
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText(text, 180, 90);
    return new THREE.CanvasTexture(glyphCanvas);
  }

  const glyph = new THREE.Sprite(new THREE.SpriteMaterial({
    map: makeGlyphTexture(">_"),
    transparent: true,
    opacity: 0.8,
    depthWrite: false,
  }));
  glyph.scale.set(1.65, 0.82, 1);
  glyph.position.z = 0.45;
  field.add(glyph);

  const bracketMaterial = new THREE.LineBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.3,
  });
  const bracketPoints = [
    new THREE.Vector3(-1.0, 0.9, 0),
    new THREE.Vector3(-1.25, 0.9, 0),
    new THREE.Vector3(-1.45, 0.55, 0),
    new THREE.Vector3(-1.45, -0.55, 0),
    new THREE.Vector3(-1.25, -0.9, 0),
    new THREE.Vector3(-1.0, -0.9, 0),
    new THREE.Vector3(1.0, 0.9, 0),
    new THREE.Vector3(1.25, 0.9, 0),
    new THREE.Vector3(1.45, 0.55, 0),
    new THREE.Vector3(1.45, -0.55, 0),
    new THREE.Vector3(1.25, -0.9, 0),
    new THREE.Vector3(1.0, -0.9, 0),
  ];
  field.add(new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(bracketPoints),
    bracketMaterial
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
    field.rotation.y += (pointer.x * 0.1 - field.rotation.y) * 0.025;
    field.rotation.x += (-pointer.y * 0.06 - field.rotation.x) * 0.025;
    if (!reducedMotion) {
      field.rotation.z += 0.00018;
      glyph.material.opacity = 0.66 + Math.sin(Date.now() * 0.003) * 0.14;
    }
    renderer.render(scene, camera);
    if (!reducedMotion) requestAnimationFrame(render);
  }

  window.addEventListener("resize", resize, { passive: true });
  window.addEventListener("pointermove", move, { passive: true });
  resize();
  render();
})();

/*! © 2026 Mustafa Sabri Doğruyol — msabridogruyol.com. Tüm hakları saklıdır.
    İzinsiz kopyalanamaz, çoğaltılamaz, yapay zekâ eğitiminde kullanılamaz. Koşullar: https://msabridogruyol.com/kullanim.html */
/* Veri Köprüsü — 3B il haritası (three.js)
   Derleme: npx esbuild src/vk3d.src.js --bundle --format=esm --minify --outfile=assets/vk3d.js
   Her il, SVG sınırından katı bir prizmaya dönüştürülür; yükseklik ve renk değeri gösterir. */
import {
  WebGLRenderer, Scene, PerspectiveCamera, HemisphereLight, DirectionalLight, AmbientLight, Group, Shape, Vector2,
  ExtrudeGeometry, MeshStandardMaterial, Mesh, EdgesGeometry, LineSegments, LineBasicMaterial, Raycaster, Color,
  PlaneGeometry, ShadowMaterial, PCFShadowMap, SRGBColorSpace
} from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

function parseRings(d) {
  return d.split('M').filter(Boolean).map(function (seg) {
    return seg.replace(/Z/g, '').trim().split(/[\sL]+/).filter(Boolean).map(function (p) { var xy = p.split(','); return [+xy[0], +xy[1]]; });
  }).filter(function (r) { return r.length >= 3; });
}

export function create(host, map, cb) {
  cb = cb || {};
  var vb = map.viewBox.split(' ').map(Number), W = vb[2], H = vb[3], cx = W / 2, cy = H / 2;
  var renderer = new WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = PCFShadowMap;
  host.appendChild(renderer.domElement);

  var scene = new Scene();
  var camera = new PerspectiveCamera(32, 1, 1, 6000);
  camera.position.set(0, 760, 820);
  var controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true; controls.dampingFactor = 0.08;
  controls.maxPolarAngle = 1.32;

  scene.add(new HemisphereLight(0xffffff, 0x8890a8, 1.25));
  scene.add(new AmbientLight(0xffffff, 0.25));
  var sun = new DirectionalLight(0xffffff, 1.9);
  sun.position.set(-380, 700, 420); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  var sc = sun.shadow.camera; sc.left = -620; sc.right = 620; sc.top = 380; sc.bottom = -380; sc.near = 10; sc.far = 2200;
  scene.add(sun);

  var ground = new Mesh(new PlaneGeometry(W * 1.6, H * 2.2), new ShadowMaterial({ opacity: 0.16 }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = -0.5; ground.receiveShadow = true; scene.add(ground);

  var group = new Group(); group.rotation.x = -Math.PI / 2; scene.add(group);
  var MAXH = 120, MINH = 3;
  var items = map.iller.map(function (il, i) {
    var shapes = parseRings(il.d).map(function (ring) {
      return new Shape(ring.map(function (p) { return new Vector2(p[0] - cx, -(p[1] - cy)); }));
    });
    var geo = new ExtrudeGeometry(shapes, { depth: 1, bevelEnabled: false });
    var mat = new MeshStandardMaterial({ color: 0xcccccc, roughness: 0.62, metalness: 0.04 });
    var mesh = new Mesh(geo, mat); mesh.castShadow = true; mesh.receiveShadow = true;
    mesh.scale.z = MINH; mesh.userData.i = i;
    var edges = new LineSegments(new EdgesGeometry(geo, 20), new LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55 }));
    mesh.add(edges);
    group.add(mesh);
    return { mesh: mesh, edges: edges, target: MINH };
  });

  var hovered = null, sel = null, edgeCol = new Color(0xffffff), selCol = new Color(0x7d1d33);
  function paintEmissive() {
    items.forEach(function (it, i) {
      var m = it.mesh.material;
      m.emissive.set(i === sel ? 0x7d1d33 : 0x000000);
      m.emissiveIntensity = i === sel ? 0.55 : (i === hovered ? 0.0 : 0);
      if (i === hovered && i !== sel) { m.emissive.set(0xffffff); m.emissiveIntensity = 0.18; }
      it.edges.material.color.copy(i === sel ? selCol : edgeCol);
      it.edges.material.opacity = i === sel ? 1 : 0.55;
    });
  }

  // Etkileşim
  var ray = new Raycaster(), ptr = new Vector2(), down = null;
  function pick(e) {
    var r = renderer.domElement.getBoundingClientRect();
    ptr.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
    ray.setFromCamera(ptr, camera);
    var hit = ray.intersectObjects(items.map(function (it) { return it.mesh; }), false)[0];
    return hit ? hit.object.userData.i : null;
  }
  renderer.domElement.addEventListener('pointermove', function (e) {
    var i = pick(e);
    if (i !== hovered) { hovered = i; paintEmissive(); }
    if (cb.onHover) cb.onHover(i, e.clientX, e.clientY);
  });
  renderer.domElement.addEventListener('pointerleave', function () { hovered = null; paintEmissive(); if (cb.onHover) cb.onHover(null); });
  renderer.domElement.addEventListener('pointerdown', function (e) { down = [e.clientX, e.clientY]; });
  renderer.domElement.addEventListener('pointerup', function (e) {
    if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 5) { var i = pick(e); if (i != null && cb.onClick) cb.onClick(i); }
    down = null;
  });

  // Haritanın tamamını kadraja sığdır (en-boy oranına göre uzaklık)
  var TILT = 0.78; // dikeyden açı (radyan)
  function frame() {
    var vf = camera.fov * Math.PI / 180, hf = 2 * Math.atan(Math.tan(vf / 2) * camera.aspect);
    var dW = (W * 0.56) / Math.tan(hf / 2), dH = (H * 0.62 + MAXH * 0.5) / Math.tan(vf / 2);
    var dist = Math.max(dW, dH) * 1.02;
    camera.position.set(0, Math.cos(TILT) * dist, Math.sin(TILT) * dist);
    controls.target.set(0, MAXH * 0.15, 0); controls.update();
    controls.maxDistance = dist * 2.2; controls.minDistance = dist * 0.35;
  }
  var framed = false;
  function resize() {
    var w = host.clientWidth, h = host.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
    if (!framed) { frame(); framed = true; }
  }
  var ro = new ResizeObserver(resize); ro.observe(host); resize();

  var alive = true;
  (function loop() {
    if (!alive) return;
    requestAnimationFrame(loop);
    if (!host.offsetParent) return;
    items.forEach(function (it) { var z = it.mesh.scale.z; if (Math.abs(it.target - z) > 0.05) it.mesh.scale.z = z + (it.target - z) * 0.12; });
    controls.update();
    renderer.render(scene, camera);
  })();

  return {
    update: function (o) {
      items.forEach(function (it, i) {
        var h = o.heights[i];
        it.target = h == null ? MINH : MINH + Math.max(0, Math.min(1, h)) * MAXH;
        it.mesh.material.color.set(o.colors[i] || '#cccccc');
      });
      edgeCol.set(o.dark ? 0x0c1128 : 0xffffff);
      sel = o.sel == null ? null : o.sel;
      ground.material.opacity = o.dark ? 0.35 : 0.16;
      paintEmissive();
    },
    dispose: function () { alive = false; ro.disconnect(); controls.dispose(); renderer.dispose(); renderer.domElement.remove(); }
  };
}

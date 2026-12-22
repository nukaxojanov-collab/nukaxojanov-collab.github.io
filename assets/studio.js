"use strict";
(function () {
  const $ = (id) => document.getElementById(id);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const saveData = navigator.connection && navigator.connection.saveData;

  // Hero clip: muted, loaded only when visible; poster stays with reduced motion or data saver.
  const clip = $("heroClip");
  if (clip && !reduced && !saveData && "IntersectionObserver" in window) {
    new IntersectionObserver(([e]) => {
      if (e.isIntersecting) {
        if (!clip.src) clip.src = clip.dataset.src;
        clip.play().catch(() => {});
      } else clip.pause();
    }).observe(clip);
  }

  // Player: video is requested only after a click.
  const dlg = $("player"), video = $("playerVideo");
  document.querySelectorAll("[data-video] button").forEach((btn) => {
    btn.addEventListener("click", () => {
      const src = btn.parentElement.dataset.video;
      if (!dlg.showModal) { location.href = src; return; }
      video.src = src;
      dlg.showModal();
      video.play().catch(() => {});
    });
  });
  const stop = () => { video.pause(); video.removeAttribute("src"); video.load(); };
  $("playerClose").addEventListener("click", () => dlg.close());
  dlg.addEventListener("close", stop);
  dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); });

  // 3D viewer: three.js and the model load on demand.
  const stage = $("stage"), load = $("load3d"), reset = $("reset3d"), msg = $("stageMsg");
  const webgl = (() => { try { const c = document.createElement("canvas"); return !!(c.getContext("webgl2") || c.getContext("webgl")); } catch { return false; } })();
  if (!webgl) { load.hidden = true; msg.textContent = "3D недоступно в этом браузере, показан рендер."; return; }

  load.addEventListener("click", async () => {
    load.disabled = true;
    load.textContent = "Загрузка…";
    try {
      const [THREE, { OrbitControls }, { GLTFLoader }, { RoomEnvironment }] = await Promise.all([
        import("three"),
        import("three/addons/controls/OrbitControls.js"),
        import("three/addons/loaders/GLTFLoader.js"),
        import("three/addons/environments/RoomEnvironment.js"),
      ]);
      const gltf = await new GLTFLoader().loadAsync("helmet-demo/helmet.glb");
      const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      renderer.setPixelRatio(Math.min(devicePixelRatio, matchMedia("(max-width: 900px)").matches ? 1.5 : 2));
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 0.85;
      const scene = new THREE.Scene();
      scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
      const key = new THREE.DirectionalLight(0xfff2e0, 1.6); key.position.set(-1.5, 2.2, 2); scene.add(key);
      const rim = new THREE.DirectionalLight(0x9fc4ff, 1.2); rim.position.set(2, 1.2, -2); scene.add(rim);

      // frame the model from its bounding sphere, whatever its units are
      const model = gltf.scene;
      const sphere = new THREE.Box3().setFromObject(model).getBoundingSphere(new THREE.Sphere());
      model.position.sub(sphere.center);
      scene.add(model);
      const camera = new THREE.PerspectiveCamera(32, 1, sphere.radius / 50, sphere.radius * 40);
      const controls = new OrbitControls(camera, renderer.domElement);
      controls.enableDamping = true;
      controls.enablePan = false;
      controls.autoRotate = !reduced;
      controls.autoRotateSpeed = 1.1;
      controls.minDistance = sphere.radius * 1.6;
      controls.maxDistance = sphere.radius * 7;
      const home = () => {
        const fit = sphere.radius / Math.sin((camera.fov * Math.PI) / 360);
        const d = fit * (camera.aspect < 1 ? 1.05 / camera.aspect : 1.05);
        camera.position.set(0.66, 0.34, 0.67).normalize().multiplyScalar(d);
        controls.target.set(0, 0, 0);
        controls.update();
      };

      $("stagePoster").remove();
      load.remove();
      stage.prepend(renderer.domElement);
      renderer.domElement.setAttribute("aria-label", "Интерактивная 3D-модель каски");
      const size = () => {
        const w = stage.clientWidth, h = stage.clientHeight;
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
      };
      size(); home();
      new ResizeObserver(size).observe(stage);
      const frame = () => { controls.update(); renderer.render(scene, camera); };
      // render only while the stage is on screen and the tab is visible
      let onScreen = true;
      const run = () => renderer.setAnimationLoop(onScreen && !document.hidden ? frame : null);
      new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; run(); }).observe(stage);
      document.addEventListener("visibilitychange", run);
      controls.addEventListener("start", () => { controls.autoRotate = false; });
      reset.disabled = false;
      reset.addEventListener("click", home);
      msg.textContent = "Мышь или палец — вращение, колесо или щипок — масштаб";
      run();
    } catch (e) {
      console.error(e);
      load.disabled = false;
      load.textContent = "Открыть в 3D";
      msg.textContent = "Не удалось загрузить модель. Попробуйте ещё раз.";
    }
  });
})();

// тут просто флаг: можно ли уже показать 3d
// до старта false, после старта true
let threeStarted = false;

function setThreeStarted(value) {
  threeStarted = value;
}

// ждем полной загрузки страницы
window.addEventListener('DOMContentLoaded', initThreeJS);

function initThreeJS() {
  // короче ждем, пока p5 уже создаст свой холст
  // раньше three.js не стартуем, а то слои поедут
  const waitForP5 = setInterval(() => {
    const p5Canvas = document.getElementById('p5-canvas');
    const posterStage = document.getElementById('poster-stage');

    if (p5Canvas && posterStage) {
      clearInterval(waitForP5);
      startThreeJS(posterStage);
    }
  }, 100);
}

function startThreeJS(posterStage) {
  // сцена three.js
  const scene = new THREE.Scene();
  scene.background = null;

  // камера
  // если трогать позицию камеры — объект будет по-другому восприниматься
  const camera = new THREE.PerspectiveCamera(50, 1080 / 1527, 0.1, 1000);
  camera.position.set(0, -10, 200);

  // рендерер
  const renderer = new THREE.WebGLRenderer({
    antialias: true,            // сглаживание
    alpha: true,                // прозрачный фон
    preserveDrawingBuffer: true // нужно для сохранения png
  });

  // это лучше так и оставить
  renderer.setPixelRatio(1);

  // размер 3d-слоя = размер постера
  renderer.setSize(1080, 1527, false);

  // цветовое пространство
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  // киношная тональная компрессия
  renderer.toneMapping = THREE.ACESFilmicToneMapping;

  // тут общая яркость 3d
  // если захочется темнее или светлее — меняй это число
  renderer.toneMappingExposure = 1.8;

  // втыкаем three canvas в html
  renderer.domElement.id = 'three-canvas';
  posterStage.appendChild(renderer.domElement);

  // orbit controls
  const controls = new THREE.OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.05;
  controls.enableZoom = false; // зум выключен
  controls.enablePan = false;  // сдвиг выключен

  // ограничиваем вертикальное движение
  controls.minPolarAngle = Math.PI / 2;
  controls.maxPolarAngle = Math.PI / 2;

  // ======================
  // ТУТ СВЕТ
  // если 3d слишком белая / слишком черная — крути тут
  // ======================

  // общий мягкий свет
  const ambientLight = new THREE.AmbientLight(0xffffff, 0.82);
  scene.add(ambientLight);

  // главный свет
  const dirLight = new THREE.DirectionalLight(0xffffff, 0.88);
  dirLight.position.set(4.5, 5, 6);
  scene.add(dirLight);

  // задняя подсветка
  const backLight = new THREE.DirectionalLight(0xd9d9d9, 0.44);
  backLight.position.set(-4, -4, -6);
  scene.add(backLight);

  // верхняя мягкая подсветка
  const fillLight = new THREE.DirectionalLight(0xf0f0f0, 0.20);
  fillLight.position.set(0, 7, 3);
  scene.add(fillLight);

  // боковая подсветка
  const sideLight = new THREE.DirectionalLight(0xcfcfcf, 0.26);
  sideLight.position.set(-7, 1, 4);
  scene.add(sideLight);

  // загрузчик obj
  const loader = new THREE.OBJLoader();

  // сюда потом попадет модель
  let model3D = null;

  loader.load(
    // тут путь к 3d-модели
    'Meshy_AI_Neon_Glyphs_02_0318145259_texture.obj',

    function (object) {
      model3D = object;

      // ======================
      // ТУТ НАСТРОЙКИ МАТЕРИАЛА 3D
      // если хочется другой металл / другой хром / другой серый —
      // ковырять надо именно здесь
      // ======================
      const material = new THREE.MeshPhysicalMaterial({
        color: 0xd6d6d6,          // основной цвет
        metalness: 0.82,          // насколько это металл
        roughness: 0.34,          // чем меньше, тем более глянец
        clearcoat: 0.18,          // доп пленка блеска сверху
        clearcoatRoughness: 0.42, // характер верхнего блеска
        reflectivity: 0.72,       // отражение
        emissive: 0x5a5a5a,       // легкая внутренняя подсветка
        emissiveIntensity: 0.04   // сила этой подсветки
      });

      model3D.traverse(function (child) {
        if (child.isMesh) {
          // назначаем материал каждому кусочку модели
          child.material = material;

          // лучше не убирать, со светом обычно аккуратнее
          if (child.geometry) {
            child.geometry.computeVertexNormals();
          }
        }
      });

      // тут масштаб модели
      // если надо больше / меньше, меняй 2500
      model3D.scale.set(2500, 2500, 2500);

      // тут позиция модели
      // x = влево/вправо
      // y = вверх/вниз
      // z = вперед/назад
      model3D.position.set(0, -30, 0);

      // до старта не показываем
      model3D.visible = false;

      scene.add(model3D);
    }
  );

  function animate() {
    requestAnimationFrame(animate);

    // плавность управления мышью
    controls.update();

    if (model3D) {
      // видимость зависит от старта
      model3D.visible = threeStarted;

      if (threeStarted) {
        // тут автокрутка модели
        // если хочется быстрее/медленнее — меняй 0.002
        model3D.rotation.y += 0.002;
      }
    }

    renderer.render(scene, camera);
  }

  animate();

  async function savePosterComposite() {
    try {
      // берем оба холста
      const p5Layer = document.getElementById('p5-canvas');
      const threeLayer = document.getElementById('three-canvas');

      if (!p5Layer || !threeLayer) return;

      // создаем временный канвас для финальной сборки
      const out = document.createElement('canvas');
      out.width = 1080;
      out.height = 1527;

      const ctx = out.getContext('2d');

      // базовый фон итоговой картинки
      ctx.fillStyle = '#f5f5f5';
      ctx.fillRect(0, 0, out.width, out.height);

      // сначала p5
      ctx.drawImage(p5Layer, 0, 0, out.width, out.height);

      // потом 3d
      if (threeStarted) {
        ctx.drawImage(threeLayer, 0, 0, out.width, out.height);
      }

      // скачиваем как png
      out.toBlob(function(blob) {
        if (!blob) return;
        const url = URL.createObjectURL(blob);

        const a = document.createElement('a');
        a.href = url;
        a.download = 'miss_anthropocene_poster.png';
        document.body.appendChild(a);
        a.click();
        a.remove();

        setTimeout(() => URL.revokeObjectURL(url), 1000);
      }, 'image/png');
    } catch (err) {
      console.error('Ошибка экспорта:', err);
    }
  }

  // делаем функцию доступной снаружи
  window.savePosterComposite = savePosterComposite;

  // кнопка download png
  const btn = document.getElementById('download-btn');
  if (btn) {
    btn.onclick = savePosterComposite;
  }
}
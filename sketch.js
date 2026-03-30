// MISS ANTHROPOCENE постер
// короче это главный p5-скетч:
// тут и ascii-фон, и весь текст-плашки, и реакции на звук/видео

// это само видео, из которого потом строится ascii-картинка
let video;

// это размер ascii-сетки
// меньше число = больше деталей и плотнее символы
// больше число = грубее, крупнее, легче для компа
let scl = 18;

// анализатор звука по частотам
let fft;

// анализатор общей громкости
let amp;

// набор символов для ascii
// можно менять, если захочется другой "характер" шума
let density = "█▓▒░ÑMWO0o*+=-:. ";

// тут копится общее вращение калейдоскопа
let kaleidoRotation = 0;

// основной шрифт для плашек и мелкого текста
let moreProFont;

// тут живут вспышки
let explosions = [];

// тут живут горизонтальные линии
let lines = [];

// стартанул ли уже постер
// пока false -> виден только стартовый экран
let started = false;

function preload() {
  // тут грузим видео
  // если надо поменять видео, меняй название файла вот здесь
  video = createVideo('Grimes_VOGUE_China_Aug_2022-original.mp4');

  // тут грузим шрифт
  moreProFont = loadFont('morepro-light.ttf');
}

function setup() {
  // создаем холст нужного размера
  // это размер самого постера
  let canvas = createCanvas(1080, 1527);

  // даем ему id, чтобы потом three.js мог аккуратно встать сверху
  canvas.id('p5-canvas');

  // вкладываем p5 canvas в html-контейнер постера
  canvas.parent('poster-stage');

  // это лучше не трогать
  // с этим слои p5 и three обычно дружат ровнее при экспорте
  pixelDensity(1);

  // обычное html-видео прячем, потому что мы его не показываем напрямую
  // мы только считываем его пиксели
  video.hide();

  // стартовая громкость видео
  video.volume(1.0);

  // уменьшаем внутренний размер видео под ascii-сетку
  // это важная штука: чем меньше тут размер, тем проще обработка
  video.size(floor(width / scl), floor(height / scl));

  // технические настройки видео
  video.elt.loop = true;          // крутится по кругу
  video.elt.playsInline = true;   // чтобы на некоторых устройствах не улетало в fullscreen
  video.elt.preload = 'auto';     // грузить заранее
  video.elt.crossOrigin = 'anonymous';

  // fft = анализ звука по частотам
  fft = new p5.FFT(0.9, 128);

  // amp = общая громкость
  amp = new p5.Amplitude();

  // тут говорим анализаторам: слушайте именно видео
  fft.setInput(video);
  amp.setInput(video);

  // стартовый фон
  background(245);

  // прямоугольники рисуются от левого верхнего угла
  rectMode(CORNER);

  // по умолчанию без обводки
  noStroke();

  // тут цепляем html-экран [click to start]
  // после первого клика запускаем все
  const overlay = document.getElementById('start-overlay');
  if (overlay) {
    overlay.addEventListener('click', startExperience, { once: true });
  }
}

async function startExperience() {
  // если уже все запущено — второй раз не надо
  if (started) return;

  try {
    // браузеру нужен клик юзера, чтобы разрешить звук
    userStartAudio();

    const ctx = getAudioContext();

    // если аудио-контекст "спит", будим
    if (ctx && ctx.state !== 'running') {
      await ctx.resume();
    }

    // включаем звук у видео
    video.elt.muted = false;
    video.elt.volume = 1.0;
    video.volume(1.0);

    // запускаем видео
    await video.elt.play();

    // помечаем, что все стартовало
    started = true;

    // прячем стартовый экран
    const overlay = document.getElementById('start-overlay');
    if (overlay) overlay.classList.add('hidden');

    // говорим three.js, что теперь можно показать 3d
    if (typeof setThreeStarted === 'function') {
      setThreeStarted(true);
    }

    console.log('✅ started');
  } catch (err) {
    console.warn('⚠️ start blocked:', err);
  }
}

function draw() {
  // пока не нажали старт — просто держим чистый фон
  if (!started) {
    background(245);
    return;
  }

  // это легкая белая дымка поверх кадра
  // из-за нее следы от прошлых кадров чуть мягче и фон не такой агрессивный
  fill(255, 170);
  noStroke();
  rect(0, 0, width, height);

  // проверяем, что видео реально готово отдавать картинку
  if (video && video.elt && video.elt.readyState >= 2) {
    // бас, середина и верхние частоты
    let bass = fft.getEnergy("bass");
    let mid = fft.getEnergy("mid");
    let treble = fft.getEnergy("treble");

    // бас качает размер символов
    let pulse = lerp(0.86, 1.22, map(bass, 0, 255, 0, 1));

    // текущий размер ascii-символа
    let currentScl = scl * pulse;

    // середина качает вращение узора
    kaleidoRotation += map(mid, 0, 255, 0.2, 0.8);

    // загружаем пиксели видео, чтобы читать их вручную
    video.loadPixels();

    push();

    // переносим все в центр постера
    translate(width / 2, height / 2);

    // общий масштаб ascii-фона
    // если хочется, чтобы узор был крупнее/мельче — крути тут
    scale(1.5);

    // вращение всей конструкции
    rotate(radians(kaleidoRotation));

    // сколько частей в калейдоскопе
    // хочешь другой тип симметрии — меняй это число
    let sections = 6;

    for (let s = 0; s < sections; s++) {
      push();

      // поворачиваем сектор
      rotate((TWO_PI / sections) * s);

      // каждый второй сектор зеркалим
      if (s % 2 === 0) {
        scale(1, -1);
      }

      // шаг обхода пикселей
      // 1 = красиво, но тяжелее
      // если компу тяжко, можно 2
      let step = 1;

      for (let i = 0; i < video.width; i += step) {
        for (let j = 0; j < video.height; j += step) {
          let pixelIndex = (i + j * video.width) * 4;

          // защита от вылета
          if (pixelIndex + 2 >= video.pixels.length) continue;

          let r = video.pixels[pixelIndex + 0];
          let g = video.pixels[pixelIndex + 1];
          let b = video.pixels[pixelIndex + 2];

          // средняя яркость пикселя
          let bright = (r + g + b) / 3;

          // очень темное игнорим, чтобы не забивать весь постер
          if (bright < 60) continue;

          // выбираем символ по яркости
          let charIndex = floor(map(bright, 0, 255, 0, density.length - 1));
          let char = density.charAt(charIndex);

          // перевод координат видео в координаты сцены
          let x = (i - video.width / 2) * currentScl;
          let y = (j - video.height / 2) * currentScl;

          // тут цвета ascii
          // если хочется темнее / светлее — крути именно эти fill
          if (r > 180 && b > 180) {
            fill(205, 205, 205, 210);
          } else if (bright > 200) {
            fill(255, 255, 255, 240);
          } else if (bright > 150) {
            fill(215, 215, 215, 185);
          } else if (bright > 100) {
            fill(150, 150, 150, 130);
          } else {
            fill(110, 110, 110, 90);
          }

          // шрифт ascii
          textFont('Courier New');

          // размер символа
          textSize(currentScl);

          textAlign(CENTER, CENTER);
          text(char, x, y);
        }
      }

      pop();
    }

    pop();

    // если бас шарашит сильно — рождаем вспышки
    if (bass > 200 && frameCount % 15 === 0) {
      spawnExplosion();
    }

    // если верхние частоты активные — рождаем линии
    if (treble > 200 && frameCount % 8 === 0) {
      spawnLine();
    }

    // обновляем эффекты
    updateExplosions();
    updateLines();
  }

  // поверх всего рисуем плашки, подписи и даты
  drawOverlay();
}

function spawnExplosion() {
  // тут создаются круглые мягкие вспышки
  for (let i = 0; i < 12; i++) {
    let angle = random(TWO_PI);
    explosions.push({
      x: width / 2,
      y: height / 2,
      vx: cos(angle) * random(8, 15),
      vy: sin(angle) * random(8, 15),
      life: 40,
      size: random(15, 35)
    });
  }
}

function updateExplosions() {
  for (let e of explosions) {
    // движение
    e.x += e.vx;
    e.y += e.vy;

    // постепенное замедление
    e.vx *= 0.96;
    e.vy *= 0.96;

    // жизнь уменьшается
    e.life--;

    // прозрачность зависит от жизни
    let alpha = map(e.life, 0, 40, 0, 255);

    // цвет вспышек
    fill(205, 205, 205, alpha);
    noStroke();
    ellipse(e.x, e.y, e.size);
  }

  // удаляем умершие вспышки
  explosions = explosions.filter(e => e.life > 0);
}

function spawnLine() {
  // тут создаются горизонтальные линии
  lines.push({
    y: random(height),
    alpha: 255,
    thickness: random(3, 8)
  });
}

function updateLines() {
  for (let l of lines) {
    // исчезают со временем
    l.alpha -= 12;

    // цвет линий
    stroke(205, 205, 205, l.alpha);
    strokeWeight(l.thickness);
    line(0, l.y, width, l.y);
  }

  // чистим умершие линии
  lines = lines.filter(l => l.alpha > 0);
}

function drawOverlay() {
  // главные цвета типографики
  const gray = '#DCDCDC';
  const dark = '#2B2B2B';

  // легкая пленка поверх всего постера
  noStroke();
  fill(255, 255, 255, 30);
  rect(0, 0, width, height);

  // декоративные точки по бокам
  drawDotColumn(28, 560, 8, 18, gray, 10);
  drawDotColumn(width - 28, 560, 8, 18, gray, 10);

  drawDotColumn(28, 1320, 3, 18, gray, 10);
  drawDotColumn(width - 28, 1320, 3, 18, gray, 10);

  // ======================
  // ТУТ ТЕКСТЫ ПЛАКАТА
  // если захочешь поменять слова — меняй строки здесь
  // ======================

  // верх слева
  drawLabel(14, 18, 'Miss Anthropocene', gray, dark, 21, moreProFont, LEFT, 1.0, 10, 5, true, 2);
  drawLabel(14, 58, 'album', gray, dark, 21, moreProFont, LEFT, 1.0, 10, 4, true, 2);

  // верх по центру
  drawDoubleLabel(width / 2, 18, 'Grimes', 'tour 2026', gray, dark, 31, moreProFont, CENTER, 10, 4);

  // верх справа
  drawLabel(width - 14, 18, 'ミス・アントロポセン', gray, dark, 20, 'Georgia', RIGHT, 1.0, 10, 5, true, 2);
  drawLabel(width - 14, 58, 'アルバム', gray, dark, 20, 'Georgia', RIGHT, 1.0, 10, 4, true, 2);

  // даты по бокам
  drawLabel(14, 720, '21/09', gray, dark, 23, moreProFont, LEFT, 1.0, 10, 4, true, 5);
  drawLabel(width - 14, 720, '21/09', gray, dark, 23, moreProFont, RIGHT, 1.0, 10, 4, true, 5);

  // низ по центру
  drawDoubleLabel(width / 2, height - 232, 'live performance', '21:00', gray, dark, 31, moreProFont, CENTER, 14, 5);

  // низ слева
  drawLabel(14, height - 82, 'sholotchburg arena', gray, dark, 21, moreProFont, LEFT, 1.0, 10, 4, true, 2);
  drawLabel(14, height - 42, 'Osaka', gray, dark, 21, moreProFont, LEFT, 1.0, 10, 4, true, 2);

  // низ справа
  drawLabel(width - 14, height - 82, 'ショロッチブルク・アリーナ', gray, dark, 20, 'Georgia', RIGHT, 1.0, 10, 4, true, 2);
  drawLabel(width - 14, height - 42, '大阪', gray, dark, 20, 'Georgia', RIGHT, 1.0, 10, 4, true, 2);

  // мелкий служебный текст внизу
  drawTinyMeta();
}

function drawLabel(
  x, y, txt, bgColor, txtColor, txtSize, fontName,
  alignMode = LEFT, leadingMult = 1.0, paddingX = 10, paddingY = 5,
  withUnderline = true, underlineLift = 2
) {
  push();

  // тут настройки одиночной плашки
  textFont(fontName);
  textSize(txtSize);
  textLeading(txtSize * leadingMult);

  let linesArr = txt.split('\n');
  let maxW = 0;

  // ищем самую длинную строку
  for (let line of linesArr) {
    let w = textWidth(line);
    if (w > maxW) maxW = w;
  }

  let lineH = txtSize * leadingMult;
  let boxW = maxW + paddingX * 2;
  let boxH = lineH * linesArr.length + paddingY * 2 + 1;

  let rx = x;
  if (alignMode === CENTER) rx = x - boxW / 2;
  if (alignMode === RIGHT) rx = x - boxW;

  // фон плашки
  noStroke();
  fill(bgColor);
  rect(rx, y, boxW, boxH);

  // текст плашки
  fill(txtColor);
  noStroke();

  if (linesArr.length === 1) {
    let cx = rx + paddingX;
    if (alignMode === CENTER) cx = rx + boxW / 2;
    if (alignMode === RIGHT) cx = rx + boxW - paddingX;

    let cy = y + boxH / 2 + (textAscent() - textDescent()) / 2 - 1;

    if (alignMode === LEFT) textAlign(LEFT, BASELINE);
    if (alignMode === CENTER) textAlign(CENTER, BASELINE);
    if (alignMode === RIGHT) textAlign(RIGHT, BASELINE);

    text(txt, cx, cy);
  } else {
    let totalTextH = lineH * linesArr.length;
    let textTopY = y + (boxH - totalTextH) / 2 - 1;

    if (alignMode === LEFT) {
      textAlign(LEFT, TOP);
      text(txt, rx + paddingX, textTopY);
    } else if (alignMode === CENTER) {
      textAlign(CENTER, TOP);
      text(txt, rx + boxW / 2, textTopY);
    } else if (alignMode === RIGHT) {
      textAlign(RIGHT, TOP);
      text(txt, rx + boxW - paddingX, textTopY);
    }
  }

  // если хочется убрать подчеркивания у какой-то плашки — меняй withUnderline
  if (withUnderline) {
    let underlineY = y + boxH - underlineLift;
    stroke(txtColor);
    strokeWeight(1.15);
    line(rx + paddingX, underlineY, rx + boxW - paddingX, underlineY);
  }

  pop();
}

function drawDoubleLabel(
  x, y, line1, line2, bgColor, txtColor, txtSize, fontName,
  alignMode = CENTER, paddingX = 12, paddingY = 8
) {
  push();

  // эта функция для двойных плашек в две строки
  textFont(fontName);
  textSize(txtSize);

  let w1 = textWidth(line1);
  let w2 = textWidth(line2);
  let maxW = max(w1, w2);

  let gapBetween = 4;
  let underlineOffset = 4;
  let afterUnderlineGap = 4;

  let contentH = txtSize + underlineOffset + gapBetween + txtSize + underlineOffset;
  let boxW = maxW + paddingX * 2;
  let boxH = contentH + paddingY * 2 + afterUnderlineGap;

  let rx = x;
  if (alignMode === CENTER) rx = x - boxW / 2;
  if (alignMode === RIGHT) rx = x - boxW;

  noStroke();
  fill(bgColor);
  rect(rx, y, boxW, boxH);

  fill(txtColor);
  noStroke();
  textAlign(CENTER, TOP);

  let cx = rx + boxW / 2;
  let contentTop = y + (boxH - contentH) / 2 - 1;

  let line1Y = contentTop;
  let underline1Y = line1Y + txtSize + underlineOffset;

  let line2Y = underline1Y + gapBetween;
  let underline2Y = line2Y + txtSize + underlineOffset;

  text(line1, cx, line1Y);
  stroke(txtColor);
  strokeWeight(1.15);
  line(cx - w1 / 2, underline1Y, cx + w1 / 2, underline1Y);

  noStroke();
  text(line2, cx, line2Y);
  stroke(txtColor);
  strokeWeight(1.15);
  line(cx - w2 / 2, underline2Y, cx + w2 / 2, underline2Y);

  pop();
}

function drawDotColumn(x, startY, count, gap, dotColor, size = 10) {
  push();

  // просто декоративные точки
  noStroke();
  fill(dotColor);

  for (let i = 0; i < count; i++) {
    ellipse(x, startY + i * gap, size, size);
  }

  pop();
}

function drawTinyMeta() {
  // очень мелкий нижний текст
  const dark = '#666666';

  let dates = ['24/11', '26/11', '27/11', '28/11', '29/11', '30/11', '01/12', '03/12', '04/12'];
  let startX = 90;
  let step = 108;

  push();
  fill(dark);
  noStroke();
  textFont(moreProFont);
  textSize(9);
  textAlign(CENTER, TOP);

  for (let i = 0; i < dates.length; i++) {
    text(dates[i], startX + i * step, height - 14);
  }

  textAlign(LEFT, TOP);
  text('live audio reactive', 24, height - 14);

  textAlign(RIGHT, TOP);
  text('grimes / miss anthropocene', width - 24, height - 14);
  pop();
}

function mousePressed() {
  // после старта клик по плакату = play / pause
  if (!started) return;

  if (mouseX > 0 && mouseX < width && mouseY > 0 && mouseY < height) {
    if (video.elt.paused) {
      video.play();
      video.elt.play();
    } else {
      video.pause();
      video.elt.pause();
    }
  }
}

function keyPressed() {
  // S = скачать итоговую картинку
  if (key === 's' || key === 'S') {
    if (typeof savePosterComposite === 'function') {
      savePosterComposite();
    }
  }

  // если еще не стартанули — пробел запускает проект
  if (!started && key === ' ') {
    startExperience();
    return;
  }

  if (!started) return;

  // пробел = play / pause
  if (key === ' ') {
    if (video.elt.paused) {
      video.play();
      video.elt.play();
    } else {
      video.pause();
      video.elt.pause();
    }
  }

  // стрелка влево = перемотка назад
  if (keyCode === LEFT_ARROW) {
    video.time(max(video.time() - 1, 0));
  }

  // стрелка вправо = перемотка вперед
  if (keyCode === RIGHT_ARROW) {
    video.time(min(video.time() + 1, video.duration()));
  }

  // вверх = громче
  if (keyCode === UP_ARROW) {
    video.volume(min(video.volume() + 0.1, 1));
    video.elt.volume = video.volume();
  }

  // вниз = тише
  if (keyCode === DOWN_ARROW) {
    video.volume(max(video.volume() - 0.1, 0));
    video.elt.volume = video.volume();
  }
}
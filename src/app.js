(() => {
  'use strict';

  const MAX_PHOTOS = 12;
  const get = id => document.getElementById(id);
  const defaults = JSON.parse(get('card-settings').textContent);
  const params = new URLSearchParams(location.hash.slice(1));
  const isLinkedCard = params.get('card') === '1';
  const card = {
    name: (isLinkedCard ? params.get('to') || '' : defaults.name).slice(0, 22),
    wish: (isLinkedCard ? params.get('wish') ?? defaults.wish : defaults.wish).slice(0, 88),
    photos: (Array.isArray(defaults.photos) ? defaults.photos : [])
      .filter(photo => photo && typeof photo.src === 'string' && photo.src.startsWith('data:image/'))
      .slice(0, MAX_PHOTOS)
      .map(photo => ({ src: photo.src, caption: String(photo.caption || '').slice(0, 20) })),
  };
  const canEdit = defaults.studio && !isLinkedCard;
  const exportTemplate = canEdit ? document.documentElement.cloneNode(true) : null;
  const night = get('night');
  const message = get('message');
  const dialog = get('studio');
  const nameField = get('name-field');
  const wishField = get('wish-field');
  const feedback = get('feedback');
  const linkField = get('link-field');
  const viewerUi = get('viewer');

  function showMessage() {
    get('recipient').hidden = !card.name;
    get('recipient').textContent = card.name ? `致 ${card.name}` : '';
    get('wish').textContent = card.wish;
    get('wish').hidden = !card.wish;
    document.title = card.name ? `给${card.name}的圣诞贺卡` : '极光圣诞树 · Merry Christmas';
  }

  function applyFields() {
    card.name = nameField.value.trim().slice(0, 22);
    card.wish = wishField.value.trim().slice(0, 88);
    showMessage();
  }

  function shrink(file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const image = new Image();
      image.onload = () => {
        const scale = Math.min(1, 1100 / Math.max(image.naturalWidth, image.naturalHeight));
        const sheet = document.createElement('canvas');
        sheet.width = Math.max(1, Math.round(image.naturalWidth * scale));
        sheet.height = Math.max(1, Math.round(image.naturalHeight * scale));
        const pen = sheet.getContext('2d');
        pen.fillStyle = '#fff';
        pen.fillRect(0, 0, sheet.width, sheet.height);
        pen.drawImage(image, 0, 0, sheet.width, sheet.height);
        URL.revokeObjectURL(url);
        resolve(sheet.toDataURL('image/jpeg', .82));
      };
      image.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error('unreadable image'));
      };
      image.src = url;
    });
  }

  function miniButton(text, label) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'mini';
    button.textContent = text;
    button.setAttribute('aria-label', label);
    return button;
  }

  function renderPhotoList() {
    const list = get('photo-list');
    list.textContent = '';
    card.photos.forEach((photo, i) => {
      const row = document.createElement('li');
      const thumb = new Image();
      thumb.src = photo.src;
      thumb.alt = `照片 ${i + 1}`;
      const caption = document.createElement('input');
      caption.maxLength = 20;
      caption.placeholder = '配一句话（可不填）';
      caption.value = photo.caption;
      caption.setAttribute('aria-label', `照片 ${i + 1} 的配文`);
      caption.addEventListener('input', () => {
        photo.caption = caption.value.slice(0, 20);
        const frame = frames.find(item => item.photo === photo);
        if (frame) renderFrame(frame);
        queuePaint();
      });
      const up = miniButton('↑', `上移照片 ${i + 1}`);
      up.disabled = i === 0;
      up.addEventListener('click', () => {
        card.photos.splice(i - 1, 2, card.photos[i], card.photos[i - 1]);
        syncFrames();
        renderPhotoList();
      });
      const remove = miniButton('×', `删除照片 ${i + 1}`);
      remove.addEventListener('click', () => {
        card.photos.splice(i, 1);
        syncFrames();
        renderPhotoList();
      });
      row.append(thumb, caption, up, remove);
      list.append(row);
    });
    get('photo-input').disabled = card.photos.length >= MAX_PHOTOS;
  }

  if (canEdit) {
    const hosted = location.protocol === 'https:' || location.protocol === 'http:';
    get('open-studio').hidden = false;
    get('copy').hidden = !hosted;
    get('open-studio').addEventListener('click', () => {
      nameField.value = card.name;
      wishField.value = card.wish;
      feedback.textContent = '';
      linkField.hidden = true;
      renderPhotoList();
      dialog.showModal();
    });
    get('close-studio').addEventListener('click', () => dialog.close());
    get('studio-form').addEventListener('submit', applyFields);
    get('photo-input').addEventListener('change', async event => {
      const files = [...event.target.files];
      event.target.value = '';
      let failed = 0;
      let skipped = 0;
      for (const file of files) {
        if (card.photos.length >= MAX_PHOTOS) {
          skipped++;
          continue;
        }
        try {
          card.photos.push({ src: await shrink(file), caption: '' });
        } catch {
          failed++;
        }
      }
      syncFrames();
      renderPhotoList();
      const notes = [`现在共 ${card.photos.length} 张照片。`];
      if (failed) notes.push(`有 ${failed} 张读不出来（可能是浏览器不支持的格式）。`);
      if (skipped) notes.push(`超过 ${MAX_PHOTOS} 张的 ${skipped} 张没有加入。`);
      if (!failed && !skipped) notes.push('点“预览贺卡”，再点树上的相框试试。');
      feedback.textContent = notes.join('');
    });
    get('download').addEventListener('click', () => {
      applyFields();
      exportTemplate.querySelector('#card-settings').textContent = JSON.stringify({ ...card, studio: false }).replaceAll('<', '\\u003c');
      const file = new Blob(['<!doctype html>\n', exportTemplate.outerHTML], { type: 'text/html;charset=utf-8' });
      const url = URL.createObjectURL(file);
      const link = document.createElement('a');
      link.href = url;
      const safeName = card.name.replace(/[<>:"/\\|?*\u0000-\u001f]/g, '');
      link.download = `${safeName ? `${safeName}-` : ''}极光圣诞贺卡.html`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
      feedback.textContent = card.photos.length
        ? `已下载专属贺卡，里面带着 ${card.photos.length} 张照片，把这个文件发给对方即可。`
        : '已下载专属贺卡，保存后用浏览器打开。';
    });
    get('copy').addEventListener('click', async () => {
      applyFields();
      const url = new URL(location.href);
      url.hash = new URLSearchParams({ card: '1', to: card.name, wish: card.wish });
      linkField.hidden = true;
      const note = card.photos.length ? '注意：链接里不含照片，要带照片请用“下载 HTML”。' : '';
      try {
        await navigator.clipboard.writeText(url.href);
        feedback.textContent = `贺卡链接已复制。${note}`;
      } catch {
        linkField.value = url.href;
        linkField.hidden = false;
        linkField.select();
        feedback.textContent = `可以选中下方链接手动复制。${note}`;
      }
    });
  }
  showMessage();
  window.addEventListener('hashchange', () => location.reload());

  const canvas = get('scene');
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    message.classList.add('is-visible');
    get('replay').disabled = get('firework').disabled = true;
    return;
  }
  const landscape = document.createElement('canvas');
  const backdrop = landscape.getContext('2d');
  const aurora = document.createElement('canvas');
  const curtain = aurora.getContext('2d');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const TAU = Math.PI * 2;
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  function smooth(from, to, value) {
    const x = clamp((value - from) / (to - from), 0, 1);
    return x * x * (3 - 2 * x);
  }
  function backOut(x) {
    const y = x - 1;
    return 1 + 2.70158 * y * y * y + 1.70158 * y * y;
  }
  function generator(seed) {
    return () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
  }
  function sprite(stops) {
    const image = document.createElement('canvas');
    image.width = image.height = 96;
    const pen = image.getContext('2d');
    const glow = pen.createRadialGradient(48, 48, 0, 48, 48, 48);
    for (const [position, color] of stops) glow.addColorStop(position, color);
    pen.fillStyle = glow;
    pen.fillRect(0, 0, 96, 96);
    return image;
  }

  const WARM = [[0,'#ffffe9'],[.11,'#fff5d1b0'],[.35,'#fff0b844'],[1,'#ffcb7900']];
  const COOL = [[0,'#f0fdff'],[.11,'#dbf9ffb5'],[.35,'#abdbfd4a'],[1,'#8bc4ff00']];
  const MIST = [[0,'#c9e6f038'],[.5,'#a9d3e61a'],[1,'#a9d3e600']];
  const SMOKE = [[0,'#c8d8e42e'],[.6,'#b4c8d812'],[1,'#b4c8d800']];
  const EMBER = [[0,'#ffdca052'],[.45,'#ffc98a1e'],[1,'#ffc98a00']];
  const HEARTH = [[0,'#ffcf8a5c'],[.5,'#ffb46a20'],[1,'#ffb46a00']];
  const BLOOM = [[0,'#fff6dcf0'],[.18,'#ffe9b88c'],[.5,'#bfe0ff30'],[1,'#bfe0ff00']];
  const RAY = [[0,'#fffbe6'],[.25,'#ffeec4a0'],[1,'#cfe6ff00']];
  const glowCache = new WeakMap();
  const bulbSprites = ['255,206,128', '255,238,205', '255,150,118', '142,238,205']
    .map(c => sprite([[0,'rgba(255,255,255,1)'],[.1,`rgba(${c},.95)`],[.34,`rgba(${c},.3)`],[1,`rgba(${c},0)`]]));
  const bokehSprites = ['255,214,150', '140,232,210', '168,212,255']
    .map(c => sprite([[0,`rgba(${c},.42)`],[.74,`rgba(${c},.5)`],[.88,`rgba(${c},.82)`],[1,`rgba(${c},0)`]]));
  const dustColors = ['#a2c9e9', '#d5edff', '#f5fcff', '#fff4d1', '#93d9d7'];
  const fireworkColors = [[255, 209, 127], [146, 211, 255], [134, 243, 211], [205, 182, 255], [235, 244, 255]];
  const cue = { spiral: .78, burst: 3.36, gather: 4.47, outline: 5.27, light: 5.8, crown: 7.85, fireworks: 7.5, snow: 8.13, greeting: 8.83 };
  const build = { from: cue.outline + .15, to: cue.crown - .12 };
  const rand = generator(462581);
  const tree = Array.from({ length: 15700 }, (_, i) => {
    const tier = Math.floor(rand() * 27);
    const fraction = rand();
    const height = i % 6 === 0 ? rand() : (tier + fraction ** 2.7) / 27;
    const outer = i % 7 < 5;
    const radius = outer ? .59 + rand() ** .57 * .44 : rand() ** .7 * .86;
    const shade = rand();
    return {
      height, radius, angle: rand() * TAU, tier: fraction,
      size: .43 + rand() ** 2.5 * 1.45,
      color: shade < .35 ? 0 : shade < .67 ? 1 : shade < .88 ? 2 : shade < .96 ? 3 : 4,
      twinkle: rand() * TAU,
    };
  });
  const branches = Array.from({ length: 157 }, (_, i) => ({
    height: ((i % 31) + rand() * .72) / 33,
    angle: rand() * TAU, arc: .29 + rand() * 1.18, radius: .38 + rand() * .57,
    lift: .009 + rand() * .025, glint: rand(),
  }));
  const ornaments = Array.from({ length: 43 }, () => ({
    height: .04 + rand() ** .84 * .83, angle: rand() * TAU, size: .8 + rand() ** 1.8 * 4.5, phase: rand() * TAU,
  }));
  const stardust = Array.from({ length: 8500 }, () => ({
    angle: rand() * TAU, radius: rand(), lane: rand(), drift: rand() - .5, size: .34 + rand() ** 3 * 1.64, light: rand(),
  }));
  const tailSparks = Array.from({ length: 370 }, () => ({
    shift: rand(), side: rand() - .5, drop: rand(), size: .55 + rand() ** 2 * 1.8,
  }));
  const snow = Array.from({ length: 295 }, () => ({
    x: rand(), y: rand(), depth: rand() ** 2.6, phase: rand() * TAU,
  }));
  const nearSnow = Array.from({ length: 12 }, () => ({
    x: rand(), y: rand(), size: 7 + rand() * 12, phase: rand() * TAU, speed: .7 + rand() * .6,
  }));
  const lights = Array.from({ length: 72 }, (_, i) => ({
    height: .035 + (i + rand() * .6) / 72 * .9,
    wobble: rand() * .5 - .25,
    tint: rand() < .5 ? 0 : rand() < .5 ? 1 : rand() < .6 ? 2 : 3,
    phase: rand() * TAU, speed: .8 + rand() * 1.9,
  }));
  const twinkles = Array.from({ length: 54 }, () => ({
    x: rand(), y: rand() ** 1.3 * .46, size: 1.6 + rand() ** 3 * 5.2, phase: rand() * TAU, speed: .5 + rand() * 1.7,
  }));
  const mist = Array.from({ length: 6 }, () => ({
    x: rand() * 1.9, lift: rand(), reach: .22 + rand() * .2, speed: .004 + rand() * .008, phase: rand() * TAU,
  }));
  const bokeh = Array.from({ length: 24 }, () => ({
    x: rand(), y: rand(), size: .018 + rand() ** 2 * .06, tint: Math.floor(rand() * 3), phase: rand() * TAU, speed: .4 + rand(),
  }));
  const cabin = { x: 0, y: 0, s: 0, show: false };
  const fireworks = [];
  const frames = [];
  const frameOrder = [];
  const viewer = { open: false, burst: 0, pos: 0, goal: 0 };
  const stage = { angle: 0, landed: -1 };
  const orbit = { yaw: 0, pitch: 0, spin: 0 };
  const drag = { active: false, id: -1, moved: false, startX: 0, startY: 0, x: 0, y: 0, time: 0, vx: 0, from: 0 };
  let w, h, ratio, middle, ground, treeHeight, treeWidth, unit, compact;
  let start = performance.now(), nextBurst = cue.fireworks, burstCount = 0, frameId = 0;
  let reduced = motion.matches;
  let quality = 1, slowFrames = 0, lastFrame = 0;
  let meteor = null, nextMeteor = cue.greeting + 2.4;
  let lean = .219, wheelAt = 0;
  const projected = { x: 0, y: 0, z: 0 };

  function polaroid(image, caption, long) {
    const natural = image.naturalWidth / image.naturalHeight;
    const shape = clamp(natural, .62, 1.6);
    const pw = shape >= 1 ? long : Math.round(long * shape);
    const ph = shape >= 1 ? Math.round(long / shape) : long;
    const margin = Math.round(long * .055);
    const foot = Math.round(long * .19);
    const sheet = document.createElement('canvas');
    sheet.width = pw + margin * 2;
    sheet.height = ph + margin + foot;
    const pen = sheet.getContext('2d');
    pen.fillStyle = '#f6f2ea';
    pen.fillRect(0, 0, sheet.width, sheet.height);
    let sw = image.naturalWidth;
    let sh = image.naturalHeight;
    if (natural > shape) sw = sh * shape;
    else sh = sw / shape;
    pen.drawImage(image, (image.naturalWidth - sw) / 2, (image.naturalHeight - sh) / 2, sw, sh, margin, margin, pw, ph);
    pen.strokeStyle = 'rgba(20,30,40,.16)';
    pen.lineWidth = Math.max(1, long * .004);
    pen.strokeRect(margin, margin, pw, ph);
    if (caption) {
      pen.fillStyle = '#39424d';
      pen.textAlign = 'center';
      pen.textBaseline = 'middle';
      pen.font = `${Math.round(foot * .4)}px "Segoe Print","Bradley Hand","KaiTi","STKaiti","Kaiti SC",cursive`;
      pen.fillText(caption, sheet.width / 2, margin + ph + foot / 2, pw);
    }
    return sheet;
  }

  function renderFrame(frame) {
    if (!frame.image) return;
    frame.small = polaroid(frame.image, frame.photo.caption, 150);
    frame.fa = frame.small.width / frame.small.height;
    frame.large = null;
  }

  function syncFrames() {
    const known = new Map(frames.map(frame => [frame.photo, frame]));
    const count = card.photos.length;
    frames.length = 0;
    card.photos.forEach((photo, i) => {
      let frame = known.get(photo);
      if (!frame) {
        frame = { photo, image: null, small: null, large: null, fa: .8, x: 0, y: 0, w: 0, h: 0, z: 0, rot: 0, vis: 0, squeeze: 1, near: 0 };
        const created = frame;
        const image = new Image();
        image.onload = () => {
          created.image = image;
          renderFrame(created);
          queuePaint();
        };
        image.src = photo.src;
      }
      frame.height = .13 + .5 * (i + .5) / count;
      frame.angle = .6 + i * 2.39996;
      frame.tilt = Math.sin(i * 2.7) * .13;
      frame.phase = i * 1.3;
      frames.push(frame);
    });
    if (viewer.open) closeViewer();
    get('gallery').hidden = !count;
    queuePaint();
  }

  function ringOffset(index) {
    const count = frames.length;
    let d = ((index - viewer.pos) % count + count) % count;
    if (d > count / 2) d -= count;
    return d;
  }

  function gradientFor(target, stops) {
    let glow = glowCache.get(stops);
    if (!glow) {
      glow = target.createRadialGradient(0, 0, 0, 0, 0, 1);
      for (const [position, color] of stops) glow.addColorStop(position, color);
      glowCache.set(stops, glow);
    }
    return glow;
  }

  function radial(target, x, y, rx, ry, stops) {
    target.save();
    target.translate(x, y);
    target.scale(rx, ry);
    target.fillStyle = gradientFor(target, stops);
    target.fillRect(-1, -1, 2, 2);
    target.restore();
  }

  function resize() {
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    if (!w || !h) return;
    ratio = Math.min(devicePixelRatio || 1, 1.8, Math.sqrt(2600000 / (w * h)));
    canvas.width = landscape.width = aurora.width = Math.round(w * ratio);
    canvas.height = landscape.height = aurora.height = Math.round(h * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    backdrop.setTransform(ratio, 0, 0, ratio, 0, 0);
    curtain.setTransform(ratio, 0, 0, ratio, 0, 0);
    compact = w < 650;
    const short = h < 580 && w >= h;
    middle = w / 2;
    ground = h * (short ? .71 : compact ? .70 : .77);
    treeHeight = Math.min(h * (compact ? .52 : short ? .58 : .622), w * (compact ? 1.31 : .74));
    treeWidth = Math.min(treeHeight * .435, w * (compact ? .395 : .28));
    unit = clamp(treeHeight / 490, .53, 1.75);
    cabin.show = !compact;
    cabin.s = clamp(h * .027, 12, 26);
    cabin.x = w * .13;
    cabin.y = h * .695 + 3;
    paintLandscape();
    paintAurora();
  }

  function paintCabin() {
    const { x, y, s } = cabin;
    backdrop.fillStyle = '#06131f';
    backdrop.fillRect(x - s, y - s * .8, s * 2, s * .8);
    backdrop.fillRect(x + s * .45, y - s * 1.5, s * .24, s * .5);
    backdrop.beginPath();
    backdrop.moveTo(x - s * 1.25, y - s * .78);
    backdrop.lineTo(x, y - s * 1.55);
    backdrop.lineTo(x + s * 1.25, y - s * .78);
    backdrop.closePath();
    backdrop.fill();
    backdrop.strokeStyle = '#d4e8f4b0';
    backdrop.lineWidth = Math.max(1, s * .09);
    backdrop.lineCap = backdrop.lineJoin = 'round';
    backdrop.beginPath();
    backdrop.moveTo(x - s * 1.22, y - s * .8);
    backdrop.lineTo(x, y - s * 1.55);
    backdrop.lineTo(x + s * 1.22, y - s * .8);
    backdrop.stroke();
    backdrop.fillStyle = '#ffd692';
    backdrop.fillRect(x - s * .6, y - s * .55, s * .38, s * .32);
    backdrop.fillRect(x + s * .2, y - s * .55, s * .38, s * .32);
  }

  function paintLandscape() {
    const random = generator(1482);
    const sky = backdrop.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#060f1b');
    sky.addColorStop(.48, '#111d32');
    sky.addColorStop(.76, '#122335');
    sky.addColorStop(1, '#050e19');
    backdrop.fillStyle = sky;
    backdrop.fillRect(0, 0, w, h);
    radial(backdrop, w * .75, h * .08, w * .69, h * .40, [[0,'#163f493a'],[.47,'#12395421'],[1,'#082d3900']]);
    radial(backdrop, w * .23, h * .36, w * .52, h * .35, [[0,'#31365d51'],[1,'#24294900']]);

    for (let i = 0; i < (compact ? 210 : 520); i++) {
      const x = random() * w;
      const y = random() * h * .75;
      const light = random();
      const r = .26 + light ** 5 * 1.15;
      backdrop.fillStyle = `rgba(198,226,248,${.09 + light ** 2 * .55})`;
      backdrop.beginPath();
      backdrop.arc(x, y, r, 0, TAU);
      backdrop.fill();
    }

    const lake = h * .695;
    for (let layer = 0; layer < 3; layer++) {
      const baseline = lake - h * (.14 - layer * .065);
      const ridgeColor = ['#182a40','#102437','#0a1a2b'][layer];
      backdrop.beginPath();
      backdrop.moveTo(0, lake + 4);
      for (let x = 0; x <= w + 5; x += 5) {
        const u = x / w;
        const peak = Math.sin(u * TAU * (2 + layer * .46) + layer * 1.42) * .44 + Math.cos(u * TAU * (4.4 + layer) + 1.65) * .26;
        backdrop.lineTo(x, baseline + peak * h * (.084 - layer * .012) + random() * h * .007);
      }
      backdrop.lineTo(w, lake + 4);
      backdrop.closePath();
      backdrop.fillStyle = ridgeColor;
      backdrop.fill();
    }
    for (let layer = 0; layer < 2; layer++) {
      backdrop.fillStyle = layer ? '#071723' : '#0c2132';
      for (let x = -16; x < w + 16; x += 7 + random() * (layer ? 18 : 10)) {
        const central = Math.abs(x - middle) / (w / 2);
        const height = h * (.018 + random() ** 1.9 * (layer ? .101 : .066)) * (.55 + central * .48);
        const y = lake + (layer ? 3 : -h * .018) - random() * h * .012;
        const breadth = height * (.14 + random() * .12);
        backdrop.beginPath();
        backdrop.moveTo(x, y - height);
        for (let tier = 1; tier <= 6; tier++) {
          const t = tier / 6;
          backdrop.lineTo(x + breadth * t, y - height + height * t);
          backdrop.lineTo(x + breadth * t * .52, y - height + height * (t - .075));
        }
        backdrop.lineTo(x, y + 2);
        for (let tier = 6; tier >= 1; tier--) {
          const t = tier / 6;
          backdrop.lineTo(x - breadth * t, y - height + height * t);
          backdrop.lineTo(x - breadth * t * .56, y - height + height * (t - .08));
        }
        backdrop.closePath();
        backdrop.fill();
      }
    }

    const water = backdrop.createLinearGradient(0, lake, 0, h);
    water.addColorStop(0, '#122a3c');
    water.addColorStop(.36, '#0b202d');
    water.addColorStop(1, '#040c16');
    backdrop.fillStyle = water;
    backdrop.fillRect(0, lake, w, h - lake);
    radial(backdrop, w * .5, lake + h * .065, w * .52, h * .155, [[0,'#28636651'],[.48,'#16685b30'],[1,'#061b2100']]);
    for (let i = 0; i < 470; i++) {
      const z = random() ** 1.35;
      const x = random() * w;
      const y = lake + z * (h - lake);
      const length = (2 + random() ** 2 * w * .136) * (.28 + z);
      const ripple = backdrop.createLinearGradient(x - length / 2, 0, x + length / 2, 0);
      ripple.addColorStop(0, '#55b59d00');
      ripple.addColorStop(.48, `rgba(93,176,186,${.025 + random() ** 3 * .19})`);
      ripple.addColorStop(1, '#55b59d00');
      backdrop.fillStyle = ripple;
      backdrop.fillRect(x - length / 2, y, length, .5 + z * .52);
    }
    if (cabin.show) paintCabin();
    const shade = backdrop.createRadialGradient(middle, h * .44, Math.min(w,h) * .34, middle, h * .44, Math.max(w,h) * .70);
    shade.addColorStop(0, '#050c1700');
    shade.addColorStop(1, '#03091292');
    backdrop.fillStyle = shade;
    backdrop.fillRect(0,0,w,h);
  }

  function paintAurora() {
    radial(curtain, w * .78, h * .07, w * .63, h * .33, [[0,'#17916a72'],[.45,'#177d6850'],[1,'#082d3900']]);
    const steps = Math.max(260, Math.ceil(w * ratio / 2));
    const pixelWidth = aurora.width / steps;
    for (let ribbon = 0; ribbon < 4; ribbon++) {
      for (let i = 0; i < steps; i++) {
        const x = i / steps;
        const phase = x * TAU;
        const y = h * (.12 + ribbon * .022 + Math.sin(phase * .89 + ribbon * .47) * .055 + Math.sin(phase * 1.9 + .7) * .028 + x * .028);
        const falloff = .32 + .68 * Math.sin(Math.PI * (x * .84 + .07)) ** 2;
        const fold = .72 + .28 * Math.sin(phase * 28 + Math.sin(phase * 4) * 3);
        const brightness = falloff * fold * (ribbon ? .55 : .84);
        const height = h * (.085 + .112 * (.5 + .5 * Math.sin(phase * 1.5 + ribbon)));
        const light = curtain.createLinearGradient(0, y - height, 0, y + h * .045);
        light.addColorStop(0, '#085e4b00');
        light.addColorStop(.55, `rgba(73,139,195,${.075 * brightness})`);
        light.addColorStop(.81, `rgba(55,228,167,${.29 * brightness})`);
        light.addColorStop(.93, `rgba(91,238,175,${.07 * brightness})`);
        light.addColorStop(1, '#1b986700');
        const left = Math.round(i * pixelWidth);
        const right = Math.round((i + 1) * pixelWidth);
        curtain.fillStyle = light;
        curtain.fillRect(left / ratio, y - height, (right - left) / ratio, height + h * .045);
      }
    }
  }

  function drawAurora(elapsed) {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const bright = smooth(cue.burst, cue.greeting + 2.3, elapsed);
    const age = elapsed - cue.crown;
    const surge = age >= 0 ? .3 * Math.exp(-age * 1.1) : 0;
    ctx.globalAlpha = Math.min(1, .12 + bright * (.76 + Math.sin(elapsed * .58) * .09) + surge);
    const sway = Math.sin(elapsed * .39) * w * .037;
    ctx.drawImage(aurora, sway - w * .079, -h * .015, w * 1.16, h * 1.035);
    ctx.restore();
  }

  function project(height, radius, angle, out) {
    const spread = (1 - height) ** .91;
    const depth = Math.sin(angle) * radius * spread;
    const perspective = 1 / (1 - depth * .185);
    out.x = middle + Math.cos(angle) * treeWidth * radius * spread * perspective;
    out.y = ground - height * treeHeight + depth * treeWidth * lean;
    out.z = depth;
    return out;
  }

  function halo(x, y, scale, opacity, warm = false) {
    ctx.save();
    ctx.globalAlpha = opacity;
    radial(ctx, x, y, scale, scale, warm ? WARM : COOL);
    ctx.restore();
  }

  function flare(x, y, size, power, spin) {
    halo(x, y, size * .92, power, true);
    halo(x, y, size * .41, power);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(spin);
    ctx.globalAlpha = power;
    for (let i = 0; i < 4; i++) {
      const length = size * (i % 2 === 0 ? 1.04 : .53);
      const streak = ctx.createLinearGradient(0, 0, 0, -length);
      streak.addColorStop(0, '#fdffff');
      streak.addColorStop(.21, '#d0eeffe1');
      streak.addColorStop(1, '#a9d6f000');
      ctx.fillStyle = streak;
      ctx.beginPath();
      ctx.moveTo(-size * .033, 0);
      ctx.lineTo(0, -length);
      ctx.lineTo(size * .033, 0);
      ctx.fill();
      ctx.rotate(Math.PI / 2);
    }
    ctx.restore();
  }

  function lensFlash(x, y, size, power) {
    if (power <= 0) return;
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = power;
    radial(ctx, x, y, size * 5.8, size * .29, [[0,'#c1e4ffec'],[.18,'#84baf89d'],[.45,'#6398ee45'],[1,'#63a5ff00']]);
    radial(ctx, x, y, size * 1.62, size * 1.37, [[0,'#fffbea'],[.13,'#fbffff'],[.29,'#ddf3ffb4'],[.59,'#a1c9f64d'],[1,'#b0daff00']]);
    ctx.restore();
  }

  function drawTwinkles(elapsed) {
    const limit = compact ? 30 : twinkles.length;
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.fillStyle = '#eaf6ff';
    for (let i = 0; i < limit; i++) {
      const star = twinkles[i];
      const pulse = Math.sin(elapsed * star.speed + star.phase) ** 2;
      const x = star.x * w;
      const y = star.y * h;
      const size = star.size * (.7 + .5 * pulse);
      halo(x, y, size * 1.7, .2 + .7 * pulse);
      if (star.size > 4.2) {
        const ray = size * 2.6;
        ctx.globalAlpha = .12 + .55 * pulse;
        ctx.fillRect(x - ray, y - .4, ray * 2, .8);
        ctx.fillRect(x - .4, y - ray, .8, ray * 2);
      }
    }
    ctx.restore();
  }

  function drawMeteor(elapsed) {
    if (!meteor) return;
    const progress = (elapsed - meteor.time) / meteor.life;
    if (progress < 0 || progress > 1) return;
    const travel = 1 - (1 - progress) ** 2;
    const x = meteor.x + meteor.dx * travel;
    const y = meteor.y + meteor.dy * travel;
    const power = Math.max(0, Math.sin(Math.PI * progress)) ** .7;
    const tail = .34 * power;
    const tx = x - meteor.dx * tail;
    const ty = y - meteor.dy * tail;
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const streak = ctx.createLinearGradient(x, y, tx, ty);
    streak.addColorStop(0, '#ffffff');
    streak.addColorStop(.25, '#c9e8ffb0');
    streak.addColorStop(1, '#9fd0ff00');
    ctx.strokeStyle = streak;
    ctx.globalAlpha = power;
    ctx.lineCap = 'round';
    ctx.lineWidth = unit * 1.5;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(tx, ty);
    ctx.stroke();
    ctx.restore();
    halo(x, y, unit * 8, power * .8);
  }

  function drawMist(elapsed) {
    const line = h * .695;
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    for (const band of mist) {
      const x = ((band.x + elapsed * band.speed) % 1.9 - .45) * w;
      ctx.globalAlpha = .5 + .32 * Math.sin(elapsed * .21 + band.phase);
      radial(ctx, x, line + (band.lift - .35) * h * .05, w * band.reach, h * (.022 + band.lift * .03), MIST);
    }
    ctx.restore();
  }

  function drawCabin(elapsed) {
    if (!cabin.show) return;
    const { x, y, s } = cabin;
    const flicker = .8 + .2 * Math.sin(elapsed * 3.3) * Math.sin(elapsed * 1.9 + 1);
    halo(x - s * .41, y - s * .39, s * 1.25, .5 * flicker, true);
    halo(x + s * .39, y - s * .39, s * 1.25, .5 * flicker, true);
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = .75 * flicker;
    radial(ctx, x, y + s * 1.25, s * .95, s * 1.7, HEARTH);
    for (let i = 0; i < 4; i++) {
      const rise = (elapsed * .09 + i / 4) % 1;
      ctx.globalAlpha = Math.sin(Math.PI * rise) * .8;
      radial(ctx, x + s * (.57 + rise * 1.5 + Math.sin(elapsed * .5 + i) * .12 * rise), y - s * (1.55 + rise * 3.1), s * (.22 + rise * .75), s * (.18 + rise * .5), SMOKE);
    }
    ctx.restore();
  }

  function drawBokeh(elapsed) {
    const strength = smooth(cue.crown, cue.greeting + 1.5, elapsed);
    if (!strength) return;
    const limit = compact ? 14 : bokeh.length;
    const base = Math.min(w, h) * 2;
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    for (let i = 0; i < limit; i++) {
      const orb = bokeh[i];
      const size = orb.size * base;
      const x = (orb.x + Math.sin(elapsed * .07 * orb.speed + orb.phase) * .03) * w;
      const rise = ((orb.y - elapsed * .006 * orb.speed) % 1 + 1) % 1;
      const y = rise * (h + size) - size / 2;
      ctx.globalAlpha = strength * (.06 + .12 * Math.sin(elapsed * .5 * orb.speed + orb.phase) ** 2);
      ctx.drawImage(bokehSprites[orb.tint], x - size / 2, y - size / 2, size, size);
    }
    ctx.restore();
  }

  function cometPoint(progress, zoom) {
    const turn = TAU * (.24 + progress * 2.04);
    const radius = treeWidth * (.035 + 1.54 * (1 - progress) ** .87);
    const elevation = treeHeight * (.11 - .72 * progress - .075 * progress ** 2) + Math.sin(turn) * radius * .17;
    projected.x = middle + Math.cos(turn) * radius * (1 + zoom * .32);
    projected.y = ground + elevation * (1 + zoom * 1.68) - h * zoom * .047;
    return projected;
  }

  function drawComet(elapsed) {
    if (elapsed > cue.burst + .76) return;
    const progress = clamp((elapsed - cue.spiral) / (cue.burst - cue.spiral), 0, 1);
    const zoom = smooth(cue.spiral, 2.17, elapsed) * (1 - smooth(2.21, cue.burst - .14, elapsed));
    const trailEnd = cometPoint(progress, zoom);
    const entrance = smooth(.10, cue.spiral, elapsed);
    const x = middle + (trailEnd.x - middle) * entrance;
    const y = ground - treeHeight * .27 + (trailEnd.y - ground + treeHeight * .27) * entrance;
    const peak = smooth(0, .28, elapsed);
    const fade = 1 - smooth(cue.burst - .03, cue.burst + .70, elapsed);
    const steps = Math.ceil(progress * 180);
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    if (steps) {
      ctx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const p = cometPoint(progress * i / steps, zoom);
        if (i) ctx.lineTo(p.x, p.y);
        else ctx.moveTo(p.x, p.y);
      }
      ctx.lineCap = 'round';
      ctx.globalAlpha = fade;
      ctx.strokeStyle = '#9ad6ff30';
      ctx.lineWidth = unit * 4.7;
      ctx.stroke();
      ctx.strokeStyle = '#ecf8ffcc';
      ctx.lineWidth = unit * 1.17;
      ctx.stroke();
      ctx.fillStyle = '#e8f7ff';
      for (const spark of tailSparks) {
        const age = spark.shift ** 2 * .72;
        const t = progress - age;
        if (t <= 0) continue;
        const p = cometPoint(t, zoom);
        const spread = (1 - t) * treeHeight * .11 * (age + .06);
        const size = spark.size * unit * (1 - age * .39);
        ctx.globalAlpha = fade * (.38 + spark.drop * .59) * (1 - age) ** 2;
        ctx.fillRect(p.x + spark.side * spread * 1.6, p.y + spark.drop * spread * 2.1, size, size);
      }
    }
    ctx.restore();
    const flash = smooth(cue.burst - .36, cue.burst, elapsed);
    lensFlash(x, y, unit * (17 + 7 * zoom + 15 * flash), peak * fade);
  }

  function drawStardust(elapsed) {
    if (elapsed < cue.burst || elapsed > cue.light + .25) return;
    const expand = smooth(cue.burst, cue.burst + .65, elapsed);
    const gather = smooth(cue.gather, cue.outline + .44, elapsed);
    const dissolve = 1 - smooth(cue.outline + .14, cue.light + .25, elapsed);
    const strength = smooth(cue.burst, cue.burst + .32, elapsed) * dissolve;
    const width = treeWidth * (.052 + 1.98 * expand) * (1 - gather * .91);
    const plane = ground + treeHeight * (.095 - .40 * smooth(cue.burst, cue.gather + .14, elapsed));
    const spread = treeHeight * (.047 + .22 * gather);
    const shock = (1 - smooth(cue.burst + .10, cue.burst + .95, elapsed)) * expand;
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = strength;
    radial(ctx, middle, plane, width * 1.12, spread * 1.85, [[0,'#e8f7ff69'],[.45,'#b6d9ff35'],[1,'#9fd8fc00']]);
    ctx.globalAlpha = shock;
    radial(ctx, middle, plane, Math.max(4, width * 1.19), treeHeight * .14, [[0,'#dff3ff09'],[.68,'#a9d6fd17'],[.84,'#cfeaff73'],[1,'#9fd8fc00']]);
    const limit = Math.floor((compact ? 5200 : stardust.length) * quality);
    for (let i = 0; i < limit; i++) {
      const s = stardust[i];
      const ring = s.lane < .35 ? .73 + s.radius * .24 : .18 + .80 * s.radius;
      const turn = s.angle + elapsed * (.72 + .45 * s.lane) + ring * TAU * .73;
      const swirls = Math.sin(turn * 3 - ring * 18 + elapsed * 1.09) * (.045 + s.lane * .088);
      const r = width * (ring + swirls);
      const x = middle + Math.cos(turn) * r;
      const y = plane + Math.sin(turn) * r * .26 + s.drift * spread * (1.6 + s.lane);
      const size = s.size * unit * (1 + shock * .77);
      ctx.globalAlpha = strength * (.24 + s.light * .68) * (.74 + .26 * Math.sin(turn + s.drift * 73) ** 2);
      ctx.fillStyle = s.light > .80 ? '#f6fcff' : '#b1d6fa';
      ctx.fillRect(x, y, size, size);
    }
    ctx.restore();
  }

  function drawCrownRings(elapsed) {
    const age = elapsed - cue.crown;
    if (age < 0 || age > 1.48) return;
    const y = ground - treeHeight - unit * 8;
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.fillStyle = '#f5f7e7';
    for (let ring = 0; ring < 3; ring++) {
      const life = age - ring * .135;
      if (life <= 0 || life >= 1.14) continue;
      const power = smooth(0, .085, life) * (1 - smooth(.28, 1.14, life));
      const r = (.09 + .87 * (1 - Math.exp(-life * 2.95))) * Math.min(w * .435, treeWidth * 1.37);
      for (let i = 0; i < 325; i++) {
        const s = stardust[(i + ring * 237) % stardust.length];
        const a = i / 325 * TAU + s.drift * .051;
        const radius = r + s.drift * (2 + life * 11) * unit;
        const x = middle + Math.cos(a) * radius;
        const py = y - life * treeHeight * .038 + Math.sin(a) * radius * .233 + Math.cos(a) * radius * .04;
        const size = unit * (.45 + s.size * .75);
        ctx.globalAlpha = power * (.22 + .77 * s.light);
        ctx.fillRect(x, py, size, size);
      }
    }
    ctx.restore();
    lensFlash(middle, y, (18 + age * 6) * unit, (.88 - age) * smooth(0, .055, age));
  }

  function drawIgnition(age) {
    if (age < 0 || age > 3.2) return;
    const y = ground - treeHeight - 8 * unit;
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const reach = treeHeight * (.45 + 1.25 * (1 - Math.exp(-age * 5)));
    ctx.globalAlpha = Math.exp(-age * 2.4) * .9;
    radial(ctx, middle, y, reach, reach, BLOOM);
    const rays = Math.exp(-age * 1.15) * .5 * smooth(0, .1, age);
    const length = treeHeight * (.75 + .5 * (1 - Math.exp(-age * 3)));
    ctx.translate(middle, y);
    ctx.rotate(age * .16);
    ctx.scale(length, length);
    ctx.fillStyle = gradientFor(ctx, RAY);
    for (let i = 0; i < 14; i++) {
      const a = i / 14 * TAU + Math.sin(i * 7.3) * .13;
      const span = .016 + (i % 3) * .011;
      const far = .62 + .38 * Math.abs(Math.sin(i * 4.1));
      ctx.globalAlpha = rays * (.5 + .5 * Math.abs(Math.cos(i * 2.9)));
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a - span) * far, Math.sin(a - span) * far);
      ctx.lineTo(Math.cos(a + span) * far, Math.sin(a + span) * far);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawShockwave(age) {
    if (age < 0 || age > 2.3) return;
    const lake = h * .695;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, lake, w, h - lake);
    ctx.clip();
    ctx.globalCompositeOperation = 'screen';
    ctx.strokeStyle = '#eef8ff';
    for (let ring = 0; ring < 3; ring++) {
      const life = age - ring * .2;
      if (life <= 0 || life >= 1.9) continue;
      const r = treeWidth * 1.1 + w * .78 * (1 - Math.exp(-life * 1.7));
      const fade = 1 - smooth(.15, 1.9, life);
      ctx.beginPath();
      ctx.ellipse(middle, ground + unit * 9, r, r * .19, 0, 0, TAU);
      ctx.globalAlpha = fade * .16;
      ctx.lineWidth = unit * 11;
      ctx.stroke();
      ctx.globalAlpha = fade * (.75 - ring * .2);
      ctx.lineWidth = unit * (2.2 - life * .8);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawGreenWater(elapsed) {
    const strength = smooth(cue.outline, cue.greeting + 2.6, elapsed);
    if (!strength) return;
    const near = h * .696;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, near, w, h - near);
    ctx.clip();
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = strength;
    const shine = ctx.createLinearGradient(0, near, 0, h);
    shine.addColorStop(0, '#71e7cc01');
    shine.addColorStop(.55, '#3ab5903a');
    shine.addColorStop(1, '#4bc68e15');
    ctx.strokeStyle = shine;
    for (let i = 0; i < 36; i++) {
      const depth = ((i / 36 + elapsed * .026) % 1) ** 1.75;
      const a = i * 2.173;
      const y = near + depth * (h - near);
      const shape = (4 + depth * 33) * Math.min(w / 870, 1.5);
      const x = (i * .181 % 1) * w;
      const span = w * (.13 + .18 * depth);
      ctx.lineCap = 'round';
      ctx.lineWidth = 1.5 + depth * 3.6;
      ctx.globalAlpha = strength * (.12 + .37 * Math.sin(a + elapsed * .47) ** 2);
      ctx.beginPath();
      ctx.moveTo(x - span, y + Math.sin(a) * shape * .5);
      ctx.bezierCurveTo(x - span * .7, y - shape, x - span * .21, y + shape * 1.18, x + span * .28, y + Math.cos(a) * shape * .25);
      ctx.bezierCurveTo(x + span * .61, y - shape * .48, x + span * .88, y + shape * .78, x + span, y);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawReflection(reveal, elapsed, warmth, fade) {
    if (reveal <= .02 || fade <= 0) return;
    ctx.save();
    const base = smooth(.02, .5, reveal) * fade;
    ctx.globalAlpha = base;
    radial(ctx, middle, ground + unit * 10, treeWidth * 1.48, treeHeight * .108, [[0,'#d4efff6f'],[.27,'#94d6f542'],[.66,'#4a97ac21'],[1,'#539bac00']]);
    radial(ctx, middle, ground + treeHeight * .1, treeWidth * 1.62, treeHeight * .25, [[0,'#64c8bd36'],[.54,'#31978b15'],[1,'#539bac00']]);
    if (warmth) {
      ctx.globalAlpha = base * warmth;
      radial(ctx, middle, ground + treeHeight * .07, treeWidth * 1.05, treeHeight * .15, HEARTH);
      ctx.globalAlpha = base;
    }
    const random = generator(6673);
    for (let i = 0; i < 117; i++) {
      const spread = random();
      const y = ground + spread * spread * treeHeight * .29;
      const x = middle + (random() - .5) * treeWidth * (1.4 + spread * 1.1);
      const length = (1 + random() ** 4 * 34) * unit;
      const ripple = .72 + .28 * Math.sin(elapsed * 1.5 + i * 2);
      ctx.fillStyle = `rgba(163,229,229,${.34 * (1 - spread) ** 1.25 * ripple})`;
      ctx.fillRect(x, y, length, unit * .57);
    }
    ctx.strokeStyle = '#d2eeff48';
    ctx.lineWidth = unit * .64;
    for (let i = 0; i < 3; i++) {
      ctx.globalAlpha = smooth(.15, .8, reveal) * (.54 - i * .11) * fade;
      ctx.beginPath();
      const radius = treeWidth * (1.04 + i * .17);
      const angle = elapsed * .42 + i * 1.71;
      ctx.ellipse(middle, ground + unit * (7 + i * 6), radius, radius * lean, 0, angle, angle + Math.PI * 1.39);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawRibbon(angle, reveal, opacity = 1) {
    const steps = Math.floor(reveal * 390);
    if (!steps) return;
    ctx.save();
    ctx.globalAlpha = opacity;
    for (const front of [false, true]) {
      ctx.beginPath();
      let pen = false;
      for (let i = 0; i <= steps; i++) {
        const z = i / 390;
        const point = project(z, 1.13 + Math.sin(z * TAU * 2) * .035, angle - z * TAU * 5.76, projected);
        if ((point.z >= 0) !== front) {
          pen = false;
          continue;
        }
        if (pen) ctx.lineTo(point.x, point.y);
        else ctx.moveTo(point.x, point.y);
        pen = true;
      }
      ctx.lineCap = 'round';
      ctx.lineWidth = unit * 4.9;
      ctx.strokeStyle = front ? '#b3dfff19' : '#abd5ff0d';
      ctx.stroke();
      ctx.lineWidth = unit * 1.13;
      ctx.strokeStyle = front ? '#e7f8ffdf' : '#b9ddff81';
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawRibbonHead(angle, rise, elapsed) {
    if (rise <= 0 || rise >= 1) return;
    const head = project(rise, 1.13 + Math.sin(rise * TAU * 2) * .035, angle - rise * TAU * 5.76, projected);
    const hx = head.x;
    const hy = head.y;
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.fillStyle = '#fff6dc';
    for (let i = 0; i < 150; i++) {
      const spark = tailSparks[i];
      const lag = spark.shift ** 1.6 * .16;
      const z = rise - lag;
      if (z <= 0) continue;
      const p = project(z, 1.13 + Math.sin(z * TAU * 2) * .035, angle - z * TAU * 5.76, projected);
      const drift = lag / .16;
      const size = spark.size * unit * (1.25 - drift * .7);
      ctx.globalAlpha = (1 - drift) ** 1.5 * (.5 + spark.drop * .5);
      ctx.fillRect(p.x + spark.side * drift * treeWidth * .22, p.y + spark.drop * drift * treeHeight * .11, size, size);
    }
    ctx.restore();
    lensFlash(hx, hy, unit * (11 + 3 * Math.sin(elapsed * 31)), .95);
  }

  function drawTree(elapsed) {
    const rise = clamp((elapsed - build.from) / (build.to - build.from), 0, 1);
    const settled = rise === 1;
    const grow = rise * 1.34;
    const landed = grow - .34;
    const reveal = clamp(landed, 0, 1);
    const age = elapsed - cue.crown;
    const warmth = smooth(cue.crown, cue.crown + 1.1, elapsed);
    const dimmer = .66 + .34 * warmth;
    const wave = age >= 0 && age < 1.3;
    const angle = -elapsed * .24 + .58 + orbit.yaw + 3.2 * (1 - smooth(cue.outline, cue.crown + .8, elapsed)) ** 2;
    const burst = viewer.burst;
    const solid = 1 - smooth(0, .45, burst);
    const span = Math.hypot(w, h) * .5;
    const centerY = h * .5;
    const swirl = burst * .6 - viewer.pos * .35;
    stage.angle = angle;
    stage.landed = landed;
    drawReflection(reveal, elapsed, warmth, solid);
    drawShockwave(age);
    if (solid > 0) {
      for (let i = 0; i < 8; i++) {
        const height = .026 + i * .112;
        if (height > landed) break;
        const alpha = smooth(0, .16, landed - height);
        ctx.globalAlpha = alpha * (.87 + i * .014) * solid;
        radial(ctx, middle, ground - height * treeHeight, treeWidth * (1 - height) * .94, treeHeight * .15,
          [[0,'#badfff27'],[.4,'#9eccf11a'],[.72,'#96cbeb09'],[1,'#9bd5f000']]);
      }
      ctx.globalAlpha = 1;
      if (warmth) {
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        ctx.globalAlpha = warmth * (.72 + .2 * Math.sin(elapsed * .9)) * solid;
        radial(ctx, middle, ground - treeHeight * .34, treeWidth * .8, treeHeight * .46, EMBER);
        ctx.restore();
      }
    }

    const count = Math.floor((compact ? 10800 : tree.length) * quality);
    for (let i = 0; i < count; i++) {
      const p = tree[i];
      let fly = 1;
      let ease = 1;
      if (!settled) {
        fly = (grow - p.height) / .34;
        if (fly <= 0) continue;
        if (fly < 1) ease = backOut(fly);
        else fly = 1;
      }
      const edge = 1 + Math.sin(p.angle * 6 + p.height * 27) * .067;
      const radius = p.radius * edge * (1 - p.tier * .25) * (.07 + .93 * ease);
      const height = Math.min(p.height * (.6 + .4 * ease), .999);
      const point = project(height, radius, p.angle + angle + (1 - ease) * 2.8, projected);
      let x = point.x;
      let y = point.y;
      const z = point.z;
      const variation = .64 + .36 * Math.sin(elapsed * (1.5 + p.size) + p.twinkle);
      const hot = 1 - fly;
      let light = ((p.size > .94 ? .43 : .25) + .53 * variation * (.79 + z * .26)) * dimmer * Math.min(1, fly * 5) + hot * .3;
      let size = p.size * unit * (1.03 + z * .34 + hot * .5);
      if (wave) {
        const d = (1 - p.height) - age * 1.7;
        const band = Math.exp(-d * d * 34);
        light += band * .9;
        size *= 1 + band * .55;
      }
      if (burst > 0) {
        const far = p.twinkle / TAU;
        const turn = p.angle + p.height * 9 + elapsed * .04 * (1.5 - far) + swirl;
        const reach = (.16 + far ** .6 * .9) * span;
        x += (middle + Math.cos(turn) * reach - x) * burst;
        y += (centerY + Math.sin(turn) * reach * .62 - y) * burst;
        light *= 1 - burst * .4;
        size *= 1 + burst * (far * 1.1 - .15);
      }
      ctx.globalAlpha = clamp(light, 0, 1);
      ctx.fillStyle = p.height > .61 && (p.color === 1 || p.color === 3) ? '#fff1cb' : dustColors[p.color];
      ctx.fillRect(x - size / 2, y - size / 2, size, size);
    }
    ctx.globalAlpha = 1;
    if (solid <= 0) return;

    for (const branch of branches) {
      const shown = smooth(0, .03, landed - branch.height - branch.lift);
      if (!shown) continue;
      const pulse = .72 + Math.sin(elapsed * 2.3 + branch.angle) * .27;
      ctx.beginPath();
      for (let i = 0; i <= 14; i++) {
        const part = i / 14;
        const p = project(branch.height + branch.lift * part ** 1.8, branch.radius + part * .13, branch.angle + angle + part * branch.arc, projected);
        if (i === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      }
      ctx.globalAlpha = (.13 + branch.glint * .22) * pulse * shown * solid;
      ctx.strokeStyle = branch.glint > .81 ? '#f9e7b6' : '#c5e9ff';
      ctx.lineWidth = (.35 + branch.glint * .63) * unit;
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    drawRibbon(angle, rise, (.84 + .16 * rise) * solid);
    drawRibbonHead(angle, rise, elapsed);

    for (const o of ornaments) {
      const pop = clamp((landed - o.height) / .09, 0, 1);
      if (!pop) continue;
      const p = project(o.height, .87, o.angle + angle, projected);
      if (p.z < -.065) continue;
      const radius = o.size * unit * backOut(pop);
      const alpha = (.60 + .4 * Math.sin(elapsed * 1.84 + o.phase) ** 2) * smooth(-.065, .18, p.z) * solid;
      const gold = o.phase > 2;
      halo(p.x, p.y, radius * 3.3, alpha * .49, gold);
      ctx.globalAlpha = alpha;
      const glass = ctx.createRadialGradient(p.x - radius * .34, p.y - radius * .39, radius * .06, p.x, p.y, radius);
      glass.addColorStop(0, '#fffdf6');
      glass.addColorStop(.27, gold ? '#edd8a0' : '#e4f7ff');
      glass.addColorStop(.72, gold ? '#a38752b6' : '#7baccaaf');
      glass.addColorStop(1, gold ? '#f9db9b' : '#cef0ff');
      ctx.fillStyle = glass;
      ctx.beginPath();
      ctx.arc(p.x, p.y, radius, 0, TAU);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    if (age > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      for (const light of lights) {
        const since = age * 1.7 - (1 - light.height);
        if (since <= 0) continue;
        const kick = Math.exp(-since * 6);
        const p = project(light.height, 1.03, angle + 1.3 + light.height * TAU * 4.6 + light.wobble * .12, projected);
        const facing = .3 + .7 * smooth(-.35, .25, p.z);
        const chase = .5 + .5 * Math.sin(elapsed * 1.9 - light.height * 13);
        const glow = (.38 + .62 * Math.sin(elapsed * light.speed + light.phase) ** 2) * (.62 + .38 * chase) * facing;
        const size = unit * (15 + 9 * glow) * (1 + p.z * .22) * (1 + .6 * kick);
        ctx.globalAlpha = clamp(glow * Math.min(1, since * 9) * (1 + 1.1 * kick) * solid, 0, 1);
        ctx.drawImage(bulbSprites[light.tint], p.x - size / 2, p.y - size / 2, size, size);
      }
      ctx.restore();
    }

    if (age >= 0) {
      const star = smooth(0, .14, age);
      const power = star * (.84 + .14 * Math.sin(elapsed * 2.1) ** 2) * solid;
      const flash = age < 2 ? Math.exp(-age * 3.6) : 0;
      drawIgnition(age);
      flare(middle, ground - treeHeight - 8 * unit, (66 + 70 * flash) * unit, power, .24 + Math.sin(elapsed * .37) * .32);
      drawCrownRings(elapsed);
    }
  }

  function drawFrames(elapsed) {
    const count = frames.length;
    if (!count) return;
    const burst = viewer.burst;
    const centerY = h * .5;
    const stepAngle = TAU / count;
    frameOrder.length = 0;
    for (let i = 0; i < count; i++) {
      const frame = frames[i];
      frame.vis = 0;
      if (!frame.small) continue;
      const pop = clamp((stage.landed - frame.height) / .09, 0, 1);
      if (!pop) continue;
      const p = project(frame.height, 1.06, frame.angle + stage.angle, projected);
      let x = p.x;
      let y = p.y + treeWidth * .04;
      let width = Math.max(30, treeWidth * .25) * (1 + p.z * .16) * backOut(pop);
      let rot = frame.tilt + Math.sin(elapsed * 1.1 + frame.phase) * .05;
      let vis = smooth(-.3, .05, p.z);
      let depth = p.z;
      let squeeze = 1;
      let near = 0;
      if (burst > 0) {
        const d = ringOffset(i);
        const theta = d * stepAngle;
        const facing = Math.cos(theta);
        near = smooth(0, 1, 1 - Math.abs(d));
        const full = Math.min(w * .86, h * .76 * frame.fa, 900);
        const side = Math.min(full * .4, Math.max(64, w * .16)) * (.62 + .19 * (facing + 1));
        const ringWidth = side + (full - side) * near;
        const ringX = middle + Math.sin(theta) * w * .46;
        const ringY = centerY - (1 - facing) * h * .11 * (1 - near);
        x += (ringX - x) * burst;
        y += (ringY - y) * burst;
        width += (ringWidth - width) * burst;
        rot *= 1 - burst;
        vis += (.38 + .62 * smooth(-.4, .5, facing) - vis) * burst;
        depth += (facing + near - depth) * burst;
        squeeze = 1 + (.3 + .7 * Math.abs(facing) - 1) * (1 - near) * burst;
        near *= burst;
      }
      frame.x = x;
      frame.y = y;
      frame.w = width * squeeze;
      frame.h = width / frame.fa;
      frame.rot = rot;
      frame.vis = vis;
      frame.z = depth;
      frame.squeeze = squeeze;
      frame.near = near;
      frameOrder.push(frame);
    }
    frameOrder.sort((a, b) => a.z - b.z);
    for (const frame of frameOrder) {
      if (frame.vis < .02) continue;
      if (burst < .5) halo(frame.x, frame.y, frame.w * .95, .22 * frame.vis * (1 - burst * 2), true);
      const width = frame.w / frame.squeeze;
      ctx.save();
      ctx.translate(frame.x, frame.y);
      ctx.rotate(frame.rot);
      ctx.scale(frame.squeeze, 1);
      ctx.globalAlpha = frame.vis;
      if (frame.near > .02) {
        ctx.shadowColor = 'rgba(0,0,0,.55)';
        ctx.shadowBlur = 40 * frame.near;
        ctx.shadowOffsetY = 14 * frame.near;
      }
      const image = width > 190 && frame.large ? frame.large : frame.small;
      ctx.drawImage(image, -width / 2, -frame.h / 2, width, frame.h);
      ctx.restore();
    }
  }

  function frameAt(x, y) {
    let best = -1;
    for (let i = 0; i < frames.length; i++) {
      const frame = frames[i];
      if (frame.vis < .45) continue;
      if (Math.abs(x - frame.x) > frame.w / 2 + 6 || Math.abs(y - frame.y) > frame.h / 2 + 6) continue;
      if (best < 0 || frame.z > frames[best].z) best = i;
    }
    return best;
  }

  function canView() {
    return frames.length > 0 && (reduced || (performance.now() - start) / 1000 > cue.crown + 1.3);
  }

  function dragUnit() {
    return Math.max(140, w * .3);
  }

  function turnTo(index) {
    const count = frames.length;
    if (!count) return;
    let d = ((index - viewer.goal) % count + count) % count;
    if (d > count / 2) d -= count;
    viewer.goal = Math.round(viewer.goal + d);
    queuePaint();
  }

  function stepPhoto(direction) {
    if (frames.length < 2) return;
    viewer.goal = Math.round(viewer.goal) + direction;
    queuePaint();
  }

  function openViewer(index) {
    if (!frames.length) return;
    viewer.open = true;
    viewer.pos = viewer.goal = index;
    night.classList.add('viewing');
    viewerUi.hidden = false;
    get('viewer-prev').hidden = get('viewer-next').hidden = frames.length < 2;
    queuePaint();
  }

  function closeViewer() {
    viewer.open = false;
    night.classList.remove('viewing');
    viewerUi.hidden = true;
    canvas.style.cursor = '';
    queuePaint();
  }

  function addFirework(x, y, time, colorIndex, launch = 0) {
    if (fireworks.length >= 5) fireworks.shift();
    const color = fireworkColors[colorIndex % fireworkColors.length];
    const size = Math.min(h * .182, w * .235) * (.79 + Math.random() * .27);
    const sparks = Array.from({ length: Math.round((compact ? 185 : 345) * quality) }, (_, i) => {
      const angle = i * 2.3999632297 + Math.random() * .085;
      const z = 1 - Math.random() * 2;
      const shell = Math.sqrt(1 - z * z) * (.45 + Math.random() ** .52 * .69);
      return { x: Math.cos(angle) * shell, y: Math.sin(angle) * shell, flicker: Math.random() * TAU, life: .72 + Math.random() * .66 };
    });
    fireworks.push({ x, y, time: time + launch, launch, color, size, sparks });
  }

  function drawFireworks(elapsed) {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    for (let i = fireworks.length - 1; i >= 0; i--) {
      const { x, y, time, launch, color, size, sparks } = fireworks[i];
      const age = elapsed - time;
      if (age > 3.36) {
        fireworks.splice(i, 1);
        continue;
      }
      if (age < 0) {
        const progress = clamp(1 + age / launch, 0, 1);
        const lift = 1 - (1 - progress) ** 1.7;
        const offset = (x > middle ? 1 : -1) * w * .041;
        const px = x + offset * (1 - lift);
        const py = y + (Math.max(y + size * .34, h * .61) - y) * (1 - lift);
        const tip = ctx.createLinearGradient(px, py, px + offset * .21, py + size * .56);
        tip.addColorStop(0, `rgba(${color.join(',')},.75)`);
        tip.addColorStop(1, `rgba(${color.join(',')},0)`);
        ctx.strokeStyle = tip;
        ctx.lineWidth = unit * 1.38;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.quadraticCurveTo(px + offset * .037, py + size * .25, px + offset * .21, py + size * .56);
        ctx.stroke();
        halo(px, py, unit * 6.4, .63, true);
        continue;
      }
      const t = Math.max(0, age);
      if (t < .26) lensFlash(x, y, unit * (7 + t * 14), (1 - t / .26) * .68);
      const distance = size * (1 - Math.exp(-t * 2.15));
      const trail = size * (.39 + .11 * Math.sin(t * 4.5)) * Math.exp(-t * 1.02);
      const gravity = size * .145 * t * t;
      const tint = `rgb(${color.join(',')})`;
      ctx.strokeStyle = tint;
      ctx.lineWidth = unit * 1.05;
      for (const spark of sparks) {
        const fade = (1 - smooth(.46, 2.58 * spark.life, t)) * smooth(0, .08, t);
        if (fade < .011) continue;
        const px = x + spark.x * distance;
        const py = y + spark.y * distance + gravity;
        const tail = Math.min(trail, distance * .92);
        const brightness = fade * (.53 + .47 * Math.sin(t * 18 + spark.flicker) ** 2);
        ctx.globalAlpha = brightness * .24;
        ctx.beginPath();
        ctx.moveTo(px - spark.x * tail, py - spark.y * tail - gravity * .29);
        ctx.lineTo(px, py);
        ctx.stroke();
        ctx.globalAlpha = brightness * .52;
        ctx.beginPath();
        ctx.moveTo(px - spark.x * tail * .57, py - spark.y * tail * .57 - gravity * .14);
        ctx.lineTo(px, py);
        ctx.stroke();
        ctx.globalAlpha = brightness * .91;
        ctx.fillStyle = '#ebfdff';
        ctx.fillRect(px, py, unit, unit);
        if (t > .63 && spark.flicker > 4.5) {
          ctx.globalAlpha = brightness * .47;
          ctx.fillStyle = tint;
          ctx.fillRect(px - spark.x * tail * 1.18, py - spark.y * tail * 1.18 - gravity * .11, unit * .72, unit * .72);
        }
      }
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  function drawSnow(elapsed) {
    const strength = smooth(cue.snow, cue.snow + 2.5, elapsed);
    if (!strength) return;
    for (const flake of snow) {
      const shift = Math.sin(elapsed * (.27 + flake.depth * .21) + flake.phase) * (13 + 21 * flake.depth) + elapsed * (3 + flake.depth * 11);
      const x = ((flake.x * w + shift + w) % (w + 20));
      const y = (flake.y * h + elapsed * (8 + flake.depth * 43)) % (h + 12) - 6;
      const size = (.48 + flake.depth ** 3.8 * 6.4) * Math.max(.68, unit);
      const alpha = strength * (.19 + flake.depth * .48);
      if (flake.depth > .86) halo(x, y, size * 2.1, alpha * .66);
      ctx.beginPath();
      ctx.fillStyle = `rgba(221,242,255,${alpha})`;
      ctx.arc(x, y, size * (flake.depth > .86 ? .68 : 1), 0, TAU);
      ctx.fill();
    }
    for (const flake of nearSnow) {
      const x = (flake.x * w + elapsed * 26 * flake.speed + Math.sin(elapsed * .6 + flake.phase) * 30 + w) % (w + 80) - 40;
      const y = (flake.y * h + elapsed * 78 * flake.speed) % (h + 80) - 40;
      halo(x, y, flake.size * Math.max(.7, unit), strength * .16);
    }
  }

  function paint(now) {
    frameId = 0;
    if (!w || !h) return;
    const delta = now - lastFrame;
    lastFrame = now;
    if (delta > 24 && delta < 250) {
      if (++slowFrames > 20 && quality > .45) {
        quality = Math.max(.45, quality - .15);
        slowFrames = 0;
      }
    } else if (slowFrames > 0) slowFrames--;
    const elapsed = (now - start) / 1000;
    const sceneTime = reduced ? 12.8 : elapsed;
    const step = clamp(delta / 1000, 0, .05);
    const goal = viewer.open ? 1 : 0;
    viewer.burst = reduced ? goal : viewer.burst + (goal - viewer.burst) * (1 - Math.exp(-step * (goal ? 4.2 : 5.5)));
    if (Math.abs(goal - viewer.burst) < .002) viewer.burst = goal;
    if (!drag.active || !drag.moved) {
      viewer.pos = reduced ? viewer.goal : viewer.pos + (viewer.goal - viewer.pos) * (1 - Math.exp(-step * 8));
      if (Math.abs(viewer.goal - viewer.pos) < .001) viewer.pos = viewer.goal;
    }
    let made = false;
    for (let i = 0; i < frames.length; i++) {
      const frame = frames[i];
      if (!viewer.open && !viewer.burst) {
        frame.large = null;
        continue;
      }
      const distance = Math.abs(ringOffset(i));
      if (distance > 2) frame.large = null;
      else if (viewer.open && distance < .8 && !frame.large && frame.image && !made) {
        frame.large = polaroid(frame.image, frame.photo.caption, 900);
        made = true;
      }
    }
    if (!drag.active && orbit.spin) {
      orbit.yaw += orbit.spin * step * 1000;
      orbit.spin *= Math.exp(-step * 3);
      if (Math.abs(orbit.spin) < .00002) orbit.spin = 0;
    }
    lean = clamp(.219 + orbit.pitch, .07, .42);
    const age = sceneTime - cue.crown;
    const punch = age >= 0 && age < 2.5 ? Math.exp(-age * 3.4) : 0;
    const zoom = 1 + .03 * smooth(cue.outline, cue.crown, sceneTime) * (1 - smooth(cue.crown, cue.crown + 2.2, sceneTime)) + .04 * punch;
    ctx.save();
    if (zoom > 1) {
      const focus = ground - treeHeight * .5;
      const shake = punch * unit * 3.5;
      ctx.translate(middle + Math.sin(age * 71) * shake, focus + Math.cos(age * 57) * shake);
      ctx.scale(zoom, zoom);
      ctx.translate(-middle, -focus);
    }
    ctx.drawImage(landscape, 0, 0, w, h);
    drawTwinkles(sceneTime);
    drawAurora(sceneTime);
    drawGreenWater(sceneTime);
    drawCabin(sceneTime);
    drawMist(sceneTime);
    const hush = .44 * smooth(cue.gather, cue.outline + .2, sceneTime) * (1 - smooth(cue.crown - .02, cue.crown + .4, sceneTime));
    const veil = Math.max(hush, .58 * viewer.burst);
    if (veil > .004) {
      ctx.globalAlpha = veil;
      ctx.fillStyle = '#02060d';
      ctx.fillRect(0, 0, w, h);
      ctx.globalAlpha = 1;
    }
    if (!reduced && elapsed >= nextMeteor) {
      const fromLeft = Math.random() < .5;
      meteor = {
        time: elapsed,
        x: w * (fromLeft ? .08 + Math.random() * .3 : .92 - Math.random() * .3),
        y: h * (.04 + Math.random() * .12),
        dx: (fromLeft ? 1 : -1) * w * (.2 + Math.random() * .12),
        dy: h * (.1 + Math.random() * .07),
        life: .85 + Math.random() * .4,
      };
      nextMeteor = elapsed + 5.5 + Math.random() * 7;
    }
    drawMeteor(elapsed);
    if (!reduced && !viewer.open && elapsed >= nextBurst) {
      if (!burstCount) {
        addFirework(w * .228, h * .29, elapsed, 0, .44);
        addFirework(w * .771, h * .25, elapsed, 1, .44);
        burstCount = 2;
        nextBurst = elapsed + 1.5;
      } else {
        const right = burstCount % 2 === 0;
        addFirework(w * (right ? .771 : .228), h * (.261 + (burstCount % 3) * .043), elapsed, burstCount, .44);
        burstCount++;
        nextBurst = elapsed + (burstCount < 4 ? 1.22 : 1.67);
      }
    }
    drawFireworks(elapsed);
    drawComet(sceneTime);
    drawStardust(sceneTime);
    if (sceneTime >= cue.outline) drawTree(sceneTime);
    if (age >= 0 && age < 1) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      ctx.globalAlpha = .4 * Math.exp(-age * 6.5);
      ctx.fillStyle = '#e4f3ff';
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }
    drawSnow(sceneTime);
    drawBokeh(sceneTime);
    drawFrames(sceneTime);
    ctx.restore();
    message.classList.toggle('is-visible', reduced || elapsed >= cue.greeting);
    if ((!reduced || fireworks.length) && !document.hidden) queuePaint();
  }

  function queuePaint() {
    if (!frameId) frameId = requestAnimationFrame(paint);
  }

  function replay() {
    if (viewer.open) closeViewer();
    viewer.burst = 0;
    viewer.pos = viewer.goal = 0;
    orbit.yaw = orbit.pitch = orbit.spin = 0;
    stage.landed = -1;
    start = performance.now();
    nextBurst = cue.fireworks;
    burstCount = 0;
    fireworks.length = 0;
    meteor = null;
    nextMeteor = cue.greeting + 2.4;
    if (!reduced) message.classList.remove('is-visible');
    queuePaint();
  }

  function fireworksAt(x, y) {
    const time = (performance.now() - start) / 1000;
    addFirework(x, y, time - (reduced ? .31 : 0), burstCount++);
    if (reduced) {
      paint(performance.now());
      fireworks.length = 0;
      cancelAnimationFrame(frameId);
      frameId = 0;
    } else queuePaint();
  }

  get('replay').addEventListener('click', replay);
  get('firework').addEventListener('click', () => {
    const right = burstCount % 2 === 0;
    fireworksAt(w * (right ? .77 : .23), h * .284);
  });
  get('gallery').addEventListener('click', () => {
    if (!frames.length) return;
    if (!canView()) start = performance.now() - (cue.crown + 1.4) * 1000;
    openViewer(0);
  });
  get('viewer-close').addEventListener('click', closeViewer);
  get('viewer-prev').addEventListener('click', () => stepPhoto(-1));
  get('viewer-next').addEventListener('click', () => stepPhoto(1));
  document.addEventListener('keydown', event => {
    if (!viewer.open) return;
    if (event.key === 'Escape') closeViewer();
    else if (event.key === 'ArrowLeft') stepPhoto(-1);
    else if (event.key === 'ArrowRight') stepPhoto(1);
  });
  night.addEventListener('wheel', event => {
    if (!viewer.open) return;
    event.preventDefault();
    const now = performance.now();
    if (now - wheelAt < 220) return;
    const amount = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
    if (Math.abs(amount) < 4) return;
    wheelAt = now;
    stepPhoto(amount > 0 ? 1 : -1);
  }, { passive: false });

  canvas.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    drag.active = true;
    drag.id = event.pointerId;
    drag.moved = false;
    drag.startX = drag.x = event.clientX;
    drag.startY = drag.y = event.clientY;
    drag.time = performance.now();
    drag.vx = 0;
    drag.from = viewer.pos;
    orbit.spin = 0;
    try { canvas.setPointerCapture(event.pointerId); } catch {}
  });
  canvas.addEventListener('pointermove', event => {
    if (!drag.active || event.pointerId !== drag.id) {
      if (!drag.active && frames.length) {
        const bounds = canvas.getBoundingClientRect();
        canvas.style.cursor = frameAt(event.clientX - bounds.left, event.clientY - bounds.top) >= 0 ? 'pointer' : '';
      }
      return;
    }
    const now = performance.now();
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    const span = Math.max(1, now - drag.time);
    if (!drag.moved && Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) > 8) {
      drag.moved = true;
      canvas.style.cursor = 'grabbing';
    }
    if (drag.moved) {
      drag.vx = drag.vx * .5 + dx / span * .5;
      if (viewer.open) {
        if (frames.length > 1) viewer.pos = viewer.goal = drag.from - (event.clientX - drag.startX) / dragUnit();
      } else {
        orbit.yaw -= dx / treeWidth * 1.25;
        orbit.pitch = clamp(orbit.pitch + dy / h * .55, -.14, .2);
      }
      queuePaint();
    }
    drag.x = event.clientX;
    drag.y = event.clientY;
    drag.time = now;
  });
  canvas.addEventListener('pointerup', event => {
    if (!drag.active || event.pointerId !== drag.id) return;
    drag.active = false;
    canvas.style.cursor = '';
    if (drag.moved) {
      const speed = performance.now() - drag.time > 90 ? 0 : drag.vx;
      if (viewer.open) viewer.goal = Math.round(clamp(viewer.pos - speed * 170 / dragUnit(), viewer.pos - 2.4, viewer.pos + 2.4));
      else orbit.spin = -speed / treeWidth * 1.25;
      queuePaint();
      return;
    }
    const bounds = canvas.getBoundingClientRect();
    const x = event.clientX - bounds.left;
    const y = event.clientY - bounds.top;
    const hit = frameAt(x, y);
    if (viewer.open) {
      if (hit < 0) {
        closeViewer();
        return;
      }
      const count = frames.length;
      const current = ((Math.round(viewer.pos) % count) + count) % count;
      if (hit !== current) turnTo(hit);
      return;
    }
    if (hit >= 0 && canView()) {
      openViewer(hit);
      return;
    }
    fireworksAt(x, y);
  });
  canvas.addEventListener('pointercancel', event => {
    if (event.pointerId !== drag.id) return;
    drag.active = false;
    canvas.style.cursor = '';
    if (viewer.open) viewer.goal = Math.round(viewer.pos);
    queuePaint();
  });
  let resizeQueued = false;
  window.addEventListener('resize', () => {
    if (resizeQueued) return;
    resizeQueued = true;
    requestAnimationFrame(() => {
      resizeQueued = false;
      resize();
      queuePaint();
    });
  });
  let hiddenAt = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      hiddenAt = performance.now();
      return;
    }
    if (hiddenAt) start += performance.now() - hiddenAt;
    hiddenAt = 0;
    queuePaint();
  });
  motion.addEventListener('change', () => { reduced = motion.matches; replay(); });
  syncFrames();
  resize();
  replay();
})();

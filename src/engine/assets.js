/**
 * 确定性数学资产加载器（加载 scripts/extract-assets.mjs 生成的点云与傅里叶轮廓 JSON）
 * 原则：
 *   1. 通过 manifest.json 仅拉取实际已生成的资产，对尚未生成的可选资产零 404 请求、零控制台报错
 *   2. 任意资产缺失或校验失败时均优雅回退至纯程序化几何，保证引擎永不崩溃
 */

const EMPTY_ASSETS = Object.freeze({
  gemini_eyes: null,
  embodied_hand: null,
  gemini_portrait: null,
  gemini_fullbody: null,
  gemini_silhouette: null,
  dried_fish: null,
  stardust_curled: null,
  stardust_portrait: null,
  stardust_chair: null,
  stardust_sprint: null,
  scene1_walk_cloud: null,
  scene1_point_cloud: null,
  scene1_squat_cloud: null,
  act4_offer_cloud: null,
  act4_clasp_cloud: null,
  act4_kneel_cloud: null,
  scene1_walk_motion: null,
  scene1_squat_motion: null,
  fisheye_crt_contours: null,
  lidar_room_1: null,
  lidar_room_2: null,
  lidar_room_3: null,
  gemini_fisheye_crt_img: null,
  crt_bezel_closeup_img: null,
  crt_bezel_nested_img: null,
  neon_female_contour: null,
  neon_male_contour: null,
  neon_cat_lineart: null,
  neon_gemini_female_img: null,
  neon_gemini_male_img: null,
  honeycomb_avatar: null,
  music_image: null,
});

let cachedAssets = { ...EMPTY_ASSETS };

function isValidPointCloud(data) {
  return (
    data &&
    data.type === 'point_cloud' &&
    Array.isArray(data.points) &&
    data.points.length > 0 &&
    Array.isArray(data.points[0]) &&
    data.points[0].length >= 8
  );
}

function isValidFourierContour(data) {
  return (
    data &&
    data.type === 'fourier_contour' &&
    Array.isArray(data.coeffs) &&
    data.coeffs.length > 0 &&
    typeof data.coeffs[0].k === 'number' &&
    typeof data.coeffs[0].amp === 'number'
  );
}

function isValidVectorContours(data) {
  return (
    data &&
    data.type === 'vector_contours' &&
    Array.isArray(data.strokes) &&
    data.strokes.length > 0 &&
    Array.isArray(data.strokes[0].pts) &&
    data.strokes[0].pts.length >= 2
  );
}

function isValidNeonContour(data) {
  return (
    data &&
    data.type === 'neon_contour' &&
    Array.isArray(data.segments) &&
    data.segments.length > 0 &&
    Array.isArray(data.segments[0].pts) &&
    data.segments[0].pts.length >= 2
  );
}

function isValidNeonLineart(data) {
  return (
    data &&
    data.type === 'neon_lineart' &&
    Array.isArray(data.strokes) &&
    data.strokes.length > 0 &&
    Array.isArray(data.strokes[0].pts) &&
    data.strokes[0].pts.length >= 2
  );
}

function parseMotionCloudBin(arrayBuffer, meta = null) {
  if (!arrayBuffer || arrayBuffer.byteLength < 32) return null;
  const view = new DataView(arrayBuffer);
  const magic =
    String.fromCharCode(view.getUint8(0), view.getUint8(1), view.getUint8(2), view.getUint8(3));
  if (magic !== 'SDMC') return null;
  const version = view.getUint16(4, true);
  const rawFps = view.getUint16(6, true);
  const fps = version >= 2 ? rawFps / 100 : rawFps;
  const frameCount = view.getUint16(8, true);
  const particleCount = view.getUint16(10, true);
  const aspect = view.getFloat32(12, true);
  const minX = view.getFloat32(16, true);
  const maxX = view.getFloat32(20, true);
  const minY = view.getFloat32(24, true);
  const maxY = view.getFloat32(28, true);

  const expectedBytes = 32 + frameCount * particleCount * 8;
  if (arrayBuffer.byteLength < expectedBytes || frameCount <= 0 || particleCount <= 0) return null;

  return {
    type: 'motion_cloud_bin',
    version,
    fps,
    frameCount,
    particleCount,
    duration: frameCount / Math.max(1, fps),
    eyeMagCount: meta?.eyeMagCount ?? 0,
    eyeGoldCount: meta?.eyeGoldCount ?? 0,
    starPeakCount: meta?.starPeakCount ?? 0,
    aspect,
    bbox: { minX, maxX, minY, maxY },
    // 零拷贝视图：Int16 (步长4 -> x,y) + Uint8 (步长8 -> +4,+5,+6,+7 为 r,g,b,a)
    i16: new Int16Array(arrayBuffer, 32),
    u8: new Uint8Array(arrayBuffer, 32),
  };
}

async function preloadDeterministicImage(url) {
  if (typeof Image === 'undefined') return null;
  try {
    const img = new Image();
    img.decoding = 'async';
    await new Promise((resolve, reject) => {
      img.onload = resolve;
      img.onerror = reject;
      img.src = url;
    });
    if (typeof img.decode === 'function') {
      await img.decode();
    }
    return img.naturalWidth > 0 ? img : null;
  } catch {
    return null;
  }
}

/**
 * 将高保真 RGB 颜色确定性量化到 32 级步长（约 30~50 个精灵缓存槽，兼顾原画渐变与 60FPS 显存占用）
 */
export function quantizeRgbToHex(r, g, b, step = 32) {
  const q = (v) => {
    const snapped = Math.round(v / step) * step;
    return Math.max(0, Math.min(255, snapped));
  };
  const qr = q(r);
  const qg = q(g);
  const qb = q(b);
  return `#${qr.toString(16).padStart(2, '0')}${qg.toString(16).padStart(2, '0')}${qb.toString(16).padStart(2, '0')}`.toUpperCase();
}

export function getExtractedAssets() {
  return cachedAssets;
}

export function setExtractedAssets(next) {
  cachedAssets = { ...EMPTY_ASSETS, ...(next || {}) };
  return cachedAssets;
}

/**
 * 按 manifest.json 并发加载全部已提取的数学资产，在 window.__MV__.ready 之前完成
 */
export async function loadExtractedAssets(manifestUrl = '/src/assets/extracted/manifest.json') {
  const loaded = { ...EMPTY_ASSETS };
  try {
    const res = await fetch(manifestUrl, { cache: 'no-store' });
    if (!res.ok) {
      cachedAssets = loaded;
      return cachedAssets;
    }
    const manifest = await res.json();
    const entries = manifest && manifest.assets && typeof manifest.assets === 'object'
      ? Object.entries(manifest.assets)
      : [];

    await Promise.all(
      entries.map(async ([key, meta]) => {
        if (!meta || typeof meta.url !== 'string' || !(key in loaded)) return;
        try {
          const itemRes = await fetch(meta.url, { cache: 'no-store' });
          if (!itemRes.ok) return;
          if (meta.type === 'motion_cloud_bin') {
            const buf = await itemRes.arrayBuffer();
            const parsed = parseMotionCloudBin(buf, meta);
            if (parsed) loaded[key] = parsed;
            return;
          }
          const payload = await itemRes.json();
          if (meta.type === 'point_cloud' && isValidPointCloud(payload)) {
            loaded[key] = payload;
          } else if (meta.type === 'fourier_contour' && isValidFourierContour(payload)) {
            loaded[key] = payload;
          } else if (meta.type === 'vector_contours' && isValidVectorContours(payload)) {
            loaded[key] = payload;
          } else if (meta.type === 'neon_contour' && isValidNeonContour(payload)) {
            loaded[key] = payload;
          } else if (meta.type === 'neon_lineart' && isValidNeonLineart(payload)) {
            loaded[key] = payload;
          }
        } catch {
          // 单项资产加载失败时静默回退程序化模型
        }
      })
    );
  } catch {
    // manifest 缺失时静默回退纯程序化几何
  }

  // V5.0 Scene 2 & Scene 5A：在 window.__MV__.ready 之前完成原画确定性预加载与完全解码
  const preloadFirstAvailable = async (urls) => {
    for (const url of urls) {
      const img = await preloadDeterministicImage(url);
      if (img) return img;
    }
    return null;
  };
  const [fisheyeImg, crtCloseupBezelImg, neonFemaleImg, neonMaleImg, honeycombAvatarImg, musicImageImg] = await Promise.all([
    preloadDeterministicImage('/assets/concepts/gemini_fisheye_crt.jpg'),
    preloadFirstAvailable([
      '/assets/concepts/Generated%20Image%20December%2020%2C%202026%20-%2012_46AM.png',
      '/assets/concepts/crt_bezel_closeup.png',
    ]),
    preloadDeterministicImage('/assets/concepts/neon_gemini_female.png'),
    preloadDeterministicImage('/assets/concepts/neon_gemini_male.png'),
    preloadDeterministicImage('/assets/concepts/honeycomb_avatar.png'),
    preloadDeterministicImage('/assets/concepts/music_image.png'),
  ]);
  loaded.gemini_fisheye_crt_img = fisheyeImg;
  loaded.crt_bezel_closeup_img = crtCloseupBezelImg;
  // 方案 1 锁定：近景半框示波器 (12_46AM.png) 同时作为递归退镜底图，100% 统一暗黑梦核质感
  loaded.crt_bezel_nested_img = crtCloseupBezelImg;
  loaded.neon_gemini_female_img = neonFemaleImg;
  loaded.neon_gemini_male_img = neonMaleImg;
  loaded.honeycomb_avatar = honeycombAvatarImg;
  loaded.music_image = musicImageImg;

  cachedAssets = loaded;
  return cachedAssets;
}

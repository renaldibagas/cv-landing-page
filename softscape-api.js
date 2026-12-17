// Lapisan data, cache, pencarian dwibahasa, dan aturan bisnis Softscape Deco.
// Kompatibel dengan <script> peramban (window.SoftscapeAPI) dan Node.js (module.exports).
(function (root) {
  'use strict';

  const WHATSAPP_NUMBER = '6289652646027';
  const USD_TO_IDR = 16000;
  const API_BASE = 'https://dummyjson.com/products/category/';
  const API_LIMIT = 12;
  const CACHE_KEY = 'softscape-catalog-v1';
  const CACHE_TTL_MS = 10 * 60 * 1000;
  const REQUEST_TIMEOUT_MS = 8000;
  const RETRY_DELAY_MS = 300;

  const CATEGORIES = [
    { slug: 'all', label: 'Semua' },
    { slug: 'home-decoration', label: 'Hiasan Ruang' },
    { slug: 'furniture', label: 'Perabotan Kayu' },
    { slug: 'kitchen-accessories', label: 'Dapur & Seduh' },
    { slug: 'fragrances', label: 'Aroma Ruang' }
  ];

  const CATEGORY_MAP = Object.fromEntries(CATEGORIES.map((c) => [c.slug, c.label]));
  const FETCH_CATEGORIES = CATEGORIES.filter((c) => c.slug !== 'all');
  const VALID_SORTS = new Set(['popular', 'price-asc', 'price-desc', 'name-asc']);
  const VALID_SIMULATIONS = new Set(['error', 'empty', 'habis']);

  const idrFormatter = new Intl.NumberFormat('id-ID');

  // Padanan istilah Indonesia ke Inggris agar pencarian UI cocok dengan data DummyJSON.
  const SEARCH_SYNONYMS = {
    'tempat tidur': ['bed', 'bedframe', 'bedside', 'mattress'],
    'kamar mandi': ['bathroom', 'sink', 'vanity', 'mirror'],
    lampu: ['lamp', 'light', 'lighting', 'lantern', 'bulb'],
    vas: ['vase', 'pot', 'planter'],
    pot: ['pot', 'planter', 'vase'],
    tanaman: ['plant', 'potted', 'fern', 'succulent', 'foliage', 'tree', 'houseplant'],
    daun: ['leaf', 'leaves', 'foliage', 'plant', 'fern'],
    bunga: ['flower', 'floral', 'rose', 'bloom', 'blossom'],
    hiasan: ['decor', 'decoration', 'decorative', 'ornament', 'accent', 'frame', 'sculpture'],
    dekorasi: ['decor', 'decoration', 'decorative', 'ornament', 'home'],
    kursi: ['chair', 'stool', 'seat', 'armchair', 'bench', 'recliner'],
    bangku: ['stool', 'bench', 'chair'],
    meja: ['table', 'desk', 'stand', 'nightstand', 'console'],
    sofa: ['sofa', 'couch', 'loveseat', 'sectional'],
    kasur: ['bed', 'mattress', 'bedside'],
    lemari: ['cabinet', 'wardrobe', 'cupboard', 'dresser', 'nightstand'],
    cermin: ['mirror', 'vanity'],
    wastafel: ['sink', 'basin', 'bathroom'],
    bingkai: ['frame', 'photo', 'picture'],
    foto: ['photo', 'picture', 'frame'],
    ayunan: ['swing'],
    pohon: ['tree', 'plant'],
    kayu: ['wood', 'wooden', 'oak', 'walnut', 'bamboo', 'timber', 'teak'],
    bambu: ['bamboo', 'wood'],
    keramik: ['ceramic', 'porcelain', 'clay', 'pottery'],
    kaca: ['glass', 'crystal', 'mirror'],
    besi: ['iron', 'steel', 'metal'],
    kuningan: ['brass', 'gold', 'metal'],
    rak: ['rack', 'shelf', 'shelves', 'stand', 'holder', 'organizer', 'bookcase'],
    sendok: ['spoon', 'ladle', 'scoop', 'cutlery', 'utensil'],
    garpu: ['fork', 'cutlery', 'utensil'],
    pisau: ['knife', 'knives', 'blade', 'cleaver', 'cutter', 'slicer', 'peeler'],
    spatula: ['spatula', 'turner', 'scraper', 'utensil'],
    sumpit: ['chopsticks'],
    cangkir: ['cup', 'mug', 'teacup', 'saucer'],
    gelas: ['glass', 'tumbler', 'cup', 'mug', 'goblet'],
    mug: ['mug', 'cup', 'teacup'],
    teko: ['kettle', 'teapot', 'pitcher', 'jug'],
    botol: ['bottle', 'flask', 'jar'],
    stoples: ['jar', 'container', 'canister'],
    toples: ['jar', 'container', 'canister'],
    kotak: ['box', 'container', 'case', 'tray'],
    piring: ['plate', 'dish', 'platter', 'saucer', 'dinnerware'],
    mangkuk: ['bowl', 'basin', 'dish'],
    mangkok: ['bowl', 'basin', 'dish'],
    nampan: ['tray', 'platter', 'serving'],
    wajan: ['pan', 'wok', 'skillet', 'frying'],
    panci: ['pot', 'pan', 'saucepan', 'kettle', 'cookware', 'wok'],
    saringan: ['strainer', 'sieve', 'colander', 'filter', 'mesh'],
    parutan: ['grater', 'zester', 'shredder'],
    talenan: ['chopping board', 'cutting board', 'board'],
    pengocok: ['whisk', 'beater', 'mixer'],
    penjepit: ['tongs', 'clip', 'holder'],
    pengupas: ['peeler', 'cutter'],
    pemeras: ['juicer', 'squeezer', 'press'],
    bumbu: ['spice', 'seasoning', 'pepper', 'salt', 'mill'],
    kopi: ['coffee', 'espresso', 'mug', 'cup'],
    teh: ['tea', 'teapot', 'kettle', 'mug'],
    seduh: ['coffee', 'tea', 'kettle', 'cup', 'mug'],
    dapur: ['kitchen', 'cooking', 'cookware', 'utensil'],
    parfum: ['perfume', 'fragrance', 'eau de', 'cologne', 'scent', 'spray'],
    aroma: ['fragrance', 'scent', 'aroma', 'perfume', 'eau de', 'notes'],
    wangi: ['fragrance', 'scent', 'perfume', 'floral', 'fresh', 'aromatic', 'eau de'],
    hitam: ['black', 'dark'],
    putih: ['white', 'ivory', 'cream'],
    merah: ['red', 'crimson', 'rose'],
    biru: ['blue', 'navy'],
    hijau: ['green', 'emerald', 'olive'],
    kuning: ['yellow', 'gold'],
    emas: ['gold', 'golden', 'brass'],
    perak: ['silver', 'steel', 'chrome'],
    cokelat: ['brown', 'walnut', 'wood'],
    dinding: ['wall', 'hanging'],
    gantung: ['hanging', 'wall', 'swing'],
    pria: ['men', 'masculine', 'man', 'homme'],
    wanita: ['women', 'feminine', 'woman', 'femme']
  };

  function escapeRegExp(text) {
    return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  // Frasa majemuk dicocokkan lebih dulu sebelum token tunggal.
  const MULTI_WORD_KEYS = Object.keys(SEARCH_SYNONYMS)
    .filter((key) => key.includes(' '))
    .sort((a, b) => b.length - a.length)
    .map((key) => ({ key, re: new RegExp('(?:^|\\s)' + escapeRegExp(key) + '(?=\\s|$)', 'g') }));

  // Sinonim pendek (<= 3 huruf) memakai batas kata agar tidak memicu cocok semu (mis. "pan" di "expand").
  const SHORT_SYNONYM_RE = Object.create(null);
  for (const list of Object.values(SEARCH_SYNONYMS)) {
    for (const term of list) {
      if (term.length <= 3 && !SHORT_SYNONYM_RE[term]) {
        SHORT_SYNONYM_RE[term] = new RegExp('\\b' + escapeRegExp(term) + '(?:e?s)?\\b');
      }
    }
  }

  let memoryCache = null;

  function cleanStr(value) {
    return typeof value === 'string' ? value.trim() : '';
  }

  function nonNegNumber(value, fallback) {
    const num = Number(value);
    return Number.isFinite(num) && num >= 0 ? num : fallback;
  }

  function cloneProducts(products) {
    return products.map((p) => Object.assign({}, p, {
      images: Array.isArray(p.images) ? p.images.slice() : [],
      tags: Array.isArray(p.tags) ? p.tags.slice() : []
    }));
  }

  function createAbortError(reason) {
    if (reason instanceof Error && reason.name === 'AbortError') return reason;
    const err = new Error('Permintaan katalog dibatalkan.');
    err.name = 'AbortError';
    return err;
  }

  function getSessionStorage() {
    try {
      return root && root.sessionStorage ? root.sessionStorage : null;
    } catch (_) {
      return null;
    }
  }

  function readCache() {
    const now = Date.now();
    const storage = getSessionStorage();
    if (storage) {
      try {
        const raw = storage.getItem(CACHE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (
            parsed &&
            typeof parsed.savedAt === 'number' &&
            Array.isArray(parsed.products) &&
            parsed.products.length > 0 &&
            now - parsed.savedAt < CACHE_TTL_MS
          ) {
            memoryCache = { savedAt: parsed.savedAt, products: parsed.products, persisted: true };
            return cloneProducts(parsed.products);
          }
          return null;
        }
        // Jika sessionStorage sudah dikosongkan/diganti setelah sebelumnya tersimpan, jangan pakai cache memori lama.
        if (memoryCache && memoryCache.persisted) {
          memoryCache = null;
          return null;
        }
      } catch (_) {
        // Lanjut ke cache memori jika sessionStorage diblokir atau rusak.
      }
    }

    if (memoryCache && now - memoryCache.savedAt < CACHE_TTL_MS) {
      return cloneProducts(memoryCache.products);
    }
    memoryCache = null;
    return null;
  }

  function writeCache(products) {
    const savedAt = Date.now();
    const snapshot = cloneProducts(products);
    let persisted = false;
    const storage = getSessionStorage();
    if (storage) {
      try {
        storage.setItem(CACHE_KEY, JSON.stringify({ savedAt, products: snapshot }));
        persisted = true;
      } catch (_) {
        persisted = false;
      }
    }
    memoryCache = { savedAt, products: snapshot, persisted };
  }

  function toIdr(usdPrice) {
    const num = Number(usdPrice);
    const safe = Number.isFinite(num) && num > 0 ? num : 0;
    const rounded = Math.round(safe * (USD_TO_IDR / 1000)) * 1000;
    return 'Rp' + idrFormatter.format(rounded);
  }

  function buildWhatsAppUrl(product, qty = 1) {
    const parsedQty = Math.floor(Number(qty));
    const count = Number.isFinite(parsedQty) && parsedQty >= 1 ? parsedQty : 1;
    const title = cleanStr(product && product.title) || 'Produk Softscape Deco';
    const price = nonNegNumber(product && product.price, 0);
    const stock = Number(product && product.stock);
    const inStock = Number.isFinite(stock) && stock > 0;
    const message = inStock
      ? 'Halo Softscape Deco, saya tertarik memesan ' + title + ' (' + count + 'x, estimasi ' + toIdr(price * count) + '). Apakah stoknya masih tersedia?'
      : 'Halo Softscape Deco, saya melihat ' + title + ' sedang habis. Mohon kabari jika sudah restock ya.';
    return 'https://wa.me/' + WHATSAPP_NUMBER + '?text=' + encodeURIComponent(message).replace(/'/g, '%27');
  }

  function normalizeProduct(raw, fallbackSlug) {
    if (!raw || typeof raw !== 'object') return null;
    const id = Number.isFinite(Number(raw.id)) ? Number(raw.id) : 0;
    const rawImages = Array.isArray(raw.images)
      ? raw.images.map(cleanStr).filter((u, i, arr) => u && arr.indexOf(u) === i)
      : [];
    const thumb = cleanStr(raw.thumbnail) || rawImages[0] || '';
    const images = rawImages.length ? rawImages : (thumb ? [thumb] : []);
    const tags = Array.isArray(raw.tags)
      ? raw.tags.map(cleanStr).filter((t, i, arr) => t && arr.indexOf(t) === i)
      : [];
    return {
      id,
      title: cleanStr(raw.title) || 'Produk Tanpa Nama',
      description: cleanStr(raw.description),
      price: nonNegNumber(raw.price, 0),
      rating: Math.min(5, nonNegNumber(raw.rating, 0)),
      stock: Math.floor(nonNegNumber(raw.stock, 0)),
      brand: cleanStr(raw.brand),
      sku: cleanStr(raw.sku) || ('SD-' + id),
      category: cleanStr(raw.category) || fallbackSlug,
      thumbnail: thumb,
      images,
      tags
    };
  }

  function delay(ms, signal) {
    return new Promise((resolve, reject) => {
      if (signal && signal.aborted) {
        reject(createAbortError(signal.reason));
        return;
      }
      const onAbort = () => {
        clearTimeout(timer);
        reject(createAbortError(signal.reason));
      };
      const timer = setTimeout(() => {
        if (signal) signal.removeEventListener('abort', onAbort);
        resolve();
      }, ms);
      if (signal) signal.addEventListener('abort', onAbort, { once: true });
    });
  }

  function fetchJsonWithTimeout(fetchImpl, url, callerSignal, timeoutMs) {
    return new Promise((resolve, reject) => {
      if (callerSignal && callerSignal.aborted) {
        reject(createAbortError(callerSignal.reason));
        return;
      }
      const controller = new AbortController();
      let settled = false;
      let timedOut = false;

      const cleanup = () => {
        clearTimeout(timer);
        if (callerSignal) callerSignal.removeEventListener('abort', onCallerAbort);
      };

      const finishReject = (err) => {
        if (settled) return;
        settled = true;
        cleanup();
        reject(err);
      };

      const onCallerAbort = () => {
        controller.abort(callerSignal.reason);
        finishReject(createAbortError(callerSignal.reason));
      };

      const timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
        const err = new Error('Permintaan melebihi batas waktu.');
        err.isTimeout = true;
        finishReject(err);
      }, timeoutMs);

      if (callerSignal) callerSignal.addEventListener('abort', onCallerAbort, { once: true });

      Promise.resolve()
        .then(() => fetchImpl(url, { signal: controller.signal }))
        .then((res) => {
          if (!res || !res.ok) {
            const status = res ? Number(res.status) || 0 : 0;
            const err = new Error('HTTP ' + status);
            err.status = status;
            err.retryable = status >= 500 && status < 600;
            throw err;
          }
          return res.json();
        })
        .then((data) => {
          if (settled) return;
          settled = true;
          cleanup();
          resolve(data);
        })
        .catch((err) => {
          if (timedOut) {
            const timeoutErr = new Error('Permintaan melebihi batas waktu.');
            timeoutErr.isTimeout = true;
            finishReject(timeoutErr);
          } else if (callerSignal && callerSignal.aborted) {
            finishReject(createAbortError(callerSignal.reason));
          } else {
            finishReject(err);
          }
        });
    });
  }

  async function fetchCategory(category, fetchImpl, signal) {
    const url = API_BASE + encodeURIComponent(category.slug) + '?limit=' + API_LIMIT;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const data = await fetchJsonWithTimeout(fetchImpl, url, signal, REQUEST_TIMEOUT_MS);
        const list = Array.isArray(data && data.products) ? data.products : [];
        return list.map((item) => normalizeProduct(item, category.slug)).filter(Boolean);
      } catch (err) {
        if ((signal && signal.aborted) || (err && err.name === 'AbortError')) {
          throw createAbortError(signal ? signal.reason : err);
        }
        const isRetryable = err && !err.isTimeout && (err.retryable || !('status' in err));
        if (attempt === 0 && isRetryable) {
          await delay(RETRY_DELAY_MS, signal);
          continue;
        }
        if (err && err.isTimeout) {
          throw new Error('Kategori ' + category.label + ' melebihi batas waktu tunggu.');
        }
        if (err && err.status) {
          throw new Error('Kategori ' + category.label + ' gagal dimuat (HTTP ' + err.status + ').');
        }
        throw new Error('Kategori ' + category.label + ' gagal dimuat karena gangguan jaringan.');
      }
    }
    return [];
  }

  async function fetchCatalog(options) {
    const opts = options || {};
    const signal = opts.signal;
    const forceRefresh = Boolean(opts.forceRefresh);
    const search = typeof opts.search === 'string'
      ? opts.search
      : (root && root.location && typeof root.location.search === 'string' ? root.location.search : '');
    const fetchImpl = Object.prototype.hasOwnProperty.call(opts, 'fetchImpl')
      ? opts.fetchImpl
      : (root ? root.fetch : undefined);

    if (signal && signal.aborted) {
      throw createAbortError(signal.reason);
    }

    const params = new URLSearchParams(search);
    const simRaw = cleanStr(params.get('simulasi')).toLowerCase();
    const simulated = VALID_SIMULATIONS.has(simRaw) ? simRaw : null;

    if (simulated === 'error') {
      throw new Error('Simulasi gangguan API: server katalog tidak dapat dihubungi saat ini.');
    }
    if (simulated === 'empty') {
      return { products: [], fromCache: false, warnings: [], simulated: 'empty' };
    }

    if (!forceRefresh && !simulated) {
      const cached = readCache();
      if (cached) {
        return { products: cached, fromCache: true, warnings: [], simulated: null };
      }
    }

    if (typeof fetchImpl !== 'function') {
      throw new Error('Fungsi fetch tidak tersedia di lingkungan ini.');
    }

    const results = await Promise.allSettled(
      FETCH_CATEGORIES.map((cat) => fetchCategory(cat, fetchImpl, signal))
    );

    if (signal && signal.aborted) {
      throw createAbortError(signal.reason);
    }

    const products = [];
    const warnings = [];
    let succeeded = 0;

    for (const res of results) {
      if (res.status === 'fulfilled') {
        succeeded++;
        for (const item of res.value) products.push(item);
      } else {
        if (res.reason && res.reason.name === 'AbortError') throw res.reason;
        warnings.push(res.reason && res.reason.message ? res.reason.message : 'Sebagian kategori gagal dimuat.');
      }
    }

    if (succeeded === 0) {
      throw new Error('Seluruh kategori katalog gagal dimuat. Periksa koneksi internet Anda lalu coba lagi.');
    }

    if (products.length === 0) {
      throw new Error('Data produk dari server katalog sedang kosong.');
    }

    if (simulated === 'habis') {
      for (let i = 0; i < Math.min(2, products.length); i++) {
        products[i].stock = 0;
      }
    } else if (warnings.length === 0) {
      writeCache(products);
    }

    return { products, fromCache: false, warnings, simulated };
  }

  function expandQuery(rawQuery) {
    let remaining = cleanStr(rawQuery).toLowerCase().replace(/\s+/g, ' ');
    if (!remaining) return [];
    const groups = [];
    for (const phrase of MULTI_WORD_KEYS) {
      phrase.re.lastIndex = 0;
      if (phrase.re.test(remaining)) {
        groups.push([phrase.key].concat(SEARCH_SYNONYMS[phrase.key]));
        phrase.re.lastIndex = 0;
        remaining = remaining.replace(phrase.re, ' ').replace(/\s+/g, ' ').trim();
      }
    }
    if (remaining) {
      for (const token of remaining.split(' ')) {
        if (!token) continue;
        const syns = SEARCH_SYNONYMS[token];
        groups.push(syns ? [token].concat(syns) : [token]);
      }
    }
    return groups;
  }

  function matchesGroup(haystack, group) {
    if (haystack.includes(group[0])) return true;
    for (let i = 1; i < group.length; i++) {
      const term = group[i];
      const re = SHORT_SYNONYM_RE[term];
      if (re ? re.test(haystack) : haystack.includes(term)) return true;
    }
    return false;
  }

  function filterAndSortProducts(products, options) {
    if (!Array.isArray(products)) return [];
    const opts = options || {};
    const q = cleanStr(opts.query).toLowerCase().replace(/\s+/g, ' ');
    const category = opts.category || 'all';
    const sortBy = opts.sortBy || 'popular';
    const inStockOnly = Boolean(opts.inStockOnly);
    const groups = q ? expandQuery(q) : [];

    const filtered = products.filter((p) => {
      if (!p || typeof p !== 'object') return false;
      if (category !== 'all' && p.category !== category) return false;
      if (inStockOnly && !(Number(p.stock) > 0)) return false;
      if (!q) return true;
      const tags = Array.isArray(p.tags) ? p.tags.join(' ') : '';
      const hay = (
        (p.title || '') + ' ' +
        (p.description || '') + ' ' +
        (p.brand || '') + ' ' +
        tags + ' ' +
        (CATEGORY_MAP[p.category] || p.category || '')
      ).toLowerCase();
      if (hay.includes(q)) return true;
      for (const group of groups) {
        if (!matchesGroup(hay, group)) return false;
      }
      return true;
    });

    const num = (v) => {
      const n = Number(v);
      return Number.isFinite(n) ? n : 0;
    };

    if (sortBy === 'price-asc') {
      filtered.sort((a, b) => (num(a.price) - num(b.price)) || (num(a.id) - num(b.id)));
    } else if (sortBy === 'price-desc') {
      filtered.sort((a, b) => (num(b.price) - num(a.price)) || (num(a.id) - num(b.id)));
    } else if (sortBy === 'name-asc') {
      filtered.sort((a, b) => String(a.title || '').localeCompare(String(b.title || ''), 'id') || (num(a.id) - num(b.id)));
    } else {
      filtered.sort((a, b) => (num(b.rating) - num(a.rating)) || (num(a.id) - num(b.id)));
    }

    return filtered;
  }

  function readUrlState(search) {
    try {
      const raw = typeof search === 'string'
        ? search
        : (root && root.location && typeof root.location.search === 'string' ? root.location.search : '');
      const params = new URLSearchParams(raw);
      const query = params.get('q') || '';
      const catRaw = cleanStr(params.get('kategori'));
      const category = Object.prototype.hasOwnProperty.call(CATEGORY_MAP, catRaw) ? catRaw : 'all';
      const sortRaw = cleanStr(params.get('urut'));
      const sortBy = VALID_SORTS.has(sortRaw) ? sortRaw : 'popular';
      const stokRaw = cleanStr(params.get('stok')).toLowerCase();
      const inStockOnly = stokRaw === '1' || stokRaw === 'true';
      const pidRaw = cleanStr(params.get('produk'));
      const pid = pidRaw ? Number(pidRaw) : NaN;
      const productId = Number.isInteger(pid) && pid > 0 ? pid : null;
      const simRaw = cleanStr(params.get('simulasi')).toLowerCase();
      const simulasi = VALID_SIMULATIONS.has(simRaw) ? simRaw : null;
      return { query, category, sortBy, inStockOnly, productId, simulasi };
    } catch (_) {
      return { query: '', category: 'all', sortBy: 'popular', inStockOnly: false, productId: null, simulasi: null };
    }
  }

  function writeUrlState(state) {
    if (!state || typeof state !== 'object') return null;
    try {
      const loc = root && root.location;
      const hist = root && root.history;
      if (!loc || typeof loc.search !== 'string' || !hist || typeof hist.replaceState !== 'function') {
        return null;
      }
      const params = new URLSearchParams(loc.search);
      const has = (key) => Object.prototype.hasOwnProperty.call(state, key);

      if (has('query')) {
        const q = cleanStr(state.query);
        if (q) params.set('q', q);
        else params.delete('q');
      }
      if (has('category')) {
        const cat = cleanStr(state.category);
        if (cat && cat !== 'all' && Object.prototype.hasOwnProperty.call(CATEGORY_MAP, cat)) {
          params.set('kategori', cat);
        } else {
          params.delete('kategori');
        }
      }
      if (has('sortBy')) {
        const sort = cleanStr(state.sortBy);
        if (sort && sort !== 'popular' && VALID_SORTS.has(sort)) params.set('urut', sort);
        else params.delete('urut');
      }
      if (has('inStockOnly')) {
        if (state.inStockOnly) params.set('stok', '1');
        else params.delete('stok');
      }
      if (has('productId')) {
        const pid = Number(state.productId);
        if (Number.isInteger(pid) && pid > 0) params.set('produk', String(pid));
        else params.delete('produk');
      }
      if (has('simulasi')) {
        const sim = cleanStr(state.simulasi).toLowerCase();
        if (VALID_SIMULATIONS.has(sim)) params.set('simulasi', sim);
        else params.delete('simulasi');
      }

      const qs = params.toString();
      const pathname = typeof loc.pathname === 'string' ? loc.pathname : '';
      const hash = typeof loc.hash === 'string' ? loc.hash : '';
      const nextUrl = pathname + (qs ? '?' + qs : '') + hash;
      const currentUrl = pathname + loc.search + hash;
      if (nextUrl !== currentUrl) {
        hist.replaceState(null, '', nextUrl);
      }
      return nextUrl;
    } catch (_) {
      return null;
    }
  }

  const SoftscapeAPI = {
    WHATSAPP_NUMBER,
    USD_TO_IDR,
    CATEGORIES,
    CATEGORY_MAP,
    toIdr,
    buildWhatsAppUrl,
    fetchCatalog,
    filterAndSortProducts,
    readUrlState,
    writeUrlState
  };

  if (root) root.SoftscapeAPI = SoftscapeAPI;
  if (typeof module === 'object' && module && module.exports) {
    module.exports = SoftscapeAPI;
  }
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this));

/* ==========================================================================
   Yvonne's Studio · app.js
   --------------------------------------------------------------------------
   一个纯前端、零依赖、零后端的个人工作台。

   代码分区：
   01. 常量与工具
   02. 本地数据层 localStorage
   03. IndexedDB 图片 / 画室快照
   04. 首次数据种子
   05. 图标
   06. Toast / Modal / 通用 UI
   07. 主题 / 导航 / 顶部信息
   08. 全局搜索
   09. 路由
   10. 今日 + 日历 + 提醒
   11. 计划
   12. 灵感板
   13. 集萃室
   14. 风向
   15. 画室
   16. 房间 + Web Audio 白噪音
   17. 设置 / JSON 备份 / 初始化
   ========================================================================== */

(function () {
  'use strict';

  const D = window.APP_DATA;
  if (!D) {
    document.body.innerHTML = '<p style="padding:40px;font-family:sans-serif">数据配置加载失败，请确认 data.js 与 index.html 在同一目录。</p>';
    return;
  }

  const APP = D.APP;
  const THEMES = D.THEMES;
  const NAV_ITEMS = D.NAV_ITEMS;
  const VIEW_META = D.VIEW_META;
  const HOLIDAYS = D.HOLIDAYS;
  const NOTE_COLORS = D.NOTE_COLORS;
  const NOTE_SHAPES = Array.isArray(D.NOTE_SHAPES) ? D.NOTE_SHAPES : [];
  const MOOD_EMOJIS = Array.isArray(D.MOOD_EMOJIS) && D.MOOD_EMOJIS.length ? D.MOOD_EMOJIS : ['😄', '🥰', '😌', '😐', '🥲', '😤'];
  const GLOBAL_EMOJI_POOL = Array.isArray(D.globalEmojiPool) && D.globalEmojiPool.length ? D.globalEmojiPool : MOOD_EMOJIS;
  const ROLE_SEED = D.roleSystem && Array.isArray(D.roleSystem.roles) ? D.roleSystem.roles : [];
  const ROLE_COLORS = ['#B77C89', '#8FA184', '#A98DBB', '#C29A68', '#7F9BAA', '#BE8F86'];
  const ROLE_RATE_META = [
    { key: 'todoRate', label: '生成待办', en: 'TODO' },
    { key: 'noteRate', label: '生成便签', en: 'NOTE' },
    { key: 'moodRate', label: '记录心情', en: 'MOOD' },
    { key: 'chatRate', label: '附带留言', en: 'CHAT' },
    { key: 'autoCompleteRate', label: '自动完成', en: 'AUTO' }
  ];
  const ROLE_POOL_META = [
    { key: 'todos', label: '待办池', en: 'TODO POOL', placeholder: '一行一条待办，例如：去买咖啡' },
    { key: 'notes', label: '便签 / 心情池', en: 'NOTE POOL', placeholder: '一行一句话，例如：今天阳光真好' },
    { key: 'chats', label: '留言库', en: 'CHAT POOL', placeholder: '一行一条留言，例如：我也这么觉得' }
  ];

  /* ==========================================================================
     Supabase 配置
     - createClient 使用项目根 URL，不要带 /rest/v1/
     - anon / publishable key 只用于浏览器
     - 四张 ws_ 表通过 RLS 与同一 Supabase 项目中的其他应用物理隔离
     ========================================================================== */
  const SUPABASE_URL = 'https://jofzpvlhravtoqwettkn.supabase.co';
  const SUPABASE_ANON_KEY = 'sb_publishable_wix6yVQGxI-M9n4m2y2t0g_kths3UVB';
  let sb = null;
  try {
    if (window.supabase && typeof window.supabase.createClient === 'function') {
      sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
      });
    }
  } catch (err) {
    console.warn('Supabase 初始化失败：', err);
    sb = null;
  }

  const CLOUD_TABLE_NAMES = {
    todos: 'ws_todos',
    moods: 'ws_moods',
    notes: 'ws_notes',
    roles: 'ws_roles'
  };

  /* ==========================================================================
     01. 常量与工具
     ========================================================================== */
  const KEYS = {
    meta: APP.storagePrefix + '.meta',
    settings: APP.storagePrefix + '.settings',
    tasks: APP.storagePrefix + '.tasks',
    events: APP.storagePrefix + '.events',
    notes: APP.storagePrefix + '.notes',
    moods: APP.storagePrefix + '.moods',
    roles: APP.storagePrefix + '.roles',
    collage: APP.storagePrefix + '.collage',
    sites: APP.storagePrefix + '.sites',
    palettes: APP.storagePrefix + '.palettes',
    prompts: APP.storagePrefix + '.prompts',
    trend: APP.storagePrefix + '.trend-cache'
  };

  const DATA_KEYS = [
    KEYS.meta, KEYS.settings, KEYS.tasks, KEYS.events, KEYS.notes,
    KEYS.moods, KEYS.roles, KEYS.collage, KEYS.sites, KEYS.palettes, KEYS.prompts,
    KEYS.trend
  ];

  const LOCAL_MODE_KEY = APP.storagePrefix + '.auth-local';

  const DB_NAME = APP.storagePrefix + '.assets';
  const DB_VERSION = 1;
  const STORE_IMAGES = 'images';
  const STORE_SKETCH = 'sketch';

  const MONTH_EN = ['JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE', 'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'];
  const MONTH_CN = ['一月', '二月', '三月', '四月', '五月', '六月', '七月', '八月', '九月', '十月', '十一月', '十二月'];
  const WEEK_CN = ['日', '一', '二', '三', '四', '五', '六'];
  const WEEK_EN = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
  const PRIORITY = {
    high: { label: '高', cls: 'pill-high', weight: 0 },
    medium: { label: '中', cls: 'pill-medium', weight: 1 },
    low: { label: '低', cls: 'pill-low', weight: 2 }
  };

  const $ = (selector, root) => (root || document).querySelector(selector);
  const $$ = (selector, root) => Array.prototype.slice.call((root || document).querySelectorAll(selector));

  const pad2 = (n) => String(n).padStart(2, '0');
  const nowISO = () => new Date().toISOString();
  const clone = (value) => JSON.parse(JSON.stringify(value));

  function uid(prefix) {
    return (prefix || 'id') + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7);
  }

  function pad(n) {
    return pad2(n);
  }

  function dateKey(date) {
    const d = date instanceof Date ? date : new Date(date);
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }

  function parseDateKey(key) {
    if (!key || typeof key !== 'string') return new Date();
    const parts = key.split('-').map(Number);
    if (parts.length !== 3 || parts.some(Number.isNaN)) return new Date();
    return new Date(parts[0], parts[1] - 1, parts[2]);
  }

  function addDays(date, amount) {
    const d = new Date(date);
    d.setDate(d.getDate() + amount);
    return d;
  }

  function startOfWeek(date) {
    const d = new Date(date);
    const offset = (d.getDay() + 6) % 7; /* 周一为一周起点 */
    d.setDate(d.getDate() - offset);
    d.setHours(0, 0, 0, 0);
    return d;
  }

  function dayDiff(aKey, bKey) {
    const a = parseDateKey(aKey);
    const b = parseDateKey(bKey);
    a.setHours(0, 0, 0, 0);
    b.setHours(0, 0, 0, 0);
    return Math.round((a - b) / 86400000);
  }

  function todayKey() {
    return dateKey(new Date());
  }

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function escapeHTML(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function debounce(fn, delay) {
    let timer = null;
    return function () {
      const args = arguments;
      const ctx = this;
      clearTimeout(timer);
      timer = setTimeout(function () { fn.apply(ctx, args); }, delay);
    };
  }

  function normalizeText(value) {
    return String(value == null ? '' : value).toLowerCase().replace(/\s+/g, ' ').trim();
  }

  /* 用 form.elements 取字段，避免 form.name / form.title 等原生属性冲突 */
  function field(form, name) {
    return form.elements.namedItem(name);
  }

  function formatDateCN(key) {
    const d = parseDateKey(key);
    return (d.getMonth() + 1) + '月' + d.getDate() + '日 · 周' + WEEK_CN[d.getDay()];
  }

  function formatDateShort(key) {
    const d = parseDateKey(key);
    return pad2(d.getMonth() + 1) + '.' + pad2(d.getDate());
  }

  function formatDateTime(iso) {
    if (!iso) return '尚未';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '尚未';
    return d.getFullYear() + '.' + pad(d.getMonth() + 1) + '.' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  }

  function formatDue(key, done) {
    if (!key) return { text: '无截止', cls: '' };
    const diff = dayDiff(key, todayKey());
    if (diff === 0) return { text: '今天', cls: '' };
    if (diff === 1) return { text: '明天', cls: '' };
    if (diff === -1) return { text: '昨天', cls: 'is-overdue' };
    if (diff < -1) return { text: '逾期 ' + Math.abs(diff) + ' 天', cls: 'is-overdue' };
    return { text: formatDateShort(key), cls: '' };
  }

  function priorityOf(value) {
    return PRIORITY[value] || PRIORITY.medium;
  }

  function greeting() {
    const h = new Date().getHours();
    if (h < 6) return '夜深了';
    if (h < 11) return '早上好';
    if (h < 14) return '中午好';
    if (h < 18) return '下午好';
    return '晚上好';
  }

  function noteColorOf(id) {
    return NOTE_COLORS.find(function (c) { return c.id === id; }) || NOTE_COLORS[0];
  }

  function hexToRgb(hex) {
    const clean = String(hex || '').replace('#', '');
    if (!/^[0-9a-fA-F]{6}$/.test(clean)) return { r: 34, g: 26, b: 23 };
    return {
      r: parseInt(clean.slice(0, 2), 16),
      g: parseInt(clean.slice(2, 4), 16),
      b: parseInt(clean.slice(4, 6), 16)
    };
  }

  function contrastOn(hex) {
    const rgb = hexToRgb(hex);
    const luminance = (0.299 * rgb.r + 0.587 * rgb.g + 0.114 * rgb.b) / 255;
    return luminance > 0.62 ? '#3b352f' : '#fffaf3';
  }

  function isHex(value) {
    return /^#[0-9a-fA-F]{6}$/.test(String(value || '').trim());
  }

  function normalizeHex(value) {
    let v = String(value || '').trim();
    if (!v) return '';
    if (!v.startsWith('#')) v = '#' + v;
    return isHex(v) ? v.toUpperCase() : '';
  }

  function safeHex(value) {
    return normalizeHex(value) || '#D8D2C5';
  }

  function safeHttpUrl(value) {
    try {
      const url = new URL(String(value || ''));
      return /^https?:$/.test(url.protocol) ? url.href : '#';
    } catch (err) {
      return '#';
    }
  }

  function isImageFile(file) {
    return !!file && /^image\//.test(file.type || '');
  }

  function sleep(ms) {
    return new Promise(function (resolve) { setTimeout(resolve, ms); });
  }

  function hasGSAP() {
    return !!(window.gsap && typeof window.gsap.to === 'function');
  }

  function prefersReducedMotion() {
    return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  function noteShapeOf(value) {
    return NOTE_SHAPES.find(function (shape) { return shape.id === value; }) || NOTE_SHAPES[0] || {
      id: 'square',
      label: '方形',
      clip: 'inset(0 round 7px)'
    };
  }

  function randomNoteShape() {
    if (!NOTE_SHAPES.length) return 'square';
    return NOTE_SHAPES[Math.floor(Math.random() * NOTE_SHAPES.length)].id;
  }

  /* ==========================================================================
     02. 本地数据层 localStorage
     ========================================================================== */
  const Store = (function () {
    const memory = new Map();
    let available = true;
    let quotaWarned = false;

    try {
      const probe = '__ah_probe__';
      window.localStorage.setItem(probe, '1');
      window.localStorage.removeItem(probe);
    } catch (err) {
      available = false;
    }

    function rawGet(key) {
      if (available) {
        try {
          return window.localStorage.getItem(key);
        } catch (err) {
          available = false;
        }
      }
      return memory.has(key) ? memory.get(key) : null;
    }

    function rawSet(key, raw) {
      memory.set(key, raw);
      if (!available) return false;
      try {
        window.localStorage.setItem(key, raw);
        return true;
      } catch (err) {
        if (!quotaWarned) {
          quotaWarned = true;
          setTimeout(function () {
            toast('本地存储写入失败，可能是空间不足。请先导出 JSON 备份。', 'error', 5200);
          }, 0);
        }
        return false;
      }
    }

    function read(key, fallback) {
      const raw = rawGet(key);
      if (raw == null) return clone(fallback);
      try {
        return JSON.parse(raw);
      } catch (err) {
        return clone(fallback);
      }
    }

    function write(key, value, options) {
      const raw = JSON.stringify(value);
      const ok = rawSet(key, raw);
      if (typeof queueCloudSync === 'function') queueCloudSync(key);
      if (!(options && options.silent)) {
        document.dispatchEvent(new CustomEvent('ah:datachange', { detail: { key: key } }));
        scheduleStorageNote();
      }
      return ok;
    }

    function remove(key) {
      if (available) {
        try { window.localStorage.removeItem(key); } catch (err) { /* memory fallback */ }
      }
      memory.delete(key);
      document.dispatchEvent(new CustomEvent('ah:datachange', { detail: { key: key } }));
    }

    function has(key) {
      return rawGet(key) != null;
    }

    function bytes() {
      let total = 0;
      DATA_KEYS.forEach(function (key) {
        const raw = rawGet(key);
        if (raw) total += raw.length * 2;
      });
      return total;
    }

    function init() {
      const firstRun = !has(KEYS.meta);
      const meta = has(KEYS.meta) ? read(KEYS.meta, {}) : {
        schemaVersion: APP.schemaVersion,
        installedAt: nowISO()
      };

      const seed = Seed.build();
      const presets = {};
      presets[KEYS.settings] = seed.settings;
      presets[KEYS.tasks] = seed.tasks;
      presets[KEYS.events] = seed.events;
      presets[KEYS.notes] = seed.notes;
      presets[KEYS.moods] = seed.moods;
      presets[KEYS.roles] = seed.roles;
      presets[KEYS.collage] = seed.collage;
      presets[KEYS.sites] = seed.sites;
      presets[KEYS.palettes] = seed.palettes;
      presets[KEYS.prompts] = seed.prompts;
      presets[KEYS.trend] = seed.trend;

      Object.keys(presets).forEach(function (key) {
        if (!has(key)) rawSet(key, JSON.stringify(presets[key]));
      });

      meta.schemaVersion = APP.schemaVersion;
      meta.lastOpenedAt = nowISO();
      rawSet(KEYS.meta, JSON.stringify(meta));

      return { firstRun: firstRun, persistent: available };
    }

    return {
      read: read,
      write: write,
      remove: remove,
      has: has,
      bytes: bytes,
      init: init,
      isPersistent: function () { return available; },
      getRaw: rawGet
    };
  })();

  /* ==========================================================================
     Supabase Cloud Sync
     - localStorage 继续作为乐观缓存 / 离线缓存
     - ws_ 四张表为云端持久层
     - 所有写操作先本地渲染，再 debounce 推送
     ========================================================================== */
  const CLOUD_SYNC_KEYS = [KEYS.tasks, KEYS.notes, KEYS.moods, KEYS.roles];
  const CLOUD_DELETED_KEY = APP.storagePrefix + '.cloud-deleted';
  const cloudState = {
    user: null,
    userId: null,
    ready: false,
    hydrating: false,
    syncing: false,
    pulling: null,
    pending: new Set(),
    timer: null,
    snapshots: {},
    deleted: loadCloudDeleted(),
    disabled: false
  };

  function loadCloudDeleted() {
    try {
      const value = JSON.parse(localStorage.getItem(CLOUD_DELETED_KEY) || '{}');
      return value && typeof value === 'object' ? value : {};
    } catch (err) {
      return {};
    }
  }

  function saveCloudDeleted() {
    try {
      localStorage.setItem(CLOUD_DELETED_KEY, JSON.stringify(cloudState.deleted));
    } catch (err) { /* noop */ }
  }

  function cloudTableForKey(key) {
    if (key === KEYS.tasks) return CLOUD_TABLE_NAMES.todos;
    if (key === KEYS.notes) return CLOUD_TABLE_NAMES.notes;
    if (key === KEYS.moods) return CLOUD_TABLE_NAMES.moods;
    return '';
  }

  function markCloudDeleted(key, id) {
    const table = cloudTableForKey(key);
    if (!table || !id) return;
    if (!Array.isArray(cloudState.deleted[table])) cloudState.deleted[table] = [];
    if (cloudState.deleted[table].indexOf(String(id)) < 0) {
      cloudState.deleted[table].push(String(id));
      saveCloudDeleted();
    }
    if (cloudIsActive() && cloudState.ready) queueCloudSync(key);
  }

  function cloudIsActive() {
    return !!(sb && cloudState.user && !cloudState.disabled);
  }

  function setAuthMessage(message, tone) {
    const el = $('#auth-message');
    if (!el) return;
    el.textContent = message || '';
    el.className = 'auth-message' + (tone ? ' is-' + tone : '');
  }

  function hasLocalMode() {
    try {
      return localStorage.getItem(LOCAL_MODE_KEY) === '1';
    } catch (err) {
      return false;
    }
  }

  function setLocalMode() {
    try {
      localStorage.setItem(LOCAL_MODE_KEY, '1');
    } catch (err) { /* noop */ }
  }

  function clearLocalMode() {
    try {
      localStorage.removeItem(LOCAL_MODE_KEY);
    } catch (err) { /* noop */ }
  }

  function showLoginScreen() {
    const gate = $('#auth-gate');
    if (!gate) return;
    gate.hidden = false;
    gate.style.display = 'grid';
    gate.classList.add('is-active');
    gate.setAttribute('aria-hidden', 'false');
    document.body.classList.add('auth-locked');
    setTimeout(function () {
      const email = $('#auth-email');
      if (email && !email.value) email.focus();
    }, 80);
  }

  function hideLoginScreen() {
    const gate = $('#auth-gate');
    if (!gate) return;
    gate.classList.remove('is-active');
    gate.hidden = true;
    gate.style.display = 'none';
    gate.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('auth-locked');
  }

  // 兼容旧调用；所有显示/隐藏最终走上面两个函数。
  function showAuthGate(show) {
    if (show) showLoginScreen();
    else hideLoginScreen();
  }

  function cloudRowKey(content) {
    if (!content || typeof content !== 'object') return '';
    if (content.__kind === 'categories') return '__categories__';
    return content.id ? String(content.id) : '';
  }

  function cloudDesiredRows(key) {
    if (key === KEYS.tasks) {
      const data = Store.read(KEYS.tasks, { categories: [], tasks: [] });
      const rows = [{
        key: '__categories__',
        content: { __kind: 'categories', categories: data.categories || [] }
      }];
      (data.tasks || []).forEach(function (task) {
        if (task && task.id) rows.push({ key: String(task.id), content: task });
      });
      return rows;
    }
    if (key === KEYS.notes) {
      return (Store.read(KEYS.notes, []) || []).filter(function (note) {
        return note && note.id;
      }).map(function (note) {
        return { key: String(note.id), content: note };
      });
    }
    if (key === KEYS.moods) {
      const moods = Store.read(KEYS.moods, {});
      const rows = [];
      Object.keys(moods || {}).forEach(function (date) {
        (moods[date] || []).forEach(function (mood) {
          if (!mood || !mood.id) return;
          rows.push({
            key: String(mood.id),
            content: Object.assign({}, mood, { __date: date })
          });
        });
      });
      return rows;
    }
    return [];
  }

  async function cloudFetchRows(table, columns, includeDeleted) {
    if (!cloudIsActive()) return [];
    let query = sb.from(table).select(columns).eq('user_id', cloudState.userId);
    if (!includeDeleted) query = query.eq('is_deleted', false);
    const result = await query;
    if (result.error) throw result.error;
    return result.data || [];
  }

  async function cloudHasAnyRows() {
    if (!cloudIsActive()) return false;
    const tables = [CLOUD_TABLE_NAMES.todos, CLOUD_TABLE_NAMES.notes, CLOUD_TABLE_NAMES.moods, CLOUD_TABLE_NAMES.roles];
    for (let i = 0; i < tables.length; i += 1) {
      const result = await sb.from(tables[i]).select('id').eq('user_id', cloudState.userId).limit(1);
      if (result.error) throw result.error;
      if (result.data && result.data.length) return true;
    }
    return false;
  }

  async function cloudTableHasAnyRows(table) {
    if (!cloudIsActive()) return false;
    const result = await sb.from(table).select('id').eq('user_id', cloudState.userId).limit(1);
    if (result.error) throw result.error;
    return !!(result.data && result.data.length);
  }

  async function syncCloudRows(table, desired, deletedIds, replaceAll) {
    if (!cloudIsActive()) return;
    const rows = await cloudFetchRows(table, 'id, content, is_deleted', true);
    const byKey = new Map();
    rows.forEach(function (row) {
      const key = cloudRowKey(row.content);
      if (key) byKey.set(key, row);
    });
    const desiredKeys = new Set(desired.map(function (item) { return item.key; }));
    const deleteSet = new Set((deletedIds || []).map(String));

    for (let i = 0; i < desired.length; i += 1) {
      const item = desired[i];
      const current = byKey.get(item.key);
      if (current && current.is_deleted && !replaceAll) {
        // 云端已被另一台设备软删除；本地旧副本不能把它复活。
        continue;
      }
      if (current) {
        const update = await sb.from(table)
          .update({
            content: item.content,
            is_deleted: false,
            updated_at: new Date().toISOString()
          })
          .eq('id', current.id)
          .eq('user_id', cloudState.userId);
        if (update.error) throw update.error;
      } else {
        const insert = await sb.from(table).insert({
          user_id: cloudState.userId,
          content: item.content,
          is_deleted: false
        });
        if (insert.error) throw insert.error;
      }
    }

    // 只对明确的删除操作做软删除；绝不因为本地为空就清空云端。
    // replaceAll 只用于“导入备份覆盖”，属于用户明确确认的覆盖操作。
    for (let i = 0; i < rows.length; i += 1) {
      const row = rows[i];
      const key = cloudRowKey(row.content);
      if (desiredKeys.has(key)) continue;
      const shouldDelete = deleteSet.has(key) || replaceAll === true;
      if (!shouldDelete || row.is_deleted) continue;
      const softDelete = await sb.from(table)
        .update({ is_deleted: true, updated_at: new Date().toISOString() })
        .eq('id', row.id)
        .eq('user_id', cloudState.userId);
      if (softDelete.error) throw softDelete.error;
    }
  }

  async function syncCloudRoles() {
    if (!cloudIsActive()) return;
    const roleStore = Store.read(KEYS.roles, { roles: [], lastActiveTime: nowISO(), lastTriggers: {} });
    const result = await sb.from(CLOUD_TABLE_NAMES.roles)
      .select('id, data, is_deleted')
      .eq('user_id', cloudState.userId);
    if (result.error) throw result.error;
    const rows = result.data || [];
    if (rows[0]) {
      const update = await sb.from(CLOUD_TABLE_NAMES.roles)
        .update({ data: roleStore, is_deleted: false, updated_at: new Date().toISOString() })
        .eq('id', rows[0].id)
        .eq('user_id', cloudState.userId);
      if (update.error) throw update.error;
      for (let i = 1; i < rows.length; i += 1) {
        const softDelete = await sb.from(CLOUD_TABLE_NAMES.roles)
          .update({ is_deleted: true, updated_at: new Date().toISOString() })
          .eq('id', rows[i].id)
          .eq('user_id', cloudState.userId);
        if (softDelete.error) throw softDelete.error;
      }
    } else {
      const insert = await sb.from(CLOUD_TABLE_NAMES.roles).insert({
        user_id: cloudState.userId,
        data: roleStore,
        is_deleted: false
      });
      if (insert.error) throw insert.error;
    }
  }

  async function pushCloudKey(key, options) {
    if (!cloudIsActive()) return;
    if (key === KEYS.roles) {
      await syncCloudRoles();
      return;
    }
    const table = key === KEYS.tasks ? CLOUD_TABLE_NAMES.todos
      : key === KEYS.notes ? CLOUD_TABLE_NAMES.notes
      : key === KEYS.moods ? CLOUD_TABLE_NAMES.moods : '';
    if (!table) return;
    const deleted = (cloudState.deleted[table] || []).slice();
    await syncCloudRows(
      table,
      cloudDesiredRows(key),
      deleted,
      !!(options && options.replace)
    );
    if (deleted.length) {
      const remaining = (cloudState.deleted[table] || []).filter(function (id) {
        return deleted.indexOf(id) < 0;
      });
      cloudState.deleted[table] = remaining;
      saveCloudDeleted();
    }
  }

  async function pushAllCloud(options) {
    if (!cloudIsActive()) return;
    for (let i = 0; i < CLOUD_SYNC_KEYS.length; i += 1) {
      await pushCloudKey(CLOUD_SYNC_KEYS[i], options);
    }
  }

  async function flushCloudQueue() {
    if (!cloudIsActive() || cloudState.hydrating || !cloudState.pending.size) return;
    if (cloudState.syncing) {
      cloudState.timer = setTimeout(flushCloudQueue, 500);
      return;
    }
    cloudState.syncing = true;
    const keys = Array.from(cloudState.pending);
    cloudState.pending.clear();
    try {
      for (let i = 0; i < keys.length; i += 1) {
        const key = keys[i];
        const before = JSON.stringify(Store.read(key, null));
        try {
          await pushCloudKey(key);
          cloudState.snapshots[key] = before;
        } catch (err) {
          console.warn('云端同步失败：', key, err);
          const table = cloudTableForKey(key);
          const hasPendingDeletes = table && Array.isArray(cloudState.deleted[table]) && cloudState.deleted[table].length > 0;
          const current = JSON.stringify(Store.read(key, null));
          // 删除操作绝不能回滚，否则用户刚删的便签会立刻“复活”。
          // 保留删除墓碑，下一次拉取/重试时继续软删除。
          if (!hasPendingDeletes && current === before && Object.prototype.hasOwnProperty.call(cloudState.snapshots, key)) {
            cloudState.hydrating = true;
            Store.write(key, JSON.parse(cloudState.snapshots[key]), { silent: true });
            cloudState.hydrating = false;
            if (AppState.booted) renderCurrentView();
          }
          toast(
            hasPendingDeletes
              ? '云端删除同步失败，删除结果已保留在本地，稍后重试：'
              : '云端同步失败，已回滚到上次同步状态：',
            'error',
            5600
          );
        }
      }
    } finally {
      cloudState.syncing = false;
      if (cloudState.pending.size) {
        cloudState.timer = setTimeout(flushCloudQueue, 650);
      }
    }
  }

  function queueCloudSync(key) {
    if (!cloudIsActive() || !cloudState.ready || cloudState.hydrating) return;
    if (CLOUD_SYNC_KEYS.indexOf(key) < 0) return;
    cloudState.pending.add(key);
    if (cloudState.timer) clearTimeout(cloudState.timer);
    cloudState.timer = setTimeout(flushCloudQueue, 450);
  }

  async function pullCloudData(options) {
    if (!cloudIsActive()) return;
    if (cloudState.pulling) return cloudState.pulling;
    const opts = options || {};
    cloudState.pulling = (async function () {
      const [todoRows, noteRows, moodRows, roleRows] = await Promise.all([
        cloudFetchRows(CLOUD_TABLE_NAMES.todos, 'id, content, created_at'),
        cloudFetchRows(CLOUD_TABLE_NAMES.notes, 'id, content, created_at'),
        cloudFetchRows(CLOUD_TABLE_NAMES.moods, 'id, content, created_at'),
        cloudFetchRows(CLOUD_TABLE_NAMES.roles, 'id, data, created_at')
      ]);

      const empty = !todoRows.length && !noteRows.length && !moodRows.length && !roleRows.length;
      const anyMap = {
        todos: await cloudTableHasAnyRows(CLOUD_TABLE_NAMES.todos),
        notes: await cloudTableHasAnyRows(CLOUD_TABLE_NAMES.notes),
        moods: await cloudTableHasAnyRows(CLOUD_TABLE_NAMES.moods),
        roles: await cloudTableHasAnyRows(CLOUD_TABLE_NAMES.roles)
      };
      const anyGlobal = anyMap.todos || anyMap.notes || anyMap.moods || anyMap.roles;
      const pushKeys = new Set();

      cloudState.hydrating = true;
      try {
        if (empty && !anyGlobal) {
          // 真正的新账户：只在这种情况下上传本地初始数据。
          cloudState.ready = true;
          await pushAllCloud();
        } else {
          // tasks
          if (todoRows.length) {
            const taskData = { categories: [], tasks: [] };
            todoRows.forEach(function (row) {
              const content = row.content || {};
              if (content.__kind === 'categories') {
                taskData.categories = Array.isArray(content.categories) ? content.categories : [];
              } else if (content.id) {
                taskData.tasks.push(content);
              }
            });
            Store.write(KEYS.tasks, taskData, { silent: true });
          } else if (anyMap.todos) {
            // 云端有软删除墓碑：说明用户主动清空过待办，本地也清空。
            Store.write(KEYS.tasks, { categories: [], tasks: [] }, { silent: true });
          } else {
            // 云端该表完全没有记录：保留本地配置，稍后补齐到云端。
            pushKeys.add(KEYS.tasks);
          }

          // notes
          if (noteRows.length) {
            Store.write(KEYS.notes, noteRows.map(function (row) { return row.content; }).filter(Boolean), { silent: true });
          } else if (anyMap.notes) {
            Store.write(KEYS.notes, [], { silent: true });
          } else {
            pushKeys.add(KEYS.notes);
          }

          // moods
          if (moodRows.length) {
            const moods = {};
            moodRows.forEach(function (row) {
              const content = Object.assign({}, row.content || {});
              const date = content.__date || content.date || todayKey();
              delete content.__date;
              delete content.date;
              if (!moods[date]) moods[date] = [];
              moods[date].push(content);
            });
            Store.write(KEYS.moods, moods, { silent: true });
          } else if (anyMap.moods) {
            Store.write(KEYS.moods, {}, { silent: true });
          } else {
            pushKeys.add(KEYS.moods);
          }

          // roles：云端为空时优先保留本地角色配置。
          // 即使云端只有软删除的旧角色行，也不能把本地角色引擎配置清空。
          const cloudRoleData = roleRows.length ? roleRows[0].data : null;
          if (cloudRoleData && Array.isArray(cloudRoleData.roles) && cloudRoleData.roles.length) {
            Store.write(KEYS.roles, cloudRoleData, { silent: true });
          } else {
            const localRoleStore = Store.read(KEYS.roles, { roles: [], lastActiveTime: nowISO(), lastTriggers: {} });
            if (Array.isArray(localRoleStore.roles) && localRoleStore.roles.length) {
              pushKeys.add(KEYS.roles);
            } else if (ROLE_SEED.length) {
              // 旧版本曾把 roles 清空；没有云端活跃角色时恢复一个默认角色，
              // 避免角色引擎没有任何角色可运行。
              const recovered = {
                roles: clone(ROLE_SEED).map(normalizeRole),
                lastActiveTime: nowISO(),
                lastTriggers: {}
              };
              Store.write(KEYS.roles, recovered, { silent: true });
              pushKeys.add(KEYS.roles);
              console.warn('未找到云端角色配置，已恢复默认角色种子。');
            } else if (!anyMap.roles) {
              pushKeys.add(KEYS.roles);
            }
          }
        }
        applyCloudTombstonesToLocal();
        cloudState.ready = true;
        CLOUD_SYNC_KEYS.forEach(function (key) {
          cloudState.snapshots[key] = JSON.stringify(Store.read(key, null));
        });
      } finally {
        cloudState.hydrating = false;
      }

      // 云端缺失但本地仍有配置的表：拉取完成后补齐（不是覆盖）。
      pushKeys.forEach(function (key) {
        if (cloudIsActive() && cloudState.ready) queueCloudSync(key);
      });

      // 登录前/离线时留下的明确删除操作，在拉取完成后补发软删除。
      CLOUD_SYNC_KEYS.forEach(function (key) {
        const table = key === KEYS.tasks ? CLOUD_TABLE_NAMES.todos
          : key === KEYS.notes ? CLOUD_TABLE_NAMES.notes
          : key === KEYS.moods ? CLOUD_TABLE_NAMES.moods : '';
        if (table && Array.isArray(cloudState.deleted[table]) && cloudState.deleted[table].length) {
          queueCloudSync(key);
        }
      });

      if (!opts.silent && AppState.booted) {
        renderCurrentView();
        updateStorageNote();
        toast('云端数据已同步', 'ok', 2400);
      }
    })();
    try {
      await cloudState.pulling;
    } finally {
      cloudState.pulling = null;
    }
  }

  async function signInCloud(email, password) {
    if (!sb) return { error: new Error('Supabase SDK 未加载') };
    return sb.auth.signInWithPassword({ email: email, password: password });
  }

  async function registerCloud(email, password) {
    if (!sb) return { error: new Error('Supabase SDK 未加载') };
    return sb.auth.signUp({ email: email, password: password });
  }

  async function handleCloudSession(session) {
    if (session && session.user) {
      const uid = session.user.id;
      const sameUser = cloudState.userId === uid && cloudState.ready;
      cloudState.disabled = false;
      clearLocalMode();
      cloudState.user = session.user;
      cloudState.userId = uid;
      hideLoginScreen();
      stopRoleEngine();
      if (sameUser) {
        ensureRoleEngineStarted();
        return;
      }
      cloudState.ready = false;
      setAuthMessage('正在从云端同步数据…');
      try {
        await pullCloudData();
        hideLoginScreen();
        // 云端数据拉取并渲染完成后，才启动角色引擎。
        ensureRoleEngineStarted();
      } catch (err) {
        console.warn('云端初始化失败：', err);
        toast('云端同步失败，已保留本地缓存：' + (err.message || '请检查 SQL / 网络'), 'warn', 5600);
      }
    } else {
      if (hasLocalMode()) {
        cloudState.disabled = true;
        cloudState.user = null;
        cloudState.userId = null;
        cloudState.ready = false;
        hideLoginScreen();
        ensureRoleEngineStarted();
        return;
      }
      cloudState.user = null;
      cloudState.userId = null;
      cloudState.ready = false;
      stopRoleEngine();
      showLoginScreen();
      setAuthMessage('请登录后使用云端工作台。');
    }
  }

  function initCloudAuth() {
    const form = $('#auth-form');
    const registerBtn = $('#auth-register-btn');
    const localBtn = $('#auth-local-btn');
    const loginBtn = $('#auth-login-btn');

    if (hasLocalMode()) hideLoginScreen();

    if (!sb) {
      if (hasLocalMode()) {
        cloudState.disabled = true;
        hideLoginScreen();
        ensureRoleEngineStarted();
        return;
      }
      setAuthMessage('Supabase SDK 加载失败，请检查网络或 CDN。仍可使用本地模式。', 'error');
      showLoginScreen();
      if (localBtn) localBtn.addEventListener('click', function () {
        setLocalMode();
        cloudState.disabled = true;
        hideLoginScreen();
        ensureRoleEngineStarted();
        toast('已进入本地模式；云端同步未启用。', 'warn', 3600);
      });
      return;
    }

    if (form) {
      form.addEventListener('submit', async function (event) {
        event.preventDefault();
        const email = String(($('#auth-email') || {}).value || '').trim();
        const password = String(($('#auth-password') || {}).value || '');
        if (!email || !password) {
          setAuthMessage('请输入邮箱和密码。', 'error');
          return;
        }
        if (loginBtn) loginBtn.disabled = true;
        setAuthMessage('正在登录…');
        const result = await signInCloud(email, password);
        if (loginBtn) loginBtn.disabled = false;
        if (result.error) {
          setAuthMessage('登录失败：' + result.error.message, 'error');
          return;
        }
        // 鉴权成功立即隐藏登录层，再拉取云端数据。
        hideLoginScreen();
        if (result.data && result.data.session) {
          handleCloudSession(result.data.session);
        } else {
          showLoginScreen();
          setAuthMessage('登录成功，但未返回 Session，请刷新页面重试。', 'error');
        }
      });
    }

    if (registerBtn) {
      registerBtn.addEventListener('click', async function () {
        const email = String(($('#auth-email') || {}).value || '').trim();
        const password = String(($('#auth-password') || {}).value || '');
        if (!email || password.length < 6) {
          setAuthMessage('请输入邮箱，密码至少 6 位。', 'error');
          return;
        }
        setAuthMessage('正在注册…');
        const result = await registerCloud(email, password);
        if (result.error) {
          setAuthMessage('注册失败：' + result.error.message, 'error');
          return;
        }
        if (result.data && result.data.session) {
          hideLoginScreen();
          handleCloudSession(result.data.session);
        } else {
          setAuthMessage('注册成功，请先到邮箱完成验证，再回来登录。', 'ok');
        }
      });
    }

    if (localBtn) {
      localBtn.addEventListener('click', function () {
        setLocalMode();
        cloudState.disabled = true;
        hideLoginScreen();
        ensureRoleEngineStarted();
        toast('已进入本地模式；之后可在设置中重新登录并同步。', 'warn', 3600);
      });
    }

    sb.auth.getSession().then(function (result) {
      if (result.error) {
        if (hasLocalMode()) {
          cloudState.disabled = true;
          hideLoginScreen();
          ensureRoleEngineStarted();
          return;
        }
        setAuthMessage('读取登录状态失败：' + result.error.message, 'error');
        showLoginScreen();
        return;
      }
      handleCloudSession(result.data ? result.data.session : null);
    });

    sb.auth.onAuthStateChange(function (event, session) {
      if (event === 'SIGNED_OUT') {
        clearLocalMode();
        cloudState.disabled = false;
        cloudState.user = null;
        cloudState.userId = null;
        cloudState.ready = false;
        stopRoleEngine();
        showLoginScreen();
        setAuthMessage('已退出登录。', 'muted');
        return;
      }
      if (session && session.user) {
        hideLoginScreen();
        setTimeout(function () { handleCloudSession(session); }, 0);
      }
    });
  }

  async function signOutCloud() {
    if (!sb) return;
    clearLocalMode();
    await sb.auth.signOut();
    cloudState.disabled = false;
    cloudState.user = null;
    cloudState.userId = null;
    cloudState.ready = false;
    stopRoleEngine();
    showLoginScreen();
    setAuthMessage('已退出登录。', 'muted');
  }

  function openAuthGate() {
    if (!sb) {
      toast('Supabase SDK 未加载，无法登录。', 'error');
      return;
    }
    cloudState.disabled = false;
    clearLocalMode();
    stopRoleEngine();
    showLoginScreen();
    setAuthMessage('登录后会从云端同步你的 ws_ 数据。');
    sb.auth.getSession().then(function (result) {
      if (result.data && result.data.session) handleCloudSession(result.data.session);
    });
  }

  async function clearCloudData() {
    if (!cloudIsActive()) {
      toast('请先登录云端账户。', 'warn');
      return;
    }
    const ok = await confirmDialog({
      title: '清空云端数据？',
      message: '会把当前登录用户的 ws_todos / ws_moods / ws_notes / ws_roles 标记为已删除（软删除）。',
      detail: '其他 Supabase 表和信封网站的数据不会受影响。刷新后这些数据也不会重新出现。',
      confirmText: '清空我的云端数据',
      danger: true
    });
    if (!ok) return;
    try {
      const tables = Object.keys(CLOUD_TABLE_NAMES).map(function (key) { return CLOUD_TABLE_NAMES[key]; });
      for (let i = 0; i < tables.length; i += 1) {
        const result = await sb.from(tables[i])
          .update({ is_deleted: true, updated_at: new Date().toISOString() })
          .eq('user_id', cloudState.userId);
        if (result.error) throw result.error;
      }
      cloudState.hydrating = true;
      Store.write(KEYS.tasks, { categories: [], tasks: [] }, { silent: true });
      Store.write(KEYS.notes, [], { silent: true });
      Store.write(KEYS.moods, {}, { silent: true });
      Store.write(KEYS.roles, { roles: [], lastActiveTime: nowISO(), lastTriggers: {} }, { silent: true });
      cloudState.hydrating = false;
      cloudState.deleted = {};
      saveCloudDeleted();
      CLOUD_SYNC_KEYS.forEach(function (key) {
        cloudState.snapshots[key] = JSON.stringify(Store.read(key, null));
      });
      renderCurrentView();
      updateStorageNote();
      toast('当前用户的云端 ws_ 数据已清空', 'ok', 3200);
    } catch (err) {
      toast('清空失败：' + (err.message || '网络错误'), 'error', 5200);
    }
  }

  async function cloudSnapshotForBackup() {
    if (!cloudIsActive()) return null;
    await pullCloudData({ silent: true });
    const out = {};
    CLOUD_SYNC_KEYS.forEach(function (key) {
      out[key] = Store.read(key, null);
    });
    return out;
  }

  async function cloudContentExists(table, match) {
    if (!cloudIsActive()) return false;
    try {
      const result = await sb.from(table)
        .select('id')
        .eq('user_id', cloudState.userId)
        .eq('is_deleted', false)
        .contains('content', match)
        .limit(1);
      if (result.error) throw result.error;
      return !!(result.data && result.data.length);
    } catch (err) {
      console.warn('云端重复检查失败，继续本地生成：', err);
      return false;
    }
  }

  async function insertCloudRow(table, content) {
    if (!cloudIsActive() || !cloudState.ready || !table || !content) return false;
    const result = await sb.from(table).insert({
      user_id: cloudState.userId,
      content: content,
      is_deleted: false
    });
    if (result.error) throw result.error;
    return true;
  }

  function applyCloudTombstonesToLocal() {
    const deletedNotes = cloudState.deleted[CLOUD_TABLE_NAMES.notes] || [];
    const deletedTasks = cloudState.deleted[CLOUD_TABLE_NAMES.todos] || [];
    const deletedMoods = cloudState.deleted[CLOUD_TABLE_NAMES.moods] || [];
    if (deletedNotes.length) {
      const notes = Store.read(KEYS.notes, []).filter(function (note) {
        return deletedNotes.indexOf(String(note.id)) < 0;
      });
      Store.write(KEYS.notes, notes, { silent: true });
    }
    if (deletedTasks.length) {
      const tasks = Store.read(KEYS.tasks, { categories: [], tasks: [] });
      tasks.tasks = (tasks.tasks || []).filter(function (task) {
        return deletedTasks.indexOf(String(task.id)) < 0;
      });
      Store.write(KEYS.tasks, tasks, { silent: true });
    }
    if (deletedMoods.length) {
      const moods = Store.read(KEYS.moods, {});
      Object.keys(moods).forEach(function (date) {
        moods[date] = (moods[date] || []).filter(function (mood) {
          return deletedMoods.indexOf(String(mood.id)) < 0;
        });
      });
      Store.write(KEYS.moods, moods, { silent: true });
    }
  }

  const scheduleStorageNote = debounce(function () {
    updateStorageNote();
  }, 280);

  /* ==========================================================================
     03. IndexedDB 图片 / 画室快照
     ========================================================================== */
  let dbPromise = null;
  let idbAvailable = true;
  const imageURLs = new Map();

  function openDB() {
    if (!('indexedDB' in window)) {
      idbAvailable = false;
      return Promise.reject(new Error('此浏览器不支持 IndexedDB'));
    }
    if (dbPromise) return dbPromise;
    dbPromise = new Promise(function (resolve, reject) {
      let request;
      try {
        request = window.indexedDB.open(DB_NAME, DB_VERSION);
      } catch (err) {
        reject(err);
        return;
      }
      request.onupgradeneeded = function (event) {
        const db = event.target.result;
        if (!db.objectStoreNames.contains(STORE_IMAGES)) {
          db.createObjectStore(STORE_IMAGES, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(STORE_SKETCH)) {
          db.createObjectStore(STORE_SKETCH, { keyPath: 'id' });
        }
      };
      request.onsuccess = function () { resolve(request.result); };
      request.onerror = function () {
        idbAvailable = false;
        reject(request.error || new Error('IndexedDB 打开失败'));
      };
    });
    return dbPromise;
  }

  function idbRequest(storeName, mode, operation) {
    return openDB().then(function (db) {
      return new Promise(function (resolve, reject) {
        let tx;
        try {
          tx = db.transaction(storeName, mode);
        } catch (err) {
          reject(err);
          return;
        }
        const store = tx.objectStore(storeName);
        let req;
        try {
          req = operation(store);
        } catch (err) {
          reject(err);
          return;
        }
        tx.oncomplete = function () {
          if (req && 'result' in req) resolve(req.result);
          else resolve();
        };
        tx.onerror = function () { reject(tx.error || new Error('IndexedDB 事务失败')); };
        tx.onabort = function () { reject(tx.error || new Error('IndexedDB 事务取消')); };
      });
    });
  }

  function measureImage(blob) {
    return new Promise(function (resolve) {
      const url = URL.createObjectURL(blob);
      const img = new Image();
      let settled = false;
      function finish(w, h) {
        if (settled) return;
        settled = true;
        URL.revokeObjectURL(url);
        resolve({ width: w || 1, height: h || 1 });
      }
      img.onload = function () { finish(img.naturalWidth, img.naturalHeight); };
      img.onerror = function () { finish(1, 1); };
      img.src = url;
      setTimeout(function () { finish(img.naturalWidth, img.naturalHeight); }, 4000);
    });
  }

  const ImageStore = {
    add: async function (blob, meta) {
      const info = await measureImage(blob);
      const id = (meta && meta.id) || uid('img');
      const record = {
        id: id,
        blob: blob,
        name: (meta && meta.name) || '图片',
        mime: blob.type || (meta && meta.mime) || 'image/png',
        width: info.width,
        height: info.height,
        createdAt: nowISO()
      };
      await idbRequest(STORE_IMAGES, 'readwrite', function (store) { return store.put(record); });
      return record;
    },
    get: function (id) {
      return idbRequest(STORE_IMAGES, 'readonly', function (store) { return store.get(id); });
    },
    getAll: function () {
      return idbRequest(STORE_IMAGES, 'readonly', function (store) { return store.getAll(); }).then(function (items) {
        return items || [];
      });
    },
    remove: function (id) {
      const url = imageURLs.get(id);
      if (url) URL.revokeObjectURL(url);
      imageURLs.delete(id);
      return idbRequest(STORE_IMAGES, 'readwrite', function (store) { return store.delete(id); });
    },
    clear: function () {
      imageURLs.forEach(function (url) { URL.revokeObjectURL(url); });
      imageURLs.clear();
      return idbRequest(STORE_IMAGES, 'readwrite', function (store) { return store.clear(); });
    },
    urlFor: async function (id) {
      if (!id) return null;
      if (imageURLs.has(id)) return imageURLs.get(id);
      const record = await this.get(id);
      if (!record || !record.blob) return null;
      const url = URL.createObjectURL(record.blob);
      imageURLs.set(id, url);
      return url;
    }
  };

  const SketchStore = {
    load: function () {
      return idbRequest(STORE_SKETCH, 'readonly', function (store) { return store.get('main'); });
    },
    save: function (blob) {
      const record = { id: 'main', blob: blob, updatedAt: nowISO() };
      return idbRequest(STORE_SKETCH, 'readwrite', function (store) { return store.put(record); });
    },
    clear: function () {
      return idbRequest(STORE_SKETCH, 'readwrite', function (store) { return store.delete('main'); });
    }
  };

  function blobToDataURL(blob) {
    return new Promise(function (resolve, reject) {
      const reader = new FileReader();
      reader.onload = function () { resolve(reader.result); };
      reader.onerror = function () { reject(reader.error); };
      reader.readAsDataURL(blob);
    });
  }

  function dataURLToBlob(dataUrl) {
    const parts = String(dataUrl || '').split(',');
    if (parts.length !== 2) throw new Error('图片数据格式错误');
    const mimeMatch = parts[0].match(/data:([^;]+)/);
    const mime = mimeMatch ? mimeMatch[1] : 'application/octet-stream';
    const binary = atob(parts[1]);
    const length = binary.length;
    const bytes = new Uint8Array(length);
    for (let i = 0; i < length; i += 1) bytes[i] = binary.charCodeAt(i);
    return new Blob([bytes], { type: mime });
  }

  /* ==========================================================================
     04. 首次数据种子
     ========================================================================== */
  const Seed = {
    build: function () {
      const today = todayKey();
      const yesterday = dateKey(addDays(new Date(), -1));
      const now = nowISO();

      const tasks = {
        categories: clone(D.TASK_CATEGORIES),
        tasks: [
          {
            id: 'task-seed-1',
            categoryId: 'cat-work',
            title: '整理本周灵感板与参考图',
            priority: 'high',
            dueDate: today,
            done: false,
            subtasks: [
              { id: 'sub-seed-1', title: '把收藏的 20 张图归类', done: true },
              { id: 'sub-seed-2', title: '挑出 3 个可延展的视觉方向', done: false }
            ],
            completedAt: null,
            createdAt: now,
            updatedAt: now,
            order: 0
          },
          {
            id: 'task-seed-2',
            categoryId: 'cat-studio',
            title: '更新作品集封面与首页文案',
            priority: 'medium',
            dueDate: today,
            done: false,
            subtasks: [
              { id: 'sub-seed-3', title: '换一张更安静的主视觉', done: false }
            ],
            completedAt: null,
            createdAt: now,
            updatedAt: now,
            order: 1
          },
          {
            id: 'task-seed-3',
            categoryId: 'cat-work',
            title: '确认联名项目的品牌配色',
            priority: 'high',
            dueDate: yesterday,
            done: false,
            subtasks: [],
            completedAt: null,
            createdAt: now,
            updatedAt: now,
            order: 2
          },
          {
            id: 'task-seed-4',
            categoryId: 'cat-study',
            title: '读完《设计中的设计》第三章',
            priority: 'low',
            dueDate: '',
            done: false,
            subtasks: [],
            completedAt: null,
            createdAt: now,
            updatedAt: now,
            order: 3
          }
        ]
      };

      const events = [
        {
          id: 'event-seed-1',
          date: today,
          time: '10:30',
          title: '晨间整理 · 今天只做三件事',
          note: '先排序，再开始。把最重要的那件放到上午。',
          reminderMinutes: null,
          reminderFired: false,
          createdAt: now,
          updatedAt: now
        },
        {
          id: 'event-seed-2',
          date: today,
          time: '15:00',
          title: '灵感板复盘',
          note: '回看本周收藏，删掉不再心动的参考。',
          reminderMinutes: null,
          reminderFired: false,
          createdAt: now,
          updatedAt: now
        }
      ];

      const notes = [
        {
          id: 'note-seed-1',
          text: '慢一点，也是在向前。',
          color: 'rose',
          shape: 'square',
          xPct: 0,
          yPct: 0,
          rotation: -3,
          createdAt: now,
          updatedAt: now
        },
        {
          id: 'note-seed-2',
          text: '先做最重要的那一件。',
          color: 'butter',
          shape: 'heart',
          xPct: 0,
          yPct: 0,
          rotation: 2.5,
          createdAt: now,
          updatedAt: now
        }
      ];

      const moods = {};
      moods[today] = [
        { id: 'mood-seed-1', time: '08:40', emoji: '😌', text: '今天的光很软，适合慢慢开始。', createdAt: now },
        { id: 'mood-seed-2', time: '11:25', emoji: '🥰', text: '收到一句很轻的夸奖，开心了一下午。', createdAt: now },
        { id: 'mood-seed-3', time: '13:10', emoji: '😐', text: '有点累，但还在自己的节奏里。', createdAt: now }
      ];
      moods[yesterday] = [
        { id: 'mood-seed-4', time: '10:05', emoji: '😄', text: '把拖延很久的事情做完了。', createdAt: now },
        { id: 'mood-seed-5', time: '21:30', emoji: '🥲', text: '夜里突然有点想哭，写下来就好多了。', createdAt: now }
      ];

      const roles = {
        roles: D.roleSystem && Array.isArray(D.roleSystem.roles) ? clone(D.roleSystem.roles) : [],
        lastActiveTime: now,
        lastTriggers: {}
      };

      return {
        settings: {
          theme: APP.defaultTheme,
          notificationsEnabled: false,
          audio: { volume: 0.55, trackId: 'rain' },
          version: APP.schemaVersion
        },
        tasks: tasks,
        events: events,
        notes: notes,
        moods: moods,
        roles: roles,
        collage: {
          canvases: [
            { id: 'canvas-1', title: 'Mood 01', order: 0 },
            { id: 'canvas-2', title: 'Mood 02', order: 1 },
            { id: 'canvas-3', title: 'Mood 03', order: 2 }
          ],
          items: []
        },
        sites: clone(D.SITES),
        palettes: clone(D.PALETTES),
        prompts: clone(D.PROMPTS),
        trend: clone(D.TREND_SEED)
      };
    }
  };

  /* ==========================================================================
     05. 图标
     ========================================================================== */
  const ICONS = {
    flower: '<path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9"/><circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none"/>',
    check: '<circle cx="12" cy="12" r="8.2"/><path d="M8.4 12.2l2.4 2.4 4.8-5.2"/>',
    spark: '<path d="M12 3.8l1.7 5.1 5.1 1.7-5.1 1.7L12 17.4l-1.7-5.1-5.1-1.7 5.1-1.7z"/><path d="M18.8 16.6l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7z"/>',
    grid: '<rect x="4" y="4" width="6.2" height="6.2" rx=".7"/><rect x="13.8" y="4" width="6.2" height="6.2" rx=".7"/><rect x="4" y="13.8" width="6.2" height="6.2" rx=".7"/><rect x="13.8" y="13.8" width="6.2" height="6.2" rx=".7"/>',
    wind: '<path d="M3.8 8.4h9.4c2.1 0 2.8-2.9 1-4.1"/><path d="M3.8 12h13.4c2.3 0 2.7 3.3.5 4.1"/><path d="M3.8 15.6h6.4c1.8 0 2.2 2.5.4 3.1"/>',
    pen: '<path d="M15.8 4.4l3.8 3.8"/><path d="M4.2 19.8l1.1-5.2L16 3.9a1.4 1.4 0 012 0l2.1 2.1a1.4 1.4 0 010 2L9.4 18.7z"/><path d="M5.3 14.6l4.1 4.1"/>',
    moon: '<path d="M19.4 14.2A7.8 7.8 0 019.8 4.6a7.9 7.9 0 109.6 9.6z"/>',
    heart: '<path d="M12 20.8S3.8 15.7 3.8 9.4A4.6 4.6 0 0112 6.2a4.6 4.6 0 018.2 3.2c0 6.3-8.2 11.4-8.2 11.4z"/>',
    user: '<circle cx="12" cy="8.3" r="3.5"/><path d="M5.2 20.2c.5-3.7 3.2-5.8 6.8-5.8s6.3 2.1 6.8 5.8"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    edit: '<path d="M4.5 19.5h4l10.2-10.2a2.1 2.1 0 000-3l-1-1a2.1 2.1 0 00-3 0L4.5 15.5z"/><path d="M13.8 6.2l4 4"/>',
    trash: '<path d="M4.5 7.2h15"/><path d="M9.2 7.2V5.1c0-.6.5-1.1 1.1-1.1h3.4c.6 0 1.1.5 1.1 1.1v2.1"/><path d="M6.6 7.2l.8 11.6c.1.7.7 1.2 1.4 1.2h6.4c.7 0 1.3-.5 1.4-1.2l.8-11.6"/><path d="M10 11v5M14 11v5"/>',
    copy: '<rect x="8.2" y="8.2" width="11" height="11" rx="1.4"/><path d="M15.8 8.2V5.4c0-.7-.6-1.2-1.2-1.2H5.4c-.7 0-1.2.5-1.2 1.2v9.2c0 .7.5 1.2 1.2 1.2h2.8"/>',
    external: '<path d="M13.5 4.5H19.5V10.5"/><path d="M19.5 4.5L11.2 12.8"/><path d="M18 14.5v4a1.5 1.5 0 01-1.5 1.5h-11A1.5 1.5 0 014 18.5v-11A1.5 1.5 0 015.5 6h4"/>',
    bell: '<path d="M18 9.8a6 6 0 10-12 0c0 6-2.1 6.7-2.1 6.7h16.2S18 16.1 18 9.8z"/><path d="M9.5 20a2.7 2.7 0 005 0"/>',
    download: '<path d="M12 3.8v11.4"/><path d="M7.7 10.8L12 15.1l4.3-4.3"/><path d="M4.2 19.8h15.6"/>',
    upload: '<path d="M12 20.2V8.8"/><path d="M7.7 13.1L12 8.8l4.3 4.3"/><path d="M4.2 4.2h15.6"/>',
    'chevron-left': '<path d="M14.7 5.6L8.3 12l6.4 6.4"/>',
    'chevron-right': '<path d="M9.3 5.6L15.7 12l-6.4 6.4"/>',
    expand: '<path d="M8.5 3.8H3.8v4.7M15.5 3.8h4.7v4.7M8.5 20.2H3.8v-4.7M15.5 20.2h4.7v-4.7"/>',
    collapse: '<path d="M3.8 8.5h4.7V3.8M20.2 8.5h-4.7V3.8M3.8 15.5h4.7v4.7M20.2 15.5h-4.7v4.7"/>',
    'arrow-up': '<path d="M12 19V5"/><path d="M6.8 10.2L12 5l5.2 5.2"/>',
    'arrow-down': '<path d="M12 5v14"/><path d="M6.8 13.8L12 19l5.2-5.2"/>',
    rotate: '<path d="M20 8.5V4l-2.1 2.1A8 8 0 104 12"/><path d="M20 4h-4.5"/>',
    layers: '<path d="M12 3.8L21 8l-9 4.2L3 8z"/><path d="M3 12.2l9 4.2 9-4.2"/><path d="M3 16.2l9 4.2 9-4.2"/>',
    image: '<rect x="3.5" y="4.5" width="17" height="15" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="M4.5 17l4.7-4.6 3.3 3.1 2.5-2.4 4.5 4.4"/>',
    search: '<circle cx="10.8" cy="10.8" r="6.8"/><path d="M16 16l4.2 4.2"/>',
    settings: '<circle cx="12" cy="12" r="3.2"/><path d="M12 3v2.2M12 18.8V21M3 12h2.2M18.8 12H21M5.6 5.6l1.6 1.6M16.8 16.8l1.6 1.6M18.4 5.6l-1.6 1.6M7.2 16.8l-1.6 1.6"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
    calendar: '<rect x="3.5" y="5.2" width="17" height="15.3" rx="1.6"/><path d="M7.5 3.5v3.4M16.5 3.5v3.4M3.5 9.6h17"/><path d="M8 13h2M14 13h2M8 16.6h2M14 16.6h2"/>',
    eraser: '<path d="M4.2 15.7l7.9-7.9a2 2 0 012.8 0l3.1 3.1a2 2 0 010 2.8l-4.6 4.6H8.2z"/><path d="M16.2 20.2H4.2"/><path d="M9.6 10.2l5.4 5.4"/>',
    save: '<path d="M5.2 3.8h11.5l2.1 2.1v14.3H5.2z"/><path d="M8.2 3.8v5h7v-5"/><path d="M8 20.2v-6h8v6"/>',
    brush: '<path d="M14.8 3.7l5.5 5.5-8.8 8.8-5.5-5.5z"/><path d="M6 12.5c-2.6.8-2.6 4.3-4 5.4 1.9 2.5 6.7 1.1 7.6-1.4"/>',
    command: '<path d="M9 8V6a3 3 0 10-3 3h12a3 3 0 10-3-3v12a3 3 0 103-3H6a3 3 0 103 3z"/>',
    play: '<path d="M8 5.5l10 6.5-10 6.5z"/>',
    pause: '<path d="M8.2 5.5h2.6v13H8.2zM13.2 5.5h2.6v13h-2.6z"/>',
    volume: '<path d="M4 9.2h3.3L12 5v14l-4.7-4.2H4z"/><path d="M15.5 8.7a4.6 4.6 0 010 6.6"/><path d="M18 6.2a8.2 8.2 0 010 11.6"/>',
    'volume-low': '<path d="M4 9.2h3.3L12 5v14l-4.7-4.2H4z"/><path d="M15.5 8.7a4.6 4.6 0 010 6.6"/>',
    rain: '<path d="M6.4 14.8A4.2 4.2 0 017.2 6.6a5.4 5.4 0 0110.4 1.5 3.6 3.6 0 01-.4 7.2"/><path d="M8 17.5l-1 2.3M12 17.5l-1 2.3M16 17.5l-1 2.3"/>',
    cup: '<path d="M4.5 8.5h11v6.2a4.4 4.4 0 01-4.4 4.4H8.9a4.4 4.4 0 01-4.4-4.4z"/><path d="M15.5 10h1.8a2.7 2.7 0 010 5.4h-1.8"/><path d="M7 4.5c0 1-1 1.4-1 2.4M10.2 4.5c0 1-1 1.4-1 2.4M13.4 4.5c0 1-1 1.4-1 2.4"/>',
    fire: '<path d="M12 21c4 0 6.2-2.5 6.2-5.8 0-3.7-3.1-5.8-4.5-9.5-1.9 2-2.8 3.7-2.8 5.4-1-.6-1.7-1.6-2.2-2.7-1.1 1.7-2.9 3.7-2.9 6.6C5.8 18.3 8 21 12 21z"/><path d="M12 18.8c1.5 0 2.4-1 2.4-2.4 0-1.4-1.1-2.3-1.7-3.8-.8.8-1.1 1.5-1.1 2.2-.4-.3-.7-.6-.9-1.1-.5.7-1.1 1.6-1.1 2.7 0 1.4.9 2.4 2.4 2.4z"/>',
    coffee: '<path d="M4.5 8.5h11v6.2a4.4 4.4 0 01-4.4 4.4H8.9a4.4 4.4 0 01-4.4-4.4z"/><path d="M15.5 10h1.8a2.7 2.7 0 010 5.4h-1.8"/>',
    'arrow-left': '<path d="M19 12H5"/><path d="M10.2 6.8L5 12l5.2 5.2"/>',
    'arrow-right': '<path d="M5 12h14"/><path d="M13.8 6.8L19 12l-5.2 5.2"/>',
    more: '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
    info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 10.5v5"/><circle cx="12" cy="7.7" r=".7" fill="currentColor" stroke="none"/>',
    'check-small': '<path d="M5 12.2l4.2 4.2L19 6.8"/>'
  };

  function ic(name, extraClass) {
    const body = ICONS[name] || ICONS.spark;
    return '<svg class="ico' + (extraClass ? ' ' + extraClass : '') + '" viewBox="0 0 24 24" aria-hidden="true">' + body + '</svg>';
  }

  /* ==========================================================================
     06. Toast / Modal / 通用 UI
     ========================================================================== */
  let toastTimer = 0;

  function toast(message, type, duration) {
    const root = $('#toast-root');
    if (!root) return;
    const kind = type || 'ok';
    const el = document.createElement('div');
    el.className = 'toast is-' + kind;
    const mark = document.createElement('span');
    mark.className = 'toast-mark';
    mark.textContent = kind === 'error' ? '!' : kind === 'warn' ? '!' : '✓';
    const text = document.createElement('span');
    text.className = 'toast-text';
    text.textContent = message;
    const close = document.createElement('button');
    close.className = 'toast-close';
    close.type = 'button';
    close.setAttribute('aria-label', '关闭提示');
    close.textContent = '×';
    close.addEventListener('click', function () { removeToast(el); });
    el.appendChild(mark);
    el.appendChild(text);
    el.appendChild(close);
    root.appendChild(el);
    while (root.children.length > 4) {
      const first = root.firstElementChild;
      if (!first) break;
      clearTimeout(first._ahTimer);
      root.removeChild(first);
    }
    const ttl = duration || (kind === 'error' ? 5600 : 3600);
    const timer = setTimeout(function () { removeToast(el); }, ttl);
    el._ahTimer = timer;
    return el;
  }

  function removeToast(el) {
    if (!el || !el.parentNode) return;
    clearTimeout(el._ahTimer);
    el.classList.add('is-leaving');
    setTimeout(function () {
      if (el.parentNode) el.parentNode.removeChild(el);
    }, 240);
  }

  const Modal = {
    root: null,
    card: null,
    lastFocus: null,
    onClose: null,
    keyHandler: null,
    isOpen: function () {
      return this.root && !this.root.hidden;
    },
    open: function (options) {
      const opts = options || {};
      this.root = this.root || $('#modal-root');
      this.card = this.card || $('#modal-card');
      if (!this.root) return;
      if (this.isOpen()) this.close(false, true);

      this.lastFocus = document.activeElement;
      this.onClose = opts.onClose || null;
      this.root.hidden = false;
      document.body.classList.add('is-modal-open');
      $('#modal-eyebrow').textContent = opts.eyebrow || '';
      $('#modal-title').textContent = opts.title || '';
      const content = $('#modal-content');
      const footer = $('#modal-footer');
      content.innerHTML = opts.body || '';
      footer.innerHTML = opts.footer || '';
      this.card.classList.toggle('is-wide', !!opts.wide);
      this.card.scrollTop = 0;

      const api = {
        close: (result) => this.close(result),
        content: content,
        footer: footer
      };
      if (typeof opts.onMount === 'function') opts.onMount(content, footer, api);

      this.keyHandler = (event) => {
        if (event.key === 'Escape') {
          event.preventDefault();
          this.close(false);
        }
      };
      document.addEventListener('keydown', this.keyHandler);

      setTimeout(function () {
        const focusable = $('#modal-content input:not([type="hidden"]), #modal-content textarea, #modal-content select, #modal-footer button.btn, #modal-footer button.btn-accent');
        if (focusable) {
          try { focusable.focus(); } catch (err) { /* noop */ }
        }
      }, 40);
    },
    close: function (result, silent) {
      if (!this.root || this.root.hidden) return;
      this.root.hidden = true;
      document.body.classList.remove('is-modal-open');
      if (this.keyHandler) document.removeEventListener('keydown', this.keyHandler);
      this.keyHandler = null;
      const callback = this.onClose;
      this.onClose = null;
      if (callback && !silent) {
        try { callback(result); } catch (err) { console.error(err); }
      }
      if (this.lastFocus && typeof this.lastFocus.focus === 'function') {
        setTimeout(() => {
          try { this.lastFocus.focus(); } catch (err) { /* noop */ }
        }, 20);
      }
      setTimeout(function () {
        if (!Modal.root || !Modal.root.hidden) return;
        const content = $('#modal-content');
        const footer = $('#modal-footer');
        if (content) content.innerHTML = '';
        if (footer) footer.innerHTML = '';
      }, 120);
    }
  };

  function confirmDialog(options) {
    const opts = options || {};
    return new Promise(function (resolve) {
      let settled = false;
      function finish(value) {
        if (settled) return;
        settled = true;
        resolve(value);
      }
      Modal.open({
        eyebrow: opts.eyebrow || 'CONFIRM',
        title: opts.title || '确认操作',
        body: '<p class="modal-copy">' + escapeHTML(opts.message || '这个操作不可撤销。') + '</p>' +
          (opts.detail ? '<p class="modal-copy" style="margin-top:9px;color:var(--ink-faint);font-size:10.5px">' + escapeHTML(opts.detail) + '</p>' : ''),
        footer: '<button class="btn btn-ghost" type="button" data-confirm-cancel>取消</button>' +
          '<button class="btn ' + (opts.danger ? 'btn-danger' : 'btn-accent') + '" type="button" data-confirm-ok>' + escapeHTML(opts.confirmText || '确认') + '</button>',
        onMount: function (content, footer, api) {
          const cancel = footer.querySelector('[data-confirm-cancel]');
          const ok = footer.querySelector('[data-confirm-ok]');
          if (cancel) cancel.addEventListener('click', function () { finish(false); api.close(); });
          if (ok) ok.addEventListener('click', function () { finish(true); api.close(true); });
        },
        onClose: function () { finish(false); }
      });
    });
  }

  function copyText(text, successMessage) {
    const value = String(text || '');
    const done = function () {
      toast(successMessage || '已复制到剪贴板', 'ok', 2200);
    };
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(value).then(done).catch(function () { fallbackCopy(value, done); });
    } else {
      fallbackCopy(value, done);
    }
  }

  function fallbackCopy(value, done) {
    const area = document.createElement('textarea');
    area.value = value;
    area.setAttribute('readonly', 'readonly');
    area.style.position = 'fixed';
    area.style.left = '-9999px';
    area.style.top = '0';
    document.body.appendChild(area);
    area.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch (err) { ok = false; }
    document.body.removeChild(area);
    if (ok) done();
    else toast('复制失败，请手动选中复制。', 'error');
  }

  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename || 'download';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
  }

  function emptyState(title, text, actionLabel, action) {
    return '<div class="empty-state">' +
      '<span class="empty-mark">✦</span>' +
      '<span class="empty-title">' + escapeHTML(title) + '</span>' +
      '<span class="empty-text">' + escapeHTML(text) + '</span>' +
      (actionLabel ? '<button class="btn btn-ghost btn-sm" type="button" data-action="' + action + '">' + escapeHTML(actionLabel) + '</button>' : '') +
      '</div>';
  }

  /* ==========================================================================
     07. 主题 / 导航 / 顶部信息
     ========================================================================== */
  const AppState = {
    currentView: 'today',
    booted: false,
    firstRun: false,
    searchOpen: false
  };

  const todayState = {
    mode: 'month',
    selectedDate: todayKey(),
    cursorDate: todayKey()
  };

  const planState = {
    categoryId: 'all',
    expanded: new Set()
  };

  const libraryState = {
    tab: 'sites',
    category: 'all',
    query: ''
  };

  const moodState = {
    activeId: 'canvas-1',
    selectedId: null,
    working: false
  };

  const roomState = {
    sceneIndex: 0,
    sceneTween: null
  };

  let noteDragState = null;

  const moodlogState = {
    selectedDate: todayKey(),
    cursorDate: todayKey(),
    quickEmoji: MOOD_EMOJIS[0] || '😄',
    modalEmoji: MOOD_EMOJIS[0] || '😄',
    filter: 'all'
  };

  const roleUIState = {
    selectedRoleId: null,
    draft: null
  };

  const roleEngineState = {
    timer: null,
    watchdog: null,
    running: false,
    lastTickAt: null,
    started: false,
    engineBound: false
  };

  const noteDetailState = {
    open: false,
    noteId: null
  };

  let interactReady = false;
  let moodTimelineObserver = null;
  let deferredInstallPrompt = null;

  function settings() {
    const s = Store.read(KEYS.settings, {
      theme: APP.defaultTheme,
      notificationsEnabled: false,
      audio: { volume: 0.55, trackId: 'rain' },
      version: APP.schemaVersion
    });
    if (!s || typeof s !== 'object') {
      return { theme: APP.defaultTheme, notificationsEnabled: false, audio: { volume: 0.55, trackId: 'rain' }, version: APP.schemaVersion };
    }
    if (!THEMES[s.theme]) s.theme = APP.defaultTheme;
    if (!s.audio || typeof s.audio !== 'object') s.audio = { volume: 0.55, trackId: 'rain' };
    s.audio.volume = clamp(Number(s.audio.volume), 0, 1);
    if (!Number.isFinite(s.audio.volume)) s.audio.volume = 0.55;
    if (!D.AMBIENT_TRACKS.some(function (t) { return t.id === s.audio.trackId; })) s.audio.trackId = 'rain';
    s.notificationsEnabled = !!s.notificationsEnabled;
    return s;
  }

  function saveSettings(next) {
    Store.write(KEYS.settings, next, { silent: true });
    scheduleStorageNote();
  }

  function applyTheme(theme, persist) {
    const valid = theme && THEMES[theme] ? theme : APP.defaultTheme;
    document.documentElement.setAttribute('data-theme', valid);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      const color = valid === 'noir' ? '#1b1817' : valid === 'blush' ? '#f4dbd7' : '#eec5cb';
      meta.setAttribute('content', color);
    }
    $$('[data-theme-choice]').forEach(function (button) {
      const on = button.getAttribute('data-theme-choice') === valid;
      button.classList.toggle('is-active', on);
      button.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    if (persist !== false) {
      const s = settings();
      s.theme = valid;
      saveSettings(s);
    }
  }

  function themeOptionsHTML() {
    const current = document.documentElement.getAttribute('data-theme') || APP.defaultTheme;
    return Object.keys(THEMES).map(function (key) {
      const t = THEMES[key];
      const active = key === current;
      return '<button class="theme-option' + (active ? ' is-active' : '') + '" type="button" data-theme-choice="' + key + '" aria-pressed="' + (active ? 'true' : 'false') + '" title="' + escapeHTML(t.note) + '">' +
        '<span class="theme-swatch">' + t.swatches.map(function (hex) { return '<i style="background:' + hex + '"></i>'; }).join('') + '</span>' +
        '<span>' + escapeHTML(t.label) + '</span>' +
        '</button>';
    }).join('');
  }

  function renderBrandAndNav() {
    const brandName = $('.brand-name');
    const brandSub = $('.brand-sub');
    if (brandName) brandName.textContent = APP.name;
    if (brandSub) brandSub.textContent = APP.subtitle;
    document.title = APP.name + ' · ' + APP.subtitle;

    const nav = $('#main-nav');
    if (nav) {
      nav.innerHTML = NAV_ITEMS.map(function (item) {
        return '<button class="nav-item" type="button" data-nav="' + item.id + '" aria-label="' + escapeHTML(item.label) + '">' +
          ic(item.icon) +
          '<span class="nav-label">' + escapeHTML(item.label) + '</span>' +
          '<span class="nav-en">' + escapeHTML(item.en) + '</span>' +
          '</button>';
      }).join('');
    }

    const themeWrap = $('#theme-options');
    if (themeWrap) themeWrap.innerHTML = themeOptionsHTML();
  }

  function initBrandOrbitCanvas() {
    const canvas = $('#brand-orbit-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const SIZE = 400;
    const CENTER = SIZE / 2;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = SIZE * dpr;
    canvas.height = SIZE * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const tracks = [
      { radius: 68,  dash: [1, 4],  width: 1.2, duration: 26, direction: 1,  offsets: [0.2, 3.2],   size: 2.2 },
      { radius: 92,  dash: [1, 5],  width: 1.3, duration: 30, direction: -1, offsets: [1.4, 4.4],   size: 2.6 },
      { radius: 116, dash: [2, 6],  width: 1.4, duration: 33, direction: 1,  offsets: [0.6, 3.6],   size: 3.0 },
      { radius: 140, dash: [3, 8],  width: 1.5, duration: 35, direction: -1, offsets: [2.2, 5.2],   size: 3.4 },
      { radius: 162, dash: [4, 9],  width: 1.6, duration: 37, direction: 1,  offsets: [1.0, 4.0],   size: 3.8 },
      { radius: 180, dash: [6, 12], width: 1.7, duration: 39, direction: -1, offsets: [2.8, 5.6],   size: 4.2 },
      { radius: 194, dash: [8, 14], width: 1.8, duration: 40, direction: 1,  offsets: [0.4, 3.6],   size: 4.6 }
    ];

    const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    function readPalette() {
      const dark = document.documentElement.getAttribute('data-theme') === 'noir';
      const accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#b77c89';
      return {
        ring: dark ? 'rgba(245, 236, 226, 0.16)' : 'rgba(58, 41, 38, 0.11)',
        star: accent,
        glow: accent
      };
    }

    let palette = readPalette();
    let frameId = null;

    function draw(now) {
      const seconds = now / 1000;
      ctx.clearRect(0, 0, SIZE, SIZE);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      tracks.forEach(function (track) {
        ctx.beginPath();
        ctx.arc(CENTER, CENTER, track.radius, 0, Math.PI * 2);
        ctx.strokeStyle = palette.ring;
        ctx.lineWidth = track.width;
        ctx.setLineDash(track.dash);
        ctx.lineDashOffset = 0;
        ctx.stroke();
      });
      ctx.setLineDash([]);

      tracks.forEach(function (track) {
        track.offsets.forEach(function (offset) {
          const angle = offset + track.direction * (seconds / track.duration) * Math.PI * 2;
          const x = CENTER + Math.cos(angle) * track.radius;
          const y = CENTER + Math.sin(angle) * track.radius;
          ctx.beginPath();
          ctx.arc(x, y, track.size, 0, Math.PI * 2);
          ctx.fillStyle = palette.star;
          ctx.shadowColor = palette.glow;
          ctx.shadowBlur = 7;
          ctx.fill();
          ctx.shadowBlur = 0;
        });
      });

      if (!reduceMotion) frameId = requestAnimationFrame(draw);
    }

    const themeObserver = new MutationObserver(function () {
      palette = readPalette();
      if (reduceMotion) draw(performance.now());
    });
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

    if (frameId) cancelAnimationFrame(frameId);
    frameId = requestAnimationFrame(draw);
  }

  function updateTopbar() {
    const meta = VIEW_META[AppState.currentView] || VIEW_META.today;
    $('#top-title').textContent = meta.title;
    $('#top-kicker').textContent = meta.kicker;
    $('#top-sub').textContent = meta.sub;
    const now = new Date();
    const dateLine = now.getFullYear() + '.' + pad(now.getMonth() + 1) + '.' + pad(now.getDate()) + ' · 周' + WEEK_CN[now.getDay()];
    $('#top-date').textContent = dateLine;
    $('#mobile-date').textContent = dateLine;
  }

  function updateClock() {
    const now = new Date();
    updateTopbar();
    const mobile = $('#mobile-date');
    if (mobile) mobile.textContent = now.getFullYear() + '.' + pad(now.getMonth() + 1) + '.' + pad(now.getDate()) + ' · 周' + WEEK_CN[now.getDay()] + ' · ' + pad(now.getHours()) + ':' + pad(now.getMinutes());
  }

  /* ==========================================================================
     08. 全局搜索
     ========================================================================== */
  function positionSearchDropdown() {
    const box = $('#search-results');
    if (!box) return;
    if (window.innerWidth <= 960) {
      const wrap = $('#global-search-wrap');
      if (!wrap) return;
      const rect = wrap.getBoundingClientRect();
      const width = Math.min(540, window.innerWidth - 24);
      const desiredLeft = clamp(rect.left + rect.width / 2 - width / 2, 12, window.innerWidth - 12 - width);
      box.style.position = 'absolute';
      box.style.top = 'calc(100% + 8px)';
      box.style.left = (desiredLeft - rect.left) + 'px';
      box.style.right = 'auto';
      box.style.width = width + 'px';
    } else {
      box.style.removeProperty('position');
      box.style.removeProperty('left');
      box.style.removeProperty('right');
      box.style.removeProperty('width');
      box.style.removeProperty('top');
    }
  }

  const Search = {
    visible: [],
    active: -1,
    query: '',
    items: [],
    build: function () {
      const items = [];
      const push = function (obj) { items.push(obj); };

      push({ group: '栏目', type: 'view', title: '今日', sub: 'TODAY · 首页汇总与日历', view: 'today', target: 'view-today', icon: 'flower' });
      push({ group: '栏目', type: 'view', title: '计划', sub: 'PLAN · 分类任务与统计', view: 'plan', target: 'view-plan', icon: 'check' });
      push({ group: '栏目', type: 'view', title: '灵感板', sub: 'MOODBOARD · 三套拼贴画布', view: 'mood', target: 'view-mood', icon: 'spark' });
      push({ group: '栏目', type: 'view', title: '集萃室', sub: 'LIBRARY · 站点 / 色卡 / 提示词', view: 'library', target: 'view-library', icon: 'grid' });
      push({ group: '栏目', type: 'view', title: '风向', sub: 'TRENDS · 年度色与风格档案', view: 'trends', target: 'view-trends', icon: 'wind' });
      push({ group: '栏目', type: 'view', title: '画室', sub: 'STUDIO · 手绘涂鸦板', view: 'studio', target: 'view-studio', icon: 'pen' });
      push({ group: '栏目', type: 'view', title: '房间', sub: 'ROOM · 便签 / 插画 / 白噪音', view: 'room', target: 'view-room', icon: 'moon' });
      push({ group: '栏目', type: 'view', title: '角色', sub: 'ROLE ENGINE · 虚拟角色行为与语料库', view: 'role', target: 'view-role', icon: 'user' });
      push({ group: '栏目', type: 'view', title: '心情', sub: 'MOOD LOG · 弯曲时间轴与心情日历', view: 'moodlog', target: 'view-moodlog', icon: 'heart' });

      push({ group: '模块', type: 'module', title: '首页汇总', sub: '今日任务 · 近期便签 · 今日心情', view: 'today', target: 'module-today-summary', icon: 'flower' });
      push({ group: '模块', type: 'module', title: '日历', sub: '月 / 周视图 · 节假日 · 日程提醒', view: 'today', target: 'module-calendar', icon: 'calendar' });
      push({ group: '模块', type: 'module', title: '分类任务清单', sub: '分类 · 子任务 · 优先级 · 截止日期', view: 'plan', target: 'module-plan-board', icon: 'check' });
      push({ group: '模块', type: 'module', title: '剩余量统计', sub: '待办 · 已完成 · 完成进度', view: 'plan', target: 'module-plan-stats', icon: 'wind' });
      push({ group: '模块', type: 'module', title: '三套独立拼贴画布', sub: 'Mood 01 / 02 / 03 · 横向切换', view: 'mood', target: 'module-moodboard', icon: 'spark' });
      push({ group: '模块', type: 'module', title: '贴图记录', sub: '上传 / 粘贴 / 素材库 · 拖动缩放旋转', view: 'mood', target: 'module-moodboard', icon: 'image' });
      push({ group: '模块', type: 'module', title: '导出成图', sub: '当前拼贴画布导出 PNG', view: 'mood', target: 'module-moodboard', icon: 'download' });
      push({ group: '模块', type: 'module', title: '网站导航库', sub: '72 条设计师工作流站点', view: 'library', tab: 'sites', target: 'module-library', icon: 'grid' });
      push({ group: '模块', type: 'module', title: '风格色卡库', sub: '36 套配色 · 点击色值复制', view: 'library', tab: 'palettes', target: 'module-library', icon: 'spark' });
      push({ group: '模块', type: 'module', title: 'AI 提示词库', sub: '分类提示词 · 一键复制', view: 'library', tab: 'prompts', target: 'module-library', icon: 'pen' });
      push({ group: '模块', type: 'module', title: '年度色', sub: '年度流行色情报', view: 'trends', target: 'module-trend-color', icon: 'wind' });
      push({ group: '模块', type: 'module', title: '风格档案', sub: '八份风格档案卡片', view: 'trends', target: 'module-trend-styles', icon: 'grid' });
      push({ group: '模块', type: 'module', title: '手绘涂鸦板', sub: '画笔 · 橡皮 · 清空 · 导出', view: 'studio', target: 'module-studio', icon: 'pen' });
      push({ group: '模块', type: 'module', title: '便利贴', sub: '随机纸色 · 随机散落 · 形状自适应', view: 'room', target: 'module-room-notes', icon: 'spark' });
      push({ group: '模块', type: 'module', title: '氛围插画', sub: '四张 GIF 动图', view: 'room', target: 'module-room-scenes', icon: 'image' });
      push({ group: '模块', type: 'module', title: '环境音 / 歌单', sub: '本地合成白噪音 · 无外链', view: 'room', target: 'module-room-audio', icon: 'volume' });
      push({ group: '模块', type: 'module', title: '角色设置', sub: '角色列表 · 语料库 · 概率与冷却', view: 'role', target: 'module-role-settings', icon: 'user' });
      push({ group: '模块', type: 'module', title: '角色行为引擎', sub: '概率掷骰 · 自动完成 · 离线补偿', view: 'role', target: 'module-role-engine', icon: 'spark' });
      push({ group: '模块', type: 'module', title: '心情时间轴', sub: '弯曲 SVG 时间轴 · 按日期回看心情', view: 'moodlog', target: 'module-moodlog-timeline', icon: 'heart' });
      push({ group: '模块', type: 'module', title: '心情日历', sub: '点击日期切换历史心情记录', view: 'moodlog', target: 'module-moodlog-calendar', icon: 'calendar' });
      push({ group: '模块', type: 'module', title: '今日心情卡片', sub: '快速记录 Emoji + 留言', view: 'today', target: 'module-mood-summary', icon: 'heart' });

      const taskData = Store.read(KEYS.tasks, { categories: [], tasks: [] });
      const categories = taskData.categories || [];
      const catName = function (id) {
        const c = categories.find(function (x) { return x.id === id; });
        return c ? c.name : '未分类';
      };
      (taskData.tasks || []).forEach(function (task) {
        const pr = priorityOf(task.priority);
        push({
          group: '任务',
          type: 'task',
          title: task.title,
          sub: catName(task.categoryId) + ' · ' + pr.label + '优先级' + (task.dueDate ? ' · ' + formatDue(task.dueDate, task.done).text : ''),
          view: 'plan',
          target: 'task-' + task.id,
          keywords: [catName(task.categoryId), pr.label, task.dueDate || '', task.done ? '已完成' : '待办', task.authorName || ''].join(' '),
          icon: 'check'
        });
      });

      const events = Store.read(KEYS.events, []);
      events.forEach(function (ev) {
        push({
          group: '日程',
          type: 'event',
          title: ev.title,
          sub: ev.date + ' ' + (ev.time || '全天') + (ev.note ? ' · ' + ev.note : ''),
          view: 'today',
          target: 'agenda-' + ev.id,
          eventDate: ev.date,
          keywords: [ev.note || '', ev.date, ev.time || ''].join(' '),
          icon: 'calendar'
        });
      });

      const notes = Store.read(KEYS.notes, []);
      notes.forEach(function (note) {
        push({
          group: '便签',
          type: 'note',
          title: note.text,
          sub: '房间 · 便签墙',
          view: 'room',
          target: 'note-' + note.id,
          keywords: [note.text, note.authorName || '', note.chat || ''].join(' '),
          icon: 'spark'
        });
      });

      const moods = Store.read(KEYS.moods, {});
      Object.keys(moods).forEach(function (dateKeyValue) {
        (moods[dateKeyValue] || []).forEach(function (entry) {
          push({
            group: '心情',
            type: 'mood',
            title: entry.emoji + ' ' + (entry.text || '无留言'),
            sub: dateKeyValue + ' ' + entry.time,
            view: 'moodlog',
            target: 'mood-entry-' + entry.id,
            moodDate: dateKeyValue,
            authorId: entry.authorId || '',
            authorName: entry.authorName || '',
            keywords: [dateKeyValue, entry.time, entry.emoji, entry.text || '', entry.chat || '', entry.authorName || ''].join(' '),
            icon: 'heart'
          });
        });
      });

      const sites = Store.read(KEYS.sites, []);
      sites.forEach(function (site) {
        push({
          group: '网站导航',
          type: 'site',
          title: site.name,
          sub: site.category + ' · ' + site.description,
          view: 'library',
          tab: 'sites',
          target: 'site-' + site.id,
          keywords: [site.category, site.description, site.url].join(' '),
          icon: 'external'
        });
      });

      const palettes = Store.read(KEYS.palettes, []);
      palettes.forEach(function (pal) {
        push({
          group: '风格色卡',
          type: 'palette',
          title: pal.name,
          sub: pal.category + ' · ' + (pal.colors || []).join(' '),
          view: 'library',
          tab: 'palettes',
          target: 'palette-' + pal.id,
          keywords: [pal.category].concat(pal.colors || []).join(' '),
          icon: 'spark'
        });
      });

      const prompts = Store.read(KEYS.prompts, []);
      prompts.forEach(function (prompt) {
        push({
          group: 'AI 提示词',
          type: 'prompt',
          title: prompt.title,
          sub: prompt.category + ' · ' + prompt.prompt,
          view: 'library',
          tab: 'prompts',
          target: 'prompt-' + prompt.id,
          keywords: [prompt.category, prompt.prompt].concat(prompt.tags || []).join(' '),
          icon: 'pen'
        });
      });

      const cache = Store.read(KEYS.trend, D.TREND_SEED);
      (cache.profiles || []).forEach(function (profile) {
        push({
          group: '风格档案',
          type: 'style',
          title: profile.name + ' · ' + profile.cnName,
          sub: profile.tagline,
          view: 'trends',
          target: 'style-' + profile.id,
          keywords: (profile.keywords || []).join(' '),
          icon: 'grid'
        });
      });
      if (cache.colorOfYear) {
        push({
          group: '年度色',
          type: 'color',
          title: cache.colorOfYear.name + ' · ' + cache.colorOfYear.cnName,
          sub: cache.colorOfYear.hex + ' · ' + (cache.colorOfYear.pantone || ''),
          view: 'trends',
          target: 'module-trend-color',
          keywords: [cache.colorOfYear.name, cache.colorOfYear.cnName, cache.colorOfYear.hex].join(' '),
          icon: 'spark'
        });
      }

      this.items = items;
    },
    search: function (query) {
      const q = normalizeText(query);
      if (!q) return [];
      if (!this.items.length) this.build();
      const scored = [];
      this.items.forEach(function (item) {
        const hay = normalizeText([item.title, item.sub, item.keywords].join(' '));
        if (!hay.includes(q)) return;
        let score = 0;
        if (normalizeText(item.title) === q) score += 100;
        else if (normalizeText(item.title).startsWith(q)) score += 60;
        else if (normalizeText(item.title).includes(q)) score += 30;
        if (normalizeText(item.sub || '').includes(q)) score += 12;
        score += Math.max(0, 20 - (item.title || '').length / 4);
        scored.push({ item: item, score: score });
      });
      scored.sort(function (a, b) {
        if (b.score !== a.score) return b.score - a.score;
        return String(a.item.title).localeCompare(String(b.item.title), 'zh-Hans-CN');
      });
      return scored.slice(0, 40).map(function (x) { return x.item; });
    },
    render: function (results, query) {
      const box = $('#search-results');
      if (!box) return;
      this.active = -1;
      if (!query) {
        box.hidden = true;
        $('#global-search').setAttribute('aria-expanded', 'false');
        return;
      }
      if (!results.length) {
        this.visible = [];
        box.innerHTML = '<div class="search-empty"><strong>没有找到</strong>没有匹配「' + escapeHTML(query) + '」的内容。<div class="search-tips">' +
          ['任务', '便签', '日历', '色卡'].map(function (tip) { return '<button class="search-tip" type="button" data-search-tip="' + escapeHTML(tip) + '">' + escapeHTML(tip) + '</button>'; }).join('') +
          '</div></div>';
        positionSearchDropdown();
        box.hidden = false;
        $('#global-search').setAttribute('aria-expanded', 'true');
        return;
      }
      const groups = {};
      results.forEach(function (item) {
        if (!groups[item.group]) groups[item.group] = [];
        groups[item.group].push(item);
      });
      let index = 0;
      const ordered = [];
      const html = Object.keys(groups).map(function (group) {
        return '<div class="search-group"><div class="search-group-label">' + escapeHTML(group) + '</div>' +
          groups[group].map(function (item) {
            const i = index;
            index += 1;
            ordered.push(item);
            return '<button class="search-result" type="button" role="option" data-search-index="' + i + '">' +
              '<span class="search-result-mark">' + ic(item.icon || 'spark') + '</span>' +
              '<span class="search-result-body"><span class="search-result-title">' + escapeHTML(item.title) + '</span>' +
              '<span class="search-result-sub">' + escapeHTML(item.sub || '') + '</span></span>' +
              '</button>';
          }).join('') + '</div>';
      }).join('');
      this.visible = ordered;
      box.innerHTML = html;
      positionSearchDropdown();
      box.hidden = false;
      $('#global-search').setAttribute('aria-expanded', 'true');
    },
    close: function () {
      const box = $('#search-results');
      if (box) box.hidden = true;
      const input = $('#global-search');
      if (input) input.setAttribute('aria-expanded', 'false');
      AppState.searchOpen = false;
      this.active = -1;
    },
    move: function (delta) {
      if (!this.visible.length) return;
      const nodes = $$('#search-results .search-result');
      if (!nodes.length) return;
      this.active = (this.active + delta + nodes.length) % nodes.length;
      nodes.forEach(function (node, i) {
        node.classList.toggle('is-kbd', i === this.active);
      }, this);
      nodes[this.active].scrollIntoView({ block: 'nearest' });
    },
    choose: function (index) {
      const item = this.visible[index];
      if (!item) return;
      applySearchResult(item);
    }
  };

  function applySearchResult(item) {
    if (item.type === 'task') {
      planState.categoryId = 'all';
      planState.expanded.clear();
    }
    if (item.type === 'event') {
      todayState.selectedDate = item.eventDate;
      todayState.cursorDate = item.eventDate;
      todayState.mode = 'month';
    }
    if (item.type === 'mood') {
      moodlogState.selectedDate = item.moodDate;
      moodlogState.cursorDate = item.moodDate;
      moodlogState.filter = item.authorId || 'all';
    }
    if (item.type === 'site' || item.type === 'palette' || item.type === 'prompt') {
      libraryState.tab = item.tab;
      libraryState.category = 'all';
      libraryState.query = '';
    } else if (item.type === 'module' && item.tab) {
      libraryState.tab = item.tab;
      libraryState.category = 'all';
      libraryState.query = '';
    }
    Search.close();
    const input = $('#global-search');
    if (input) {
      input.value = '';
      if (document.activeElement === input) input.blur();
    }
    Search.query = '';
    navigate(item.view);
    if (item.target) {
      setTimeout(function () { highlightTarget(item.target); }, 90);
    }
  }

  function highlightTarget(id) {
    const el = document.getElementById(id);
    if (!el) {
      setTimeout(function () {
        const retry = document.getElementById(id);
        if (retry) highlightTarget(id);
      }, 180);
      return;
    }
    try { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (err) { el.scrollIntoView(); }
    el.classList.remove('is-target');
    void el.offsetWidth;
    el.classList.add('is-target');
    setTimeout(function () { el.classList.remove('is-target'); }, 1800);
  }

  /* ==========================================================================
     09. 路由
     ========================================================================== */
  function navigate(viewId, options) {
    const opts = options || {};
    if (!VIEW_META[viewId]) return;
    if (noteDetailState.open) closeNoteDetail();
    if (viewId === 'role' && AppState.currentView !== 'role') roleUIState.draft = null;
    if (viewId !== 'mood' && isMoodFullscreen()) setMoodFullscreen(false);
    AppState.currentView = viewId;
    $$('.view').forEach(function (view) {
      view.classList.toggle('is-active', view.id === 'view-' + viewId);
    });
    $$('.nav-item').forEach(function (item) {
      const on = item.getAttribute('data-nav') === viewId;
      item.classList.toggle('is-active', on);
      if (on) item.setAttribute('aria-current', 'page');
      else item.removeAttribute('aria-current');
    });
    updateTopbar();
    renderCurrentView();
    const scroll = $('#view-scroll');
    if (scroll && !opts.keepScroll) scroll.scrollTop = 0;
    Search.close();
    const searchInput = $('#global-search');
    if (searchInput && document.activeElement === searchInput) searchInput.blur();
    const tools = $('.topbar-tools');
    if (tools) tools.classList.remove('is-open');
    if (window.innerWidth <= 960) {
      const w = $('#workspace');
      if (w) window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  function renderCurrentView() {
    switch (AppState.currentView) {
      case 'today': renderToday(); break;
      case 'plan': renderPlan(); break;
      case 'mood': renderMoodboard(); break;
      case 'library': renderLibrary(); break;
      case 'trends': renderTrends(); break;
      case 'studio': renderStudio(); break;
      case 'room': renderRoom(); break;
      case 'role': renderRole(); break;
      case 'moodlog': renderMoodlog(); break;
      default: renderToday();
    }
  }

  /* ==========================================================================
     10. 今日 + 日历 + 提醒
     ========================================================================== */
  function getTodayTasks(taskData) {
    const today = todayKey();
    const list = (taskData.tasks || []).filter(function (task) {
      if (!task.dueDate) return false;
      if (task.dueDate === today) return true;
      return !task.done && task.dueDate < today;
    });
    return list.sort(function (a, b) {
      if (a.done !== b.done) return a.done ? 1 : -1;
      const pa = priorityOf(a.priority).weight;
      const pb = priorityOf(b.priority).weight;
      if (pa !== pb) return pa - pb;
      return String(a.dueDate).localeCompare(String(b.dueDate));
    });
  }

  function getTodayEvents(events) {
    const today = todayKey();
    return events.filter(function (ev) { return ev.date === today; }).sort(function (a, b) {
      return String(a.time || '99:99').localeCompare(String(b.time || '99:99'));
    });
  }

  function getMoodsStore() {
    const store = Store.read(KEYS.moods, {});
    const result = store && typeof store === 'object' && !Array.isArray(store) ? store : {};
    let changed = false;
    Object.keys(result).forEach(function (dateKeyValue) {
      const list = Array.isArray(result[dateKeyValue]) ? result[dateKeyValue] : [];
      result[dateKeyValue] = list.filter(function (entry) { return entry && typeof entry === 'object'; });
      result[dateKeyValue].forEach(function (entry) {
        if (!entry.id) {
          entry.id = uid('mood');
          changed = true;
        }
        if (!entry.time) entry.time = '00:00';
        if (!entry.emoji) entry.emoji = MOOD_EMOJIS[0];
        if (typeof entry.text !== 'string') entry.text = '';
      });
    });
    if (changed) Store.write(KEYS.moods, result, { silent: true });
    return result;
  }

  function moodEntriesFor(key, allMoods) {
    const store = allMoods || getMoodsStore();
    const list = Array.isArray(store[key]) ? store[key].slice() : [];
    return list.sort(function (a, b) {
      return String(a.time || '').localeCompare(String(b.time || '')) ||
        String(a.createdAt || '').localeCompare(String(b.createdAt || ''));
    });
  }

  function nowTimeHM() {
    const d = new Date();
    return pad(d.getHours()) + ':' + pad(d.getMinutes());
  }

  function saveMoodRecord(date, emoji, text) {
    const store = getMoodsStore();
    const list = Array.isArray(store[date]) ? store[date] : [];
    const record = {
      id: uid('mood'),
      time: nowTimeHM(),
      emoji: emoji || MOOD_EMOJIS[0],
      text: String(text || '').trim().slice(0, 100),
      createdAt: nowISO()
    };
    list.push(record);
    store[date] = list;
    Store.write(KEYS.moods, store);
    return record;
  }

  function moodEmojiButtons(selected, actionName) {
    return MOOD_EMOJIS.map(function (emoji) {
      return '<button class="mood-emoji' + (emoji === selected ? ' is-active' : '') + '" type="button" data-action="' + actionName + '" data-emoji="' + escapeHTML(emoji) + '" aria-label="选择心情 ' + escapeHTML(emoji) + '" aria-pressed="' + (emoji === selected ? 'true' : 'false') + '">' + emoji + '</button>';
    }).join('');
  }

  function renderToday() {
    const view = $('#view-today');
    if (!view) return;
    const taskData = Store.read(KEYS.tasks, { categories: [], tasks: [] });
    const events = Store.read(KEYS.events, []);
    const notes = Store.read(KEYS.notes, []).slice().sort(function (a, b) {
      return String(b.updatedAt || '').localeCompare(String(a.updatedAt || ''));
    });
    const todayTasks = getTodayTasks(taskData);
    const todayEvents = getTodayEvents(events);
    const doneCount = todayTasks.filter(function (t) { return t.done; }).length;
    const quote = APP.quotes[Math.floor((new Date().getTime() / 86400000)) % APP.quotes.length];

    const noteCards = notes.slice(0, 2).map(function (note) {
      const c = noteColorOf(note.color);
      const author = roleTagHTML(note.authorName, note.authorId, 'note-mini-author');
      const chat = note.chat ? '<em class="note-mini-chat">“' + escapeHTML(note.chat) + '”</em>' : '';
      return '<button class="note-mini" type="button" data-action="note-detail" data-note-id="' + escapeHTML(note.id) + '" style="background:' + c.paper + ';color:' + c.ink + '" aria-label="查看便签：' + escapeHTML(note.text) + '">' +
        (author ? '<span class="note-mini-top">' + author + '</span>' : '') +
        '<span class="note-mini-text">' + escapeHTML(note.text) + '</span>' + chat + '<i></i></button>';
    }).join('');

    const moods = getMoodsStore();
    const todayMoodEntries = moodEntriesFor(todayKey(), moods);
    const latestMood = todayMoodEntries.length ? todayMoodEntries[todayMoodEntries.length - 1] : null;
    const moodBody = latestMood
      ? '<div class="mood-summary-main">' +
          '<span class="mood-summary-emoji" role="img" aria-label="' + escapeHTML(latestMood.emoji) + '"><span class="mood-emoji-float">' + escapeHTML(latestMood.emoji) + '</span></span>' +
          '<div class="mood-summary-copy">' +
          (latestMood.text ? '<p>' + escapeHTML(latestMood.text) + '</p>' : '') +
          '<span class="mood-summary-time">' + escapeHTML(latestMood.time) + ' · 今日第 ' + todayMoodEntries.length + ' 条</span>' +
          (latestMood.authorName ? '<span class="mood-summary-author">' + roleTagHTML(latestMood.authorName, latestMood.authorId) + '</span>' : '') +
          (latestMood.chat ? '<small class="mood-summary-chat">“' + escapeHTML(latestMood.chat) + '”</small>' : '') +
          '</div>' +
        '</div>'
      : '<div class="mood-summary-empty"><span class="mood-ghost" aria-hidden="true"><span class="mood-emoji-float">🫥</span></span><p>无心情贴纸</p><small>点右上角 +，给今天留一个表情。</small></div>';

    view.innerHTML =
      '<div class="today-hero">' +
        '<div class="today-hero-copy">' +
          '<p class="today-eyebrow">' + escapeHTML(MONTH_EN[new Date().getMonth()] + ' · ' + pad(new Date().getDate()) + ' · ' + WEEK_EN[new Date().getDay()]) + '</p>' +
          '<h2 class="today-line">' + escapeHTML(greeting()) + '，' + escapeHTML(APP.owner) + '。</h2>' +
          '<p class="today-quote">' + escapeHTML(quote) + '</p>' +
        '</div>' +
        '<div class="today-hero-side">' +
          '<div class="today-stat"><b>' + (todayTasks.length - doneCount) + '</b><span>TO DO</span></div>' +
          '<div class="today-stat"><b>' + todayEvents.length + '</b><span>SCHEDULE</span></div>' +
        '</div>' +
      '</div>' +

      '<div class="home-grid" id="module-today-summary">' +
        '<article class="card summary-card">' +
          '<div class="card-head"><div class="card-head-left"><p class="card-eyebrow">TODAY · 今日待办</p><h3 class="card-title">今天要完成的事</h3></div><span class="summary-count">' + doneCount + ' / ' + todayTasks.length + '</span></div>' +
          (todayTasks.length ? '<div class="mini-task-list">' + todayTasks.slice(0, 4).map(function (task) {
            const due = formatDue(task.dueDate, task.done);
            return '<div class="mini-task">' +
              '<input class="checkbox" type="checkbox" ' + (task.done ? 'checked' : '') + ' data-action="toggle-task" data-task-id="' + escapeHTML(task.id) + '" aria-label="完成 ' + escapeHTML(task.title) + '">' +
              '<span class="mini-task-title' + (task.done ? ' is-done' : '') + '">' + escapeHTML(task.title) + '</span>' +
              '<span class="mini-task-due ' + due.cls + '">' + escapeHTML(due.text) + '</span>' +
              sourceLabelHTML(task.authorName, task.authorId, 'mini-task-source') +
              '</div>';
          }).join('') + '</div>' : emptyState('今天还没有任务', '从计划页添加，或先给今天留一点空白。', '去计划页', 'nav-plan')) +
          '<div class="summary-more"><span class="summary-more-text">' + (todayTasks.length > 4 ? '还有 ' + (todayTasks.length - 4) + ' 项 · ' : '') + '数据与计划页实时同源</span><button class="text-btn" type="button" data-nav="plan">去计划 ' + ic('arrow-right') + '</button></div>' +
        '</article>' +

        '<article class="card summary-card">' +
          '<div class="card-head"><div class="card-head-left"><p class="card-eyebrow">ROOM · 近期便签</p><h3 class="card-title">贴在墙上的话</h3></div><span class="summary-count">' + notes.length + '</span></div>' +
          (noteCards ? '<div class="note-preview-grid">' + noteCards + '</div>' : emptyState('便签墙还是空的', '写一句此刻想记住的话，贴到房间里。', '去写一张', 'nav-room')) +
          '<div class="summary-more"><span class="summary-more-text">最近更新</span><button class="text-btn" type="button" data-nav="room">去房间 ' + ic('arrow-right') + '</button></div>' +
        '</article>' +

        '<article class="card summary-card mood-summary-card" id="module-mood-summary">' +
          '<div class="card-head"><div class="card-head-left"><p class="card-eyebrow">MOOD · 今日心情</p><h3 class="card-title">此刻的心情</h3></div>' +
            '<div class="card-head-actions"><button class="icon-btn mood-plus" type="button" data-action="mood-quick-open" aria-label="记录此刻心情" title="记录此刻心情">' + ic('plus') + '</button></div></div>' +
          '<div class="mood-summary-body">' + moodBody + '</div>' +
          '<div class="summary-more"><span class="summary-more-text">' + (todayMoodEntries.length ? '今天已经记录 ' + todayMoodEntries.length + ' 次' : '心情树还空着') + '</span><button class="text-btn" type="button" data-nav="moodlog">查看全部 ' + ic('arrow-right') + '</button></div>' +
          '<div class="mood-quick-panel" id="mood-quick-panel" hidden>' +
            '<div class="mood-quick-head"><span>记录此刻</span><button class="mood-quick-close" type="button" data-action="mood-quick-close" aria-label="关闭快速记录">×</button></div>' +
            '<div class="mood-emoji-row">' + moodEmojiButtons(moodlogState.quickEmoji, 'mood-quick-emoji') + '</div>' +
            '<textarea class="mood-quick-text" id="mood-quick-text" maxlength="100" rows="3" placeholder="此刻想留下的一句话…（100 字以内）" aria-label="心情留言"></textarea>' +
            '<div class="mood-quick-foot"><span class="mood-quick-count" id="mood-quick-count">0 / 100</span><button class="btn btn-sm btn-accent" type="button" data-action="mood-quick-save">保存心情</button></div>' +
          '</div>' +
        '</article>' +
      '</div>' +

      calendarHTML();

    initTodayCardHover();
    initTodayMoodQuick();
    initMoodEmojiHover();
  }

  function initMoodEmojiHover() {
    const emoji = $('.mood-summary-card .mood-summary-emoji');
    if (!emoji || !hasGSAP() || prefersReducedMotion()) return;
    const baseShadow = getComputedStyle(emoji).boxShadow;
    emoji.addEventListener('mouseenter', function () {
      window.gsap.to(emoji, {
        scale: 1.1,
        boxShadow: '0 12px 26px rgba(84, 48, 47, 0.2)',
        duration: 0.34,
        ease: 'back.out(1.35)',
        overwrite: true
      });
    });
    emoji.addEventListener('mouseleave', function () {
      window.gsap.to(emoji, {
        scale: 1,
        boxShadow: baseShadow,
        duration: 0.3,
        ease: 'power2.out',
        overwrite: true,
        onComplete: function () { window.gsap.set(emoji, { clearProps: 'transform' }); }
      });
    });
  }

  function initTodayMoodQuick() {
    const panel = $('#mood-quick-panel');
    const textarea = $('#mood-quick-text');
    if (!textarea) return;
    const count = $('#mood-quick-count');
    textarea.addEventListener('input', function () {
      if (count) count.textContent = textarea.value.length + ' / 100';
    });
    if (panel) panel.hidden = true;
  }

  function openMoodQuickPanel() {
    const panel = $('#mood-quick-panel');
    if (!panel) return;
    panel.hidden = false;
    const emoji = moodlogState.quickEmoji;
    $$('#mood-quick-panel .mood-emoji').forEach(function (btn) {
      const on = btn.getAttribute('data-emoji') === emoji;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    if (hasGSAP() && !prefersReducedMotion()) {
      window.gsap.fromTo(panel, { opacity: 0, y: 6, scale: 0.985 }, { opacity: 1, y: 0, scale: 1, duration: 0.3, ease: 'power2.out' });
    }
    setTimeout(function () {
      const input = $('#mood-quick-text');
      if (input) input.focus();
    }, 60);
  }

  function closeMoodQuickPanel() {
    const panel = $('#mood-quick-panel');
    if (!panel) return;
    if (hasGSAP() && !prefersReducedMotion()) {
      window.gsap.to(panel, {
        opacity: 0,
        y: 5,
        duration: 0.2,
        ease: 'power2.in',
        onComplete: function () { panel.hidden = true; panel.style.opacity = ''; panel.style.transform = ''; }
      });
    } else {
      panel.hidden = true;
    }
  }

  function saveQuickMood() {
    const textarea = $('#mood-quick-text');
    const text = textarea ? textarea.value.trim() : '';
    const date = todayKey();
    saveMoodRecord(date, moodlogState.quickEmoji, text);
    moodlogState.selectedDate = date;
    moodlogState.cursorDate = date;
    moodlogState.filter = 'all';
    if (AppState.currentView === 'today') renderToday();
    toast('心情已记录', 'ok', 2000);
  }

  function initTodayCardHover() {
    const grid = $('#module-today-summary');
    if (!grid) return;
    const cards = $$('.summary-card', grid);
    if (cards.length < 2) return;
    const canAnimate = hasGSAP() && !prefersReducedMotion();

    function reset() {
      if (canAnimate) {
        window.gsap.killTweensOf(cards);
        window.gsap.to(cards, {
          scale: 1,
          y: 0,
          opacity: 1,
          duration: 0.3,
          ease: 'power2.out',
          overwrite: true,
          onComplete: function () {
            cards.forEach(function (card) {
              card.style.zIndex = '';
              window.gsap.set(card, { clearProps: 'transform' });
            });
          }
        });
      }
      cards.forEach(function (card) {
        card.classList.remove('is-hovered', 'is-dimmed');
        card.style.zIndex = '';
      });
    }

    cards.forEach(function (card) {
      card.addEventListener('mouseenter', function () {
        if (canAnimate) {
          window.gsap.killTweensOf(cards);
          cards.forEach(function (item) {
            const active = item === card;
            item.style.zIndex = active ? '3' : '1';
            window.gsap.to(item, {
              scale: active ? 1.03 : 0.97,
              y: active ? -8 : 0,
              opacity: active ? 1 : 0.7,
              duration: 0.34,
              ease: 'power3.out',
              overwrite: true
            });
          });
        } else {
          cards.forEach(function (item) {
            item.classList.toggle('is-hovered', item === card);
            item.classList.toggle('is-dimmed', item !== card);
          });
        }
      });
    });

    grid.addEventListener('mouseleave', reset);
    grid.addEventListener('pointerleave', reset);
  }

  function calendarHTML() {
    const selected = parseDateKey(todayState.selectedDate);
    const cursor = parseDateKey(todayState.cursorDate);
    const month = cursor.getMonth();
    const year = cursor.getFullYear();
    const selectedKey = dateKey(selected);
    const holiday = HOLIDAYS[selectedKey] || '';
    const events = Store.read(KEYS.events, []);
    const dayEvents = events.filter(function (ev) { return ev.date === selectedKey; }).sort(function (a, b) {
      return String(a.time || '99:99').localeCompare(String(b.time || '99:99'));
    });
    const s = settings();
    const permission = ('Notification' in window) ? window.Notification.permission : 'unsupported';
    const notificationsOn = s.notificationsEnabled && permission === 'granted';

    let grid = '';
    if (todayState.mode === 'month') {
      grid = monthGridHTML(year, month, selectedKey, events);
    } else {
      grid = weekGridHTML(cursor, selectedKey, events);
    }

    const agenda = dayEvents.length ? dayEvents.map(function (ev) {
      return '<button class="agenda-item" id="agenda-' + escapeHTML(ev.id) + '" type="button" data-action="edit-event" data-event-id="' + escapeHTML(ev.id) + '">' +
        '<span class="agenda-time">' + escapeHTML(ev.time || '全天') + '</span>' +
        '<span class="agenda-body"><span class="agenda-title">' + escapeHTML(ev.title) + '</span>' +
        (ev.note ? '<span class="agenda-note">' + escapeHTML(ev.note) + '</span>' : '') + '</span>' +
        (ev.reminderMinutes != null ? '<span class="agenda-bell" title="已设提醒">' + ic('bell') + '</span>' : '') +
        '</button>';
    }).join('') : '<div class="agenda-empty">这一天还没有安排，留白也很好。</div>';

    return '<article class="card calendar-card" id="module-calendar">' +
      '<div class="cal-head">' +
        '<div class="cal-head-left"><h2 class="cal-month-title">' + escapeHTML(MONTH_EN[month]) + ' ' + year + '</h2><span class="cal-month-en">' + escapeHTML(MONTH_CN[month]) + '</span></div>' +
        '<div class="cal-head-actions">' +
          '<div class="segmented" role="group" aria-label="日历视图">' +
            '<button type="button" class="' + (todayState.mode === 'month' ? 'is-active' : '') + '" data-action="set-cal-mode" data-mode="month">月</button>' +
            '<button type="button" class="' + (todayState.mode === 'week' ? 'is-active' : '') + '" data-action="set-cal-mode" data-mode="week">周</button>' +
          '</div>' +
          '<button class="cal-nav-btn" type="button" data-action="calendar-prev" aria-label="上一页">' + '<svg viewBox="0 0 24 24"><path d="M14.7 5.6L8.3 12l6.4 6.4"/></svg>' + '</button>' +
          '<button class="cal-nav-btn" type="button" data-action="calendar-today" aria-label="回到今天"><span style="font-family:var(--mono);font-size:7px;letter-spacing:.05em">今天</span></button>' +
          '<button class="cal-nav-btn" type="button" data-action="calendar-next" aria-label="下一页">' + '<svg viewBox="0 0 24 24"><path d="M9.3 5.6L15.7 12l-6.4 6.4"/></svg>' + '</button>' +
          '<button class="icon-btn' + (notificationsOn ? ' is-on' : '') + '" type="button" data-action="toggle-notifications" title="' + (notificationsOn ? '桌面通知已开启' : '开启桌面通知') + '" aria-label="' + (notificationsOn ? '桌面通知已开启' : '开启桌面通知') + '">' + ic('bell') + '</button>' +
          '<button class="btn btn-sm" type="button" data-action="add-event">' + ic('plus') + ' 日程</button>' +
        '</div>' +
      '</div>' +
      '<div class="cal-main">' +
        '<div class="cal-today-panel">' +
          '<div><div class="cal-big-date">' + pad(selected.getDate()) + '</div><div class="cal-big-month">' + escapeHTML(MONTH_EN[selected.getMonth()]) + ' · ' + selected.getFullYear() + '</div></div>' +
          '<div class="cal-big-weekday">' + escapeHTML(formatDateCN(selectedKey)) + '</div>' +
          (holiday ? '<span class="cal-holiday-label">' + escapeHTML(holiday) + '</span>' : '') +
          '<div class="cal-legend"><span><i class="legend-dot"></i>日程</span><span><i class="legend-dot holiday"></i>节假日</span><span><i class="legend-dot today"></i>今天</span></div>' +
        '</div>' +
        '<div class="cal-grid-wrap">' + grid + '</div>' +
        '<div class="cal-agenda">' +
          '<div class="cal-agenda-head"><span class="cal-agenda-title">' + escapeHTML(formatDateCN(selectedKey)) + '</span><span class="summary-count">' + dayEvents.length + ' 项</span></div>' +
          '<div class="cal-agenda-list">' + agenda + '</div>' +
          '<div class="agenda-add"><button class="text-btn" type="button" data-action="add-event" data-date="' + selectedKey + '">+ 添加当天日程</button></div>' +
        '</div>' +
      '</div>' +
      '</article>';
  }

  function monthGridHTML(year, month, selectedKey, events) {
    const first = new Date(year, month, 1);
    const offset = (first.getDay() + 6) % 7;
    const start = new Date(year, month, 1 - offset);
    const today = todayKey();
    const cells = [];
    for (let i = 0; i < 42; i += 1) {
      const d = addDays(start, i);
      const key = dateKey(d);
      const muted = d.getMonth() !== month;
      const holiday = HOLIDAYS[key] || '';
      const dayEvents = events.filter(function (ev) { return ev.date === key; });
      const isToday = key === today;
      const selected = key === selectedKey;
      cells.push('<button type="button" class="cal-day' +
        (muted ? ' is-muted' : '') +
        (isToday ? ' is-today' : '') +
        (selected ? ' is-selected' : '') +
        (holiday ? ' is-holiday' : '') +
        '" data-action="select-date" data-date="' + key + '" aria-label="' + key + (holiday ? ' ' + holiday : '') + '">' +
        '<span class="cal-day-num">' + d.getDate() + '</span>' +
        (holiday ? '<span class="cal-day-holiday">' + escapeHTML(holiday) + '</span>' : '') +
        (dayEvents.length ? '<span class="cal-day-dots">' + dayEvents.slice(0, 3).map(function () { return '<i class="cal-dot"></i>'; }).join('') + (dayEvents.length > 3 ? '<i class="cal-dot more"></i>' : '') + '</span>' : '') +
        '</button>');
    }
    return '<div class="cal-weekdays">' + ['一', '二', '三', '四', '五', '六', '日'].map(function (d) { return '<span>' + d + '</span>'; }).join('') + '</div>' +
      '<div class="cal-grid">' + cells.join('') + '</div>';
  }

  function weekGridHTML(cursor, selectedKey, events) {
    const start = startOfWeek(cursor);
    const today = todayKey();
    const rows = [];
    for (let i = 0; i < 7; i += 1) {
      const d = addDays(start, i);
      const key = dateKey(d);
      const dayEvents = events.filter(function (ev) { return ev.date === key; }).sort(function (a, b) {
        return String(a.time || '99:99').localeCompare(String(b.time || '99:99'));
      });
      const holiday = HOLIDAYS[key] || '';
      rows.push('<button type="button" class="week-row' +
        (key === today ? ' is-today' : '') +
        (key === selectedKey ? ' is-selected' : '') +
        '" data-action="select-date" data-date="' + key + '">' +
        '<span class="week-row-date"><b>' + pad(d.getDate()) + '</b><span>' + WEEK_EN[d.getDay()] + '</span>' + (holiday ? '<em>' + escapeHTML(holiday) + '</em>' : '') + '</span>' +
        '<span class="week-row-events">' +
          (dayEvents.length ? dayEvents.map(function (ev) {
            return '<span class="week-row-event"><i>' + escapeHTML(ev.time || '全天') + '</i><b>' + escapeHTML(ev.title) + '</b>' + (ev.note ? '<em>' + escapeHTML(ev.note) + '</em>' : '') + '</span>';
          }).join('') : '<span class="week-row-empty">没有安排 · 留白也很好</span>') +
        '</span>' +
        '</button>');
    }
    return '<div class="cal-week-list">' + rows.join('') + '</div>';
  }

  function renderCalendarOnly() {
    const card = $('#module-calendar');
    if (!card) {
      renderToday();
      return;
    }
    const wrap = document.createElement('div');
    wrap.innerHTML = calendarHTML();
    const next = wrap.firstElementChild;
    card.replaceWith(next);
  }

  function shiftCalendar(direction) {
    if (todayState.mode === 'month') {
      const cursor = parseDateKey(todayState.cursorDate);
      const next = new Date(cursor.getFullYear(), cursor.getMonth() + direction, 1);
      todayState.cursorDate = dateKey(next);
      const selected = parseDateKey(todayState.selectedDate);
      if (selected.getMonth() !== next.getMonth() || selected.getFullYear() !== next.getFullYear()) {
        todayState.selectedDate = dateKey(next);
      }
    } else {
      const selected = addDays(parseDateKey(todayState.selectedDate), direction * 7);
      todayState.selectedDate = dateKey(selected);
      todayState.cursorDate = todayState.selectedDate;
    }
    renderCalendarOnly();
  }

  function setCalendarMode(mode) {
    if (mode !== 'month' && mode !== 'week') return;
    todayState.mode = mode;
    todayState.cursorDate = todayState.selectedDate;
    renderCalendarOnly();
  }

  function selectDate(key) {
    if (!key) return;
    todayState.selectedDate = key;
    todayState.cursorDate = key;
    renderCalendarOnly();
  }

  function openEventModal(eventId, presetDate) {
    const events = Store.read(KEYS.events, []);
    const existing = events.find(function (ev) { return ev.id === eventId; });
    const isEdit = !!existing;
    const ev = existing || {
      id: '',
      date: presetDate || todayState.selectedDate,
      time: '',
      title: '',
      note: '',
      reminderMinutes: null
    };
    const reminderOptions = [
      { value: '', label: '不提醒' },
      { value: '0', label: '准时' },
      { value: '5', label: '提前 5 分钟' },
      { value: '15', label: '提前 15 分钟' },
      { value: '30', label: '提前 30 分钟' }
    ];
    const body =
      '<form id="event-form" class="form-grid" autocomplete="off">' +
        '<div class="form-field full"><label class="form-label" for="ev-title">日程标题</label><input class="form-input" id="ev-title" name="title" maxlength="80" required placeholder="例如：品牌提案初稿" value="' + escapeHTML(ev.title) + '"></div>' +
        '<div class="form-field"><label class="form-label" for="ev-date">日期</label><input class="form-input" id="ev-date" type="date" name="date" required value="' + escapeHTML(ev.date) + '"></div>' +
        '<div class="form-field"><label class="form-label" for="ev-time">时间（可留空）</label><input class="form-input" id="ev-time" type="time" name="time" value="' + escapeHTML(ev.time || '') + '"></div>' +
        '<div class="form-field full"><label class="form-label" for="ev-reminder">提醒</label><select class="form-select" id="ev-reminder" name="reminder">' +
          reminderOptions.map(function (o) {
            return '<option value="' + o.value + '"' + (String(ev.reminderMinutes == null ? '' : ev.reminderMinutes) === o.value ? ' selected' : '') + '>' + o.label + '</option>';
          }).join('') +
        '</select><p class="form-hint">页面内提醒始终可用；桌面通知需在日历右上角授权。无时间的日程不会触发提醒。</p></div>' +
        '<div class="form-field full"><label class="form-label" for="ev-note">注释</label><textarea class="form-textarea" id="ev-note" name="note" maxlength="600" placeholder="写下地点、准备事项或一句话提醒…">' + escapeHTML(ev.note || '') + '</textarea></div>' +
      '</form>';

    Modal.open({
      eyebrow: isEdit ? 'EDIT EVENT' : 'NEW EVENT',
      title: isEdit ? '编辑日程' : '添加日程',
      body: body,
      footer: (isEdit ? '<button class="btn btn-danger btn-sm modal-footer-left" type="button" data-event-delete>删除</button>' : '') +
        '<button class="btn btn-ghost" type="button" data-modal-close="1">取消</button>' +
        '<button class="btn btn-accent" type="submit" form="event-form">保存</button>',
      onMount: function (content, footer, api) {
        const form = $('#event-form');
        const deleteBtn = footer.querySelector('[data-event-delete]');
        form.addEventListener('submit', function (e) {
          e.preventDefault();
          const titleEl = field(form, 'title');
          const dateEl = field(form, 'date');
          const timeEl = field(form, 'time');
          const reminderEl = field(form, 'reminder');
          const noteEl = field(form, 'note');
          const title = titleEl.value.trim();
          const date = dateEl.value;
          const time = timeEl.value;
          if (!title) { toast('给日程写一个标题。', 'warn'); titleEl.focus(); return; }
          if (!date) { toast('选一个日期。', 'warn'); dateEl.focus(); return; }
          const reminderValue = reminderEl.value;
          const nextReminder = time && reminderValue !== '' ? Number(reminderValue) : null;
          const scheduleChanged = !existing ||
            existing.date !== date ||
            existing.time !== time ||
            (existing.reminderMinutes == null ? null : Number(existing.reminderMinutes)) !== nextReminder;
          const next = {
            id: existing ? existing.id : uid('event'),
            date: date,
            time: time,
            title: title,
            note: noteEl.value.trim(),
            reminderMinutes: nextReminder,
            reminderFired: scheduleChanged ? false : !!existing.reminderFired,
            createdAt: existing ? existing.createdAt : nowISO(),
            updatedAt: nowISO()
          };
          const list = Store.read(KEYS.events, []);
          if (existing) {
            const index = list.findIndex(function (item) { return item.id === existing.id; });
            if (index >= 0) list[index] = next;
            else list.push(next);
          } else {
            list.push(next);
          }
          Store.write(KEYS.events, list);
          api.close();
          if (AppState.currentView === 'today') renderToday();
          toast(isEdit ? '日程已更新' : '日程已添加', 'ok');
        });
        if (deleteBtn) {
          deleteBtn.addEventListener('click', function () {
            api.close();
            confirmDialog({
              title: '删除这个日程？',
              message: '「' + ev.title + '」会从日历中移除。',
              confirmText: '删除',
              danger: true
            }).then(function (ok) {
              if (!ok) return;
              const list = Store.read(KEYS.events, []).filter(function (item) { return item.id !== ev.id; });
              Store.write(KEYS.events, list);
              if (AppState.currentView === 'today') renderToday();
              toast('日程已删除', 'ok');
            });
          });
        }
      }
    });
  }

  function notificationStatusLabel() {
    if (!('Notification' in window)) return '当前浏览器不支持';
    const s = settings();
    if (window.Notification.permission === 'granted') {
      return s.notificationsEnabled ? '已开启桌面通知' : '已授权，但当前关闭';
    }
    if (window.Notification.permission === 'denied') return '浏览器已拒绝通知权限';
    return '尚未请求权限';
  }

  function refreshNotificationStatusUI() {
    const label = $('#settings-notification-status');
    if (label) label.textContent = notificationStatusLabel();
  }

  async function toggleNotifications() {
    if (!('Notification' in window)) {
      toast('当前浏览器不支持桌面通知，页面内提醒仍然可用。', 'warn', 4200);
      return;
    }
    const s = settings();
    if (window.Notification.permission === 'granted') {
      s.notificationsEnabled = !s.notificationsEnabled;
      saveSettings(s);
      toast(s.notificationsEnabled ? '桌面通知已开启' : '桌面通知已关闭', 'ok');
      refreshNotificationStatusUI();
      if (AppState.currentView === 'today') renderCalendarOnly();
      return;
    }
    if (window.Notification.permission === 'denied') {
      toast('桌面通知已被浏览器拒绝，请在站点设置中手动允许。', 'error', 4600);
      refreshNotificationStatusUI();
      return;
    }
    try {
      const permission = await window.Notification.requestPermission();
      if (permission === 'granted') {
        s.notificationsEnabled = true;
        saveSettings(s);
        toast('桌面通知已开启', 'ok');
        refreshNotificationStatusUI();
        if (AppState.currentView === 'today') renderCalendarOnly();
      } else {
        toast('没有获得通知权限，页面内提醒仍然可用。', 'warn', 3800);
        refreshNotificationStatusUI();
      }
    } catch (err) {
      toast('通知权限请求失败：' + err.message, 'error');
      refreshNotificationStatusUI();
    }
  }

  function toLocalDate(ev) {
    if (!ev.time) return null;
    return new Date(ev.date + 'T' + ev.time + ':00');
  }

  function checkReminders() {
    const events = Store.read(KEYS.events, []);
    const now = new Date();
    let changed = false;
    events.forEach(function (ev) {
      if (ev.reminderMinutes == null || !ev.time || ev.reminderFired) return;
      const due = toLocalDate(ev);
      if (!due || Number.isNaN(due.getTime())) return;
      const trigger = new Date(due.getTime() - Number(ev.reminderMinutes) * 60000);
      if (now < trigger) return;
      const overdueMs = now.getTime() - due.getTime();
      ev.reminderFired = true;
      changed = true;
      if (overdueMs <= 6 * 3600000) {
        const prefix = overdueMs > 60000 ? '错过提醒 · ' : '';
        toast(prefix + ev.title + ' · ' + (ev.time || ''), 'warn', 6000);
        if (settings().notificationsEnabled && ('Notification' in window) && window.Notification.permission === 'granted') {
          try {
            new window.Notification(prefix + ev.title, {
              body: (ev.time || '') + (ev.note ? ' · ' + ev.note : ''),
              tag: 'ah-event-' + ev.id
            });
          } catch (err) { /* noop */ }
        }
      }
    });
    if (changed) Store.write(KEYS.events, events, { silent: true });
  }

  /* ==========================================================================
     11. 计划
     ========================================================================== */
  function renderPlan() {
    const view = $('#view-plan');
    if (!view) return;
    const data = Store.read(KEYS.tasks, { categories: [], tasks: [] });
    const categories = (data.categories || []).slice().sort(function (a, b) { return (a.order || 0) - (b.order || 0); });
    const tasks = data.tasks || [];
    if (planState.categoryId !== 'all' && !categories.some(function (c) { return c.id === planState.categoryId; })) {
      planState.categoryId = 'all';
    }
    const activeCategory = categories.find(function (c) { return c.id === planState.categoryId; });
    const filtered = tasks.filter(function (task) {
      return planState.categoryId === 'all' || task.categoryId === planState.categoryId;
    }).sort(function (a, b) {
      if (a.done !== b.done) return a.done ? 1 : -1;
      const pa = priorityOf(a.priority).weight;
      const pb = priorityOf(b.priority).weight;
      if (pa !== pb) return pa - pb;
      if (a.dueDate && b.dueDate) return a.dueDate.localeCompare(b.dueDate);
      if (a.dueDate) return -1;
      if (b.dueDate) return 1;
      return (a.order || 0) - (b.order || 0);
    });

    const doneTotal = tasks.filter(function (t) { return t.done; }).length;
    const pending = tasks.length - doneTotal;
    const percent = tasks.length ? Math.round((doneTotal / tasks.length) * 100) : 0;

    const catItems = '<button class="cat-item' + (planState.categoryId === 'all' ? ' is-active' : '') + '" type="button" data-action="filter-category" data-category="all">' +
      '<span class="cat-dot" style="--cat-color:var(--accent)"></span><span class="cat-name">全部任务</span><span class="cat-count">' + tasks.filter(function (t) { return !t.done; }).length + '</span></button>' +
      categories.map(function (cat) {
        const count = tasks.filter(function (t) { return t.categoryId === cat.id && !t.done; }).length;
        return '<button class="cat-item' + (planState.categoryId === cat.id ? ' is-active' : '') + '" type="button" data-action="filter-category" data-category="' + escapeHTML(cat.id) + '">' +
          '<span class="cat-dot" style="--cat-color:' + escapeHTML(safeHex(cat.color)) + '"></span><span class="cat-name">' + escapeHTML(cat.name) + '</span><span class="cat-count">' + count + '</span>' +
          '<span class="cat-actions"><span class="icon-btn" role="button" tabindex="0" data-action="edit-category" data-category-id="' + escapeHTML(cat.id) + '" aria-label="编辑分类">' + ic('edit') + '</span>' +
          '<span class="icon-btn is-danger" role="button" tabindex="0" data-action="delete-category" data-category-id="' + escapeHTML(cat.id) + '" aria-label="删除分类">' + ic('trash') + '</span></span>' +
          '</button>';
      }).join('');

    const taskHTML = filtered.length ? filtered.map(function (task) {
      const pr = priorityOf(task.priority);
      const due = formatDue(task.dueDate, task.done);
      const subDone = (task.subtasks || []).filter(function (s) { return s.done; }).length;
      const expanded = planState.expanded.has(task.id);
      return '<div class="task-item' + (task.done ? ' is-done' : '') + '" id="task-' + escapeHTML(task.id) + '">' +
        '<div class="task-main">' +
          '<input class="checkbox" type="checkbox" ' + (task.done ? 'checked' : '') + ' data-action="toggle-task" data-task-id="' + escapeHTML(task.id) + '" aria-label="完成 ' + escapeHTML(task.title) + '">' +
          '<div class="task-body"><button class="task-title" type="button" data-action="edit-task" data-task-id="' + escapeHTML(task.id) + '">' + escapeHTML(task.title) + '</button>' +
            '<div class="task-meta"><span class="pill ' + pr.cls + '">' + pr.label + '</span>' +
              (task.dueDate ? '<span class="task-due ' + due.cls + '">' + escapeHTML(due.text) + '</span>' : '<span class="task-due">无截止</span>') +
              ((task.subtasks || []).length ? '<button class="text-btn" type="button" data-action="toggle-subtasks" data-task-id="' + escapeHTML(task.id) + '">' + ic(expanded ? 'chevron-left' : 'chevron-right') + ' 子任务 ' + subDone + '/' + task.subtasks.length + '</button>' : '') +
            '</div>' +
          '</div>' +
          '<span class="task-source">' + sourceLabelHTML(task.authorName, task.authorId) + '</span>' +
          '<div class="task-actions"><button class="icon-btn" type="button" data-action="edit-task" data-task-id="' + escapeHTML(task.id) + '" aria-label="编辑任务">' + ic('edit') + '</button>' +
          '<button class="icon-btn is-danger" type="button" data-action="delete-task" data-task-id="' + escapeHTML(task.id) + '" aria-label="删除任务">' + ic('trash') + '</button></div>' +
        '</div>' +
        (expanded ? '<div class="subtask-box">' + (task.subtasks || []).map(function (sub) {
          return '<label class="subtask-row' + (sub.done ? ' is-done' : '') + '"><input class="sr-checkbox" type="checkbox" ' + (sub.done ? 'checked' : '') + ' data-action="toggle-subtask" data-task-id="' + escapeHTML(task.id) + '" data-sub-id="' + escapeHTML(sub.id) + '"><span>' + escapeHTML(sub.title) + '</span></label>';
        }).join('') + '</div>' : '') +
      '</div>';
    }).join('') : emptyState('这个分类还没有任务', '把脑海里的事情写下来，它就不再占着内存。', '添加第一项', 'add-task');

    const catStats = categories.map(function (cat) {
      const catTasks = tasks.filter(function (t) { return t.categoryId === cat.id; });
      const catDone = catTasks.filter(function (t) { return t.done; }).length;
      return '<div class="cat-stat-row"><span class="cat-dot" style="--cat-color:' + escapeHTML(safeHex(cat.color)) + '"></span><span>' + escapeHTML(cat.name) + '</span><b>' + catDone + '/' + catTasks.length + '</b></div>';
    }).join('');

    view.innerHTML =
      '<div class="plan-layout">' +
        '<aside class="card plan-cats" id="module-plan-categories">' +
          '<div class="card-head"><div class="card-head-left"><p class="card-eyebrow">CATEGORIES</p><h2 class="card-title">分类</h2></div>' +
          '<button class="icon-btn" type="button" data-action="manage-categories" aria-label="管理分类" title="管理分类">' + ic('settings') + '</button></div>' +
          '<div class="cat-list">' + catItems + '</div>' +
          '<button class="cat-add" type="button" data-action="add-category">+ 新建分类</button>' +
        '</aside>' +
        '<section class="card plan-board" id="module-plan-board">' +
          '<div class="plan-board-head"><div class="card-head-left"><p class="card-eyebrow">TASKS · ' + escapeHTML(activeCategory ? activeCategory.name : 'ALL') + '</p><h2 class="card-title">' + escapeHTML(activeCategory ? activeCategory.name : '全部任务') + '</h2>' +
            '<div class="plan-progress-line"><span class="tiny-progress"><i style="--p:' + percent + '%"></i></span><span>' + doneTotal + ' / ' + tasks.length + ' 完成</span></div></div>' +
            '<button class="btn btn-sm btn-accent" type="button" data-action="add-task">' + ic('plus') + ' 添加任务</button></div>' +
          '<div class="task-list">' + taskHTML + '</div>' +
        '</section>' +
        '<aside class="card plan-stats" id="module-plan-stats">' +
          '<div class="card-head"><div class="card-head-left"><p class="card-eyebrow">PROGRESS</p><h2 class="card-title">剩余量</h2></div></div>' +
          '<div class="stat-ring-wrap"><div class="stat-ring" style="--progress:' + percent + '"><div class="stat-ring-inner"><b>' + percent + '%</b><span>COMPLETE</span></div></div></div>' +
          '<div class="stat-nums"><div class="stat-num"><b>' + pending + '</b><span>待办</span></div><div class="stat-num"><b>' + doneTotal + '</b><span>已完成</span></div></div>' +
          '<div class="cat-stats">' + (catStats || '<p class="muted" style="font-size:9.5px">还没有分类</p>') + '</div>' +
        '</aside>' +
      '</div>';
  }

  function openTaskModal(taskId) {
    const data = Store.read(KEYS.tasks, { categories: [], tasks: [] });
    const existing = (data.tasks || []).find(function (t) { return t.id === taskId; });
    const isEdit = !!existing;
    const categories = (data.categories || []).slice().sort(function (a, b) { return (a.order || 0) - (b.order || 0); });
    if (!categories.length) {
      toast('先创建一个分类，再添加任务。', 'warn');
      openCategoryModal();
      return;
    }
    const task = existing || {
      id: '',
      categoryId: planState.categoryId !== 'all' ? planState.categoryId : categories[0].id,
      title: '',
      priority: 'medium',
      dueDate: '',
      subtasks: []
    };
    const body =
      '<form id="task-form" class="form-grid" autocomplete="off">' +
        '<div class="form-field full"><label class="form-label" for="task-title">任务标题</label><input class="form-input" id="task-title" name="title" maxlength="120" required value="' + escapeHTML(task.title) + '" placeholder="写下一个具体动作…"></div>' +
        '<div class="form-field"><label class="form-label" for="task-category">分类</label><select class="form-select" id="task-category" name="category">' +
          categories.map(function (cat) { return '<option value="' + escapeHTML(cat.id) + '"' + (cat.id === task.categoryId ? ' selected' : '') + '>' + escapeHTML(cat.name) + '</option>'; }).join('') +
        '</select></div>' +
        '<div class="form-field"><label class="form-label" for="task-priority">优先级</label><select class="form-select" id="task-priority" name="priority">' +
          ['high', 'medium', 'low'].map(function (p) { return '<option value="' + p + '"' + (task.priority === p ? ' selected' : '') + '>' + priorityOf(p).label + '</option>'; }).join('') +
        '</select></div>' +
        '<div class="form-field full"><label class="form-label" for="task-due">截止日期</label><input class="form-input" id="task-due" type="date" name="dueDate" value="' + escapeHTML(task.dueDate || '') + '"><p class="form-hint">留空只会出现在计划页；今天到期和逾期未完成会出现在今日页。</p></div>' +
        '<div class="form-field full"><label class="form-label">子任务 <span class="muted">（可留空）</span></label><div id="subtask-editor" class="subtask-editor"></div><button class="text-btn" type="button" id="add-subtask">+ 添加子任务</button></div>' +
      '</form>';
    Modal.open({
      eyebrow: isEdit ? 'EDIT TASK' : 'NEW TASK',
      title: isEdit ? '编辑任务' : '添加任务',
      body: body,
      footer: (isEdit ? '<button class="btn btn-danger btn-sm modal-footer-left" type="button" id="task-delete">删除</button>' : '') +
        '<button class="btn btn-ghost" type="button" data-modal-close="1">取消</button>' +
        '<button class="btn btn-accent" type="submit" form="task-form">保存</button>',
      onMount: function (content, footer, api) {
        const form = $('#task-form');
        const editor = $('#subtask-editor');
        const subtasks = (task.subtasks || []).slice();

        function addSubRow(sub) {
          const row = document.createElement('div');
          row.className = 'subtask-edit-row';
          row.dataset.subId = sub && sub.id ? sub.id : '';
          row.innerHTML =
            '<input class="sr-checkbox" type="checkbox" ' + (sub && sub.done ? 'checked' : '') + ' aria-label="子任务完成">' +
            '<input class="form-input subtask-input" type="text" maxlength="100" placeholder="子任务…" value="' + escapeHTML(sub ? sub.title : '') + '">' +
            '<button class="icon-btn is-danger" type="button" aria-label="移除子任务">' + ic('close') + '</button>';
          row.querySelector('button').addEventListener('click', function () { row.remove(); });
          editor.appendChild(row);
          return row;
        }

        subtasks.forEach(addSubRow);
        if (!subtasks.length) addSubRow(null);
        $('#add-subtask').addEventListener('click', function () {
          const row = addSubRow(null);
          const input = row.querySelector('input[type="text"]');
          if (input) input.focus();
        });

        form.addEventListener('submit', function (e) {
          e.preventDefault();
          const titleEl = field(form, 'title');
          const categoryEl = field(form, 'category');
          const priorityEl = field(form, 'priority');
          const dueEl = field(form, 'dueDate');
          const title = titleEl.value.trim();
          if (!title) { toast('写一个任务标题。', 'warn'); titleEl.focus(); return; }
          const subRows = $$('.subtask-edit-row', editor);
          const nextSubs = subRows.map(function (row) {
            const text = row.querySelector('.subtask-input').value.trim();
            if (!text) return null;
            const oldSub = subtasks.find(function (sub) { return sub.id === row.dataset.subId; });
            return {
              id: oldSub && oldSub.id ? oldSub.id : uid('sub'),
              title: text,
              done: row.querySelector('.sr-checkbox').checked
            };
          }).filter(Boolean);
          const next = {
            id: existing ? existing.id : uid('task'),
            categoryId: categoryEl.value,
            title: title,
            priority: priorityEl.value,
            dueDate: dueEl.value || '',
            done: existing ? !!existing.done : false,
            subtasks: nextSubs,
            completedAt: existing ? existing.completedAt : null,
            createdAt: existing ? existing.createdAt : nowISO(),
            updatedAt: nowISO(),
            order: existing ? existing.order : (data.tasks.length || 0)
          };
          const list = Store.read(KEYS.tasks, { categories: [], tasks: [] });
          if (existing) {
            const index = list.tasks.findIndex(function (t) { return t.id === existing.id; });
            if (index >= 0) list.tasks[index] = next;
            else list.tasks.push(next);
          } else {
            list.tasks.push(next);
          }
          Store.write(KEYS.tasks, list);
          api.close();
          renderPlan();
          if (AppState.currentView === 'today') { /* keep current view */ }
          toast(isEdit ? '任务已更新' : '任务已添加', 'ok');
        });

        const deleteBtn = $('#task-delete');
        if (deleteBtn) {
          deleteBtn.addEventListener('click', function () {
            api.close();
            confirmDialog({
              title: '删除这个任务？',
              message: '「' + task.title + '」及其子任务会一起删除。',
              confirmText: '删除',
              danger: true
            }).then(function (ok) {
              if (!ok) return;
              const list = Store.read(KEYS.tasks, { categories: [], tasks: [] });
              markCloudDeleted(KEYS.tasks, task.id);
              list.tasks = list.tasks.filter(function (t) { return t.id !== task.id; });
              Store.write(KEYS.tasks, list);
              flushCloudQueue();
              renderPlan();
              toast('任务已删除', 'ok');
            });
          });
        }
      }
    });
  }

  function toggleTask(taskId) {
    const data = Store.read(KEYS.tasks, { categories: [], tasks: [] });
    const task = (data.tasks || []).find(function (t) { return t.id === taskId; });
    if (!task) return;
    task.done = !task.done;
    task.completedAt = task.done ? nowISO() : null;
    task.updatedAt = nowISO();
    Store.write(KEYS.tasks, data);
    if (AppState.currentView === 'plan') renderPlan();
    if (AppState.currentView === 'today') renderToday();
  }

  function toggleSubtask(taskId, subId) {
    const data = Store.read(KEYS.tasks, { categories: [], tasks: [] });
    const task = (data.tasks || []).find(function (t) { return t.id === taskId; });
    if (!task) return;
    const sub = (task.subtasks || []).find(function (s) { return s.id === subId; });
    if (!sub) return;
    sub.done = !sub.done;
    task.updatedAt = nowISO();
    Store.write(KEYS.tasks, data);
    renderPlan();
  }

  function openCategoryModal(categoryId) {
    const data = Store.read(KEYS.tasks, { categories: [], tasks: [] });
    const existing = (data.categories || []).find(function (c) { return c.id === categoryId; });
    const isEdit = !!existing;
    const cat = existing || { id: '', name: '', color: '#B87882' };
    Modal.open({
      eyebrow: isEdit ? 'EDIT CATEGORY' : 'NEW CATEGORY',
      title: isEdit ? '编辑分类' : '新建分类',
      body: '<form id="category-form" class="form-grid">' +
        '<div class="form-field full"><label class="form-label" for="cat-name">分类名称</label><input class="form-input" id="cat-name" name="name" maxlength="24" required value="' + escapeHTML(cat.name) + '" placeholder="例如：品牌项目"></div>' +
        '<div class="form-field full"><label class="form-label" for="cat-color">分类颜色</label><div class="color-input-wrap"><input id="cat-color" name="color" type="color" value="' + escapeHTML(safeHex(cat.color)) + '"><span id="cat-color-value">' + escapeHTML(safeHex(cat.color)) + '</span></div></div>' +
        '</form>',
      footer: '<button class="btn btn-ghost" type="button" data-modal-close="1">取消</button><button class="btn btn-accent" type="submit" form="category-form">保存</button>',
      onMount: function (content, footer, api) {
        const form = $('#category-form');
        const color = $('#cat-color');
        const value = $('#cat-color-value');
        color.addEventListener('input', function () { value.textContent = color.value.toUpperCase(); });
        form.addEventListener('submit', function (e) {
          e.preventDefault();
          const nameEl = field(form, 'name');
          const colorEl = field(form, 'color');
          const name = nameEl.value.trim();
          if (!name) { toast('给分类起一个名字。', 'warn'); nameEl.focus(); return; }
          const list = Store.read(KEYS.tasks, { categories: [], tasks: [] });
          if (existing) {
            const item = list.categories.find(function (c) { return c.id === existing.id; });
            if (item) {
              item.name = name;
              item.color = colorEl.value;
            }
          } else {
            list.categories.push({
              id: uid('cat'),
              name: name,
              color: colorEl.value,
              order: list.categories.length
            });
          }
          Store.write(KEYS.tasks, list);
          api.close();
          renderPlan();
          toast(isEdit ? '分类已更新' : '分类已创建', 'ok');
        });
      }
    });
  }

  function manageCategories() {
    const data = Store.read(KEYS.tasks, { categories: [], tasks: [] });
    const list = (data.categories || []).slice().sort(function (a, b) { return (a.order || 0) - (b.order || 0); });
    Modal.open({
      eyebrow: 'MANAGE CATEGORIES',
      title: '管理分类',
      body: (list.length ? '<div class="modal-list">' + list.map(function (cat) {
        const count = (data.tasks || []).filter(function (t) { return t.categoryId === cat.id; }).length;
        return '<div class="manage-cat-row"><span class="cat-dot" style="--cat-color:' + escapeHTML(safeHex(cat.color)) + '"></span><span class="grow">' + escapeHTML(cat.name) + ' <span class="muted" style="font-size:9px">· ' + count + ' 项</span></span>' +
          '<button class="icon-btn" type="button" data-manage-cat-edit="' + escapeHTML(cat.id) + '" aria-label="编辑">' + ic('edit') + '</button>' +
          '<button class="icon-btn is-danger" type="button" data-manage-cat-delete="' + escapeHTML(cat.id) + '" aria-label="删除">' + ic('trash') + '</button></div>';
      }).join('') + '</div>' : '<p class="modal-copy">还没有分类。</p>'),
      footer: '<button class="btn btn-ghost" type="button" data-modal-close="1">关闭</button><button class="btn btn-accent" type="button" id="manage-add-category">新建分类</button>',
      onMount: function (content, footer, api) {
        content.querySelectorAll('[data-manage-cat-edit]').forEach(function (btn) {
          btn.addEventListener('click', function () {
            api.close();
            openCategoryModal(btn.getAttribute('data-manage-cat-edit'));
          });
        });
        content.querySelectorAll('[data-manage-cat-delete]').forEach(function (btn) {
          btn.addEventListener('click', function () {
            const catId = btn.getAttribute('data-manage-cat-delete');
            api.close();
            deleteCategory(catId);
          });
        });
        const add = $('#manage-add-category');
        if (add) add.addEventListener('click', function () { api.close(); openCategoryModal(); });
      }
    });
  }

  function deleteCategory(categoryId) {
    const data = Store.read(KEYS.tasks, { categories: [], tasks: [] });
    const cat = (data.categories || []).find(function (c) { return c.id === categoryId; });
    if (!cat) return;
    const linked = (data.tasks || []).filter(function (t) { return t.categoryId === categoryId; });
    if (linked.length) {
      toast('这个分类下还有 ' + linked.length + ' 个任务，先移动或删除任务。', 'warn', 4200);
      return;
    }
    confirmDialog({
      title: '删除分类？',
      message: '「' + cat.name + '」会从分类列表移除。',
      confirmText: '删除',
      danger: true
    }).then(function (ok) {
      if (!ok) return;
      data.categories = data.categories.filter(function (c) { return c.id !== categoryId; });
      Store.write(KEYS.tasks, data);
      if (planState.categoryId === categoryId) planState.categoryId = 'all';
      renderPlan();
      toast('分类已删除', 'ok');
    });
  }

  /* ==========================================================================
     12. 灵感板
     ========================================================================== */
  function moodItemsFor(canvasId, collage) {
    return (collage.items || []).filter(function (item) { return item.canvasId === canvasId; }).sort(function (a, b) { return (a.z || 0) - (b.z || 0); });
  }

  function renderMoodboard() {
    const view = $('#view-mood');
    if (!view) return;
    const collage = Store.read(KEYS.collage, { canvases: [], items: [] });
    const canvases = (collage.canvases || []).slice().sort(function (a, b) { return (a.order || 0) - (b.order || 0); });
    if (!canvases.length) {
      view.innerHTML = emptyState('还没有画布', '画布配置缺失，请在 data.js 或备份中恢复。', '刷新', 'reload');
      return;
    }
    if (!canvases.some(function (c) { return c.id === moodState.activeId; })) moodState.activeId = canvases[0].id;
    const activeItems = moodItemsFor(moodState.activeId, collage);
    if (moodState.selectedId && !activeItems.some(function (i) { return i.id === moodState.selectedId; })) {
      moodState.selectedId = null;
    }
    const fullscreenOn = isMoodFullscreen();

    const slides = canvases.map(function (canvas, index) {
      const items = moodItemsFor(canvas.id, collage);
      const stickers = items.map(function (item) {
        const cached = imageURLs.get(item.imageId) || '';
        return '<div class="sticker' + (moodState.selectedId === item.id ? ' is-selected' : '') + '" data-sticker-id="' + escapeHTML(item.id) + '" data-canvas-id="' + escapeHTML(canvas.id) + '" style="left:' + Number(item.xPct).toFixed(2) + '%;top:' + Number(item.yPct).toFixed(2) + '%;width:' + Number(item.wPct).toFixed(2) + '%;--rot:' + Number(item.rotation || 0).toFixed(2) + 'deg;--z:' + Number(item.z || 1) + '">' +
          '<img alt="拼贴贴图" draggable="false" data-image-id="' + escapeHTML(item.imageId) + '"' + (cached ? ' src="' + escapeHTML(cached) + '"' : '') + '>' +
          '<button class="sticker-delete" type="button" data-action="sticker-delete-now" data-sticker-id="' + escapeHTML(item.id) + '" aria-label="从画布删除这张贴图" title="删除贴图">×</button>' +
          '<span class="sticker-handle scale" data-handle="scale" title="缩放">' + ic('chevron-right') + '</span>' +
          '<span class="sticker-handle rotate" data-handle="rotate" title="旋转">' + ic('rotate') + '</span>' +
          '</div>';
      }).join('');
      return '<div class="mood-slide" data-slide-index="' + index + '">' +
        '<div class="mood-board" data-board-id="' + escapeHTML(canvas.id) + '">' +
          '<span class="board-tape tl"></span><span class="board-tape br"></span>' +
          '<div class="board-label"><b>' + escapeHTML(canvas.title) + '</b><span>' + (index === 0 ? 'COLLECTED FRAGMENTS' : index === 1 ? 'TEXTURE & TYPE' : 'COLOR STUDY') + '</span></div>' +
          '<div class="board-date">' + escapeHTML(formatDateShort(todayKey())) + ' · YVONNE\'S STUDIO</div>' +
          (items.length ? '' : '<div class="board-empty"><b>把喜欢的东西贴上来</b><span>上传图片、粘贴截图，或从素材库挑一张。</span></div>') +
          stickers +
        '</div>' +
      '</div>';
    }).join('');

    const dots = canvases.map(function (canvas, index) {
      return '<button class="mood-dot' + (canvas.id === moodState.activeId ? ' is-active' : '') + '" type="button" data-action="mood-dot" data-index="' + index + '" aria-label="切换画布 ' + (index + 1) + '"></button>';
    }).join('');

    view.innerHTML =
      '<div class="mood-header" id="module-moodboard">' +
        '<div><p class="card-eyebrow">MOODBOARD · 拼贴画布</p><h2 class="mood-header-title">三块互相独立的灵感板</h2><p class="mood-header-sub">左右滑动切换；贴图可拖动、缩放、旋转与调整层级。</p></div>' +
        '<div class="mood-actions">' +
          '<button class="btn btn-sm btn-ghost" type="button" data-action="mood-upload">' + ic('upload') + ' 上传</button>' +
          '<button class="btn btn-sm btn-ghost" type="button" data-action="mood-paste">' + ic('copy') + ' 粘贴截图</button>' +
          '<button class="btn btn-sm btn-ghost" type="button" data-action="mood-materials">' + ic('image') + ' 素材库</button>' +
          '<button class="btn btn-sm btn-ghost" type="button" data-action="mood-fullscreen" id="mood-fullscreen-btn" aria-pressed="' + (fullscreenOn ? 'true' : 'false') + '">' + ic(fullscreenOn ? 'collapse' : 'expand') + (fullscreenOn ? ' 退出全屏' : ' 全屏编辑') + '</button>' +
          '<button class="btn btn-sm btn-accent" type="button" data-action="mood-export">' + ic('download') + ' 导出 PNG</button>' +
        '</div>' +
      '</div>' +
      '<div class="mood-track-shell">' +
        '<button class="cal-nav-btn" type="button" data-action="mood-prev" aria-label="上一块画布" style="position:absolute;left:-3px;top:44%;z-index:5;background:var(--card-solid)">' + ic('chevron-left') + '</button>' +
        '<button class="cal-nav-btn" type="button" data-action="mood-next" aria-label="下一块画布" style="position:absolute;right:-3px;top:44%;z-index:5;background:var(--card-solid)">' + ic('chevron-right') + '</button>' +
        '<div class="mood-track" id="mood-track">' + slides + '</div>' +
      '</div>' +
      '<div class="mood-footer"><div class="mood-dots" id="mood-dots">' + dots + '</div><span class="mood-hint">SCROLL / SWIPE · 自动吸附</span></div>' +
      '<div class="mood-inspector" id="mood-inspector" hidden></div>' +
      '<div class="mood-tip">' + ic('info') + ' 提示：选中贴图后拖动角点缩放，拖动上方圆点旋转；也可以在这里精确调整。按 <kbd>Ctrl</kbd> + <kbd>V</kbd> 直接粘贴截图。</div>';

    requestAnimationFrame(function () {
      const track = $('#mood-track');
      if (!track) return;
      const activeIndex = canvases.findIndex(function (c) { return c.id === moodState.activeId; });
      const slide = track.querySelector('[data-slide-index="' + Math.max(0, activeIndex) + '"]');
      if (slide) track.scrollLeft = slide.offsetLeft - track.offsetLeft;
      track.addEventListener('scroll', debounce(function () { onMoodScroll(canvases); }, 80), { passive: true });
    });

    hydrateMoodImages();
    setupMoodInteractions();
    renderMoodInspector();
    syncAudioMini();
  }

  async function hydrateMoodImages() {
    if (AppState.currentView !== 'mood') return;
    const images = $$('#mood-track img[data-image-id]');
    for (let i = 0; i < images.length; i += 1) {
      const img = images[i];
      if (img.getAttribute('src')) continue;
      const id = img.getAttribute('data-image-id');
      try {
        const url = await ImageStore.urlFor(id);
        if (url) {
          img.src = url;
        } else {
          markBrokenSticker(img);
        }
      } catch (err) {
        markBrokenSticker(img);
      }
    }
  }

  function markBrokenSticker(img) {
    const sticker = img.closest('.sticker');
    if (!sticker) return;
    sticker.classList.add('is-broken');
    img.remove();
    if (!sticker.querySelector('.broken-label')) {
      const span = document.createElement('span');
      span.className = 'broken-label';
      span.textContent = '图片读取失败 · 可删除';
      sticker.appendChild(span);
    }
  }

  function renderMoodInspector() {
    const box = $('#mood-inspector');
    if (!box) return;
    if (!moodState.selectedId) {
      box.hidden = true;
      box.innerHTML = '';
      return;
    }
    const collage = Store.read(KEYS.collage, { items: [] });
    const item = (collage.items || []).find(function (i) { return i.id === moodState.selectedId; });
    if (!item) {
      moodState.selectedId = null;
      box.hidden = true;
      return;
    }
    box.hidden = false;
    box.innerHTML =
      '<span class="inspector-label">SELECTED</span>' +
      '<label class="inspector-control"><span class="inspector-label">缩放</span><input type="range" min="8" max="82" step="0.5" value="' + Number(item.wPct).toFixed(1) + '" data-inspector="scale"><span class="inspector-value">' + Math.round(item.wPct) + '%</span></label>' +
      '<label class="inspector-control"><span class="inspector-label">旋转</span><input type="range" min="-180" max="180" step="1" value="' + Math.round(item.rotation || 0) + '" data-inspector="rotate"><span class="inspector-value">' + Math.round(item.rotation || 0) + '°</span></label>' +
      '<div class="inspector-actions">' +
        '<button class="icon-btn" type="button" data-action="sticker-forward" aria-label="上移一层" title="上移一层">' + ic('arrow-up') + '</button>' +
        '<button class="icon-btn" type="button" data-action="sticker-back" aria-label="下移一层" title="下移一层">' + ic('arrow-down') + '</button>' +
        '<button class="icon-btn is-danger" type="button" data-action="sticker-delete" aria-label="删除贴图" title="删除贴图">' + ic('trash') + '</button>' +
      '</div>';
    const scale = box.querySelector('[data-inspector="scale"]');
    const rotate = box.querySelector('[data-inspector="rotate"]');
    if (scale) {
      scale.addEventListener('input', function () {
        updateStickerValue('wPct', Number(scale.value));
        const label = scale.parentElement.querySelector('.inspector-value');
        if (label) label.textContent = Math.round(scale.value) + '%';
      });
      scale.addEventListener('change', flushMoodSave);
    }
    if (rotate) {
      rotate.addEventListener('input', function () {
        updateStickerValue('rotation', Number(rotate.value));
        const label = rotate.parentElement.querySelector('.inspector-value');
        if (label) label.textContent = Math.round(rotate.value) + '°';
      });
      rotate.addEventListener('change', flushMoodSave);
    }
  }

  function updateStickerValue(field, value) {
    const collage = Store.read(KEYS.collage, { items: [] });
    const item = (collage.items || []).find(function (i) { return i.id === moodState.selectedId; });
    if (!item) return;
    item[field] = value;
    const el = $('.sticker[data-sticker-id="' + moodState.selectedId + '"]');
    if (el) {
      if (field === 'wPct') el.style.width = value + '%';
      if (field === 'rotation') el.style.setProperty('--rot', value + 'deg');
    }
    scheduleMoodSave(collage, false);
  }

  let moodSaveTimer = 0;
  let moodSavePayload = null;

  function flushMoodSave() {
    clearTimeout(moodSaveTimer);
    moodSaveTimer = 0;
    if (!moodSavePayload) return;
    Store.write(KEYS.collage, moodSavePayload);
    moodSavePayload = null;
  }

  function scheduleMoodSave(collage, immediate) {
    moodSavePayload = collage;
    if (immediate) {
      flushMoodSave();
      return;
    }
    clearTimeout(moodSaveTimer);
    moodSaveTimer = setTimeout(flushMoodSave, 180);
  }

  function onMoodScroll(canvases) {
    const track = $('#mood-track');
    if (!track || !canvases.length) return;
    const slides = $$('.mood-slide', track);
    if (!slides.length) return;
    let index = 0;
    let nearest = Infinity;
    slides.forEach(function (slide, i) {
      const offset = slide.offsetLeft - track.offsetLeft;
      const distance = Math.abs(offset - track.scrollLeft);
      if (distance < nearest) { nearest = distance; index = i; }
    });
    index = clamp(index, 0, canvases.length - 1);
    const nextId = canvases[index].id;
    if (nextId !== moodState.activeId) {
      moodState.activeId = nextId;
      moodState.selectedId = null;
      $$('#mood-dots .mood-dot').forEach(function (dot, i) { dot.classList.toggle('is-active', i === index); });
      renderMoodInspector();
      $$('.sticker.is-selected').forEach(function (el) { el.classList.remove('is-selected'); });
    }
  }

  function switchMood(direction) {
    const collage = Store.read(KEYS.collage, { canvases: [] });
    const canvases = collage.canvases || [];
    if (!canvases.length) return;
    const index = Math.max(0, canvases.findIndex(function (c) { return c.id === moodState.activeId; }));
    const next = clamp(index + direction, 0, canvases.length - 1);
    const track = $('#mood-track');
    if (!track) return;
    const slide = track.querySelector('[data-slide-index="' + next + '"]');
    if (slide) {
      track.scrollTo({ left: slide.offsetLeft - track.offsetLeft, behavior: 'smooth' });
      moodState.activeId = canvases[next].id;
      $$('#mood-dots .mood-dot').forEach(function (dot, i) { dot.classList.toggle('is-active', i === next); });
      moodState.selectedId = null;
      renderMoodInspector();
    }
  }

  function goMoodIndex(index) {
    const collage = Store.read(KEYS.collage, { canvases: [] });
    const canvases = collage.canvases || [];
    const target = canvases[index];
    if (!target) return;
    moodState.activeId = target.id;
    const track = $('#mood-track');
    if (!track) return;
    const slide = track.querySelector('[data-slide-index="' + index + '"]');
    if (slide) track.scrollTo({ left: slide.offsetLeft - track.offsetLeft, behavior: 'smooth' });
    $$('#mood-dots .mood-dot').forEach(function (dot, i) { dot.classList.toggle('is-active', i === index); });
  }

  function selectSticker(id) {
    moodState.selectedId = id;
    $$('.sticker').forEach(function (el) {
      el.classList.toggle('is-selected', el.getAttribute('data-sticker-id') === id);
    });
    renderMoodInspector();
  }

  function addStickerFromRecord(record, source, preferredWidth) {
    const collage = Store.read(KEYS.collage, { canvases: [], items: [] });
    const boardItems = (collage.items || []).filter(function (i) { return i.canvasId === moodState.activeId; });
    if (boardItems.length >= 60) {
      toast('这块画布已经贴得很满了，先整理一下再加吧。', 'warn');
      return null;
    }
    const width = preferredWidth || (28 + Math.random() * 9);
    const x = clamp(7 + Math.random() * (84 - width), 3, 94);
    const y = clamp(9 + Math.random() * 62, 4, 90);
    const maxZ = boardItems.reduce(function (n, item) { return Math.max(n, Number(item.z) || 0); }, 0);
    const item = {
      id: uid('sticker'),
      canvasId: moodState.activeId,
      imageId: record.id,
      source: source || 'upload',
      xPct: x,
      yPct: y,
      wPct: width,
      rotation: -7 + Math.random() * 14,
      z: maxZ + 1,
      createdAt: nowISO()
    };
    collage.items.push(item);
    Store.write(KEYS.collage, collage);
    return item;
  }

  async function handleMoodFiles(files) {
    if (moodState.working) return;
    const list = Array.prototype.slice.call(files || []).filter(isImageFile);
    if (!list.length) {
      toast('没有读到图片。支持 PNG / JPG / WebP / GIF。', 'warn');
      return;
    }
    moodState.working = true;
    let added = 0;
    for (let i = 0; i < list.length; i += 1) {
      const file = list[i];
      if (file.size > 24 * 1024 * 1024) {
        toast('「' + file.name + '」超过 24MB，已跳过。', 'warn', 4200);
        continue;
      }
      try {
        const record = await ImageStore.add(file, { name: file.name });
        if (addStickerFromRecord(record, 'upload')) added += 1;
      } catch (err) {
        toast('图片「' + file.name + '」读取失败：' + err.message, 'error', 5000);
      }
    }
    moodState.working = false;
    if (added) {
      renderMoodboard();
      toast('已贴入 ' + added + ' 张图', 'ok');
    }
  }

  async function addMaterial(materialId) {
    const material = D.MATERIALS.find(function (m) { return m.id === materialId; });
    if (!material) return;
    try {
      const svg = material.svg;
      const blob = new Blob([svg], { type: 'image/svg+xml' });
      const record = await ImageStore.add(blob, { name: material.name, id: uid('mat') });
      record.width = material.w;
      record.height = material.h;
      const portrait = material.h > material.w;
      const item = addStickerFromRecord(record, 'library', portrait ? 24 : 32);
      if (item) {
        renderMoodboard();
        toast('已加入「' + material.name + '」', 'ok', 2200);
      }
    } catch (err) {
      toast('素材加入失败：' + err.message, 'error');
    }
  }

  function openMaterialLibrary() {
    const cards = D.MATERIALS.map(function (m) {
      const src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(m.svg);
      return '<button class="material-card" type="button" data-material-id="' + escapeHTML(m.id) + '" title="点击加入画布"><img src="' + src + '" alt="' + escapeHTML(m.name) + '"><span>' + escapeHTML(m.name) + '</span></button>';
    }).join('');
    Modal.open({
      eyebrow: 'STICKER LIBRARY',
      title: '内置素材库',
      wide: true,
      body: '<p class="modal-copy" style="margin-bottom:12px">全部素材都是内联 SVG，不依赖外链，也不会污染 Canvas。点击任意一张加入当前画布。</p><div class="material-grid">' + cards + '</div>',
      footer: '<span class="modal-footer-left muted" style="font-size:9px">12 张 · 手账 / 拼贴 / 字体碎片</span><button class="btn btn-ghost" type="button" data-modal-close="1">完成</button>',
      onMount: function (content) {
        content.querySelectorAll('[data-material-id]').forEach(function (btn) {
          btn.addEventListener('click', function () {
            addMaterial(btn.getAttribute('data-material-id'));
          });
        });
      }
    });
  }

  async function pasteMoodFromClipboard() {
    if (!navigator.clipboard || !navigator.clipboard.read) {
      toast('当前浏览器不支持读取剪贴板。请按 Ctrl/⌘ + V 粘贴截图。', 'warn', 4800);
      return;
    }
    try {
      const items = await navigator.clipboard.read();
      const files = [];
      for (const item of items) {
        const type = (item.types || []).find(function (t) { return /^image\//.test(t); });
        if (!type) continue;
        const blob = await item.getType(type);
        files.push(new File([blob], 'clipboard-image.png', { type: type }));
      }
      if (!files.length) {
        toast('剪贴板里没有图片。', 'warn');
        return;
      }
      handleMoodFiles(files);
    } catch (err) {
      toast('读取剪贴板失败，请按 Ctrl/⌘ + V 粘贴。', 'warn', 4600);
    }
  }

  function openMoodUpload() {
    const input = $('#mood-upload-input');
    if (input) input.click();
  }

  async function exportMoodboard() {
    const collage = Store.read(KEYS.collage, { canvases: [], items: [] });
    const canvasMeta = (collage.canvases || []).find(function (c) { return c.id === moodState.activeId; });
    const items = moodItemsFor(moodState.activeId, collage);
    if (!canvasMeta) return;
    if (!items.length) {
      toast('这块画布还是空的，先贴一张图吧。', 'warn');
      return;
    }
    const W = 1800;
    const H = 1200;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    const board = $('.mood-board[data-board-id="' + moodState.activeId + '"]');
    const bg = board ? getComputedStyle(board).backgroundColor : '#f7efe4';
    const darkTheme = document.documentElement.getAttribute('data-theme') === 'noir';
    ctx.fillStyle = /^rgba\(0, 0, 0, 0\)$/.test(bg) ? (darkTheme ? '#2b2522' : '#f7efe4') : bg;
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    ctx.globalAlpha = darkTheme ? 0.9 : 1;
    ctx.strokeStyle = darkTheme ? 'rgba(241,231,220,.055)' : 'rgba(111,85,69,.06)';
    for (let x = 0; x < W; x += 64) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
    }
    for (let y = 0; y < H; y += 64) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    }
    ctx.restore();

    ctx.fillStyle = darkTheme ? 'rgba(241,231,220,.78)' : 'rgba(54,38,31,.74)';
    ctx.font = '500 42px Georgia, "Songti SC", serif';
    ctx.fillText(canvasMeta.title, 58, 86);
    ctx.font = '16px Arial, sans-serif';
    ctx.fillStyle = darkTheme ? 'rgba(241,231,220,.42)' : 'rgba(54,38,31,.4)';
    ctx.fillText('COLLECTED FRAGMENTS · YVONNE\'S STUDIO', 60, 112);
    ctx.textAlign = 'right';
    ctx.fillText(formatDateShort(todayKey()) + ' · ' + new Date().getFullYear(), W - 58, 86);
    ctx.textAlign = 'left';

    let failed = 0;
    for (let i = 0; i < items.length; i += 1) {
      const item = items[i];
      let objectUrl = null;
      try {
        const record = await ImageStore.get(item.imageId);
        if (!record || !record.blob) { failed += 1; continue; }
        /* SVG 素材在部分 Chrome 版本下 createImageBitmap 会失败，
           这里统一用 Blob URL + Image，既支持 SVG，也不会污染画布。 */
        objectUrl = URL.createObjectURL(record.blob);
        const img = await new Promise(function (resolve, reject) {
          const image = new Image();
          image.onload = function () { resolve(image); };
          image.onerror = function () { reject(new Error('图片解码失败')); };
          image.src = objectUrl;
        });
        const naturalWidth = img.naturalWidth || record.width || 1;
        const naturalHeight = img.naturalHeight || record.height || 1;
        const w = (Number(item.wPct) / 100) * W;
        const h = w * (naturalHeight / naturalWidth);
        const x = (Number(item.xPct) / 100) * W;
        const y = (Number(item.yPct) / 100) * H;
        ctx.save();
        ctx.translate(x + w / 2, y + h / 2);
        ctx.rotate((Number(item.rotation || 0) * Math.PI) / 180);
        ctx.shadowColor = 'rgba(56,38,31,.18)';
        ctx.shadowBlur = 22;
        ctx.shadowOffsetY = 12;
        ctx.drawImage(img, -w / 2, -h / 2, w, h);
        ctx.restore();
      } catch (err) {
        failed += 1;
      } finally {
        if (objectUrl) URL.revokeObjectURL(objectUrl);
      }
    }

    canvas.toBlob(function (blob) {
      if (!blob) {
        toast('导出失败，请重试。', 'error');
        return;
      }
      downloadBlob(blob, 'yvonne-mood-' + (canvasMeta.title || 'canvas').replace(/\s+/g, '-').toLowerCase() + '-' + todayKey() + '.png');
      toast(failed ? '已导出，' + failed + ' 张图片读取失败被跳过。' : '画布已导出 PNG', failed ? 'warn' : 'ok', 4200);
    }, 'image/png');
  }

  function removeSticker() {
    if (!moodState.selectedId) return;
    const id = moodState.selectedId;
    confirmDialog({
      title: '移除这张贴图？',
      message: '只会从当前画布移除，不会删除素材文件。',
      confirmText: '移除',
      danger: true
    }).then(function (ok) {
      if (!ok) return;
      const collage = Store.read(KEYS.collage, { items: [] });
      const item = (collage.items || []).find(function (i) { return i.id === id; });
      if (!item) return;
      collage.items = collage.items.filter(function (i) { return i.id !== id; });
      const stillUsed = collage.items.some(function (i) { return i.imageId === item.imageId; });
      Store.write(KEYS.collage, collage);
      if (!stillUsed) {
        ImageStore.remove(item.imageId).catch(function () { /* noop */ });
      }
      moodState.selectedId = null;
      renderMoodboard();
      toast('贴图已移除', 'ok');
    });
  }

  function moveStickerLayer(direction) {
    if (!moodState.selectedId) return;
    const collage = Store.read(KEYS.collage, { items: [] });
    const items = moodItemsFor(moodState.activeId, collage);
    const item = items.find(function (i) { return i.id === moodState.selectedId; });
    if (!item) return;
    if (direction === 'forward') {
      item.z = items.reduce(function (n, i) { return Math.max(n, Number(i.z) || 0); }, 0) + 1;
    } else {
      item.z = items.reduce(function (n, i) { return Math.min(n, Number(i.z) || 0); }, 0) - 1;
    }
    Store.write(KEYS.collage, collage);
    renderMoodboard();
  }

  function updateStickerElement(item) {
    if (!item) return;
    const el = $('.sticker[data-sticker-id="' + item.id + '"]');
    if (!el) return;
    el.style.left = Number(item.xPct).toFixed(3) + '%';
    el.style.top = Number(item.yPct).toFixed(3) + '%';
    el.style.width = Number(item.wPct).toFixed(3) + '%';
    el.style.setProperty('--rot', Number(item.rotation || 0).toFixed(3) + 'deg');
    el.style.setProperty('--z', Number(item.z || 1));
  }

  function syncMoodInspectorFromItem(item) {
    if (!item || moodState.selectedId !== item.id) return;
    const box = $('#mood-inspector');
    if (!box || box.hidden) return;
    const scale = box.querySelector('[data-inspector="scale"]');
    const rotate = box.querySelector('[data-inspector="rotate"]');
    if (scale) {
      scale.value = item.wPct;
      const label = scale.parentElement.querySelector('.inspector-value');
      if (label) label.textContent = Math.round(item.wPct) + '%';
    }
    if (rotate) {
      rotate.value = Math.round(item.rotation);
      const label = rotate.parentElement.querySelector('.inspector-value');
      if (label) label.textContent = Math.round(item.rotation) + '°';
    }
  }

  function interactPoint(event, fallback) {
    if (typeof event.clientX === 'number' && typeof event.clientY === 'number') {
      return { x: event.clientX, y: event.clientY };
    }
    if (typeof event.clientX0 === 'number' && typeof event.clientY0 === 'number') {
      return { x: event.clientX0 + (event.dx || 0), y: event.clientY0 + (event.dy || 0) };
    }
    if (typeof event.pageX === 'number' && typeof event.pageY === 'number') {
      return { x: event.pageX, y: event.pageY };
    }
    return fallback || { x: 0, y: 0 };
  }

  /* interact.js 接管贴图拖动 / 缩放 / 旋转；未加载时保留原生 Pointer 降级 */
  function setupMoodInteractions() {
    interactReady = false;
    if (!window.interact || typeof window.interact !== 'function') return;
    if (AppState.currentView !== 'mood') return;
    const stickers = $$('.sticker');
    if (!stickers.length) {
      interactReady = true;
      return;
    }
    try {
      stickers.forEach(function (sticker) {
        const id = sticker.getAttribute('data-sticker-id');
        const board = sticker.closest('.mood-board');
        if (!id || !board) return;
        const state = {};
        const instance = window.interact(sticker);

        instance.draggable({
          ignoreFrom: '.sticker-handle, .sticker-delete',
          dragstartThreshold: 2,
          listeners: {
            start: function () {
              const collage = Store.read(KEYS.collage, { items: [] });
              state.collage = collage;
              state.item = (collage.items || []).find(function (i) { return i.id === id; });
              if (!state.item) return;
              state.rect = board.getBoundingClientRect();
              state.moved = false;
              selectSticker(id);
            },
            move: function (event) {
              if (!state.item || !state.rect) return;
              state.moved = true;
              state.item.xPct = clamp(state.item.xPct + (event.dx / state.rect.width) * 100, 0, 100 - Number(state.item.wPct));
              state.item.yPct = clamp(state.item.yPct + (event.dy / state.rect.height) * 100, 0, 94);
              updateStickerElement(state.item);
            },
            end: function () {
              if (state.moved && state.collage) {
                Store.write(KEYS.collage, state.collage);
                renderMoodInspector();
              }
            }
          }
        });

        instance.on('tap', function () { selectSticker(id); });

        const scaleHandle = sticker.querySelector('.sticker-handle.scale');
        if (scaleHandle) {
          window.interact(scaleHandle).draggable({
            listeners: {
              start: function () {
                const collage = Store.read(KEYS.collage, { items: [] });
                state.collage = collage;
                state.item = (collage.items || []).find(function (i) { return i.id === id; });
                state.rect = board.getBoundingClientRect();
                state.moved = false;
                selectSticker(id);
              },
              move: function (event) {
                if (!state.item || !state.rect) return;
                state.moved = true;
                state.item.wPct = clamp(state.item.wPct + (event.dx / state.rect.width) * 100, 8, 82);
                updateStickerElement(state.item);
                syncMoodInspectorFromItem(state.item);
              },
              end: function () {
                if (state.moved && state.collage) {
                  Store.write(KEYS.collage, state.collage);
                  renderMoodInspector();
                }
              }
            }
          });
        }

        const rotateHandle = sticker.querySelector('.sticker-handle.rotate');
        if (rotateHandle) {
          window.interact(rotateHandle).draggable({
            listeners: {
              start: function (event) {
                const collage = Store.read(KEYS.collage, { items: [] });
                state.collage = collage;
                state.item = (collage.items || []).find(function (i) { return i.id === id; });
                if (!state.item) return;
                const rect = sticker.getBoundingClientRect();
                state.center = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
                state.startPointer = interactPoint(event, state.center);
                state.startAngle = Math.atan2(state.startPointer.y - state.center.y, state.startPointer.x - state.center.x) * 180 / Math.PI;
                state.startRotation = Number(state.item.rotation || 0);
                state.rect = board.getBoundingClientRect();
                state.moved = false;
                selectSticker(id);
              },
              move: function (event) {
                if (!state.item || !state.center) return;
                state.moved = true;
                const point = interactPoint(event, state.startPointer);
                const angle = Math.atan2(point.y - state.center.y, point.x - state.center.x) * 180 / Math.PI;
                state.item.rotation = clamp(state.startRotation + (angle - state.startAngle), -180, 180);
                updateStickerElement(state.item);
                syncMoodInspectorFromItem(state.item);
              },
              end: function () {
                if (state.moved && state.collage) {
                  Store.write(KEYS.collage, state.collage);
                  renderMoodInspector();
                }
              }
            }
          });
        }
      });
      interactReady = true;
    } catch (err) {
      interactReady = false;
      console.warn('interact.js 初始化失败，已回退到 Pointer Events：', err);
    }
  }

  function deleteStickerNow(id, element) {
    if (!id) return;
    const collage = Store.read(KEYS.collage, { items: [] });
    const item = (collage.items || []).find(function (i) { return i.id === id; });
    if (!item) return;
    const commit = function () {
      collage.items = (collage.items || []).filter(function (i) { return i.id !== id; });
      const stillUsed = collage.items.some(function (i) { return i.imageId === item.imageId; });
      Store.write(KEYS.collage, collage);
      if (!stillUsed) ImageStore.remove(item.imageId).catch(function () { /* noop */ });
      moodState.selectedId = null;
      renderMoodboard();
      toast('贴图已删除', 'ok', 2000);
    };
    if (hasGSAP() && element && !prefersReducedMotion()) {
      window.gsap.to(element, {
        scale: 0.72,
        opacity: 0,
        duration: 0.16,
        ease: 'power2.in',
        onComplete: commit
      });
    } else {
      commit();
    }
  }

  function isMoodFullscreen() {
    const view = $('#view-mood');
    return !!(view && view.classList.contains('is-fullscreen'));
  }

  function setMoodFullscreen(on) {
    const view = $('#view-mood');
    if (!view) return;
    view.classList.toggle('is-fullscreen', !!on);
    document.body.classList.toggle('mood-fullscreen-open', !!on);
    const btn = $('#mood-fullscreen-btn');
    if (btn) {
      btn.innerHTML = on ? ic('collapse') + ' 退出全屏' : ic('expand') + ' 全屏编辑';
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    }
    if (on && hasGSAP() && !prefersReducedMotion()) {
      window.gsap.fromTo(view, { opacity: 0.9 }, { opacity: 1, duration: 0.3, ease: 'power2.out' });
    }
    setTimeout(function () {
      const track = $('#mood-track');
      const canvases = Store.read(KEYS.collage, { canvases: [] }).canvases || [];
      const index = Math.max(0, canvases.findIndex(function (c) { return c.id === moodState.activeId; }));
      const slide = track ? track.querySelector('[data-slide-index="' + index + '"]') : null;
      if (track && slide) track.scrollLeft = slide.offsetLeft - track.offsetLeft;
    }, 60);
  }

  function toggleMoodFullscreen() {
    setMoodFullscreen(!isMoodFullscreen());
  }

  // 贴图拖动 / 缩放 / 旋转 —— 使用 Pointer Events，鼠标与触屏共用
  let stickerDrag = null;
  function onStickerPointerDown(event) {
    if (AppState.currentView !== 'mood') return;
    if (event.target.closest('.sticker-delete')) return;
    const handle = event.target.closest('.sticker-handle');
    const sticker = event.target.closest('.sticker');
    if (!sticker) return;
    if (event.button != null && event.button !== 0) return;
    const id = sticker.getAttribute('data-sticker-id');
    const board = sticker.closest('.mood-board');
    if (!id || !board) return;
    const collage = Store.read(KEYS.collage, { items: [] });
    const item = (collage.items || []).find(function (i) { return i.id === id; });
    if (!item) return;
    event.preventDefault();
    selectSticker(id);
    const rect = board.getBoundingClientRect();
    const centerX = rect.left + ((Number(item.xPct) + Number(item.wPct) / 2) / 100) * rect.width;
    const centerY = rect.top + (Number(item.yPct) / 100) * rect.height + (sticker.getBoundingClientRect().height / 2);
    stickerDrag = {
      id: id,
      mode: handle ? handle.getAttribute('data-handle') : 'drag',
      board: board,
      rect: rect,
      startX: event.clientX,
      startY: event.clientY,
      startItem: clone(item),
      live: collage,
      centerX: centerX,
      centerY: centerY,
      startAngle: Math.atan2(event.clientY - centerY, event.clientX - centerX) * 180 / Math.PI,
      moved: false,
      pointerId: event.pointerId
    };
    sticker.setPointerCapture && sticker.setPointerCapture(event.pointerId);
    window.addEventListener('pointermove', onStickerPointerMove);
    window.addEventListener('pointerup', onStickerPointerUp);
    window.addEventListener('pointercancel', onStickerPointerUp);
  }

  function onStickerPointerMove(event) {
    if (!stickerDrag) return;
    const drag = stickerDrag;
    const item = (drag.live.items || []).find(function (i) { return i.id === drag.id; });
    if (!item) return;
    event.preventDefault();
    drag.moved = true;
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    if (drag.mode === 'drag') {
      item.xPct = clamp(drag.startItem.xPct + (dx / drag.rect.width) * 100, 0, 100 - Number(drag.startItem.wPct));
      item.yPct = clamp(drag.startItem.yPct + (dy / drag.rect.height) * 100, 0, 94);
    } else if (drag.mode === 'scale') {
      item.wPct = clamp(drag.startItem.wPct + (dx / drag.rect.width) * 100, 8, 82);
    } else if (drag.mode === 'rotate') {
      const angle = Math.atan2(event.clientY - drag.centerY, event.clientX - drag.centerX) * 180 / Math.PI;
      item.rotation = clamp(Number(drag.startItem.rotation || 0) + (angle - drag.startAngle), -180, 180);
    }
    const el = $('.sticker[data-sticker-id="' + drag.id + '"]');
    if (el) {
      el.style.left = item.xPct + '%';
      el.style.top = item.yPct + '%';
      el.style.width = item.wPct + '%';
      el.style.setProperty('--rot', item.rotation + 'deg');
    }
    if (moodState.selectedId === drag.id && (drag.mode === 'scale' || drag.mode === 'rotate')) {
      const box = $('#mood-inspector');
      if (box) {
        const scale = box.querySelector('[data-inspector="scale"]');
        const rotate = box.querySelector('[data-inspector="rotate"]');
        if (scale) {
          scale.value = item.wPct;
          const label = scale.parentElement.querySelector('.inspector-value');
          if (label) label.textContent = Math.round(item.wPct) + '%';
        }
        if (rotate) {
          rotate.value = Math.round(item.rotation);
          const label = rotate.parentElement.querySelector('.inspector-value');
          if (label) label.textContent = Math.round(item.rotation) + '°';
        }
      }
    }
  }

  function onStickerPointerUp() {
    if (!stickerDrag) return;
    const drag = stickerDrag;
    stickerDrag = null;
    window.removeEventListener('pointermove', onStickerPointerMove);
    window.removeEventListener('pointerup', onStickerPointerUp);
    window.removeEventListener('pointercancel', onStickerPointerUp);
    if (drag.live && drag.moved) Store.write(KEYS.collage, drag.live);
    if (drag.moved) renderMoodInspector();
  }

  /* ==========================================================================
     13. 集萃室
     ========================================================================== */
  function libraryTabsHTML() {
    const tabs = [
      { id: 'sites', label: '网站导航', count: Store.read(KEYS.sites, []).length },
      { id: 'palettes', label: '风格色卡', count: Store.read(KEYS.palettes, []).length },
      { id: 'prompts', label: 'AI 提示词', count: Store.read(KEYS.prompts, []).length }
    ];
    return tabs.map(function (tab) {
      return '<button class="library-tab' + (libraryState.tab === tab.id ? ' is-active' : '') + '" type="button" data-action="library-tab" data-tab="' + tab.id + '">' +
        escapeHTML(tab.label) + '<span class="library-tab-count">' + tab.count + '</span></button>';
    }).join('');
  }

  function libraryCategories() {
    if (libraryState.tab === 'sites') return uniqueCategories(Store.read(KEYS.sites, []));
    if (libraryState.tab === 'palettes') return uniqueCategories(Store.read(KEYS.palettes, []));
    return uniqueCategories(Store.read(KEYS.prompts, []));
  }

  function uniqueCategories(items) {
    const seen = {};
    const result = [];
    (items || []).forEach(function (item) {
      const cat = item.category || '未分类';
      if (!seen[cat]) { seen[cat] = true; result.push(cat); }
    });
    result.sort(function (a, b) { return a.localeCompare(b, 'zh-Hans-CN'); });
    return result;
  }

  function renderLibrary() {
    const view = $('#view-library');
    if (!view) return;
    const cats = libraryCategories();
    if (libraryState.category !== 'all' && cats.indexOf(libraryState.category) < 0) libraryState.category = 'all';
    const catChips = '<button class="chip' + (libraryState.category === 'all' ? ' is-active' : '') + '" type="button" data-action="library-category" data-category="all">全部</button>' +
      cats.map(function (cat) {
        return '<button class="chip' + (libraryState.category === cat ? ' is-active' : '') + '" type="button" data-action="library-category" data-category="' + escapeHTML(cat) + '">' + escapeHTML(cat) + '</button>';
      }).join('');

    view.innerHTML =
      '<div class="library-top" id="module-library">' +
        '<div><p class="card-eyebrow">REFERENCE LIBRARY · 参考总库</p><h2 class="mood-header-title">把好东西收进一个地方</h2><p class="mood-header-sub">72 个站点 · 36 套色卡 · 分类提示词。全部可以自行增删改。</p></div>' +
        '<div class="library-tabs" role="tablist" aria-label="集萃室分类">' + libraryTabsHTML() + '</div>' +
      '</div>' +
      '<div class="library-toolbar">' +
        '<div class="library-search"><span class="search-icon">' + ic('search') + '</span><input id="library-search-input" type="search" placeholder="在本库中筛选…" value="' + escapeHTML(libraryState.query) + '"></div>' +
        '<div class="chip-row" id="library-cat-chips">' + catChips + '</div>' +
        '<span class="library-count" id="library-count"></span>' +
        '<button class="btn btn-sm btn-accent" type="button" data-action="library-new">' + ic('plus') + ' 新增</button>' +
      '</div>' +
      '<div id="library-results"></div>';

    renderLibraryResults();
    const input = $('#library-search-input');
    if (input) {
      input.addEventListener('input', debounce(function () {
        libraryState.query = input.value;
        renderLibraryResults();
      }, 110));
    }
  }

  function libraryFiltered() {
    const q = normalizeText(libraryState.query);
    const filter = function (item) {
      if (libraryState.category !== 'all' && item.category !== libraryState.category) return false;
      if (!q) return true;
      const hay = normalizeText([item.name || item.title, item.category, item.description || item.prompt || '', (item.tags || []).join(' '), (item.colors || []).join(' ')].join(' '));
      return hay.includes(q);
    };
    if (libraryState.tab === 'sites') return Store.read(KEYS.sites, []).filter(filter);
    if (libraryState.tab === 'palettes') return Store.read(KEYS.palettes, []).filter(filter);
    return Store.read(KEYS.prompts, []).filter(filter);
  }

  function renderLibraryResults() {
    const box = $('#library-results');
    if (!box) return;
    const items = libraryFiltered();
    const count = $('#library-count');
    const label = libraryState.tab === 'sites' ? '个站点' : libraryState.tab === 'palettes' ? '套色卡' : '条提示词';
    if (count) count.textContent = items.length + ' ' + label;
    if (!items.length) {
      box.innerHTML = emptyState('这一页暂时是空的', '换一个分类或关键词，或新建一条自己的收藏。', '新增一条', 'library-new');
      return;
    }
    if (libraryState.tab === 'sites') {
      box.innerHTML = '<div class="site-grid">' + items.map(function (site) {
        const initial = (site.name || '?').trim().charAt(0).toUpperCase();
        return '<div class="site-card" id="site-' + escapeHTML(site.id) + '">' +
          '<a class="site-main" href="' + escapeHTML(safeHttpUrl(site.url)) + '" target="_blank" rel="noopener noreferrer">' +
            '<span class="site-favicon">' + escapeHTML(initial) + '</span>' +
            '<span class="site-body"><span class="site-name">' + escapeHTML(site.name) + '</span><span class="site-cat">' + escapeHTML(site.category) + '</span><span class="site-desc">' + escapeHTML(site.description || '') + '</span></span>' +
          '</a>' +
          '<div class="site-actions"><button class="icon-btn" type="button" data-action="library-edit" data-type="site" data-id="' + escapeHTML(site.id) + '" aria-label="编辑站点">' + ic('edit') + '</button>' +
          '<button class="icon-btn is-danger" type="button" data-action="library-delete" data-type="site" data-id="' + escapeHTML(site.id) + '" aria-label="删除站点">' + ic('trash') + '</button></div>' +
        '</div>';
      }).join('') + '</div>';
    } else if (libraryState.tab === 'palettes') {
      box.innerHTML = '<div class="palette-grid">' + items.map(function (pal) {
        return '<div class="palette-card" id="palette-' + escapeHTML(pal.id) + '">' +
          '<div class="palette-swatches">' + (pal.colors || []).map(function (hex) {
            const safe = safeHex(hex);
            return '<button class="palette-swatch" type="button" style="background:' + escapeHTML(safe) + '" data-copy="' + escapeHTML(safe) + '" title="复制 ' + escapeHTML(safe) + '" aria-label="复制色值 ' + escapeHTML(safe) + '"></button>';
          }).join('') + '</div>' +
          '<div class="palette-meta"><div><div class="palette-name">' + escapeHTML(pal.name) + '</div><div class="palette-cat">' + escapeHTML(pal.category) + ' · ' + (pal.colors || []).length + ' COLORS</div></div>' +
          '<div class="palette-actions"><button class="icon-btn" type="button" data-copy="' + escapeHTML((pal.colors || []).join(', ')) + '" aria-label="复制整套色值">' + ic('copy') + '</button>' +
          '<button class="icon-btn" type="button" data-action="library-edit" data-type="palette" data-id="' + escapeHTML(pal.id) + '" aria-label="编辑色卡">' + ic('edit') + '</button>' +
          '<button class="icon-btn is-danger" type="button" data-action="library-delete" data-type="palette" data-id="' + escapeHTML(pal.id) + '" aria-label="删除色卡">' + ic('trash') + '</button></div></div>' +
        '</div>';
      }).join('') + '</div>';
    } else {
      box.innerHTML = '<div class="prompt-list">' + items.map(function (prompt) {
        return '<div class="prompt-card" id="prompt-' + escapeHTML(prompt.id) + '">' +
          '<div class="prompt-top"><div><div class="prompt-title">' + escapeHTML(prompt.title) + '</div><div class="prompt-cat">' + escapeHTML(prompt.category) + '</div></div>' +
          '<div class="prompt-actions"><button class="icon-btn" type="button" data-copy="' + escapeHTML(prompt.prompt) + '" aria-label="复制提示词">' + ic('copy') + '</button>' +
          '<button class="icon-btn" type="button" data-action="library-edit" data-type="prompt" data-id="' + escapeHTML(prompt.id) + '" aria-label="编辑提示词">' + ic('edit') + '</button>' +
          '<button class="icon-btn is-danger" type="button" data-action="library-delete" data-type="prompt" data-id="' + escapeHTML(prompt.id) + '" aria-label="删除提示词">' + ic('trash') + '</button></div></div>' +
          '<p class="prompt-text">' + escapeHTML(prompt.prompt) + '</p>' +
          '<div class="prompt-foot"><div class="prompt-tags">' + (prompt.tags || []).map(function (tag) { return '<span class="prompt-tag">' + escapeHTML(tag) + '</span>'; }).join('') + '</div>' +
          '<button class="text-btn" type="button" data-copy="' + escapeHTML(prompt.prompt) + '">复制 ' + ic('copy') + '</button></div>' +
        '</div>';
      }).join('') + '</div>';
    }
  }

  function openLibraryModal(type, id) {
    const key = type === 'site' ? KEYS.sites : type === 'palette' ? KEYS.palettes : KEYS.prompts;
    const list = Store.read(key, []);
    const existing = list.find(function (item) { return item.id === id; });
    const isEdit = !!existing;
    const typeLabel = type === 'site' ? '站点' : type === 'palette' ? '色卡' : '提示词';
    const cats = uniqueCategories(type === 'site' ? Store.read(KEYS.sites, []) : type === 'palette' ? Store.read(KEYS.palettes, []) : Store.read(KEYS.prompts, []));
    const datalist = cats.map(function (cat) { return '<option value="' + escapeHTML(cat) + '">'; }).join('');
    let body = '';
    if (type === 'site') {
      const site = existing || { name: '', url: '', category: cats[0] || '灵感采集', description: '' };
      body = '<form id="library-form" class="form-grid">' +
        '<div class="form-field full"><label class="form-label" for="lib-name">站点名称</label><input class="form-input" id="lib-name" name="name" required maxlength="60" value="' + escapeHTML(site.name) + '"></div>' +
        '<div class="form-field full"><label class="form-label" for="lib-url">网址</label><input class="form-input" id="lib-url" name="url" required placeholder="https://" value="' + escapeHTML(site.url) + '"><p class="form-hint">只接受 http / https 地址；会以新标签打开。</p></div>' +
        '<div class="form-field full"><label class="form-label" for="lib-category">分类</label><input class="form-input" id="lib-category" name="category" list="lib-cat-list" required value="' + escapeHTML(site.category) + '"><datalist id="lib-cat-list">' + datalist + '</datalist></div>' +
        '<div class="form-field full"><label class="form-label" for="lib-desc">一句话描述</label><textarea class="form-textarea" id="lib-desc" name="description" maxlength="180">' + escapeHTML(site.description || '') + '</textarea></div>' +
        '</form>';
    } else if (type === 'palette') {
      const pal = existing || { name: '', category: cats[0] || '柔雾粉彩', colors: ['#F6EDE9', '#E8C9C4', '#C98F92', '#7D5B62', '#2E2426'] };
      body = '<form id="library-form" class="form-grid">' +
        '<div class="form-field"><label class="form-label" for="lib-name">色卡名称</label><input class="form-input" id="lib-name" name="name" required maxlength="40" value="' + escapeHTML(pal.name) + '"></div>' +
        '<div class="form-field"><label class="form-label" for="lib-category">分类</label><input class="form-input" id="lib-category" name="category" list="lib-cat-list" required value="' + escapeHTML(pal.category) + '"><datalist id="lib-cat-list">' + datalist + '</datalist></div>' +
        '<div class="form-field full"><label class="form-label">颜色（至少 3 个，最多 6 个）</label><div id="palette-colors" class="palette-editor"></div><button class="text-btn" type="button" id="palette-add-color">+ 再加一个颜色</button></div>' +
        '</form>';
    } else {
      const prompt = existing || { title: '', category: cats[0] || '插画风格', prompt: '', tags: [] };
      body = '<form id="library-form" class="form-grid">' +
        '<div class="form-field"><label class="form-label" for="lib-name">提示词标题</label><input class="form-input" id="lib-name" name="name" required maxlength="80" value="' + escapeHTML(prompt.title) + '"></div>' +
        '<div class="form-field"><label class="form-label" for="lib-category">分类</label><input class="form-input" id="lib-category" name="category" list="lib-cat-list" required value="' + escapeHTML(prompt.category) + '"><datalist id="lib-cat-list">' + datalist + '</datalist></div>' +
        '<div class="form-field full"><label class="form-label" for="lib-prompt">提示词正文</label><textarea class="form-textarea" id="lib-prompt" name="prompt" required maxlength="2000" style="min-height:150px">' + escapeHTML(prompt.prompt) + '</textarea></div>' +
        '<div class="form-field full"><label class="form-label" for="lib-tags">标签（逗号分隔）</label><input class="form-input" id="lib-tags" name="tags" value="' + escapeHTML((prompt.tags || []).join(', ')) + '"></div>' +
        '</form>';
    }

    Modal.open({
      eyebrow: isEdit ? 'EDIT ' + type.toUpperCase() : 'NEW ' + type.toUpperCase(),
      title: (isEdit ? '编辑' : '新增') + typeLabel,
      body: body,
      footer: (isEdit ? '<button class="btn btn-danger btn-sm modal-footer-left" type="button" id="library-delete">删除</button>' : '') +
        '<button class="btn btn-ghost" type="button" data-modal-close="1">取消</button>' +
        '<button class="btn btn-accent" type="submit" form="library-form">保存</button>',
      onMount: function (content, footer, api) {
        const form = $('#library-form');
        if (type === 'palette') {
          const wrap = $('#palette-colors');
          const addColorRow = function (hex) {
            if (wrap.children.length >= 6) return;
            const row = document.createElement('div');
            row.className = 'color-edit-row';
            const safe = isHex(hex) ? hex : '#F6EDE9';
            row.innerHTML = '<input type="color" value="' + safe + '"><input class="form-input hex-input" type="text" maxlength="7" value="' + safe.toUpperCase() + '"><button class="icon-btn is-danger" type="button" aria-label="移除">' + ic('close') + '</button>';
            const color = row.querySelector('input[type="color"]');
            const text = row.querySelector('.hex-input');
            color.addEventListener('input', function () { text.value = color.value.toUpperCase(); });
            text.addEventListener('input', function () {
              const normalized = normalizeHex(text.value);
              if (normalized) color.value = normalized;
            });
            row.querySelector('button').addEventListener('click', function () {
              if (wrap.children.length <= 3) { toast('至少保留 3 个颜色。', 'warn'); return; }
              row.remove();
            });
            wrap.appendChild(row);
          };
          (existing && Array.isArray(existing.colors) ? existing.colors : ['#F6EDE9', '#E8C9C4', '#C98F92', '#7D5B62', '#2E2426']).forEach(addColorRow);
          $('#palette-add-color').addEventListener('click', function () { addColorRow('#D8C7B3'); });
        }
        form.addEventListener('submit', function (e) {
          e.preventDefault();
          const nameEl = field(form, 'name');
          const categoryEl = field(form, 'category');
          const name = nameEl.value.trim();
          const category = categoryEl.value.trim();
          if (!name) { toast('写一个名称。', 'warn'); nameEl.focus(); return; }
          if (!category) { toast('写一个分类。', 'warn'); categoryEl.focus(); return; }
          const now = nowISO();
          let next;
          if (type === 'site') {
            let url = field(form, 'url').value.trim();
            if (!/^https?:\/\//i.test(url)) url = 'https://' + url;
            try {
              const parsed = new URL(url);
              if (!/^https?:$/.test(parsed.protocol)) throw new Error('协议不支持');
              url = parsed.href;
            } catch (err) {
              toast('网址格式不正确，请填写完整的 http/https 地址。', 'error');
              return;
            }
            next = {
              id: existing ? existing.id : uid('site'),
              name: name,
              url: url,
              category: category,
              description: field(form, 'description').value.trim(),
              order: existing ? existing.order : list.length,
              createdAt: existing ? existing.createdAt : now,
              updatedAt: now
            };
          } else if (type === 'palette') {
            const colors = $$('#palette-colors .hex-input').map(function (input) { return normalizeHex(input.value); }).filter(Boolean);
            if (colors.length < 3) { toast('至少需要 3 个有效色值。', 'warn'); return; }
            next = {
              id: existing ? existing.id : uid('palette'),
              name: name,
              category: category,
              tags: [category],
              colors: colors.slice(0, 6),
              createdAt: existing ? existing.createdAt : now,
              updatedAt: now
            };
          } else {
            const promptEl = field(form, 'prompt');
            const promptText = promptEl.value.trim();
            if (!promptText) { toast('提示词正文不能为空。', 'warn'); promptEl.focus(); return; }
            next = {
              id: existing ? existing.id : uid('prompt'),
              title: name,
              category: category,
              prompt: promptText,
              tags: field(form, 'tags').value.split(/[,，]/).map(function (s) { return s.trim(); }).filter(Boolean),
              createdAt: existing ? existing.createdAt : now,
              updatedAt: now
            };
          }
          const current = Store.read(key, []);
          if (existing) {
            const index = current.findIndex(function (item) { return item.id === existing.id; });
            if (index >= 0) current[index] = next;
            else current.push(next);
          } else {
            current.push(next);
          }
          Store.write(key, current);
          libraryState.category = 'all';
          libraryState.query = '';
          api.close();
          renderLibrary();
          toast(typeLabel + (isEdit ? '已更新' : '已添加'), 'ok');
        });

        const deleteBtn = $('#library-delete');
        if (deleteBtn) {
          deleteBtn.addEventListener('click', function () {
            api.close();
            confirmDialog({
              title: '删除这条' + typeLabel + '？',
              message: '「' + (existing.name || existing.title) + '」会从本地资料库移除。',
              confirmText: '删除',
              danger: true
            }).then(function (ok) {
              if (!ok) return;
              const current = Store.read(key, []).filter(function (item) { return item.id !== id; });
              Store.write(key, current);
              renderLibrary();
              toast(typeLabel + '已删除', 'ok');
            });
          });
        }
      }
    });
  }

  /* ==========================================================================
     14. 风向
     ========================================================================== */
  function renderTrends() {
    const view = $('#view-trends');
    if (!view) return;
    const cache = Store.read(KEYS.trend, D.TREND_SEED);
    const coy = cache.colorOfYear || D.TREND_SEED.colorOfYear;
    const coyHex = safeHex(coy.hex);
    const profiles = cache.profiles || [];
    const textColor = contrastOn(coyHex);
    const updated = formatDateTime(cache.updatedAt);
    const sourceLabel = cache.source === 'remote' ? '远程同步' : '离线缓存';
    const styleCards = profiles.map(function (profile, index) {
      return '<article class="style-card" id="style-' + escapeHTML(profile.id) + '">' +
        '<div class="style-card-top"><span class="style-index">' + pad(index + 1) + ' / 08</span><button class="icon-btn" type="button" data-action="view-style" data-style-id="' + escapeHTML(profile.id) + '" aria-label="查看完整档案">' + ic('arrow-right') + '</button></div>' +
        '<h3 class="style-name">' + escapeHTML(profile.name) + '</h3><p class="style-cn">' + escapeHTML(profile.cnName) + '</p>' +
        '<p class="style-tagline">' + escapeHTML(profile.tagline) + '</p>' +
        '<div class="style-palette">' + (profile.colors || []).map(function (hex) { return '<i style="background:' + escapeHTML(safeHex(hex)) + '"></i>'; }).join('') + '</div>' +
        '<div class="style-keywords">' + (profile.keywords || []).slice(0, 4).map(function (kw) { return '<span class="style-keyword">' + escapeHTML(kw) + '</span>'; }).join('') + '</div>' +
        '<p class="style-count">字体：' + escapeHTML(profile.typography) + '</p>' +
        '<p class="style-count">材质：' + escapeHTML(profile.material) + '</p>' +
      '</article>';
    }).join('');

    view.innerHTML =
      '<div class="trend-top"><div><p class="card-eyebrow">TRENDS · 风向情报</p><h2 class="mood-header-title">正在发生的审美</h2><p class="mood-header-sub">年度色与八份风格档案；优先读取本地缓存，接口可替换。</p></div>' +
        '<div class="row wrap"><span class="trend-status"><i class="trend-status-dot"></i>' + escapeHTML(sourceLabel) + ' · ' + escapeHTML(updated) + '</span><button class="btn btn-sm btn-ghost" type="button" data-action="trends-refresh">' + ic('wind') + ' 更新情报</button></div></div>' +
      '<article class="card color-hero" id="module-trend-color">' +
        '<div class="color-hero-swatch" style="--coy:' + escapeHTML(coyHex) + ';color:' + textColor + '">' +
          '<div class="coy-top"><span class="coy-year">COLOR OF THE YEAR · ' + escapeHTML(String(cache.year || '')) + '</span><span class="coy-pantone">' + escapeHTML(coy.pantone || '') + '</span></div>' +
          '<div><div class="coy-name">' + escapeHTML(coy.name) + '</div><div class="coy-cn">' + escapeHTML(coy.cnName) + '</div><div class="coy-hex">' + escapeHTML(coyHex) + '<button class="coy-copy" type="button" data-copy="' + escapeHTML(coyHex) + '">复制色值</button></div></div>' +
        '</div>' +
        '<div class="color-hero-copy"><p class="coy-eyebrow">A QUIET WHITE FOR A LOUD WORLD</p><p class="coy-story">' + escapeHTML(coy.story) + '</p>' +
          '<div class="coy-source">来源：' + (coy.sourceUrl ? '<a href="' + escapeHTML(coy.sourceUrl) + '" target="_blank" rel="noopener noreferrer">' + escapeHTML(coy.sourceName || '原始来源') + '</a>' : escapeHTML(coy.sourceName || '本地缓存')) + ' · ' + escapeHTML(coy.publishedAt || '') + '</div>' +
        '</div>' +
      '</article>' +
      '<div class="row-between" style="margin-bottom:11px"><div><p class="card-eyebrow" id="module-trend-styles">STYLE ARCHIVE</p><h3 class="card-title" style="margin-top:2px">八份风格档案</h3></div><span class="summary-count">' + profiles.length + ' / 8</span></div>' +
      '<div class="style-grid">' + styleCards + '</div>' +
      '<p class="mood-tip" style="margin-top:14px">' + ic('info') + ' 页面优先展示本地缓存。接口未配置或请求失败时会保留缓存，不阻断浏览；接入位置见 data.js 的 TREND_CONFIG.endpoint。</p>';

    initTrendsReveal();
  }

  let trendsRevealObserver = null;

  function initTrendsReveal() {
    if (trendsRevealObserver) {
      trendsRevealObserver.disconnect();
      trendsRevealObserver = null;
    }
    if (!hasGSAP() || prefersReducedMotion() || !('IntersectionObserver' in window)) return;
    const cards = $$('#view-trends .color-hero, #view-trends .style-card');
    if (!cards.length) return;
    const gsap = window.gsap;
    gsap.set(cards, { opacity: 0, y: 18 });
    trendsRevealObserver = new IntersectionObserver(function (entries) {
      const visible = entries.filter(function (entry) { return entry.isIntersecting; }).map(function (entry) { return entry.target; });
      if (!visible.length) return;
      visible.forEach(function (card) { trendsRevealObserver.unobserve(card); });
      gsap.to(visible, {
        opacity: 1,
        y: 0,
        duration: 0.52,
        stagger: 0.065,
        ease: 'power3.out',
        onComplete: function () {
          gsap.set(visible, { clearProps: 'transform' });
        }
      });
    }, { threshold: 0.08, rootMargin: '0px 0px -36px 0px' });
    cards.forEach(function (card) { trendsRevealObserver.observe(card); });
  }

  function openStyleDetail(styleId) {
    const cache = Store.read(KEYS.trend, D.TREND_SEED);
    const profile = (cache.profiles || []).find(function (p) { return p.id === styleId; });
    if (!profile) return;
    Modal.open({
      eyebrow: 'STYLE ARCHIVE · ' + escapeHTML(profile.name),
      title: profile.name + ' · ' + profile.cnName,
      wide: true,
      body: '<p class="modal-copy" style="font-family:var(--font-serif);font-size:18px;line-height:1.7;color:var(--ink)">' + escapeHTML(profile.description) + '</p>' +
        '<div class="style-palette" style="height:34px;margin:16px 0 7px;border-radius:5px">' + (profile.colors || []).map(function (hex) { return '<i style="background:' + escapeHTML(safeHex(hex)) + '" title="' + escapeHTML(safeHex(hex)) + '"></i>'; }).join('') + '</div>' +
        '<div class="prompt-tags" style="margin-bottom:14px">' + (profile.colors || []).map(function (hex) { const safe = safeHex(hex); return '<button class="prompt-tag" type="button" data-copy="' + escapeHTML(safe) + '">' + escapeHTML(safe) + '</button>'; }).join('') + '</div>' +
        '<div class="settings-grid">' +
          '<div class="detail-pair"><span class="micro">关键词</span><p>' + escapeHTML((profile.keywords || []).join(' · ')) + '</p></div>' +
          '<div class="detail-pair"><span class="micro">字体</span><p>' + escapeHTML(profile.typography) + '</p></div>' +
          '<div class="detail-pair"><span class="micro">材质</span><p>' + escapeHTML(profile.material) + '</p></div>' +
          '<div class="detail-pair"><span class="micro">版式</span><p>' + escapeHTML(profile.layout) + '</p></div>' +
          '<div class="detail-pair full"><span class="micro">AI 提示词提示</span><p class="mono" style="font-size:10.5px">' + escapeHTML(profile.promptTip) + '</p></div>' +
        '</div>',
      footer: '<button class="btn btn-ghost" type="button" data-modal-close="1">关闭</button><button class="btn btn-accent" type="button" data-copy="' + escapeHTML(profile.promptTip) + '">复制提示词</button>'
    });
  }

  async function refreshTrends() {
    const config = D.TREND_CONFIG || {};
    const cache = Store.read(KEYS.trend, D.TREND_SEED);
    if (!config.endpoint) {
      toast('尚未配置远程接口，当前展示本地缓存。可在 data.js 的 TREND_CONFIG.endpoint 接入。', 'warn', 5200);
      return;
    }
    const button = $('[data-action="trends-refresh"]');
    if (button) { button.disabled = true; button.innerHTML = ic('wind') + ' 更新中…'; }
    const controller = new AbortController();
    const timer = setTimeout(function () { controller.abort(); }, config.timeoutMs || 6000);
    try {
      const response = await fetch(config.endpoint, {
        method: 'GET',
        headers: Object.assign({ Accept: 'application/json' }, config.headers || {}),
        cache: 'no-store',
        signal: controller.signal
      });
      clearTimeout(timer);
      if (!response.ok) throw new Error('HTTP ' + response.status);
      const payload = await response.json();
      if (!payload || !payload.colorOfYear || !Array.isArray(payload.profiles)) {
        throw new Error('接口数据结构不符合要求');
      }
      const profiles = payload.profiles.filter(function (profile) {
        return profile && profile.id && profile.name && profile.cnName && Array.isArray(profile.colors) && profile.colors.length >= 3;
      }).slice(0, 8);
      if (profiles.length < 8) {
        throw new Error('接口至少需要 8 份完整的风格档案');
      }
      payload.profiles = profiles;
      if (!isHex(payload.colorOfYear.hex)) {
        throw new Error('年度色 hex 格式不正确');
      }
      const next = Object.assign({}, payload, {
        updatedAt: nowISO(),
        source: 'remote',
        lastError: ''
      });
      Store.write(KEYS.trend, next);
      renderTrends();
      toast('风向情报已更新', 'ok');
    } catch (err) {
      clearTimeout(timer);
      const next = Object.assign({}, cache, {
        lastError: err.name === 'AbortError' ? '请求超时' : err.message
      });
      Store.write(KEYS.trend, next, { silent: true });
      renderTrends();
      toast('更新失败，已保留本地缓存：' + (next.lastError || '网络错误'), 'warn', 5600);
    } finally {
      if (button) { button.disabled = false; button.innerHTML = ic('wind') + ' 更新情报'; }
    }
  }

  /* ==========================================================================
     15. 画室
     ========================================================================== */
  const studioState = {
    ready: false,
    canvas: null,
    ctx: null,
    shell: null,
    color: '#2B2320',
    size: 5,
    brushType: 'pen',
    eraser: false,
    drawing: false,
    pointerId: null,
    lastPoint: null,
    dpr: 1,
    saveTimer: null,
    loaded: false
  };

  const STUDIO_BRUSHES = [
    { id: 'pen', name: '圆笔', en: 'ROUND PEN', icon: 'pen', widthScale: 1, alpha: 1, composite: 'source-over', mode: 'line' },
    { id: 'marker', name: '马克笔', en: 'MARKER', icon: 'brush', widthScale: 2.2, alpha: 0.42, composite: 'source-over', mode: 'line' },
    { id: 'highlighter', name: '荧光笔', en: 'HIGHLIGHTER', icon: 'spark', widthScale: 3.4, alpha: 0.46, composite: 'multiply', mode: 'line' },
    { id: 'airbrush', name: '喷枪', en: 'AIRBRUSH', icon: 'spark', widthScale: 2.2, alpha: 0.18, composite: 'source-over', mode: 'spray' }
  ];

  function activeBrush() {
    return STUDIO_BRUSHES.find(function (b) { return b.id === studioState.brushType; }) || STUDIO_BRUSHES[0];
  }

  const STUDIO_COLORS = ['#2B2320', '#7A4A50', '#B87882', '#C99A63', '#7C8A6E', '#5B7384', '#8B6E9B', '#E6D7C3', '#FFFFFF', '#A64A4A', '#4A6C6B', '#D2A6AA'];

  function renderStudio() {
    const view = $('#view-studio');
    if (!view) return;
    if (!studioState.ready) {
      view.innerHTML =
        '<div class="studio-layout" id="module-studio">' +
          '<section class="card studio-canvas-card">' +
            '<div class="canvas-shell" id="sketch-shell"><canvas id="sketch-canvas" aria-label="手绘涂鸦画布"></canvas><span class="canvas-badge">AUTO-SAVED LOCALLY</span></div>' +
            '<div class="row-between" style="margin-top:11px"><span class="mood-hint" id="studio-save-state">准备画布…</span><span class="mood-hint">PNG EXPORT · 4:3</span></div>' +
          '</section>' +
          '<aside class="studio-side">' +
            '<section class="card studio-panel">' +
              '<div class="studio-label">画笔类型 <span id="studio-brush-label">圆笔</span></div>' +
              '<div class="brush-type-grid" id="studio-brushes">' +
                STUDIO_BRUSHES.map(function (brush) {
                  return '<button class="brush-type' + (brush.id === studioState.brushType ? ' is-active' : '') + '" type="button" data-brush-type="' + brush.id + '" aria-pressed="' + (brush.id === studioState.brushType ? 'true' : 'false') + '">' +
                    ic(brush.icon) + '<span class="brush-type-copy"><b>' + escapeHTML(brush.name) + '</b><span class="brush-type-en">' + escapeHTML(brush.en) + '</span></span></button>';
                }).join('') +
              '</div>' +
              '<p class="form-hint">马克笔半透明粗线；荧光笔使用 multiply 叠色；喷枪以随机点阵构建柔和颗粒。</p>' +
            '</section>' +
            '<section class="card studio-panel">' +
              '<div class="studio-label">画笔颜色 <span id="studio-color-label">#2B2320</span></div>' +
              '<div class="swatch-grid" id="studio-swatches">' + STUDIO_COLORS.map(function (hex) {
                return '<button class="paint-swatch' + (hex === studioState.color ? ' is-active' : '') + '" type="button" style="--swatch:' + hex + '" data-studio-color="' + hex + '" aria-label="画笔颜色 ' + hex + '"></button>';
              }).join('') + '</div>' +
              '<div class="color-input-wrap"><input id="studio-color-input" type="color" value="' + studioState.color + '" aria-label="自定义画笔颜色"><span>自定义颜色</span></div>' +
            '</section>' +
            '<section class="card studio-panel">' +
              '<div class="studio-label">笔触粗细 <span id="studio-size-label">5 px</span></div>' +
              '<input class="brush-range" id="studio-size" type="range" min="1" max="40" step="1" value="' + studioState.size + '" aria-label="笔触粗细">' +
              '<div class="brush-preview"><span class="brush-dot" id="studio-brush-dot"></span><span id="studio-brush-text">柔边圆笔 · 5 px</span></div>' +
              '<div class="tool-buttons" style="margin-top:9px"><button class="tool-btn" type="button" id="studio-eraser">' + ic('eraser') + ' 橡皮擦</button><button class="tool-btn" type="button" id="studio-clear">' + ic('trash') + ' 清空</button></div>' +
              '<div class="studio-actions"><button class="btn btn-ghost btn-sm" type="button" id="studio-save">' + ic('save') + ' 保存 PNG</button><button class="btn btn-accent btn-sm" type="button" id="studio-export">' + ic('download') + ' 导出</button></div>' +
              '<p class="studio-note">画完会自动保存到本机 IndexedDB；刷新或关闭页面后仍会恢复。清空与导出都在本地完成。</p>' +
            '</section>' +
          '</aside>' +
        '</div>';
      studioState.ready = true;
      setupStudio();
    }
    updateStudioUI();
  }

  function setupStudio() {
    const canvas = $('#sketch-canvas');
    const shell = $('#sketch-shell');
    if (!canvas || !shell) return;
    studioState.canvas = canvas;
    studioState.shell = shell;
    studioState.ctx = canvas.getContext('2d');
    resizeSketchCanvas(false);
    if (window.ResizeObserver) {
      const ro = new ResizeObserver(function () { resizeSketchCanvas(true); });
      ro.observe(shell);
    } else {
      window.addEventListener('resize', debounce(function () { resizeSketchCanvas(true); }, 180));
    }

    canvas.addEventListener('pointerdown', startSketch);
    canvas.addEventListener('pointermove', moveSketch);
    canvas.addEventListener('pointerup', endSketch);
    canvas.addEventListener('pointercancel', endSketch);
    canvas.addEventListener('pointerleave', function (e) {
      if (studioState.drawing && e.buttons === 0) endSketch(e);
    });

    $('#studio-eraser').addEventListener('click', function () {
      studioState.eraser = !studioState.eraser;
      updateStudioUI();
    });
    const brushGrid = $('#studio-brushes');
    if (brushGrid) {
      brushGrid.addEventListener('click', function (event) {
        const btn = event.target.closest('[data-brush-type]');
        if (!btn) return;
        const type = btn.getAttribute('data-brush-type');
        if (!STUDIO_BRUSHES.some(function (b) { return b.id === type; })) return;
        studioState.brushType = type;
        studioState.eraser = false;
        updateStudioUI();
      });
    }
    $('#studio-clear').addEventListener('click', clearSketch);
    $('#studio-save').addEventListener('click', function () { saveSketch(true); });
    $('#studio-export').addEventListener('click', exportSketch);
    $('#studio-size').addEventListener('input', function (e) {
      studioState.size = Number(e.target.value);
      updateStudioUI();
    });
    $('#studio-color-input').addEventListener('input', function (e) {
      studioState.color = e.target.value.toUpperCase();
      studioState.eraser = false;
      updateStudioUI();
    });
    $('#studio-swatches').addEventListener('click', function (e) {
      const btn = e.target.closest('[data-studio-color]');
      if (!btn) return;
      studioState.color = btn.getAttribute('data-studio-color');
      studioState.eraser = false;
      updateStudioUI();
    });

    SketchStore.load().then(function (record) {
      if (record && record.blob && studioState.ctx) {
        const url = URL.createObjectURL(record.blob);
        const img = new Image();
        img.onload = function () {
          const rect = studioState.shell.getBoundingClientRect();
          studioState.ctx.drawImage(img, 0, 0, rect.width, rect.height);
          URL.revokeObjectURL(url);
          studioState.loaded = true;
          const note = $('#studio-save-state');
          if (note) note.textContent = '已恢复上次画作 · ' + formatDateTime(record.updatedAt);
        };
        img.onerror = function () {
          URL.revokeObjectURL(url);
          studioState.loaded = true;
        };
        img.src = url;
      } else {
        studioState.loaded = true;
        const note = $('#studio-save-state');
        if (note) note.textContent = '空白画布 · 从第一笔开始';
      }
    }).catch(function () {
      studioState.loaded = true;
      const note = $('#studio-save-state');
      if (note) note.textContent = 'IndexedDB 不可用 · 本次画作只在当前页面';
    });
  }

  function resizeSketchCanvas(preserve) {
    const canvas = studioState.canvas;
    const shell = studioState.shell;
    if (!canvas || !shell) return;
    const rect = shell.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.round(rect.width * dpr);
    const height = Math.round(rect.height * dpr);
    if (canvas.width === width && canvas.height === height) return;
    let old = null;
    if (preserve && canvas.width && canvas.height) {
      old = document.createElement('canvas');
      old.width = canvas.width;
      old.height = canvas.height;
      old.getContext('2d').drawImage(canvas, 0, 0);
    }
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    studioState.ctx = ctx;
    studioState.dpr = dpr;
    if (old) ctx.drawImage(old, 0, 0, rect.width, rect.height);
  }

  function updateStudioUI() {
    if (!studioState.ready) return;
    const sizeLabel = $('#studio-size-label');
    const colorLabel = $('#studio-color-label');
    const dot = $('#studio-brush-dot');
    const text = $('#studio-brush-text');
    const eraser = $('#studio-eraser');
    const colorInput = $('#studio-color-input');
    const sizeInput = $('#studio-size');
    const brush = activeBrush();
    const brushLabel = $('#studio-brush-label');
    if (brushLabel) brushLabel.textContent = studioState.eraser ? '橡皮擦' : brush.name;
    if (sizeLabel) sizeLabel.textContent = studioState.size + ' px';
    if (colorLabel) colorLabel.textContent = studioState.color;
    if (dot) {
      const effective = studioState.eraser ? studioState.size : studioState.size * brush.widthScale;
      dot.style.setProperty('--size', Math.min(34, Math.max(2, effective)) + 'px');
      dot.style.setProperty('--brush', studioState.eraser ? 'var(--ink-faint)' : studioState.color);
      dot.style.opacity = studioState.eraser ? '0.85' : String(brush.alpha);
    }
    if (text) {
      text.textContent = studioState.eraser
        ? '橡皮擦 · ' + studioState.size + ' px'
        : brush.name + ' · ' + Math.round(studioState.size * brush.widthScale) + ' px';
    }
    if (eraser) eraser.classList.toggle('is-active', studioState.eraser);
    if (colorInput && colorInput.value.toUpperCase() !== studioState.color) colorInput.value = studioState.color;
    if (sizeInput && Number(sizeInput.value) !== studioState.size) sizeInput.value = studioState.size;
    $$('#studio-swatches .paint-swatch').forEach(function (btn) {
      btn.classList.toggle('is-active', !studioState.eraser && btn.getAttribute('data-studio-color') === studioState.color);
    });
    $$('#studio-brushes .brush-type').forEach(function (btn) {
      const active = !studioState.eraser && btn.getAttribute('data-brush-type') === studioState.brushType;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    const shell = studioState.shell;
    if (shell) shell.classList.toggle('is-erasing', studioState.eraser);
  }

  function sketchPoint(event) {
    const rect = studioState.canvas.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  function startSketch(event) {
    if (event.button != null && event.button !== 0) return;
    event.preventDefault();
    const point = sketchPoint(event);
    studioState.drawing = true;
    studioState.pointerId = event.pointerId;
    studioState.lastPoint = point;
    try { studioState.canvas.setPointerCapture(event.pointerId); } catch (err) { /* noop */ }
    const ctx = studioState.ctx;
    const brush = activeBrush();
    if (studioState.eraser) {
      ctx.save();
      ctx.globalCompositeOperation = 'destination-out';
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#000';
      ctx.beginPath();
      ctx.arc(point.x, point.y, Math.max(0.5, studioState.size / 2), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }
    if (brush.mode === 'spray') {
      sprayAt(point);
      return;
    }
    ctx.save();
    ctx.globalCompositeOperation = brush.composite;
    ctx.globalAlpha = brush.alpha;
    ctx.fillStyle = studioState.color;
    ctx.beginPath();
    ctx.arc(point.x, point.y, Math.max(0.5, (studioState.size * brush.widthScale) / 2), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function moveSketch(event) {
    if (!studioState.drawing) return;
    event.preventDefault();
    const point = sketchPoint(event);
    drawSketchSegment(studioState.lastPoint, point);
    studioState.lastPoint = point;
  }

  function sprayAt(point) {
    const ctx = studioState.ctx;
    if (!ctx) return;
    const brush = activeBrush();
    const radius = Math.max(4, studioState.size * brush.widthScale);
    const dots = Math.max(10, Math.round(studioState.size * 3.4));
    ctx.save();
    ctx.globalCompositeOperation = brush.composite;
    ctx.fillStyle = studioState.color;
    for (let i = 0; i < dots; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const distance = Math.sqrt(Math.random()) * radius;
      const dotRadius = Math.max(0.5, studioState.size * (0.08 + Math.random() * 0.18));
      ctx.globalAlpha = brush.alpha * (0.35 + Math.random() * 0.65);
      ctx.beginPath();
      ctx.arc(point.x + Math.cos(angle) * distance, point.y + Math.sin(angle) * distance, dotRadius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawSketchSegment(from, to) {
    const ctx = studioState.ctx;
    if (!ctx) return;
    const brush = activeBrush();
    if (!studioState.eraser && brush.mode === 'spray') {
      const dx = to.x - from.x;
      const dy = to.y - from.y;
      const distance = Math.sqrt(dx * dx + dy * dy);
      const steps = Math.max(1, Math.ceil(distance / 4));
      for (let i = 1; i <= steps; i += 1) {
        const t = i / steps;
        sprayAt({ x: from.x + dx * t, y: from.y + dy * t });
      }
      return;
    }
    ctx.save();
    ctx.globalCompositeOperation = studioState.eraser ? 'destination-out' : brush.composite;
    ctx.globalAlpha = studioState.eraser ? 1 : brush.alpha;
    ctx.strokeStyle = studioState.color;
    ctx.fillStyle = studioState.color;
    ctx.lineWidth = studioState.eraser ? studioState.size * 1.35 : studioState.size * brush.widthScale;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    const midX = (from.x + to.x) / 2;
    const midY = (from.y + to.y) / 2;
    ctx.quadraticCurveTo(from.x, from.y, midX, midY);
    ctx.stroke();
    ctx.restore();
  }

  function endSketch() {
    if (!studioState.drawing) return;
    studioState.drawing = false;
    studioState.pointerId = null;
    studioState.lastPoint = null;
    scheduleSketchSave();
  }

  function scheduleSketchSave() {
    clearTimeout(studioState.saveTimer);
    studioState.saveTimer = setTimeout(function () { saveSketch(false); }, 420);
  }

  function saveSketch(showToast) {
    if (!studioState.canvas) return;
    studioState.canvas.toBlob(function (blob) {
      if (!blob) return;
      SketchStore.save(blob).then(function () {
        const note = $('#studio-save-state');
        if (note) note.textContent = '已保存 · ' + formatDateTime(nowISO());
        if (showToast) toast('画作已保存到本地', 'ok', 2200);
      }).catch(function (err) {
        if (showToast) toast('保存失败：' + err.message, 'error');
      });
    }, 'image/png');
  }

  function clearSketch() {
    confirmDialog({
      title: '清空画布？',
      message: '这块画布上的内容会被清除，且不能撤销。',
      confirmText: '清空',
      danger: true
    }).then(function (ok) {
      if (!ok) return;
      const rect = studioState.shell.getBoundingClientRect();
      const dpr = studioState.dpr;
      studioState.ctx.setTransform(1, 0, 0, 1, 0, 0);
      studioState.ctx.clearRect(0, 0, studioState.canvas.width, studioState.canvas.height);
      studioState.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      SketchStore.clear().catch(function () { /* noop */ });
      const note = $('#studio-save-state');
      if (note) note.textContent = '画布已清空';
      toast('画布已清空', 'ok');
    });
  }

  function exportSketch() {
    if (!studioState.canvas) return;
    const out = document.createElement('canvas');
    out.width = studioState.canvas.width;
    out.height = studioState.canvas.height;
    const ctx = out.getContext('2d');
    ctx.fillStyle = '#f7f0e6';
    ctx.fillRect(0, 0, out.width, out.height);
    ctx.drawImage(studioState.canvas, 0, 0);
    out.toBlob(function (blob) {
      if (!blob) { toast('导出失败，请重试。', 'error'); return; }
      downloadBlob(blob, 'yvonne-studio-drawing-' + todayKey() + '.png');
      toast('画作已导出 PNG', 'ok');
    }, 'image/png');
  }

  /* ==========================================================================
     16. 房间 + Web Audio 白噪音
     ========================================================================== */
  const AudioEngine = (function () {
    let ctx = null;
    let master = null;
    let currentNodes = [];
    let crackleTimer = null;
    let lfo = null;
    let playing = false;
    let currentTrack = 'rain';
    let volume = 0.55;

    function ensureContext() {
      if (ctx) return ctx;
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) throw new Error('当前浏览器不支持 Web Audio');
      ctx = new Ctx();
      master = ctx.createGain();
      master.gain.value = volume;
      master.connect(ctx.destination);
      return ctx;
    }

    function makeNoiseBuffer(kind) {
      const seconds = 4;
      const length = Math.floor(ctx.sampleRate * seconds);
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      let last = 0;
      for (let i = 0; i < length; i += 1) {
        const white = Math.random() * 2 - 1;
        if (kind === 'brown') {
          last = (last + 0.02 * white) / 1.02;
          data[i] = last * 3.4;
        } else {
          data[i] = white * 0.42;
        }
      }
      return buffer;
    }

    function clearNodes() {
      if (crackleTimer) { clearInterval(crackleTimer); crackleTimer = null; }
      if (lfo) {
        try { lfo.stop(); } catch (err) { /* noop */ }
        try { lfo.disconnect(); } catch (err) { /* noop */ }
        lfo = null;
      }
      currentNodes.forEach(function (node) {
        try { if (node.stop) node.stop(); } catch (err) { /* noop */ }
        try { node.disconnect(); } catch (err) { /* noop */ }
      });
      currentNodes = [];
    }

    function makeCrackle() {
      if (!ctx || !master || !playing) return;
      const duration = 0.03 + Math.random() * 0.055;
      const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * duration), ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i += 1) {
        const decay = 1 - i / data.length;
        data[i] = (Math.random() * 2 - 1) * decay * decay;
      }
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 900 + Math.random() * 1800;
      filter.Q.value = 1.2;
      const gain = ctx.createGain();
      gain.gain.value = 0.12 + Math.random() * 0.12;
      src.connect(filter).connect(gain).connect(master);
      src.start();
      src.stop(ctx.currentTime + duration + 0.01);
    }

    function start(trackId) {
      ensureContext();
      return ctx.resume().then(function () {
        clearNodes();
        const track = D.AMBIENT_TRACKS.find(function (t) { return t.id === trackId; }) || D.AMBIENT_TRACKS[0];
        currentTrack = track.id;
        const source = ctx.createBufferSource();
        source.buffer = makeNoiseBuffer(track.id === 'rain' ? 'white' : 'brown');
        source.loop = true;
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        const gain = ctx.createGain();
        if (track.id === 'rain') {
          filter.type = 'highpass';
          filter.frequency.value = 380;
          filter.Q.value = 0.5;
          const low = ctx.createBiquadFilter();
          low.type = 'lowpass';
          low.frequency.value = 8200;
          gain.gain.value = 0.3;
          source.connect(filter).connect(low).connect(gain).connect(master);
          currentNodes = [source, filter, low, gain];
        } else if (track.id === 'cafe') {
          filter.frequency.value = 1300;
          const presence = ctx.createBiquadFilter();
          presence.type = 'peaking';
          presence.frequency.value = 420;
          presence.gain.value = 4;
          gain.gain.value = 0.24;
          source.connect(filter).connect(presence).connect(gain).connect(master);
          currentNodes = [source, filter, presence, gain];
        } else if (track.id === 'fire') {
          filter.frequency.value = 760;
          gain.gain.value = 0.3;
          source.connect(filter).connect(gain).connect(master);
          currentNodes = [source, filter, gain];
          crackleTimer = setInterval(function () {
            if (Math.random() < 0.55) makeCrackle();
          }, 260);
        } else {
          filter.frequency.value = 420;
          gain.gain.value = 0.34;
          lfo = ctx.createOscillator();
          lfo.frequency.value = 0.06;
          const lfoGain = ctx.createGain();
          lfoGain.gain.value = 0.05;
          lfo.connect(lfoGain).connect(gain.gain);
          lfo.start();
          source.connect(filter).connect(gain).connect(master);
          currentNodes = [source, filter, gain, lfoGain];
        }
        source.start(0);
        master.gain.setTargetAtTime(volume, ctx.currentTime, 0.08);
        playing = true;
        return track;
      });
    }

    function pause() {
      clearNodes();
      playing = false;
    }

    function setVolume(value) {
      volume = clamp(Number(value) || 0, 0, 1);
      if (master && ctx) master.gain.setTargetAtTime(volume, ctx.currentTime, 0.05);
    }

    return {
      start: start,
      pause: pause,
      setVolume: setVolume,
      getState: function () { return { playing: playing, trackId: currentTrack, volume: volume }; },
      isSupported: function () { return !!(window.AudioContext || window.webkitAudioContext); }
    };
  })();

  const audioUIState = {
    selectedTrackId: settings().audio.trackId || 'rain'
  };

  function ambientIcon(id) {
    if (id === 'rain') return ic('rain');
    if (id === 'cafe') return ic('cup');
    if (id === 'fire') return ic('fire');
    return ic('moon');
  }

  function renderRoom() {
    const view = $('#view-room');
    if (!view) return;
    const notes = Store.read(KEYS.notes, []).slice().sort(function (a, b) {
      return String(a.createdAt || '').localeCompare(String(b.createdAt || ''));
    });
    const s = settings();
    audioUIState.selectedTrackId = (s.audio && s.audio.trackId) || audioUIState.selectedTrackId || 'rain';
    const engine = AudioEngine.getState();
    const selected = D.AMBIENT_TRACKS.find(function (t) { return t.id === audioUIState.selectedTrackId; }) || D.AMBIENT_TRACKS[0];
    const isPlaying = engine.playing;

    const noteHTML = notes.map(function (note, index) {
      const c = noteColorOf(note.color);
      const shape = noteShapeOf(note.shape);
      const textLength = (note.text || '').length + (note.chat || '').length;
      const sizeClass = textLength <= 10 ? 'size-sm' : textLength <= 24 ? 'size-md' : textLength <= 48 ? 'size-lg' : 'size-xl';
      const author = roleTagHTML(note.authorName, note.authorId, 'sticky-author');
      return '<div class="sticky-note ' + sizeClass + '" id="note-' + escapeHTML(note.id) + '" data-note-id="' + escapeHTML(note.id) + '" data-shape="' + escapeHTML(shape.id) + '" style="--note-paper:' + c.paper + ';--note-ink:' + c.ink + ';--note-clip:' + escapeHTML(shape.clip) + ';--nrot:' + Number(note.rotation || 0).toFixed(2) + 'deg;--z:' + (index + 1) + '">' +
        '<span class="sticky-shape" aria-hidden="true"></span>' +
        author +
        '<span class="sticky-text">' + escapeHTML(note.text) + '</span>' +
        (note.chat ? '<span class="sticky-chat">“' + escapeHTML(note.chat) + '”</span>' : '') +
        '<span class="sticky-foot"><span class="sticky-date">' + escapeHTML(formatDateShort(dateKey(new Date(note.updatedAt || note.createdAt || Date.now())))) + '</span>' +
        '<span class="sticky-btns"><button class="sticky-btn" type="button" data-action="note-edit" data-note-id="' + escapeHTML(note.id) + '" aria-label="编辑便签">' + '<svg viewBox="0 0 24 24"><path d="M4.5 19.5h4l10.2-10.2a2.1 2.1 0 000-3l-1-1a2.1 2.1 0 00-3 0L4.5 15.5z"/></svg>' + '</button>' +
        '<button class="sticky-btn" type="button" data-action="note-delete" data-note-id="' + escapeHTML(note.id) + '" aria-label="删除便签">' + '<svg viewBox="0 0 24 24"><path d="M4.5 7.2h15"/><path d="M9 7.2V5c0-.6.5-1 1-1h4c.6 0 1 .4 1 1v2.2"/><path d="M6.6 7.2l.8 11.4c0 .7.6 1.2 1.3 1.2h6.6c.7 0 1.3-.5 1.3-1.2l.8-11.4"/></svg>' + '</button></span></span>' +
        '</div>';
    }).join('');

    const currentSceneIndex = D.SCENES[roomState.sceneIndex] ? roomState.sceneIndex : 0;
    const sceneHTML = D.SCENES.map(function (scene, index) {
      return '<button class="scene-card' + (index === currentSceneIndex ? ' is-active' : '') + '" type="button" data-action="scene-select" data-scene-index="' + index + '" aria-pressed="' + (index === currentSceneIndex ? 'true' : 'false') + '" aria-label="将房间背景切换为 ' + escapeHTML(scene.name) + '">' +
        '<img src="' + escapeHTML(scene.src) + '" alt="' + escapeHTML(scene.name) + ' 氛围插画" loading="lazy"><div class="scene-meta"><b>' + escapeHTML(scene.name) + '</b><span>' + escapeHTML(scene.en) + '</span></div></button>';
    }).join('');

    const audioTracksHTML = D.AMBIENT_TRACKS.map(function (track) {
      return '<button class="audio-track' + (track.id === audioUIState.selectedTrackId ? ' is-active' : '') + '" type="button" data-action="audio-track" data-track="' + escapeHTML(track.id) + '">' +
        '<span class="audio-track-icon">' + ambientIcon(track.id) + '</span>' +
        '<span class="audio-track-body"><span class="audio-track-name">' + escapeHTML(track.name) + '</span><span class="audio-track-en">' + escapeHTML(track.en) + '</span></span>' +
        '<span class="audio-track-play">' + (track.id === audioUIState.selectedTrackId && isPlaying ? 'PLAYING' : 'PLAY') + '</span>' +
        '</button>';
    }).join('');

    view.innerHTML =
      '<div class="room-stage" id="room-stage">' +
      '<div class="room-bg" id="room-bg" aria-hidden="true"></div>' +
      '<div class="room-grid">' +
        '<section class="card note-wall-card" id="module-room-notes">' +
          '<div class="card-head"><div class="card-head-left"><p class="card-eyebrow">STICKY WALL · 便利贴</p><h2 class="card-title">写一句，贴在这里</h2><p class="card-sub">随机纸色 · 随机形状 · 按文字长度自适应</p></div><span class="summary-count">' + notes.length + ' 张</span></div>' +
          '<div class="note-composer"><input id="note-input" type="text" maxlength="180" placeholder="此刻想记住的一句话…" aria-label="便签内容"><button class="btn btn-sm btn-accent" type="button" data-action="note-add">' + ic('plus') + ' 贴一张</button></div>' +
          '<div class="note-wall" id="note-wall"><div class="note-wall-inner" id="note-wall-inner">' +
            (notes.length ? '' : '<div class="note-wall-empty"><b>墙壁还很空</b><span>写一句今天想留给自己的话。<br>便签会随机选一张纸色和形状。</span></div>') +
            noteHTML +
          '</div></div>' +
        '</section>' +
        '<aside class="audio-card' + (isPlaying ? ' is-playing' : '') + '" id="module-room-audio">' +
          '<div class="audio-head"><div><p class="audio-eyebrow">ROOM TONE · 本地合成</p><h2 class="audio-title">白噪音房间</h2><p class="audio-sub">纯 Web Audio 实时合成，不联网、不需要账号。</p></div><div class="audio-live' + (isPlaying ? '' : ' is-paused') + '" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div></div>' +
          '<div class="audio-player"><button class="audio-play" type="button" data-action="audio-toggle" aria-label="' + (isPlaying ? '暂停环境音' : '播放环境音') + '">' +
            '<svg class="icon-play" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5l10 6.5-10 6.5z"/></svg><svg class="icon-pause" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5h3v13H8zM13.5 5.5h3v13h-3z"/></svg>' +
          '</button>' +
          '<div class="audio-now"><div class="audio-now-name">' + escapeHTML(selected.name) + ' · ' + escapeHTML(selected.en) + '</div><div class="audio-now-desc">' + escapeHTML(selected.desc) + '</div><div class="audio-length">' + (isPlaying ? 'PLAYING · LOCAL SYNTH' : 'PAUSED · READY') + '</div></div></div>' +
          '<div class="audio-track-list">' + audioTracksHTML + '</div>' +
          '<div class="audio-volume"><span aria-hidden="true">' + ic('volume-low') + '</span><input type="range" min="0" max="100" step="1" value="' + Math.round((s.audio ? s.audio.volume : 0.55) * 100) + '" id="audio-volume" aria-label="音量"><span id="audio-volume-label">' + Math.round((s.audio ? s.audio.volume : 0.55) * 100) + '%</span></div>' +
          '<p class="audio-note">首次点击播放后才会出声，这是浏览器的自动播放限制。离开房间后，底部会出现小播放条。</p>' +
        '</aside>' +
      '</div>' +
      '<section class="card scenes-card" id="module-room-scenes"><div class="card-head"><div class="card-head-left"><p class="card-eyebrow">ATMOSPHERE · 氛围插画</p><h3 class="card-title">四张循环动图</h3><p class="card-sub">点击任意一张，切换房间背景</p></div><span class="summary-count">CLICK TO APPLY</span></div><div class="scene-grid">' + sceneHTML + '</div></section>' +
      '</div>';

    const roomStage = $('#room-stage');
    const roomBg = $('#room-bg');
    const initialScene = D.SCENES[currentSceneIndex] || D.SCENES[0];
    if (roomStage && initialScene) {
      roomStage.style.setProperty('--room-image', roomBackgroundUrl(initialScene));
      roomStage.style.backgroundImage = 'linear-gradient(var(--room-veil), var(--room-veil)), ' + roomBackgroundUrl(initialScene);
    }
    if (roomBg && initialScene) {
      roomBg.style.backgroundImage = roomBackgroundUrl(initialScene);
    }

    layoutStickyNotes(notes, true);
    requestAnimationFrame(function () { layoutStickyNotes(notes, false); });

    const volume = $('#audio-volume');
    if (volume) {
      volume.addEventListener('input', function () {
        const value = Number(volume.value) / 100;
        AudioEngine.setVolume(value);
        const label = $('#audio-volume-label');
        if (label) label.textContent = Math.round(value * 100) + '%';
        const s2 = settings();
        s2.audio = s2.audio || {};
        s2.audio.volume = value;
        saveSettings(s2);
      });
    }
    const noteInput = $('#note-input');
    if (noteInput) {
      noteInput.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') { e.preventDefault(); addNote(noteInput.value); }
      });
    }
    syncAudioMini();
  }

  function layoutStickyNotes(dataNotes, persist) {
    const wall = $('#note-wall');
    const inner = $('#note-wall-inner');
    if (!wall || !inner) return;
    const nodes = $$('.sticky-note', inner);
    if (!nodes.length) {
      inner.style.height = wall.clientHeight + 'px';
      return;
    }
    const pad = 22;
    const gap = 12;
    const wallWidth = inner.clientWidth || wall.clientWidth || 320;
    nodes.forEach(function (node) {
      node.style.left = '0px';
      node.style.top = '0px';
    });
    const sizes = nodes.map(function (node) {
      return { w: Math.max(1, node.offsetWidth), h: Math.max(1, node.offsetHeight) };
    });
    const maxHeight = Math.max.apply(null, sizes.map(function (s) { return s.h; }).concat([120]));
    const avgWidth = sizes.reduce(function (sum, s) { return sum + s.w; }, 0) / sizes.length;
    const columnWidth = clamp(avgWidth + gap, 154, 212);
    const columns = Math.max(1, Math.floor((wallWidth - pad * 2 + gap) / (columnWidth + gap)));
    const rows = Math.ceil(nodes.length / columns);
    const innerHeight = Math.max(wall.clientHeight, rows * (maxHeight + gap) + pad * 2);
    inner.style.height = innerHeight + 'px';

    const dataById = {};
    (dataNotes || []).forEach(function (note) { dataById[note.id] = note; });
    const placed = [];
    let changed = false;
    nodes.forEach(function (node, index) {
      const id = node.getAttribute('data-note-id');
      const note = dataById[id];
      const size = sizes[index];
      const maxX = Math.max(0, wallWidth - size.w - pad * 2);
      const maxY = Math.max(0, innerHeight - size.h - pad * 2);
      let left;
      let top;
      const collides = function (candidateLeft, candidateTop) {
        return placed.some(function (rect) {
          return !(candidateLeft + size.w + gap < rect.x ||
            candidateLeft > rect.x + rect.w + gap ||
            candidateTop + size.h + gap < rect.y ||
            candidateTop > rect.y + rect.h + gap);
        });
      };
      let stored = note && Number.isFinite(Number(note.xPct)) && Number.isFinite(Number(note.yPct)) &&
        (Number(note.xPct) > 0.01 || Number(note.yPct) > 0.01);
      if (stored) {
        left = pad + (clamp(Number(note.xPct), 0, 100) / 100) * maxX;
        top = pad + (clamp(Number(note.yPct), 0, 100) / 100) * maxY;
        // 用户手动拖拽过的位置以用户为准；旧数据里重叠的自动坐标才重新避让。
        if (!note.positionManual && collides(left, top)) stored = false;
      }
      if (!stored) {
        let candidate = null;
        for (let attempt = 0; attempt < 50; attempt += 1) {
          const tryLeft = pad + Math.random() * maxX;
          const tryTop = pad + Math.random() * maxY;
          if (!collides(tryLeft, tryTop)) {
            candidate = { left: tryLeft, top: tryTop };
            break;
          }
        }
        if (!candidate) {
          // 50 次仍失败时按网格兜底，并继续寻找第一个不重叠格。
          for (let i = 0; i < columns * Math.max(1, rows); i += 1) {
            const gx = pad + (i % columns) * ((maxX || 0) / Math.max(1, columns));
            const gy = pad + Math.floor(i / columns) * (maxHeight + gap);
            if (gy <= maxY + pad && !collides(gx, gy)) {
              candidate = { left: gx, top: gy };
              break;
            }
          }
          if (!candidate) candidate = { left: pad, top: pad };
        }
        left = candidate.left;
        top = candidate.top;
        changed = true;
      }
      left = clamp(left, pad, Math.max(pad, wallWidth - size.w - pad));
      top = clamp(top, pad, Math.max(pad, innerHeight - size.h - pad));
      node.style.left = Math.round(left) + 'px';
      node.style.top = Math.round(top) + 'px';
      placed.push({ x: left, y: top, w: size.w, h: size.h });
      if (note) {
        const nextX = maxX > 0 ? ((left - pad) / maxX) * 100 : 0;
        const nextY = maxY > 0 ? ((top - pad) / maxY) * 100 : 0;
        if (Math.abs(nextX - Number(note.xPct || 0)) > 0.2 || Math.abs(nextY - Number(note.yPct || 0)) > 0.2) {
          note.xPct = nextX;
          note.yPct = nextY;
          changed = true;
        }
      }
    });
    if (changed && persist && dataNotes) Store.write(KEYS.notes, dataNotes, { silent: true });
  }

  function saveNotePosition(noteId, left, top) {
    const notes = Store.read(KEYS.notes, []);
    const note = notes.find(function (item) { return item.id === noteId; });
    const inner = $('#note-wall-inner');
    const node = document.getElementById('note-' + noteId);
    if (!note || !inner || !node) return;
    const maxX = Math.max(1, inner.clientWidth - node.offsetWidth);
    const maxY = Math.max(1, inner.clientHeight - node.offsetHeight);
    note.xPct = clamp(((left - 4) / maxX) * 100, 0, 100);
    note.yPct = clamp(((top - 4) / maxY) * 100, 0, 100);
    note.positionManual = true;
    Store.write(KEYS.notes, notes, { silent: true });
    updateCloudNotePosition(note);
  }

  async function updateCloudNotePosition(note) {
    if (!cloudIsActive() || !cloudState.ready || !note || !note.id) return;
    try {
      const result = await sb.from(CLOUD_TABLE_NAMES.notes)
        .select('id')
        .eq('user_id', cloudState.userId)
        .eq('is_deleted', false)
        .contains('content', { id: note.id })
        .limit(1);
      if (result.error) throw result.error;
      const row = result.data && result.data[0];
      if (!row) return; // 队列会处理尚未插入云端的新便签
      const update = await sb.from(CLOUD_TABLE_NAMES.notes)
        .update({
          content: note,
          is_deleted: false,
          updated_at: new Date().toISOString()
        })
        .eq('id', row.id)
        .eq('user_id', cloudState.userId);
      if (update.error) throw update.error;
    } catch (err) {
      console.warn('便签位置云端更新失败，将由队列重试：', err);
    }
  }

  function beginNoteDrag(event) {
    if (!event) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    const target = event.target && event.target.nodeType === 3
      ? event.target.parentElement
      : event.target;
    if (!target || !target.closest) return;
    const node = target.closest('.sticky-note');
    if (!node || !node.closest('#note-wall')) return;
    if (target.closest('button, input, textarea, a, .sticky-btn')) return;
    const inner = $('#note-wall-inner');
    if (!inner) return;

    const left = parseFloat(node.style.left) || node.offsetLeft || 0;
    const top = parseFloat(node.style.top) || node.offsetTop || 0;
    noteDragState = {
      node: node,
      noteId: node.getAttribute('data-note-id'),
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      startLeft: left,
      startTop: top,
      moved: false,
      maxX: Math.max(4, inner.clientWidth - node.offsetWidth),
      maxY: Math.max(4, inner.clientHeight - node.offsetHeight)
    };
    node.classList.add('is-dragging');
    node.style.zIndex = '9999';
    try {
      node.setPointerCapture(event.pointerId);
    } catch (err) { /* noop */ }
    event.preventDefault();
    event.stopPropagation();
  }

  function moveNoteDrag(event) {
    if (!noteDragState || event.pointerId !== noteDragState.pointerId) return;
    const dx = event.clientX - noteDragState.startX;
    const dy = event.clientY - noteDragState.startY;
    if (!noteDragState.moved && Math.abs(dx) < 4 && Math.abs(dy) < 4) return;
    noteDragState.moved = true;
    const left = clamp(noteDragState.startLeft + dx, 4, noteDragState.maxX);
    const top = clamp(noteDragState.startTop + dy, 4, noteDragState.maxY);
    noteDragState.node.style.left = Math.round(left) + 'px';
    noteDragState.node.style.top = Math.round(top) + 'px';
    event.preventDefault();
  }

  function endNoteDrag(event) {
    if (!noteDragState) return;
    if (event && event.pointerId !== noteDragState.pointerId) return;
    const state = noteDragState;
    noteDragState = null;
    state.node.classList.remove('is-dragging');
    state.node.style.zIndex = '';
    try {
      state.node.releasePointerCapture(state.pointerId);
    } catch (err) { /* noop */ }

    if (state.moved) {
      saveNotePosition(
        state.noteId,
        parseFloat(state.node.style.left) || 0,
        parseFloat(state.node.style.top) || 0
      );
    } else {
      // 只有“点击/轻触”才打开详情；发生过拖拽位移不弹窗。
      openNoteDetail(state.noteId);
    }
  }

  function cancelNoteDrag() {
    if (!noteDragState) return;
    const state = noteDragState;
    noteDragState = null;
    state.node.classList.remove('is-dragging');
    state.node.style.zIndex = '';
    state.node.style.left = Math.round(state.startLeft) + 'px';
    state.node.style.top = Math.round(state.startTop) + 'px';
  }

  function roomBackgroundUrl(scene) {
    return 'url("' + String(scene.src || '').replace(/"/g, '%22') + '")';
  }

  function selectRoomScene(index) {
    const scene = D.SCENES[index];
    if (!scene) return;
    roomState.sceneIndex = index;
    const stage = $('#room-stage');
    const bg = $('#room-bg');
    if (stage) {
      stage.style.setProperty('--room-image', roomBackgroundUrl(scene));
      stage.style.backgroundImage = 'linear-gradient(var(--room-veil), var(--room-veil)), ' + roomBackgroundUrl(scene);
    }
    $$('#module-room-scenes .scene-card').forEach(function (card, i) {
      const active = i === index;
      card.classList.toggle('is-active', active);
      card.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    if (!bg) return;
    if (roomState.sceneTween && roomState.sceneTween.kill) roomState.sceneTween.kill();
    if (hasGSAP() && !prefersReducedMotion()) {
      roomState.sceneTween = window.gsap.timeline();
      roomState.sceneTween
        .to(bg, { opacity: 0, duration: 0.18, ease: 'power1.out' })
        .call(function () {
          bg.style.backgroundImage = roomBackgroundUrl(scene);
          if (stage) {
            stage.style.setProperty('--room-image', roomBackgroundUrl(scene));
            stage.style.backgroundImage = 'linear-gradient(var(--room-veil), var(--room-veil)), ' + roomBackgroundUrl(scene);
          }
        })
        .to(bg, { opacity: 0.18, duration: 0.55, ease: 'power2.out' })
        .call(function () { roomState.sceneTween = null; });
    } else {
      bg.style.transition = 'opacity 0.28s ease';
      bg.style.opacity = '0';
      setTimeout(function () {
        bg.style.backgroundImage = roomBackgroundUrl(scene);
        bg.style.opacity = '0.18';
      }, 180);
    }
    toast('房间背景 · ' + scene.name, 'ok', 1800);
  }

  function addNote(text) {
    const value = String(text || '').trim();
    if (!value) {
      toast('先写一句话，再贴到墙上。', 'warn');
      return;
    }
    const notes = Store.read(KEYS.notes, []);
    const color = NOTE_COLORS[Math.floor(Math.random() * NOTE_COLORS.length)];
    const note = {
      id: uid('note'),
      text: value.slice(0, 180),
      color: color.id,
      shape: randomNoteShape(),
      xPct: 0,
      yPct: 0,
      rotation: Math.random() * 8 - 4,
      createdAt: nowISO(),
      updatedAt: nowISO()
    };
    notes.push(note);
    Store.write(KEYS.notes, notes);
    renderRoom();
    requestAnimationFrame(function () {
      const wall = $('#note-wall');
      const target = document.getElementById('note-' + note.id);
      if (wall && target) {
        wall.scrollTo({ top: Math.max(0, target.offsetTop - 34), behavior: 'smooth' });
      }
    });
    toast('便签已贴上', 'ok', 2000);
  }

  function editNote(noteId) {
    const notes = Store.read(KEYS.notes, []);
    const note = notes.find(function (n) { return n.id === noteId; });
    if (!note) return;
    Modal.open({
      eyebrow: 'EDIT NOTE',
      title: '修改便签',
      body: '<form id="note-edit-form"><div class="form-field"><label class="form-label" for="note-edit-text">便签文字</label><textarea class="form-textarea" id="note-edit-text" maxlength="180" required>' + escapeHTML(note.text) + '</textarea></div></form>',
      footer: '<button class="btn btn-danger btn-sm modal-footer-left" type="button" id="note-edit-delete">删除</button><button class="btn btn-ghost" type="button" data-modal-close="1">取消</button><button class="btn btn-accent" type="submit" form="note-edit-form">保存</button>',
      onMount: function (content, footer, api) {
        const form = $('#note-edit-form');
        form.addEventListener('submit', function (e) {
          e.preventDefault();
          const value = form.querySelector('textarea').value.trim();
          if (!value) { toast('便签不能为空。', 'warn'); return; }
          note.text = value;
          note.updatedAt = nowISO();
          Store.write(KEYS.notes, notes);
          api.close();
          renderRoom();
          toast('便签已更新', 'ok', 2000);
        });
        $('#note-edit-delete').addEventListener('click', function () {
          api.close();
          deleteNote(noteId);
        });
      }
    });
  }

  function deleteNote(noteId) {
    const notes = Store.read(KEYS.notes, []);
    const note = notes.find(function (n) { return n.id === noteId; });
    if (!note) return;
    confirmDialog({
      title: '撕掉这张便签？',
      message: '「' + note.text + '」会从墙上移除。',
      confirmText: '移除',
      danger: true
    }).then(function (ok) {
      if (!ok) return;
      markCloudDeleted(KEYS.notes, noteId);
      Store.write(KEYS.notes, notes.filter(function (n) { return n.id !== noteId; }));
      flushCloudQueue();
      renderRoom();
      toast('便签已移除', 'ok', 2000);
    });
  }

  function syncAudioUI() {
    const card = $('.audio-card');
    const playing = AudioEngine.getState().playing;
    if (card) card.classList.toggle('is-playing', playing);
    const live = $('.audio-live');
    if (live) live.classList.toggle('is-paused', !playing);
    const play = $('.audio-play');
    if (play) play.setAttribute('aria-label', playing ? '暂停环境音' : '播放环境音');
    const selected = D.AMBIENT_TRACKS.find(function (t) { return t.id === audioUIState.selectedTrackId; }) || D.AMBIENT_TRACKS[0];
    const nowName = $('.audio-now-name');
    const nowDesc = $('.audio-now-desc');
    const length = $('.audio-length');
    if (nowName) nowName.textContent = selected.name + ' · ' + selected.en;
    if (nowDesc) nowDesc.textContent = selected.desc;
    if (length) length.textContent = playing ? 'PLAYING · LOCAL SYNTH' : 'PAUSED · READY';
    $$('.audio-track').forEach(function (track) {
      const id = track.getAttribute('data-track');
      track.classList.toggle('is-active', id === audioUIState.selectedTrackId);
      const label = track.querySelector('.audio-track-play');
      if (label) label.textContent = id === audioUIState.selectedTrackId && playing ? 'PLAYING' : 'PLAY';
    });
    syncAudioMini();
  }

  function syncAudioMini() {
    let mini = $('#audio-mini');
    const state = AudioEngine.getState();
    if (!mini) {
      mini = document.createElement('div');
      mini.id = 'audio-mini';
      mini.className = 'audio-mini';
      mini.innerHTML = '<span class="audio-mini-dot"></span><span class="audio-mini-name"></span><button class="audio-mini-btn" type="button" data-action="audio-toggle" aria-label="暂停环境音">' + ic('pause') + '</button>';
      document.body.appendChild(mini);
    }
    mini.hidden = !state.playing;
    if (state.playing) {
      const track = D.AMBIENT_TRACKS.find(function (t) { return t.id === audioUIState.selectedTrackId; });
      const name = mini.querySelector('.audio-mini-name');
      if (name) name.textContent = (track ? track.name : '环境音') + ' · 播放中';
    }
  }

  async function toggleAudio(trackId) {
    const targetId = trackId || audioUIState.selectedTrackId || 'rain';
    const state = AudioEngine.getState();
    try {
      if (state.playing && state.trackId === targetId) {
        AudioEngine.pause();
        syncAudioUI();
        return;
      }
      audioUIState.selectedTrackId = targetId;
      const s = settings();
      s.audio = s.audio || {};
      s.audio.trackId = targetId;
      saveSettings(s);
      await AudioEngine.start(targetId);
      const current = AudioEngine.getState();
      audioUIState.selectedTrackId = current.trackId;
      syncAudioUI();
    } catch (err) {
      toast('音频启动失败：' + err.message + '。请确认浏览器允许音频播放。', 'error', 5200);
    }
  }

  /* ==========================================================================
     16.5 心情 · 弯曲时间轴
     ========================================================================== */
  function smoothPath(points) {
    if (!points.length) return '';
    if (points.length === 1) return 'M ' + points[0].x + ' ' + points[0].y;
    let d = 'M ' + points[0].x + ' ' + points[0].y;
    for (let i = 0; i < points.length - 1; i += 1) {
      const p0 = points[i - 1] || points[i];
      const p1 = points[i];
      const p2 = points[i + 1];
      const p3 = points[i + 2] || p2;
      const cp1x = p1.x + (p2.x - p0.x) / 6;
      const cp1y = p1.y + (p2.y - p0.y) / 6;
      const cp2x = p2.x - (p3.x - p1.x) / 6;
      const cp2y = p2.y - (p3.y - p1.y) / 6;
      d += ' C ' + cp1x + ' ' + cp1y + ', ' + cp2x + ' ' + cp2y + ', ' + p2.x + ' ' + p2.y;
    }
    return d;
  }

  function moodCalendarHTML(store) {
    const selected = moodlogState.selectedDate;
    const cursor = parseDateKey(moodlogState.cursorDate || selected);
    const year = cursor.getFullYear();
    const month = cursor.getMonth();
    const first = new Date(year, month, 1);
    const offset = (first.getDay() + 6) % 7;
    const start = new Date(year, month, 1 - offset);
    const today = todayKey();
    const cells = [];
    let monthDays = 0;
    let monthCount = 0;
    for (let i = 0; i < 42; i += 1) {
      const d = addDays(start, i);
      const key = dateKey(d);
      const count = (store[key] || []).length;
      if (d.getMonth() === month && count) {
        monthDays += 1;
        monthCount += count;
      }
      const holiday = HOLIDAYS[key] || '';
      cells.push('<button type="button" class="mood-cal-day' +
        (d.getMonth() !== month ? ' is-muted' : '') +
        (key === selected ? ' is-selected' : '') +
        (key === today ? ' is-today' : '') +
        (count ? ' has-mood' : '') +
        '" data-action="moodlog-select-date" data-date="' + key + '" aria-label="' + key + (count ? '，' + count + ' 条心情' : '') + '">' +
        '<span class="mood-cal-num">' + d.getDate() + '</span>' +
        (holiday ? '<span class="mood-cal-holiday">' + escapeHTML(holiday) + '</span>' : '') +
        (count ? '<span class="mood-cal-dots">' + Array(Math.min(3, count)).fill('<i></i>').join('') + '</span>' : '') +
        '</button>');
    }
    return '<div class="card mood-calendar-card" id="module-moodlog-calendar">' +
      '<div class="mood-calendar-head">' +
        '<div><p class="card-eyebrow">MOOD CALENDAR</p><h2 class="card-title">心情日历</h2></div>' +
        '<div class="mood-calendar-nav"><button class="cal-nav-btn" type="button" data-action="moodlog-prev-month" aria-label="上个月">' + ic('chevron-left') + '</button>' +
          '<button class="cal-nav-btn" type="button" data-action="moodlog-today" aria-label="回到今天"><span style="font-family:var(--mono);font-size:7px">今天</span></button>' +
          '<button class="cal-nav-btn" type="button" data-action="moodlog-next-month" aria-label="下个月">' + ic('chevron-right') + '</button></div>' +
      '</div>' +
      '<div class="mood-calendar-month">' + escapeHTML(MONTH_EN[month]) + ' <em>' + year + '</em></div>' +
      '<div class="mood-cal-weekdays">' + ['一', '二', '三', '四', '五', '六', '日'].map(function (d) { return '<span>' + d + '</span>'; }).join('') + '</div>' +
      '<div class="mood-cal-grid">' + cells.join('') + '</div>' +
      '<div class="mood-calendar-foot"><span><i class="mood-cal-dot"></i>有记录</span><span>' + monthDays + ' 天 · ' + monthCount + ' 条</span></div>' +
      '<button class="btn btn-sm btn-ghost mood-calendar-add" type="button" data-action="moodlog-add">' + ic('plus') + ' 记下这一天</button>' +
      '</div>';
  }

  function renderMoodlog() {
    const view = $('#view-moodlog');
    if (!view) return;
    const store = getMoodsStore();
    const selected = moodlogState.selectedDate;
    let filterOptions = moodlogFilterOptions();
    if (!filterOptions.some(function (option) { return option.id === moodlogState.filter; })) {
      moodlogState.filter = 'all';
    }
    filterOptions = moodlogFilterOptions();
    const allRecords = moodEntriesFor(selected, store);
    const records = filterMoodRecords(allRecords);
    const dateLabel = formatDateCN(selected);
    const filterBar = '<div class="mood-filter-bar" role="tablist" aria-label="心情作者筛选">' + filterOptions.map(function (option) {
      const active = moodlogState.filter === option.id;
      return '<button class="mood-filter-btn' + (active ? ' is-active' : '') + '" type="button" role="tab" aria-selected="' + (active ? 'true' : 'false') + '" data-action="moodlog-filter" data-filter="' + escapeHTML(option.id) + '">' + escapeHTML(option.label) + '</button>';
    }).join('') + '</div>';
    const entryHTML = records.map(function (entry, index) {
      const isRole = !!entry.authorId;
      const roleColor = isRole ? roleColorOf(entry.authorId) : '';
      const style = isRole ? ' style="--role-color:' + escapeHTML(roleColor) + ';--role-soft:' + escapeHTML(roleSoftColor(entry.authorId)) + '"' : '';
      const authorName = isRole ? (entry.authorName || '角色') : '我';
      const hasBody = !!(entry.text || entry.chat);
      const source = isRole && hasBody ? '<span class="mood-source">[' + escapeHTML(authorName) + ']</span>' : '';
      const emojiDelay = ((index % 6) * 0.33).toFixed(2) + 's';
      const bodyText = entry.text
        ? '<p>' + escapeHTML(entry.text) + '</p><span class="mood-entry-wave" aria-hidden="true"></span>'
        : '';
      return '<article class="mood-entry ' + (isRole ? 'is-role' : 'is-self') + '" id="mood-entry-' + escapeHTML(entry.id) + '" data-mood-index="' + index + '" data-author-id="' + escapeHTML(entry.authorId || '') + '"' + style + '>' +
        '<time class="mood-entry-time">' + escapeHTML(entry.time) + '</time>' +
        '<span class="mood-entry-author">' + escapeHTML(authorName) + ':</span>' +
        '<span class="mood-entry-emoji"><span class="mood-emoji-float" style="animation-delay:' + emojiDelay + '">' + escapeHTML(entry.emoji) + '</span></span>' +
        '<div class="mood-entry-body">' +
          source + bodyText +
          (entry.chat ? '<span class="mood-entry-chat">“' + escapeHTML(entry.chat) + '”</span>' : '') +
        '</div>' +
        '</article>';
    }).join('');
    const nodeHTML = records.map(function (entry, index) {
      const isRole = !!entry.authorId;
      const style = isRole ? '--role-color:' + escapeHTML(roleColorOf(entry.authorId)) + ';--role-soft:' + escapeHTML(roleSoftColor(entry.authorId)) : '';
      return '<span class="mood-node ' + (isRole ? 'is-role' : 'is-self') + '" data-mood-node="' + index + '" style="' + style + '" aria-hidden="true"></span>';
    }).join('');

    view.innerHTML =
      '<div class="moodlog-top"><div><p class="card-eyebrow">MOOD LOG · 心情</p><h2 class="mood-header-title">让情绪有一条自己的路径</h2><p class="mood-header-sub">按时间在弯曲的路径上留下节点；点击右侧日历，回看任意一天。</p></div>' +
        '<button class="btn btn-sm btn-accent" type="button" data-action="moodlog-add">' + ic('plus') + ' 记录心情</button></div>' +
      filterBar +
      '<div class="moodspace-layout">' +
        '<section class="card mood-timeline-card" id="module-moodlog-timeline">' +
          '<div class="card-head"><div class="card-head-left"><p class="card-eyebrow">MOOD TREE · 心情时间轴</p><h2 class="card-title">' + escapeHTML(dateLabel) + '</h2><p class="card-sub">' + records.length + ' 条记录 · 从上到下沿时间流动</p></div>' +
            '<span class="summary-count">' + records.length + ' / DAY</span></div>' +
          '<div class="mood-timeline-scroll" id="mood-timeline-scroll">' +
            '<div class="mood-timeline-inner" id="mood-timeline-inner">' +
              '<svg class="mood-timeline-svg" id="mood-timeline-svg" aria-hidden="true"><path id="mood-timeline-path" pathLength="1"></path></svg>' +
              nodeHTML + entryHTML +
              (records.length ? '' : '<div class="moodlog-empty"><span class="moodlog-empty-mark">☾</span><b>' + (allRecords.length ? '这个筛选下还没有记录' : '这一天还没有心情') + '</b><p>' + (allRecords.length ? '切换上方的作者筛选，或换一个日期看看。' : '开心、疲惫、平静，或只是“还行”，都可以留下。') + '</p><button class="btn btn-sm btn-ghost" type="button" data-action="moodlog-add">记录第一条心情</button></div>') +
            '</div>' +
          '</div>' +
        '</section>' +
        moodCalendarHTML(store) +
      '</div>';

    requestAnimationFrame(function () {
      layoutMoodTimeline(true);
      if (moodTimelineObserver) moodTimelineObserver.disconnect();
      const scroll = $('#mood-timeline-scroll');
      if (scroll && 'ResizeObserver' in window) {
        moodTimelineObserver = new ResizeObserver(debounce(function () {
          if (AppState.currentView === 'moodlog') layoutMoodTimeline(false);
        }, 100));
        moodTimelineObserver.observe(scroll);
      }
    });
  }

  function layoutMoodTimeline(animate) {
    const scroll = $('#mood-timeline-scroll');
    const inner = $('#mood-timeline-inner');
    const svg = $('#mood-timeline-svg');
    const path = $('#mood-timeline-path');
    if (!scroll || !inner || !svg || !path) return;
    const entries = $$('.mood-entry', inner);
    const nodes = $$('.mood-node', inner);
    const width = scroll.clientWidth;
    if (!width) return;
    const count = entries.length;
    if (!count) {
      inner.style.height = scroll.clientHeight + 'px';
      svg.style.display = 'none';
      return;
    }
    svg.style.display = 'block';
    const mobile = width < 620;
    const lineX = mobile ? 28 : 54;
    const entryLeft = mobile ? 52 : 92;
    entries.forEach(function (entry) {
      entry.style.left = entryLeft + 'px';
      entry.style.right = '4px';
    });
    const firstY = 38;
    const rowHeights = entries.map(function (entry) { return entry.offsetHeight || 58; });
    const maxRowHeight = Math.max.apply(null, rowHeights.concat([58]));
    const spacing = Math.max(mobile ? 66 : 62, maxRowHeight + 26);
    const lastY = firstY + (count - 1) * spacing;
    const innerHeight = Math.max(scroll.clientHeight, lastY + 58, 320);
    inner.style.height = innerHeight + 'px';
    svg.setAttribute('viewBox', '0 0 ' + width + ' ' + innerHeight);
    const amplitude = mobile ? 4 : 9;
    const points = entries.map(function (entry, index) {
      return {
        x: lineX + Math.sin(index * 0.92 + 0.3) * amplitude,
        y: firstY + index * spacing
      };
    });
    const pathPoints = points.slice();
    pathPoints.unshift({ x: points[0].x, y: 16 });
    pathPoints.push({ x: points[points.length - 1].x, y: innerHeight - 18 });
    path.setAttribute('d', smoothPath(pathPoints));
    if (hasGSAP() && !prefersReducedMotion()) {
      if (animate) {
        window.gsap.fromTo(path, { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 1.05, ease: 'power2.out' });
      } else {
        window.gsap.set(path, { strokeDashoffset: 0 });
      }
    } else {
      path.style.strokeDashoffset = '0';
    }

    entries.forEach(function (entry, index) {
      const point = points[index];
      const node = nodes[index];
      const rowHeight = entry.offsetHeight || 58;
      const top = clamp(point.y - 10, 4, Math.max(4, innerHeight - rowHeight - 6));
      entry.style.top = top + 'px';
      entry.classList.remove('side-left', 'side-right');
      if (node) {
        node.style.left = point.x + 'px';
        node.style.top = point.y + 'px';
      }
      if (hasGSAP() && !prefersReducedMotion() && animate) {
        window.gsap.fromTo(entry, { opacity: 0, x: 10 }, { opacity: 1, x: 0, duration: 0.4, delay: index * 0.05, ease: 'power2.out' });
        if (node) window.gsap.fromTo(node, { scale: 0.4, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.32, delay: index * 0.05 + 0.06, ease: 'back.out(1.6)' });
      } else {
        entry.style.opacity = '1';
        entry.style.transform = '';
        if (node) {
          node.style.opacity = '1';
          node.style.transform = '';
        }
      }
    });
  }

  function shiftMoodMonth(delta) {
    const cursor = parseDateKey(moodlogState.cursorDate || moodlogState.selectedDate);
    const next = new Date(cursor.getFullYear(), cursor.getMonth() + delta, 1);
    moodlogState.cursorDate = dateKey(next);
    const selected = parseDateKey(moodlogState.selectedDate);
    if (selected.getMonth() !== next.getMonth() || selected.getFullYear() !== next.getFullYear()) {
      moodlogState.selectedDate = dateKey(next);
    }
    renderMoodlog();
  }

  function selectMoodDate(key) {
    if (!key) return;
    moodlogState.selectedDate = key;
    moodlogState.cursorDate = key;
    renderMoodlog();
  }

  function openMoodEditor() {
    const date = moodlogState.selectedDate;
    moodlogState.modalEmoji = MOOD_EMOJIS.indexOf(moodlogState.modalEmoji) >= 0 ? moodlogState.modalEmoji : MOOD_EMOJIS[0];
    Modal.open({
      eyebrow: 'MOOD LOG · ' + date,
      title: '记录 ' + formatDateCN(date),
      body: '<form id="moodlog-form">' +
        '<div class="form-field"><label class="form-label">此刻更接近哪种心情？</label><div class="mood-emoji-row" id="moodlog-emoji-row">' + moodEmojiButtons(moodlogState.modalEmoji, 'mood-modal-emoji') + '</div></div>' +
        '<div class="form-field" style="margin-top:13px"><label class="form-label" for="moodlog-text">留言</label><textarea class="form-textarea" id="moodlog-text" maxlength="100" style="min-height:120px" placeholder="写下一句话，或只留下一个表情…"></textarea></div>' +
      '</form>',
      footer: '<button class="btn btn-ghost" type="button" data-modal-close="1">取消</button><button class="btn btn-accent" type="submit" form="moodlog-form">保存心情</button>',
      onMount: function (content, footer, api) {
        const form = $('#moodlog-form');
        form.addEventListener('submit', function (e) {
          e.preventDefault();
          const text = $('#moodlog-text').value.trim();
          const record = saveMoodRecord(date, moodlogState.modalEmoji, text);
          moodlogState.selectedDate = date;
          moodlogState.cursorDate = date;
          moodlogState.filter = 'all';
          api.close();
          if (AppState.currentView === 'moodlog') {
            renderMoodlog();
            setTimeout(function () { highlightTarget('mood-entry-' + record.id); }, 140);
          }
          toast('心情已记录', 'ok', 2000);
        });
      }
    });
  }

  /* ==========================================================================
     16.6 虚拟角色引擎
     ========================================================================== */
  function roleDefaultSettings() {
    return {
      todoRate: 0.3,
      noteRate: 0.2,
      moodRate: 0.3,
      chatRate: 0.5,
      autoCompleteRate: 0.8,
      cooldownValue: 1,
      cooldownUnit: 'hours'
    };
  }

  function roleDefaultPools() {
    return {
      todos: ['去买咖啡', '整理灵感板'],
      notes: ['今天阳光真好', '记得多喝水'],
      chats: ['我也这么觉得', '好累啊想休息']
    };
  }

  function normalizeRole(role) {
    const settings = roleDefaultSettings();
    const sourceSettings = role && role.settings ? role.settings : {};
    Object.keys(settings).forEach(function (key) {
      if (key === 'cooldownUnit') {
        settings[key] = sourceSettings[key] === 'minutes' ? 'minutes' : 'hours';
      } else if (key === 'cooldownValue') {
        settings[key] = Math.max(1, Number(sourceSettings[key]) || 1);
      } else {
        settings[key] = clamp(Number(sourceSettings[key]), 0, 1);
        if (!Number.isFinite(settings[key])) settings[key] = roleDefaultSettings()[key];
      }
    });
    const pools = roleDefaultPools();
    const sourcePools = role && role.pools ? role.pools : {};
    Object.keys(pools).forEach(function (key) {
      const list = Array.isArray(sourcePools[key]) ? sourcePools[key] : pools[key];
      pools[key] = list.map(function (item) { return String(item || '').trim(); }).filter(Boolean);
    });
    return {
      id: String(role && role.id ? role.id : uid('role')),
      name: String(role && role.name ? role.name : '未命名角色').slice(0, 24),
      settings: settings,
      pools: pools
    };
  }

  function getRoleStore() {
    let raw = Store.read(KEYS.roles, null);
    let changed = false;
    if (!raw || !Array.isArray(raw.roles)) {
      raw = {
        roles: clone(ROLE_SEED).map(normalizeRole),
        lastActiveTime: nowISO(),
        lastTriggers: {}
      };
      changed = true;
    }
    raw.roles = raw.roles.map(function (role) {
      const normalized = normalizeRole(role);
      if (JSON.stringify(normalized) !== JSON.stringify(role)) changed = true;
      return normalized;
    });
    if (!raw.lastTriggers || typeof raw.lastTriggers !== 'object' || Array.isArray(raw.lastTriggers)) {
      raw.lastTriggers = {};
      changed = true;
    }
    if (!raw.lastActiveTime || Number.isNaN(Date.parse(raw.lastActiveTime))) {
      raw.lastActiveTime = nowISO();
      changed = true;
    }
    if (changed) Store.write(KEYS.roles, raw, { silent: true });
    return raw;
  }

  function saveRoleStore(store) {
    Store.write(KEYS.roles, store);
  }

  function roleById(id, store) {
    const list = (store || getRoleStore()).roles || [];
    return list.find(function (role) { return role.id === id; }) || null;
  }

  function roleColorOf(id) {
    const source = String(id || 'role');
    let hash = 0;
    for (let i = 0; i < source.length; i += 1) hash = (hash * 31 + source.charCodeAt(i)) >>> 0;
    return ROLE_COLORS[hash % ROLE_COLORS.length];
  }

  function roleSoftColor(id) {
    const rgb = hexToRgb(roleColorOf(id));
    return 'rgba(' + rgb.r + ', ' + rgb.g + ', ' + rgb.b + ', 0.16)';
  }

  function roleTagHTML(name, id, extraClass) {
    if (!name) return '';
    return '<span class="author-tag ' + (extraClass || '') + '" style="--role-color:' + escapeHTML(roleColorOf(id)) + ';--role-soft:' + escapeHTML(roleSoftColor(id)) + '">@' + escapeHTML(name) + '</span>';
  }

  function sourceLabelHTML(name, id, extraClass) {
    const isRole = !!name;
    return '<span class="source-label ' + (isRole ? 'is-role' : 'is-self') + ' ' + (extraClass || '') + '" style="--role-color:' + escapeHTML(roleColorOf(id)) + ';--role-soft:' + escapeHTML(roleSoftColor(id)) + '">' + (isRole ? '[' + escapeHTML(name) + ']' : '[我]') + '</span>';
  }

  function roleCooldownMs(settings) {
    const value = Math.max(0.1, Number(settings && settings.cooldownValue) || 1);
    const unit = settings && settings.cooldownUnit === 'minutes' ? 60000 : 3600000;
    return Math.max(60000, Math.round(value * unit));
  }

  function roleCooldownLabel(settings) {
    const value = Number(settings && settings.cooldownValue) || 1;
    return value + (settings && settings.cooldownUnit === 'minutes' ? ' 分钟' : ' 小时');
  }

  async function installApp() {
    if (!deferredInstallPrompt) {
      toast('请用 Chrome / Edge 通过 HTTPS 或 localhost 打开，在浏览器菜单选择「安装应用 / 添加到桌面」。', 'warn', 5200);
      return;
    }
    try {
      deferredInstallPrompt.prompt();
      await deferredInstallPrompt.userChoice;
      deferredInstallPrompt = null;
    } catch (err) {
      console.warn('安装提示失败：', err);
      toast('当前浏览器未允许安装，请使用浏览器菜单手动添加。', 'warn');
    }
  }

  function roleCounts(roleId) {
    const taskData = Store.read(KEYS.tasks, { tasks: [] });
    const notes = Store.read(KEYS.notes, []);
    const moods = getMoodsStore();
    const tasks = (taskData.tasks || []).filter(function (task) { return task.authorId === roleId; });
    const noteCount = notes.filter(function (note) { return note.authorId === roleId; }).length;
    let moodCount = 0;
    Object.keys(moods).forEach(function (key) {
      (moods[key] || []).forEach(function (entry) {
        if (entry.authorId === roleId) moodCount += 1;
      });
    });
    return {
      todos: tasks.length,
      pendingTodos: tasks.filter(function (task) { return !task.done; }).length,
      notes: noteCount,
      moods: moodCount,
      total: tasks.length + noteCount + moodCount
    };
  }

  function roleListHTML(store) {
    return store.roles.map(function (role) {
      const counts = roleCounts(role.id);
      const active = role.id === roleUIState.selectedRoleId;
      return '<button class="role-list-item' + (active ? ' is-active' : '') + '" type="button" data-action="role-select" data-role-id="' + escapeHTML(role.id) + '" aria-pressed="' + (active ? 'true' : 'false') + '">' +
        '<span class="role-dot" style="--role-color:' + escapeHTML(roleColorOf(role.id)) + '"></span>' +
        '<span class="role-list-copy"><b>' + escapeHTML(role.name) + '</b><small>' + roleCooldownLabel(role.settings) + ' · ' + counts.total + ' 条内容</small></span>' +
        '</button>';
    }).join('');
  }

  function roleTagsHTML(pool, list) {
    return list.map(function (item, index) {
      return '<button class="role-tag" type="button" data-action="role-tag-delete" data-pool="' + escapeHTML(pool) + '" data-index="' + index + '" title="删除这条语料">' + escapeHTML(item) + '<span aria-hidden="true">×</span></button>';
    }).join('');
  }

  function rolePoolHTML(meta, draft) {
    const list = draft.pools[meta.key] || [];
    return '<div class="role-pool-card">' +
      '<div class="role-pool-head"><b>' + escapeHTML(meta.label) + '</b><span id="role-pool-count-' + meta.key + '">' + list.length + ' 条</span></div>' +
      '<textarea class="role-pool-input" id="role-pool-input-' + meta.key + '" rows="3" placeholder="' + escapeHTML(meta.placeholder) + '" data-role-pool-input="' + meta.key + '"></textarea>' +
      '<div class="role-pool-actions"><button class="btn btn-sm btn-ghost" type="button" data-action="role-pool-import" data-pool="' + meta.key + '">' + ic('plus') + ' 批量导入</button><span>按换行拆分</span></div>' +
      '<div class="role-tags" id="role-tags-' + meta.key + '">' + roleTagsHTML(meta.key, list) + '</div>' +
      '</div>';
  }

  function roleEditorHTML(role, draft, store) {
    const rates = ROLE_RATE_META.map(function (meta) {
      const value = Number(draft.settings[meta.key]) || 0;
      return '<label class="role-rate-row">' +
        '<span class="role-rate-label"><b>' + escapeHTML(meta.label) + '</b><em>' + meta.en + '</em></span>' +
        '<input type="range" min="0" max="1" step="0.01" value="' + value + '" data-role-rate="' + meta.key + '" aria-label="' + escapeHTML(meta.label) + '概率">' +
        '<b class="role-rate-value" data-rate-value="' + meta.key + '">' + Math.round(value * 100) + '%</b>' +
        '</label>';
    }).join('');
    const counts = roleCounts(role.id);
    const lastTrigger = store.lastTriggers[role.id];
    const lastText = lastTrigger && !Number.isNaN(Date.parse(lastTrigger)) ? formatDateTime(lastTrigger) : '尚未触发';
    const nextDate = lastTrigger && !Number.isNaN(Date.parse(lastTrigger))
      ? new Date(Date.parse(lastTrigger) + roleCooldownMs(draft.settings))
      : null;
    const nextText = nextDate ? (nextDate.getTime() <= Date.now() ? '等待下次检查' : formatDateTime(nextDate.toISOString())) : '—';
    const lastCheck = roleEngineState.lastTickAt ? formatDateTime(roleEngineState.lastTickAt) : '等待首次轮询';

    return '<div class="role-main">' +
      '<section class="card role-editor-card" id="module-role-settings">' +
        '<div class="role-editor-head"><div class="card-head-left"><p class="card-eyebrow">ROLE PROFILE · 角色设置</p><h2 class="card-title">' + escapeHTML(role.name) + '</h2></div>' +
          '<button class="btn btn-sm btn-danger-ghost" type="button" data-action="role-delete" data-role-id="' + escapeHTML(role.id) + '">删除角色</button></div>' +
        '<div class="role-field"><label class="form-label" for="role-name">角色名</label><input class="form-input" id="role-name" type="text" maxlength="24" value="' + escapeHTML(draft.name) + '" placeholder="给角色起一个名字"></div>' +
        '<div class="role-block"><div class="role-block-head"><h3>概率参数</h3><span>0 – 1，越大越常发生；心情 Emoji 复用全局池</span></div><div class="role-rate-grid">' + rates + '</div></div>' +
        '<div class="role-cooldown-row"><div><label class="form-label" for="role-cooldown-value">冷却时间</label><p class="form-hint">从上次行为触发开始计算；离线补偿也使用这个间隔。</p></div><div class="role-cooldown-controls"><input class="form-input" id="role-cooldown-value" type="number" min="1" step="1" value="' + escapeHTML(String(draft.settings.cooldownValue)) + '"><select class="form-input" id="role-cooldown-unit"><option value="minutes"' + (draft.settings.cooldownUnit === 'minutes' ? ' selected' : '') + '>分钟</option><option value="hours"' + (draft.settings.cooldownUnit === 'hours' ? ' selected' : '') + '>小时</option></select></div></div>' +
        '<div class="role-block"><div class="role-block-head"><h3>语料库</h3><span>一行一条；导入后变成可删除的 Tag</span></div><div class="role-pools-grid">' + ROLE_POOL_META.map(function (meta) { return rolePoolHTML(meta, draft); }).join('') + '</div></div>' +
        '<div class="role-save-row"><span class="role-save-hint">保存后会更新角色名下的历史内容署名；内容本身保留。</span><button class="btn btn-accent" type="button" data-action="role-save">保存设置</button></div>' +
      '</section>' +
      '<section class="card role-status-card" id="module-role-engine">' +
        '<div class="card-head"><div class="card-head-left"><p class="card-eyebrow">BEHAVIOR ENGINE · 行为引擎</p><h2 class="card-title">让角色按自己的节奏生活</h2></div><span class="summary-count">AUTO / 60s</span></div>' +
        '<div class="role-status-grid">' +
          '<div class="role-status-item"><span>上次触发</span><b>' + escapeHTML(lastText) + '</b></div>' +
          '<div class="role-status-item"><span>下次触发窗口</span><b>' + escapeHTML(nextText) + '</b></div>' +
          '<div class="role-status-item"><span>冷却</span><b>' + escapeHTML(roleCooldownLabel(draft.settings)) + '</b></div>' +
          '<div class="role-status-item"><span>自动完成率</span><b>' + Math.round(draft.settings.autoCompleteRate * 100) + '%</b></div>' +
        '</div>' +
        '<div class="role-counts"><span>待办 <b>' + counts.todos + '</b><em>' + counts.pendingTodos + ' 未完成</em></span><span>便签 <b>' + counts.notes + '</b></span><span>心情 <b>' + counts.moods + '</b></span></div>' +
        '<div class="role-engine-heartbeat"><i></i><span>引擎运行中 · 每 60 秒自主轮询 · 上次检查 ' + escapeHTML(lastCheck) + '</span></div>' +
        '<div class="role-engine-actions"><button class="btn btn-sm btn-ghost" type="button" data-action="role-run" data-role-id="' + escapeHTML(role.id) + '">立即掷骰（测试）</button><button class="btn btn-sm btn-ghost" type="button" data-action="role-debug" title="在控制台输出角色引擎判断状态">调试</button><p>后台每 1 分钟检查一次；离线超过冷却时间时会自动补偿。</p></div>' +
      '</section>' +
      '</div>';
  }

  function renderRole() {
    const view = $('#view-role');
    if (!view) return;
    const store = getRoleStore();
    const top = '<div class="role-top"><div><p class="card-eyebrow">ROLE ENGINE · 角色</p><h2 class="mood-header-title">让角色在自己的节奏里生活</h2><p class="mood-header-sub">角色会按概率写待办、便签和心情；所有生成内容都会带 @角色名 标签，并与你的内容混排。</p></div><button class="btn btn-sm btn-accent" type="button" data-action="role-new">' + ic('plus') + ' 新建角色</button></div>';
    if (!store.roles.length) {
      view.innerHTML = top + '<div class="card role-empty-card"><span class="role-empty-mark">☾</span><b>还没有角色</b><p>建一个角色，让它在你的工作台里留下待办、便签和心情。</p><button class="btn btn-sm btn-accent" type="button" data-action="role-new">创建第一个角色</button></div>';
      return;
    }
    if (!roleUIState.selectedRoleId || !store.roles.some(function (role) { return role.id === roleUIState.selectedRoleId; })) {
      roleUIState.selectedRoleId = store.roles[0].id;
    }
    const role = roleById(roleUIState.selectedRoleId, store) || store.roles[0];
    if (!roleUIState.draft || roleUIState.draft.id !== role.id) roleUIState.draft = clone(role);
    view.innerHTML = top +
      '<div class="role-layout">' +
        '<aside class="card role-list-card"><div class="card-head"><div class="card-head-left"><p class="card-eyebrow">CAST · 角色列表</p><h2 class="card-title">我的角色</h2></div><span class="summary-count">' + store.roles.length + '</span></div><div class="role-list">' + roleListHTML(store) + '</div><button class="btn btn-sm btn-ghost role-new-btn" type="button" data-action="role-new">' + ic('plus') + ' 新建角色</button></aside>' +
        roleEditorHTML(role, roleUIState.draft, store) +
      '</div>';
    bindRoleEditor();
  }

  function bindRoleEditor() {
    const draft = roleUIState.draft;
    if (!draft) return;
    const nameInput = $('#role-name');
    if (nameInput) {
      nameInput.addEventListener('input', function () { draft.name = nameInput.value.slice(0, 24); });
    }
    $$('[data-role-rate]').forEach(function (input) {
      input.addEventListener('input', function () {
        const key = input.getAttribute('data-role-rate');
        draft.settings[key] = clamp(Number(input.value), 0, 1);
        const output = $('[data-rate-value="' + key + '"]');
        if (output) output.textContent = Math.round(draft.settings[key] * 100) + '%';
      });
    });
    const cooldownValue = $('#role-cooldown-value');
    if (cooldownValue) {
      cooldownValue.addEventListener('input', function () {
        draft.settings.cooldownValue = Math.max(1, Number(cooldownValue.value) || 1);
      });
    }
    const cooldownUnit = $('#role-cooldown-unit');
    if (cooldownUnit) {
      cooldownUnit.addEventListener('change', function () {
        draft.settings.cooldownUnit = cooldownUnit.value === 'minutes' ? 'minutes' : 'hours';
      });
    }
  }

  function renderRolePoolTags(pool) {
    const draft = roleUIState.draft;
    if (!draft) return;
    const list = draft.pools[pool] || [];
    const box = $('#role-tags-' + pool);
    if (box) box.innerHTML = roleTagsHTML(pool, list);
    const count = $('#role-pool-count-' + pool);
    if (count) count.textContent = list.length + ' 条';
  }

  function createRole(store) {
    const role = normalizeRole({
      id: uid('role'),
      name: '角色 ' + (store.roles.length + 1),
      settings: roleDefaultSettings(),
      pools: roleDefaultPools()
    });
    store.roles.push(role);
    store.lastTriggers[role.id] = nowISO();
    saveRoleStore(store);
    roleUIState.selectedRoleId = role.id;
    roleUIState.draft = null;
    return role;
  }

  function deleteRoleById(roleId) {
    const store = getRoleStore();
    const role = roleById(roleId, store);
    if (!role) return;
    confirmDialog({
      title: '删除角色「' + role.name + '」？',
      message: '角色已生成的待办、便签和心情会保留，但不再继续生成。',
      confirmText: '删除角色',
      danger: true
    }).then(function (ok) {
      if (!ok) return;
      const next = getRoleStore();
      next.roles = next.roles.filter(function (item) { return item.id !== roleId; });
      if (next.lastTriggers) delete next.lastTriggers[roleId];
      saveRoleStore(next);
      if (roleUIState.selectedRoleId === roleId) {
        roleUIState.selectedRoleId = next.roles.length ? next.roles[0].id : null;
        roleUIState.draft = null;
      }
      if (moodlogState.filter === roleId) moodlogState.filter = 'all';
      renderRole();
      toast('角色已删除', 'ok');
    });
  }

  function updateRoleAuthorNames(roleId, name) {
    const taskData = Store.read(KEYS.tasks, { tasks: [] });
    let changed = false;
    (taskData.tasks || []).forEach(function (task) {
      if (task.authorId === roleId && task.authorName !== name) {
        task.authorName = name;
        changed = true;
      }
    });
    if (changed) Store.write(KEYS.tasks, taskData);
    const notes = Store.read(KEYS.notes, []);
    changed = false;
    notes.forEach(function (note) {
      if (note.authorId === roleId && note.authorName !== name) {
        note.authorName = name;
        changed = true;
      }
    });
    if (changed) Store.write(KEYS.notes, notes);
    const moods = getMoodsStore();
    changed = false;
    Object.keys(moods).forEach(function (key) {
      (moods[key] || []).forEach(function (entry) {
        if (entry.authorId === roleId && entry.authorName !== name) {
          entry.authorName = name;
          changed = true;
        }
      });
    });
    if (changed) Store.write(KEYS.moods, moods);
  }

  function saveRoleDraft() {
    const draft = roleUIState.draft;
    if (!draft) return;
    if (!String(draft.name || '').trim()) {
      toast('角色需要有一个名字。', 'warn');
      return;
    }
    const store = getRoleStore();
    const index = store.roles.findIndex(function (role) { return role.id === draft.id; });
    if (index < 0) return;
    const normalized = normalizeRole(draft);
    const oldName = store.roles[index].name;
    store.roles[index] = normalized;
    if (oldName !== normalized.name) updateRoleAuthorNames(normalized.id, normalized.name);
    saveRoleStore(store);
    roleUIState.draft = clone(normalized);
    renderRole();
    toast('角色设置已保存', 'ok');
  }

  function rolePick(role, pool, fallback) {
    const list = role && role.pools && Array.isArray(role.pools[pool]) ? role.pools[pool] : [];
    if (!list.length) return fallback || '';
    return list[Math.floor(Math.random() * list.length)];
  }

  function roleMaybeChat(role) {
    const rate = Number(role.settings.chatRate) || 0;
    if (Math.random() >= rate) return '';
    return rolePick(role, 'chats', '');
  }

  async function createRoleTodo(role, at) {
    const data = Store.read(KEYS.tasks, { categories: [], tasks: [] });
    data.categories = data.categories || [];
    data.tasks = data.tasks || [];
    let category = data.categories[0];
    if (!category) {
      category = { id: uid('cat'), name: '角色', color: '#B77C89', createdAt: nowISO() };
      data.categories.push(category);
    }
    const title = rolePick(role, 'todos', '角色的待办');
    if (!title) return false;
    const safeTitle = title.slice(0, 90);
    const localDup = data.tasks.some(function (task) {
      return task.title === safeTitle && task.authorId === role.id;
    });
    if (localDup) return false;
    const cloudDup = await cloudContentExists(CLOUD_TABLE_NAMES.todos, { title: safeTitle });
    if (cloudDup) return false;
    const stamp = at.toISOString();
    const task = {
      id: uid('task'),
      categoryId: category.id,
      title: safeTitle,
      priority: 'medium',
      dueDate: dateKey(at),
      done: false,
      subtasks: [],
      completedAt: null,
      createdAt: stamp,
      updatedAt: stamp,
      authorId: role.id,
      authorName: role.name
    };
    data.tasks.push(task);
    Store.write(KEYS.tasks, data);
    try {
      await insertCloudRow(CLOUD_TABLE_NAMES.todos, task);
    } catch (err) {
      console.warn('角色待办云端写入失败，将由队列重试：', err);
    }
    return true;
  }

  async function createRoleNote(role, at) {
    const text = rolePick(role, 'notes', '今天也有一点小小的好事。');
    if (!text) return false;
    const safeText = text.slice(0, 180);
    const notes = Store.read(KEYS.notes, []);
    const localDup = notes.some(function (note) {
      return note.text === safeText && note.authorId === role.id;
    });
    if (localDup) return false;
    const cloudDup = await cloudContentExists(CLOUD_TABLE_NAMES.notes, { text: safeText });
    if (cloudDup) return false;
    const color = NOTE_COLORS[Math.floor(Math.random() * NOTE_COLORS.length)];
    const stamp = at.toISOString();
    const note = {
      id: uid('note'),
      text: safeText,
      color: color.id,
      shape: randomNoteShape(),
      xPct: 0,
      yPct: 0,
      rotation: Math.random() * 8 - 4,
      chat: roleMaybeChat(role),
      authorId: role.id,
      authorName: role.name,
      createdAt: stamp,
      updatedAt: stamp
    };
    notes.push(note);
    Store.write(KEYS.notes, notes);
    try {
      await insertCloudRow(CLOUD_TABLE_NAMES.notes, note);
    } catch (err) {
      console.warn('角色便签云端写入失败，将由队列重试：', err);
    }
    return true;
  }

  async function createRoleMood(role, at) {
    const baseText = Math.random() < 0.55 ? rolePick(role, 'notes', '') : '';
    const safeText = baseText.slice(0, 100);
    const chat = roleMaybeChat(role);
    const emoji = GLOBAL_EMOJI_POOL[Math.floor(Math.random() * GLOBAL_EMOJI_POOL.length)] || '😌';
    const moods = getMoodsStore();
    const key = dateKey(at);
    const list = Array.isArray(moods[key]) ? moods[key] : [];
    const localDup = list.some(function (mood) {
      return mood.emoji === emoji && String(mood.text || '') === safeText;
    });
    if (localDup) return false;
    const cloudDup = await cloudContentExists(CLOUD_TABLE_NAMES.moods, {
      emoji: emoji,
      text: safeText
    });
    if (cloudDup) return false;
    const mood = {
      id: uid('mood'),
      time: pad(at.getHours()) + ':' + pad(at.getMinutes()),
      emoji: emoji,
      text: safeText,
      chat: chat,
      createdAt: at.toISOString(),
      authorId: role.id,
      authorName: role.name
    };
    list.push(mood);
    moods[key] = list;
    Store.write(KEYS.moods, moods);
    try {
      const cloudMood = Object.assign({}, mood, { __date: key });
      await insertCloudRow(CLOUD_TABLE_NAMES.moods, cloudMood);
    } catch (err) {
      console.warn('角色心情云端写入失败，将由队列重试：', err);
    }
    return true;
  }

  async function performRoleBehavior(role, at) {
    const counts = { todos: 0, notes: 0, moods: 0 };
    if (!role || !role.settings) return counts;
    const roll = {
      role: role.name,
      todo: Math.random(),
      note: Math.random(),
      mood: Math.random()
    };
    if (roll.todo < Number(role.settings.todoRate || 0)) {
      if (await createRoleTodo(role, at)) counts.todos += 1;
    }
    if (roll.note < Number(role.settings.noteRate || 0)) {
      if (await createRoleNote(role, at)) counts.notes += 1;
    }
    if (roll.mood < Number(role.settings.moodRate || 0)) {
      if (await createRoleMood(role, at)) counts.moods += 1;
    }
    console.debug('[角色引擎] 掷骰', {
      role: role.name,
      rates: role.settings,
      roll: roll,
      generated: counts
    });
    return counts;
  }

  function checkRoleAutoComplete(now, store) {
    const taskData = Store.read(KEYS.tasks, { tasks: [] });
    const tasks = taskData.tasks || [];
    let completed = 0;
    tasks.forEach(function (task) {
      if (!task.authorId || task.done) return;
      const role = roleById(task.authorId, store);
      if (!role) return;
      const created = Date.parse(task.createdAt || '');
      if (!Number.isFinite(created)) return;
      if (now.getTime() - created < roleCooldownMs(role.settings)) return;
      if (Math.random() >= Number(role.settings.autoCompleteRate || 0)) return;
      task.done = true;
      task.completedAt = now.toISOString();
      task.updatedAt = now.toISOString();
      completed += 1;
    });
    if (completed) Store.write(KEYS.tasks, taskData);
    return completed;
  }

  function softRefreshAfterRoleEngine() {
    if (Modal.isOpen() || noteDetailState.open) return;
    const active = document.activeElement;
    if (active && /^(INPUT|TEXTAREA|SELECT)$/.test(active.tagName)) return;
    if (AppState.currentView === 'role') {
      renderRole();
      return;
    }
    if (['today', 'plan', 'room', 'moodlog'].indexOf(AppState.currentView) < 0) return;
    renderCurrentView();
  }

  function saveRoleHeartbeat() {
    const store = getRoleStore();
    store.lastActiveTime = nowISO();
    Store.write(KEYS.roles, store, { silent: true });
  }

  async function compensateRoleOffline(store, now) {
    const total = { todos: 0, notes: 0, moods: 0, completed: 0 };
    const lastActive = Date.parse(store.lastActiveTime || '');
    if (!Number.isFinite(lastActive) || now.getTime() - lastActive <= 60000) return total;
    for (let r = 0; r < store.roles.length; r += 1) {
      const role = store.roles[r];
      const cooldown = roleCooldownMs(role.settings);
      const ticks = Math.min(12, Math.floor((now.getTime() - lastActive) / cooldown));
      if (ticks <= 0) continue;
      for (let i = 0; i < ticks; i += 1) {
        const at = new Date(now.getTime() - (ticks - i) * cooldown);
        const counts = await performRoleBehavior(role, at);
        total.todos += counts.todos;
        total.notes += counts.notes;
        total.moods += counts.moods;
      }
      store.lastTriggers[role.id] = now.toISOString();
    }
    total.completed = checkRoleAutoComplete(now, store);
    store.lastActiveTime = now.toISOString();
    saveRoleStore(store);
    return total;
  }

  async function runRoleEngine() {
    if (!roleEngineState.started) return;
    if (roleEngineState.running) return;
    roleEngineState.running = true;
    try {
      const store = getRoleStore();
      const now = new Date();
      let changes = 0;
      for (let i = 0; i < store.roles.length; i += 1) {
        const role = store.roles[i];
        const last = Date.parse(store.lastTriggers[role.id] || '');
        if (!Number.isFinite(last)) {
          store.lastTriggers[role.id] = now.toISOString();
          continue;
        }
        if (now.getTime() - last < roleCooldownMs(role.settings)) continue;
        const counts = await performRoleBehavior(role, now);
        changes += counts.todos + counts.notes + counts.moods;
        store.lastTriggers[role.id] = now.toISOString();
      }
      const completed = checkRoleAutoComplete(now, store);
      changes += completed;
      store.lastActiveTime = now.toISOString();
      saveRoleStore(store);
      roleEngineState.lastTickAt = now.toISOString();
      if (changes) {
        console.info('[Yvonne Studio] 角色引擎本轮生成', { changes: changes });
        softRefreshAfterRoleEngine();
      }
    } catch (err) {
      console.warn('角色引擎检查失败：', err);
    } finally {
      roleEngineState.running = false;
    }
  }

  async function runRoleManual(roleId) {
    const store = getRoleStore();
    const role = roleById(roleId, store);
    if (!role) return;
    const now = new Date();
    const counts = await performRoleBehavior(role, now);
    const completed = checkRoleAutoComplete(now, store);
    store.lastTriggers[role.id] = now.toISOString();
    store.lastActiveTime = now.toISOString();
    saveRoleStore(store);
    roleEngineState.lastTickAt = now.toISOString();
    renderRole();
    const total = counts.todos + counts.notes + counts.moods;
    if (total) {
      toast('掷骰结果 · 待办 ' + counts.todos + ' / 便签 ' + counts.notes + ' / 心情 ' + counts.moods, 'ok', 3200);
    } else if (completed) {
      toast('没有生成新内容，但自动完成了 ' + completed + ' 个待办', 'ok', 2800);
    } else {
      toast('这次骰子没有落下内容', 'warn', 2200);
    }
  }

  function ensureRoleEngineStarted() {
    if (roleEngineState.started) return;
    roleEngineState.started = true;
    initRoleEngine();
  }

  function stopRoleEngine() {
    roleEngineState.started = false;
    if (roleEngineState.timer) {
      clearInterval(roleEngineState.timer);
      roleEngineState.timer = null;
    }
    if (roleEngineState.watchdog) {
      clearInterval(roleEngineState.watchdog);
      roleEngineState.watchdog = null;
    }
  }

  function debugRoleEngineState() {
    const store = getRoleStore();
    const now = Date.now();
    const log = {
      started: roleEngineState.started,
      running: roleEngineState.running,
      lastTickAt: roleEngineState.lastTickAt,
      roles: []
    };
    store.roles.forEach(function (role) {
      const last = Date.parse(store.lastTriggers[role.id] || '');
      const cooldown = roleCooldownMs(role.settings);
      log.roles.push({
        id: role.id,
        name: role.name,
        settings: role.settings,
        cooldownMs: cooldown,
        lastTriggerAt: store.lastTriggers[role.id] || null,
        elapsedMs: Number.isFinite(last) ? now - last : null,
        cooldownDue: Number.isFinite(last) ? now - last >= cooldown : true
      });
    });
    console.log('[Yvonne Studio] 角色引擎调试状态', log);
    return log;
  }

  async function initRoleEngine() {
    if (roleEngineState.started !== true) roleEngineState.started = true;
    const store = getRoleStore();
    const now = new Date();
    const lastActive = Date.parse(store.lastActiveTime || '');
    let compensation = { todos: 0, notes: 0, moods: 0, completed: 0 };
    if (Number.isFinite(lastActive) && now.getTime() - lastActive > 60000) {
      compensation = await compensateRoleOffline(store, now);
    }
    if (!roleEngineState.started) return;
    store.roles.forEach(function (role) {
      if (!store.lastTriggers[role.id]) store.lastTriggers[role.id] = now.toISOString();
    });
    store.lastActiveTime = now.toISOString();
    saveRoleStore(store);
    roleEngineState.lastTickAt = now.toISOString();
    const total = compensation.todos + compensation.notes + compensation.moods;
    if (total || compensation.completed) {
      setTimeout(function () {
        toast('角色补上了 ' + total + ' 条内容' + (compensation.completed ? '，并完成了 ' + compensation.completed + ' 个待办' : ''), 'ok', 4200);
      }, 1200);
    }
    if (roleEngineState.timer) clearInterval(roleEngineState.timer);
    roleEngineState.timer = setInterval(runRoleEngine, 60000);
    if (roleEngineState.watchdog) clearInterval(roleEngineState.watchdog);
    roleEngineState.watchdog = setInterval(function () {
      const last = Date.parse(roleEngineState.lastTickAt || '');
      if (!Number.isFinite(last) || Date.now() - last > 70000) runRoleEngine();
    }, 20000);

    if (!roleEngineState.engineBound) {
      roleEngineState.engineBound = true;
      document.addEventListener('visibilitychange', async function () {
        if (!roleEngineState.started) return;
        if (document.hidden) {
          saveRoleHeartbeat();
          return;
        }
        const fresh = getRoleStore();
        const result = await compensateRoleOffline(fresh, new Date());
        if (result.todos + result.notes + result.moods + result.completed) softRefreshAfterRoleEngine();
        runRoleEngine();
      });
      window.addEventListener('beforeunload', saveRoleHeartbeat);
    }
  }

  function moodlogFilterOptions() {
    const store = getRoleStore();
    return [{ id: 'all', label: 'All' }, { id: 'me', label: '我' }].concat(store.roles.map(function (role) {
      return { id: role.id, label: role.name };
    }));
  }

  function filterMoodRecords(records) {
    const filter = moodlogState.filter;
    if (!filter || filter === 'all') return records;
    if (filter === 'me') return records.filter(function (entry) { return !entry.authorId; });
    return records.filter(function (entry) { return entry.authorId === filter; });
  }

  /* ==========================================================================
     16.7 近期便签详情弹窗
     ========================================================================== */
  function openNoteDetail(noteId) {
    const notes = Store.read(KEYS.notes, []);
    const note = notes.find(function (item) { return item.id === noteId; });
    const overlay = $('#note-detail');
    const content = $('#note-detail-content');
    if (!note || !overlay || !content) return;
    const color = noteColorOf(note.color);
    const shape = noteShapeOf(note.shape);
    const author = note.authorName || APP.owner;
    const isRole = !!note.authorName;
    const dateText = formatDateTime(note.updatedAt || note.createdAt);
    content.innerHTML =
      '<div class="note-detail-head"><p class="note-detail-eyebrow">STICKY NOTE · 便签详情</p><h2 class="note-detail-title" id="note-detail-title">贴在墙上的话</h2></div>' +
      '<div class="note-detail-preview" style="--note-paper:' + color.paper + ';--note-ink:' + color.ink + ';--note-clip:' + escapeHTML(shape.clip) + '"><span>' + escapeHTML(note.text) + '</span></div>' +
      (note.chat ? '<p class="note-detail-chat">“' + escapeHTML(note.chat) + '”</p>' : '') +
      '<div class="note-detail-meta">' +
        '<div><span>颜色</span><b><i class="note-color-dot" style="background:' + color.paper + '"></i>' + escapeHTML(color.label) + '</b></div>' +
        '<div><span>形状</span><b>' + escapeHTML(shape.label) + '</b></div>' +
        '<div><span>作者</span><b>' + (isRole ? roleTagHTML(note.authorName, note.authorId) : escapeHTML(author)) + '</b></div>' +
        '<div><span>最后更新</span><b>' + escapeHTML(dateText) + '</b></div>' +
      '</div>';
    noteDetailState.open = true;
    noteDetailState.noteId = noteId;
    noteDetailState.lastFocus = document.activeElement;
    overlay.hidden = false;
    document.body.classList.add('note-detail-open');
    const closeBtn = overlay.querySelector('[data-note-detail-close]');
    if (hasGSAP() && !prefersReducedMotion()) {
      window.gsap.fromTo(overlay, { opacity: 0 }, { opacity: 1, duration: 0.24, ease: 'power2.out' });
      window.gsap.fromTo(overlay.querySelector('.note-detail-card'), { scale: 0.94, y: 18, opacity: 0 }, { scale: 1, y: 0, opacity: 1, duration: 0.38, ease: 'back.out(1.25)' });
    }
    if (closeBtn) setTimeout(function () { closeBtn.focus(); }, 50);
  }

  function closeNoteDetail() {
    if (!noteDetailState.open) return;
    const overlay = $('#note-detail');
    noteDetailState.open = false;
    noteDetailState.noteId = null;
    document.body.classList.remove('note-detail-open');
    if (!overlay) return;
    if (hasGSAP() && !prefersReducedMotion()) {
      window.gsap.to(overlay, {
        opacity: 0,
        duration: 0.2,
        ease: 'power2.in',
        onComplete: function () {
          overlay.hidden = true;
          overlay.style.opacity = '';
          const card = overlay.querySelector('.note-detail-card');
          if (card) window.gsap.set(card, { clearProps: 'transform,opacity' });
          if (noteDetailState.lastFocus && typeof noteDetailState.lastFocus.focus === 'function') noteDetailState.lastFocus.focus();
        }
      });
    } else {
      overlay.hidden = true;
      overlay.style.opacity = '';
      if (noteDetailState.lastFocus && typeof noteDetailState.lastFocus.focus === 'function') noteDetailState.lastFocus.focus();
    }
  }

  /* ==========================================================================
     17. 设置 / JSON 备份 / 初始化
     ========================================================================== */
  function openSettings() {
    const s = settings();
    const permission = ('Notification' in window) ? window.Notification.permission : 'unsupported';
    const notificationLabel = permission === 'granted'
      ? (s.notificationsEnabled ? '已开启桌面通知' : '已授权，但当前关闭')
      : permission === 'denied' ? '浏览器已拒绝通知权限' : permission === 'unsupported' ? '当前浏览器不支持' : '尚未请求权限';
    const accountBlock = cloudState.user
      ? '<div class="settings-section"><p class="micro">ACCOUNT · 云端账户</p><div class="row-between" style="margin-top:8px"><span class="modal-copy">' + escapeHTML(cloudState.user.email || '已登录') + '</span><button class="btn btn-sm btn-ghost" type="button" data-action="sign-out">退出登录</button></div><p class="form-hint" style="margin-top:7px">数据已同步到当前账户的 ws_ 表。</p></div>'
      : '<div class="settings-section"><p class="micro">ACCOUNT · 云端账户</p><div class="row-between" style="margin-top:8px"><span class="modal-copy">当前为本地模式</span><button class="btn btn-sm btn-ghost" type="button" data-action="open-auth">登录并同步</button></div><p class="form-hint" style="margin-top:7px">登录后会从 Supabase 拉取当前账户的 ws_ 数据。</p></div>';
    Modal.open({
      eyebrow: 'PREFERENCES',
      title: '设置与偏好',
      wide: true,
      body:
        '<div class="settings-section"><p class="micro">APPEARANCE · 皮肤</p><div class="theme-options settings-themes">' + themeOptionsHTML() + '</div><p class="form-hint" style="margin-top:8px">只改变 CSS 变量；刷新或换设备后仍会记住当前皮肤。</p></div>' +
        accountBlock +
        '<div class="settings-section"><p class="micro">REMINDERS · 提醒</p><div class="row-between" style="margin-top:8px"><span class="modal-copy">桌面通知：<span id="settings-notification-status">' + escapeHTML(notificationLabel) + '</span></span><button class="btn btn-sm btn-ghost" type="button" data-action="toggle-notifications">' + ic('bell') + ' 管理通知</button></div><p class="form-hint" style="margin-top:7px">页面内提醒始终可用；桌面通知需要浏览器授权。纯前端页面关闭后无法后台计时。</p></div>' +
        '<div class="settings-section"><p class="micro">DATA · 数据</p><div class="backup-actions" style="grid-template-columns:1fr 1fr;max-width:420px;margin-top:9px"><button class="mini-btn" type="button" data-action="export-backup">' + ic('download') + ' 导出全部 JSON</button><button class="mini-btn" type="button" data-action="import-backup">' + ic('upload') + ' 导入恢复</button></div><div class="backup-actions" style="grid-template-columns:1fr;max-width:420px;margin-top:6px"><button class="mini-btn is-danger" type="button" data-action="clear-cloud-data">' + ic('trash') + ' 清空我的云端数据</button></div><p class="form-hint" id="settings-storage" style="margin-top:8px">正在统计…</p><p class="form-hint" style="margin-top:8px">备份包含结构化数据、灵感板图片与画室快照（Base64）。文件可能较大，请妥善保存。</p></div>' +
        '<div class="settings-section"><p class="micro">APP · 桌面应用</p><div class="row-between" style="margin-top:8px"><span class="modal-copy">Yvonne\'s Studio 可安装为独立窗口应用。</span><button class="btn btn-sm btn-ghost" type="button" data-action="install-app">' + ic('download') + ' 安装到桌面</button></div><p class="form-hint" style="margin-top:7px">需要 Chrome / Edge 通过 HTTPS 或 localhost 打开；直接双击 file:// 打开时，浏览器通常不允许安装或注册 Service Worker。</p></div>' +
        '<div class="settings-section"><p class="micro">ABOUT</p><p class="modal-copy" style="margin-top:7px">' + escapeHTML(APP.name) + ' · ' + escapeHTML(APP.subtitle) + '<br>Supabase 云端账户 · 数据按用户隔离<br><span class="mono" style="font-size:8.5px">schema v' + escapeHTML(String(APP.schemaVersion)) + ' · ' + escapeHTML(APP.storagePrefix) + '</span></p></div>',
      footer: '<button class="btn btn-ghost" type="button" data-modal-close="1">关闭</button>',
      onMount: function () {
        updateStorageNote();
      }
    });
  }

  async function updateStorageNote() {
    const persistent = Store.isPersistent();
    const bytes = Store.bytes();
    const sizeText = bytes > 1024 * 1024 ? (bytes / 1024 / 1024).toFixed(1) + ' MB' : Math.max(0.1, bytes / 1024).toFixed(1) + ' KB';
    let imageText = '图片 —';
    try {
      const images = await ImageStore.getAll();
      imageText = images.length + ' 张图片';
    } catch (err) {
      imageText = '图片不可用';
    }
    const text = (persistent ? 'localStorage' : '临时内存') + ' · ' + sizeText + ' · ' + imageText;
    const sidebar = $('#storage-note');
    if (sidebar) sidebar.textContent = text + (persistent ? '' : ' · 建议换 Chrome/Edge');
    const settingsNote = $('#settings-storage');
    if (settingsNote) settingsNote.textContent = text;
  }

  async function exportBackup() {
    try {
      toast('正在打包全部数据…', 'ok', 2600);
      if (cloudIsActive()) {
        if (cloudState.pending.size) await flushCloudQueue();
        await cloudSnapshotForBackup();
      }
      const data = {};
      DATA_KEYS.forEach(function (key) {
        data[key] = Store.read(key, null);
      });
      const imageRecords = await ImageStore.getAll();
      const images = [];
      for (let i = 0; i < imageRecords.length; i += 1) {
        const record = imageRecords[i];
        try {
          images.push({
            id: record.id,
            name: record.name,
            mime: record.mime,
            width: record.width,
            height: record.height,
            createdAt: record.createdAt,
            dataUrl: await blobToDataURL(record.blob)
          });
        } catch (err) { /* skip broken */ }
      }
      let sketch = null;
      try {
        const record = await SketchStore.load();
        if (record && record.blob) {
          sketch = { updatedAt: record.updatedAt, dataUrl: await blobToDataURL(record.blob) };
        }
      } catch (err) { /* noop */ }
      const payload = {
        app: APP.name,
        schemaVersion: APP.schemaVersion,
        exportedAt: nowISO(),
        data: data,
        images: images,
        sketch: sketch
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const stamp = new Date();
      const filename = 'yvonne-studio-backup-' + dateKey(stamp) + '-' + pad(stamp.getHours()) + pad(stamp.getMinutes()) + '.json';
      downloadBlob(blob, filename);
      toast('备份已导出 · ' + images.length + ' 张图片' + (sketch ? ' · 含画室' : ''), 'ok', 4200);
    } catch (err) {
      toast('导出失败：' + err.message, 'error', 5200);
    }
  }

  function triggerImport() {
    const input = $('#backup-file-input');
    if (input) input.click();
  }

  async function importBackupFile(file) {
    if (!file) return;
    let payload;
    try {
      const text = await file.text();
      payload = JSON.parse(text);
    } catch (err) {
      toast('JSON 解析失败，文件没有导入。', 'error', 4200);
      return;
    }
    if (!payload || typeof payload !== 'object' || !payload.data || typeof payload.data !== 'object') {
      toast('这不是本工作台的有效备份文件。', 'error', 4200);
      return;
    }
    if (!payload.app || payload.schemaVersion == null) {
      toast('备份缺少 app / schemaVersion 标记，已停止导入。', 'error', 4600);
      return;
    }
    const counts = Object.keys(payload.data).filter(function (k) { return payload.data[k] != null; }).length;
    const imageCount = Array.isArray(payload.images) ? payload.images.length : 0;
    const ok = await confirmDialog({
      title: '导入并覆盖当前数据？',
      message: '这会用备份中的内容替换当前工作台的全部数据，且不能撤销。',
      detail: '备份包含 ' + counts + ' 组数据、' + imageCount + ' 张图片' + (payload.sketch ? '、1 份画室快照' : '') + '。',
      confirmText: '覆盖并恢复',
      danger: true
    });
    if (!ok) return;
    try {
      cloudState.hydrating = true;
      DATA_KEYS.forEach(function (key) {
        if (Object.prototype.hasOwnProperty.call(payload.data, key) && payload.data[key] != null) {
          Store.write(key, payload.data[key], { silent: true });
        }
      });
      await ImageStore.clear();
      await SketchStore.clear();
      if (Array.isArray(payload.images)) {
        for (let i = 0; i < payload.images.length; i += 1) {
          const img = payload.images[i];
          if (!img || !img.dataUrl) continue;
          try {
            const blob = dataURLToBlob(img.dataUrl);
            await ImageStore.add(blob, {
              id: img.id,
              name: img.name,
              mime: img.mime
            });
          } catch (err) { /* skip */ }
        }
      }
      if (payload.sketch && payload.sketch.dataUrl) {
        try { await SketchStore.save(dataURLToBlob(payload.sketch.dataUrl)); } catch (err) { /* noop */ }
      }
      cloudState.hydrating = false;
      if (cloudIsActive()) {
        await pushAllCloud({ replace: true });
        cloudState.deleted = {};
        saveCloudDeleted();
        CLOUD_SYNC_KEYS.forEach(function (key) {
          cloudState.snapshots[key] = JSON.stringify(Store.read(key, null));
        });
      }
      toast('数据已恢复，正在刷新…', 'ok', 1800);
      setTimeout(function () { window.location.reload(); }, 900);
    } catch (err) {
      cloudState.hydrating = false;
      toast('导入失败：' + err.message, 'error', 5600);
    }
  }

  /* ==========================================================================
     事件绑定与初始化
     ========================================================================== */
  function bindGlobalEvents() {
    document.addEventListener('pointerdown', beginNoteDrag, { capture: true, passive: false });
    document.addEventListener('pointermove', moveNoteDrag, { capture: true, passive: false });
    document.addEventListener('pointerup', endNoteDrag, true);
    document.addEventListener('pointercancel', cancelNoteDrag, true);

    document.addEventListener('click', function (event) {
      if (event.target.closest('[data-note-detail-close]')) {
        event.preventDefault();
        closeNoteDetail();
        return;
      }
      if (noteDetailState.open && event.target.closest('#note-detail') && !event.target.closest('.note-detail-card')) {
        event.preventDefault();
        closeNoteDetail();
        return;
      }

      const modalClose = event.target.closest('[data-modal-close]');
      if (modalClose) {
        event.preventDefault();
        Modal.close(false);
        return;
      }

      const themeBtn = event.target.closest('[data-theme-choice]');
      if (themeBtn) {
        event.preventDefault();
        applyTheme(themeBtn.getAttribute('data-theme-choice'));
        return;
      }

      const navBtn = event.target.closest('[data-nav]');
      if (navBtn) {
        event.preventDefault();
        navigate(navBtn.getAttribute('data-nav'));
        return;
      }

      const searchTip = event.target.closest('[data-search-tip]');
      if (searchTip) {
        event.preventDefault();
        const input = $('#global-search');
        if (input) {
          input.value = searchTip.getAttribute('data-search-tip');
          input.dispatchEvent(new Event('input', { bubbles: true }));
          input.focus();
        }
        return;
      }

      const resultBtn = event.target.closest('[data-search-index]');
      if (resultBtn) {
        event.preventDefault();
        Search.choose(Number(resultBtn.getAttribute('data-search-index')));
        return;
      }

      const copyBtn = event.target.closest('[data-copy]');
      if (copyBtn) {
        event.preventDefault();
        copyText(copyBtn.getAttribute('data-copy'), '已复制 · ' + copyBtn.getAttribute('data-copy'));
        return;
      }

      const actionEl = event.target.closest('[data-action]');
      if (!actionEl) return;
      const action = actionEl.getAttribute('data-action');
      if (!action) return;
      event.preventDefault();

      switch (action) {
        case 'nav-plan': navigate('plan'); break;
        case 'nav-room': navigate('room'); break;
        case 'reload': window.location.reload(); break;

        case 'toggle-task': toggleTask(actionEl.getAttribute('data-task-id')); break;
        case 'toggle-subtask': toggleSubtask(actionEl.getAttribute('data-task-id'), actionEl.getAttribute('data-sub-id')); break;
        case 'toggle-subtasks': {
          const id = actionEl.getAttribute('data-task-id');
          if (planState.expanded.has(id)) planState.expanded.delete(id);
          else planState.expanded.add(id);
          renderPlan();
          break;
        }
        case 'add-task': openTaskModal(); break;
        case 'edit-task': openTaskModal(actionEl.getAttribute('data-task-id')); break;
        case 'delete-task': {
          const id = actionEl.getAttribute('data-task-id');
          const data = Store.read(KEYS.tasks, { categories: [], tasks: [] });
          const task = (data.tasks || []).find(function (t) { return t.id === id; });
          if (!task) break;
          confirmDialog({
            title: '删除这个任务？',
            message: '「' + task.title + '」及其子任务会一起删除。',
            confirmText: '删除',
            danger: true
          }).then(function (ok) {
            if (!ok) return;
            const list = Store.read(KEYS.tasks, { categories: [], tasks: [] });
            markCloudDeleted(KEYS.tasks, id);
            list.tasks = list.tasks.filter(function (t) { return t.id !== id; });
            Store.write(KEYS.tasks, list);
            flushCloudQueue();
            renderPlan();
            toast('任务已删除', 'ok');
          });
          break;
        }
        case 'filter-category': planState.categoryId = actionEl.getAttribute('data-category'); planState.expanded.clear(); renderPlan(); break;
        case 'add-category': openCategoryModal(); break;
        case 'edit-category': openCategoryModal(actionEl.getAttribute('data-category-id')); break;
        case 'delete-category': deleteCategory(actionEl.getAttribute('data-category-id')); break;
        case 'manage-categories': manageCategories(); break;

        case 'set-cal-mode': setCalendarMode(actionEl.getAttribute('data-mode')); break;
        case 'calendar-prev': shiftCalendar(-1); break;
        case 'calendar-next': shiftCalendar(1); break;
        case 'calendar-today':
          todayState.selectedDate = todayKey();
          todayState.cursorDate = todayKey();
          renderCalendarOnly();
          break;
        case 'select-date': selectDate(actionEl.getAttribute('data-date')); break;
        case 'add-event': openEventModal(null, actionEl.getAttribute('data-date') || todayState.selectedDate); break;
        case 'edit-event': openEventModal(actionEl.getAttribute('data-event-id')); break;
        case 'toggle-notifications': toggleNotifications(); break;

        case 'mood-upload': openMoodUpload(); break;
        case 'mood-paste': pasteMoodFromClipboard(); break;
        case 'mood-materials': openMaterialLibrary(); break;
        case 'mood-fullscreen': toggleMoodFullscreen(); break;
        case 'mood-export': exportMoodboard(); break;
        case 'mood-prev': switchMood(-1); break;
        case 'mood-next': switchMood(1); break;
        case 'mood-dot': goMoodIndex(Number(actionEl.getAttribute('data-index'))); break;
        case 'sticker-forward': moveStickerLayer('forward'); break;
        case 'sticker-back': moveStickerLayer('back'); break;
        case 'sticker-delete': removeSticker(); break;
        case 'sticker-delete-now': deleteStickerNow(actionEl.getAttribute('data-sticker-id'), actionEl.closest('.sticker')); break;
        case 'scene-select': selectRoomScene(Number(actionEl.getAttribute('data-scene-index'))); break;

        case 'library-tab':
          libraryState.tab = actionEl.getAttribute('data-tab');
          libraryState.category = 'all';
          libraryState.query = '';
          renderLibrary();
          break;
        case 'library-category':
          libraryState.category = actionEl.getAttribute('data-category');
          renderLibrary();
          break;
        case 'library-new': openLibraryModal(libraryState.tab === 'sites' ? 'site' : libraryState.tab === 'palettes' ? 'palette' : 'prompt'); break;
        case 'library-edit': openLibraryModal(actionEl.getAttribute('data-type'), actionEl.getAttribute('data-id')); break;
        case 'library-delete': {
          const type = actionEl.getAttribute('data-type');
          const id = actionEl.getAttribute('data-id');
          const key = type === 'site' ? KEYS.sites : type === 'palette' ? KEYS.palettes : KEYS.prompts;
          const label = type === 'site' ? '站点' : type === 'palette' ? '色卡' : '提示词';
          const items = Store.read(key, []);
          const item = items.find(function (i) { return i.id === id; });
          if (!item) break;
          confirmDialog({
            title: '删除这条' + label + '？',
            message: '「' + (item.name || item.title) + '」会从本地资料库移除。',
            confirmText: '删除',
            danger: true
          }).then(function (ok) {
            if (!ok) return;
            Store.write(key, Store.read(key, []).filter(function (i) { return i.id !== id; }));
            renderLibrary();
            toast(label + '已删除', 'ok');
          });
          break;
        }

        case 'trends-refresh': refreshTrends(); break;
        case 'view-style': openStyleDetail(actionEl.getAttribute('data-style-id')); break;

        case 'note-add': {
          const input = $('#note-input');
          addNote(input ? input.value : '');
          break;
        }
        case 'mood-quick-open': openMoodQuickPanel(); break;
        case 'mood-quick-close': closeMoodQuickPanel(); break;
        case 'mood-quick-emoji':
          moodlogState.quickEmoji = actionEl.getAttribute('data-emoji') || MOOD_EMOJIS[0];
          $$('#mood-quick-panel .mood-emoji').forEach(function (btn) {
            const on = btn.getAttribute('data-emoji') === moodlogState.quickEmoji;
            btn.classList.toggle('is-active', on);
            btn.setAttribute('aria-pressed', on ? 'true' : 'false');
            if (on && hasGSAP() && !prefersReducedMotion()) {
              window.gsap.fromTo(btn, { scale: 0.9 }, { scale: 1, duration: 0.25, ease: 'back.out(1.6)' });
            }
          });
          break;
        case 'mood-quick-save': saveQuickMood(); break;
        case 'mood-modal-emoji':
          moodlogState.modalEmoji = actionEl.getAttribute('data-emoji') || MOOD_EMOJIS[0];
          $$('#moodlog-emoji-row .mood-emoji').forEach(function (btn) {
            const on = btn.getAttribute('data-emoji') === moodlogState.modalEmoji;
            btn.classList.toggle('is-active', on);
            btn.setAttribute('aria-pressed', on ? 'true' : 'false');
            if (on && hasGSAP() && !prefersReducedMotion()) {
              window.gsap.fromTo(btn, { scale: 0.9 }, { scale: 1, duration: 0.25, ease: 'back.out(1.6)' });
            }
          });
          break;
        case 'moodlog-add': openMoodEditor(); break;
        case 'moodlog-select-date': selectMoodDate(actionEl.getAttribute('data-date')); break;
        case 'moodlog-prev-month': shiftMoodMonth(-1); break;
        case 'moodlog-next-month': shiftMoodMonth(1); break;
        case 'moodlog-today':
          moodlogState.selectedDate = todayKey();
          moodlogState.cursorDate = todayKey();
          renderMoodlog();
          break;
        case 'note-edit': editNote(actionEl.getAttribute('data-note-id')); break;
        case 'note-delete': deleteNote(actionEl.getAttribute('data-note-id')); break;
        case 'note-detail': openNoteDetail(actionEl.getAttribute('data-note-id')); break;
        case 'role-new': {
          const store = getRoleStore();
          createRole(store);
          renderRole();
          toast('新角色已创建', 'ok');
          break;
        }
        case 'role-select':
          roleUIState.selectedRoleId = actionEl.getAttribute('data-role-id');
          roleUIState.draft = null;
          renderRole();
          break;
        case 'role-delete': deleteRoleById(actionEl.getAttribute('data-role-id')); break;
        case 'role-save': saveRoleDraft(); break;
        case 'role-run': runRoleManual(actionEl.getAttribute('data-role-id')); break;
        case 'role-debug': debugRoleEngineState(); toast('角色引擎调试状态已输出到控制台（F12）', 'ok', 2600); break;
        case 'role-pool-import': {
          const pool = actionEl.getAttribute('data-pool');
          const input = $('#role-pool-input-' + pool);
          const draft = roleUIState.draft;
          if (!input || !draft) break;
          const lines = input.value.split(/\r?\n/).map(function (line) { return line.trim(); }).filter(Boolean);
          if (!lines.length) { toast('先粘贴几行内容，再导入。', 'warn'); break; }
          const merged = draft.pools[pool] || [];
          lines.forEach(function (line) { if (merged.indexOf(line) < 0) merged.push(line); });
          draft.pools[pool] = merged;
          input.value = '';
          renderRolePoolTags(pool);
          toast('已导入 ' + lines.length + ' 条语料', 'ok', 1800);
          break;
        }
        case 'role-tag-delete': {
          const pool = actionEl.getAttribute('data-pool');
          const index = Number(actionEl.getAttribute('data-index'));
          const draft = roleUIState.draft;
          if (!draft || !Array.isArray(draft.pools[pool])) break;
          draft.pools[pool].splice(index, 1);
          renderRolePoolTags(pool);
          break;
        }
        case 'moodlog-filter':
          moodlogState.filter = actionEl.getAttribute('data-filter') || 'all';
          renderMoodlog();
          break;
        case 'audio-toggle': toggleAudio(); break;
        case 'audio-track': toggleAudio(actionEl.getAttribute('data-track')); break;

        case 'toggle-notifications-modal': toggleNotifications(); break;
        case 'export-backup': exportBackup(); break;
        case 'import-backup': triggerImport(); break;
        case 'open-settings': openSettings(); break;
        case 'sign-out': signOutCloud(); break;
        case 'open-auth': openAuthGate(); break;
        case 'clear-cloud-data': clearCloudData(); break;
        case 'install-app': installApp(); break;
        default: break;
      }
    });

    // 全局搜索输入 / 键盘
    const searchInput = $('#global-search');
    if (searchInput) {
      searchInput.addEventListener('input', function () {
        const q = searchInput.value;
        Search.query = q;
        if (!normalizeText(q)) {
          Search.close();
          return;
        }
        Search.build();
        const results = Search.search(q);
        Search.render(results, q);
      });
      searchInput.addEventListener('focus', function () {
        const tools = $('.topbar-tools');
        if (tools) tools.classList.add('is-open');
        if (normalizeText(searchInput.value)) {
          Search.build();
          const results = Search.search(searchInput.value);
          Search.render(results, searchInput.value);
        }
      });
      searchInput.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowDown') { e.preventDefault(); Search.move(1); }
        else if (e.key === 'ArrowUp') { e.preventDefault(); Search.move(-1); }
        else if (e.key === 'Enter') {
          if (Search.active >= 0) { e.preventDefault(); Search.choose(Search.active); }
          else if (Search.visible.length) { e.preventDefault(); Search.choose(0); }
        } else if (e.key === 'Escape') {
          Search.close();
          searchInput.blur();
        }
      });
    }

    document.addEventListener('click', function (e) {
      if (!e.target.closest('#global-search-wrap')) {
        Search.close();
        const tools = $('.topbar-tools');
        if (tools) tools.classList.remove('is-open');
      }
    });

    // 书签快捷键 Cmd/Ctrl+K
    document.addEventListener('keydown', function (e) {
      if ((e.metaKey || e.ctrlKey) && String(e.key).toLowerCase() === 'k') {
        e.preventDefault();
        const input = $('#global-search');
        if (input) { input.focus(); input.select(); }
      }
      if (e.key === 'Escape' && noteDetailState.open) {
        closeNoteDetail();
        return;
      }
      if (e.key === 'Escape' && !Modal.isOpen()) {
        if (isMoodFullscreen()) {
          setMoodFullscreen(false);
          return;
        }
        Search.close();
        const tools = $('.topbar-tools');
        if (tools) tools.classList.remove('is-open');
        if (AppState.currentView === 'mood' && moodState.selectedId) {
          moodState.selectedId = null;
          $$('.sticker.is-selected').forEach(function (el) { el.classList.remove('is-selected'); });
          renderMoodInspector();
        }
      }
    });

    // 粘贴截图
    document.addEventListener('paste', function (e) {
      if (AppState.currentView !== 'mood' || Modal.isOpen()) return;
      const active = document.activeElement;
      if (active && /^(INPUT|TEXTAREA|SELECT)$/.test(active.tagName)) return;
      const items = e.clipboardData && e.clipboardData.items ? Array.prototype.slice.call(e.clipboardData.items) : [];
      const files = items.filter(function (item) { return item.kind === 'file' && /^image\//.test(item.type); }).map(function (item) { return item.getAsFile(); }).filter(Boolean);
      if (!files.length) return;
      e.preventDefault();
      handleMoodFiles(files);
    });

    // 文件 input
    const upload = $('#mood-upload-input');
    if (upload) {
      upload.addEventListener('change', function () {
        handleMoodFiles(upload.files);
        upload.value = '';
      });
    }
    const backupInput = $('#backup-file-input');
    if (backupInput) {
      backupInput.addEventListener('change', function () {
        const file = backupInput.files && backupInput.files[0];
        backupInput.value = '';
        if (file) importBackupFile(file);
      });
    }

    // 贴图 / 便签拖动
    document.addEventListener('pointerdown', function (e) {
      if (e.target.closest('.sticker')) {
        if (!interactReady) onStickerPointerDown(e);
      } else if (AppState.currentView === 'mood' && !e.target.closest('.mood-inspector') && moodState.selectedId) {
        moodState.selectedId = null;
        $$('.sticker.is-selected').forEach(function (el) { el.classList.remove('is-selected'); });
        renderMoodInspector();
      }
    });

    // 键盘可访问：分类行内 span 按钮支持 Enter
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const el = document.activeElement;
      if (!el || !el.matches('.cat-actions [role="button"]')) return;
      e.preventDefault();
      el.click();
    });

    // 存储变更跨标签页同步
    window.addEventListener('storage', function (e) {
      if (!e.key || e.key.indexOf(APP.storagePrefix + '.') !== 0) return;
      renderCurrentView();
      Search.build();
      updateStorageNote();
    });

    // 定时提醒
    setInterval(checkReminders, 20000);
    setInterval(updateClock, 30000);
    window.addEventListener('resize', debounce(function () {
      const box = $('#search-results');
      if (box && !box.hidden) positionSearchDropdown();
    }, 120));

    // 离开页面前释放 objectURL
    window.addEventListener('beforeunload', function () {
      imageURLs.forEach(function (url) { URL.revokeObjectURL(url); });
    });
  }

  /* ==========================================================================
     GSAP interactions
     ========================================================================== */
  const HOVER_SELECTOR = [
    '.agenda-item',
    '.cal-day',
    '.week-row',
    '.mood-cal-day',
    '.task-item',
    '.plan-cats',
    '.plan-stats',
    '.site-card',
    '.palette-card',
    '.prompt-card',
    '.style-card',
    '#view-trends .color-hero',
    '.mood-entry',
    '.note-mini',
    '.btn',
    '.mini-btn',
    '.icon-btn',
    '.chip',
    '.library-tab',
    '.nav-item',
    '.cal-nav-btn',
    '.scene-card',
    '.audio-track',
    '.search-result',
    '.mood-emoji',
    '.brush-type',
    '.theme-option',
    '.sticky-btn',
    'button'
  ].join(',');

  function hoverSpec(el) {
    if (el.matches('.agenda-item')) {
      return { scale: 1.03, y: -2, shadow: true, duration: 0.25, ease: 'power2.out', leaveEase: 'power2.out' };
    }
    if (el.matches('.cal-day, .week-row, .mood-cal-day')) {
      return { scale: 1.06, y: 0, shadow: false, duration: 0.16, ease: 'power2.out', leaveEase: 'power2.out' };
    }
    if (el.matches('.note-mini')) {
      return { scale: 1.02, y: -4, shadow: true, duration: 0.3, ease: 'power2.out', leaveEase: 'power2.out' };
    }
    if (el.matches('.task-item, .plan-cats, .plan-stats, .site-card, .palette-card, .prompt-card, .style-card, #view-trends .color-hero, .mood-entry')) {
      return { scale: 1.02, y: 0, shadow: true, duration: 0.3, ease: 'back.out(1.15)', leaveEase: 'power2.out' };
    }
    return { scale: 1.018, y: -1, shadow: false, duration: 0.22, ease: 'power2.out', leaveEase: 'power2.out' };
  }

  function hoverShadow() {
    return document.documentElement.getAttribute('data-theme') === 'noir'
      ? '0 18px 38px rgba(0, 0, 0, 0.48)'
      : '0 18px 36px rgba(62, 40, 32, 0.17)';
  }

  function initGsapInteractions() {
    if (!hasGSAP() || prefersReducedMotion()) return;

    function resetHover(el, immediate) {
      if (!el || !el._gsapHover) return;
      el._gsapHover = false;
      const baseShadow = el._gsapBaseShadow || 'none';
      const baseZ = el._gsapBaseZ || '';
      window.gsap.killTweensOf(el);
      window.gsap.to(el, {
        scale: 1,
        y: 0,
        boxShadow: baseShadow,
        zIndex: baseZ || 0,
        duration: immediate ? 0.01 : 0.32,
        ease: 'power2.out',
        overwrite: true,
        onComplete: function () {
          if (!el._gsapHover) {
            el.style.zIndex = baseZ;
            window.gsap.set(el, { clearProps: 'transform' });
          }
        }
      });
    }

    document.addEventListener('mouseover', function (event) {
      const el = event.target.closest(HOVER_SELECTOR);
      if (!el || !el.isConnected) return;
      if (event.relatedTarget && el.contains(event.relatedTarget)) return;
      if (el._gsapHover) return;
      const spec = hoverSpec(el);
      el._gsapHover = true;
      el._gsapBaseShadow = el.style.boxShadow || getComputedStyle(el).boxShadow || 'none';
      el._gsapBaseZ = el.style.zIndex || '';
      el.style.zIndex = '5';
      window.gsap.killTweensOf(el);
      window.gsap.to(el, {
        scale: spec.scale,
        y: spec.y,
        boxShadow: spec.shadow ? hoverShadow() : el._gsapBaseShadow,
        duration: spec.duration,
        ease: spec.ease,
        overwrite: true
      });
    }, true);

    document.addEventListener('mouseout', function (event) {
      const el = event.target.closest(HOVER_SELECTOR);
      if (!el || !el.isConnected) return;
      if (event.relatedTarget && el.contains(event.relatedTarget)) return;
      resetHover(el, false);
    }, true);

    let pressedEl = null;

    function releasePress() {
      if (!pressedEl) return;
      const el = pressedEl;
      pressedEl = null;
      if (!el.isConnected) return;
      const hovered = !!el._gsapHover;
      const spec = hovered ? hoverSpec(el) : null;
      window.gsap.killTweensOf(el);
      window.gsap.to(el, {
        scale: hovered ? spec.scale : 1,
        duration: 0.2,
        ease: 'power2.out',
        overwrite: true,
        onComplete: function () {
          if (!hovered) window.gsap.set(el, { clearProps: 'transform' });
        }
      });
    }

    document.addEventListener('pointerdown', function (event) {
      if (event.button != null && event.button !== 0) return;
      const el = event.target.closest('button:not(:disabled), [role="button"], a[href]');
      if (!el) return;
      if (pressedEl && pressedEl !== el) releasePress();
      pressedEl = el;
      window.gsap.killTweensOf(el);
      window.gsap.to(el, { scale: 0.965, duration: 0.075, ease: 'power2.out', overwrite: true });
    }, true);

    document.addEventListener('pointerup', releasePress, true);
    document.addEventListener('pointercancel', releasePress, true);
    window.addEventListener('blur', releasePress);
  }

  function boot() {
    const initResult = Store.init();
    AppState.firstRun = initResult.firstRun;

    window.addEventListener('beforeinstallprompt', function (event) {
      event.preventDefault();
      deferredInstallPrompt = event;
    });
    window.addEventListener('appinstalled', function () {
      deferredInstallPrompt = null;
      toast('Yvonne\'s Studio 已安装到桌面', 'ok');
    });

    const s = settings();
    applyTheme(s.theme, false);
    if (s.audio && s.audio.trackId) audioUIState.selectedTrackId = s.audio.trackId;
    AudioEngine.setVolume(s.audio ? s.audio.volume : 0.55);

    renderBrandAndNav();
    initBrandOrbitCanvas();
    bindGlobalEvents();
    initGsapInteractions();

    // 调试入口：控制台执行 __yvonne.debugRoleEngine() / __yvonne.runRoleManual('r1')
    window.__yvonne = window.__yvonne || {};
    window.__yvonne.debugRoleEngine = debugRoleEngineState;
    window.__yvonne.runRoleManual = runRoleManual;

    window.addEventListener('resize', debounce(function () {
      if (AppState.currentView === 'room') {
        layoutStickyNotes(Store.read(KEYS.notes, []), false);
      }
      if (AppState.currentView === 'moodlog') {
        layoutMoodTimeline(false);
      }
    }, 140));
    updateClock();
    navigate('today');
    updateStorageNote();
    setTimeout(function () {
      checkReminders();
      if (AppState.firstRun) {
        toast('欢迎来到 ' + APP.name + ' · 数据只保存在这台设备', 'ok', 4200);
      }
    }, 900);
    AppState.booted = true;
    document.body.classList.add('is-ready');
    document.body.classList.toggle('gsap-ready', hasGSAP() && !prefersReducedMotion());
    initCloudAuth();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();

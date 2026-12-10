/** ChoirLog Core Engine Module */
// ============================================================================
// ChoirLog 共通エンジン：設定・Supabase接続・共通状態・ユーティリティ [v18]
// ============================================================================
// 配置先：js/core.js
// ============================================================================

// ----------------------------------------------------------------------------
// 1. 定数・マスタ定義
// ----------------------------------------------------------------------------
const CFG_URL_KEY = 'choirlog_sb_url';
const CFG_ANON_KEY = 'choirlog_sb_anon_key';
const DEFAULT_SUPABASE_URL = 'https://vwjwrdavreykrfazbpsr.supabase.co';
const DEFAULT_SUPABASE_KEY = 'sb_publishable_IFuMIHrWlZs7UivVAypQhA_-UjJhnoo';
const SCHOOL_EMAIL_DOMAIN = '@gl.pen-kanagawa.ed.jp';

const PARTS = ['ソプラノ', 'アルト', 'テノール', 'バス'];

const ALL_GROUP_PARTS = {
  'ソプラノ群': ['ソプラノ', 'ソプラノ1', 'ソプラノ2', 'ソプラノ3'],
  'アルト群': ['アルト', 'アルト1', 'アルト2', 'アルト3'],
  'テノール群': ['テノール', 'テノール1', 'テノール2', 'テノール3'],
  'バス群': ['バス', 'バス1', 'バス2', 'バス3'],
  'メゾ群': ['メゾソプラノ', 'メゾ1', 'メゾ2', 'メゾ3'],
  'バリトン群': ['バリトン', 'バリトン1', 'バリトン2', 'バリトン3']
};

const PART_PRESETS = [
  { id: 'satb', label: '混声4部(SATB)', parts: ['ソプラノ', 'アルト', 'テノール', 'バス'] },
  { id: 'satb_div', label: '混声div(S1/S2/A/T/B)', parts: ['ソプラノ1', 'ソプラノ2', 'アルト', 'テノール', 'バス'] },
  { id: 'ssa', label: '女声3部(SSA)', parts: ['ソプラノ1', 'ソプラノ2', 'アルト'] },
  { id: 'sma', label: '女声3部(SMA)', parts: ['ソプラノ', 'メゾソプラノ', 'アルト'] },
  { id: 'ttbb', label: '男声4部(TTBB)', parts: ['テノール1', 'テノール2', 'バリトン', 'バス'] }
];

// 定休日：日曜(0)・木曜(4)（※大会前などの例外練習・テスト期間の臨時OFFあり）
const REGULAR_OFF_WEEKDAYS = [0, 4];

const PRACTICE_TIME_PRESETS = [
  { id: 'p6', label: '6限後 15:35〜17:00', start: '15:35', end: '17:00' },
  { id: 'p7', label: '7限後 16:35〜18:00', start: '16:35', end: '18:00' },
  { id: 'weekend', label: '土日 09:30〜12:30', start: '09:30', end: '12:30' }
];

const PRACTICE_TYPES = [
  { id: 'exercise', label: '🤸 体操・発声' },
  { id: 'part', label: '🎵 パート練習' },
  { id: 'all', label: '🎼 全体合わせ' },
  { id: 'run', label: '🎙️ 通し・録音' },
  { id: 'meeting', label: '💬 ミーティング' }
];

const DEFAULT_CATALOG = [
  { id: 'ex_stretch', label: '🧘 動的ストレッチ＆胸郭ほぐし', default_min: 10, sort_order: 1 },
  { id: 'ex_unicorn', label: '🦄 ユニコーン', default_min: 5, sort_order: 2 },
  { id: 'ex_legraise', label: '🦵 足あげ腹筋', default_min: 5, sort_order: 3 },
  { id: 'ex_core', label: '💪 体幹プランク＆ドローイン呼吸', default_min: 5, sort_order: 4 },
  { id: 'ex_breath', label: '🌬️ ブレス・腹式呼吸トレーニング', default_min: 5, sort_order: 5 },
  { id: 'ex_liproll', label: '👄 リップロール・タングトリル', default_min: 5, sort_order: 6 },
  { id: 'ex_humming', label: '🎵 ハミング〜共鳴位置の確認', default_min: 5, sort_order: 7 },
  { id: 'ex_vowel', label: '🗣️ 母音統一発声（ア・エ・イ・オ・ウ）', default_min: 10, sort_order: 8 },
  { id: 'ex_scale', label: '🎹 音階・アルペジオ発声', default_min: 10, sort_order: 9 },
  { id: 'ex_harmony', label: '✨ ハーモニー・カデンツ合わせ', default_min: 10, sort_order: 10 }
];

const EXERCISE_CUE_REGEX = /体操|発声|ストレッチ|ブレス|腹式|ユニコーン|足あげ|リップロール|ハミング|母音|プランク/;

// ----------------------------------------------------------------------------
// 2. アプリ共有状態（全モジュールから参照）
// ----------------------------------------------------------------------------
window.ChoirViews = window.ChoirViews || {};

let sb = null;
let currentUser = null;
let profile = null;

const db = {
  songs: [],
  songAttrs: {},
  events: [],
  eventsInitialized: false,
  voiceLibrary: [],
  songDatabase: [],
  songDatabaseInitialized: false,
  dailyPlans: {},
  exercises: {},
  catalog: [],
  catalogFromDb: false,
  fetchedDiaryDates: {},
  fetchedSongMemoIds: {},
  allMemosLoaded: false,
  memos: [],
  advisorMessages: [],
  internalMemos: {},
  absences: [],
  members: [],
  cohorts: [7, 8, 9, 10],
  driveGasUrl: '',
  geminiConfigured: false
};

const ui = {
  tab: 'today',
  syncStatusIcon: '⚡',
  todaySubTab: 'plan',
  otherPartsOpen: false,
  planDraft: null,
  exDraft: null,
  partPlanDrafts: {},
  diaryActualDrafts: {},
  advReplyDrafts: {},
  advIntDrafts: {},
  absDraft: null,
  advStudentDraft: null,
  recordTargets: [],
  recDraftRaw: '',
  recDraftSection: '',
  recDraftDriveUrl: '',
  recDraftScope: 'auto',
  lastSavedMemos: [],
  isRecording: false,
  mediaRecorder: null,
  recStream: null,
  recTimer: null,
  recSeconds: 0,
  recBlob: null,
  recUrl: '',
  recMime: '',
  recExt: 'webm',
  playingMemoId: '',
  voicesPerspective: 'all',
  diarySubTab: 'diary',
  diaryDate: '',
  searchQuery: '',
  searchSongId: '',
  searchPart: '',
  searchOnlyMedia: false,
  searchShowCleared: true,
  selectedEventId: '',
  showPastEvents: false,
  selectedSongId: '',
  songListScope: 'active',
  songSortMode: 'suite',
  songIssueFilter: 'all_view',
  songIssueSort: 'measure',
  songIssueStatus: 'all',
  editingEventId: '',
  evDraft: null,
  createExerciseSubTab: 'edit',
  createPartTarget: 'ソプラノ',
  absenceFilter: 'upcoming',
  advisorFilter: 'all',
  libCategory: 'all',
  libMediaType: 'all',
  libOnlyPinned: false,
  libQuery: '',
  libSelectedTags: [],
  libTagPaletteOpen: false,
  playingLibId: '',
  playingSongRefKey: '',
  rosterCohortFilter: 'all',
  repQuery: '',
  repUsage: 'all',
  repVoicing: 'all',
  repAccomp: 'all',
  repComposer: '',
  repOnlySheet: false,
  repOnlyPracticeAudio: false,
  repOnlyRefAudio: false,
  repSort: 'default',
  playingRepId: '',
  drawerOpenGroup: ''
};

/**
 * ログアウト・アカウント切替時に前ユーザーの編集ドラフトや録音状態を安全にリセットする
 */
function resetSessionState() {
  clearInterval(ui.recTimer);
  ui.recTimer = null;
  if (ui.mediaRecorder) {
    try {
      ui.mediaRecorder.ondataavailable = null;
      ui.mediaRecorder.onerror = null;
      ui.mediaRecorder.onstop = null;
      if (ui.mediaRecorder.state !== 'inactive') ui.mediaRecorder.stop();
    } catch (_) {}
    ui.mediaRecorder = null;
  }
  if (ui.recStream) {
    try { ui.recStream.getTracks().forEach(t => t.stop()); } catch (_) {}
    ui.recStream = null;
  }
  ui.isRecording = false;
  ui.recSeconds = 0;

  db.songs = [];
  db.songAttrs = {};
  db.events = [];
  db.eventsInitialized = false;
  db.voiceLibrary = [];
  db.songDatabase = [];
  db.songDatabaseInitialized = false;
  db.dailyPlans = {};
  db.exercises = {};
  db.catalog = [];
  db.catalogFromDb = false;
  db.fetchedDiaryDates = {};
  db.fetchedSongMemoIds = {};
  db.allMemosLoaded = false;
  db.memos = [];
  db.advisorMessages = [];
  db.internalMemos = {};
  db.absences = [];
  db.members = [];
  db.driveGasUrl = '';
  db.geminiConfigured = false;

  ui.tab = 'today';
  ui.syncStatusIcon = '⚡';
  ui.todaySubTab = 'plan';
  ui.otherPartsOpen = false;
  ui.planDraft = null;
  ui.exDraft = null;
  ui.partPlanDrafts = {};
  ui.diaryActualDrafts = {};
  ui.advReplyDrafts = {};
  ui.advIntDrafts = {};
  ui.absDraft = null;
  ui.advStudentDraft = null;
  ui.evDraft = null;
  ui.editingEventId = '';
  ui.recordTargets = [];
  ui.recDraftRaw = '';
  ui.recDraftSection = '';
  ui.recDraftDriveUrl = '';
  ui.recDraftScope = 'auto';
  ui.lastSavedMemos = [];
  if (ui.recUrl) {
    try { URL.revokeObjectURL(ui.recUrl); } catch (_) {}
  }
  ui.recBlob = null;
  ui.recUrl = '';
  ui.recMime = '';
  ui.playingMemoId = '';
  ui.voicesPerspective = 'all';
  ui.diarySubTab = 'diary';
  ui.diaryDate = '';
  ui.searchQuery = '';
  ui.searchSongId = '';
  ui.searchPart = '';
  ui.searchOnlyMedia = false;
  ui.searchShowCleared = true;
  ui.selectedEventId = '';
  ui.showPastEvents = false;
  ui.selectedSongId = '';
  ui.songListScope = 'active';
  ui.songSortMode = 'suite';
  ui.songIssueFilter = 'all_view';
  ui.songIssueSort = 'measure';
  ui.songIssueStatus = 'all';
  ui.createExerciseSubTab = 'edit';
  ui.createPartTarget = 'ソプラノ';
  ui.absenceFilter = 'upcoming';
  ui.advisorFilter = 'all';
  ui.libCategory = 'all';
  ui.libMediaType = 'all';
  ui.libOnlyPinned = false;
  ui.libQuery = '';
  ui.libSelectedTags = [];
  ui.libTagPaletteOpen = false;
  ui.playingLibId = '';
  ui.playingSongRefKey = '';
  ui.rosterCohortFilter = 'all';
  ui.repQuery = '';
  ui.repUsage = 'all';
  ui.repVoicing = 'all';
  ui.repAccomp = 'all';
  ui.repComposer = '';
  ui.repOnlySheet = false;
  ui.repOnlyPracticeAudio = false;
  ui.repOnlyRefAudio = false;
  ui.repSort = 'default';
  ui.playingRepId = '';
  ui.drawerOpenGroup = '';
}

// ----------------------------------------------------------------------------
// 3. Supabase 接続・データ一括ロード・共通メタ保存
// ----------------------------------------------------------------------------

/**
 * 保存済みのSupabase接続先を取得する（未設定・不正値の場合はデフォルト接続先にフォールバック）
 */
function getStoredConfig() {
  try {
    const savedUrl = (localStorage.getItem(CFG_URL_KEY) || '').trim();
    const savedKey = (localStorage.getItem(CFG_ANON_KEY) || '').trim();
    const url = /^https?:\/\//i.test(savedUrl) ? savedUrl : DEFAULT_SUPABASE_URL;
    const key = savedKey || DEFAULT_SUPABASE_KEY;
    return { url, key };
  } catch (_) {
    return { url: DEFAULT_SUPABASE_URL, key: DEFAULT_SUPABASE_KEY };
  }
}

/**
 * Supabase接続先をローカルストレージへ保存する
 */
function saveStoredConfig(url, key) {
  try {
    const cleanUrl = String(url || '').trim();
    const cleanKey = String(key || '').trim();
    if (cleanUrl) localStorage.setItem(CFG_URL_KEY, cleanUrl);
    else localStorage.removeItem(CFG_URL_KEY);
    if (cleanKey) localStorage.setItem(CFG_ANON_KEY, cleanKey);
    else localStorage.removeItem(CFG_ANON_KEY);
  } catch (_) {}
}

/**
 * Supabaseクライアントを初期化する
 */
function initSupabaseClient() {
  const cfg = getStoredConfig();
  if (!cfg.url || !cfg.key) {
    sb = null;
    return null;
  }
  if (!window.supabase || typeof window.supabase.createClient !== 'function') {
    showToast('Supabase SDK の読み込みに失敗しました', 'error');
    sb = null;
    return null;
  }
  try {
    sb = window.supabase.createClient(cfg.url, cfg.key);
    return sb;
  } catch (err) {
    console.error('[ChoirLog Supabase init error]', err);
    sb = null;
    return null;
  }
}

/**
 * アプリ起動時・手動同期時に全テーブルの最新データを並列取得する
 */
async function loadAllData() {
  if (!sb) return;
  const setSyncIcon = icon => {
    ui.syncStatusIcon = icon;
    const syncEl = document.getElementById('hdr-sync');
    const deskSyncEl = document.getElementById('desk-sync');
    if (syncEl) syncEl.textContent = icon;
    if (deskSyncEl) deskSyncEl.textContent = icon;
  };
  setSyncIcon('🔄');

  try {
    const [
      songsRes,
      plansRes,
      exRes,
      catRes,
      memosRes,
      advRes,
      intRes,
      absRes,
      profRes,
      metaRes
    ] = await Promise.all([
      sb.from('songs').select('*').order('target_date', { ascending: true }),
      sb.from('daily_plans').select('*').order('date', { ascending: false }).limit(90),
      sb.from('exercises').select('*').order('date', { ascending: false }).limit(90),
      sb.from('exercise_catalog').select('*').order('sort_order', { ascending: true }),
      sb.from('memos').select('*').order('created_at', { ascending: false }).limit(300),
      sb.from('advisor_messages').select('*').order('created_at', { ascending: false }).limit(150),
      isAdvisor() ? sb.from('advisor_internal_memos').select('*') : Promise.resolve({ data: [], error: null }),
      sb.from('absences').select('*').order('target_date', { ascending: false }).limit(300),
      sb.from('profiles').select('id, nickname, part, cohort, role, song_parts, is_approved'),
      sb.from('app_meta').select('*')
    ]);

    const firstErr = [songsRes, plansRes, exRes, catRes, memosRes, advRes, intRes, absRes, profRes, metaRes]
      .find(r => r && r.error)?.error;
    if (firstErr) {
      console.warn('[ChoirLog loadAllData partial warning]', firstErr);
    }

    db.songs = songsRes.data || [];

    db.dailyPlans = {};
    (plansRes.data || []).forEach(p => { db.dailyPlans[String(p.date).slice(0, 10)] = p; });

    db.exercises = {};
    (exRes.data || []).forEach(e => { db.exercises[String(e.date).slice(0, 10)] = e; });

    db.catalogFromDb = Boolean(catRes.data && catRes.data.length);
    db.catalog = db.catalogFromDb ? catRes.data : DEFAULT_CATALOG.map(c => ({ ...c }));
    db.fetchedDiaryDates = {};
    db.fetchedSongMemoIds = {};
    db.memos = memosRes.data || [];
    db.allMemosLoaded = db.memos.length < 300;
    db.advisorMessages = advRes.data || [];

    db.internalMemos = {};
    (intRes.data || []).forEach(r => { db.internalMemos[r.message_id] = r.memo || ''; });

    db.absences = absRes.data || [];
    db.members = (profRes.data || []).filter(m => m.is_approved);

    // メタ情報の初期化（アカウント切替時の残留防止）
    db.events = [];
    db.eventsInitialized = false;
    db.voiceLibrary = [];
    db.songDatabase = [];
    db.songDatabaseInitialized = false;
    db.songAttrs = {};
    db.driveGasUrl = '';
    db.geminiConfigured = false;

    const metaMap = {};
    (metaRes.data || []).forEach(r => { metaMap[r.key] = r.value; });
    if (Array.isArray(metaMap.cohorts) && metaMap.cohorts.length) db.cohorts = metaMap.cohorts;
    if (typeof metaMap.drive_gas_url === 'string') db.driveGasUrl = metaMap.drive_gas_url;
    if (typeof metaMap.gemini_ai_configured === 'boolean') db.geminiConfigured = metaMap.gemini_ai_configured;
    if (Array.isArray(metaMap.events)) {
      db.events = metaMap.events;
      db.eventsInitialized = true;
    }
    if (Array.isArray(metaMap.voice_library)) db.voiceLibrary = metaMap.voice_library;
    if (Array.isArray(metaMap.song_database)) {
      db.songDatabase = metaMap.song_database;
      db.songDatabaseInitialized = true;
    }
    if (metaMap.song_attrs && typeof metaMap.song_attrs === 'object' && !Array.isArray(metaMap.song_attrs)) {
      db.songAttrs = metaMap.song_attrs;
    }

    setSyncIcon(firstErr ? '⚠️' : '⚡');
  } catch (err) {
    setSyncIcon('⚠️');
    showToast(`データ同期エラー：${err.message || err}`, 'error');
  }
}

/**
 * app_meta の指定キーの最新値を取得する（同時編集での上書き消失を防ぐマージ用）
 */
async function fetchLatestAppMetaValue(key, fallbackVal) {
  if (!sb) return fallbackVal;
  try {
    const { data, error } = await sb.from('app_meta').select('value').eq('key', key).maybeSingle();
    if (!error && data && data.value !== undefined && data.value !== null) {
      return data.value;
    }
  } catch (_) {}
  return fallbackVal;
}

/**
 * 本番・ステージ構成一覧を app_meta(events) へ保存する
 */
async function saveEventsToSupabase(nextList) {
  if (!sb) throw new Error('データベース未接続です');
  const sorted = [...(Array.isArray(nextList) ? nextList : [])]
    .sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')));
  const { error } = await sb.from('app_meta').upsert({
    key: 'events',
    value: sorted,
    updated_at: new Date().toISOString()
  });
  if (error) throw error;
  db.events = sorted;
  db.eventsInitialized = true;
}

/**
 * 単一の本番データを最新の app_meta(events) とマージして保存・削除する
 */
async function mutateEventInSupabase(mutator) {
  if (!sb) throw new Error('データベース未接続です');
  const latest = await fetchLatestAppMetaValue('events', null);
  const baseList = Array.isArray(latest) ? latest : getEventsList();
  const nextList = mutator([...baseList]);
  await saveEventsToSupabase(nextList);
}

/**
 * 曲ごとの組曲名・曲順・作詩・伴奏形態・お手本参考音源リストを app_meta(song_attrs) へ保存する
 */
async function saveSongAttrsToSupabase(nextMap) {
  if (!sb) throw new Error('データベース未接続です');
  const cleaned = {};
  Object.entries(nextMap || {}).forEach(([sid, attr]) => {
    if (!attr || typeof attr !== 'object') return;
    const suiteName = String(attr.suiteName || '').trim();
    const suiteOrder = Number(attr.suiteOrder) > 0 ? Number(attr.suiteOrder) : null;
    const lyricist = String(attr.lyricist || '').trim();
    const accompaniment = String(attr.accompaniment || '').trim();
    const references = Array.isArray(attr.references)
      ? attr.references
          .map((r, idx) => ({
            id: String(r?.id || `sref_${idx + 1}`),
            label: String(r?.label || '').trim(),
            url: String(r?.url || '').trim(),
            note: String(r?.note || '').trim()
          }))
          .filter(r => /^https?:\/\//i.test(r.url))
      : [];
    if (suiteName || suiteOrder || lyricist || accompaniment || references.length) {
      cleaned[sid] = { suiteName, suiteOrder, lyricist, accompaniment, references };
    }
  });
  const { error } = await sb.from('app_meta').upsert({
    key: 'song_attrs',
    value: cleaned,
    updated_at: new Date().toISOString()
  });
  if (error) throw error;
  db.songAttrs = cleaned;
}

/**
 * 単一曲の属性を最新の app_meta(song_attrs) とマージして更新・削除する
 */
async function updateSingleSongAttrInSupabase(songId, nextAttrOrNull) {
  if (!sb) throw new Error('データベース未接続です');
  const latest = await fetchLatestAppMetaValue('song_attrs', null);
  const baseMap = (latest && typeof latest === 'object' && !Array.isArray(latest))
    ? { ...latest }
    : { ...(db.songAttrs || {}) };
  if (nextAttrOrNull) baseMap[songId] = nextAttrOrNull;
  else delete baseMap[songId];
  await saveSongAttrsToSupabase(baseMap);
}

/**
 * 発声・参考資料ライブラリを app_meta(voice_library) へ保存する
 */
async function saveVoiceLibraryToSupabase(nextList) {
  if (!sb) throw new Error('データベース未接続です');
  const safeList = Array.isArray(nextList) ? nextList : [];
  const { error } = await sb.from('app_meta').upsert({
    key: 'voice_library',
    value: safeList,
    updated_at: new Date().toISOString()
  });
  if (error) throw error;
  db.voiceLibrary = safeList;
}

/**
 * 単一の参考資料アイテムを最新の app_meta(voice_library) とマージして追加・更新・削除する
 */
async function mutateVoiceLibraryInSupabase(mutator) {
  if (!sb) throw new Error('データベース未接続です');
  const latest = await fetchLatestAppMetaValue('voice_library', null);
  const baseList = Array.isArray(latest) ? latest : (Array.isArray(db.voiceLibrary) ? db.voiceLibrary : []);
  const nextList = mutator([...baseList]);
  await saveVoiceLibraryToSupabase(nextList);
}

/**
 * 楽曲データベース（デジタル書庫）一覧を取得する（DB未保存時は初期収録147曲を返す）
 */
function getSongDatabaseList() {
  if (db.songDatabaseInitialized && Array.isArray(db.songDatabase)) {
    return db.songDatabase;
  }
  return Array.isArray(window.DEFAULT_SONG_DATABASE) ? window.DEFAULT_SONG_DATABASE : [];
}

/**
 * 楽曲データベース（デジタル書庫）を app_meta(song_database) へ保存する（顧問専用）
 */
async function saveSongDatabaseToSupabase(nextList) {
  if (!sb) throw new Error('データベース未接続です');
  const safeList = Array.isArray(nextList) ? nextList : [];
  const { error } = await sb.from('app_meta').upsert({
    key: 'song_database',
    value: safeList,
    updated_at: new Date().toISOString()
  });
  if (error) throw error;
  db.songDatabase = safeList;
  db.songDatabaseInitialized = true;
}

/**
 * 楽曲データベース（デジタル書庫）を最新の app_meta(song_database) とマージして追加・更新・削除する
 */
async function mutateSongDatabaseInSupabase(mutator) {
  if (!sb) throw new Error('データベース未接続です');
  const latest = await fetchLatestAppMetaValue('song_database', null);
  const baseList = Array.isArray(latest)
    ? latest
    : getSongDatabaseList().map(item => ({ ...item }));
  const nextList = mutator([...baseList]);
  await saveSongDatabaseToSupabase(nextList);
}

// ----------------------------------------------------------------------------
// 4. 権限判定・役割ラベル・メールアドレス補助
// ----------------------------------------------------------------------------
function isAdvisor() { return profile?.role === 'advisor'; }
function isInstructorOrStaff() { return ['advisor', 'trainer', 'accompanist'].includes(profile?.role); }
function isNonSingingStaffProfile(p = profile) {
  if (!p) return false;
  return ['advisor', 'trainer'].includes(p.role) || (p.role === 'accompanist' && !p.cohort);
}
function canPublishDirectly() { return ['advisor', 'trainer', 'accompanist'].includes(profile?.role); }
function canManageEvents() { return ['advisor', 'trainer', 'accompanist'].includes(profile?.role); }
function canEditSongDatabase() { return ['advisor', 'trainer', 'accompanist'].includes(profile?.role); }
function canEditPlan() { return ['advisor', 'trainer', 'accompanist', 'conductor'].includes(profile?.role); }
function canEditPartPlan() { return ['advisor', 'trainer', 'accompanist', 'conductor', 'partLeader'].includes(profile?.role); }
function canEditExercise() { return ['advisor', 'trainer', 'accompanist', 'exercise', 'conductor'].includes(profile?.role); }
function canManageMemberRoles() { return ['advisor', 'conductor'].includes(profile?.role); }

/**
 * 役割コード（role）を表示用の日本語ラベルに変換する
 */
function getRoleLabel(role) {
  const map = {
    advisor: '🏫 顧問',
    trainer: '🗣️ ボイストレーナー',
    accompanist: '🎹 伴奏者',
    conductor: '🎼 学生指揮者',
    partLeader: '🎵 パーリー',
    exercise: '🤸 発声・体操担当',
    member: '🎤 一般部員'
  };
  return map[role] || '🎤 一般部員';
}

function getRoleIcon(role = profile?.role) {
  if (role === 'advisor') return '🏫';
  if (role === 'trainer') return '🗣️';
  if (role === 'accompanist') return '🎹';
  return '👤';
}

/**
 * つぶやき・課題のピン留め／解決ステータスを変更できる権限（投稿者本人・学指揮・パーリー・顧問）
 */
function canManageMemo(m) {
  if (!m) return false;
  return Boolean((m.author_id && currentUser?.id && m.author_id === currentUser.id) || canEditPartPlan());
}

/**
 * @前のみのID入力時に学校ドメインを自動補完する
 */
function normalizeSchoolEmail(raw) {
  const v = String(raw || '').trim();
  if (!v) return '';
  if (v.includes('@')) return v;
  return `${v}${SCHOOL_EMAIL_DOMAIN}`;
}

// ----------------------------------------------------------------------------
// 5. 日付・時刻ユーティリティ
// ----------------------------------------------------------------------------
function getTodayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function offsetDateISO(days) {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + Number(days || 0));
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function formatTodayHeader() {
  const d = new Date();
  const w = ['日', '月', '火', '水', '木', '金', '土'][d.getDay()];
  return `${d.getMonth() + 1}/${d.getDate()}(${w})`;
}

function formatShortDate(iso) {
  if (!iso) return '未定';
  const p = String(iso).slice(0, 10).split('-');
  return p.length === 3 ? `${Number(p[1])}/${Number(p[2])}` : String(iso);
}

function formatJPDate(iso) {
  if (!iso) return '日付未定';
  const d = new Date(String(iso).slice(0, 10) + 'T00:00:00');
  if (Number.isNaN(d.getTime())) return String(iso);
  const w = ['日', '月', '火', '水', '木', '金', '土'][d.getDay()];
  return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日(${w})`;
}

function nowTimeStr() {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function daysUntil(iso) {
  if (!iso) return 999;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(String(iso).slice(0, 10) + 'T00:00:00');
  if (Number.isNaN(target.getTime())) return 999;
  return Math.round((target - today) / 86400000);
}

function countdownBadge(days) {
  if (days === 0) return { text: '本日！', cls: 'bg-rose-600 text-white' };
  if (days < 0) return { text: `${Math.abs(days)}日前終了`, cls: 'bg-slate-200 text-slate-700' };
  if (days <= 7) return { text: `あと${days}日`, cls: 'bg-rose-500 text-white' };
  if (days <= 21) return { text: `あと${days}日`, cls: 'bg-amber-400 text-navy-950' };
  return { text: `あと${days}日`, cls: 'bg-indigo-500 text-white' };
}

function timeToMin(hhmm) {
  if (!hhmm || !/^\d{1,2}:\d{2}$/.test(String(hhmm))) return 0;
  const [h, m] = String(hhmm).split(':').map(Number);
  return h * 60 + m;
}

function minToTime(totalMin) {
  const safe = Math.max(0, Math.min(23 * 60 + 55, Number(totalMin) || 0));
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function formatDur(start, end) {
  const diff = timeToMin(end) - timeToMin(start);
  if (diff <= 0) return '';
  const h = Math.floor(diff / 60);
  const m = diff % 60;
  return h > 0 ? (m > 0 ? `${h}時間${m}分` : `${h}時間`) : `${m}分`;
}

function parseMin(val) {
  const m = String(val || '').match(/(\d+)/);
  return m ? parseInt(m[1], 10) : 5;
}

function parseSlotDuration(rangeStr) {
  let total = 0;
  for (const m of String(rangeStr || '').matchAll(/(\d{1,2}:\d{2})\s*[〜~\-]\s*(\d{1,2}:\d{2})/g)) {
    total += Math.max(0, timeToMin(m[2]) - timeToMin(m[1]));
  }
  return total;
}

function buildTimeOptions(selected) {
  const times = [];
  for (let m = 7 * 60; m <= 20 * 60; m += 5) {
    times.push(minToTime(m));
  }
  const cleanSel = /^\d{1,2}:\d{2}$/.test(String(selected || '').trim())
    ? minToTime(timeToMin(String(selected).trim()))
    : '';
  if (cleanSel && !times.includes(cleanSel)) {
    times.push(cleanSel);
    times.sort((a, b) => timeToMin(a) - timeToMin(b));
  }
  const matchTarget = cleanSel || selected;
  return times.map(t => `<option value="${t}" ${t === matchTarget ? 'selected' : ''}>${t}</option>`).join('');
}

function buildMinuteOptions(selected) {
  const mins = [3, 5, 10, 15, 20, 25, 30, 40, 45, 60];
  const target = Number(selected) || 5;
  if (!mins.includes(target)) mins.push(target);
  mins.sort((a, b) => a - b);
  return mins.map(m => `<option value="${m}" ${m === target ? 'selected' : ''}>${m}分</option>`).join('');
}

// ----------------------------------------------------------------------------
// 6. 曲・本番・予定・小節パース系ヘルパー
// ----------------------------------------------------------------------------
function getActiveSongs() {
  return (db.songs || []).filter(s => s.active !== false);
}

function getArchivedSongs() {
  return (db.songs || []).filter(s => s.active === false);
}

/**
 * 曲詳細・履歴ページへ安全に遷移する（過去の非表示曲の場合は自動で履歴タブに切り替えて開く）
 */
function openSongDetailTab(songId) {
  if (!songId) return;
  const target = (db.songs || []).find(s => s.id === songId);
  ui.selectedSongId = songId;
  ui.songIssueFilter = 'all_view';
  if (target) {
    if (target.active === false && ui.songListScope === 'active') {
      ui.songListScope = 'archived';
    } else if (target.active !== false && ui.songListScope === 'archived') {
      ui.songListScope = 'active';
    }
  }
  ui.tab = 'songs';
  if (typeof renderView === 'function') renderView();
  if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
}

/**
 * 初期ロード枠（直近300件）より過去の曲別つぶやき・録音をオンデマンドで全件取得してマージする
 */
async function ensureSongMemosLoaded(songId) {
  if (!sb || !songId || db.allMemosLoaded) return false;
  db.fetchedSongMemoIds = db.fetchedSongMemoIds || {};
  if (db.fetchedSongMemoIds[songId]) return false;
  db.fetchedSongMemoIds[songId] = true;
  try {
    const { data, error } = await sb
      .from('memos')
      .select('*')
      .eq('song_id', songId)
      .order('created_at', { ascending: false })
      .limit(1500);
    if (error || !Array.isArray(data) || !data.length) return false;
    const known = new Set((db.memos || []).map(m => m.id));
    const added = data.filter(m => m && !known.has(m.id));
    if (!added.length) return false;
    db.memos = [...(db.memos || []), ...added].sort((a, b) =>
      String(b.created_at || b.practice_date || '').localeCompare(String(a.created_at || a.practice_date || ''))
    );
    return true;
  } catch (_) {
    return false;
  }
}

/**
 * 過去つぶやき・録音アーカイブ検索を開いた際、直近300件より古い履歴も一括補完する
 */
async function ensureAllArchiveMemosLoaded() {
  if (!sb || db.allMemosLoaded) return false;
  db.allMemosLoaded = true;
  try {
    const { data, error } = await sb
      .from('memos')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(2000);
    if (error || !Array.isArray(data)) {
      db.allMemosLoaded = false;
      return false;
    }
    const known = new Set((db.memos || []).map(m => m.id));
    const added = data.filter(m => m && !known.has(m.id));
    if (!added.length) return false;
    db.memos = [...(db.memos || []), ...added].sort((a, b) =>
      String(b.created_at || b.practice_date || '').localeCompare(String(a.created_at || a.practice_date || ''))
    );
    return true;
  } catch (_) {
    db.allMemosLoaded = false;
    return false;
  }
}

function getSongAttrs(songId) {
  const raw = (db.songAttrs && db.songAttrs[songId]) || {};
  const references = Array.isArray(raw.references)
    ? raw.references
        .map((r, idx) => ({
          id: String(r?.id || `sref_${idx + 1}`),
          label: String(r?.label || '').trim(),
          url: String(r?.url || '').trim(),
          note: String(r?.note || '').trim()
        }))
        .filter(r => /^https?:\/\//i.test(r.url))
    : [];
  return {
    suiteName: String(raw.suiteName || '').trim(),
    suiteOrder: Number(raw.suiteOrder) > 0 ? Number(raw.suiteOrder) : null,
    lyricist: String(raw.lyricist || '').trim(),
    accompaniment: String(raw.accompaniment || '').trim(),
    references
  };
}

function getAllSuiteNames() {
  const set = new Set();
  (db.songs || []).forEach(s => {
    const sn = getSongAttrs(s.id).suiteName;
    if (sn) set.add(sn);
  });
  return [...set].sort((a, b) => a.localeCompare(b, 'ja'));
}

function sortSongsBySuite(songs) {
  return [...(songs || [])].sort((a, b) => {
    const aa = getSongAttrs(a.id);
    const bb = getSongAttrs(b.id);
    if (aa.suiteName && !bb.suiteName) return -1;
    if (!aa.suiteName && bb.suiteName) return 1;
    if (aa.suiteName !== bb.suiteName) return aa.suiteName.localeCompare(bb.suiteName, 'ja');
    const oa = aa.suiteOrder ?? 9999;
    const ob = bb.suiteOrder ?? 9999;
    if (oa !== ob) return oa - ob;
    return String(a.title || '').localeCompare(String(b.title || ''), 'ja');
  });
}

function formatAccompanimentLabel(val) {
  const map = {
    acapella: '🎤 無伴奏',
    piano: '🎹 ピアノ伴奏',
    other: '🎻 その他伴奏'
  };
  return map[val] || '';
}

function getSongParts(song) {
  return (song && Array.isArray(song.parts) && song.parts.length) ? song.parts : [...PARTS];
}

function getMajorPartGroupsForSong(song) {
  const parts = getSongParts(song);
  const groups = [];
  parts.forEach(pt => {
    let g = '';
    for (const [label, list] of Object.entries(ALL_GROUP_PARTS)) {
      if (list.includes(pt)) { g = label.replace('群', ''); break; }
    }
    if (!g) {
      if (pt.includes('ソプラノ')) g = 'ソプラノ';
      else if (pt.includes('メゾ')) g = 'メゾ';
      else if (pt.includes('アルト')) g = 'アルト';
      else if (pt.includes('テノール') || pt.includes('テナー')) g = 'テノール';
      else if (pt.includes('バリトン')) g = 'バリトン';
      else if (pt.includes('バス')) g = 'バス';
      else g = pt;
    }
    if (g && !groups.includes(g)) groups.push(g);
  });
  return groups;
}

function getEventsList() {
  if (db.eventsInitialized || (Array.isArray(db.events) && db.events.length)) {
    return [...(db.events || [])].sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')));
  }
  const map = new Map();
  getActiveSongs().forEach(s => {
    const key = `${s.event_name || '本番ステージ'}__${String(s.target_date || '').slice(0, 10)}`;
    if (!map.has(key)) {
      map.set(key, {
        id: `auto_${key}`,
        name: s.event_name || '本番ステージ',
        date: String(s.target_date || offsetDateISO(30)).slice(0, 10),
        venue: '',
        note: '',
        songIds: []
      });
    }
    map.get(key).songIds.push(s.id);
  });
  return [...map.values()].sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')));
}

function getNextEvent() {
  const list = getEventsList();
  if (!list.length) return null;
  const upcoming = list.filter(ev => daysUntil(ev.date) >= 0);
  return upcoming[0] || list[list.length - 1];
}

function getEventSongs(ev) {
  if (!ev) return [];
  let ids = Array.isArray(ev.songIds) ? ev.songIds : [];
  if (!ids.length && Array.isArray(ev.stages) && ev.stages.length) {
    const seen = new Set();
    ids = [];
    ev.stages.forEach(st => {
      (Array.isArray(st?.songIds) ? st.songIds : []).forEach(id => {
        if (id && !seen.has(id)) { seen.add(id); ids.push(id); }
      });
    });
  }
  const all = db.songs || [];
  return ids.map(id => all.find(s => s.id === id)).filter(Boolean);
}

function getWeekdayIndex(dateIso = getTodayISO()) {
  const clean = String(dateIso || '').slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(clean)) return -1;
  const d = new Date(`${clean}T00:00:00`);
  return Number.isNaN(d.getTime()) ? -1 : d.getDay();
}

function getWeekdayJP(dateIso = getTodayISO()) {
  const idx = getWeekdayIndex(dateIso);
  return idx >= 0 ? ['日', '月', '火', '水', '木', '金', '土'][idx] : '';
}

function isRegularOffDay(dateIso = getTodayISO()) {
  return REGULAR_OFF_WEEKDAYS.includes(getWeekdayIndex(dateIso));
}

function getDefaultPracticeWindow(dateIso = getTodayISO()) {
  const w = getWeekdayIndex(dateIso);
  if (w === 0 || w === 6) {
    return { start: '09:30', end: '12:30', label: '土日 09:30〜12:30' };
  }
  return { start: '15:35', end: '17:00', label: '6限後 15:35〜17:00' };
}

function isExplicitOffPlan(dp) {
  if (!dp || typeof dp !== 'object') return false;
  const noSlots = !Array.isArray(dp.timetable) || dp.timetable.length === 0;
  if (!noSlots) return false;
  const g = String(dp.goal || '').trim();
  if (!g) return false;
  if (g.startsWith('🌿')) return true;
  if (/(休み明け|オフ明け)/.test(g)) return false;
  return /(練習なし|練習休み|練習お休み|本日は休み|部活なし|部活休み|テスト休み|臨時休|OFF\b|オフ\b)/i.test(g);
}

function normalizeOffPlanGoal(rawGoal) {
  const clean = String(rawGoal || '').trim();
  if (!clean) return '🌿 本日は練習休み（OFF）';
  if (clean.startsWith('🌿')) return clean;
  if (isExplicitOffPlan({ timetable: [], goal: clean })) return `🌿 ${clean}`;
  return `🌿 練習休み（${clean}）`;
}

function hasActivePracticePlan(dateIso = getTodayISO()) {
  const clean = String(dateIso || '').slice(0, 10);
  const p = db.dailyPlans && db.dailyPlans[clean];
  if (isExplicitOffPlan(p)) return false;
  if (p) {
    if (Array.isArray(p.timetable) && p.timetable.length > 0) return true;
    if (String(p.goal || '').trim()) return true;
    if (p.part_plans && Object.values(p.part_plans).some(v => String(v || '').trim())) return true;
    if (['pending', 'approved', 'revision'].includes(p.status)) return true;
  }
  const ex = db.exercises && db.exercises[clean];
  if (ex) {
    if (Array.isArray(ex.items) && ex.items.length > 0) return true;
    if (['pending', 'approved', 'revision'].includes(ex.status)) return true;
  }
  return false;
}

function isEffectiveOffDay(dateIso = getTodayISO()) {
  const clean = String(dateIso || '').slice(0, 10);
  const p = db.dailyPlans && db.dailyPlans[clean];
  if (isExplicitOffPlan(p)) return true;
  return isRegularOffDay(clean) && !hasActivePracticePlan(clean);
}

function getNextPracticeDateISO(fromIso = getTodayISO()) {
  const baseClean = String(fromIso || getTodayISO()).slice(0, 10);
  if (!isEffectiveOffDay(baseClean)) return baseClean;
  const baseDate = new Date(`${baseClean}T00:00:00`);
  if (Number.isNaN(baseDate.getTime())) return baseClean;
  for (let i = 1; i <= 14; i++) {
    const d = new Date(baseDate);
    d.setDate(d.getDate() + i);
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    if (!isEffectiveOffDay(iso)) return iso;
  }
  return baseClean;
}

function getTodayPlan() {
  const today = getTodayISO();
  if (db.dailyPlans[today]) return db.dailyPlans[today];
  const defWin = getDefaultPracticeWindow(today);
  return {
    date: today,
    status: 'draft',
    updated_by: '',
    practice_start: defWin.start,
    practice_end: defWin.end,
    goal: '',
    source_note: '',
    timetable: [],
    part_plans: {},
    has_part_practice: false,
    part_practice_time_range: '',
    has_exercise_slot: false,
    exercise_time_range: '',
    actual_log: ''
  };
}

function getTodayExercise() {
  const today = getTodayISO();
  if (db.exercises[today]) return db.exercises[today];
  return {
    date: today,
    status: 'draft',
    updated_by: '',
    items: []
  };
}

function detectSection(raw, secIn) {
  if (secIn && secIn.trim()) return secIn.trim();
  const txt = String(raw || '');
  const m1 = txt.match(/練習番号\s*[A-Za-z0-9]+/);
  const m2 = txt.match(/(\d+)\s*小節/);
  const m3 = txt.match(/m\.\s*(\d+)/i);
  if (m1 && m2) return `${m1[0]}（${m2[1]}小節〜）`;
  if (m2) return `${m2[1]}小節〜`;
  if (m3) return `m.${m3[1]}〜`;
  if (m1) return m1[0];
  return '全体';
}

function parseMeasureInfo(section) {
  const s = String(section || '').trim();
  const m = s.match(/(\d+)/);
  if (m) {
    const num = parseInt(m[1], 10);
    return { num, badge: `m.${num}〜` };
  }
  return { num: 9999, badge: s || '全体' };
}

// ----------------------------------------------------------------------------
// 7. 汎用UIヘルパー（エスケープ・ID・バッジ・トースト・モーダル・クリップボード）
// ----------------------------------------------------------------------------
function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function genId(prefix = 'id') {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

function statusBadge(st) {
  const map = {
    approved: ['✅ 公開中', 'bg-emerald-100 text-emerald-800 border-emerald-200'],
    pending: ['⏳ 確認待ち', 'bg-amber-100 text-amber-900 border-amber-200'],
    revision: ['↩️ 修正中', 'bg-rose-100 text-rose-800 border-rose-200'],
    draft: ['📝 下書き', 'bg-slate-100 text-slate-700 border-slate-200']
  };
  const [label, cls] = map[st] || map.draft;
  return `<span class="px-2 py-0.5 rounded-lg border text-[10px] font-extrabold ${cls}">${label}</span>`;
}

function showToast(msg, type = 'info') {
  const wrap = document.getElementById('toast-wrap');
  if (!wrap) return;
  const cls = {
    success: 'bg-emerald-600 text-white',
    warn: 'bg-amber-500 text-navy-950',
    error: 'bg-rose-600 text-white',
    info: 'bg-navy-900 text-white'
  }[type] || 'bg-navy-900 text-white';
  const el = document.createElement('div');
  el.className = `pointer-events-auto px-4 py-2.5 rounded-2xl shadow-lg text-xs font-extrabold text-center animate-fade ${cls}`;
  el.textContent = msg;
  wrap.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transition = 'opacity 0.25s';
    setTimeout(() => el.remove(), 260);
  }, 2400);
}

function openModal(html, onReady, options = {}) {
  const overlay = document.getElementById('modal-overlay');
  const box = document.getElementById('modal-box');
  const body = document.getElementById('modal-body');
  if (!overlay || !body) return;
  if (box) {
    const wideCls = options.wide
      ? 'w-full max-w-md md:max-w-2xl lg:max-w-4xl'
      : 'w-full max-w-md md:max-w-xl lg:max-w-2xl';
    box.className = `${wideCls} bg-white rounded-3xl p-4 sm:p-6 shadow-2xl modal-max-h overflow-y-auto overscroll-contain my-auto animate-fade`;
  }
  body.innerHTML = html;
  overlay.classList.remove('hidden');
  overlay.classList.add('flex');
  document.body.style.overflow = 'hidden';

  body.querySelectorAll('[data-close-modal="1"]').forEach(btn => {
    btn.addEventListener('click', closeModal);
  });
  if (typeof onReady === 'function') onReady(body);
}

function closeModal() {
  const overlay = document.getElementById('modal-overlay');
  if (!overlay) return;
  overlay.classList.add('hidden');
  overlay.classList.remove('flex');
  document.body.style.overflow = '';
}

/**
 * クリップボードへ安全にコピーする（iFrame制限や非対応環境でのフォールバック付き）
 */
async function copyTextToClipboard(text) {
  const str = String(text ?? '');
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(str);
      return true;
    }
  } catch (_) {}
  try {
    const ta = document.createElement('textarea');
    ta.value = str;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '-9999px';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return Boolean(ok);
  } catch (_) {
    return false;
  }
}
// ============================================================================
// End of js/core.js

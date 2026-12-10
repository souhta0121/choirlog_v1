// ============================================================================
// ChoirLog 機能モジュール②：本番・ステージ予定 / 曲・マイルストーン / 本番管理・パート割 [v11]
// ============================================================================
// 配置先：js/songs_events.js
// ============================================================================

window.ChoirViews = window.ChoirViews || {};

// ----------------------------------------------------------------------------
// 1. パート群判定・本番逆引きヘルパー
// ----------------------------------------------------------------------------

/**
 * 細分化パート名（ソプラノ1・メゾソプラノ・バリトン等）から大分類パート群名を返す
 */
function resolvePartGroupName(partName) {
  const pt = String(partName || '').trim();
  if (!pt) return '';
  for (const [groupLabel, list] of Object.entries(ALL_GROUP_PARTS)) {
    if (list.includes(pt)) return groupLabel.replace('群', '');
  }
  if (pt.includes('ソプラノ')) return 'ソプラノ';
  if (pt.includes('メゾ')) return 'メゾ';
  if (pt.includes('アルト')) return 'アルト';
  if (pt.includes('テノール') || pt.includes('テナー')) return 'テノール';
  if (pt.includes('バリトン')) return 'バリトン';
  if (pt.includes('バス')) return 'バス';
  return pt;
}

/**
 * 指定した曲が演奏曲に含まれている本番一覧を返す
 */
function getEventsForSong(songId) {
  if (!songId) return [];
  return getEventsList().filter(ev => Array.isArray(ev.songIds) && ev.songIds.includes(songId));
}

/**
 * 曲の使用パート一覧を大分類（「ソプラノ群」など）ごとに束ねて返す（左右比較表示用）
 */
function groupSongPartsByMajor(song) {
  const parts = getSongParts(song);
  const groupOrder = ['ソプラノ群', 'メゾ群', 'アルト群', 'テノール群', 'バリトン群', 'バス群'];
  const bucket = new Map();

  parts.forEach(pt => {
    let matchedGroup = '';
    for (const gLabel of groupOrder) {
      if ((ALL_GROUP_PARTS[gLabel] || []).includes(pt)) {
        matchedGroup = gLabel;
        break;
      }
    }
    if (!matchedGroup) {
      const base = resolvePartGroupName(pt);
      matchedGroup = base ? `${base}群` : 'その他';
    }
    if (!bucket.has(matchedGroup)) bucket.set(matchedGroup, []);
    bucket.get(matchedGroup).push(pt);
  });

  return [...bucket.entries()].map(([groupLabel, subParts]) => ({
    groupLabel,
    subParts
  }));
}

// ----------------------------------------------------------------------------
// 2. 画面①：🎤 本番・ステージ予定（全員閲覧・曲ページへ1タップ移動）
// ----------------------------------------------------------------------------

function renderEventsView() {
  const events = getEventsList();
  const upcoming = events.filter(ev => daysUntil(ev.date) >= 0);
  const past = events.filter(ev => daysUntil(ev.date) < 0).reverse();

  const renderEventCard = (ev, isPast = false) => {
    const cd = countdownBadge(daysUntil(ev.date));
    const evSongs = getEventSongs(ev);
    const isHighlight = ui.selectedEventId && ui.selectedEventId === ev.id;

    return `
      <article class="p-4 rounded-3xl bg-white border ${isHighlight ? 'border-indigo-400 ring-2 ring-indigo-100' : (isPast ? 'border-slate-200 opacity-80' : 'border-slate-200 shadow-sm')} space-y-3">
        <div class="flex items-start justify-between gap-2">
          <div class="min-w-0">
            <div class="flex items-center gap-1.5 flex-wrap">
              <span class="px-2 py-0.5 rounded-lg text-[10px] font-extrabold ${cd.cls}">${cd.text}</span>
              <span class="text-[11px] font-bold text-slate-600">${esc(formatJPDate(ev.date))}</span>
            </div>
            <h3 class="text-base font-extrabold text-slate-900 mt-1">🎤 ${esc(ev.name)}</h3>
            ${ev.venue ? `<p class="text-[11px] font-bold text-slate-600 mt-0.5">📍 会場：${esc(ev.venue)}</p>` : ''}
            ${ev.note ? `<p class="text-[11px] text-slate-500 mt-0.5">📝 ${esc(ev.note)}</p>` : ''}
          </div>
          ${isAdvisor() ? `
            <button type="button" data-ev-jump-edit="${esc(ev.id)}" class="ev-jump-edit-btn px-2.5 py-1 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 text-[10px] font-extrabold shrink-0">
              ✏️ 編集・曲順
            </button>
          ` : ''}
        </div>

        <div class="space-y-1.5 pt-2 border-t border-slate-100">
          <p class="text-[10px] font-extrabold text-slate-500">🔢 演奏曲・プログラム順（${evSongs.length}曲）</p>
          ${evSongs.length ? `
            <div class="space-y-1.5">
              ${evSongs.map((s, idx) => {
                const msList = Array.isArray(s.milestones) ? s.milestones : [];
                const doneMs = msList.filter(m => m.done).length;
                const myPart = (profile?.song_parts || {})[s.id] || '';
                const partLabel = myPart === '__none__' ? '🚫 不参加' : (myPart ? `🎵 ${myPart}` : 'パート未選択');
                const attrs = getSongAttrs(s.id);
                const accLabel = formatAccompanimentLabel(attrs.accompaniment);
                return `
                  <button type="button" data-open-song-from-ev="${esc(s.id)}"
                    class="open-song-from-ev-btn w-full p-2.5 rounded-2xl bg-slate-50 hover:bg-indigo-50 border border-slate-200 hover:border-indigo-300 text-left flex items-center justify-between gap-2 transition">
                    <div class="min-w-0 flex-1">
                      <div class="flex items-center gap-1.5">
                        <span class="w-5 h-5 rounded-lg bg-navy-900 text-white text-[10px] font-extrabold flex items-center justify-center shrink-0">${idx + 1}</span>
                        <p class="text-xs font-extrabold text-slate-900 truncate">${esc(s.title)}</p>
                      </div>
                      <div class="flex items-center gap-1 flex-wrap mt-1 pl-6">
                        ${attrs.suiteName ? `<span class="px-1.5 py-0.5 rounded-md bg-indigo-100 text-indigo-900 text-[9px] font-extrabold">📚 ${esc(attrs.suiteName)}${attrs.suiteOrder ? ` #${attrs.suiteOrder}` : ''}</span>` : ''}
                        ${accLabel ? `<span class="px-1.5 py-0.5 rounded-md bg-slate-200/80 text-slate-700 text-[9px] font-extrabold">${esc(accLabel)}</span>` : ''}
                        ${!isAdvisor() ? `<span class="px-1.5 py-0.5 rounded-md ${myPart === '__none__' ? 'bg-slate-200 text-slate-600' : (myPart ? 'bg-violet-100 text-violet-900' : 'bg-amber-50 text-amber-800')} text-[9px] font-extrabold">${esc(partLabel)}</span>` : ''}
                        ${msList.length ? `<span class="px-1.5 py-0.5 rounded-md bg-emerald-50 text-emerald-800 text-[9px] font-extrabold">🚩 目標 ${doneMs}/${msList.length}</span>` : ''}
                      </div>
                    </div>
                    <span class="text-xs font-extrabold text-indigo-600 shrink-0">曲詳細 ›</span>
                  </button>
                `;
              }).join('')}
            </div>
          ` : '<p class="text-[11px] text-slate-400">演奏曲はまだ設定されていません</p>'}
        </div>
      </article>
    `;
  };

  return `
    <div class="space-y-3.5 animate-fade">
      <section class="p-4 rounded-3xl bg-gradient-to-br from-navy-900 via-navy-800 to-indigo-950 text-white shadow-md flex items-center justify-between gap-2 flex-wrap">
        <div>
          <p class="text-[10px] font-bold text-indigo-200">本番日程・プログラム曲順</p>
          <h2 class="text-base font-extrabold mt-0.5">🎤 本番・ステージ予定（今後 ${upcoming.length}件）</h2>
        </div>
        ${isAdvisor() ? `
          <button type="button" data-jump-tab="manageEvents" class="jump-tab-btn px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-navy-950 text-[11px] font-extrabold shadow-sm">
            ⚙️ 本番・曲順を管理
          </button>
        ` : ''}
      </section>

      ${upcoming.length ? `
        <div class="space-y-3">
          ${upcoming.map(ev => renderEventCard(ev, false)).join('')}
        </div>
      ` : `
        <div class="p-6 rounded-3xl bg-white border border-slate-200 text-center space-y-2">
          <p class="text-xs font-bold text-slate-500">予定されている今後の本番ステージはまだ登録されていません</p>
          ${isAdvisor() ? `<button type="button" data-jump-tab="manageEvents" class="jump-tab-btn px-3.5 py-2 rounded-xl bg-amber-500 text-navy-950 text-xs font-extrabold">🎤 本番を登録する</button>` : ''}
        </div>
      `}

      ${past.length ? `
        <section class="space-y-2 pt-2">
          <button type="button" id="toggle-past-ev-btn" class="w-full py-2 rounded-2xl bg-slate-200/80 hover:bg-slate-200 text-slate-700 text-xs font-extrabold">
            ${ui.showPastEvents ? `▲ 終了した本番を閉じる（${past.length}件）` : `▼ 終了した本番を見る（${past.length}件）`}
          </button>
          ${ui.showPastEvents ? `<div class="space-y-2.5">${past.map(ev => renderEventCard(ev, true)).join('')}</div>` : ''}
        </section>
      ` : ''}
    </div>
  `;
}

function bindEventsEvents() {
  document.querySelectorAll('.open-song-from-ev-btn').forEach(b => b.addEventListener('click', () => {
    ui.selectedSongId = b.dataset.openSongFromEv;
    ui.tab = 'songs';
    renderView();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }));

  document.querySelectorAll('.ev-jump-edit-btn').forEach(b => b.addEventListener('click', () => {
    ui.editingEventId = b.dataset.evJumpEdit;
    ui.evDraft = null;
    ui.tab = 'manageEvents';
    renderView();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }));

  document.getElementById('toggle-past-ev-btn')?.addEventListener('click', () => {
    ui.showPastEvents = !ui.showPastEvents;
    renderView();
  });
}

// ----------------------------------------------------------------------------
// 3. 画面②：🎼 曲・マイルストーン（組曲整理・担当パート選択・目標・課題一覧）
// ----------------------------------------------------------------------------

function renderSongsView() {
  const allActiveSongs = getActiveSongs();
  const sortMode = ui.songSortMode || 'suite';
  const orderedSongs = sortMode === 'suite' ? sortSongsBySuite(allActiveSongs) : allActiveSongs;
  let song = orderedSongs.find(s => s.id === ui.selectedSongId) || orderedSongs[0] || null;
  if (song) ui.selectedSongId = song.id;

  if (!song) {
    return `
      <div class="p-6 rounded-3xl bg-white border border-slate-200 text-center space-y-3 animate-fade">
        <p class="text-2xl">🎼</p>
        <p class="text-xs font-extrabold text-slate-700">現在取り組み中の曲が登録されていません</p>
        ${canEditPartPlan() ? `
          <div class="flex justify-center gap-2">
            <button type="button" id="empty-add-song-btn" class="px-4 py-2 rounded-2xl bg-indigo-600 text-white text-xs font-extrabold shadow-sm">＋ 新しい曲を追加する</button>
            <button type="button" id="open-song-mgr-btn" class="px-3 py-2 rounded-2xl bg-slate-100 text-slate-700 text-xs font-extrabold">⚙️ 曲一覧・削除</button>
          </div>
        ` : ''}
      </div>
    `;
  }

  const songEvents = getEventsForSong(song.id);
  const songAttrs = getSongAttrs(song.id);
  const accLabel = formatAccompanimentLabel(songAttrs.accompaniment);
  const sameSuiteSongs = songAttrs.suiteName
    ? sortSongsBySuite(allActiveSongs.filter(s => getSongAttrs(s.id).suiteName === songAttrs.suiteName))
    : [];

  const songParts = getSongParts(song);
  const existingGroups = getMajorPartGroupsForSong(song);
  const validFilterValues = ['all_view', '__all__', ...existingGroups];
  if (!validFilterValues.includes(ui.songIssueFilter)) {
    ui.songIssueFilter = 'all_view';
  }

  const myAssignedPart = (profile?.song_parts || {})[song.id] || '';
  const milestones = [...(Array.isArray(song.milestones) ? song.milestones : [])]
    .sort((a, b) => String(a.due || '').localeCompare(String(b.due || '')));
  const doneMsCount = milestones.filter(m => m.done).length;

  const allIssues = (db.memos || [])
    .filter(m => m.kind !== 'exercise' && m.song_id === song.id)
    .sort((a, b) => (a.measure_num ?? 9999) - (b.measure_num ?? 9999));

  const shownIssues = allIssues.filter(m => {
    if (ui.songIssueFilter === 'all_view') return true;
    if (ui.songIssueFilter === '__all__') return m.scope === 'all';
    return m.scope === 'part' && resolvePartGroupName(m.target_part) === ui.songIssueFilter;
  });

  // 組曲ごとのグループ構築
  const suiteGroups = new Map();
  const standaloneSongs = [];
  orderedSongs.forEach(s => {
    const sn = getSongAttrs(s.id).suiteName;
    if (sn) {
      if (!suiteGroups.has(sn)) suiteGroups.set(sn, []);
      suiteGroups.get(sn).push(s);
    } else {
      standaloneSongs.push(s);
    }
  });

  const renderSongSelectorHTML = () => {
    if (sortMode !== 'suite' || suiteGroups.size === 0) {
      return `
        <div class="flex flex-wrap gap-1.5">
          ${orderedSongs.map(s => {
            const picked = s.id === song.id;
            const at = getSongAttrs(s.id);
            return `
              <button type="button" data-pick-song="${esc(s.id)}" class="pick-song-btn px-3 py-1.5 rounded-2xl border text-xs font-extrabold transition ${picked ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm' : 'bg-slate-50 hover:bg-indigo-50 text-slate-800 border-slate-200'}">
                🎼 ${esc(s.title)}${at.suiteName ? ` <span class="text-[10px] opacity-80">(${esc(at.suiteName)})</span>` : ''}
              </button>
            `;
          }).join('')}
        </div>
      `;
    }
    return `
      <div class="space-y-2">
        ${[...suiteGroups.entries()].map(([suiteName, list]) => `
          <div class="p-2.5 rounded-2xl bg-indigo-50/50 border border-indigo-200/80 space-y-1.5">
            <div class="flex items-center justify-between gap-2">
              <span class="text-[11px] font-extrabold text-indigo-950">📚 組曲『${esc(suiteName)}』</span>
              <span class="text-[10px] font-bold text-indigo-600">${list.length}曲</span>
            </div>
            <div class="flex flex-wrap gap-1.5">
              ${list.map(s => {
                const picked = s.id === song.id;
                const at = getSongAttrs(s.id);
                return `
                  <button type="button" data-pick-song="${esc(s.id)}" class="pick-song-btn px-2.5 py-1.5 rounded-xl border text-xs font-extrabold transition ${picked ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm' : 'bg-white hover:bg-indigo-50 text-slate-800 border-indigo-200'}">
                    ${at.suiteOrder ? `<span class="opacity-75 mr-0.5">${at.suiteOrder}.</span>` : ''}${esc(s.title)}
                  </button>
                `;
              }).join('')}
            </div>
          </div>
        `).join('')}
        ${standaloneSongs.length ? `
          <div class="p-2.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5">
            <span class="text-[10px] font-extrabold text-slate-600">🎵 単独曲・その他</span>
            <div class="flex flex-wrap gap-1.5">
              ${standaloneSongs.map(s => {
                const picked = s.id === song.id;
                return `
                  <button type="button" data-pick-song="${esc(s.id)}" class="pick-song-btn px-2.5 py-1.5 rounded-xl border text-xs font-extrabold transition ${picked ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm' : 'bg-white hover:bg-indigo-50 text-slate-800 border-slate-200'}">
                    🎼 ${esc(s.title)}
                  </button>
                `;
              }).join('')}
            </div>
          </div>
        ` : ''}
      </div>
    `;
  };

  return `
    <div class="space-y-3.5 animate-fade">
      <!-- 曲セレクター（組曲順 / 一覧 切替） -->
      <section class="bg-white rounded-3xl border border-slate-200 p-3.5 space-y-2.5 shadow-sm">
        <div class="flex items-center justify-between gap-2 flex-wrap">
          <span class="text-xs font-extrabold text-slate-800">🎼 曲を選ぶ（全${allActiveSongs.length}曲）</span>
          <div class="flex items-center gap-1.5">
            <div class="inline-flex bg-slate-100 p-0.5 rounded-xl">
              <button type="button" data-song-sort="suite" class="song-sort-btn px-2 py-1 rounded-lg text-[10px] font-extrabold ${sortMode === 'suite' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-500'}">📚 組曲順</button>
              <button type="button" data-song-sort="flat" class="song-sort-btn px-2 py-1 rounded-lg text-[10px] font-extrabold ${sortMode === 'flat' ? 'bg-white text-navy-900 shadow-sm' : 'text-slate-500'}">📋 一覧</button>
            </div>
            ${canEditPartPlan() ? `<button type="button" id="open-song-mgr-btn" class="px-2.5 py-1 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-800 text-[10px] font-extrabold">⚙️ 曲の追加・削除</button>` : ''}
          </div>
        </div>
        ${renderSongSelectorHTML()}
      </section>

      <!-- 選択中の曲ヘッダーカード -->
      <section class="p-4 rounded-3xl bg-gradient-to-br from-navy-900 via-navy-800 to-indigo-950 text-white shadow-md space-y-2.5">
        <div class="flex items-start justify-between gap-2">
          <div class="min-w-0">
            ${(songAttrs.suiteName || accLabel) ? `
              <div class="flex items-center gap-1.5 flex-wrap mb-1">
                ${songAttrs.suiteName ? `<span class="px-2 py-0.5 rounded-lg bg-indigo-500/40 border border-indigo-300/40 text-indigo-100 text-[10px] font-extrabold">📚 組曲『${esc(songAttrs.suiteName)}』${songAttrs.suiteOrder ? ` 第${songAttrs.suiteOrder}曲` : ''}</span>` : ''}
                ${accLabel ? `<span class="px-2 py-0.5 rounded-lg bg-white/15 text-slate-100 text-[10px] font-extrabold">${esc(accLabel)}</span>` : ''}
              </div>
            ` : ''}
            <h2 class="text-base font-extrabold">${esc(song.title)}</h2>
            <p class="text-[11px] text-indigo-200 mt-0.5">
              ${songAttrs.lyricist ? `作詩：${esc(songAttrs.lyricist)} ／ ` : ''}作曲：${esc(song.composer || '未設定')}
            </p>
          </div>
          <div class="flex flex-col items-end gap-1 shrink-0">
            <button type="button" id="open-part-roster-btn" class="px-2.5 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-[10px] font-extrabold">👥 パート割を見る</button>
            ${canEditPartPlan() ? `<button type="button" id="edit-cur-song-btn" class="text-[10px] font-bold text-indigo-200 hover:text-white underline">✏️ 曲・組曲属性を編集</button>` : ''}
          </div>
        </div>

        ${sameSuiteSongs.length > 1 ? `
          <div class="pt-1.5 border-t border-white/10 space-y-1">
            <p class="text-[9px] font-bold text-indigo-300">📚 同じ組曲の曲へ移動</p>
            <div class="flex flex-wrap gap-1">
              ${sameSuiteSongs.map(ss => {
                const a = getSongAttrs(ss.id);
                const cur = ss.id === song.id;
                return `<button type="button" data-pick-song="${esc(ss.id)}" class="pick-song-btn px-2 py-0.5 rounded-lg text-[10px] font-extrabold ${cur ? 'bg-amber-400 text-navy-950' : 'bg-white/10 hover:bg-white/20 text-indigo-100'}">${a.suiteOrder ? `${a.suiteOrder}. ` : ''}${esc(ss.title)}</button>`;
              }).join('')}
            </div>
          </div>
        ` : ''}

        ${songEvents.length ? `
          <div class="pt-1.5 border-t border-white/10 flex items-center gap-1.5 flex-wrap">
            <span class="text-[10px] font-bold text-indigo-300">🎤 出演ステージ：</span>
            ${songEvents.map(ev => {
              const cd = countdownBadge(daysUntil(ev.date));
              return `
                <button type="button" data-jump-ev="${esc(ev.id)}" class="jump-ev-btn px-2 py-0.5 rounded-lg bg-white/10 hover:bg-white/20 text-[10px] font-extrabold text-white flex items-center gap-1">
                  <span>${esc(ev.name)}（${formatShortDate(ev.date)}）</span>
                  <span class="px-1 rounded text-[9px] ${cd.cls}">${cd.text}</span>
                </button>
              `;
            }).join('')}
          </div>
        ` : ''}
      </section>

      <!-- 自分のこの曲での担当パート選択（部員用） -->
      ${!isAdvisor() ? `
        <section class="bg-white rounded-3xl border border-slate-200 p-3.5 space-y-2 shadow-sm">
          <div class="flex items-center justify-between gap-2">
            <span class="text-xs font-extrabold text-slate-900">🎵 この曲のあなたの担当パート</span>
            <button type="button" id="open-part-roster-sub-btn" class="text-[10px] font-extrabold text-indigo-600">👥 全員のパート割 ›</button>
          </div>
          <div class="flex flex-wrap gap-1.5">
            ${songParts.map(pt => {
              const active = myAssignedPart === pt;
              return `
                <button type="button" data-my-song-part="${esc(pt)}"
                  class="my-song-part-btn px-3 py-1.5 rounded-xl border text-xs font-extrabold transition ${active ? 'bg-violet-600 text-white border-violet-600 shadow-sm' : 'bg-slate-50 hover:bg-violet-50 text-slate-700 border-slate-200'}">
                  ${active ? '✓ ' : ''}${esc(pt)}
                </button>
              `;
            }).join('')}
            <button type="button" data-my-song-part="__none__"
              class="my-song-part-btn px-2.5 py-1.5 rounded-xl border text-xs font-extrabold transition ${myAssignedPart === '__none__' ? 'bg-slate-700 text-white border-slate-700' : 'bg-slate-50 text-slate-500 border-slate-200'}">
              🚫 不参加
            </button>
          </div>
        </section>
      ` : ''}

      <!-- 目標マイルストーン -->
      <section class="bg-white rounded-3xl border border-slate-200 p-4 space-y-2.5 shadow-sm">
        <div class="flex items-center justify-between gap-2">
          <div class="flex items-center gap-1.5">
            <h3 class="text-xs font-extrabold text-slate-900">🚩 目標マイルストーン</h3>
            <span class="px-2 py-0.5 rounded-lg bg-emerald-50 text-emerald-800 text-[10px] font-extrabold">${doneMsCount}/${milestones.length} 達成</span>
          </div>
          ${canEditPartPlan() ? `<button type="button" id="add-ms-btn" class="px-2.5 py-1 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 text-[10px] font-extrabold">＋ 目標を追加</button>` : ''}
        </div>

        ${milestones.length ? `
          <div class="space-y-2">
            ${milestones.map(ms => {
              const d = daysUntil(ms.due);
              const cd = countdownBadge(d);
              const linked = Array.isArray(ms.linkedIssues) ? ms.linkedIssues : [];
              return `
                <div class="p-3 rounded-2xl border ${ms.done ? 'bg-slate-50 border-slate-200 opacity-70' : 'bg-emerald-50/40 border-emerald-200'} space-y-1.5">
                  <div class="flex items-start justify-between gap-2">
                    <div class="flex items-start gap-2 min-w-0">
                      <button type="button" data-toggle-ms="${esc(ms.id)}" ${canEditPartPlan() ? '' : 'disabled'}
                        class="toggle-ms-btn w-5 h-5 mt-0.5 rounded-lg border flex items-center justify-center text-xs font-extrabold shrink-0 ${ms.done ? 'bg-emerald-600 border-emerald-600 text-white' : 'bg-white border-emerald-300 text-transparent'}">✓</button>
                      <div class="min-w-0">
                        <div class="flex items-center gap-1.5 flex-wrap">
                          <span class="text-[10px] font-extrabold text-slate-600">📅 ${formatShortDate(ms.due)}締切</span>
                          ${!ms.done ? `<span class="px-1.5 py-0.5 rounded text-[9px] font-extrabold ${cd.cls}">${cd.text}</span>` : '<span class="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[9px] font-extrabold">達成済</span>'}
                        </div>
                        <p class="text-xs font-extrabold text-slate-900 mt-0.5 ${ms.done ? 'line-through text-slate-500' : ''}">${esc(ms.label)}</p>
                      </div>
                    </div>
                    ${canEditPartPlan() ? `<button type="button" data-del-ms="${esc(ms.id)}" class="del-ms-btn text-[10px] font-extrabold text-rose-500 hover:text-rose-700 shrink-0">削除</button>` : ''}
                  </div>
                  ${linked.length ? `
                    <div class="pl-7 space-y-1">
                      ${linked.map(li => `
                        <p class="text-[11px] text-slate-700 bg-white/80 px-2 py-1 rounded-xl border border-slate-200/80">
                          <span class="font-extrabold text-indigo-800">${esc(li.badge || '全体')}</span> ${esc(li.summary)}
                        </p>
                      `).join('')}
                    </div>
                  ` : ''}
                </div>
              `;
            }).join('')}
          </div>
        ` : '<p class="text-center text-xs text-slate-400 py-3">まだ目標マイルストーンが登録されていません</p>'}
      </section>

      <!-- この曲の課題・つぶやき一覧（編成に存在するパート群のみフィルター表示） -->
      <section class="bg-white rounded-3xl border border-slate-200 p-4 space-y-3 shadow-sm">
        <div class="flex items-center justify-between gap-2 flex-wrap">
          <h3 class="text-xs font-extrabold text-slate-900">💭 この曲の課題・つぶやき（小節順 ${shownIssues.length}件）</h3>
          <button type="button" id="song-quick-record-btn" class="px-2.5 py-1 rounded-xl bg-indigo-600 text-white text-[10px] font-extrabold">✏️ この曲をつぶやく</button>
        </div>

        <div class="flex flex-wrap gap-1">
          <button type="button" data-sfilter="all_view" class="sfilter-btn px-2.5 py-1 rounded-xl text-[10px] font-extrabold ${ui.songIssueFilter === 'all_view' ? 'bg-navy-900 text-white' : 'bg-slate-100 text-slate-600'}">すべて(${allIssues.length})</button>
          <button type="button" data-sfilter="__all__" class="sfilter-btn px-2.5 py-1 rounded-xl text-[10px] font-extrabold ${ui.songIssueFilter === '__all__' ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-600'}">🏫 全体</button>
          ${existingGroups.map(grp => `
            <button type="button" data-sfilter="${esc(grp)}" class="sfilter-btn px-2.5 py-1 rounded-xl text-[10px] font-extrabold ${ui.songIssueFilter === grp ? 'bg-violet-600 text-white' : 'bg-slate-100 text-slate-600'}">🎵 ${esc(grp)}</button>
          `).join('')}
        </div>

        <div class="space-y-2">
          ${shownIssues.length ? shownIssues.map(m => {
            const isCleared = m.status === 'cleared';
            return `
              <div class="p-3 rounded-2xl border ${isCleared ? 'bg-slate-50 border-slate-200 opacity-60' : 'bg-slate-50/70 border-slate-200'} space-y-1.5">
                <div class="flex items-center justify-between gap-2 flex-wrap">
                  <div class="flex items-center gap-1.5 flex-wrap">
                    <span class="px-2 py-0.5 rounded-lg bg-navy-900 text-amber-300 text-[10px] font-extrabold">${esc(parseMeasureInfo(m.section).badge)}</span>
                    <span class="px-2 py-0.5 rounded-lg ${m.scope === 'all' ? 'bg-indigo-50 text-indigo-800' : 'bg-violet-50 text-violet-800'} text-[10px] font-extrabold">${esc(m.target_part || '全体')}</span>
                  </div>
                  <div class="flex items-center gap-1.5">
                    <span class="text-[10px] text-slate-400">${esc(m.author_name)}・${formatShortDate(m.practice_date)}</span>
                    <button type="button" data-song-clear-memo="${esc(m.id)}" class="song-clear-memo-btn px-2 py-0.5 rounded-lg text-[9px] font-extrabold ${isCleared ? 'bg-slate-200 text-slate-600' : 'bg-emerald-100 text-emerald-800'}">${isCleared ? '戻す' : '✓解決'}</button>
                  </div>
                </div>
                <p class="text-xs font-bold text-slate-800 leading-relaxed ${isCleared ? 'line-through' : ''}">${esc(m.summary || m.raw_text)}</p>
              </div>
            `;
          }).join('') : '<p class="text-center text-xs text-slate-400 py-4">該当するつぶやき・課題はありません</p>'}
        </div>
      </section>
    </div>
  `;
}

function bindSongsEvents() {
  document.getElementById('empty-add-song-btn')?.addEventListener('click', () => openSongFormModal(null));
  document.getElementById('open-song-mgr-btn')?.addEventListener('click', () => openSongManagerModal());

  document.querySelectorAll('.song-sort-btn').forEach(b => b.addEventListener('click', () => {
    ui.songSortMode = b.dataset.songSort;
    renderView();
  }));

  document.querySelectorAll('.pick-song-btn').forEach(b => b.addEventListener('click', () => {
    ui.selectedSongId = b.dataset.pickSong;
    ui.songIssueFilter = 'all_view';
    renderView();
  }));

  document.querySelectorAll('.jump-ev-btn').forEach(b => b.addEventListener('click', () => {
    ui.selectedEventId = b.dataset.jumpEv;
    ui.tab = 'events';
    renderView();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }));

  const song = (db.songs || []).find(s => s.id === ui.selectedSongId);

  document.getElementById('open-part-roster-btn')?.addEventListener('click', () => {
    if (song) openPartRosterModal(song);
  });
  document.getElementById('open-part-roster-sub-btn')?.addEventListener('click', () => {
    if (song) openPartRosterModal(song);
  });

  document.getElementById('edit-cur-song-btn')?.addEventListener('click', () => {
    if (song) openSongFormModal(song);
  });

  // 自分の曲別担当パート保存（db.members にも即時反映）
  document.querySelectorAll('.my-song-part-btn').forEach(b => b.addEventListener('click', async () => {
    if (!sb || !song || !currentUser) return;
    const picked = b.dataset.mySongPart;
    const curMap = { ...(profile?.song_parts || {}) };
    curMap[song.id] = picked;
    const { error } = await sb.from('profiles').update({
      song_parts: curMap,
      updated_at: new Date().toISOString()
    }).eq('id', currentUser.id);
    if (error) { showToast(error.message, 'error'); return; }
    profile.song_parts = curMap;
    const meInMembers = (db.members || []).find(m => m.id === currentUser.id);
    if (meInMembers) meInMembers.song_parts = curMap;
    renderView();
    showToast(picked === '__none__' ? '🚫 不参加に設定しました' : `🎵 担当パートを「${picked}」に更新しました`, 'success');
  }));

  document.getElementById('add-ms-btn')?.addEventListener('click', () => {
    if (song) openAddMilestoneModal(song);
  });

  document.querySelectorAll('.toggle-ms-btn').forEach(b => b.addEventListener('click', async () => {
    if (!sb || !song || !canEditPartPlan()) return;
    const msId = b.dataset.toggleMs;
    const nextMs = (song.milestones || []).map(m => m.id === msId ? { ...m, done: !m.done } : m);
    const { error } = await sb.from('songs').update({ milestones: nextMs, updated_at: new Date().toISOString() }).eq('id', song.id);
    if (error) { showToast(error.message, 'error'); return; }
    song.milestones = nextMs;
    renderView();
  }));

  document.querySelectorAll('.del-ms-btn').forEach(b => b.addEventListener('click', async () => {
    if (!sb || !song || !canEditPartPlan()) return;
    const msId = b.dataset.delMs;
    const nextMs = (song.milestones || []).filter(m => m.id !== msId);
    const { error } = await sb.from('songs').update({ milestones: nextMs, updated_at: new Date().toISOString() }).eq('id', song.id);
    if (error) { showToast(error.message, 'error'); return; }
    song.milestones = nextMs;
    renderView();
    showToast('目標を削除しました', 'info');
  }));

  document.querySelectorAll('.sfilter-btn').forEach(b => b.addEventListener('click', () => {
    ui.songIssueFilter = b.dataset.sfilter;
    renderView();
  }));

  document.getElementById('song-quick-record-btn')?.addEventListener('click', () => {
    if (!song) return;
    ui.recordTargets = [song.id];
    ui.tab = 'record';
    renderView();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  document.querySelectorAll('.song-clear-memo-btn').forEach(b => b.addEventListener('click', async () => {
    if (!sb) return;
    const id = b.dataset.songClearMemo;
    const m = (db.memos || []).find(x => x.id === id);
    if (!m) return;
    const next = m.status === 'cleared' ? 'active' : 'cleared';
    const { error } = await sb.from('memos').update({ status: next }).eq('id', id);
    if (error) { showToast(error.message, 'error'); return; }
    m.status = next;
    renderView();
  }));
}

// ----------------------------------------------------------------------------
// 4. 画面③：🎤 本番・演奏曲を管理する（顧問専用・曲順並べ替え対応）
// ----------------------------------------------------------------------------

function ensureEventDraft() {
  const events = getEventsList();
  const key = ui.editingEventId || '__new__';
  if (!ui.evDraft || ui.evDraft.loadedKey !== key) {
    const editingEv = ui.editingEventId ? events.find(e => e.id === ui.editingEventId) : null;
    ui.evDraft = {
      loadedKey: key,
      name: editingEv?.name || '',
      date: editingEv?.date || offsetDateISO(30),
      venue: editingEv?.venue || '',
      note: editingEv?.note || '',
      songIds: editingEv && Array.isArray(editingEv.songIds) ? [...editingEv.songIds] : []
    };
  }
  return ui.evDraft;
}

function syncEventDraftInputs() {
  const draft = ensureEventDraft();
  const nameEl = document.getElementById('ev-name');
  const dateEl = document.getElementById('ev-date');
  const venueEl = document.getElementById('ev-venue');
  const noteEl = document.getElementById('ev-note');
  if (nameEl) draft.name = nameEl.value;
  if (dateEl) draft.date = dateEl.value;
  if (venueEl) draft.venue = venueEl.value;
  if (noteEl) draft.note = noteEl.value;
  return draft;
}

function renderManageEventsView() {
  const events = getEventsList();
  const allSongs = sortSongsBySuite(db.songs || []);
  const editingEv = ui.editingEventId ? events.find(e => e.id === ui.editingEventId) : null;
  const draft = ensureEventDraft();
  const selectedIds = draft.songIds.filter(id => allSongs.some(s => s.id === id));
  draft.songIds = selectedIds;
  const selectedSet = new Set(selectedIds);
  const selectedSongs = selectedIds.map(id => allSongs.find(s => s.id === id)).filter(Boolean);
  const unselectedSongs = allSongs.filter(s => !selectedSet.has(s.id));
  const suites = getAllSuiteNames();

  return `
    <div class="space-y-3.5 animate-fade">
      <section class="bg-white rounded-3xl border border-amber-300 p-4 space-y-3 shadow-sm">
        <div class="flex items-center justify-between gap-2">
          <div>
            <h2 class="text-sm font-extrabold text-slate-900">${editingEv ? '✏️ 本番ステージ・曲順を編集' : '🎤 新しい本番ステージを追加'}</h2>
            <p class="text-[10px] text-slate-500 mt-0.5">演奏する曲を選び、演奏会ごとのプログラム順（曲順）を自由に並び替えられます</p>
          </div>
          ${editingEv ? `<button type="button" id="cancel-edit-ev-btn" class="px-2.5 py-1 rounded-xl bg-slate-100 text-slate-600 text-[10px] font-extrabold">新規作成に戻る</button>` : ''}
        </div>

        <form id="event-form" class="space-y-3">
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div>
              <label for="ev-name" class="block text-[10px] font-extrabold text-slate-600 mb-1">本番名（大会・演奏会など）</label>
              <input id="ev-name" type="text" required value="${esc(draft.name)}" placeholder="例：高文連 専門部大会 / 定期演奏会"
                class="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold">
            </div>
            <div>
              <label for="ev-date" class="block text-[10px] font-extrabold text-slate-600 mb-1">本番日</label>
              <input id="ev-date" type="date" required value="${esc(draft.date)}"
                class="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold">
            </div>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input id="ev-venue" type="text" value="${esc(draft.venue)}" placeholder="会場（例：〇〇市民会館・任意）"
              class="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs">
            <input id="ev-note" type="text" value="${esc(draft.note)}" placeholder="メモ（集合時間・持ち物など・任意）"
              class="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs">
          </div>

          <!-- 1. 選択済み演奏曲（曲順並べ替え） -->
          <div class="p-3 rounded-2xl bg-indigo-50/70 border border-indigo-200 space-y-2">
            <div class="flex items-center justify-between gap-2 flex-wrap">
              <p class="text-[11px] font-extrabold text-indigo-950">🔢 演奏順・プログラム（${selectedSongs.length}曲）</p>
              ${selectedSongs.length >= 2 ? `<button type="button" id="ev-sort-suite-btn" class="px-2 py-1 rounded-lg bg-white border border-indigo-200 text-indigo-700 text-[10px] font-extrabold">📚 組曲の順にそろえる</button>` : ''}
            </div>
            ${selectedSongs.length ? `
              <div class="space-y-1.5">
                ${selectedSongs.map((s, idx) => {
                  const at = getSongAttrs(s.id);
                  return `
                    <div class="p-2 rounded-xl bg-white border border-indigo-200 flex items-center justify-between gap-2 shadow-xs">
                      <div class="flex items-center gap-2 min-w-0 flex-1">
                        <span class="w-6 h-6 rounded-lg bg-navy-900 text-white text-[11px] font-extrabold flex items-center justify-center shrink-0">${idx + 1}</span>
                        <div class="min-w-0">
                          <p class="text-xs font-extrabold text-slate-900 truncate">${esc(s.title)}</p>
                          ${at.suiteName ? `<p class="text-[10px] font-bold text-indigo-700 truncate">📚 ${esc(at.suiteName)}${at.suiteOrder ? ` 第${at.suiteOrder}曲` : ''}</p>` : ''}
                        </div>
                      </div>
                      <div class="flex items-center gap-1 shrink-0">
                        <button type="button" data-ev-up="${idx}" ${idx === 0 ? 'disabled' : ''} class="ev-up-btn w-7 h-7 rounded-lg border text-xs font-extrabold ${idx === 0 ? 'bg-slate-50 border-slate-100 text-slate-300' : 'bg-slate-100 hover:bg-indigo-100 border-slate-200 text-slate-700'}">▲</button>
                        <button type="button" data-ev-down="${idx}" ${idx === selectedSongs.length - 1 ? 'disabled' : ''} class="ev-down-btn w-7 h-7 rounded-lg border text-xs font-extrabold ${idx === selectedSongs.length - 1 ? 'bg-slate-50 border-slate-100 text-slate-300' : 'bg-slate-100 hover:bg-indigo-100 border-slate-200 text-slate-700'}">▼</button>
                        <button type="button" data-ev-rm="${esc(s.id)}" class="ev-rm-btn w-7 h-7 rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-600 text-xs font-extrabold">×</button>
                      </div>
                    </div>
                  `;
                }).join('')}
              </div>
            ` : '<p class="text-[11px] text-indigo-700/70 py-2 text-center">下の一覧からこの本番で歌う曲を追加してください</p>'}
          </div>

          <!-- 2. 曲を追加するエリア（組曲まるごと追加対応） -->
          <div class="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
            <div class="flex items-center justify-between gap-2 flex-wrap">
              <p class="text-[11px] font-extrabold text-slate-700">＋ 曲を追加する</p>
              <div class="flex items-center gap-1">
                <button type="button" id="ev-quick-add-song-btn" class="px-2 py-1 rounded-lg bg-white border border-indigo-200 text-indigo-700 text-[10px] font-extrabold">🎼 新しい曲を登録</button>
                <button type="button" id="ev-open-song-mgr-btn" class="px-2 py-1 rounded-lg bg-white border border-slate-300 text-slate-700 text-[10px] font-extrabold">⚙️ 曲一覧・削除</button>
              </div>
            </div>

            ${suites.length ? `
              <div class="flex flex-wrap gap-1">
                ${suites.map(sn => {
                  const suiteSongIds = allSongs.filter(s => getSongAttrs(s.id).suiteName === sn).map(s => s.id);
                  const allAdded = suiteSongIds.every(id => selectedSet.has(id));
                  if (allAdded) return '';
                  return `<button type="button" data-add-suite="${esc(sn)}" class="ev-add-suite-btn px-2 py-1 rounded-lg bg-indigo-100 hover:bg-indigo-200 text-indigo-900 text-[10px] font-extrabold">＋ 📚 組曲『${esc(sn)}』をまとめて追加</button>`;
                }).join('')}
              </div>
            ` : ''}

            ${unselectedSongs.length ? `
              <div class="grid grid-cols-1 gap-1 max-h-44 overflow-y-auto">
                ${unselectedSongs.map(s => {
                  const at = getSongAttrs(s.id);
                  return `
                    <button type="button" data-ev-add="${esc(s.id)}" class="ev-add-btn p-2 rounded-xl bg-white hover:bg-indigo-50 border border-slate-200 hover:border-indigo-300 flex items-center justify-between gap-2 text-left transition">
                      <div class="min-w-0 flex-1">
                        <p class="text-xs font-extrabold text-slate-900 truncate">＋ ${esc(s.title)}</p>
                        ${at.suiteName ? `<p class="text-[10px] font-bold text-indigo-600 truncate">📚 ${esc(at.suiteName)}${at.suiteOrder ? ` #${at.suiteOrder}` : ''}</p>` : ''}
                      </div>
                      <span class="text-[10px] text-slate-400 shrink-0">${esc(s.composer || '')}</span>
                    </button>
                  `;
                }).join('')}
              </div>
            ` : `<p class="text-[10px] text-slate-400 text-center py-1">${allSongs.length ? '登録済みの曲はすべて追加済みです' : 'まだ曲が登録されていません'}</p>`}
          </div>

          <button type="submit" class="w-full py-3 rounded-2xl bg-amber-500 hover:bg-amber-600 text-navy-950 text-xs font-extrabold shadow-md">
            ${editingEv ? '✅ 本番・曲順の変更を保存する' : '🎤 この本番を登録する'}
          </button>
        </form>
      </section>

      <section class="bg-white rounded-3xl border border-slate-200 p-4 space-y-2.5 shadow-sm">
        <h3 class="text-xs font-extrabold text-slate-900">📅 登録済みの本番一覧（${events.length}件）</h3>
        <div class="space-y-2.5">
          ${events.length ? events.map(ev => {
            const cd = countdownBadge(daysUntil(ev.date));
            const evSongs = getEventSongs(ev);
            return `
              <article class="p-3.5 rounded-2xl border ${editingEv?.id === ev.id ? 'bg-amber-50/70 border-amber-400' : 'bg-slate-50 border-slate-200'} space-y-2">
                <div class="flex items-start justify-between gap-2">
                  <div class="min-w-0">
                    <div class="flex items-center gap-1.5 flex-wrap">
                      <span class="px-2 py-0.5 rounded-lg text-[10px] font-extrabold ${cd.cls}">${cd.text}</span>
                      <span class="text-[10px] font-bold text-slate-500">${esc(formatJPDate(ev.date))}</span>
                    </div>
                    <p class="text-sm font-extrabold text-slate-900 mt-1">${esc(ev.name)}</p>
                    ${ev.venue ? `<p class="text-[10px] text-slate-600">📍 ${esc(ev.venue)}</p>` : ''}
                    ${ev.note ? `<p class="text-[10px] text-slate-500">📝 ${esc(ev.note)}</p>` : ''}
                  </div>
                  <div class="flex items-center gap-1 shrink-0">
                    <button type="button" data-edit-ev="${esc(ev.id)}" class="edit-ev-btn px-2.5 py-1 rounded-xl bg-white border border-slate-300 text-slate-800 text-[10px] font-extrabold">編集・曲順</button>
                    <button type="button" data-del-ev="${esc(ev.id)}" class="del-ev-btn px-2.5 py-1 rounded-xl bg-rose-50 border border-rose-200 text-rose-600 text-[10px] font-extrabold">削除</button>
                  </div>
                </div>
                <div class="flex flex-wrap gap-1 pt-1 border-t border-slate-200/70">
                  ${evSongs.length
                    ? evSongs.map((s, i) => `<span class="px-2 py-0.5 rounded-lg bg-white border border-indigo-200 text-indigo-900 text-[10px] font-extrabold">${i + 1}. ${esc(s.title)}</span>`).join('')
                    : '<span class="text-[10px] text-slate-400">※演奏曲はまだ未選択です</span>'}
                </div>
              </article>
            `;
          }).join('') : '<p class="text-center text-xs text-slate-400 py-6">本番はまだ登録されていません</p>'}
        </div>
      </section>
    </div>
  `;
}

function bindManageEventsEvents() {
  document.getElementById('cancel-edit-ev-btn')?.addEventListener('click', () => {
    ui.editingEventId = '';
    ui.evDraft = null;
    renderView();
  });

  document.getElementById('ev-quick-add-song-btn')?.addEventListener('click', () => {
    syncEventDraftInputs();
    openSongFormModal(null, newSong => {
      if (newSong && ui.evDraft && !ui.evDraft.songIds.includes(newSong.id)) {
        ui.evDraft.songIds.push(newSong.id);
        renderView();
      }
    });
  });

  document.getElementById('ev-open-song-mgr-btn')?.addEventListener('click', () => {
    syncEventDraftInputs();
    openSongManagerModal();
  });

  document.querySelectorAll('.ev-add-btn').forEach(b => b.addEventListener('click', () => {
    const draft = syncEventDraftInputs();
    const sid = b.dataset.evAdd;
    if (sid && !draft.songIds.includes(sid)) draft.songIds.push(sid);
    renderView();
  }));

  document.querySelectorAll('.ev-add-suite-btn').forEach(b => b.addEventListener('click', () => {
    const draft = syncEventDraftInputs();
    const suiteName = b.dataset.addSuite;
    const suiteSongs = sortSongsBySuite((db.songs || []).filter(s => getSongAttrs(s.id).suiteName === suiteName));
    suiteSongs.forEach(s => {
      if (!draft.songIds.includes(s.id)) draft.songIds.push(s.id);
    });
    renderView();
    showToast(`📚 組曲『${suiteName}』を追加しました`, 'success');
  }));

  document.querySelectorAll('.ev-up-btn').forEach(b => b.addEventListener('click', () => {
    const draft = syncEventDraftInputs();
    const idx = Number(b.dataset.evUp);
    if (idx > 0 && idx < draft.songIds.length) {
      [draft.songIds[idx - 1], draft.songIds[idx]] = [draft.songIds[idx], draft.songIds[idx - 1]];
      renderView();
    }
  }));

  document.querySelectorAll('.ev-down-btn').forEach(b => b.addEventListener('click', () => {
    const draft = syncEventDraftInputs();
    const idx = Number(b.dataset.evDown);
    if (idx >= 0 && idx < draft.songIds.length - 1) {
      [draft.songIds[idx], draft.songIds[idx + 1]] = [draft.songIds[idx + 1], draft.songIds[idx]];
      renderView();
    }
  }));

  document.querySelectorAll('.ev-rm-btn').forEach(b => b.addEventListener('click', () => {
    const draft = syncEventDraftInputs();
    const sid = b.dataset.evRm;
    draft.songIds = draft.songIds.filter(id => id !== sid);
    renderView();
  }));

  document.getElementById('ev-sort-suite-btn')?.addEventListener('click', () => {
    const draft = syncEventDraftInputs();
    const result = [];
    const placedSuites = new Set();
    draft.songIds.forEach(sid => {
      const sn = getSongAttrs(sid).suiteName;
      if (!sn) {
        result.push(sid);
      } else if (!placedSuites.has(sn)) {
        placedSuites.add(sn);
        const sameIds = draft.songIds.filter(id => getSongAttrs(id).suiteName === sn);
        sameIds.sort((a, b) => (getSongAttrs(a).suiteOrder ?? 9999) - (getSongAttrs(b).suiteOrder ?? 9999));
        result.push(...sameIds);
      }
    });
    draft.songIds = result;
    renderView();
    showToast('📚 同じ組曲の曲を曲順どおりに整列しました', 'info');
  });

  document.getElementById('event-form')?.addEventListener('submit', async e => {
    e.preventDefault();
    const draft = syncEventDraftInputs();
    const name = draft.name.trim();
    const date = draft.date || offsetDateISO(30);
    const venue = draft.venue.trim();
    const note = draft.note.trim();
    if (!name) return;
    const songIds = [...draft.songIds];
    const current = getEventsList();
    const isEdit = Boolean(ui.editingEventId);
    const targetId = isEdit ? ui.editingEventId : genId('ev');
    const nextItem = { id: targetId, name, date, venue, note, songIds };
    const nextList = isEdit
      ? current.map(ev => ev.id === targetId ? nextItem : ev)
      : [...current, nextItem];
    try {
      await saveEventsToSupabase(nextList);
      ui.editingEventId = '';
      ui.evDraft = null;
      ui.selectedEventId = targetId;
      renderView();
      showToast(isEdit ? `✅ 本番「${name}」と曲順を更新しました` : `🎤 本番「${name}」を登録しました`, 'success');
    } catch (err) {
      showToast(`保存エラー: ${err.message || err}`, 'error');
    }
  });

  document.querySelectorAll('.edit-ev-btn').forEach(b => b.addEventListener('click', () => {
    ui.editingEventId = b.dataset.editEv;
    ui.evDraft = null;
    renderView();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }));

  document.querySelectorAll('.del-ev-btn').forEach(b => b.addEventListener('click', async () => {
    const id = b.dataset.delEv;
    if (b.dataset.confirmStep !== '1') {
      b.dataset.confirmStep = '1';
      b.textContent = '本当に削除？';
      b.className = 'del-ev-btn px-2.5 py-1 rounded-xl bg-rose-600 text-white text-[10px] font-extrabold';
      return;
    }
    const current = getEventsList();
    const target = current.find(ev => ev.id === id);
    if (!target) return;
    const nextList = current.filter(ev => ev.id !== id);
    try {
      await saveEventsToSupabase(nextList);
      if (ui.editingEventId === id) {
        ui.editingEventId = '';
        ui.evDraft = null;
      }
      if (ui.selectedEventId === id) ui.selectedEventId = '';
      renderView();
      showToast(`本番「${target.name}」を削除しました`, 'info');
    } catch (err) {
      showToast(`削除エラー: ${err.message || err}`, 'error');
    }
  }));
}

// ----------------------------------------------------------------------------
// 5. モーダル群（群ごと左右比較パート割・マイルストーン追加・曲編集・曲一覧管理）
// ----------------------------------------------------------------------------

/**
 * 👥 パート割一覧モーダル（ソプラノ1 vs 2 等を群ごとに横並びで比較表示）
 */
function openPartRosterModal(song) {
  const members = (db.members || []).filter(m => m.role !== 'advisor');
  const grouped = groupSongPartsByMajor(song);

  const sortMembers = list => [...list].sort((a, b) => {
    const ca = Number(a.cohort) || 999;
    const cb = Number(b.cohort) || 999;
    if (ca !== cb) return ca - cb;
    return String(a.nickname || '').localeCompare(String(b.nickname || ''), 'ja');
  });

  const assignedSet = new Set();
  const noneMembers = [];
  const undecidedMembers = [];

  members.forEach(m => {
    const sp = (m.song_parts || {})[song.id] || '';
    if (sp === '__none__') {
      noneMembers.push(m);
    } else if (!sp || !getSongParts(song).includes(sp)) {
      undecidedMembers.push(m);
    } else {
      assignedSet.add(m.id);
    }
  });

  openModal(`
    <div class="space-y-3">
      <div class="flex items-center justify-between gap-2">
        <div>
          <h2 class="text-sm font-extrabold text-slate-900">👥 パート割一覧：${esc(song.title)}</h2>
          <p class="text-[10px] font-bold text-slate-500">参加 ${assignedSet.size}名 ／ 不参加 ${noneMembers.length}名 ／ 未選択 ${undecidedMembers.length}名</p>
        </div>
        <button type="button" data-close-modal="1" class="w-8 h-8 rounded-full bg-slate-100 font-bold shrink-0">×</button>
      </div>

      <div class="space-y-2.5">
        ${grouped.map(g => {
          const colsCls = g.subParts.length >= 3 ? 'grid-cols-3' : (g.subParts.length === 2 ? 'grid-cols-2' : 'grid-cols-1');
          const groupTotal = g.subParts.reduce((sum, pt) => sum + members.filter(m => (m.song_parts || {})[song.id] === pt).length, 0);
          return `
            <div class="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
              <div class="flex items-center justify-between">
                <span class="text-[11px] font-extrabold text-indigo-950">🎵 ${esc(g.groupLabel)}</span>
                <span class="px-2 py-0.5 rounded-lg bg-indigo-100 text-indigo-900 text-[10px] font-extrabold">計 ${groupTotal}名</span>
              </div>
              <div class="grid ${colsCls} gap-1.5">
                ${g.subParts.map(pt => {
                  const ptMembers = sortMembers(members.filter(m => (m.song_parts || {})[song.id] === pt));
                  return `
                    <div class="p-2 rounded-xl bg-white border border-slate-200/90 space-y-1.5">
                      <div class="flex items-center justify-between gap-1 border-b border-slate-100 pb-1">
                        <span class="text-[11px] font-extrabold text-slate-900 truncate">${esc(pt)}</span>
                        <span class="text-[10px] font-extrabold text-violet-700 shrink-0">${ptMembers.length}名</span>
                      </div>
                      ${ptMembers.length ? `
                        <div class="flex flex-wrap gap-1">
                          ${ptMembers.map(m => `
                            <span class="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-lg bg-slate-50 border border-slate-200 text-[10px] font-bold text-slate-800">
                              ${m.cohort ? `<span class="text-[9px] font-extrabold text-indigo-600">${esc(m.cohort)}期</span>` : ''}
                              <span>${esc(m.nickname)}</span>
                            </span>
                          `).join('')}
                        </div>
                      ` : '<p class="text-[10px] text-slate-400">0名</p>'}
                    </div>
                  `;
                }).join('')}
              </div>
            </div>
          `;
        }).join('')}
      </div>

      ${(noneMembers.length || undecidedMembers.length) ? `
        <div class="p-3 rounded-2xl bg-amber-50/60 border border-amber-200 space-y-1.5 text-[11px]">
          ${undecidedMembers.length ? `
            <div>
              <span class="font-extrabold text-amber-900">⏳ 未選択（${undecidedMembers.length}名）：</span>
              <span class="text-slate-700">${sortMembers(undecidedMembers).map(m => `${m.cohort ? `${m.cohort}期 ` : ''}${esc(m.nickname)}`).join('、')}</span>
            </div>
          ` : ''}
          ${noneMembers.length ? `
            <div>
              <span class="font-extrabold text-slate-600">🚫 不参加（${noneMembers.length}名）：</span>
              <span class="text-slate-500">${sortMembers(noneMembers).map(m => `${m.cohort ? `${m.cohort}期 ` : ''}${esc(m.nickname)}`).join('、')}</span>
            </div>
          ` : ''}
        </div>
      ` : ''}
    </div>
  `);
}

/**
 * 🚩 マイルストーン（中間目標）追加モーダル
 */
function openAddMilestoneModal(song) {
  const activeIssues = (db.memos || [])
    .filter(m => m.kind !== 'exercise' && m.song_id === song.id && m.status !== 'cleared')
    .sort((a, b) => (a.measure_num ?? 9999) - (b.measure_num ?? 9999))
    .slice(0, 12);

  openModal(`
    <div class="space-y-3">
      <div class="flex items-center justify-between">
        <h2 class="text-sm font-extrabold text-slate-900">🚩 目標マイルストーンを追加</h2>
        <button type="button" data-close-modal="1" class="w-8 h-8 rounded-full bg-slate-100 font-bold">×</button>
      </div>
      <form id="ms-add-form" class="space-y-3">
        <div>
          <label class="block text-[10px] font-extrabold text-slate-600 mb-1">目標達成の締切日 *</label>
          <input id="ms-due" type="date" required value="${esc(offsetDateISO(7))}"
            class="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold">
        </div>
        <div>
          <label class="block text-[10px] font-extrabold text-slate-600 mb-1">目標内容 *</label>
          <input id="ms-label" type="text" required placeholder="例：全パート暗譜通し ／ m.24〜40のブレス完全統一"
            class="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold">
        </div>
        ${activeIssues.length ? `
          <div class="p-2.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5">
            <p class="text-[10px] font-extrabold text-slate-600">💡 関連する未解決課題を紐づける（任意）</p>
            <div class="space-y-1 max-h-36 overflow-y-auto">
              ${activeIssues.map(m => `
                <label class="flex items-start gap-1.5 p-1.5 rounded-xl bg-white border border-slate-200 text-[11px] cursor-pointer">
                  <input type="checkbox" class="ms-issue-chk mt-0.5" value="${esc(m.id)}">
                  <span><strong class="text-indigo-800">${esc(parseMeasureInfo(m.section).badge)}</strong> ${esc(m.summary || m.raw_text)}</span>
                </label>
              `).join('')}
            </div>
          </div>
        ` : ''}
        <button type="submit" class="w-full py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold shadow-md">
          🚩 この目標を追加する
        </button>
      </form>
    </div>
  `, root => {
    root.querySelector('#ms-add-form').addEventListener('submit', async e => {
      e.preventDefault();
      if (!sb) return;
      const due = root.querySelector('#ms-due').value;
      const label = root.querySelector('#ms-label').value.trim();
      if (!due || !label) return;

      const checkedIds = Array.from(root.querySelectorAll('.ms-issue-chk:checked')).map(el => el.value);
      const linkedIssues = checkedIds.map(id => {
        const m = (db.memos || []).find(x => x.id === id);
        if (!m) return null;
        const mi = parseMeasureInfo(m.section);
        return { memoId: m.id, measureNum: mi.num, badge: mi.badge, summary: m.summary || m.raw_text };
      }).filter(Boolean);

      const nextMs = [
        ...(Array.isArray(song.milestones) ? song.milestones : []),
        { id: genId('ms'), due, label, done: false, linkedIssues }
      ];

      const { error } = await sb.from('songs').update({
        milestones: nextMs,
        updated_at: new Date().toISOString()
      }).eq('id', song.id);
      if (error) { showToast(error.message, 'error'); return; }
      song.milestones = nextMs;
      closeModal();
      renderView();
      showToast('🚩 目標マイルストーンを追加しました！', 'success');
    });
  });
}

/**
 * 曲をデータベースおよび関連メタ情報（組曲属性・本番の曲リスト等）から安全に完全削除する
 */
async function deleteSongCompletely(targetSong) {
  if (!sb || !targetSong) return false;
  const { error } = await sb.from('songs').delete().eq('id', targetSong.id);
  if (error) {
    showToast(`削除エラー: ${error.message}`, 'error');
    return false;
  }

  db.songs = (db.songs || []).filter(s => s.id !== targetSong.id);

  // 組曲・伴奏属性のクリーンアップ
  if (db.songAttrs && db.songAttrs[targetSong.id]) {
    const nextAttrs = { ...db.songAttrs };
    delete nextAttrs[targetSong.id];
    try {
      await saveSongAttrsToSupabase(nextAttrs);
    } catch (_) {
      db.songAttrs = nextAttrs;
    }
  }

  // 本番ステージの演奏曲リストに含まれていれば自動で外す（顧問ログイン時）
  if (isAdvisor() && Array.isArray(db.events) && db.events.some(ev => Array.isArray(ev.songIds) && ev.songIds.includes(targetSong.id))) {
    const nextEvents = db.events.map(ev => ({
      ...ev,
      songIds: Array.isArray(ev.songIds) ? ev.songIds.filter(id => id !== targetSong.id) : []
    }));
    try {
      await saveEventsToSupabase(nextEvents);
    } catch (_) {
      db.events = nextEvents;
    }
  }

  // 選択状態や作成中ドラフトからも外す
  if (ui.evDraft && Array.isArray(ui.evDraft.songIds)) {
    ui.evDraft.songIds = ui.evDraft.songIds.filter(id => id !== targetSong.id);
  }
  if (ui.selectedSongId === targetSong.id) ui.selectedSongId = '';
  if (Array.isArray(ui.recordTargets)) {
    ui.recordTargets = ui.recordTargets.filter(id => id !== targetSong.id);
  }
  if (ui.searchSongId === targetSong.id) ui.searchSongId = '';

  showToast(`🗑️『${targetSong.title}』を削除しました`, 'info');
  return true;
}

/**
 * 🎼 曲・組曲属性・使用パート編成 追加／編集モーダル
 */
function openSongFormModal(existingSong, onDone) {
  let workingParts = existingSong ? [...getSongParts(existingSong)] : ['ソプラノ', 'アルト', 'テノール', 'バス'];
  let showExtraGroups = workingParts.some(p => p.includes('メゾ') || p.includes('バリトン'));
  let isActiveSong = existingSong ? existingSong.active !== false : true;
  const curAttrs = existingSong ? getSongAttrs(existingSong.id) : { suiteName: '', suiteOrder: null, lyricist: '', accompaniment: '' };
  const existingSuites = getAllSuiteNames();

  openModal(`
    <div class="space-y-3">
      <div class="flex items-center justify-between">
        <h2 class="text-sm font-extrabold text-slate-900">${existingSong ? '✏️ 曲・組曲属性・パート編成の編集' : '🎼 新しい曲を追加'}</h2>
        <button type="button" data-close-modal="1" class="w-8 h-8 rounded-full bg-slate-100 font-bold">×</button>
      </div>

      <form id="song-modal-form" class="space-y-2.5">
        <input id="sf-title" type="text" required value="${esc(existingSong?.title || '')}" placeholder="曲名 *（例：雨 / 信じる）"
          class="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold">

        <div class="grid grid-cols-2 gap-1.5">
          <input id="sf-lyricist" type="text" value="${esc(curAttrs.lyricist || '')}" placeholder="作詩（任意）"
            class="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs">
          <input id="sf-comp" type="text" value="${esc(existingSong?.composer || '')}" placeholder="作曲（例：髙田三郎）"
            class="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs">
        </div>

        <!-- 組曲・伴奏などの楽曲属性 -->
        <div class="p-3 rounded-2xl bg-indigo-50/70 border border-indigo-200 space-y-2">
          <p class="text-[11px] font-extrabold text-indigo-950">📚 組曲・伴奏などの属性（任意）</p>
          <div class="grid grid-cols-[1fr_84px] gap-1.5">
            <input id="sf-suite" type="text" value="${esc(curAttrs.suiteName || '')}" placeholder="組曲名（例：水のいのち）"
              class="w-full px-3 py-2 rounded-xl bg-white border border-indigo-200 text-xs font-bold">
            <input id="sf-suite-order" type="number" min="1" max="99" value="${curAttrs.suiteOrder || ''}" placeholder="何曲目"
              class="w-full px-2.5 py-2 rounded-xl bg-white border border-indigo-200 text-xs font-bold">
          </div>
          ${existingSuites.length ? `
            <div class="flex flex-wrap gap-1 items-center">
              <span class="text-[9px] font-bold text-indigo-700">登録済みの組曲：</span>
              ${existingSuites.map(sn => `<button type="button" data-pick-suite="${esc(sn)}" class="sf-pick-suite px-2 py-0.5 rounded-lg bg-white border border-indigo-200 text-indigo-800 text-[10px] font-extrabold">${esc(sn)}</button>`).join('')}
            </div>
          ` : ''}
          <select id="sf-acc" class="w-full px-3 py-2 rounded-xl bg-white border border-indigo-200 text-xs font-bold">
            <option value="" ${!curAttrs.accompaniment ? 'selected' : ''}>伴奏形態（未設定）</option>
            <option value="piano" ${curAttrs.accompaniment === 'piano' ? 'selected' : ''}>🎹 ピアノ伴奏</option>
            <option value="acapella" ${curAttrs.accompaniment === 'acapella' ? 'selected' : ''}>🎤 無伴奏（ア・カペラ）</option>
            <option value="other" ${curAttrs.accompaniment === 'other' ? 'selected' : ''}>🎻 連弾・その他伴奏</option>
          </select>
        </div>

        <!-- 使用パート編成 -->
        <div class="p-3 rounded-2xl bg-violet-50/70 border border-violet-200 space-y-2">
          <div class="flex items-center justify-between">
            <p class="text-[11px] font-extrabold text-violet-950">🎵 使用パート選択</p>
            <button type="button" id="sf-toggle-extra" class="text-[10px] font-extrabold text-violet-700 underline">
              ${showExtraGroups ? 'メゾ・バリトンを隠す' : '＋メゾ・バリトンを表示'}
            </button>
          </div>
          <div class="flex flex-wrap gap-1">
            ${PART_PRESETS.map(pr => `
              <button type="button" data-sf-preset="${pr.id}" class="sfpr-btn px-2 py-1 rounded-lg bg-white hover:bg-violet-100 border border-violet-200 text-[10px] font-extrabold text-violet-900">${esc(pr.label)}</button>
            `).join('')}
          </div>
          <div id="sf-groups-wrap" class="space-y-1.5"></div>
        </div>

        ${existingSong ? `
          <label class="flex items-center gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold text-slate-700 cursor-pointer">
            <input id="sf-active" type="checkbox" ${isActiveSong ? 'checked' : ''}>
            <span>現在取り組み中の曲として一覧に表示する</span>
          </label>
        ` : ''}

        <div class="flex items-center gap-2 pt-1">
          ${(existingSong && canEditPartPlan()) ? `<button type="button" id="sf-del-song-btn" class="px-3 py-2.5 rounded-2xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-xs font-extrabold shrink-0 transition">🗑️ 削除</button>` : ''}
          <button type="submit" class="flex-1 py-2.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold shadow-md">
            ${existingSong ? '✅ 曲の変更を保存する' : '🎼 この曲を登録する'}
          </button>
        </div>

        ${(existingSong && canEditPartPlan()) ? `
          <div id="sf-del-confirm-box" class="hidden p-3 rounded-2xl bg-rose-50 border border-rose-300 space-y-2">
            <p class="text-[11px] font-extrabold text-rose-900">⚠️『${esc(existingSong.title)}』を完全に削除しますか？</p>
            <p class="text-[10px] text-rose-700 leading-relaxed">間違えて追加した曲や不要なデモ曲を完全に消去します（※歌い終わった曲を残したまま隠したい場合は、上のチェックを外して保存してください）。</p>
            <div class="grid grid-cols-2 gap-2">
              <button type="button" id="sf-del-cancel-btn" class="py-2 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs font-extrabold">キャンセル</button>
              <button type="button" id="sf-del-exec-btn" class="py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold shadow-sm">🗑️ 完全に削除する</button>
            </div>
          </div>
        ` : ''}
      </form>
    </div>
  `, root => {
    const groupsWrap = root.querySelector('#sf-groups-wrap');
    const extraBtn = root.querySelector('#sf-toggle-extra');

    const orderedAllParts = () => {
      const flat = [];
      ['ソプラノ群', 'メゾ群', 'アルト群', 'テノール群', 'バリトン群', 'バス群'].forEach(g => {
        (ALL_GROUP_PARTS[g] || []).forEach(p => {
          if (workingParts.includes(p)) flat.push(p);
        });
      });
      workingParts.forEach(p => { if (!flat.includes(p)) flat.push(p); });
      return flat;
    };

    const renderGroupBoxes = () => {
      const targetGroups = ['ソプラノ群', 'アルト群', 'テノール群', 'バス群', ...(showExtraGroups ? ['メゾ群', 'バリトン群'] : [])];
      groupsWrap.innerHTML = targetGroups.map(gLabel => {
        const list = ALL_GROUP_PARTS[gLabel] || [];
        return `
          <div class="p-2 rounded-xl bg-white border border-violet-100 flex items-center justify-between gap-1.5 flex-wrap">
            <span class="text-[10px] font-extrabold text-slate-600">${esc(gLabel)}</span>
            <div class="flex flex-wrap gap-1">
              ${list.map(pt => {
                const on = workingParts.includes(pt);
                return `<button type="button" data-sf-pt="${esc(pt)}" class="sf-pt-chip px-2 py-0.5 rounded-lg border text-[10px] font-extrabold ${on ? 'bg-violet-600 text-white border-violet-600' : 'bg-slate-50 text-slate-600 border-slate-200'}">${on ? '✓ ' : ''}${esc(pt)}</button>`;
              }).join('')}
            </div>
          </div>
        `;
      }).join('');

      groupsWrap.querySelectorAll('.sf-pt-chip').forEach(btn => btn.addEventListener('click', () => {
        const pt = btn.dataset.sfPt;
        if (workingParts.includes(pt)) {
          if (workingParts.length > 1) workingParts = workingParts.filter(x => x !== pt);
        } else {
          workingParts.push(pt);
        }
        workingParts = orderedAllParts();
        renderGroupBoxes();
      }));
    };

    renderGroupBoxes();

    extraBtn?.addEventListener('click', () => {
      showExtraGroups = !showExtraGroups;
      extraBtn.textContent = showExtraGroups ? 'メゾ・バリトンを隠す' : '＋メゾ・バリトンを表示';
      renderGroupBoxes();
    });

    root.querySelectorAll('.sf-pick-suite').forEach(b => b.addEventListener('click', () => {
      const inp = root.querySelector('#sf-suite');
      if (inp) inp.value = b.dataset.pickSuite;
    }));

    root.querySelectorAll('.sfpr-btn').forEach(b => b.addEventListener('click', () => {
      const pr = PART_PRESETS.find(x => x.id === b.dataset.sfPreset);
      if (!pr) return;
      workingParts = [...pr.parts];
      if (workingParts.some(p => p.includes('メゾ') || p.includes('バリトン'))) {
        showExtraGroups = true;
        if (extraBtn) extraBtn.textContent = 'メゾ・バリトンを隠す';
      }
      renderGroupBoxes();
    }));

    const delConfirmBox = root.querySelector('#sf-del-confirm-box');
    root.querySelector('#sf-del-song-btn')?.addEventListener('click', () => {
      delConfirmBox?.classList.toggle('hidden');
    });
    root.querySelector('#sf-del-cancel-btn')?.addEventListener('click', () => {
      delConfirmBox?.classList.add('hidden');
    });
    root.querySelector('#sf-del-exec-btn')?.addEventListener('click', async e => {
      if (!existingSong) return;
      const btn = e.currentTarget;
      btn.disabled = true;
      btn.textContent = '削除中...';
      const ok = await deleteSongCompletely(existingSong);
      if (ok) {
        closeModal();
        renderView();
      } else {
        btn.disabled = false;
        btn.textContent = '🗑️ 完全に削除する';
      }
    });

    root.querySelector('#song-modal-form').addEventListener('submit', async e => {
      e.preventDefault();
      if (!sb) return;
      const title = root.querySelector('#sf-title').value.trim();
      if (!title) return;
      const composer = root.querySelector('#sf-comp').value.trim() || '未設定';
      const activeChk = root.querySelector('#sf-active');
      const active = activeChk ? Boolean(activeChk.checked) : true;

      const row = {
        id: existingSong ? existingSong.id : genId('song'),
        title,
        composer,
        event_name: existingSong?.event_name || '本番ステージ',
        target_date: existingSong?.target_date || offsetDateISO(30),
        active,
        parts: orderedAllParts(),
        milestones: existingSong?.milestones || [],
        updated_at: new Date().toISOString()
      };

      const { error } = await sb.from('songs').upsert(row);
      if (error) { showToast(error.message, 'error'); return; }
      const idx = db.songs.findIndex(s => s.id === row.id);
      if (idx >= 0) db.songs[idx] = row;
      else db.songs.push(row);

      const nextAttrs = {
        ...(db.songAttrs || {}),
        [row.id]: {
          suiteName: root.querySelector('#sf-suite')?.value.trim() || '',
          suiteOrder: parseInt(root.querySelector('#sf-suite-order')?.value || '', 10) || null,
          lyricist: root.querySelector('#sf-lyricist')?.value.trim() || '',
          accompaniment: root.querySelector('#sf-acc')?.value || ''
        }
      };
      let attrWarn = false;
      try {
        await saveSongAttrsToSupabase(nextAttrs);
      } catch (attrErr) {
        attrWarn = true;
      }

      ui.selectedSongId = row.id;
      closeModal();
      renderView();
      showToast(
        attrWarn
          ? `『${title}』を保存しました（※組曲属性の保存は顧問権限またはSQL反映後に有効）`
          : `『${title}』を保存しました！`,
        attrWarn ? 'warn' : 'success'
      );
      if (typeof onDone === 'function') onDone(row);
    });
  });
}

/**
 * ⚙️ 曲一覧・追加・削除モーダル（一覧から連続削除＆アーカイブ曲の再表示に対応）
 */
function openSongManagerModal() {
  let pendingDeleteId = '';

  openModal(`
    <div class="space-y-3">
      <div class="flex items-center justify-between">
        <h2 id="sm-modal-title" class="text-sm font-extrabold text-slate-900">🎼 曲一覧・追加・削除</h2>
        <button type="button" data-close-modal="1" class="w-8 h-8 rounded-full bg-slate-100 font-bold">×</button>
      </div>
      <button type="button" id="sm-new-btn" class="w-full py-2.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold shadow-sm">
        ＋ 新しい曲を追加する
      </button>
      <div id="sm-list-wrap" class="space-y-2 max-h-80 overflow-y-auto"></div>
    </div>
  `, root => {
    const titleEl = root.querySelector('#sm-modal-title');
    const listWrap = root.querySelector('#sm-list-wrap');
    const canManage = canEditPartPlan();

    const drawList = () => {
      const sortedSongs = sortSongsBySuite(db.songs || []);
      if (titleEl) titleEl.textContent = `🎼 曲一覧・追加・削除（全${sortedSongs.length}曲）`;

      if (!sortedSongs.length) {
        listWrap.innerHTML = '<p class="text-center text-xs text-slate-400 py-5">曲が登録されていません</p>';
        return;
      }

      listWrap.innerHTML = sortedSongs.map(s => {
        const at = getSongAttrs(s.id);
        const acc = formatAccompanimentLabel(at.accompaniment);
        const isArchived = s.active === false;
        const isConfirming = pendingDeleteId === s.id;
        return `
          <div class="p-3 rounded-2xl ${isConfirming ? 'bg-rose-50 border-rose-300' : (isArchived ? 'bg-slate-100 opacity-75 border-slate-200' : 'bg-slate-50 border-slate-200')} border space-y-2">
            <div class="flex items-center justify-between gap-2">
              <div class="min-w-0">
                <div class="flex items-center gap-1 flex-wrap">
                  ${isArchived ? '<span class="px-1.5 py-0.5 rounded bg-slate-300 text-slate-700 text-[9px] font-extrabold">非表示中</span>' : ''}
                  ${at.suiteName ? `<span class="px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-900 text-[9px] font-extrabold">📚 ${esc(at.suiteName)}${at.suiteOrder ? ` #${at.suiteOrder}` : ''}</span>` : ''}
                  ${acc ? `<span class="px-1.5 py-0.5 rounded bg-slate-200 text-slate-700 text-[9px] font-extrabold">${esc(acc)}</span>` : ''}
                </div>
                <p class="text-xs font-extrabold text-slate-900 truncate mt-0.5">${esc(s.title)}</p>
                <p class="text-[10px] text-slate-500 truncate">${esc(getSongParts(s).join('・'))}</p>
              </div>
              <div class="flex items-center gap-1 shrink-0">
                <button type="button" data-sm-ed="${esc(s.id)}" class="sm-ed-btn px-2.5 py-1 rounded-xl bg-white border border-slate-300 text-slate-800 text-[10px] font-extrabold">編集</button>
                ${canManage ? `<button type="button" data-sm-del="${esc(s.id)}" class="sm-del-btn px-2 py-1 rounded-xl ${isConfirming ? 'bg-slate-200 text-slate-700' : 'bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700'} text-[10px] font-extrabold">${isConfirming ? '戻す' : '🗑️ 削除'}</button>` : ''}
              </div>
            </div>
            ${isConfirming ? `
              <div class="pt-1.5 border-t border-rose-200 flex items-center justify-between gap-2">
                <span class="text-[10px] font-extrabold text-rose-800">『${esc(s.title)}』を完全に削除しますか？</span>
                <button type="button" data-sm-del-exec="${esc(s.id)}" class="sm-del-exec-btn px-3 py-1 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-[10px] font-extrabold shrink-0 shadow-sm">本当に削除する</button>
              </div>
            ` : ''}
          </div>
        `;
      }).join('');

      listWrap.querySelectorAll('.sm-ed-btn').forEach(b => b.addEventListener('click', () => {
        const target = (db.songs || []).find(s => s.id === b.dataset.smEd);
        if (target) openSongFormModal(target);
      }));

      listWrap.querySelectorAll('.sm-del-btn').forEach(b => b.addEventListener('click', () => {
        const id = b.dataset.smDel;
        pendingDeleteId = pendingDeleteId === id ? '' : id;
        drawList();
      }));

      listWrap.querySelectorAll('.sm-del-exec-btn').forEach(b => b.addEventListener('click', async () => {
        const target = (db.songs || []).find(s => s.id === b.dataset.smDelExec);
        if (!target) return;
        b.disabled = true;
        b.textContent = '削除中...';
        const ok = await deleteSongCompletely(target);
        pendingDeleteId = '';
        if (ok) {
          drawList();
          renderView();
        } else {
          drawList();
        }
      }));
    };

    root.querySelector('#sm-new-btn')?.addEventListener('click', () => openSongFormModal(null));
    drawList();
  });
}

// ----------------------------------------------------------------------------
// 6. 画面レジストリへ登録
// ----------------------------------------------------------------------------
window.ChoirViews.events = {
  title: '🎤 本番・ステージ予定',
  render: renderEventsView,
  bind: bindEventsEvents
};

window.ChoirViews.songs = {
  title: '🎼 曲・マイルストーン',
  render: renderSongsView,
  bind: bindSongsEvents
};

window.ChoirViews.manageEvents = {
  title: '🎤 本番・演奏曲を管理する',
  render: renderManageEventsView,
  bind: bindManageEventsEvents
};
// --- End of songs_events.js ---

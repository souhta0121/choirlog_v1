// ============================================================================
// ChoirLog 機能モジュール：本番・ステージ予定 ＆ 本番・プログラム曲順管理 [v12]
// ============================================================================
// 配置先：js/events.js
// ============================================================================

window.ChoirViews = window.ChoirViews || {};

// ----------------------------------------------------------------------------
// 1. 本番逆引きヘルパー（曲画面からも参照）
// ----------------------------------------------------------------------------

/**
 * 指定した曲が演奏曲に含まれている本番一覧を返す
 */
function getEventsForSong(songId) {
  if (!songId) return [];
  return getEventsList().filter(ev => Array.isArray(ev.songIds) && ev.songIds.includes(songId));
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
// 3. 画面②：🎤 本番・演奏曲を管理する（顧問専用・曲順並べ替え対応）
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
    if (typeof openSongFormModal === 'function') {
      openSongFormModal(null, newSong => {
        if (newSong && ui.evDraft && !ui.evDraft.songIds.includes(newSong.id)) {
          ui.evDraft.songIds.push(newSong.id);
          renderView();
        }
      });
    }
  });

  document.getElementById('ev-open-song-mgr-btn')?.addEventListener('click', () => {
    syncEventDraftInputs();
    if (typeof openSongManagerModal === 'function') openSongManagerModal();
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
// 4. 画面レジストリへ登録
// ----------------------------------------------------------------------------
window.ChoirViews.events = {
  title: '🎤 本番・ステージ予定',
  render: renderEventsView,
  bind: bindEventsEvents
};

window.ChoirViews.manageEvents = {
  title: '🎤 本番・演奏曲を管理する',
  render: renderManageEventsView,
  bind: bindManageEventsEvents
};
// --- End of events.js ---

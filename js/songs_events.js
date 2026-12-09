// ============================================================================
// ChoirLog 機能モジュール②：本番管理・曲＆マイルストーン・パート割
// 配置先：js/songs_events.js
// ============================================================================

window.ChoirViews = window.ChoirViews || {};

// ----------------------------------------------------------------------------
// 1. パート群判定ヘルパー（群ごとの課題フィルタ・パート割表示用）
// ----------------------------------------------------------------------------

/**
 * パート名（例：ソプラノ1、メゾソプラノ、バス2 など）が属する大パート群名を返す
 */
function resolvePartGroupName(partName) {
  const name = String(partName || '').trim();
  for (const [groupLabel, members] of Object.entries(ALL_GROUP_PARTS)) {
    if (members.includes(name)) return groupLabel.replace('群', '');
  }
  if (name.includes('ソプラノ') || /^S\d*$/i.test(name)) return 'ソプラノ';
  if (name.includes('メゾ') || /^M\d*$/i.test(name)) return 'メゾ';
  if (name.includes('アルト') || /^A\d*$/i.test(name)) return 'アルト';
  if (name.includes('テノール') || name.includes('テナー') || /^T\d*$/i.test(name)) return 'テノール';
  if (name.includes('バリトン') || /^Bar/i.test(name)) return 'バリトン';
  if (name.includes('バス') || /^B\d*$/i.test(name)) return 'バス';
  return name || 'その他';
}

// ----------------------------------------------------------------------------
// 2. 画面①：🎼 曲・目標マイルストーン（本番ごと → 必要な曲）
// ----------------------------------------------------------------------------

function renderSongsView() {
  const events = getEventsList();
  const allActiveSongs = getActiveSongs();
  const showAllTab = ui.selectedEventId === '__all_songs__';

  let activeEvent = null;
  if (!showAllTab && events.length) {
    activeEvent = events.find(e => e.id === ui.selectedEventId) || getNextEvent() || events[0];
    if (activeEvent) ui.selectedEventId = activeEvent.id;
  }

  const shownSongs = showAllTab ? allActiveSongs : (activeEvent ? getEventSongs(activeEvent) : allActiveSongs);
  let song = shownSongs.find(s => s.id === ui.selectedSongId) || shownSongs[0] || allActiveSongs[0] || null;
  if (song) ui.selectedSongId = song.id;

  const evCd = activeEvent ? countdownBadge(daysUntil(activeEvent.date)) : null;

  if (!song) {
    return `
      <div class="space-y-3.5 animate-fade">
        <div class="p-6 rounded-3xl bg-white border border-slate-200 text-center space-y-3">
          <p class="text-sm font-extrabold text-slate-900">🎼 表示できる曲がまだありません</p>
          <div class="flex justify-center gap-2 flex-wrap">
            ${isAdvisor() ? `<button type="button" data-jump-tab="manageEvents" class="jump-tab-btn px-4 py-2.5 rounded-2xl bg-amber-500 text-navy-950 text-xs font-extrabold">🎤 本番・演奏曲を登録</button>` : ''}
            ${canEditPartPlan() ? `<button type="button" id="open-song-mgr-btn" class="px-4 py-2.5 rounded-2xl bg-indigo-600 text-white text-xs font-extrabold">🎼 曲を追加する</button>` : ''}
          </div>
        </div>
      </div>
    `;
  }

  const songParts = getSongParts(song);
  const existingGroups = getMajorPartGroupsForSong(song);
  const savedPart = (profile?.song_parts || {})[song.id] || '';
  const isNotPart = savedPart === '__none__';
  const msList = Array.isArray(song.milestones) ? song.milestones : [];
  const doneMs = msList.filter(m => m.done).length;
  const pct = msList.length ? Math.round((doneMs / msList.length) * 100) : 0;

  // 存在しない群がフィルタに残っていたらリセット
  if (
    ui.songIssueFilter !== 'all_view' &&
    ui.songIssueFilter !== '__all__' &&
    !existingGroups.includes(ui.songIssueFilter)
  ) {
    ui.songIssueFilter = 'all_view';
  }

  const allIssues = (db.memos || [])
    .filter(m => m.kind !== 'exercise' && m.song_id === song.id && m.scope !== 'personal')
    .sort((a, b) => (a.status !== b.status ? (a.status === 'cleared' ? 1 : -1) : (a.measure_num || 9999) - (b.measure_num || 9999)));

  const shownIssues = allIssues.filter(m => {
    if (ui.songIssueFilter === 'all_view') return true;
    if (ui.songIssueFilter === '__all__') return m.scope === 'all';
    return m.scope === 'part' && resolvePartGroupName(m.target_part) === ui.songIssueFilter;
  });

  return `
    <div class="space-y-3.5 animate-fade">
      <!-- 本番セレクター -->
      <section class="bg-white rounded-3xl border border-slate-200 p-3 space-y-2 shadow-sm">
        <div class="flex items-center justify-between gap-2 px-1">
          <span class="text-[11px] font-extrabold text-slate-700">🎤 本番ステージから選ぶ</span>
          <div class="flex items-center gap-1.5">
            ${isAdvisor() ? `<button type="button" data-jump-tab="manageEvents" class="jump-tab-btn px-2.5 py-1 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-[10px] font-extrabold">⚙️ 本番追加・編集</button>` : ''}
            ${canEditPartPlan() ? `<button type="button" id="open-song-mgr-btn" class="px-2.5 py-1 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-800 text-[10px] font-extrabold">🎼 曲管理</button>` : ''}
          </div>
        </div>
        <div class="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          ${events.map(ev => {
            const picked = !showAllTab && activeEvent?.id === ev.id;
            const b = countdownBadge(daysUntil(ev.date));
            const cnt = getEventSongs(ev).length;
            return `
              <button type="button" data-pick-ev="${esc(ev.id)}" class="pick-ev-btn px-3 py-2 rounded-2xl border text-left shrink-0 transition ${picked ? 'bg-navy-900 text-white border-navy-900 shadow-sm' : 'bg-slate-50 text-slate-800 border-slate-200'}">
                <div class="flex items-center gap-1.5">
                  <span class="text-[11px] font-extrabold">${esc(ev.name)}</span>
                  <span class="px-1.5 py-0.5 rounded text-[9px] font-extrabold ${b.cls}">${b.text}</span>
                </div>
                <p class="text-[10px] ${picked ? 'text-indigo-200' : 'text-slate-500'} mt-0.5">${formatShortDate(ev.date)}・${cnt}曲</p>
              </button>
            `;
          }).join('')}
          <button type="button" data-pick-ev="__all_songs__" class="pick-ev-btn px-3 py-2 rounded-2xl border text-left shrink-0 transition ${showAllTab ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm' : 'bg-slate-50 text-slate-700 border-slate-200'}">
            <span class="text-[11px] font-extrabold">🎼 すべての曲</span>
            <p class="text-[10px] ${showAllTab ? 'text-indigo-100' : 'text-slate-500'} mt-0.5">全${allActiveSongs.length}曲</p>
          </button>
        </div>
      </section>

      <!-- 選択中本番の必要曲一覧 -->
      <section class="bg-white rounded-3xl border border-slate-200 p-3.5 space-y-2.5 shadow-sm">
        <div class="flex items-center justify-between gap-2">
          <div class="min-w-0">
            <p class="text-xs font-extrabold text-slate-900 truncate">
              ${showAllTab ? `🎼 取り組み中の全曲（${shownSongs.length}曲）` : `📌 『${esc(activeEvent?.name || '')}』で必要な曲（${shownSongs.length}曲）`}
            </p>
            ${!showAllTab && activeEvent ? `<p class="text-[10px] text-slate-500">${formatJPDate(activeEvent.date)}${activeEvent.venue ? ` ／ 📍 ${esc(activeEvent.venue)}` : ''}</p>` : ''}
          </div>
          ${evCd && !showAllTab ? `<span class="px-2.5 py-1 rounded-xl text-[10px] font-extrabold shrink-0 ${evCd.cls}">${evCd.text}</span>` : ''}
        </div>

        ${shownSongs.length ? `
          <div class="flex flex-wrap gap-1.5">
            ${shownSongs.map((s, idx) => {
              const picked = s.id === song.id;
              return `
                <button type="button" data-pick-song="${esc(s.id)}" class="pick-song-btn px-3 py-1.5 rounded-2xl border text-xs font-extrabold transition ${picked ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm' : 'bg-slate-50 hover:bg-indigo-50 text-slate-800 border-slate-200'}">
                  ${!showAllTab ? `${idx + 1}. ` : '🎼 '}${esc(s.title)}
                </button>
              `;
            }).join('')}
          </div>
        ` : '<p class="text-xs text-slate-400 py-2">この本番に紐づく曲はまだ登録されていません</p>'}
      </section>

      <!-- 選択中の曲の詳細カード -->
      <section class="p-4 rounded-3xl bg-gradient-to-br from-navy-900 via-navy-800 to-indigo-950 text-white shadow-md space-y-2.5">
        <div class="flex items-start justify-between gap-2">
          <div>
            <h2 class="text-base font-extrabold">${esc(song.title)}</h2>
            <p class="text-[11px] text-indigo-200 mt-0.5">作曲：${esc(song.composer || '未設定')}</p>
          </div>
          <button type="button" id="open-part-roster-btn" class="px-2.5 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-[10px] font-extrabold shrink-0">👥 パート割を確認する</button>
        </div>
        <div class="space-y-1">
          <div class="flex justify-between text-[10px] font-bold text-indigo-200">
            <span>マイルストーン達成率</span>
            <span>${doneMs} / ${msList.length}（${pct}%）</span>
          </div>
          <div class="w-full h-2 rounded-full bg-white/15 overflow-hidden">
            <div class="h-full rounded-full bg-gradient-to-r from-emerald-400 to-cyan-300" style="width:${pct}%"></div>
          </div>
        </div>
      </section>

      <!-- この曲での自分の担当パート -->
      <section class="p-3.5 rounded-3xl bg-white border border-violet-200 space-y-2 shadow-sm">
        <div class="flex items-center justify-between">
          <p class="text-xs font-extrabold text-violet-950">🎵 この曲でのあなたの担当パート</p>
          <span class="text-[10px] font-bold text-violet-600">${isNotPart ? '🚫 不参加' : (savedPart ? `★ ${esc(savedPart)}` : '未選択')}</span>
        </div>
        <div class="flex flex-wrap gap-1.5">
          ${songParts.map(pt => {
            const picked = !isNotPart && savedPart === pt;
            return `<button type="button" data-my-song-part="${esc(pt)}" class="my-song-part-btn px-2.5 py-1.5 rounded-xl text-[11px] font-extrabold border ${picked ? 'bg-violet-600 text-white border-violet-600' : 'bg-violet-50 text-violet-900 border-violet-200'}">${picked ? '★ ' : ''}${esc(pt)}</button>`;
          }).join('')}
          <button type="button" data-my-song-part="__none__" class="my-song-part-btn px-2.5 py-1.5 rounded-xl text-[11px] font-extrabold border ${isNotPart ? 'bg-slate-700 text-white border-slate-700' : 'bg-slate-50 text-slate-500 border-slate-200'}">🚫 不参加</button>
        </div>
      </section>

      <!-- 中間マイルストーン -->
      <section class="bg-white rounded-3xl border border-slate-200 p-4 space-y-2.5 shadow-sm">
        <div class="flex items-center justify-between">
          <h3 class="text-xs font-extrabold text-slate-900">🚩 中間マイルストーン</h3>
          ${canEditPartPlan() ? `<button type="button" id="add-ms-btn" class="px-2.5 py-1 rounded-xl bg-indigo-50 text-indigo-700 text-[10px] font-extrabold">＋ 目標追加</button>` : ''}
        </div>
        <div class="space-y-2">
          ${msList.length ? msList.map(ms => `
            <div class="p-3 rounded-2xl border ${ms.done ? 'bg-emerald-50/50 border-emerald-200' : 'bg-slate-50 border-slate-200'} flex items-center justify-between gap-2">
              <button type="button" data-toggle-ms="${esc(ms.id)}" class="toggle-ms-btn flex items-center gap-2 text-left flex-1">
                <span>${ms.done ? '✅' : '⬜'}</span>
                <span class="text-xs font-extrabold ${ms.done ? 'line-through text-slate-500' : 'text-slate-900'}">${esc(ms.label)}</span>
              </button>
              <span class="px-2 py-0.5 rounded-lg bg-white border border-slate-200 text-[10px] font-extrabold text-slate-600 shrink-0">${formatShortDate(ms.due)}迄</span>
            </div>
          `).join('') : '<p class="text-center text-xs text-slate-400 py-3">マイルストーンはまだ設定されていません</p>'}
        </div>
      </section>

      <!-- この曲の課題（小節数順・存在する群のみで絞り込み） -->
      <section class="bg-white rounded-3xl border border-slate-200 p-4 space-y-2.5 shadow-sm">
        <h3 class="text-xs font-extrabold text-slate-900">📌 この曲の課題（小節数順・${allIssues.length}件）</h3>
        <div class="flex flex-wrap gap-1">
          <button type="button" data-sfilter="all_view" class="sfilter-btn px-2.5 py-1 rounded-xl text-[10px] font-extrabold border ${ui.songIssueFilter === 'all_view' ? 'bg-navy-900 text-white border-navy-900' : 'bg-slate-50 text-slate-600 border-slate-200'}">すべて</button>
          <button type="button" data-sfilter="__all__" class="sfilter-btn px-2.5 py-1 rounded-xl text-[10px] font-extrabold border ${ui.songIssueFilter === '__all__' ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-slate-50 text-slate-600 border-slate-200'}">🏫 全体</button>
          ${existingGroups.map(grp => `<button type="button" data-sfilter="${esc(grp)}" class="sfilter-btn px-2.5 py-1 rounded-xl text-[10px] font-extrabold border ${ui.songIssueFilter === grp ? 'bg-violet-600 text-white border-violet-600' : 'bg-slate-50 text-slate-700 border-slate-200'}">${esc(grp)}</button>`).join('')}
        </div>
        <div class="space-y-2">
          ${shownIssues.length ? shownIssues.map(m => `
            <div class="p-3 rounded-2xl border ${m.status === 'cleared' ? 'bg-slate-50 border-slate-200 opacity-65' : 'bg-white border-slate-200'} space-y-1">
              <div class="flex items-center justify-between text-[10px]">
                <div class="flex items-center gap-1.5">
                  <span class="px-2 py-0.5 rounded bg-navy-900 text-amber-300 font-extrabold">${esc(parseMeasureInfo(m.section).badge)}</span>
                  <span class="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-extrabold">${m.scope === 'all' ? '🏫 全体' : `🎵 ${esc(m.target_part)}`}</span>
                </div>
                <span class="text-slate-400">${esc(m.author_name)}</span>
              </div>
              <p class="text-xs font-bold text-slate-900">${esc(m.summary || m.raw_text)}</p>
            </div>
          `).join('') : '<p class="text-center text-xs text-slate-400 py-4">該当する課題はまだありません</p>'}
        </div>
      </section>
    </div>
  `;
}

function bindSongsEvents() {
  document.querySelectorAll('.pick-ev-btn').forEach(b => b.addEventListener('click', () => {
    ui.selectedEventId = b.dataset.pickEv;
    ui.selectedSongId = '';
    renderView();
  }));
  document.querySelectorAll('.pick-song-btn').forEach(b => b.addEventListener('click', () => {
    ui.selectedSongId = b.dataset.pickSong;
    ui.songIssueFilter = 'all_view';
    renderView();
  }));
  document.querySelectorAll('.sfilter-btn').forEach(b => b.addEventListener('click', () => {
    ui.songIssueFilter = b.dataset.sfilter;
    renderView();
  }));
  document.querySelectorAll('.my-song-part-btn').forEach(b => b.addEventListener('click', async () => {
    const sid = ui.selectedSongId;
    if (!sid || !profile) return;
    const nextMap = { ...(profile.song_parts || {}), [sid]: b.dataset.mySongPart };
    const { error } = await sb.from('profiles').update({ song_parts: nextMap, updated_at: new Date().toISOString() }).eq('id', currentUser.id);
    if (error) { showToast(error.message, 'error'); return; }
    profile.song_parts = nextMap;
    renderView();
    showToast('担当パートを保存しました', 'success');
  }));
  document.getElementById('open-part-roster-btn')?.addEventListener('click', () => {
    const song = (db.songs || []).find(s => s.id === ui.selectedSongId);
    if (song) openPartRosterModal(song);
  });
  document.getElementById('open-song-mgr-btn')?.addEventListener('click', openSongManagerModal);
  document.getElementById('add-ms-btn')?.addEventListener('click', () => {
    const song = (db.songs || []).find(s => s.id === ui.selectedSongId);
    if (song) openAddMilestoneModal(song);
  });
  document.querySelectorAll('.toggle-ms-btn').forEach(b => b.addEventListener('click', async () => {
    if (!canEditPartPlan()) return;
    const song = (db.songs || []).find(s => s.id === ui.selectedSongId);
    if (!song) return;
    const ms = (song.milestones || []).find(x => x.id === b.dataset.toggleMs);
    if (!ms) return;
    ms.done = !ms.done;
    const { error } = await sb.from('songs').update({ milestones: song.milestones, updated_at: new Date().toISOString() }).eq('id', song.id);
    if (error) { showToast(error.message, 'error'); return; }
    renderView();
  }));
}

// ----------------------------------------------------------------------------
// 3. 画面②：🎤 本番・演奏曲を管理する（顧問専用）
// ----------------------------------------------------------------------------

function renderManageEventsView() {
  const events = getEventsList();
  const allSongs = db.songs || [];
  const editingEv = ui.editingEventId ? events.find(e => e.id === ui.editingEventId) : null;
  const checkedIds = new Set(editingEv ? (editingEv.songIds || []) : []);

  return `
    <div class="space-y-3.5 animate-fade">
      <section class="bg-white rounded-3xl border border-amber-300 p-4 space-y-3 shadow-sm">
        <div class="flex items-center justify-between gap-2">
          <div>
            <h2 class="text-sm font-extrabold text-slate-900">${editingEv ? '✏️ 本番ステージを編集' : '🎤 新しい本番ステージを追加'}</h2>
            <p class="text-[10px] text-slate-500 mt-0.5">本番ごとに「どの曲を演奏するか」をチェックして紐づけられます</p>
          </div>
          ${editingEv ? `<button type="button" id="cancel-edit-ev-btn" class="px-2.5 py-1 rounded-xl bg-slate-100 text-slate-600 text-[10px] font-extrabold">新規作成に戻る</button>` : ''}
        </div>

        <form id="event-form" class="space-y-2.5">
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div>
              <label for="ev-name" class="block text-[10px] font-extrabold text-slate-600 mb-1">本番名（大会・演奏会など）</label>
              <input id="ev-name" type="text" required value="${esc(editingEv?.name || '')}" placeholder="例：高文連 専門部大会 / 定期演奏会"
                class="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold">
            </div>
            <div>
              <label for="ev-date" class="block text-[10px] font-extrabold text-slate-600 mb-1">本番日</label>
              <input id="ev-date" type="date" required value="${esc(editingEv?.date || offsetDateISO(30))}"
                class="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold">
            </div>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input id="ev-venue" type="text" value="${esc(editingEv?.venue || '')}" placeholder="会場（例：〇〇市民会館・任意）"
              class="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs">
            <input id="ev-note" type="text" value="${esc(editingEv?.note || '')}" placeholder="メモ（集合時間・持ち物など・任意）"
              class="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs">
          </div>

          <div class="p-3 rounded-2xl bg-indigo-50/70 border border-indigo-200 space-y-2">
            <div class="flex items-center justify-between">
              <p class="text-[11px] font-extrabold text-indigo-950">🎼 この本番で演奏する曲を選択</p>
              <button type="button" id="ev-quick-add-song-btn" class="px-2 py-1 rounded-lg bg-white border border-indigo-200 text-indigo-700 text-[10px] font-extrabold">＋ 新しい曲を追加</button>
            </div>
            ${allSongs.length ? `
              <div class="grid grid-cols-1 gap-1.5 max-h-48 overflow-y-auto">
                ${allSongs.map(s => `
                  <label class="p-2 rounded-xl bg-white border border-indigo-200/80 flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" class="ev-song-chk w-4 h-4 accent-indigo-600" value="${esc(s.id)}" ${checkedIds.has(s.id) ? 'checked' : ''}>
                    <span class="text-xs font-extrabold text-slate-900 flex-1 truncate">${esc(s.title)}</span>
                    <span class="text-[10px] text-slate-400 shrink-0">${esc(s.composer || '')}</span>
                  </label>
                `).join('')}
              </div>
            ` : '<p class="text-[11px] text-slate-500">まだ曲が登録されていません。上の「＋ 新しい曲を追加」から作成してください。</p>'}
          </div>

          <button type="submit" class="w-full py-3 rounded-2xl bg-amber-500 hover:bg-amber-600 text-navy-950 text-xs font-extrabold shadow-md">
            ${editingEv ? '✅ 本番の変更を保存する' : '🎤 この本番を登録する'}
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
                    <button type="button" data-edit-ev="${esc(ev.id)}" class="edit-ev-btn px-2.5 py-1 rounded-xl bg-white border border-slate-300 text-slate-800 text-[10px] font-extrabold">編集</button>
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
    renderView();
  });
  document.getElementById('ev-quick-add-song-btn')?.addEventListener('click', () => {
    openSongFormModal(null, () => renderView());
  });
  document.getElementById('event-form')?.addEventListener('submit', async e => {
    e.preventDefault();
    const name = document.getElementById('ev-name')?.value.trim() || '';
    const date = document.getElementById('ev-date')?.value || offsetDateISO(30);
    const venue = document.getElementById('ev-venue')?.value.trim() || '';
    const note = document.getElementById('ev-note')?.value.trim() || '';
    if (!name) return;
    const songIds = Array.from(document.querySelectorAll('.ev-song-chk:checked')).map(c => c.value);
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
      ui.selectedEventId = targetId;
      renderView();
      showToast(isEdit ? `✅ 本番「${name}」を更新しました` : `🎤 本番「${name}」を追加しました`, 'success');
    } catch (err) {
      showToast(`保存エラー: ${err.message || err}`, 'error');
    }
  });
  document.querySelectorAll('.edit-ev-btn').forEach(b => b.addEventListener('click', () => {
    ui.editingEventId = b.dataset.editEv;
    renderView();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }));
  document.querySelectorAll('.del-ev-btn').forEach(b => b.addEventListener('click', async () => {
    const id = b.dataset.delEv;
    const current = getEventsList();
    const target = current.find(ev => ev.id === id);
    if (!target) return;
    const nextList = current.filter(ev => ev.id !== id);
    try {
      await saveEventsToSupabase(nextList);
      if (ui.editingEventId === id) ui.editingEventId = '';
      if (ui.selectedEventId === id) ui.selectedEventId = '';
      renderView();
      showToast(`本番「${target.name}」を削除しました`, 'info');
    } catch (err) {
      showToast(`削除エラー: ${err.message || err}`, 'error');
    }
  }));
}

// ----------------------------------------------------------------------------
// 4. モーダル群（群ごと左右比較パート割・マイルストーン追加・曲編集・曲一覧管理）
// ----------------------------------------------------------------------------

/**
 * 群ごとにカード化＆中で1・2（・3）を左右に並べて見やすく表示するパート割モーダル
 */
function openPartRosterModal(song) {
  const parts = getSongParts(song);
  const members = (db.members || []).filter(m => m.role !== 'advisor');

  // 曲のパートを大パート群ごとにまとめる
  const grouped = new Map();
  parts.forEach(pt => {
    const g = resolvePartGroupName(pt);
    if (!grouped.has(g)) grouped.set(g, []);
    grouped.get(g).push(pt);
  });

  const groupCardsHTML = [...grouped.entries()].map(([groupName, subParts]) => {
    const subData = subParts.map(pt => {
      const list = members.filter(m => ((m.song_parts || {})[song.id] || m.part) === pt);
      return { pt, list };
    });
    const totalInGroup = subData.reduce((sum, x) => sum + x.list.length, 0);
    const gridCols = subParts.length >= 3 ? 'grid-cols-3' : (subParts.length === 2 ? 'grid-cols-2' : 'grid-cols-1');

    return `
      <div class="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
        <div class="flex items-center justify-between">
          <span class="text-xs font-extrabold text-violet-950">🎵 ${esc(groupName)}群</span>
          <span class="px-2 py-0.5 rounded-lg bg-violet-100 text-violet-900 text-[10px] font-extrabold">計 ${totalInGroup}名</span>
        </div>
        <div class="grid ${gridCols} gap-2">
          ${subData.map(({ pt, list }) => `
            <div class="p-2.5 rounded-xl bg-white border border-violet-200/80 space-y-1">
              <div class="flex items-center justify-between gap-1 border-b border-slate-100 pb-1">
                <span class="text-[11px] font-extrabold text-slate-900 truncate">${esc(pt)}</span>
                <span class="text-[10px] font-extrabold text-indigo-700 shrink-0">${list.length}名</span>
              </div>
              <div class="flex flex-wrap gap-1 pt-0.5">
                ${list.length
                  ? list.map(m => `<span class="px-1.5 py-0.5 rounded-md bg-slate-100 text-slate-800 text-[10px] font-bold">${esc(m.nickname)}</span>`).join('')
                  : '<span class="text-[10px] text-slate-400">未登録</span>'}
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }).join('');

  openModal(`
    <div class="space-y-3">
      <div class="flex items-center justify-between">
        <h2 class="text-sm font-extrabold text-slate-900">👥 『${esc(song.title)}』パート割一覧</h2>
        <button type="button" data-close-modal="1" class="w-8 h-8 rounded-full bg-slate-100 font-bold">×</button>
      </div>
      <div class="space-y-2.5">${groupCardsHTML}</div>
    </div>
  `);
}

function openAddMilestoneModal(song) {
  openModal(`
    <div class="space-y-3">
      <h2 class="text-sm font-extrabold text-slate-900">🚩 マイルストーン追加（『${esc(song.title)}』）</h2>
      <input id="ms-lbl" type="text" placeholder="目標内容（例：m.1〜48 暗譜完了）" class="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold">
      <input id="ms-due" type="date" value="${offsetDateISO(7)}" class="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold">
      <div class="flex gap-2">
        <button type="button" data-close-modal="1" class="flex-1 py-2.5 rounded-2xl bg-slate-100 text-xs font-bold">キャンセル</button>
        <button type="button" id="ms-save" class="flex-1 py-2.5 rounded-2xl bg-indigo-600 text-white text-xs font-extrabold">追加</button>
      </div>
    </div>
  `, root => {
    root.querySelector('#ms-save').addEventListener('click', async () => {
      const label = root.querySelector('#ms-lbl').value.trim();
      if (!label) return;
      song.milestones = [...(song.milestones || []), { id: genId('ms'), due: root.querySelector('#ms-due').value || offsetDateISO(7), label, done: false }];
      const { error } = await sb.from('songs').update({ milestones: song.milestones, updated_at: new Date().toISOString() }).eq('id', song.id);
      if (error) { showToast(error.message, 'error'); return; }
      closeModal();
      renderView();
      showToast('マイルストーンを追加しました', 'success');
    });
  });
}

function openSongFormModal(existingSong, onDone) {
  let workingParts = existingSong ? [...getSongParts(existingSong)] : ['ソプラノ', 'アルト', 'テノール', 'バス'];
  let showExtraGroups = workingParts.some(p => p.includes('メゾ') || p.includes('バリトン'));

  openModal(`
    <div class="space-y-3">
      <h2 class="text-sm font-extrabold text-slate-900">${existingSong ? '✏️ 曲・パート編成の編集' : '🎼 新しい曲を追加'}</h2>
      <input id="sf-title" type="text" value="${esc(existingSong?.title || '')}" placeholder="曲名（例：信じる）" class="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold">
      <input id="sf-comp" type="text" value="${esc(existingSong?.composer || '')}" placeholder="作曲者（例：松下耕）" class="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs">
      <div class="p-3 rounded-2xl bg-violet-50/70 border border-violet-200 space-y-2">
        <p class="text-[11px] font-extrabold text-violet-950">🎵 使用パート選択</p>
        <div class="flex flex-wrap gap-1">
          ${PART_PRESETS.map(pr => `<button type="button" data-sfpr="${pr.id}" class="sfpr-btn px-2 py-1 rounded-lg bg-white border border-violet-200 text-violet-800 text-[10px] font-extrabold">${esc(pr.label)}</button>`).join('')}
        </div>
        <div id="sf-groups-wrap" class="space-y-2"></div>
      </div>
      <div class="flex gap-2">
        <button type="button" data-close-modal="1" class="flex-1 py-2.5 rounded-2xl bg-slate-100 text-xs font-bold">キャンセル</button>
        <button type="button" id="sf-save" class="flex-1 py-2.5 rounded-2xl bg-indigo-600 text-white text-xs font-extrabold">保存する</button>
      </div>
    </div>
  `, root => {
    const wrap = root.querySelector('#sf-groups-wrap');
    const mainGroups = ['ソプラノ群', 'アルト群', 'テノール群', 'バス群'];
    const extraGroups = ['メゾ群', 'バリトン群'];

    const renderGroupBoxes = () => {
      const renderBox = (gName) => `
        <div class="p-2 rounded-xl bg-white border border-violet-200/80 space-y-1">
          <p class="text-[10px] font-extrabold text-slate-600">${gName}</p>
          <div class="flex flex-wrap gap-1">
            ${ALL_GROUP_PARTS[gName].map(pt => {
              const on = workingParts.includes(pt);
              return `<button type="button" data-sfpt="${pt}" class="sfpt-btn px-2 py-1 rounded-lg text-[10px] font-extrabold border ${on ? 'bg-violet-600 text-white border-violet-600' : 'bg-slate-50 text-slate-700 border-slate-200'}">${pt}</button>`;
            }).join('')}
          </div>
        </div>
      `;
      wrap.innerHTML = `
        ${mainGroups.map(renderBox).join('')}
        <button type="button" id="sf-toggle-extra" class="w-full py-1.5 px-2.5 rounded-xl bg-white border border-violet-200 text-[10px] font-extrabold text-violet-800 flex justify-between">
          <span>🎭 女声・男声用パート（メゾ群・バリトン群）</span>
          <span>${showExtraGroups ? '▲ 閉じる' : '▼ 開く'}</span>
        </button>
        ${showExtraGroups ? extraGroups.map(renderBox).join('') : ''}
      `;
      wrap.querySelector('#sf-toggle-extra').addEventListener('click', () => {
        showExtraGroups = !showExtraGroups;
        renderGroupBoxes();
      });
      wrap.querySelectorAll('.sfpt-btn').forEach(b => b.addEventListener('click', () => {
        const pt = b.dataset.sfpt;
        const i = workingParts.indexOf(pt);
        if (i >= 0) workingParts.splice(i, 1);
        else workingParts.push(pt);
        renderGroupBoxes();
      }));
    };
    renderGroupBoxes();

    root.querySelectorAll('.sfpr-btn').forEach(b => b.addEventListener('click', () => {
      const found = PART_PRESETS.find(p => p.id === b.dataset.sfpr);
      if (found) {
        workingParts = [...found.parts];
        if (workingParts.some(p => p.includes('メゾ') || p.includes('バリトン'))) showExtraGroups = true;
        renderGroupBoxes();
      }
    }));

    root.querySelector('#sf-save').addEventListener('click', async () => {
      const title = root.querySelector('#sf-title').value.trim();
      if (!title) { showToast('曲名を入力してください', 'warn'); return; }
      if (!workingParts.length) workingParts = ['ソプラノ', 'アルト', 'テノール', 'バス'];
      const row = existingSong
        ? { ...existingSong, title, composer: root.querySelector('#sf-comp').value.trim() || '未設定', parts: workingParts, updated_at: new Date().toISOString() }
        : { id: genId('song'), title, composer: root.querySelector('#sf-comp').value.trim() || '未設定', event_name: '本番ステージ', target_date: offsetDateISO(30), active: true, parts: workingParts, milestones: [] };
      const { error } = await sb.from('songs').upsert(row);
      if (error) { showToast(error.message, 'error'); return; }
      const idx = db.songs.findIndex(s => s.id === row.id);
      if (idx >= 0) db.songs[idx] = row;
      else db.songs.push(row);
      closeModal();
      renderView();
      showToast(`『${title}』を保存しました`, 'success');
      if (typeof onDone === 'function') onDone(row);
    });
  });
}

function openSongManagerModal() {
  openModal(`
    <div class="space-y-3">
      <div class="flex items-center justify-between">
        <h2 class="text-sm font-extrabold text-slate-900">🎼 曲一覧・管理</h2>
        <button type="button" data-close-modal="1" class="w-8 h-8 rounded-full bg-slate-100 font-bold">×</button>
      </div>
      <button type="button" id="sm-new-btn" class="w-full py-2.5 rounded-2xl bg-indigo-600 text-white text-xs font-extrabold">＋ 新しい曲を追加する</button>
      <div class="space-y-2">
        ${(db.songs || []).map(s => `
          <div class="p-3 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2">
            <div class="min-w-0">
              <p class="text-xs font-extrabold text-slate-900 truncate">${esc(s.title)}</p>
              <p class="text-[10px] text-slate-500">${getSongParts(s).join('・')}</p>
            </div>
            <button type="button" data-sm-ed="${esc(s.id)}" class="sm-ed-btn px-2.5 py-1 rounded-xl bg-white border border-slate-300 text-[10px] font-extrabold shrink-0">編集</button>
          </div>
        `).join('')}
      </div>
    </div>
  `, root => {
    root.querySelector('#sm-new-btn').addEventListener('click', () => openSongFormModal(null));
    root.querySelectorAll('.sm-ed-btn').forEach(b => b.addEventListener('click', () => {
      const s = (db.songs || []).find(x => x.id === b.dataset.smEd);
      if (s) openSongFormModal(s);
    }));
  });
}

// ----------------------------------------------------------------------------
// 5. 画面レジストリへ登録
// ----------------------------------------------------------------------------
window.ChoirViews.songs = {
  title: '🎼 曲・目標マイルストーン',
  render: renderSongsView,
  bind: bindSongsEvents
};

window.ChoirViews.manageEvents = {
  title: '🎤 本番・演奏曲を管理する',
  render: renderManageEventsView,
  bind: bindManageEventsEvents
};

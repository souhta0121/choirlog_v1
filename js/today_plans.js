// ============================================================================
// ChoirLog 機能モジュール④：今日の練習計画 / 予定作成 / 発声作成 / パート練作成 [v10]
// ============================================================================
// 配置先：js/today_plans.js
// ============================================================================

window.ChoirViews = window.ChoirViews || {};

// ----------------------------------------------------------------------------
// 1. 画面①：🏠 今日の練習計画（全体予定・発声・パート練習・顧問承認）
// ----------------------------------------------------------------------------

function renderTodayView() {
  const today = getTodayISO();
  const dp = getTodayPlan();
  const ex = getTodayExercise();
  const sub = ui.todaySubTab || 'plan';
  const nextEv = typeof getNextEvent === 'function' ? getNextEvent() : null;
  const nextEvSongs = nextEv ? getEventSongs(nextEv) : [];
  const cd = nextEv ? countdownBadge(daysUntil(nextEv.date)) : null;
  const durText = (dp.practice_start && dp.practice_end) ? formatDur(dp.practice_start, dp.practice_end) : '';

  const exItems = Array.isArray(ex.items) ? ex.items : [];
  const exTotalMin = exItems.reduce((sum, it) => sum + parseMin(it.minNum || it.min), 0);

  const partPlans = (dp.part_plans && typeof dp.part_plans === 'object') ? dp.part_plans : {};
  const filledPartCount = PARTS.filter(pt => String(partPlans[pt] || '').trim()).length;

  const pinnedMemos = (db.memos || [])
    .filter(m => m.kind !== 'exercise' && m.status !== 'cleared' && (m.pinned || m.adopted_to_plan))
    .slice(0, 4);

  const absenceCardHtml = typeof renderDateAbsenceSummaryCard === 'function'
    ? renderDateAbsenceSummaryCard(today, '🗓️ 今日の欠席・遅刻・早退', true)
    : '';

  const hasMyBasicPart = PARTS.includes(profile?.part);
  const myPart = hasMyBasicPart ? profile.part : 'ソプラノ';
  const otherParts = PARTS.filter(pt => pt !== myPart);

  return `
    <div class="space-y-3.5 animate-fade">
      <!-- 次の本番カウントダウンカード -->
      ${nextEv ? `
        <section class="p-4 rounded-3xl bg-gradient-to-br from-navy-900 via-navy-800 to-indigo-950 text-white shadow-md space-y-2.5">
          <div class="flex items-start justify-between gap-2">
            <div class="min-w-0">
              <div class="flex items-center gap-1.5 flex-wrap">
                <span class="px-2 py-0.5 rounded-lg text-[10px] font-extrabold ${cd.cls}">${cd.text}</span>
                <span class="text-[10px] font-bold text-indigo-200">${esc(formatJPDate(nextEv.date))}${nextEv.venue ? `・📍${esc(nextEv.venue)}` : ''}</span>
              </div>
              <h2 class="text-sm font-extrabold mt-1 truncate">🎤 ${esc(nextEv.name)}</h2>
            </div>
            <button type="button" data-jump-tab="events" class="jump-tab-btn px-2.5 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-[10px] font-extrabold shrink-0">
              本番一覧を見る ›
            </button>
          </div>
          ${nextEvSongs.length ? `
            <div class="flex flex-wrap gap-1.5 pt-1 border-t border-white/10">
              ${nextEvSongs.map((s, idx) => `
                <button type="button" data-today-song="${esc(s.id)}"
                  class="today-song-btn px-2.5 py-1 rounded-xl bg-white/10 hover:bg-white/20 text-[10px] font-extrabold text-indigo-100 transition">
                  ${idx + 1}. ${esc(s.title)}
                </button>
              `).join('')}
            </div>
          ` : ''}
        </section>
      ` : (isAdvisor() ? `
        <section class="p-3.5 rounded-3xl bg-amber-50 border border-amber-200 flex items-center justify-between gap-2">
          <span class="text-xs font-extrabold text-amber-950">🎤 本番ステージ予定が未登録です</span>
          <button type="button" data-jump-tab="manageEvents" class="jump-tab-btn px-3 py-1.5 rounded-xl bg-amber-500 text-navy-950 text-[10px] font-extrabold shrink-0">本番を登録する</button>
        </section>
      ` : '')}

      <!-- 顧問用：申請中メニューのワンタップ承認ボックス -->
      ${(isAdvisor() && (dp.status === 'pending' || ex.status === 'pending')) ? `
        <section class="p-3.5 rounded-3xl bg-amber-50 border border-amber-300 space-y-2 shadow-sm">
          <p class="text-xs font-extrabold text-amber-950">🏫 顧問承認待ちのメニューがあります</p>
          <div class="space-y-1.5">
            ${dp.status === 'pending' ? `
              <div class="p-2.5 rounded-2xl bg-white border border-amber-200 flex items-center justify-between gap-2">
                <span class="text-xs font-bold text-slate-800">📋 今日の全体予定（作成：${esc(dp.updated_by || '学指揮')}）</span>
                <div class="flex items-center gap-1 shrink-0">
                  <button type="button" data-approve-plan="approved" class="approve-plan-btn px-2.5 py-1 rounded-xl bg-emerald-600 text-white text-[10px] font-extrabold">✅ 承認</button>
                  <button type="button" data-approve-plan="revision" class="approve-plan-btn px-2 py-1 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-[10px] font-extrabold">↩️ 修正</button>
                </div>
              </div>
            ` : ''}
            ${ex.status === 'pending' ? `
              <div class="p-2.5 rounded-2xl bg-white border border-amber-200 flex items-center justify-between gap-2">
                <span class="text-xs font-bold text-slate-800">🤸 発声・体操メニュー（作成：${esc(ex.updated_by || '発声担当')}）</span>
                <div class="flex items-center gap-1 shrink-0">
                  <button type="button" data-approve-ex="approved" class="approve-ex-btn px-2.5 py-1 rounded-xl bg-emerald-600 text-white text-[10px] font-extrabold">✅ 承認</button>
                  <button type="button" data-approve-ex="revision" class="approve-ex-btn px-2 py-1 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-[10px] font-extrabold">↩️ 修正</button>
                </div>
              </div>
            ` : ''}
          </div>
        </section>
      ` : ''}

      <!-- 今日の欠席・遅刻・早退サマリー -->
      ${absenceCardHtml}

      <!-- 3サブタブ切替（全体予定 / 発声・体操 / パート練習） -->
      <div class="grid grid-cols-3 gap-1 bg-white p-1.5 rounded-2xl border border-slate-200 shadow-sm">
        <button type="button" data-today-sub="plan"
          class="today-sub-btn py-2 rounded-xl text-xs font-extrabold transition ${sub === 'plan' ? 'bg-navy-900 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-50'}">
          📋 全体予定
        </button>
        <button type="button" data-today-sub="exercise"
          class="today-sub-btn py-2 rounded-xl text-xs font-extrabold transition ${sub === 'exercise' ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-50'}">
          🤸 発声${exItems.length ? `(${exItems.length})` : ''}
        </button>
        <button type="button" data-today-sub="part"
          class="today-sub-btn py-2 rounded-xl text-xs font-extrabold transition ${sub === 'part' ? 'bg-violet-600 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-50'}">
          🎵 パート練${filledPartCount ? `(${filledPartCount})` : ''}
        </button>
      </div>

      ${sub === 'plan' ? `
        <!-- サブタブ①：全体予定 -->
        <section class="bg-white rounded-3xl border border-slate-200 p-4 space-y-3 shadow-sm">
          <div class="flex items-center justify-between gap-2 flex-wrap">
            <div class="flex items-center gap-1.5 flex-wrap">
              <span class="px-2.5 py-1 rounded-xl bg-navy-900 text-white text-xs font-extrabold">
                🕒 ${esc(dp.practice_start || '15:20')}〜${esc(dp.practice_end || '17:00')}${durText ? `（${esc(durText)}）` : ''}
              </span>
              ${statusBadge(dp.status)}
            </div>
            ${canEditPlan() ? `
              <button type="button" data-jump-tab="createPlan" class="jump-tab-btn px-2.5 py-1 rounded-xl bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-800 text-[10px] font-extrabold">
                ✏️ 予定を作る・編集
              </button>
            ` : ''}
          </div>

          <div class="p-3 rounded-2xl bg-indigo-50/70 border border-indigo-200/80 space-y-1">
            <p class="text-[10px] font-extrabold text-indigo-700">🎯 今日の練習ゴール</p>
            <p class="text-xs font-extrabold text-slate-900 leading-relaxed">${esc(dp.goal || 'まだ今日の練習ゴールが登録されていません')}</p>
            ${dp.source_note ? `<p class="text-[10px] font-bold text-indigo-600">📌 ${esc(dp.source_note)}</p>` : ''}
          </div>

          ${dp.advisor_comment ? `
            <div class="p-2.5 rounded-2xl bg-amber-50 border border-amber-200 text-xs font-bold text-amber-950">
              🏫 顧問コメント：${esc(dp.advisor_comment)}
            </div>
          ` : ''}

          <!-- タイムテーブル（縦タイムライン） -->
          ${(Array.isArray(dp.timetable) && dp.timetable.length) ? `
            <div class="relative pl-4 space-y-2.5 before:content-[''] before:absolute before:left-1.5 before:top-2.5 before:bottom-2.5 before:w-0.5 before:bg-indigo-200">
              ${dp.timetable.map(s => {
                const slotRange = s.time || (s.startTime && s.endTime ? `${s.startTime}-${s.endTime}` : '');
                const slotDur = (s.startTime && s.endTime) ? formatDur(s.startTime, s.endTime) : '';
                const isEx = s.typeId === 'exercise' || /体操|発声/.test(s.title || '');
                const isPart = s.typeId === 'part' || /パート/.test(s.title || '');
                const dotCls = isEx ? 'bg-emerald-600' : (isPart ? 'bg-violet-600' : 'bg-indigo-600');
                return `
                  <div class="relative">
                    <span class="absolute -left-[13px] top-3 w-2.5 h-2.5 rounded-full ${dotCls} ring-2 ring-white"></span>
                    <div class="p-3 rounded-2xl bg-slate-50 border border-slate-200/90 space-y-1">
                      <div class="flex items-center justify-between gap-2">
                        <span class="text-[11px] font-extrabold text-navy-900">${esc(slotRange || '時間未設定')}</span>
                        <div class="flex items-center gap-1">
                          ${slotDur ? `<span class="px-1.5 py-0.5 rounded bg-white border border-slate-200 text-[9px] font-extrabold text-slate-500">${esc(slotDur)}</span>` : ''}
                          ${isEx ? `<button type="button" data-today-sub="exercise" class="today-sub-btn px-2 py-0.5 rounded-lg bg-emerald-100 text-emerald-900 text-[9px] font-extrabold">メニューを見る ›</button>` : ''}
                          ${isPart ? `<button type="button" data-today-sub="part" class="today-sub-btn px-2 py-0.5 rounded-lg bg-violet-100 text-violet-900 text-[9px] font-extrabold">パート練を見る ›</button>` : ''}
                        </div>
                      </div>
                      <p class="text-xs font-extrabold text-slate-900">${esc(s.title)}</p>
                      ${s.detail ? `<p class="text-[11px] text-slate-600 leading-relaxed">${esc(s.detail)}</p>` : ''}
                    </div>
                  </div>
                `;
              }).join('')}
            </div>
          ` : `
            <div class="p-5 rounded-2xl bg-slate-50 border border-dashed border-slate-200 text-center space-y-2">
              <p class="text-xs font-bold text-slate-500">今日のタイムテーブルはまだ作成されていません</p>
              ${canEditPlan() ? `<button type="button" data-jump-tab="createPlan" class="jump-tab-btn px-3.5 py-2 rounded-xl bg-indigo-600 text-white text-xs font-extrabold">📝 今日の予定を作成する</button>` : ''}
            </div>
          `}
        </section>

        <!-- 注目・ピン留め課題 -->
        ${pinnedMemos.length ? `
          <section class="bg-white rounded-3xl border border-slate-200 p-4 space-y-2 shadow-sm">
            <div class="flex items-center justify-between">
              <h3 class="text-xs font-extrabold text-slate-900">⭐ 意識したい重点ポイント</h3>
              <button type="button" data-jump-tab="voices" class="jump-tab-btn text-[10px] font-extrabold text-indigo-600">すべて見る ›</button>
            </div>
            <div class="space-y-1.5">
              ${pinnedMemos.map(m => {
                const songTitle = (db.songs || []).find(s => s.id === m.song_id)?.title || '';
                return `
                  <div class="p-2.5 rounded-2xl bg-amber-50/50 border border-amber-200/80 space-y-0.5">
                    <div class="flex items-center gap-1.5 flex-wrap text-[10px] font-extrabold">
                      <span class="px-1.5 py-0.5 rounded bg-navy-900 text-amber-300">${esc(parseMeasureInfo(m.section).badge)}</span>
                      ${songTitle ? `<span class="text-indigo-900">${esc(songTitle)}</span>` : ''}
                      ${m.target_part && m.target_part !== '全体' ? `<span class="text-violet-700">(${esc(m.target_part)})</span>` : ''}
                    </div>
                    <p class="text-xs font-bold text-slate-800">${esc(m.summary || m.raw_text)}</p>
                  </div>
                `;
              }).join('')}
            </div>
          </section>
        ` : ''}
      ` : ''}

      ${sub === 'exercise' ? `
        <!-- サブタブ②：今日の発声・体操 -->
        <section class="bg-white rounded-3xl border border-slate-200 p-4 space-y-3 shadow-sm">
          <div class="flex items-center justify-between gap-2 flex-wrap">
            <div class="flex items-center gap-1.5 flex-wrap">
              <span class="px-2.5 py-1 rounded-xl bg-emerald-600 text-white text-xs font-extrabold">
                🕒 ${esc(dp.exercise_time_range || '時間枠未設定')}${exTotalMin ? `（計${exTotalMin}分）` : ''}
              </span>
              ${statusBadge(ex.status)}
            </div>
            <div class="flex items-center gap-1.5">
              <button type="button" data-jump-tab="library" class="jump-tab-btn px-2.5 py-1 rounded-xl bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-800 text-[10px] font-extrabold">
                📚 参考資料
              </button>
              ${canEditExercise() ? `
                <button type="button" data-jump-tab="createExercise" class="jump-tab-btn px-2.5 py-1 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 text-[10px] font-extrabold">
                  ✏️ 発声を作る
                </button>
              ` : ''}
            </div>
          </div>

          ${exItems.length ? `
            <div class="space-y-2">
              ${exItems.map((it, idx) => `
                <div class="p-3 rounded-2xl bg-emerald-50/50 border border-emerald-200/80 space-y-1">
                  <div class="flex items-center justify-between gap-2">
                    <span class="text-xs font-extrabold text-slate-900">${idx + 1}. ${esc(it.name)}</span>
                    <span class="px-2 py-0.5 rounded-lg bg-white border border-emerald-200 text-emerald-800 text-[10px] font-extrabold shrink-0">${esc(it.min || `${it.minNum || 5}分`)}</span>
                  </div>
                  ${it.point ? `<p class="text-[11px] text-emerald-950 leading-relaxed">💡 ${esc(it.point)}</p>` : ''}
                </div>
              `).join('')}
            </div>
          ` : `
            <div class="p-5 rounded-2xl bg-slate-50 border border-dashed border-slate-200 text-center space-y-2">
              <p class="text-xs font-bold text-slate-500">今日の発声・体操メニューはまだ登録されていません</p>
              ${canEditExercise() ? `<button type="button" data-jump-tab="createExercise" class="jump-tab-btn px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-extrabold">🤸 今日の発声を作成する</button>` : ''}
            </div>
          `}

          <button type="button" id="today-ex-feedback-btn" class="w-full py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold shadow-sm">
            ✏️ 今日の体操・発声の感想をつぶやく
          </button>
        </section>
      ` : ''}

      ${sub === 'part' ? `
        <!-- サブタブ③：パート練習 -->
        <section class="bg-white rounded-3xl border border-slate-200 p-4 space-y-3 shadow-sm">
          <div class="flex items-center justify-between gap-2 flex-wrap">
            <span class="px-2.5 py-1 rounded-xl bg-violet-600 text-white text-xs font-extrabold">
              🕒 ${esc(dp.part_practice_time_range || 'パート練 時間枠未設定')}
            </span>
            ${canEditPartPlan() ? `
              <button type="button" data-jump-tab="createPart" class="jump-tab-btn px-2.5 py-1 rounded-xl bg-violet-50 hover:bg-violet-100 border border-violet-200 text-violet-800 text-[10px] font-extrabold">
                ✏️ パート練を作る
              </button>
            ` : ''}
          </div>

          ${dp.part_practice_note ? `
            <p class="p-2.5 rounded-2xl bg-violet-50/60 border border-violet-200 text-[11px] font-bold text-violet-950">📌 ${esc(dp.part_practice_note)}</p>
          ` : ''}

          ${!isAdvisor() ? `
            <!-- 自分の基本パートを大きく表示 -->
            <div class="p-3.5 rounded-2xl bg-violet-50/80 border-2 border-violet-300 space-y-1">
              <div class="flex items-center justify-between gap-2 flex-wrap">
                <span class="text-xs font-extrabold text-violet-950">🎵 ${esc(myPart)}${hasMyBasicPart ? '（あなたの基本パート）' : '（※基本パート未設定：右上プロフィールで変更可）'}</span>
              </div>
              <p class="text-xs text-slate-800 leading-relaxed whitespace-pre-wrap">${esc(partPlans[myPart] || 'まだ今日のメニューが入力されていません')}</p>
            </div>

            <button type="button" id="toggle-other-parts-btn" class="w-full py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-extrabold">
              ${ui.otherPartsOpen ? '▲ 他のパートを閉じる' : '▼ 他のパートのメニューも見る'}
            </button>

            ${ui.otherPartsOpen ? `
              <div class="space-y-2">
                ${otherParts.map(pt => `
                  <div class="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-1">
                    <span class="text-xs font-extrabold text-slate-800">🎵 ${esc(pt)}</span>
                    <p class="text-xs text-slate-600 leading-relaxed whitespace-pre-wrap">${esc(partPlans[pt] || '未入力')}</p>
                  </div>
                `).join('')}
              </div>
            ` : ''}
          ` : `
            <!-- 顧問は全4パートを一覧表示 -->
            <div class="space-y-2">
              ${PARTS.map(pt => `
                <div class="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-1">
                  <span class="text-xs font-extrabold text-violet-950">🎵 ${esc(pt)}</span>
                  <p class="text-xs text-slate-700 leading-relaxed whitespace-pre-wrap">${esc(partPlans[pt] || '未入力')}</p>
                </div>
              `).join('')}
            </div>
          `}
        </section>
      ` : ''}
    </div>
  `;
}

function bindTodayEvents() {
  document.querySelectorAll('.today-sub-btn').forEach(b => b.addEventListener('click', () => {
    ui.todaySubTab = b.dataset.todaySub || 'plan';
    renderView();
  }));

  document.querySelectorAll('.today-song-btn').forEach(b => b.addEventListener('click', () => {
    ui.selectedSongId = b.dataset.todaySong;
    ui.tab = 'songs';
    renderView();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }));

  document.getElementById('toggle-other-parts-btn')?.addEventListener('click', () => {
    ui.otherPartsOpen = !ui.otherPartsOpen;
    renderView();
  });

  document.getElementById('today-ex-feedback-btn')?.addEventListener('click', () => {
    ui.recordTargets = ['__exercise__'];
    ui.tab = 'record';
    renderView();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  document.querySelectorAll('.approve-plan-btn').forEach(b => b.addEventListener('click', async () => {
    if (!sb) return;
    const today = getTodayISO();
    const nextStatus = b.dataset.approvePlan;
    const cur = getTodayPlan();
    const row = { ...cur, date: today, status: nextStatus, updated_at: new Date().toISOString() };
    const { error } = await sb.from('daily_plans').upsert(row);
    if (error) { showToast(error.message, 'error'); return; }
    db.dailyPlans[today] = row;
    renderView();
    showToast(nextStatus === 'approved' ? '✅ 今日の全体予定を承認・公開しました！' : '↩️ 全体予定を修正中に戻しました', 'success');
  }));

  document.querySelectorAll('.approve-ex-btn').forEach(b => b.addEventListener('click', async () => {
    if (!sb) return;
    const today = getTodayISO();
    const nextStatus = b.dataset.approveEx;
    const cur = getTodayExercise();
    const row = { ...cur, date: today, status: nextStatus, updated_at: new Date().toISOString() };
    const { error } = await sb.from('exercises').upsert(row);
    if (error) { showToast(error.message, 'error'); return; }
    db.exercises[today] = row;
    renderView();
    showToast(nextStatus === 'approved' ? '✅ 発声・体操メニューを承認・公開しました！' : '↩️ 発声メニューを修正中に戻しました', 'success');
  }));
}

// ----------------------------------------------------------------------------
// 2. 画面②：📝 今日の予定を作る（学生指揮者・顧問）
// ----------------------------------------------------------------------------

function ensurePlanDraft() {
  const today = getTodayISO();
  if (!ui.planDraft || ui.planDraft.date !== today) {
    const dp = getTodayPlan();
    const rawTt = Array.isArray(dp.timetable) && dp.timetable.length
      ? dp.timetable.map(s => ({
          id: s.id || genId('tt'),
          startTime: s.startTime || (s.time ? String(s.time).split('-')[0] : '15:20'),
          endTime: s.endTime || (s.time ? String(s.time).split('-')[1] : '15:50'),
          typeId: s.typeId || (/体操|発声/.test(s.title || '') ? 'exercise' : (/パート/.test(s.title || '') ? 'part' : 'all')),
          songId: s.songId || '',
          detail: s.detail || ''
        }))
      : [
          { id: genId('tt'), startTime: dp.practice_start || '15:20', endTime: '15:50', typeId: 'exercise', songId: '', detail: 'ブレス・発声基礎' },
          { id: genId('tt'), startTime: '15:50', endTime: '16:25', typeId: 'part', songId: getActiveSongs()[0]?.id || '', detail: '音取り・課題箇所の確認' },
          { id: genId('tt'), startTime: '16:25', endTime: dp.practice_end || '17:00', typeId: 'all', songId: getActiveSongs()[0]?.id || '', detail: '全体合わせ・通し' }
        ];
    ui.planDraft = {
      date: today,
      practice_start: dp.practice_start || '15:20',
      practice_end: dp.practice_end || '17:00',
      goal: dp.goal || '',
      source_note: dp.source_note || '',
      timetable: rawTt
    };
  }
  return ui.planDraft;
}

function syncPlanDraftFromDOM() {
  const draft = ensurePlanDraft();
  const stEl = document.getElementById('cp-start');
  const edEl = document.getElementById('cp-end');
  const goalEl = document.getElementById('cp-goal');
  const noteEl = document.getElementById('cp-source');
  if (stEl) draft.practice_start = stEl.value;
  if (edEl) draft.practice_end = edEl.value;
  if (goalEl) draft.goal = goalEl.value;
  if (noteEl) draft.source_note = noteEl.value;

  const cards = document.querySelectorAll('.cp-slot-card');
  if (cards.length) {
    draft.timetable = Array.from(cards).map(card => ({
      id: card.dataset.slotId || genId('tt'),
      startTime: card.querySelector('.cp-slot-start')?.value || '15:20',
      endTime: card.querySelector('.cp-slot-end')?.value || '15:50',
      typeId: card.querySelector('.cp-slot-type')?.value || 'all',
      songId: card.querySelector('.cp-slot-song')?.value || '',
      detail: card.querySelector('.cp-slot-detail')?.value.trim() || ''
    }));
  }
  return draft;
}

function buildSlotDisplayTitle(typeId, songId) {
  const t = PRACTICE_TYPES.find(x => x.id === typeId) || PRACTICE_TYPES[2];
  if (typeId === 'exercise' || typeId === 'meeting' || !songId) return t.label;
  const song = (db.songs || []).find(s => s.id === songId);
  return song ? `${t.label}（${song.title}）` : t.label;
}

function renderCreatePlanView() {
  const today = getTodayISO();
  const dp = getTodayPlan();
  const draft = ensurePlanDraft();
  const songs = getActiveSongs();
  const totalDur = formatDur(draft.practice_start, draft.practice_end);

  const activeIssues = (db.memos || [])
    .filter(m => m.kind !== 'exercise' && m.status !== 'cleared')
    .slice(0, 6);

  const absenceCardHtml = typeof renderDateAbsenceSummaryCard === 'function'
    ? renderDateAbsenceSummaryCard(today, '🗓️ 今日の欠席・遅刻（予定作成の参考）', false)
    : '';

  return `
    <div class="space-y-3.5 animate-fade">
      ${absenceCardHtml}

      <section class="bg-white rounded-3xl border border-slate-200 p-4 space-y-3.5 shadow-sm">
        <div class="flex items-center justify-between gap-2 flex-wrap">
          <div class="flex items-center gap-1.5">
            <h2 class="text-sm font-extrabold text-slate-900">📝 今日の予定を作る</h2>
            ${statusBadge(dp.status)}
          </div>
          <button type="button" id="cp-reset-btn" class="px-2.5 py-1 rounded-xl bg-slate-100 text-slate-600 text-[10px] font-extrabold">保存済に戻す</button>
        </div>

        <form id="cplan-form" class="space-y-3.5">
          <!-- 全体練習時間 ＆ ワンタップ時間枠プリセット -->
          <div class="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
            <div class="flex items-center justify-between">
              <span class="text-[11px] font-extrabold text-slate-700">🕒 練習時間</span>
              ${totalDur ? `<span class="px-2 py-0.5 rounded-lg bg-navy-900 text-white text-[10px] font-extrabold">合計 ${esc(totalDur)}</span>` : ''}
            </div>
            <div class="flex flex-wrap gap-1">
              ${PRACTICE_TIME_PRESETS.map(pr => `
                <button type="button" data-cp-preset-s="${pr.start}" data-cp-preset-e="${pr.end}"
                  class="cp-preset-btn px-2 py-1 rounded-lg bg-white hover:bg-indigo-50 border border-slate-200 text-[10px] font-extrabold text-slate-700">
                  ${esc(pr.label)}
                </button>
              `).join('')}
            </div>
            <div class="grid grid-cols-2 gap-2">
              <div>
                <label class="block text-[10px] font-bold text-slate-500 mb-0.5">開始</label>
                <select id="cp-start" class="w-full px-2.5 py-2 rounded-xl bg-white border border-slate-200 text-xs font-extrabold">${buildTimeOptions(draft.practice_start)}</select>
              </div>
              <div>
                <label class="block text-[10px] font-bold text-slate-500 mb-0.5">終了</label>
                <select id="cp-end" class="w-full px-2.5 py-2 rounded-xl bg-white border border-slate-200 text-xs font-extrabold">${buildTimeOptions(draft.practice_end)}</select>
              </div>
            </div>
          </div>

          <!-- 今日のゴール・逆算メモ -->
          <div class="space-y-2">
            <div>
              <label for="cp-goal" class="block text-[11px] font-extrabold text-slate-700 mb-1">🎯 今日の練習ゴール</label>
              <textarea id="cp-goal" rows="2" placeholder="例：Salve Regina m.8〜32のブレス統一と縦のズレ解消"
                class="w-full p-3 rounded-2xl bg-slate-50 border border-slate-200 text-xs font-bold leading-relaxed">${esc(draft.goal)}</textarea>
            </div>
            <input id="cp-source" type="text" value="${esc(draft.source_note)}" placeholder="📌 逆算メモ・補足（任意：大会12日前マイルストーンより 等）"
              class="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs">
          </div>

          <!-- みんなの課題からワンタップ引用 -->
          ${activeIssues.length ? `
            <div class="p-2.5 rounded-2xl bg-amber-50/60 border border-amber-200 space-y-1.5">
              <p class="text-[10px] font-extrabold text-amber-950">💡 未解決のつぶやき課題をゴールへ引用（タップで追記）</p>
              <div class="flex flex-wrap gap-1">
                ${activeIssues.map(m => {
                  const st = (db.songs || []).find(s => s.id === m.song_id)?.title || '';
                  const label = `${st ? `${st} ` : ''}${parseMeasureInfo(m.section).badge} ${String(m.summary || m.raw_text).slice(0, 22)}`;
                  return `<button type="button" data-cp-issue="${esc(`${st ? `${st} ` : ''}${parseMeasureInfo(m.section).badge}：${m.summary || m.raw_text}`)}" class="cp-issue-chip px-2 py-1 rounded-lg bg-white hover:bg-amber-100 border border-amber-200 text-[10px] font-bold text-slate-800 text-left truncate max-w-full">＋ ${esc(label)}</button>`;
                }).join('')}
              </div>
            </div>
          ` : ''}

          <!-- タイムテーブル編集 -->
          <div class="space-y-2">
            <div class="flex items-center justify-between">
              <span class="text-[11px] font-extrabold text-slate-800">⏱️ タイムテーブル（${draft.timetable.length}コマ）</span>
              <span class="text-[10px] text-slate-400">※発声・パート練の時間枠も自動連携</span>
            </div>

            <div class="space-y-2">
              ${draft.timetable.map((slot, idx) => {
                const showSongSelect = !['exercise', 'meeting'].includes(slot.typeId);
                const slotDur = formatDur(slot.startTime, slot.endTime);
                return `
                  <div data-slot-id="${esc(slot.id)}" class="cp-slot-card p-3 rounded-2xl bg-indigo-50/50 border border-indigo-200/90 space-y-2">
                    <div class="flex items-center justify-between gap-2">
                      <span class="text-[10px] font-extrabold text-indigo-950">コマ #${idx + 1}${slotDur ? `（${esc(slotDur)}）` : ''}</span>
                      <div class="flex items-center gap-1">
                        <button type="button" data-cp-up="${idx}" ${idx === 0 ? 'disabled' : ''} class="cp-up-btn w-6 h-6 rounded-lg border text-[10px] font-extrabold ${idx === 0 ? 'bg-slate-50 border-slate-100 text-slate-300' : 'bg-white border-slate-200 text-slate-700'}">▲</button>
                        <button type="button" data-cp-down="${idx}" ${idx === draft.timetable.length - 1 ? 'disabled' : ''} class="cp-down-btn w-6 h-6 rounded-lg border text-[10px] font-extrabold ${idx === draft.timetable.length - 1 ? 'bg-slate-50 border-slate-100 text-slate-300' : 'bg-white border-slate-200 text-slate-700'}">▼</button>
                        ${draft.timetable.length > 1 ? `<button type="button" data-cp-del="${idx}" class="cp-del-btn px-2 py-0.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-600 text-[10px] font-extrabold">削除</button>` : ''}
                      </div>
                    </div>

                    <div class="grid grid-cols-2 gap-1.5">
                      <select class="cp-slot-start px-2 py-1.5 rounded-xl bg-white border border-indigo-200 text-xs font-extrabold">${buildTimeOptions(slot.startTime)}</select>
                      <select class="cp-slot-end px-2 py-1.5 rounded-xl bg-white border border-indigo-200 text-xs font-extrabold">${buildTimeOptions(slot.endTime)}</select>
                    </div>

                    <div class="grid ${showSongSelect ? 'grid-cols-2' : 'grid-cols-1'} gap-1.5">
                      <select class="cp-slot-type px-2 py-1.5 rounded-xl bg-white border border-indigo-200 text-xs font-extrabold">
                        ${PRACTICE_TYPES.map(t => `<option value="${t.id}" ${slot.typeId === t.id ? 'selected' : ''}>${esc(t.label)}</option>`).join('')}
                      </select>
                      ${showSongSelect ? `
                        <select class="cp-slot-song px-2 py-1.5 rounded-xl bg-white border border-indigo-200 text-xs font-extrabold">
                          <option value="">曲を指定しない</option>
                          ${songs.map(s => `<option value="${esc(s.id)}" ${slot.songId === s.id ? 'selected' : ''}>${esc(s.title)}</option>`).join('')}
                        </select>
                      ` : ''}
                    </div>

                    <input type="text" class="cp-slot-detail w-full px-2.5 py-1.5 rounded-xl bg-white border border-slate-200 text-xs"
                      value="${esc(slot.detail || '')}" placeholder="内容・重点ポイント（例：m.8〜32 子音タイミング確認）">
                  </div>
                `;
              }).join('')}
            </div>

            <button type="button" id="cp-add-slot-btn" class="w-full py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-800 text-xs font-extrabold">
              ＋ 次の時間帯のコマを追加
            </button>
          </div>

          <div class="grid grid-cols-2 gap-2 pt-1">
            <button type="submit" data-cpmode="draft" class="cp-sub-btn py-3 rounded-2xl bg-slate-100 text-slate-800 text-xs font-extrabold">💾 下書き保存</button>
            <button type="submit" data-cpmode="${isAdvisor() ? 'approved' : 'pending'}" class="cp-sub-btn py-3 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold shadow-md">
              ${isAdvisor() ? '✅ 承認・公開する' : '📨 顧問へ申請する'}
            </button>
          </div>
        </form>
      </section>
    </div>
  `;
}

function bindCreatePlanEvents() {
  document.getElementById('cp-reset-btn')?.addEventListener('click', () => {
    ui.planDraft = null;
    renderView();
    showToast('保存済みの予定データを読み込みました', 'info');
  });

  document.querySelectorAll('.cp-preset-btn').forEach(b => b.addEventListener('click', () => {
    const draft = syncPlanDraftFromDOM();
    draft.practice_start = b.dataset.cpPresetS;
    draft.practice_end = b.dataset.cpPresetE;
    renderView();
  }));

  document.getElementById('cp-start')?.addEventListener('change', () => { syncPlanDraftFromDOM(); renderView(); });
  document.getElementById('cp-end')?.addEventListener('change', () => { syncPlanDraftFromDOM(); renderView(); });

  document.querySelectorAll('.cp-slot-start, .cp-slot-end, .cp-slot-type').forEach(el => {
    el.addEventListener('change', () => {
      syncPlanDraftFromDOM();
      renderView();
    });
  });

  document.querySelectorAll('.cp-issue-chip').forEach(b => b.addEventListener('click', () => {
    const draft = syncPlanDraftFromDOM();
    const txt = b.dataset.cpIssue || '';
    draft.goal = draft.goal ? `${draft.goal} ／ ${txt}` : txt;
    renderView();
  }));

  document.getElementById('cp-add-slot-btn')?.addEventListener('click', () => {
    const draft = syncPlanDraftFromDOM();
    const last = draft.timetable[draft.timetable.length - 1];
    const startTime = last?.endTime || draft.practice_start || '15:20';
    const nextEndMin = Math.min(timeToMin(draft.practice_end || '17:00') || (17 * 60), timeToMin(startTime) + 30);
    const endTime = nextEndMin > timeToMin(startTime) ? minToTime(nextEndMin) : minToTime(timeToMin(startTime) + 20);
    draft.timetable.push({
      id: genId('tt'),
      startTime,
      endTime,
      typeId: 'all',
      songId: getActiveSongs()[0]?.id || '',
      detail: ''
    });
    renderView();
  });

  document.querySelectorAll('.cp-up-btn').forEach(b => b.addEventListener('click', () => {
    const draft = syncPlanDraftFromDOM();
    const idx = Number(b.dataset.cpUp);
    if (idx > 0) {
      [draft.timetable[idx - 1], draft.timetable[idx]] = [draft.timetable[idx], draft.timetable[idx - 1]];
      renderView();
    }
  }));

  document.querySelectorAll('.cp-down-btn').forEach(b => b.addEventListener('click', () => {
    const draft = syncPlanDraftFromDOM();
    const idx = Number(b.dataset.cpDown);
    if (idx >= 0 && idx < draft.timetable.length - 1) {
      [draft.timetable[idx], draft.timetable[idx + 1]] = [draft.timetable[idx + 1], draft.timetable[idx]];
      renderView();
    }
  }));

  document.querySelectorAll('.cp-del-btn').forEach(b => b.addEventListener('click', () => {
    const draft = syncPlanDraftFromDOM();
    draft.timetable.splice(Number(b.dataset.cpDel), 1);
    renderView();
  }));

  let saveMode = 'draft';
  document.querySelectorAll('.cp-sub-btn').forEach(b => b.addEventListener('click', () => {
    saveMode = b.dataset.cpmode || 'draft';
  }));

  document.getElementById('cplan-form')?.addEventListener('submit', async e => {
    e.preventDefault();
    if (!sb) return;
    const today = getTodayISO();
    const draft = syncPlanDraftFromDOM();
    const existing = db.dailyPlans[today] || getTodayPlan();

    const timetable = draft.timetable.map(s => {
      const title = buildSlotDisplayTitle(s.typeId, s.songId);
      return {
        id: s.id || genId('tt'),
        startTime: s.startTime,
        endTime: s.endTime,
        typeId: s.typeId,
        songId: ['exercise', 'meeting'].includes(s.typeId) ? '' : (s.songId || ''),
        time: `${s.startTime}-${s.endTime}`,
        title,
        detail: s.detail || ''
      };
    });

    const exSlots = timetable.filter(s => s.typeId === 'exercise');
    const partSlots = timetable.filter(s => s.typeId === 'part');

    const row = {
      ...existing,
      date: today,
      status: saveMode,
      updated_by: profile?.nickname || '学指揮',
      practice_start: draft.practice_start,
      practice_end: draft.practice_end,
      goal: draft.goal.trim(),
      source_note: draft.source_note.trim(),
      timetable,
      has_exercise_slot: exSlots.length > 0,
      exercise_time_range: exSlots.map(s => `${s.startTime}〜${s.endTime}`).join(' / '),
      exercise_slot_note: exSlots.map(s => `${s.time} ${s.title}${s.detail ? `（${s.detail}）` : ''}`).join(' ／ '),
      has_part_practice: partSlots.length > 0,
      part_practice_time_range: partSlots.map(s => `${s.startTime}〜${s.endTime}`).join(' / '),
      part_practice_note: partSlots.map(s => `${s.time} ${s.title}${s.detail ? `（${s.detail}）` : ''}`).join(' ／ '),
      updated_at: new Date().toISOString()
    };

    const { error } = await sb.from('daily_plans').upsert(row);
    if (error) { showToast(error.message, 'error'); return; }
    db.dailyPlans[today] = row;
    ui.planDraft = null;
    renderView();
    showToast(saveMode === 'approved' ? '✅ 今日の予定を公開しました！' : (saveMode === 'pending' ? '📨 顧問へ予定を申請しました！' : '💾 下書きを保存しました'), 'success');
  });
}

// ----------------------------------------------------------------------------
// 3. 画面③：🤸 今日の発声を作る（発声・体操担当・顧問・ページ内ライブラリ直結）
// ----------------------------------------------------------------------------

function syncExerciseFormToState() {
  const cards = document.querySelectorAll('.cex-card');
  if (!cards.length) return;
  const catalog = db.catalog.length ? db.catalog : DEFAULT_CATALOG;
  const items = Array.from(cards).map(card => {
    const minNum = parseInt(card.querySelector('.cex-min')?.value || '5', 10);
    const menuId = card.querySelector('.cex-menu')?.value || '';
    const point = card.querySelector('.cex-point')?.value.trim() || '';
    if (menuId.startsWith('__custom__:')) {
      return { id: genId('exi'), minNum, min: `${minNum}分`, menuId: '', name: menuId.replace('__custom__:', ''), point };
    }
    const cat = catalog.find(c => c.id === menuId);
    return { id: genId('exi'), minNum, min: `${minNum}分`, menuId, name: cat?.label || '発声・体操', point };
  });
  const ex = getTodayExercise();
  ex.items = items;
  db.exercises[getTodayISO()] = ex;
}

function renderCreateExerciseView() {
  const dp = getTodayPlan();
  const ex = getTodayExercise();
  const catalog = db.catalog.length ? db.catalog : DEFAULT_CATALOG;
  const items = (Array.isArray(ex.items) && ex.items.length)
    ? ex.items
    : [{ id: genId('exi'), minNum: 5, menuId: catalog[0]?.id || 'ex_stretch', name: catalog[0]?.label || '', point: '' }];
  const subTab = ui.createExerciseSubTab || 'edit';
  const totalMin = items.reduce((sum, it) => sum + parseMin(it.minNum || it.min), 0);
  const slotMin = parseSlotDuration(dp.exercise_time_range);
  const libCount = (db.voiceLibrary || []).length;

  return `
    <div class="space-y-3.5 animate-fade">
      <!-- 時間枠＆合計時間サマリー -->
      <section class="p-4 rounded-3xl bg-gradient-to-br from-emerald-600 to-teal-700 text-white shadow-md flex items-center justify-between gap-2 flex-wrap">
        <div>
          <p class="text-[10px] font-bold text-emerald-100">本日の体操・発声時間枠</p>
          <p class="text-lg font-extrabold mt-0.5">🕒 ${esc(dp.exercise_time_range || '時間枠未指定')}</p>
        </div>
        <div class="px-3 py-1.5 rounded-2xl bg-white/15 text-right">
          <p class="text-[10px] font-bold text-emerald-100">作成中メニュー合計</p>
          <p class="text-sm font-extrabold">
            ${items.length}種目・${totalMin}分${slotMin ? ` <span class="text-[10px] ${totalMin > slotMin ? 'text-amber-300' : 'text-emerald-100'}">/ 枠${slotMin}分</span>` : ''}
          </p>
        </div>
      </section>

      <!-- ページ内切替タブ（メニュー作成 ⇔ 参考資料ライブラリ） -->
      <div class="grid grid-cols-2 gap-1.5 bg-white p-1.5 rounded-2xl border border-slate-200 shadow-sm sticky top-14 z-20">
        <button type="button" data-cex-sub="edit"
          class="cex-subtab-btn py-2 px-2 rounded-xl text-xs font-extrabold transition ${subTab === 'edit' ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-50'}">
          🤸 メニュー作成 (${items.length}種目・${totalMin}分)
        </button>
        <button type="button" data-cex-sub="library"
          class="cex-subtab-btn py-2 px-2 rounded-xl text-xs font-extrabold transition ${subTab === 'library' ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-50'}">
          📚 参考資料ライブラリ (${libCount})
        </button>
      </div>

      ${subTab === 'library' ? `
        ${typeof renderLibraryView === 'function'
          ? renderLibraryView({ embedded: true })
          : '<div class="p-6 rounded-3xl bg-white border border-slate-200 text-center text-xs text-slate-400">ライブラリモジュール（js/library.js）を読み込み中です…</div>'}
      ` : `
        <section class="bg-white rounded-3xl border border-slate-200 p-4 space-y-3 shadow-sm">
          <div class="flex items-center justify-between gap-2 flex-wrap">
            <div class="flex items-center gap-1.5">
              <h2 class="text-sm font-extrabold text-slate-900">🤸 今日の発声メニュー</h2>
              ${statusBadge(ex.status)}
            </div>
            <div class="flex items-center gap-1.5 flex-wrap">
              <button type="button" id="ai-ex-btn" class="px-2.5 py-1 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] font-extrabold">✨ AI提案</button>
              <button type="button" id="open-cat-btn" class="px-2.5 py-1 rounded-xl bg-slate-100 text-slate-700 text-[10px] font-extrabold">⚙️ 種目編集</button>
            </div>
          </div>

          <form id="cex-form" class="space-y-3">
            <div id="cex-items-wrap" class="space-y-2">
              ${items.map((it, idx) => {
                const inCatalog = catalog.some(c => c.id === it.menuId || c.label === it.name);
                return `
                  <div class="cex-card p-3 rounded-2xl bg-emerald-50/60 border border-emerald-200 space-y-2">
                    <div class="flex items-center justify-between">
                      <span class="text-[10px] font-extrabold text-emerald-900">種目 #${idx + 1}</span>
                      ${items.length > 1 ? `<button type="button" data-cex-del="${idx}" class="cex-del-btn text-[10px] font-extrabold text-rose-600">削除</button>` : ''}
                    </div>
                    <div class="grid grid-cols-[88px_1fr] gap-1.5">
                      <select class="cex-min px-2 py-2 rounded-xl bg-white border border-emerald-200 text-xs font-extrabold">${buildMinuteOptions(parseMin(it.minNum || it.min))}</select>
                      <select class="cex-menu px-2 py-2 rounded-xl bg-white border border-emerald-200 text-xs font-extrabold">
                        ${(!inCatalog && it.name) ? `<option value="__custom__:${esc(it.name)}" selected>📚 ${esc(it.name)}</option>` : ''}
                        ${catalog.map(c => `<option value="${esc(c.id)}" ${it.menuId === c.id || it.name === c.label ? 'selected' : ''}>${esc(c.label)}</option>`).join('')}
                      </select>
                    </div>
                    <input type="text" class="cex-point w-full px-2.5 py-1.5 rounded-xl bg-white border border-slate-200 text-xs" value="${esc(it.point || '')}" placeholder="意識するポイント（任意）">
                  </div>
                `;
              }).join('')}
            </div>

            <div class="grid grid-cols-2 gap-1.5">
              <button type="button" id="cex-add-btn" class="py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-extrabold">＋ 種目を追加</button>
              <button type="button" data-cex-sub="library" class="cex-subtab-btn py-2 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-800 text-xs font-extrabold">📚 資料から選ぶ</button>
            </div>

            <div class="grid grid-cols-2 gap-2">
              <button type="submit" data-cexmode="draft" class="cex-sub-btn py-3 rounded-2xl bg-slate-100 text-slate-800 text-xs font-extrabold">💾 下書き</button>
              <button type="submit" data-cexmode="${isAdvisor() ? 'approved' : 'pending'}" class="cex-sub-btn py-3 rounded-2xl bg-emerald-600 text-white text-xs font-extrabold shadow-md">
                ${isAdvisor() ? '✅ 承認・公開' : '📨 顧問へ申請'}
              </button>
            </div>
          </form>
        </section>
      `}
    </div>
  `;
}

function openExerciseCatalogModal() {
  const catalog = [...(db.catalog.length ? db.catalog : DEFAULT_CATALOG)];
  openModal(`
    <div class="space-y-3">
      <div class="flex items-center justify-between">
        <h2 class="text-sm font-extrabold text-slate-900">⚙️ 発声・体操 種目リスト編集</h2>
        <button type="button" data-close-modal="1" class="w-8 h-8 rounded-full bg-slate-100 font-bold">×</button>
      </div>
      <div class="flex gap-1.5">
        <input id="cat-new-label" type="text" placeholder="新しい種目名（例：🦄 ユニコーン）" class="flex-1 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold">
        <button type="button" id="cat-add-btn" class="px-3 py-2 rounded-xl bg-emerald-600 text-white text-xs font-extrabold shrink-0">＋追加</button>
      </div>
      <div id="cat-list-wrap" class="space-y-1.5 max-h-60 overflow-y-auto"></div>
    </div>
  `, root => {
    const wrap = root.querySelector('#cat-list-wrap');
    const drawList = () => {
      wrap.innerHTML = catalog.map((c, idx) => `
        <div class="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2">
          <span class="text-xs font-bold text-slate-800 truncate">${idx + 1}. ${esc(c.label)}</span>
          <button type="button" data-cat-del="${esc(c.id)}" class="cat-del-btn px-2 py-1 rounded-lg bg-rose-50 text-rose-600 text-[10px] font-extrabold shrink-0">削除</button>
        </div>
      `).join('');
      wrap.querySelectorAll('.cat-del-btn').forEach(b => b.addEventListener('click', async () => {
        if (!sb) return;
        const id = b.dataset.catDel;
        const { error } = await sb.from('exercise_catalog').delete().eq('id', id);
        if (error) { showToast(error.message, 'error'); return; }
        const idx = catalog.findIndex(x => x.id === id);
        if (idx >= 0) catalog.splice(idx, 1);
        db.catalog = [...catalog];
        drawList();
        renderView();
        showToast('種目を削除しました', 'info');
      }));
    };
    drawList();

    root.querySelector('#cat-add-btn').addEventListener('click', async () => {
      if (!sb) return;
      const inp = root.querySelector('#cat-new-label');
      const label = inp.value.trim();
      if (!label) return;
      const row = { id: genId('excat'), label, default_min: 5, sort_order: catalog.length + 1 };
      const { error } = await sb.from('exercise_catalog').insert(row);
      if (error) { showToast(error.message, 'error'); return; }
      catalog.push(row);
      db.catalog = [...catalog];
      inp.value = '';
      drawList();
      renderView();
      showToast(`「${label}」を追加しました`, 'success');
    });
  });
}

function bindCreateExerciseEvents() {
  document.querySelectorAll('.cex-subtab-btn').forEach(b => b.addEventListener('click', () => {
    if (ui.createExerciseSubTab !== 'library') syncExerciseFormToState();
    ui.createExerciseSubTab = b.dataset.cexSub || 'edit';
    renderView();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }));

  if (ui.createExerciseSubTab === 'library') {
    if (typeof bindLibraryEvents === 'function') bindLibraryEvents();
    return;
  }

  document.getElementById('open-cat-btn')?.addEventListener('click', () => {
    syncExerciseFormToState();
    openExerciseCatalogModal();
  });

  document.querySelectorAll('.cex-min').forEach(sel => sel.addEventListener('change', () => {
    syncExerciseFormToState();
    renderView();
  }));

  document.getElementById('ai-ex-btn')?.addEventListener('click', () => {
    const dp = getTodayPlan();
    const targetMin = parseSlotDuration(dp.exercise_time_range) || 30;
    const catalog = db.catalog.length ? db.catalog : DEFAULT_CATALOG;
    const picks = catalog.slice(0, 4);
    let remain = targetMin;
    const items = picks.map((c, idx) => {
      const m = idx === picks.length - 1 ? Math.max(5, remain) : Math.min(c.default_min || 5, Math.max(5, remain - 5));
      remain = Math.max(5, remain - m);
      return { id: genId('exi'), minNum: m, min: `${m}分`, menuId: c.id, name: c.label, point: '深いブレスと共鳴位置を意識する' };
    });
    const ex = getTodayExercise();
    ex.items = items;
    db.exercises[getTodayISO()] = ex;
    renderView();
    showToast(`✨ ${targetMin}分枠に合わせたおすすめメニューを提案しました`, 'success');
  });

  document.getElementById('cex-add-btn')?.addEventListener('click', () => {
    syncExerciseFormToState();
    const ex = getTodayExercise();
    const catalog = db.catalog.length ? db.catalog : DEFAULT_CATALOG;
    const first = catalog[0] || { id: 'ex_stretch', label: '🧘 動的ストレッチ' };
    ex.items = [...(ex.items || []), { id: genId('exi'), minNum: 5, menuId: first.id, name: first.label, point: '' }];
    db.exercises[getTodayISO()] = ex;
    renderView();
  });

  document.querySelectorAll('.cex-del-btn').forEach(b => b.addEventListener('click', () => {
    syncExerciseFormToState();
    const ex = getTodayExercise();
    if (Array.isArray(ex.items)) {
      ex.items.splice(Number(b.dataset.cexDel), 1);
    }
    renderView();
  }));

  let cexMode = 'draft';
  document.querySelectorAll('.cex-sub-btn').forEach(b => b.addEventListener('click', () => { cexMode = b.dataset.cexmode || 'draft'; }));

  document.getElementById('cex-form')?.addEventListener('submit', async e => {
    e.preventDefault();
    if (!sb) return;
    const today = getTodayISO();
    const catalog = db.catalog.length ? db.catalog : DEFAULT_CATALOG;
    const items = Array.from(document.querySelectorAll('.cex-card')).map(card => {
      const minNum = parseInt(card.querySelector('.cex-min').value || '5', 10);
      const menuId = card.querySelector('.cex-menu').value;
      const point = card.querySelector('.cex-point').value.trim();
      if (menuId.startsWith('__custom__:')) {
        return { id: genId('exi'), minNum, min: `${minNum}分`, menuId: '', name: menuId.replace('__custom__:', ''), point };
      }
      const cat = catalog.find(c => c.id === menuId);
      return { id: genId('exi'), minNum, min: `${minNum}分`, menuId, name: cat?.label || '発声・体操', point };
    });
    const row = {
      date: today,
      status: cexMode,
      updated_by: profile?.nickname || '発声担当',
      items,
      updated_at: new Date().toISOString()
    };
    const { error } = await sb.from('exercises').upsert(row);
    if (error) { showToast(error.message, 'error'); return; }
    db.exercises[today] = row;
    renderView();
    showToast('✅ 発声・体操メニューを保存しました！', 'success');
  });
}

// ----------------------------------------------------------------------------
// 4. 画面④：🎵 パート練習を作る（パーリー・学指揮・顧問）
// ----------------------------------------------------------------------------

function renderCreatePartView() {
  const dp = getTodayPlan();
  const targetPt = ui.createPartTarget || (PARTS.includes(profile?.part) ? profile.part : 'ソプラノ');
  ui.createPartTarget = targetPt;
  const curText = (dp.part_plans && dp.part_plans[targetPt]) || '';
  const partIssues = (db.memos || [])
    .filter(m => m.kind !== 'exercise' && m.status !== 'cleared' && m.target_part === targetPt)
    .slice(0, 5);

  return `
    <div class="space-y-3.5 animate-fade">
      <section class="p-4 rounded-3xl bg-gradient-to-br from-violet-600 to-indigo-700 text-white shadow-md">
        <p class="text-[10px] font-bold text-violet-100">本日のパート練習時間枠</p>
        <p class="text-xl font-extrabold mt-0.5">🕒 ${esc(dp.part_practice_time_range || '時間枠未指定')}</p>
        ${dp.part_practice_note ? `<p class="text-[11px] text-violet-100 mt-1">${esc(dp.part_practice_note)}</p>` : ''}
      </section>

      <section class="bg-white rounded-3xl border border-slate-200 p-4 space-y-3 shadow-sm">
        <h2 class="text-sm font-extrabold text-slate-900">🎵 パート練習メニューを作る</h2>
        <div class="grid grid-cols-4 gap-1.5">
          ${PARTS.map(pt => {
            const hasSaved = Boolean((dp.part_plans && dp.part_plans[pt] || '').trim());
            return `
              <button type="button" data-cpart-pt="${pt}"
                class="cpart-pt-btn py-2 rounded-xl text-xs font-extrabold border ${pt === targetPt ? 'bg-violet-600 text-white border-violet-600 shadow-sm' : 'bg-slate-50 text-slate-700 border-slate-200'}">
                ${pt}${hasSaved ? ' ✓' : ''}
              </button>
            `;
          }).join('')}
        </div>

        ${partIssues.length ? `
          <div class="p-2.5 rounded-2xl bg-violet-50/60 border border-violet-200 space-y-1.5">
            <p class="text-[10px] font-extrabold text-violet-950">💡 ${esc(targetPt)}の未解決つぶやき（タップで引用）</p>
            <div class="flex flex-wrap gap-1">
              ${partIssues.map(m => {
                const st = (db.songs || []).find(s => s.id === m.song_id)?.title || '';
                const line = `・${st ? `[${st} ${parseMeasureInfo(m.section).badge}] ` : ''}${m.summary || m.raw_text}`;
                return `<button type="button" data-cpart-quote="${esc(line)}" class="cpart-quote-btn px-2 py-1 rounded-lg bg-white hover:bg-violet-100 border border-violet-200 text-[10px] font-bold text-slate-700 truncate max-w-full">＋ ${esc(line.slice(1, 28))}</button>`;
              }).join('')}
            </div>
          </div>
        ` : ''}

        <form id="cpart-form" class="space-y-3">
          <textarea id="cpart-text" rows="5" placeholder="${esc(targetPt)}の今日のパート練習メニューを入力..."
            class="w-full p-3 rounded-2xl bg-slate-50 border border-slate-200 text-xs leading-relaxed">${esc(curText)}</textarea>
          <button type="submit" class="w-full py-3 rounded-2xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-extrabold shadow-md">✅ ${esc(targetPt)}のパート練習を保存する</button>
        </form>
      </section>
    </div>
  `;
}

function bindCreatePartEvents() {
  document.querySelectorAll('.cpart-pt-btn').forEach(b => b.addEventListener('click', () => {
    ui.createPartTarget = b.dataset.cpartPt;
    renderView();
  }));

  document.querySelectorAll('.cpart-quote-btn').forEach(b => b.addEventListener('click', () => {
    const area = document.getElementById('cpart-text');
    if (!area) return;
    const q = b.dataset.cpartQuote || '';
    area.value = area.value.trim() ? `${area.value.trim()}\n${q}` : q;
    area.focus();
  }));

  document.getElementById('cpart-form')?.addEventListener('submit', async e => {
    e.preventDefault();
    if (!sb) return;
    const today = getTodayISO();
    const targetPt = ui.createPartTarget || 'ソプラノ';
    const txt = document.getElementById('cpart-text')?.value.trim() || '';
    const existing = db.dailyPlans[today] || getTodayPlan();
    const nextPartPlans = { ...(existing.part_plans || {}), [targetPt]: txt };
    const row = { ...existing, date: today, part_plans: nextPartPlans, updated_at: new Date().toISOString() };
    const { error } = await sb.from('daily_plans').upsert(row);
    if (error) { showToast(error.message, 'error'); return; }
    db.dailyPlans[today] = row;
    renderView();
    showToast(`✅ ${targetPt}のパート練習を保存しました！`, 'success');
  });
}

// ----------------------------------------------------------------------------
// 5. 画面レジストリへ登録
// ----------------------------------------------------------------------------
window.ChoirViews.today = {
  title: '🏠 今日の練習計画',
  render: renderTodayView,
  bind: bindTodayEvents
};

window.ChoirViews.createPlan = {
  title: '📝 今日の予定を作る',
  render: renderCreatePlanView,
  bind: bindCreatePlanEvents
};

window.ChoirViews.createExercise = {
  title: '🤸 今日の発声を作る',
  render: renderCreateExerciseView,
  bind: bindCreateExerciseEvents
};

window.ChoirViews.createPart = {
  title: '🎵 パート練習を作る',
  render: renderCreatePartView,
  bind: bindCreatePartEvents
};
// --- End of today_plans.js ---

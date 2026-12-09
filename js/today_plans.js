// ============================================================================
// ChoirLog 機能モジュール④：今日の練習計画 / 予定作成 / 発声作成 / パート練作成
// 配置先：js/today_plans.js
// ============================================================================

window.ChoirViews = window.ChoirViews || {};

// ----------------------------------------------------------------------------
// 1. 画面①：🏠 今日の練習計画（全部員向け閲覧メイン）
// ----------------------------------------------------------------------------

function renderTodayView() {
  const dp = getTodayPlan();
  const ex = getTodayExercise();
  const nextEv = getNextEvent();
  const nextEvSongs = nextEv ? getEventSongs(nextEv) : [];
  const cd = nextEv ? countdownBadge(daysUntil(nextEv.date)) : null;
  const durText = (dp.practice_start && dp.practice_end) ? formatDur(dp.practice_start, dp.practice_end) : '';
  const exFeedbacks = (db.memos || []).filter(m => m.kind === 'exercise' || m.scope === 'exercise').slice(0, 8);
  const myMainPart = profile?.part || 'ソプラノ';
  const otherParts = PARTS.filter(pt => pt !== myMainPart);
  const absenceCardHtml = typeof renderDateAbsenceSummaryCard === 'function'
    ? renderDateAbsenceSummaryCard(getTodayISO(), '🗓️ 今日の欠席・遅刻・早退', true)
    : '';

  return `
    <div class="space-y-3.5 animate-fade">
      <div class="grid grid-cols-2 gap-1.5 bg-white p-1.5 rounded-2xl border border-slate-200 shadow-sm">
        <button type="button" data-today-sub="plan" class="today-sub-btn py-2 px-2 rounded-xl text-xs font-extrabold transition ${ui.todaySubTab === 'plan' ? 'bg-navy-900 text-white shadow-sm' : 'text-slate-600'}">📋 今日の練習メニュー</button>
        <button type="button" data-today-sub="exercise" class="today-sub-btn py-2 px-2 rounded-xl text-xs font-extrabold transition ${ui.todaySubTab === 'exercise' ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-600'}">🤸 今日の発声・体操</button>
      </div>

      ${ui.todaySubTab === 'exercise' ? `
        <section class="bg-white rounded-3xl border border-slate-200 p-4 space-y-3 shadow-sm">
          <div class="flex items-center justify-between gap-2 flex-wrap">
            <div class="flex items-center gap-1.5 flex-wrap">
              ${statusBadge(ex.status)}
              ${dp.has_exercise_slot && dp.exercise_time_range ? `<span class="px-2 py-0.5 rounded-lg bg-navy-900 text-white text-[10px] font-extrabold">🕒 ${esc(dp.exercise_time_range)}</span>` : ''}
            </div>
            ${ex.updated_by ? `<span class="text-[10px] text-slate-400">担当：${esc(ex.updated_by)}</span>` : ''}
          </div>
          <div class="space-y-2">
            ${(ex.items && ex.items.length) ? ex.items.map((it, idx) => `
              <div class="p-3 rounded-2xl bg-emerald-50/60 border border-emerald-200/80 flex items-start gap-2.5">
                <span class="px-2 py-1 rounded-xl bg-emerald-700 text-white text-[10px] font-extrabold shrink-0">${esc(it.min || `${it.minNum || 5}分`)}</span>
                <div class="min-w-0 flex-1">
                  <p class="text-xs font-extrabold text-slate-900">${idx + 1}. ${esc(it.name)}</p>
                  ${it.point ? `<p class="text-[11px] text-slate-600 mt-0.5">${esc(it.point)}</p>` : ''}
                </div>
              </div>
            `).join('') : '<p class="text-center text-xs text-slate-400 py-5">今日の発声メニューは未登録です</p>'}
          </div>
          <button type="button" data-jump-tab="library" class="jump-tab-btn w-full py-2.5 rounded-2xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-900 text-xs font-extrabold transition">
            📚 参考動画・資料ライブラリを見る（${(db.voiceLibrary || []).length}件）
          </button>
        </section>

        <section class="bg-white rounded-3xl border border-slate-200 p-4 space-y-2.5 shadow-sm">
          <div class="flex items-center justify-between">
            <h3 class="text-xs font-extrabold text-slate-900">💬 発声・体操の感想（${exFeedbacks.length}件）</h3>
            <button type="button" data-jump-tab="record" class="jump-tab-btn px-2.5 py-1 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] font-extrabold">✏️ 感想を送る</button>
          </div>
          <div class="space-y-2">
            ${exFeedbacks.length ? exFeedbacks.map(fb => `
              <div class="p-3 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1">
                <div class="flex justify-between text-[10px]"><span class="font-extrabold text-slate-800">${esc(fb.author_name)}</span><span class="text-slate-400">${esc(fb.time_label || '')}</span></div>
                <p class="text-xs text-slate-700">${esc(fb.summary || fb.raw_text)}</p>
              </div>
            `).join('') : '<p class="text-center text-xs text-slate-400 py-4">まだ感想は届いていません</p>'}
          </div>
        </section>
      ` : `
        ${nextEv ? `
          <section class="p-4 rounded-3xl bg-gradient-to-br from-navy-900 via-navy-800 to-indigo-950 text-white shadow-md space-y-2.5">
            <div class="flex items-start justify-between gap-2">
              <div class="min-w-0">
                <p class="text-[10px] font-bold text-indigo-300">🎤 次の本番（${formatShortDate(nextEv.date)}）</p>
                <h2 class="text-base font-extrabold truncate mt-0.5">${esc(nextEv.name)}</h2>
              </div>
              <div class="flex flex-col items-end gap-1 shrink-0">
                <span class="px-2.5 py-1 rounded-xl text-[11px] font-extrabold ${cd.cls}">${cd.text}</span>
                <button type="button" data-jump-tab="events" class="jump-tab-btn text-[10px] font-bold text-indigo-200 hover:text-white underline">本番一覧を見る ›</button>
              </div>
            </div>
            ${nextEvSongs.length ? `
              <div class="flex flex-wrap gap-1.5 pt-0.5">
                ${nextEvSongs.map(s => `
                  <button type="button" data-open-song="${esc(s.id)}" class="open-song-btn px-2.5 py-1 rounded-xl bg-white/15 hover:bg-white/25 text-white text-[11px] font-extrabold transition">🎼 ${esc(s.title)}</button>
                `).join('')}
              </div>
            ` : ''}
          </section>
        ` : ''}

        ${absenceCardHtml}

        <section class="bg-white rounded-3xl border border-slate-200 p-4 space-y-3 shadow-sm">
          <div class="flex items-center justify-between gap-2 flex-wrap">
            <div class="flex items-center gap-1.5 flex-wrap">
              <h2 class="text-xs font-extrabold text-slate-900">📋 今日の練習メニュー</h2>
              ${statusBadge(dp.status)}
            </div>
            ${dp.updated_by ? `<span class="text-[10px] text-slate-400">作成：${esc(dp.updated_by)}</span>` : ''}
          </div>

          <div class="p-3.5 rounded-2xl bg-indigo-50/70 border border-indigo-100 space-y-1.5">
            <div class="flex items-center justify-between gap-2 flex-wrap">
              <span class="text-[10px] font-extrabold text-indigo-700">🎯 今日のゴール</span>
              ${(dp.practice_start && dp.practice_end) ? `<span class="px-2.5 py-0.5 rounded-lg bg-navy-900 text-white text-[10px] font-extrabold">🕒 ${esc(dp.practice_start)}〜${esc(dp.practice_end)}（${esc(durText)}）</span>` : ''}
            </div>
            <p class="text-xs font-extrabold text-slate-900 leading-relaxed">${esc(dp.goal || '本日のゴールは未設定です')}</p>
            ${dp.source_note ? `<p class="text-[10px] font-bold text-indigo-600">⏳ ${esc(dp.source_note)}</p>` : ''}
          </div>

          <div class="space-y-2">
            ${(dp.timetable && dp.timetable.length) ? dp.timetable.map(slot => {
              const isEx = slot.typeId === 'exercise' || /体操|発声/.test(slot.title || '');
              const isPart = slot.typeId === 'part' || /パート/.test(slot.title || '');
              const badgeCls = isEx ? 'bg-emerald-700' : (isPart ? 'bg-violet-700' : 'bg-navy-900');
              const rowCls = isEx ? 'bg-emerald-50/50 border-emerald-200/80' : (isPart ? 'bg-violet-50/50 border-violet-200/80' : 'bg-slate-50 border-slate-200/80');
              return `
                <div class="p-3 rounded-2xl border ${rowCls} flex items-start gap-2.5">
                  <span class="px-2 py-1 rounded-xl ${badgeCls} text-white text-[10px] font-extrabold shrink-0">${esc(slot.time || `${slot.startTime || ''}-${slot.endTime || ''}`)}</span>
                  <div class="min-w-0 flex-1">
                    <p class="text-xs font-extrabold text-slate-900">${esc(slot.title)}</p>
                    ${slot.detail ? `<p class="text-[11px] text-slate-600 mt-0.5">${esc(slot.detail)}</p>` : ''}
                  </div>
                </div>
              `;
            }).join('') : '<p class="text-center text-xs text-slate-400 py-4">タイムテーブルはまだ公開されていません</p>'}
          </div>
        </section>

        <section class="bg-white rounded-3xl border border-slate-200 p-4 space-y-2.5 shadow-sm">
          <div class="flex items-center justify-between">
            <h3 class="text-xs font-extrabold text-violet-950">🎵 今日のパート練習メニュー</h3>
            ${dp.part_practice_time_range ? `<span class="text-[10px] font-bold text-violet-700">🕒 ${esc(dp.part_practice_time_range)}</span>` : ''}
          </div>
          <div class="p-3 rounded-2xl bg-violet-50 border border-violet-300 space-y-1">
            <p class="text-xs font-extrabold text-violet-950">★ ${esc(myMainPart)}（あなたのパート）</p>
            <p class="text-xs text-slate-800 leading-relaxed">${esc((dp.part_plans && dp.part_plans[myMainPart]) || 'まだパート練習メニューは登録されていません')}</p>
          </div>
          <button type="button" id="toggle-other-parts-btn" class="w-full py-2 px-3 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 flex items-center justify-between text-[11px] font-extrabold text-slate-600">
            <span>👀 他パートの練習内容（${otherParts.join('・')}）</span>
            <span>${ui.otherPartsOpen ? '▲ 閉じる' : '▼ 開く'}</span>
          </button>
          ${ui.otherPartsOpen ? `
            <div class="space-y-1.5 pt-1">
              ${otherParts.map(pt => `
                <div class="p-2.5 rounded-2xl bg-slate-50 border border-slate-200">
                  <p class="text-[11px] font-extrabold text-slate-800">${esc(pt)}</p>
                  <p class="text-xs text-slate-600 mt-0.5">${esc((dp.part_plans && dp.part_plans[pt]) || '未登録')}</p>
                </div>
              `).join('')}
            </div>
          ` : ''}
        </section>
      `}
    </div>
  `;
}

function bindTodayEvents() {
  document.querySelectorAll('.today-sub-btn').forEach(btn => btn.addEventListener('click', () => {
    ui.todaySubTab = btn.dataset.todaySub;
    renderView();
  }));
  document.getElementById('toggle-other-parts-btn')?.addEventListener('click', () => {
    ui.otherPartsOpen = !ui.otherPartsOpen;
    renderView();
  });
  document.querySelectorAll('.open-song-btn').forEach(btn => btn.addEventListener('click', () => {
    ui.selectedSongId = btn.dataset.openSong;
    ui.tab = 'songs';
    renderView();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }));
}

// ----------------------------------------------------------------------------
// 2. 画面②：📝 今日の予定を作る（学指揮・顧問）
// ----------------------------------------------------------------------------

function renderCreatePlanView() {
  const dp = getTodayPlan();
  const activeSongs = getActiveSongs();
  const slots = (Array.isArray(dp.timetable) && dp.timetable.length)
    ? dp.timetable
    : [{ id: genId('tt'), startTime: '15:20', endTime: '15:50', typeId: 'exercise', songId: '', detail: '' }];
  const absenceCardHtml = typeof renderDateAbsenceSummaryCard === 'function'
    ? renderDateAbsenceSummaryCard(getTodayISO(), '🗓️ 今日の欠席・遅刻予定（メンバー確認）', true)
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
          <button type="button" id="ai-plan-btn" class="px-2.5 py-1 rounded-xl bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-800 text-[10px] font-extrabold">✨ AI推奨プラン</button>
        </div>

        <form id="cplan-form" class="space-y-3">
          <div class="p-3 rounded-2xl bg-indigo-50/70 border border-indigo-200 space-y-2">
            <div class="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
              <select id="cp-start" class="w-full px-3 py-2 rounded-xl bg-white border border-indigo-200 text-xs font-extrabold">${buildTimeOptions(dp.practice_start || '15:20')}</select>
              <span class="text-xs font-extrabold text-indigo-500">〜</span>
              <select id="cp-end" class="w-full px-3 py-2 rounded-xl bg-white border border-indigo-200 text-xs font-extrabold">${buildTimeOptions(dp.practice_end || '17:00')}</select>
            </div>
            <div class="flex flex-wrap gap-1">
              ${PRACTICE_TIME_PRESETS.map(pr => `<button type="button" data-cps="${pr.start}" data-cpe="${pr.end}" class="cp-preset-btn px-2 py-1 rounded-lg bg-white border border-indigo-200 text-indigo-800 text-[10px] font-extrabold">${esc(pr.label)}</button>`).join('')}
            </div>
          </div>

          <div>
            <label for="cp-goal" class="block text-[10px] font-extrabold text-slate-600 mb-1">🎯 今日のゴール</label>
            <textarea id="cp-goal" rows="2" required class="w-full p-2.5 rounded-2xl bg-slate-50 border border-slate-200 text-xs font-bold">${esc(dp.goal || '')}</textarea>
          </div>

          <div class="space-y-2">
            <div class="flex items-center justify-between">
              <span class="text-xs font-extrabold text-slate-800">📋 タイムテーブル</span>
              <button type="button" id="cp-add-slot" class="px-2.5 py-1 rounded-xl bg-navy-900 text-white text-[10px] font-extrabold">＋ 枠を追加</button>
            </div>
            <div id="cp-slots-wrap" class="space-y-2">
              ${slots.map((s, idx) => `
                <div class="cp-slot-card p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                  <div class="flex items-center justify-between">
                    <span class="text-[10px] font-extrabold text-slate-500">枠 #${idx + 1}</span>
                    ${slots.length > 1 ? `<button type="button" data-cp-del="${idx}" class="cp-del-btn text-[10px] font-extrabold text-rose-600">削除</button>` : ''}
                  </div>
                  <div class="grid grid-cols-[1fr_auto_1fr] items-center gap-1.5">
                    <select class="cp-s-start px-2 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-extrabold">${buildTimeOptions(s.startTime || '15:20')}</select>
                    <span class="text-xs text-slate-400">〜</span>
                    <select class="cp-s-end px-2 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-extrabold">${buildTimeOptions(s.endTime || '15:50')}</select>
                  </div>
                  <div class="grid grid-cols-2 gap-1.5">
                    <select class="cp-s-type px-2 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-extrabold">
                      ${PRACTICE_TYPES.map(pt => `<option value="${pt.id}" ${s.typeId === pt.id ? 'selected' : ''}>${esc(pt.label)}</option>`).join('')}
                    </select>
                    <select class="cp-s-song px-2 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-bold">
                      <option value="">🎼 曲指定なし</option>
                      ${activeSongs.map(song => `<option value="${esc(song.id)}" ${s.songId === song.id ? 'selected' : ''}>${esc(song.title)}</option>`).join('')}
                    </select>
                  </div>
                  <input type="text" class="cp-s-detail w-full px-2.5 py-1.5 rounded-xl bg-white border border-slate-200 text-xs" value="${esc(s.detail || '')}" placeholder="補足・小節など（任意）">
                </div>
              `).join('')}
            </div>
          </div>

          <div class="grid grid-cols-2 gap-2 pt-1">
            <button type="submit" data-cpmode="draft" class="cp-sub-btn py-3 rounded-2xl bg-slate-100 text-slate-800 text-xs font-extrabold">💾 下書き保存</button>
            <button type="submit" data-cpmode="${isAdvisor() ? 'approved' : 'pending'}" class="cp-sub-btn py-3 rounded-2xl bg-indigo-600 text-white text-xs font-extrabold shadow-md">
              ${isAdvisor() ? '✅ 承認して公開' : '📨 顧問へ申請'}
            </button>
          </div>
        </form>
      </section>
    </div>
  `;
}

function bindCreatePlanEvents() {
  document.querySelectorAll('.cp-preset-btn').forEach(b => b.addEventListener('click', () => {
    document.getElementById('cp-start').value = b.dataset.cps;
    document.getElementById('cp-end').value = b.dataset.cpe;
  }));

  document.getElementById('ai-plan-btn')?.addEventListener('click', () => {
    const startStr = document.getElementById('cp-start')?.value || '15:20';
    const endStr = document.getElementById('cp-end')?.value || '17:00';
    const startMin = timeToMin(startStr);
    const endMin = Math.max(startMin + 60, timeToMin(endStr));
    const total = endMin - startMin;
    const exMin = Math.min(30, Math.max(15, Math.round((total * 0.25) / 5) * 5));
    const partMin = Math.max(20, Math.round((total * 0.35) / 5) * 5);
    const t1 = startMin + exMin;
    const t2 = Math.min(endMin - 15, t1 + partMin);
    const nextEv = getNextEvent();
    const firstSong = (nextEv ? getEventSongs(nextEv)[0] : null) || getActiveSongs()[0] || null;
    const absCount = typeof getAbsencesByDate === 'function' ? getAbsencesByDate(getTodayISO()).length : 0;

    const dp = getTodayPlan();
    dp.practice_start = startStr;
    dp.practice_end = endStr;
    dp.goal = firstSong
      ? `${firstSong.title}の未解決課題クリアと縦合わせ（${nextEv ? `${nextEv.name}まであと${daysUntil(nextEv.date)}日` : '本番逆算'}${absCount ? `／欠席等${absCount}名配慮` : ''}）`
      : '発声基礎の統一と全体バランス確認';
    dp.timetable = [
      { id: genId('tt'), startTime: minToTime(startMin), endTime: minToTime(t1), typeId: 'exercise', songId: '', detail: 'ブレス支え・母音統一' },
      { id: genId('tt'), startTime: minToTime(t1), endTime: minToTime(t2), typeId: 'part', songId: firstSong?.id || '', detail: '未解決の小節・音程確認' },
      { id: genId('tt'), startTime: minToTime(t2), endTime: minToTime(endMin), typeId: 'all', songId: firstSong?.id || '', detail: '全体合わせ＆通し録音' }
    ];
    db.dailyPlans[getTodayISO()] = dp;
    renderView();
    showToast('✨ 本番・欠席状況をもとに推奨プランを作成しました', 'success');
  });

  document.getElementById('cp-add-slot')?.addEventListener('click', () => {
    const dp = getTodayPlan();
    const last = (dp.timetable && dp.timetable.length) ? dp.timetable[dp.timetable.length - 1] : null;
    const nextStart = last?.endTime || '16:00';
    const nextEnd = minToTime(timeToMin(nextStart) + 30);
    dp.timetable = [...(dp.timetable || []), { id: genId('tt'), startTime: nextStart, endTime: nextEnd, typeId: 'all', songId: '', detail: '' }];
    db.dailyPlans[getTodayISO()] = dp;
    renderView();
  });

  document.querySelectorAll('.cp-del-btn').forEach(b => b.addEventListener('click', () => {
    const dp = getTodayPlan();
    dp.timetable.splice(Number(b.dataset.cpDel), 1);
    renderView();
  }));

  let cpMode = 'draft';
  document.querySelectorAll('.cp-sub-btn').forEach(b => b.addEventListener('click', () => { cpMode = b.dataset.cpmode || 'draft'; }));

  document.getElementById('cplan-form')?.addEventListener('submit', async e => {
    e.preventDefault();
    if (!sb) return;
    const today = getTodayISO();
    const activeSongs = getActiveSongs();
    const timetable = Array.from(document.querySelectorAll('.cp-slot-card')).map(card => {
      const startTime = card.querySelector('.cp-s-start').value;
      const endTime = card.querySelector('.cp-s-end').value;
      const typeId = card.querySelector('.cp-s-type').value;
      const songId = card.querySelector('.cp-s-song').value;
      const detail = card.querySelector('.cp-s-detail').value.trim();
      const tObj = PRACTICE_TYPES.find(p => p.id === typeId);
      const sObj = activeSongs.find(s => s.id === songId);
      return {
        id: genId('tt'),
        startTime,
        endTime,
        typeId,
        songId,
        time: `${startTime}-${endTime}`,
        title: sObj ? `${tObj?.label || '練習'}（${sObj.title}）` : (tObj?.label || '練習'),
        detail
      };
    });
    const partSlots = timetable.filter(t => t.typeId === 'part');
    const exSlots = timetable.filter(t => t.typeId === 'exercise');
    const existing = db.dailyPlans[today] || getTodayPlan();
    const row = {
      ...existing,
      date: today,
      status: cpMode,
      updated_by: profile?.nickname || '幹部',
      practice_start: document.getElementById('cp-start').value,
      practice_end: document.getElementById('cp-end').value,
      goal: document.getElementById('cp-goal').value.trim(),
      timetable,
      has_part_practice: partSlots.length > 0,
      part_practice_time_range: partSlots.map(s => `${s.startTime}〜${s.endTime}`).join(' / '),
      has_exercise_slot: exSlots.length > 0,
      exercise_time_range: exSlots.map(s => `${s.startTime}〜${s.endTime}`).join(' / '),
      updated_at: new Date().toISOString()
    };
    const { error } = await sb.from('daily_plans').upsert(row);
    if (error) { showToast(error.message, 'error'); return; }
    db.dailyPlans[today] = row;
    renderView();
    showToast(cpMode === 'approved' ? '✅ 今日の予定を公開しました！' : '💾 予定を保存しました', 'success');
  });
}

// ----------------------------------------------------------------------------
// 3. 画面③：🤸 今日の発声を作る（発声・体操担当・顧問）
// ----------------------------------------------------------------------------

function renderCreateExerciseView() {
  const dp = getTodayPlan();
  const ex = getTodayExercise();
  const catalog = db.catalog.length ? db.catalog : DEFAULT_CATALOG;
  const items = (Array.isArray(ex.items) && ex.items.length)
    ? ex.items
    : [{ id: genId('exi'), minNum: 5, menuId: catalog[0]?.id || 'ex_stretch', name: catalog[0]?.label || '', point: '' }];

  return `
    <div class="space-y-3.5 animate-fade">
      <section class="p-4 rounded-3xl bg-gradient-to-br from-emerald-600 to-teal-700 text-white shadow-md">
        <p class="text-[10px] font-bold text-emerald-100">本日の体操・発声時間枠</p>
        <p class="text-xl font-extrabold mt-0.5">🕒 ${esc(dp.exercise_time_range || '時間枠未指定')}</p>
      </section>

      <section class="bg-white rounded-3xl border border-slate-200 p-4 space-y-3 shadow-sm">
        <div class="flex items-center justify-between gap-2 flex-wrap">
          <div class="flex items-center gap-1.5">
            <h2 class="text-sm font-extrabold text-slate-900">🤸 今日の発声を作る</h2>
            ${statusBadge(ex.status)}
          </div>
          <div class="flex items-center gap-1.5 flex-wrap">
            <button type="button" data-jump-tab="library" class="jump-tab-btn px-2.5 py-1 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-800 text-[10px] font-extrabold">📚 参考資料 (${(db.voiceLibrary || []).length})</button>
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

          <button type="button" id="cex-add-btn" class="w-full py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-extrabold">＋ 種目を追加</button>

          <div class="grid grid-cols-2 gap-2">
            <button type="submit" data-cexmode="draft" class="cex-sub-btn py-3 rounded-2xl bg-slate-100 text-slate-800 text-xs font-extrabold">💾 下書き</button>
            <button type="submit" data-cexmode="${isAdvisor() ? 'approved' : 'pending'}" class="cex-sub-btn py-3 rounded-2xl bg-emerald-600 text-white text-xs font-extrabold shadow-md">
              ${isAdvisor() ? '✅ 承認・公開' : '📨 顧問へ申請'}
            </button>
          </div>
        </form>
      </section>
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
  document.getElementById('open-cat-btn')?.addEventListener('click', openExerciseCatalogModal);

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
    const ex = getTodayExercise();
    const catalog = db.catalog.length ? db.catalog : DEFAULT_CATALOG;
    const first = catalog[0] || { id: 'ex_stretch', label: '🧘 動的ストレッチ' };
    ex.items = [...(ex.items || []), { id: genId('exi'), minNum: 5, menuId: first.id, name: first.label, point: '' }];
    db.exercises[getTodayISO()] = ex;
    renderView();
  });

  document.querySelectorAll('.cex-del-btn').forEach(b => b.addEventListener('click', () => {
    const ex = getTodayExercise();
    ex.items.splice(Number(b.dataset.cexDel), 1);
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
  const targetPt = ui.createPartTarget || 'ソプラノ';
  const curText = (dp.part_plans && dp.part_plans[targetPt]) || '';

  return `
    <div class="space-y-3.5 animate-fade">
      <section class="p-4 rounded-3xl bg-gradient-to-br from-violet-600 to-indigo-700 text-white shadow-md">
        <p class="text-[10px] font-bold text-violet-100">本日のパート練習時間枠</p>
        <p class="text-xl font-extrabold mt-0.5">🕒 ${esc(dp.part_practice_time_range || '時間枠未指定')}</p>
      </section>

      <section class="bg-white rounded-3xl border border-slate-200 p-4 space-y-3 shadow-sm">
        <h2 class="text-sm font-extrabold text-slate-900">🎵 パート練習メニューを作る</h2>
        <div class="grid grid-cols-4 gap-1.5">
          ${PARTS.map(pt => `
            <button type="button" data-cpart-pt="${pt}" class="cpart-pt-btn py-2 rounded-xl text-xs font-extrabold border ${pt === targetPt ? 'bg-violet-600 text-white border-violet-600' : 'bg-slate-50 text-slate-700 border-slate-200'}">${pt}</button>
          `).join('')}
        </div>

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

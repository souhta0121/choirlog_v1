/** ChoirLog Absence & Advisor Box Module */
// ============================================================================
// ChoirLog 機能モジュール①：欠席・遅刻連絡 ＆ 顧問BOX（個別相談）[v17]
// ============================================================================
// 配置先：js/absence_advisor.js
// ============================================================================

window.ChoirViews = window.ChoirViews || {};

// ----------------------------------------------------------------------------
// 1. 欠席・遅刻データ取得＆共通サマリーカード（他画面からも利用）
// ----------------------------------------------------------------------------

function getAbsencesByDate(dateIso) {
  const target = String(dateIso || getTodayISO()).slice(0, 10);
  return (db.absences || []).filter(a => String(a.target_date || '').slice(0, 10) === target);
}

function absenceTypeBadgeHTML(type) {
  const map = {
    '欠席': 'bg-rose-100 text-rose-800 border-rose-200',
    '遅刻': 'bg-amber-100 text-amber-900 border-amber-200',
    '早退': 'bg-sky-100 text-sky-800 border-sky-200',
    '途中抜け': 'bg-violet-100 text-violet-800 border-violet-200',
    '見学': 'bg-slate-200 text-slate-700 border-slate-300'
  };
  const cls = map[type] || 'bg-slate-100 text-slate-700 border-slate-200';
  return `<span class="px-2 py-0.5 rounded-lg border text-[10px] font-extrabold shrink-0 ${cls}">${esc(type || '欠席')}</span>`;
}

function renderDateAbsenceSummaryCard(dateIso, titleLabel = '🗓️ 今日の欠席・遅刻・早退', showLinkBtn = true) {
  const list = getAbsencesByDate(dateIso);
  return `
    <section class="bg-white rounded-3xl border ${list.length ? 'border-rose-200' : 'border-slate-200'} p-3.5 space-y-2 shadow-sm">
      <div class="flex items-center justify-between gap-2">
        <div class="flex items-center gap-1.5">
          <h3 class="text-xs font-extrabold text-slate-900">${esc(titleLabel)}</h3>
          <span class="px-2 py-0.5 rounded-lg text-[10px] font-extrabold ${list.length ? 'bg-rose-100 text-rose-800' : 'bg-emerald-50 text-emerald-700'}">${list.length ? `${list.length}名` : '予定なし'}</span>
        </div>
        ${showLinkBtn ? `<button type="button" data-jump-tab="absence" class="jump-tab-btn px-2.5 py-1 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-800 text-[10px] font-extrabold shrink-0">＋ 連絡・一覧</button>` : ''}
      </div>
      ${list.length ? `
        <div class="space-y-1.5">
          ${list.map(a => `
            <div class="p-2 rounded-2xl bg-slate-50 border border-slate-200/80 flex items-center justify-between gap-2">
              <div class="flex items-center gap-1.5 min-w-0">
                ${absenceTypeBadgeHTML(a.absence_type)}
                <span class="text-xs font-extrabold text-slate-900 shrink-0">${esc(a.member_name)}</span>
                ${a.note ? `<span class="text-[11px] text-slate-500 truncate">（${esc(a.note)}）</span>` : ''}
              </div>
            </div>
          `).join('')}
        </div>
      ` : '<p class="text-[11px] text-slate-400">この日の欠席・遅刻・早退連絡はありません</p>'}
    </section>
  `;
}

// ----------------------------------------------------------------------------
// 2. 画面①：🗓️ 欠席・遅刻を連絡する
// ----------------------------------------------------------------------------

function renderAbsenceView() {
  const today = getTodayISO();
  const f = ui.absenceFilter || 'upcoming';
  const all = [...(db.absences || [])].sort((a, b) => String(a.target_date).localeCompare(String(b.target_date)));
  const shown = all.filter(a => {
    const d = String(a.target_date || '').slice(0, 10);
    if (f === 'today') return d === today;
    if (f === 'upcoming') return d >= today;
    return true;
  });
  const todayCount = all.filter(a => String(a.target_date || '').slice(0, 10) === today).length;
  const upcomingCount = all.filter(a => String(a.target_date || '').slice(0, 10) >= today).length;

  return `
    <div class="space-y-3.5 animate-fade">
      <section class="bg-white rounded-3xl border border-rose-200 p-4 space-y-3 shadow-sm">
        <div>
          <h2 class="text-sm font-extrabold text-slate-900">🗓️ 欠席・遅刻・早退を連絡する</h2>
          <p class="text-[10px] text-slate-500 mt-0.5">登録した予定は部員全員で確認でき、当日の練習計画・予定作成にも自動反映されます</p>
        </div>
        <form id="absence-form" class="space-y-2.5">
          <div class="grid grid-cols-2 gap-2">
            <div>
              <label for="abs-name" class="block text-[10px] font-extrabold text-slate-600 mb-1">名前</label>
              <input id="abs-name" type="text" required maxlength="24" value="${esc(profile?.nickname || '')}" placeholder="例：佐藤"
                class="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold">
            </div>
            <div>
              <label for="abs-date" class="block text-[10px] font-extrabold text-slate-600 mb-1">日にち</label>
              <input id="abs-date" type="date" required value="${esc(today)}"
                class="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold">
            </div>
          </div>
          <div class="grid grid-cols-2 gap-2">
            <div>
              <label for="abs-type" class="block text-[10px] font-extrabold text-slate-600 mb-1">種別</label>
              <select id="abs-type" class="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold">
                <option value="欠席">欠席</option>
                <option value="遅刻">遅刻</option>
                <option value="早退">早退</option>
                <option value="途中抜け">途中抜け</option>
                <option value="見学">見学</option>
              </select>
            </div>
            <div>
              <label for="abs-note" class="block text-[10px] font-extrabold text-slate-600 mb-1">備考（理由・時間など）</label>
              <input id="abs-note" type="text" maxlength="80" placeholder="例：16:30早退 / 通院のため"
                class="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs">
            </div>
          </div>
          <button type="submit" id="abs-submit-btn" class="w-full py-3 rounded-2xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold shadow-md transition">
            📨 欠席・遅刻予定を登録する
          </button>
        </form>
      </section>

      <section class="bg-white rounded-3xl border border-slate-200 p-4 space-y-3 shadow-sm">
        <div class="flex items-center justify-between gap-2 flex-wrap">
          <h3 class="text-xs font-extrabold text-slate-900">📋 欠席予定一覧（全員閲覧可）</h3>
          <button type="button" id="abs-csv-btn" class="px-2.5 py-1 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10px] font-extrabold">📥 CSV出力</button>
        </div>
        <div class="grid grid-cols-3 gap-1 bg-slate-100 p-1 rounded-2xl">
          <button type="button" data-abs-f="upcoming" class="abs-f-btn py-1.5 rounded-xl text-[11px] font-extrabold ${f === 'upcoming' ? 'bg-white text-navy-900 shadow-sm' : 'text-slate-600'}">今日以降 (${upcomingCount})</button>
          <button type="button" data-abs-f="today" class="abs-f-btn py-1.5 rounded-xl text-[11px] font-extrabold ${f === 'today' ? 'bg-rose-600 text-white shadow-sm' : 'text-slate-600'}">今日 (${todayCount})</button>
          <button type="button" data-abs-f="all" class="abs-f-btn py-1.5 rounded-xl text-[11px] font-extrabold ${f === 'all' ? 'bg-navy-900 text-white shadow-sm' : 'text-slate-600'}">すべて (${all.length})</button>
        </div>
        <div class="space-y-2">
          ${shown.length ? shown.map(a => {
            const canDel = Boolean(a.member_id && currentUser?.id && a.member_id === currentUser.id) || canEditPlan() || canEditPartPlan();
            return `
              <div class="p-3 rounded-2xl bg-slate-50 border border-slate-200/80 flex items-center justify-between gap-2">
                <div class="min-w-0 space-y-0.5">
                  <div class="flex items-center gap-1.5 flex-wrap">
                    <span class="px-2 py-0.5 rounded-lg bg-navy-900 text-white text-[10px] font-extrabold">${formatShortDate(String(a.target_date || '').slice(0, 10))}</span>
                    ${absenceTypeBadgeHTML(a.absence_type)}
                    <span class="text-xs font-extrabold text-slate-900">${esc(a.member_name)}</span>
                  </div>
                  ${a.note ? `<p class="text-[11px] text-slate-600">${esc(a.note)}</p>` : ''}
                </div>
                ${canDel ? `<button type="button" data-del-abs="${esc(a.id)}" class="del-abs-btn px-2 py-1 rounded-lg bg-rose-50 border border-rose-200 text-rose-600 text-[10px] font-extrabold shrink-0">削除</button>` : ''}
              </div>
            `;
          }).join('') : '<p class="text-center text-xs text-slate-400 py-5">該当する欠席・遅刻予定はありません</p>'}
        </div>
      </section>
    </div>
  `;
}

function bindAbsenceEvents() {
  document.querySelectorAll('.abs-f-btn').forEach(b => b.addEventListener('click', () => {
    ui.absenceFilter = b.dataset.absF;
    renderView();
  }));

  document.getElementById('absence-form')?.addEventListener('submit', async e => {
    e.preventDefault();
    if (!sb) return;
    const btn = document.getElementById('abs-submit-btn');
    const member_name = document.getElementById('abs-name').value.trim();
    const target_date = document.getElementById('abs-date').value;
    const absence_type = document.getElementById('abs-type').value;
    const note = document.getElementById('abs-note').value.trim();
    if (!member_name || !target_date) return;

    if (btn) { btn.disabled = true; btn.textContent = '登録中...'; }
    const row = {
      id: genId('abs'),
      target_date,
      member_id: currentUser?.id || null,
      member_name,
      absence_type,
      note
    };
    const { error } = await sb.from('absences').insert(row);
    if (error) {
      showToast(error.message, 'error');
      if (btn) { btn.disabled = false; btn.textContent = '📨 欠席・遅刻予定を登録する'; }
      return;
    }
    db.absences.unshift(row);
    renderView();
    showToast(`🗓️ ${formatShortDate(target_date)} の${absence_type}予定を登録しました`, 'success');
  });

  document.querySelectorAll('.del-abs-btn').forEach(b => b.addEventListener('click', async () => {
    if (!sb) return;
    const id = b.dataset.delAbs;
    const { error } = await sb.from('absences').delete().eq('id', id);
    if (error) { showToast(error.message, 'error'); return; }
    db.absences = db.absences.filter(a => a.id !== id);
    renderView();
    showToast('欠席予定を削除しました', 'info');
  }));

  document.getElementById('abs-csv-btn')?.addEventListener('click', () => {
    const rows = [...(db.absences || [])].sort((a, b) => String(a.target_date).localeCompare(String(b.target_date)));
    if (!rows.length) { showToast('出力するデータがありません', 'warn'); return; }
    const csvEsc = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const lines = [
      ['名前', '日にち', '種別', '備考'].map(csvEsc).join(','),
      ...rows.map(a => [a.member_name, String(a.target_date || '').slice(0, 10).replace(/-/g, '/'), a.absence_type, a.note].map(csvEsc).join(','))
    ];
    const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `choirlog_absences_${getTodayISO()}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    showToast('📥 欠席予定一覧をCSV出力しました', 'success');
  });
}

// ----------------------------------------------------------------------------
// 3. 画面②：💬 顧問BOX（個別相談・顧問返信・顧問専用メモ）
// ----------------------------------------------------------------------------

function renderAdvisorBoxView() {
  const allMsgs = db.advisorMessages || [];
  if (isAdvisor()) {
    const f = ui.advisorFilter || 'all';
    const unrepliedCount = allMsgs.filter(m => !m.reply).length;
    const shown = allMsgs.filter(m => f === 'unreplied' ? !m.reply : (f === 'replied' ? Boolean(m.reply) : true));
    return `
      <div class="space-y-3.5 animate-fade">
        <section class="p-4 rounded-3xl bg-gradient-to-br from-amber-500 to-orange-500 text-navy-950 shadow-md">
          <p class="text-xs font-extrabold">🏫 顧問BOX（個別相談一覧）</p>
          <p class="text-[10px] font-bold opacity-90 mt-0.5">未返信 ${unrepliedCount}件 ／ 全 ${allMsgs.length}件</p>
        </section>
        <div class="grid grid-cols-3 gap-1 bg-white p-1.5 rounded-2xl border border-slate-200">
          <button type="button" data-adv-f="all" class="adv-f-btn py-1.5 rounded-xl text-xs font-extrabold ${f === 'all' ? 'bg-navy-900 text-white' : 'text-slate-600'}">すべて(${allMsgs.length})</button>
          <button type="button" data-adv-f="unreplied" class="adv-f-btn py-1.5 rounded-xl text-xs font-extrabold ${f === 'unreplied' ? 'bg-amber-500 text-navy-950' : 'text-slate-600'}">未返信(${unrepliedCount})</button>
          <button type="button" data-adv-f="replied" class="adv-f-btn py-1.5 rounded-xl text-xs font-extrabold ${f === 'replied' ? 'bg-emerald-600 text-white' : 'text-slate-600'}">返信済(${allMsgs.length - unrepliedCount})</button>
        </div>
        <div class="space-y-3">
          ${shown.length ? shown.map(m => `
            <article class="p-4 rounded-3xl bg-white border ${m.reply ? 'border-slate-200' : 'border-amber-300 shadow-sm'} space-y-2.5">
              <div class="flex items-center justify-between gap-2">
                <span class="text-xs font-extrabold text-slate-900">${esc(m.author_name)}・<span class="text-indigo-700">${esc(m.category)}</span></span>
                <span class="text-[10px] text-slate-400">${esc(m.time_label || '')}</span>
              </div>
              <p class="text-xs text-slate-800 bg-slate-50 p-3 rounded-2xl leading-relaxed">${esc(m.body)}</p>
              <div class="space-y-1.5">
                <textarea data-adv-reply-in="${esc(m.id)}" rows="2" placeholder="生徒への返信を入力..." class="w-full p-2.5 rounded-xl bg-indigo-50/40 border border-indigo-200 text-xs">${esc(m.reply || '')}</textarea>
                <button type="button" data-adv-reply="${esc(m.id)}" class="adv-reply-btn w-full py-2 rounded-xl bg-indigo-600 text-white text-xs font-extrabold">📨 返信を保存</button>
              </div>
              <div class="flex gap-1.5 pt-1 border-t border-slate-100">
                <input type="text" data-adv-int-in="${esc(m.id)}" value="${esc(db.internalMemos?.[m.id] || '')}" placeholder="🔒 顧問専用メモ（生徒非表示）" class="flex-1 px-2.5 py-1.5 rounded-xl bg-amber-50/60 border border-amber-200 text-xs">
                <button type="button" data-adv-int="${esc(m.id)}" class="adv-int-btn px-3 py-1.5 rounded-xl bg-amber-500 text-navy-950 text-[10px] font-extrabold shrink-0">保存</button>
              </div>
            </article>
          `).join('') : '<p class="text-center text-xs text-slate-400 py-8 bg-white rounded-3xl border border-slate-200">該当する相談はありません</p>'}
        </div>
      </div>
    `;
  }

  const myMsgs = allMsgs.filter(m => m.author_id === currentUser?.id);
  return `
    <div class="space-y-3.5 animate-fade">
      <section class="bg-white rounded-3xl border border-slate-200 p-4 space-y-3 shadow-sm">
        <div>
          <h2 class="text-sm font-extrabold text-slate-900">💬 顧問へ個別相談する</h2>
          <p class="text-[10px] text-slate-500 mt-0.5">他の部員には見えず、顧問の先生だけに届きます</p>
        </div>
        <form id="adv-form" class="space-y-2.5">
          <select id="adv-cat" class="w-full px-3 py-2.5 rounded-2xl bg-slate-50 border border-slate-200 text-xs font-bold">
            <option value="発声・体調の相談">🎤 発声・体調の相談</option>
            <option value="練習進行・運営">🎼 練習進行・運営の相談</option>
            <option value="パートの相談">🎵 パート内の相談</option>
            <option value="その他・個別の連絡">✉️ その他・個別の連絡</option>
          </select>
          <textarea id="adv-body" rows="4" required placeholder="顧問の先生へ伝えたいことを入力..." class="w-full p-3 rounded-2xl bg-slate-50 border border-slate-200 text-xs leading-relaxed"></textarea>
          <button type="submit" class="w-full py-3 rounded-2xl bg-indigo-600 text-white text-xs font-extrabold shadow-md">📨 顧問へ送信する</button>
        </form>
      </section>

      <section class="space-y-2">
        <h3 class="px-1 text-xs font-extrabold text-slate-700">📩 あなたの送信履歴（${myMsgs.length}件）</h3>
        ${myMsgs.length ? myMsgs.map(m => `
          <article class="p-3.5 rounded-3xl bg-white border border-slate-200 space-y-2">
            <div class="flex justify-between text-[10px]"><span class="font-extrabold text-slate-700">${esc(m.category)}</span><span class="text-slate-400">${esc(m.time_label || '')}</span></div>
            <p class="text-xs text-slate-800">${esc(m.body)}</p>
            ${m.reply ? `<div class="p-2.5 rounded-2xl bg-indigo-50 border border-indigo-200 text-xs font-bold text-indigo-950">🏫 顧問より：${esc(m.reply)}</div>` : '<p class="text-[10px] text-slate-400">⏳ 返信待ち</p>'}
          </article>
        `).join('') : '<p class="text-center text-xs text-slate-400 py-5 bg-white rounded-3xl border border-slate-200">送信履歴はありません</p>'}
      </section>
    </div>
  `;
}

function bindAdvisorBoxEvents() {
  document.querySelectorAll('.adv-f-btn').forEach(b => b.addEventListener('click', () => {
    ui.advisorFilter = b.dataset.advF;
    renderView();
  }));

  document.getElementById('adv-form')?.addEventListener('submit', async e => {
    e.preventDefault();
    if (!sb) return;
    const body = document.getElementById('adv-body')?.value.trim();
    if (!body) return;
    const row = {
      id: genId('am'),
      author_id: currentUser?.id || null,
      author_email: currentUser?.email || '',
      author_role: profile?.role || 'member',
      author_name: profile?.nickname || '部員',
      category: document.getElementById('adv-cat')?.value || 'その他',
      body,
      time_label: nowTimeStr(),
      reply: '',
      reply_time: ''
    };
    const { error } = await sb.from('advisor_messages').insert(row);
    if (error) { showToast(error.message, 'error'); return; }
    db.advisorMessages.unshift(row);
    renderView();
    showToast('📨 顧問へ送信しました！', 'success');
  });

  document.querySelectorAll('.adv-reply-btn').forEach(b => b.addEventListener('click', async () => {
    if (!sb) return;
    const id = b.dataset.advReply;
    const reply = document.querySelector(`[data-adv-reply-in="${id}"]`)?.value.trim() || '';
    if (!reply) return;
    const reply_time = nowTimeStr();
    const { error } = await sb.from('advisor_messages').update({ reply, reply_time }).eq('id', id);
    if (error) { showToast(error.message, 'error'); return; }
    const msg = db.advisorMessages.find(m => m.id === id);
    if (msg) { msg.reply = reply; msg.reply_time = reply_time; }
    renderView();
    showToast('✅ 返信を保存しました！', 'success');
  }));

  document.querySelectorAll('.adv-int-btn').forEach(b => b.addEventListener('click', async () => {
    if (!sb) return;
    const id = b.dataset.advInt;
    const memo = document.querySelector(`[data-adv-int-in="${id}"]`)?.value.trim() || '';
    const { error } = await sb.from('advisor_internal_memos').upsert({ message_id: id, memo, updated_at: new Date().toISOString() });
    if (error) { showToast(error.message, 'error'); return; }
    db.internalMemos[id] = memo;
    showToast('🔒 顧問専用メモを保存しました', 'success');
  }));
}

// ----------------------------------------------------------------------------
// 4. 画面レジストリへ登録
// ----------------------------------------------------------------------------
window.ChoirViews.absence = {
  title: '🗓️ 欠席・遅刻を連絡する',
  render: renderAbsenceView,
  bind: bindAbsenceEvents
};

window.ChoirViews.advisorBox = {
  title: '💬 顧問へ個別相談する',
  render: renderAdvisorBoxView,
  bind: bindAdvisorBoxEvents
};
// ============================================================================
// End of js/absence_advisor.js

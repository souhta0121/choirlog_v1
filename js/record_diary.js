/** ChoirLog Record, Voices & Diary Search Module */
// ============================================================================
// ChoirLog 機能モジュール③：つぶやく・録音 / みんなのつぶやき / 練習日誌・過去検索 [v17]
// ============================================================================
// 配置先：js/record_diary.js
// ============================================================================

window.ChoirViews = window.ChoirViews || {};

// ----------------------------------------------------------------------------
// 1. 録音・動画メディア用ヘルパー（Googleドライブ連携＆埋め込み再生）
// ----------------------------------------------------------------------------

/**
 * Googleドライブ共有URLを埋め込みプレビュー用URLへ変換する
 */
function toDrivePreviewUrl(url) {
  const u = String(url || '').trim();
  const m = u.match(/\/file\/d\/([^/]+)/) || u.match(/[?&]id=([^&]+)/);
  return m ? `https://drive.google.com/file/d/${m[1]}/preview` : u;
}

/**
 * つぶやき・日誌カード内に表示する音声／動画プレイヤーHTMLを返す
 */
function renderMediaPlayerHTML(m) {
  if (!m || !m.audio_url) return '';
  const isPlaying = ui.playingMemoId === m.id;
  const previewUrl = toDrivePreviewUrl(m.audio_url);
  return `
    <div class="p-2.5 rounded-2xl bg-indigo-50/70 border border-indigo-200 space-y-2">
      <div class="flex items-center justify-between gap-2">
        <span class="text-[11px] font-extrabold text-indigo-950 truncate">🎙️ ${esc(m.audio_name || '添付音源・動画')}</span>
        <div class="flex items-center gap-1 shrink-0">
          <button type="button" data-toggle-play="${esc(m.id)}" class="toggle-play-btn px-2.5 py-1 rounded-xl bg-indigo-600 text-white text-[10px] font-extrabold">${isPlaying ? '⏹️ 閉じる' : '▶️ ここで再生'}</button>
          <a href="${esc(m.audio_url)}" target="_blank" rel="noopener" class="px-2 py-1 rounded-xl bg-white border border-indigo-200 text-indigo-700 text-[10px] font-extrabold">🔗 開く</a>
        </div>
      </div>
      ${isPlaying ? `<iframe src="${esc(previewUrl)}" class="w-full h-44 rounded-xl border border-indigo-200 bg-black" allow="autoplay"></iframe>` : ''}
    </div>
  `;
}

/**
 * 録音・選択ファイルを Googleドライブ GAS 経由でアップロードする
 */
async function uploadMediaFileToDrive(blob, fileName, mimeType) {
  const base64Data = await new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result || '').split(',')[1] || '');
    r.onerror = reject;
    r.readAsDataURL(blob);
  });
  const res = await fetch(db.driveGasUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ action: 'uploadMedia', fileName, mimeType, base64Data })
  });
  return await res.json();
}

// ----------------------------------------------------------------------------
// 2. 画面①：✏️ つぶやく・録音する
// ----------------------------------------------------------------------------

/**
 * 再描画（曲タグ選択・録音開始/停止・ファイル選択）の前に入力中のテキストを保護する
 */
function syncRecordDraftFromDOM() {
  const rawEl = document.getElementById('rec-raw');
  const secEl = document.getElementById('rec-section');
  const urlEl = document.getElementById('rec-drive-url');
  if (rawEl) ui.recDraftRaw = rawEl.value;
  if (secEl) ui.recDraftSection = secEl.value;
  if (urlEl) ui.recDraftDriveUrl = urlEl.value;
}

function revokeRecPreviewUrl() {
  if (ui.recUrl) {
    try { URL.revokeObjectURL(ui.recUrl); } catch (_) {}
    ui.recUrl = '';
  }
}

function renderRecordView() {
  const songs = getActiveSongs();
  const isAuto = ui.recordTargets.length === 0;
  const isOnlyEx = ui.recordTargets.length === 1 && ui.recordTargets[0] === '__exercise__';

  return `
    <div class="space-y-3.5 animate-fade">
      <section class="bg-white rounded-3xl border border-slate-200 p-4 space-y-3 shadow-sm">
        <div class="flex items-start justify-between gap-2">
          <div>
            <h2 class="text-sm font-extrabold text-slate-900">✏️ つぶやく・録音する</h2>
            <p class="text-[10px] text-slate-500 mt-0.5">練習の気づきや体操・発声の感想を投稿すると自動で整理されます</p>
          </div>
          <span class="px-2 py-0.5 rounded-lg text-[10px] font-extrabold shrink-0 ${isAuto ? 'bg-indigo-50 text-indigo-700' : 'bg-navy-900 text-white'}">${isAuto ? '✨ AI自動仕分け' : `${ui.recordTargets.length}件選択中`}</span>
        </div>

        <div class="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
          <p class="text-[10px] font-extrabold text-slate-600">対象タグ（複数選択OK・未選択で自動判定）</p>
          <div class="flex flex-wrap gap-1.5">
            <button type="button" data-rec-chip="auto" class="rec-chip px-2.5 py-1.5 rounded-xl text-[11px] font-extrabold border ${isAuto ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-white text-slate-600 border-slate-200'}">✨ AIおまかせ</button>
            <button type="button" data-rec-chip="__exercise__" class="rec-chip px-2.5 py-1.5 rounded-xl text-[11px] font-extrabold border ${ui.recordTargets.includes('__exercise__') ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-emerald-50 text-emerald-800 border-emerald-200'}">🤸 体操・発声</button>
            ${songs.map(s => {
              const picked = ui.recordTargets.includes(s.id);
              return `<button type="button" data-rec-chip="${esc(s.id)}" class="rec-chip px-2.5 py-1.5 rounded-xl text-[11px] font-extrabold border ${picked ? 'bg-navy-900 text-white border-navy-900' : 'bg-white text-slate-700 border-slate-200'}">${picked ? '✓ ' : ''}🎼 ${esc(s.title)}</button>`;
            }).join('')}
          </div>
        </div>

        <form id="record-form" class="space-y-3">
          <div class="${isOnlyEx ? 'hidden' : ''}">
            <label for="rec-section" class="block text-[10px] font-extrabold text-slate-600 mb-1">小節・練習番号（任意：文中に書けば自動認識）</label>
            <input id="rec-section" type="text" value="${esc(ui.recDraftSection || '')}" placeholder="例：24小節〜 / 練習番号B" class="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold">
          </div>

          <textarea id="rec-raw" rows="4" placeholder="${isOnlyEx ? '例：今日のユニコーンのあと、ブレスが深くなって高音が出しやすかった！' : '例：24小節、ソプラノの入りが遅れがち。浅く速いブレスを揃えると良くなりそう！'}"
            class="w-full p-3.5 rounded-2xl bg-slate-50 border border-slate-200 text-sm leading-relaxed">${esc(ui.recDraftRaw || '')}</textarea>

          <!-- 録音・ファイル添付 -->
          <div class="p-3 rounded-2xl bg-indigo-50/60 border border-indigo-200 space-y-2">
            <div class="flex items-center justify-between gap-2 flex-wrap">
              <span class="text-[11px] font-extrabold text-indigo-950">🎙️ 録音・音源リンクを添付（任意）</span>
              <div class="flex items-center gap-1.5">
                <button type="button" id="mic-rec-btn" class="px-2.5 py-1 rounded-xl ${ui.isRecording ? 'bg-rose-600 text-white animate-rec' : 'bg-indigo-600 text-white'} text-[10px] font-extrabold">
                  ${ui.isRecording ? `⏹️ 停止 (${ui.recSeconds}秒)` : '🎙️ ここで録音'}
                </button>
                <label class="px-2.5 py-1 rounded-xl bg-white border border-indigo-200 text-indigo-800 text-[10px] font-extrabold cursor-pointer">
                  📎 ファイル選択
                  <input id="rec-file-input" type="file" accept="audio/*,video/*" class="hidden">
                </label>
              </div>
            </div>
            ${ui.recUrl ? `
              <div class="p-2.5 rounded-xl bg-white border border-indigo-200 space-y-1.5">
                <div class="flex items-center justify-between gap-2">
                  <span class="text-[10px] font-extrabold text-emerald-700 truncate">✅ 録音・添付準備完了（${esc(ui.recExt)}）</span>
                  <button type="button" id="rec-clear-audio" class="text-[10px] font-extrabold text-rose-600">削除</button>
                </div>
                <audio controls src="${esc(ui.recUrl)}" class="w-full h-9"></audio>
              </div>
            ` : ''}
            <input id="rec-drive-url" type="url" value="${esc(ui.recDraftDriveUrl || '')}" placeholder="または Googleドライブ等の共有リンクを貼り付け" class="w-full px-3 py-1.5 rounded-xl bg-white border border-indigo-200 text-xs">
          </div>

          <button type="submit" id="rec-submit-btn" class="w-full py-3.5 rounded-2xl ${isOnlyEx ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-indigo-600 hover:bg-indigo-700'} text-white text-sm font-extrabold shadow-md transition">
            ✨ つぶやきを記録する
          </button>
        </form>
      </section>

      ${ui.lastSavedMemos.length ? `
        <section class="p-4 rounded-3xl bg-emerald-50 border border-emerald-200 space-y-2">
          <div class="flex items-center justify-between">
            <p class="text-xs font-extrabold text-emerald-900">✅ 記録しました！（${ui.lastSavedMemos.length}件）</p>
            <button type="button" id="close-last-saved" class="text-[10px] font-bold text-emerald-700">閉じる</button>
          </div>
          ${ui.lastSavedMemos.map(m => `<p class="p-2.5 rounded-2xl bg-white border border-emerald-200 text-xs text-slate-800">${esc(m.summary)}</p>`).join('')}
        </section>
      ` : ''}
    </div>
  `;
}

function bindRecordEvents() {
  document.querySelectorAll('.rec-chip').forEach(chip => chip.addEventListener('click', () => {
    syncRecordDraftFromDOM();
    const v = chip.dataset.recChip;
    if (v === 'auto') {
      ui.recordTargets = [];
    } else {
      const i = ui.recordTargets.indexOf(v);
      if (i >= 0) ui.recordTargets.splice(i, 1);
      else ui.recordTargets.push(v);
    }
    renderView();
  }));

  document.getElementById('mic-rec-btn')?.addEventListener('click', async () => {
    syncRecordDraftFromDOM();
    if (ui.isRecording) {
      try { ui.mediaRecorder?.stop(); } catch (e) {}
      clearInterval(ui.recTimer);
      ui.isRecording = false;
      renderView();
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream);
      const chunks = [];
      mr.ondataavailable = ev => { if (ev.data.size > 0) chunks.push(ev.data); };
      mr.onstop = () => {
        syncRecordDraftFromDOM();
        stream.getTracks().forEach(t => t.stop());
        revokeRecPreviewUrl();
        const blob = new Blob(chunks, { type: mr.mimeType || 'audio/webm' });
        ui.recBlob = blob;
        ui.recUrl = URL.createObjectURL(blob);
        ui.recMime = blob.type;
        ui.recExt = blob.type.includes('mp4') ? 'm4a' : 'webm';
        renderView();
        showToast('🎙️ 録音が完了しました', 'success');
      };
      ui.mediaRecorder = mr;
      ui.recSeconds = 0;
      ui.isRecording = true;
      mr.start();
      ui.recTimer = setInterval(() => {
        ui.recSeconds++;
        const btn = document.getElementById('mic-rec-btn');
        if (btn) btn.textContent = `⏹️ 停止 (${ui.recSeconds}秒)`;
      }, 1000);
      renderView();
    } catch (err) {
      showToast('マイク権限が許可されていないか利用できません', 'error');
    }
  });

  document.getElementById('rec-file-input')?.addEventListener('change', e => {
    const file = e.target.files?.[0];
    if (!file) return;
    syncRecordDraftFromDOM();
    revokeRecPreviewUrl();
    ui.recBlob = file;
    ui.recUrl = URL.createObjectURL(file);
    ui.recMime = file.type;
    ui.recExt = (file.name.split('.').pop() || 'm4a').toLowerCase();
    renderView();
    showToast(`📎 ${file.name} を選択しました`, 'success');
  });

  document.getElementById('rec-clear-audio')?.addEventListener('click', () => {
    syncRecordDraftFromDOM();
    ui.recBlob = null;
    revokeRecPreviewUrl();
    renderView();
  });

  document.getElementById('close-last-saved')?.addEventListener('click', () => {
    syncRecordDraftFromDOM();
    ui.lastSavedMemos = [];
    renderView();
  });

  document.getElementById('record-form')?.addEventListener('submit', async e => {
    e.preventDefault();
    if (!sb) { showToast('データベースに接続されていません', 'error'); return; }
    const raw = document.getElementById('rec-raw')?.value.trim() || '';
    const secIn = document.getElementById('rec-section')?.value.trim() || '';
    const manualUrl = document.getElementById('rec-drive-url')?.value.trim() || '';
    if (!raw && !ui.recBlob && !manualUrl) {
      showToast('つぶやき本文または録音を入力してください', 'warn');
      return;
    }
    const btn = document.getElementById('rec-submit-btn');
    if (btn) { btn.disabled = true; btn.textContent = '送信中...'; }

    let audioUrl = manualUrl;
    let audioName = manualUrl ? '共有リンク音源' : '';
    if (ui.recBlob) {
      if (db.driveGasUrl && !db.driveGasUrl.includes('placeholder')) {
        try {
          const uploaded = await uploadMediaFileToDrive(ui.recBlob, `choir_${Date.now()}.${ui.recExt}`, ui.recMime);
          if (uploaded?.fileUrl) {
            audioUrl = uploaded.fileUrl;
            audioName = uploaded.fileName || audioName;
          } else if (uploaded?.error) {
            showToast(`ドライブ保存エラー: ${uploaded.error}`, 'warn');
          }
        } catch (err) {
          showToast(`ドライブ保存警告: ${err.message}`, 'warn');
        }
      } else if (!manualUrl) {
        showToast('録音保存先（Drive設定）が未登録のため音声アップロードをスキップしました', 'warn');
        if (!raw) {
          if (btn) { btn.disabled = false; btn.textContent = '✨ つぶやきを記録する'; }
          return;
        }
      }
    }

    const activeSongs = getActiveSongs();
    const isOnlyEx = ui.recordTargets.length === 1 && ui.recordTargets[0] === '__exercise__';
    const isExAuto = ui.recordTargets.length === 0 && EXERCISE_CUE_REGEX.test(raw) && !/(\d+\s*小節|m\.\s*\d+)/i.test(raw);
    const targetSongIds = ui.recordTargets.filter(id => id !== '__exercise__');
    const resolvedSongId = targetSongIds[0] || (activeSongs.find(s => raw.toLowerCase().includes((s.title || '').toLowerCase()))?.id || activeSongs[0]?.id || '');

    const rows = [];
    if (isOnlyEx || isExAuto) {
      const nick = profile?.nickname || '部員';
      rows.push({
        id: genId('fb'),
        practice_date: getTodayISO(),
        kind: 'exercise',
        song_id: '',
        section: '',
        measure_num: 9999,
        scope: 'exercise',
        target_part: '',
        author_id: currentUser?.id || null,
        author_name: profile?.part ? `${nick}（${profile.part}）` : nick,
        author_role: profile?.role || 'member',
        raw_text: raw || '🎙️ 録音記録',
        summary: raw || '🎙️ 録音記録',
        status: 'active',
        adopted_to_plan: false,
        pinned: false,
        audio_url: audioUrl,
        audio_name: audioName,
        time_label: nowTimeStr()
      });
    } else {
      const sec = detectSection(raw, secIn);
      const mInfo = parseMeasureInfo(sec);
      // 細分化パート（ソプラノ1・メゾソプラノ・バリトン等）も長い名称優先で自動検出
      const allCandidateParts = [...new Set([
        ...Object.values(typeof ALL_GROUP_PARTS === 'object' ? ALL_GROUP_PARTS : {}).flat(),
        ...PARTS
      ])].sort((a, b) => b.length - a.length);
      const mentionedPart = allCandidateParts.find(pt => raw.includes(pt));
      const isPersonal = /(自分|わたし|私|個人|喉が|支えが)/.test(raw) && !mentionedPart;
      const scope = isPersonal ? 'personal' : (mentionedPart ? 'part' : 'all');
      const targetPart = isPersonal ? (profile?.part || '個人') : (mentionedPart || '全体');
      const songIds = targetSongIds.length ? targetSongIds : [resolvedSongId];

      songIds.forEach(sid => {
        rows.push({
          id: genId('memo'),
          practice_date: getTodayISO(),
          kind: 'song',
          song_id: sid,
          section: sec,
          measure_num: mInfo.num,
          scope,
          target_part: targetPart,
          author_id: currentUser?.id || null,
          author_name: profile?.nickname || '部員',
          author_role: profile?.role || 'member',
          raw_text: raw || '🎙️ 録音記録',
          summary: raw || '🎙️ 録音記録',
          status: 'active',
          adopted_to_plan: false,
          pinned: false,
          audio_url: audioUrl,
          audio_name: audioName,
          time_label: nowTimeStr()
        });
      });
    }

    const { error } = await sb.from('memos').insert(rows);
    if (error) {
      showToast(error.message, 'error');
      if (btn) { btn.disabled = false; btn.textContent = '✨ つぶやきを記録する'; }
      return;
    }
    db.memos = [...rows, ...db.memos];
    ui.lastSavedMemos = rows;
    ui.recDraftRaw = '';
    ui.recDraftSection = '';
    ui.recDraftDriveUrl = '';
    ui.recBlob = null;
    revokeRecPreviewUrl();
    renderView();
    showToast(`✨ ${rows.length}件記録しました！`, 'success');
  });
}

// ----------------------------------------------------------------------------
// 3. 画面②：💭 みんなのつぶやきを見る
// ----------------------------------------------------------------------------

function renderVoicesView() {
  const memos = db.memos || [];
  const songs = db.songs || [];
  const hasBasicPart = Boolean(profile?.part && PARTS.includes(profile.part));
  const myMainPart = hasBasicPart ? profile.part : '';
  const partTabLabel = (!isAdvisor() && hasBasicPart) ? myMainPart.slice(0, 3) : 'パート';
  const mySongParts = profile?.song_parts || {};
  const allList = memos.filter(m => m.kind !== 'exercise' && m.scope === 'all');
  const partList = memos.filter(m => {
    if (m.kind === 'exercise' || m.scope !== 'part') return false;
    if (isAdvisor() || !hasBasicPart) return true;
    const assigned = mySongParts[m.song_id];
    if (assigned && assigned !== '__none__' && m.target_part === assigned) return true;
    return m.target_part === myMainPart || String(m.target_part || '').startsWith(myMainPart);
  });
  const personalList = memos.filter(m => m.kind !== 'exercise' && m.scope === 'personal' && m.author_id === currentUser?.id);
  const exList = memos.filter(m => m.kind === 'exercise' || m.scope === 'exercise');

  const p = ui.voicesPerspective;
  const shown = p === 'all' ? allList : (p === 'part' ? partList : (p === 'personal' ? personalList : exList));

  return `
    <div class="space-y-3.5 animate-fade">
      <div class="grid grid-cols-4 gap-1 bg-white p-1.5 rounded-2xl border border-slate-200 shadow-sm">
        <button type="button" data-vpersp="all" class="vpersp-btn py-2 px-1 rounded-xl text-[11px] font-extrabold ${p === 'all' ? 'bg-navy-900 text-white' : 'text-slate-600'}">🏫 全体(${allList.filter(m => m.status !== 'cleared').length})</button>
        <button type="button" data-vpersp="part" class="vpersp-btn py-2 px-1 rounded-xl text-[11px] font-extrabold truncate ${p === 'part' ? 'bg-violet-600 text-white' : 'text-slate-600'}">🎵 ${esc(partTabLabel)}(${partList.filter(m => m.status !== 'cleared').length})</button>
        <button type="button" data-vpersp="personal" class="vpersp-btn py-2 px-1 rounded-xl text-[11px] font-extrabold ${p === 'personal' ? 'bg-indigo-600 text-white' : 'text-slate-600'}">👤 個人(${personalList.filter(m => m.status !== 'cleared').length})</button>
        <button type="button" data-vpersp="exercise" class="vpersp-btn py-2 px-1 rounded-xl text-[11px] font-extrabold ${p === 'exercise' ? 'bg-emerald-600 text-white' : 'text-slate-600'}">🤸 体操(${exList.length})</button>
      </div>

      <div class="space-y-2">
        ${shown.length ? shown.map(m => {
          const songTitle = songs.find(s => s.id === m.song_id)?.title || '';
          const isCleared = m.status === 'cleared';
          const canManage = typeof canManageMemo === 'function' ? canManageMemo(m) : canEditPartPlan();
          return `
            <article class="p-3.5 rounded-3xl bg-white border ${isCleared ? 'border-slate-200 opacity-65' : 'border-slate-200 shadow-sm'} space-y-2">
              <div class="flex items-center justify-between gap-2 flex-wrap">
                <div class="flex items-center gap-1.5 flex-wrap">
                  ${m.kind !== 'exercise' ? `<span class="px-2 py-0.5 rounded-lg bg-navy-900 text-amber-300 text-[10px] font-extrabold">${esc(parseMeasureInfo(m.section).badge)}</span>` : '<span class="px-2 py-0.5 rounded-lg bg-emerald-600 text-white text-[10px] font-extrabold">🤸 体操・発声</span>'}
                  ${songTitle ? `<span class="px-2 py-0.5 rounded-lg bg-indigo-50 text-indigo-800 text-[10px] font-extrabold">${esc(songTitle)}</span>` : ''}
                  ${m.scope === 'part' && m.target_part ? `<span class="px-2 py-0.5 rounded-lg bg-violet-50 text-violet-800 text-[10px] font-extrabold">${esc(m.target_part)}</span>` : ''}
                  ${m.pinned ? '<span class="px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 text-[9px] font-extrabold">⭐ 重要</span>' : ''}
                  ${(!canManage && isCleared) ? '<span class="px-1.5 py-0.5 rounded bg-slate-200 text-slate-600 text-[9px] font-extrabold">解決済</span>' : ''}
                </div>
                <span class="text-[10px] text-slate-400">${esc(m.author_name)}・${esc(m.time_label || formatShortDate(m.practice_date))}</span>
              </div>
              <p class="text-xs font-bold text-slate-900 leading-relaxed ${isCleared ? 'line-through text-slate-500' : ''}">${esc(m.summary || m.raw_text)}</p>
              ${renderMediaPlayerHTML(m)}
              ${canManage ? `
                <div class="flex justify-end gap-1.5 pt-1 border-t border-slate-100">
                  <button type="button" data-pin-memo="${esc(m.id)}" class="pin-memo-btn px-2 py-1 rounded-xl text-[10px] font-extrabold ${m.pinned ? 'bg-amber-100 text-amber-900' : 'bg-slate-100 text-slate-600'}">${m.pinned ? '⭐ ピン解除' : '☆ ピン留め'}</button>
                  ${m.kind !== 'exercise' ? `<button type="button" data-clear-memo="${esc(m.id)}" class="clear-memo-btn px-2.5 py-1 rounded-xl text-[10px] font-extrabold ${isCleared ? 'bg-slate-100 text-slate-600' : 'bg-emerald-50 text-emerald-800'}">${isCleared ? '↩️ 未解決に戻す' : '✅ クリア済'}</button>` : ''}
                </div>
              ` : ''}
            </article>
          `;
        }).join('') : '<div class="p-6 rounded-3xl bg-white border border-slate-200 text-center text-xs text-slate-400">この視点のつぶやきはまだありません</div>'}
      </div>
    </div>
  `;
}

function bindVoicesEvents() {
  document.querySelectorAll('.vpersp-btn').forEach(b => b.addEventListener('click', () => {
    ui.voicesPerspective = b.dataset.vpersp;
    renderView();
  }));
  document.querySelectorAll('.toggle-play-btn').forEach(b => b.addEventListener('click', () => {
    const id = b.dataset.togglePlay;
    ui.playingMemoId = ui.playingMemoId === id ? '' : id;
    renderView();
  }));
  document.querySelectorAll('.pin-memo-btn').forEach(b => b.addEventListener('click', async () => {
    if (!sb) return;
    const id = b.dataset.pinMemo;
    const m = db.memos.find(x => x.id === id);
    if (!m) return;
    const next = !m.pinned;
    const { error } = await sb.from('memos').update({ pinned: next }).eq('id', id);
    if (error) { showToast(error.message, 'error'); return; }
    m.pinned = next;
    renderView();
  }));
  document.querySelectorAll('.clear-memo-btn').forEach(b => b.addEventListener('click', async () => {
    if (!sb) return;
    const id = b.dataset.clearMemo;
    const m = db.memos.find(x => x.id === id);
    if (!m) return;
    const next = m.status === 'cleared' ? 'active' : 'cleared';
    const { error } = await sb.from('memos').update({ status: next }).eq('id', id);
    if (error) { showToast(error.message, 'error'); return; }
    m.status = next;
    renderView();
  }));
}

// ----------------------------------------------------------------------------
// 4. 画面③：📖 練習日誌・過去検索（タイムライン表示対応）
// ----------------------------------------------------------------------------

function renderDiaryAndSearchView() {
  const targetDate = ui.diaryDate || getTodayISO();
  const dp = db.dailyPlans[targetDate] || { date: targetDate, goal: 'この日の練習記録はありません', timetable: [], actual_log: '' };
  const ex = db.exercises[targetDate] || { date: targetDate, items: [] };
  const dayMemos = (db.memos || []).filter(m => String(m.practice_date || '').slice(0, 10) === targetDate);
  const songs = db.songs || [];

  const q = (ui.searchQuery || '').trim().toLowerCase();
  const searchResults = (db.memos || []).filter(m => {
    if (!ui.searchShowCleared && m.status === 'cleared') return false;
    if (ui.searchOnlyMedia && !m.audio_url) return false;
    if (ui.searchSongId && m.song_id !== ui.searchSongId) return false;
    if (ui.searchPart && m.target_part !== ui.searchPart && !String(m.target_part || '').startsWith(ui.searchPart)) return false;
    if (q) {
      const hay = `${m.summary || ''} ${m.raw_text || ''} ${m.section || ''} ${m.author_name || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const durText = (dp.practice_start && dp.practice_end) ? formatDur(dp.practice_start, dp.practice_end) : '';
  const absenceCardHtml = typeof renderDateAbsenceSummaryCard === 'function'
    ? renderDateAbsenceSummaryCard(targetDate, `🗓️ ${formatShortDate(targetDate)} の欠席・遅刻・早退`, false)
    : '';

  return `
    <div class="space-y-3.5 animate-fade">
      <div class="grid grid-cols-2 gap-1.5 bg-white p-1.5 rounded-2xl border border-slate-200 shadow-sm">
        <button type="button" data-diary-sub="diary" class="diary-sub-btn py-2 rounded-xl text-xs font-extrabold ${ui.diarySubTab === 'diary' ? 'bg-navy-900 text-white' : 'text-slate-600'}">📖 日別練習日誌</button>
        <button type="button" data-diary-sub="search" class="diary-sub-btn py-2 rounded-xl text-xs font-extrabold ${ui.diarySubTab === 'search' ? 'bg-indigo-600 text-white' : 'text-slate-600'}">🔍 過去つぶやき・録音検索</button>
      </div>

      ${ui.diarySubTab === 'search' ? `
        <section class="bg-white rounded-3xl border border-slate-200 p-4 space-y-2.5 shadow-sm">
          <div class="relative">
            <input id="arch-q" type="text" value="${esc(ui.searchQuery)}" placeholder="🔍 キーワード（例：ブレス、24小節、子音...）"
              class="w-full pl-3.5 pr-9 py-2.5 rounded-2xl bg-slate-50 border border-slate-200 text-xs font-bold focus:outline-none focus:ring-2 focus:ring-indigo-500">
            ${ui.searchQuery ? `<button type="button" id="arch-clear-q" class="absolute right-2 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-slate-200 text-slate-600 text-xs font-bold">×</button>` : ''}
          </div>
          <div class="grid grid-cols-2 gap-1.5">
            <select id="arch-song" class="px-2.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold">
              <option value="">🎼 すべての曲</option>
              ${songs.map(s => `<option value="${esc(s.id)}" ${ui.searchSongId === s.id ? 'selected' : ''}>${esc(s.title)}</option>`).join('')}
            </select>
            <select id="arch-part" class="px-2.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold">
              <option value="">🎵 すべてのパート</option>
              <option value="全体" ${ui.searchPart === '全体' ? 'selected' : ''}>🏫 全体</option>
              ${PARTS.map(pt => `<option value="${pt}" ${ui.searchPart === pt ? 'selected' : ''}>${pt}</option>`).join('')}
            </select>
          </div>
          <div class="flex items-center justify-between gap-2 text-[11px] font-bold text-slate-600">
            <label class="flex items-center gap-1.5"><input id="arch-media" type="checkbox" ${ui.searchOnlyMedia ? 'checked' : ''}> 🎙️ 録音・動画ありのみ</label>
            <label class="flex items-center gap-1.5"><input id="arch-cleared" type="checkbox" ${ui.searchShowCleared ? 'checked' : ''}> クリア済も含む</label>
          </div>
        </section>

        <div class="space-y-2">
          <p class="px-1 text-[11px] font-extrabold text-slate-500">検索結果：${searchResults.length}件</p>
          ${searchResults.slice(0, 60).map(m => {
            const st = songs.find(s => s.id === m.song_id)?.title || '';
            return `
              <article class="p-3.5 rounded-3xl bg-white border border-slate-200 space-y-1.5">
                <div class="flex items-center justify-between gap-2 flex-wrap text-[10px]">
                  <div class="flex items-center gap-1.5 flex-wrap">
                    <span class="px-2 py-0.5 rounded bg-slate-800 text-white font-extrabold">${formatShortDate(m.practice_date)}</span>
                    ${st ? `<span class="px-2 py-0.5 rounded bg-indigo-50 text-indigo-800 font-extrabold">${esc(st)}</span>` : ''}
                    <span class="px-2 py-0.5 rounded bg-amber-100 text-amber-950 font-extrabold">${esc(parseMeasureInfo(m.section).badge)}</span>
                  </div>
                  <span class="text-slate-400">${esc(m.author_name)}</span>
                </div>
                <p class="text-xs font-bold text-slate-900">${esc(m.summary || m.raw_text)}</p>
                ${renderMediaPlayerHTML(m)}
              </article>
            `;
          }).join('')}
        </div>
      ` : `
        <section class="bg-white rounded-3xl border border-slate-200 p-3.5 flex items-center justify-between gap-2 shadow-sm">
          <button type="button" id="diary-prev-btn" class="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-extrabold">◀ 前日</button>
          <input id="diary-date-in" type="date" value="${esc(targetDate)}" class="px-3 py-1.5 rounded-xl bg-indigo-50 border border-indigo-200 text-xs font-extrabold text-indigo-950">
          <button type="button" id="diary-next-btn" class="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-extrabold">翌日 ▶</button>
        </section>

        ${absenceCardHtml}

        <section class="bg-white rounded-3xl border border-slate-200 p-4 space-y-3 shadow-sm">
          <div class="flex items-center justify-between gap-2 flex-wrap">
            <h3 class="text-xs font-extrabold text-slate-900">📋 ${formatJPDate(targetDate)} の予定＆時間の流れ</h3>
            ${(dp.practice_start && dp.practice_end) ? `<span class="px-2 py-0.5 rounded-lg bg-navy-900 text-white text-[10px] font-extrabold">🕒 ${esc(dp.practice_start)}〜${esc(dp.practice_end)}${durText ? `（${esc(durText)}）` : ''}</span>` : ''}
          </div>
          <p class="text-xs font-bold text-indigo-950 bg-indigo-50/70 p-3 rounded-2xl">🎯 ゴール：${esc(dp.goal || '記録なし')}</p>

          ${(dp.timetable && dp.timetable.length) ? `
            <div class="relative pl-4 space-y-2 before:content-[''] before:absolute before:left-1.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-indigo-200">
              ${dp.timetable.map(s => {
                const slotRange = s.time || (s.startTime && s.endTime ? `${s.startTime}-${s.endTime}` : '');
                const slotDur = (s.startTime && s.endTime) ? formatDur(s.startTime, s.endTime) : '';
                const isEx = s.typeId === 'exercise' || /体操|発声/.test(s.title || '');
                const isPart = s.typeId === 'part' || /パート/.test(s.title || '');
                const dotCls = isEx ? 'bg-emerald-600' : (isPart ? 'bg-violet-600' : 'bg-indigo-600');
                return `
                  <div class="relative">
                    <span class="absolute -left-[13px] top-2.5 w-2.5 h-2.5 rounded-full ${dotCls} ring-2 ring-white"></span>
                    <div class="p-2.5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-0.5">
                      <div class="flex items-center justify-between gap-2">
                        <span class="text-[10px] font-extrabold text-navy-900">${esc(slotRange || '時間未設定')}</span>
                        ${slotDur ? `<span class="px-1.5 py-0.5 rounded bg-white border border-slate-200 text-[9px] font-extrabold text-slate-500">${esc(slotDur)}</span>` : ''}
                      </div>
                      <p class="text-xs font-extrabold text-slate-900">${esc(s.title)}</p>
                      ${s.detail ? `<p class="text-[11px] text-slate-600">${esc(s.detail)}</p>` : ''}
                    </div>
                  </div>
                `;
              }).join('')}
            </div>
          ` : '<p class="text-[11px] text-slate-400">この日のタイムテーブルは登録されていません</p>'}

          ${(ex.items && ex.items.length) ? `
            <div class="p-2.5 rounded-2xl bg-emerald-50/60 border border-emerald-200 text-[11px] text-emerald-950 leading-relaxed">
              <strong>🤸 発声・体操：</strong>${ex.items.map(i => `${esc(i.name)}(${esc(i.min || `${i.minNum || 5}分`)})`).join(' ／ ')}
            </div>
          ` : ''}
        </section>

        <section class="bg-white rounded-3xl border border-slate-200 p-4 space-y-2.5 shadow-sm">
          <h3 class="text-xs font-extrabold text-slate-900">✍️ 実施記録・振り返りメモ</h3>
          <textarea id="diary-actual-in" rows="3" ${canEditPlan() ? '' : 'readonly'} placeholder="実際にやったこと・変更点・反省など（幹部・顧問が追記できます）"
            class="w-full p-3 rounded-2xl bg-slate-50 border border-slate-200 text-xs leading-relaxed">${esc(dp.actual_log || '')}</textarea>
          ${canEditPlan() ? `<button type="button" id="save-diary-log-btn" class="w-full py-2.5 rounded-2xl bg-navy-900 text-white text-xs font-extrabold">💾 日誌メモを保存する</button>` : ''}
        </section>

        <section class="space-y-2">
          <h3 class="px-1 text-xs font-extrabold text-slate-700">💭 この日のつぶやき・録音（${dayMemos.length}件）</h3>
          ${dayMemos.length ? dayMemos.map(m => `
            <article class="p-3.5 rounded-3xl bg-white border border-slate-200 space-y-1.5">
              <div class="flex justify-between text-[10px]">
                <span class="font-extrabold text-indigo-800">${esc(songs.find(s => s.id === m.song_id)?.title || '体操・全体')} ${m.section ? `(${esc(m.section)})` : ''}</span>
                <span class="text-slate-400">${esc(m.author_name)}</span>
              </div>
              <p class="text-xs text-slate-800">${esc(m.summary || m.raw_text)}</p>
              ${renderMediaPlayerHTML(m)}
            </article>
          `).join('') : '<p class="text-center text-xs text-slate-400 py-5 bg-white rounded-3xl border border-slate-200">この日のつぶやきはありません</p>'}
        </section>
      `}
    </div>
  `;
}

function bindDiaryAndSearchEvents() {
  document.querySelectorAll('.diary-sub-btn').forEach(b => b.addEventListener('click', () => {
    ui.diarySubTab = b.dataset.diarySub;
    renderView();
  }));
  document.getElementById('diary-date-in')?.addEventListener('change', e => {
    ui.diaryDate = e.target.value;
    renderView();
  });
  document.getElementById('diary-prev-btn')?.addEventListener('click', () => {
    const cur = new Date((ui.diaryDate || getTodayISO()) + 'T00:00:00');
    cur.setDate(cur.getDate() - 1);
    ui.diaryDate = `${cur.getFullYear()}-${String(cur.getMonth() + 1).padStart(2, '0')}-${String(cur.getDate()).padStart(2, '0')}`;
    renderView();
  });
  document.getElementById('diary-next-btn')?.addEventListener('click', () => {
    const cur = new Date((ui.diaryDate || getTodayISO()) + 'T00:00:00');
    cur.setDate(cur.getDate() + 1);
    ui.diaryDate = `${cur.getFullYear()}-${String(cur.getMonth() + 1).padStart(2, '0')}-${String(cur.getDate()).padStart(2, '0')}`;
    renderView();
  });
  document.getElementById('save-diary-log-btn')?.addEventListener('click', async () => {
    if (!sb) return;
    const d = ui.diaryDate || getTodayISO();
    const actual_log = document.getElementById('diary-actual-in')?.value.trim() || '';
    const existing = db.dailyPlans[d] || { date: d, status: 'approved', goal: '' };
    const row = { ...existing, date: d, actual_log, updated_at: new Date().toISOString() };
    const { error } = await sb.from('daily_plans').upsert(row);
    if (error) { showToast(error.message, 'error'); return; }
    db.dailyPlans[d] = row;
    showToast('💾 日誌メモを保存しました', 'success');
  });
  document.querySelectorAll('.toggle-play-btn').forEach(b => b.addEventListener('click', () => {
    const id = b.dataset.togglePlay;
    ui.playingMemoId = ui.playingMemoId === id ? '' : id;
    renderView();
  }));

  // 日本語IME変換中は再描画を待ち、変換確定後に絞り込む
  const archQ = document.getElementById('arch-q');
  if (archQ) {
    let isComposing = false;
    const applyArchSearch = target => {
      const nextVal = target.value;
      if (ui.searchQuery === nextVal) return;
      const pos = target.selectionStart;
      ui.searchQuery = nextVal;
      renderView();
      const nextEl = document.getElementById('arch-q');
      if (nextEl) {
        nextEl.focus();
        if (typeof pos === 'number') {
          try { nextEl.setSelectionRange(pos, pos); } catch (_) {}
        }
      }
    };
    archQ.addEventListener('compositionstart', () => {
      isComposing = true;
    });
    archQ.addEventListener('compositionend', e => {
      isComposing = false;
      applyArchSearch(e.target);
    });
    archQ.addEventListener('input', e => {
      if (isComposing || e.isComposing) return;
      applyArchSearch(e.target);
    });
  }

  document.getElementById('arch-clear-q')?.addEventListener('click', () => {
    ui.searchQuery = '';
    renderView();
    document.getElementById('arch-q')?.focus();
  });

  document.getElementById('arch-song')?.addEventListener('change', e => { ui.searchSongId = e.target.value; renderView(); });
  document.getElementById('arch-part')?.addEventListener('change', e => { ui.searchPart = e.target.value; renderView(); });
  document.getElementById('arch-media')?.addEventListener('change', e => { ui.searchOnlyMedia = e.target.checked; renderView(); });
  document.getElementById('arch-cleared')?.addEventListener('change', e => { ui.searchShowCleared = e.target.checked; renderView(); });
}

// ----------------------------------------------------------------------------
// 5. 画面レジストリへ登録
// ----------------------------------------------------------------------------
window.ChoirViews.record = {
  title: '✏️ つぶやく・録音する',
  render: renderRecordView,
  bind: bindRecordEvents
};

window.ChoirViews.voices = {
  title: '💭 みんなのつぶやきを見る',
  render: renderVoicesView,
  bind: bindVoicesEvents
};

window.ChoirViews.diary = {
  title: '📖 練習日誌・過去検索',
  render: renderDiaryAndSearchView,
  bind: bindDiaryAndSearchEvents
};
// ============================================================================
// End of js/record_diary.js

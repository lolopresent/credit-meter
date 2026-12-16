// 🪙 크레딧 미터 — 입력창 위에 AI 크레딧 남은 양(%)을 한 줄로 보여줌
(() => {
    const NAME = 'credit_meter';
    const DEFAULTS = { subDay: 0,
        enabled: true,
        relay: '',
        everyMin: 5,
        effort: 'low',
        cacheGuard: true,
    };
    const EFFORTS = [
        ['off', 'none'],
        ['low', 'low'],
        ['medium', 'medium'],
        ['high', 'high'],
    ];

    const ctx = () => window.SillyTavern?.getContext?.();
    let state = { last: null, error: '', loading: false, at: 0 };
    let timer = null;
    let afterMsgTimer = null;

    function settings() {
        const c = ctx();
        if (!c.extensionSettings[NAME]) c.extensionSettings[NAME] = {};
        const s = c.extensionSettings[NAME];
        for (const [k, v] of Object.entries(DEFAULTS)) if (s[k] === undefined) s[k] = v;
        if (!EFFORTS.some(([v]) => v === s.effort)) s.effort = 'low';
        return s;
    }
    const save = () => ctx().saveSettingsDebounced();

    // The API key stays on this device only (never in extensionSettings, which is saved on the server).
    const KEY_STORE = 'credit_meter_key';
    function getKey() {
        try { return localStorage.getItem(KEY_STORE) || ''; } catch { return ''; }
    }
    function setKey(v) {
        try { v ? localStorage.setItem(KEY_STORE, v) : localStorage.removeItem(KEY_STORE); } catch { /* storage blocked */ }
    }
    function migrateKey() {
        const s = settings();
        if (s.key) {
            if (!getKey()) setKey(String(s.key).trim());
            delete s.key;
            save();
        }
    }

    const fmt = (n) => (n == null ? '?' : Math.round(n).toLocaleString('ko-KR'));

    // ---------- 막대 ----------
    function ensureBar() {
        let bar = document.getElementById('cpm-bar');
        if (bar) return bar;
        const sendForm = document.getElementById('send_form');
        if (!sendForm?.parentElement) return null;
        bar = document.createElement('div');
        bar.id = 'cpm-bar';
        bar.title = '눌러서 자세히 보기';
        bar.innerHTML = `
            <span class="cpm-ico">🪙</span>
            <span class="cpm-track"><span class="cpm-fill"></span></span>
            <span class="cpm-text">크레딧 확인 중…</span>
            <span class="cpm-dday" hidden></span>`;
        sendForm.parentElement.insertBefore(bar, sendForm);
        bar.addEventListener('click', async () => { await refresh(true); showDetail(); });
        return bar;
    }

    function render() { renderBar(); paintStatus(); }
    function renderBar() {
        const s = settings();
        let bar = document.getElementById('cpm-bar');
        if (!s.enabled) { bar?.remove(); return; }
        bar = ensureBar();
        if (!bar) return;
        const text = bar.querySelector('.cpm-text');
        const fill = bar.querySelector('.cpm-fill');
        bar.classList.remove('cpm-warn', 'cpm-low', 'cpm-err', 'cpm-loading');
        if (state.loading) bar.classList.add('cpm-loading');

        if (!getKey() || !s.relay) {
            text.textContent = '확장 설정에서 서버 주소와 API 키를 넣어 주세요';
            fill.style.width = '0%';
            bar.classList.add('cpm-err');
            return;
        }
        if (state.error && !state.last) {
            text.textContent = state.error;
            fill.style.width = '0%';
            bar.classList.add('cpm-err');
            return;
        }
        const u = state.last;
        if (!u) return;
        if (!u.ok || u.percent == null) {
            text.textContent = '못 읽었어요 (눌러서 자세히)';
            fill.style.width = '0%';
            bar.classList.add('cpm-err');
            return;
        }
        const pct = Math.max(0, Math.min(100, u.percent));
        fill.style.width = pct + '%';
        if (pct <= 10) bar.classList.add('cpm-low');
        else if (pct <= 25) bar.classList.add('cpm-warn');
        const bill = nextBilling(s.subDay);
        const dd = bill ? dday(bill) : '';
        const badge = bar.querySelector('.cpm-dday');
        badge.textContent = dd;
        badge.hidden = !dd;
        badge.classList.toggle('cpm-dday-soon', /^D-(DAY|[1-3])$/.test(dd));
        text.innerHTML = `${pct.toFixed(1)}<small>%</small>`;
    }

    // 다음 구독 결제일 (매달 N일, 그 달에 N일이 없으면 마지막 날)
    function nextBilling(n) {
        n = Number(n);
        if (!(n >= 1 && n <= 31)) return null;
        const now = new Date();
        const at = (y, m) => new Date(y, m, Math.min(n, new Date(y, m + 1, 0).getDate()));
        let d = at(now.getFullYear(), now.getMonth());
        const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        if (d < today) d = at(now.getFullYear(), now.getMonth() + 1);
        return d;
    }
    function dateKo(d) { return `${d.getMonth() + 1}월 ${d.getDate()}일`; }

    function dday(reset) {
        const d = reset ? new Date(reset) : null;
        if (!d || isNaN(d)) return '';
        const day = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate());
        const n = Math.round((day(d) - day(new Date())) / 86400000);
        return n > 0 ? `D-${n}` : 'D-DAY';
    }

    function resetKo(reset) {
        const d = reset ? new Date(reset) : null;
        if (!d || isNaN(d)) return '?';
        const h = d.getHours();
        const hh = h === 0 ? '자정' : h < 12 ? `오전 ${h}시` : h === 12 ? '낮 12시' : `오후 ${h - 12}시`;
        return `${d.getMonth() + 1}월 ${d.getDate()}일 ${hh} (${dday(reset)})`;
    }

    function showDetail() {
        const u = state.last;
        const when = state.at ? new Date(state.at).toLocaleTimeString('ko-KR', { hour: 'numeric', minute: '2-digit' }) : '-';
        const lines = ['<b>🪙 크레딧 미터</b>'];
        if (u?.ok && u.percent != null) {
            lines.push(
                `남은 양: <b>${Number(u.percent).toFixed(1)}%</b>`,
                u.entitlement ? `${fmt(u.remaining)} / ${fmt(u.entitlement)} 크레딧` : '',
                u.entitlement && u.remaining != null ? `이번 달 쓴 양: ${fmt(u.entitlement - u.remaining)} 크레딧` : '',
                `크레딧 다시 차는 날: ${resetKo(u.reset)}`,
                nextBilling(settings().subDay) ? `다음 구독 결제: ${dateKo(nextBilling(settings().subDay))} (${dday(nextBilling(settings().subDay))})` : '구독 결제일: 설정에서 넣어 주세요',
                u.overagePermitted ? '⚠️ 다 쓰면 추가 요금이 나갈 수 있어요' : '다 쓰면 멈춰요 (추가 요금 없음)',
                u.overage ? `초과 사용: ${fmt(u.overage)}` : '',
            );
        } else if (state.error) {
            lines.push(`오류: ${escapeHtml(state.error)}`);
        } else {
            lines.push('아직 숫자를 못 받았어요');
        }
        const ef = settings().effort;
        lines.push(`추론 강도: ${(EFFORTS.find(([v]) => v === ef) || [, ef])[1]}`);
        lines.push(`<small>마지막 확인 ${when}</small>`);
        const html = lines.filter(Boolean).join('<br>');
        const popup = ctx().callGenericPopup;
        if (popup) popup(html, 1 /* TEXT */);
        else alert(html.replace(/<br>/g, '\n').replace(/<[^>]+>/g, ''));
    }
    const escapeHtml = (t) => t.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

    // ---------- 가져오기 ----------
    async function refresh(manual = false) {
        const s = settings();
        const key = getKey();
        if (!s.enabled || !key || !s.relay) { render(); return; }
        if (state.loading) return;
        if (!manual && Date.now() - state.at < 20000) return;
        state.loading = true; render();
        try {
            const base = s.relay.replace(/\/+$/, '');
            const r = await fetch(`${base}/usage`, { headers: { authorization: `Bearer ${key}` }, cache: 'no-store' });
            const j = await r.json().catch(() => ({}));
            if (!r.ok) throw new Error(j?.error?.message || `HTTP ${r.status}`);
            const prev = state.last?.percent;
            state.last = j; state.error = '';
            warnIfCrossed(prev, j.percent);
        } catch (e) {
            state.error = String(e.message || e).slice(0, 120);
            if (manual) toastr?.error?.(state.error, '🪙 크레딧 미터');
        } finally {
            state.loading = false; state.at = Date.now(); render();
        }
    }

    function warnIfCrossed(prev, now) {
        if (prev == null || now == null) return;
        for (const t of [25, 10]) {
            if (prev > t && now <= t) toastr?.warning?.(`크레딧이 ${t}% 아래로 내려갔어요`, '🪙 크레딧 미터');
        }
    }

    function schedule() {
        clearInterval(timer);
        const min = Math.max(1, Number(settings().everyMin) || 5);
        timer = setInterval(() => { if (!document.hidden) refresh(); }, min * 60000);
    }

    // ---------- 설정 화면 ----------
    function paintStatus() {
        const box = document.getElementById('cpm-status');
        if (!box) return;
        const u = state.last;
        const num = box.querySelector('.cpm-st-num'), sub = box.querySelector('.cpm-st-sub'), fill = box.querySelector('.cpm-st-fill');
        if (!getKey() || !settings().relay) { num.textContent = '연결 전'; sub.textContent = '아래 연결에 키와 주소를 넣어 주세요'; fill.style.width = '0%'; return; }
        if (!u || !u.ok || u.percent == null) { num.textContent = state.loading ? '확인 중…' : '—'; sub.textContent = state.error || ''; fill.style.width = '0%'; return; }
        const pct = Math.max(0, Math.min(100, u.percent));
        num.innerHTML = `${pct.toFixed(1)}<small>% 남음</small>`;
        const parts = [];
        if (u.remaining != null && u.entitlement != null) parts.push(`${Math.round(u.remaining).toLocaleString()} / ${Math.round(u.entitlement).toLocaleString()}`);
        const bill = nextBilling(settings().subDay);
        if (bill) parts.push(`결제 ${dday(bill)}`);
        sub.textContent = parts.join(' · ');
        fill.style.width = pct + '%';
    }

    function addSettingsUI() {
        const s = settings();
        const host = document.getElementById('extensions_settings2') || document.getElementById('extensions_settings');
        if (!host || document.getElementById('cpm-settings')) return;
        const el = document.createElement('div');
        el.id = 'cpm-settings';
        el.innerHTML = `
        <div class="inline-drawer">
          <div class="inline-drawer-toggle inline-drawer-header">
            <b>🪙 크레딧 미터</b>
            <div class="inline-drawer-icon fa-solid fa-circle-chevron-down down"></div>
          </div>
          <div class="inline-drawer-content">
            <div id="cpm-status" class="cpm-card cpm-status">
              <div class="cpm-st-top">
                <div><div class="cpm-st-num">—</div><div class="cpm-st-sub"></div></div>
                <div id="cpm-test" class="cpm-pill" title="지금 확인">↻</div>
              </div>
              <div class="cpm-st-track"><span class="cpm-st-fill"></span></div>
            </div>

            <div class="cpm-card">
              <label class="cpm-line"><span>입력창 위에 막대 보이기</span><input type="checkbox" id="cpm-enabled" class="cpm-switch"></label>
              <label class="cpm-line"><span>구독 결제일</span><span class="cpm-inline">매달 <input id="cpm-subday" type="number" min="1" max="31" placeholder="16"> 일</span></label>
              <label class="cpm-line"><span>자동 새로고침</span><span class="cpm-inline"><input id="cpm-every" type="number" min="1" max="60"> 분</span></label>
            </div>

            <div class="cpm-card">
              <div class="cpm-title">추론 강도</div>
              <div id="cpm-effort" class="cpm-seg">${EFFORTS.map(([v, t]) => `<div class="cpm-seg-btn" data-v="${v}">${t}</div>`).join('')}</div>
              <div class="cpm-hint">한 번 고르면 바꿀 때까지 유지돼요 · 높을수록 크레딧이 빨리 줄어요 · <b>low</b> 추천<br>none은 아무것도 안 붙여서 모델 기본값대로 생각해요</div>
            </div>

            <div class="cpm-card">
              <label class="cpm-line"><span>캐시 지키기</span><input type="checkbox" id="cpm-guard" class="cpm-switch"></label>
              <div class="cpm-hint">매 턴 바뀌는 기록(관계 장부 등)을 뒤로 옮겨서 캐시가 잘 먹게 해요</div>
            </div>

            <details class="cpm-card cpm-conn">
              <summary><span class="cpm-title">연결</span><span class="cpm-conn-state"></span></summary>
              <div class="cpm-field"><span>API 키</span><input id="cpm-key" type="password" autocomplete="off" placeholder="gho_..."></div>
              <div class="cpm-field"><span>서버 주소</span><input id="cpm-relay" type="text" placeholder="https://…/v1"></div>
              <div class="cpm-hint">키는 이 기기 브라우저에만 저장되고, 위 서버 주소로만 보내져요</div>
            </details>
          </div>
        </div>`;
        host.appendChild(el);
        const $ = (id) => el.querySelector('#' + id);
        const paintConn = () => {
            const ok = !!getKey() && !!s.relay;
            const st = el.querySelector('.cpm-conn-state');
            st.textContent = ok ? '연결됨' : '설정 필요';
            st.classList.toggle('ok', ok);
        };
        $('cpm-enabled').checked = !!s.enabled;
        $('cpm-key').value = getKey();
        $('cpm-relay').value = s.relay;
        $('cpm-every').value = s.everyMin;
        if (!getKey() || !s.relay) el.querySelector('.cpm-conn').open = true;
        paintConn();
        $('cpm-enabled').addEventListener('change', (e) => { s.enabled = e.target.checked; save(); render(); refresh(true); });
        $('cpm-key').addEventListener('change', (e) => { setKey(e.target.value.trim()); state.last = null; paintConn(); refresh(true); });
        $('cpm-relay').addEventListener('change', (e) => { s.relay = e.target.value.trim(); save(); paintConn(); refresh(true); });
        $('cpm-every').addEventListener('change', (e) => { s.everyMin = Math.max(1, Number(e.target.value) || 5); e.target.value = s.everyMin; save(); schedule(); });
        $('cpm-subday').value = s.subDay || '';
        $('cpm-subday').addEventListener('change', (e) => {
            const n = Math.round(Number(e.target.value));
            s.subDay = n >= 1 && n <= 31 ? n : 0;
            e.target.value = s.subDay || '';
            save(); render();
        });
        $('cpm-test').addEventListener('click', () => refresh(true));
        const paintEffort = () => el.querySelectorAll('.cpm-seg-btn').forEach((b) => b.classList.toggle('active', b.dataset.v === s.effort));
        paintEffort();
        $('cpm-guard').checked = s.cacheGuard !== false;
        $('cpm-guard').addEventListener('change', (e) => { s.cacheGuard = e.target.checked; save(); });
        $('cpm-effort').addEventListener('click', (e) => {
            const btn = e.target.closest('.cpm-seg-btn');
            if (!btn) return;
            s.effort = btn.dataset.v; save(); paintEffort();
            toastr?.info?.(s.effort === 'off' ? '추론 강도를 따로 붙이지 않아요 (모델 기본값)' : `추론 강도를 ${btn.textContent}(으)로 고정했어요`, '🪙 크레딧 미터');
        });
        paintStatus();
    }

    // ---------- 캐시 지키기 ----------
    // Blocks that change every turn (e.g. Memoria's relationship ledger) break the prompt cache for
    // everything after them. If one sits before the chat history, move it to the front of the last
    // user message so the long prefix (system prompt + history) stays identical between turns.
    const VOLATILE = [
        /\s*\[以下为参考记录[^\]]*\]\s*<relationships\b[\s\S]*?(?:<\/relationships>|$)/,
        /\s*<relationships\b[\s\S]*?(?:<\/relationships>|$)/,
    ];
    function guardCache(data) {
        if (settings().cacheGuard === false) return;
        const msgs = data?.messages;
        if (!Array.isArray(msgs) || msgs.length < 3) return;
        let last = -1;
        for (let i = msgs.length - 1; i >= 0; i--) {
            if (msgs[i]?.role === 'user' && typeof msgs[i].content === 'string') { last = i; break; }
        }
        if (last < 1) return;
        const moved = [];
        for (let i = 0; i < last; i++) {
            const m = msgs[i];
            if (typeof m?.content !== 'string') continue;
            for (const re of VOLATILE) {
                const hit = m.content.match(re);
                if (!hit) continue;
                // Only move blocks that sit well before the end of the prompt (otherwise they're harmless).
                m.content = (m.content.slice(0, hit.index) + m.content.slice(hit.index + hit[0].length)).trimEnd();
                moved.push(hit[0].trim());
                break;
            }
        }
        if (!moved.length) return;
        msgs[last].content = moved.join('\n\n') + '\n\n' + msgs[last].content;
        console.debug('[크레딧 미터] 캐시 지키기: 바뀌는 기록을 마지막 메시지 앞으로 옮김', moved.length);
    }

    // ---------- 추론 강도 고정 ----------
    function applyEffort(data) {
        const e = settings().effort;
        if (!data || !e || e === 'off') return;
        data.reasoning_effort = e;
        if (data.chat_completion_source !== 'custom') return;
        // Custom 연결은 '추가 본문'에 넣어야 실제로 전송됨
        const body = String(data.custom_include_body || '').trim();
        if (body.startsWith('{')) {
            try {
                const o = JSON.parse(body);
                o.reasoning_effort = e;
                data.custom_include_body = JSON.stringify(o);
                return;
            } catch { /* YAML로 처리 */ }
        }
        const kept = body.split('\n').filter((l) => !/^\s*reasoning_effort\s*:/.test(l)).join('\n').trim();
        data.custom_include_body = (kept ? kept + '\n' : '') + `reasoning_effort: ${e}`;
    }

    // ---------- 번역 확장(Interpres) 도우미 ----------
    // "이전 메시지 더 보기"로 불러온 옛 메시지에는 Interpres가 버튼을 안 붙인다.
    // Interpres 자신의 처리기를 없는 메시지 번호(-1)로 불러, 번역은 하지 않고 버튼만 다시 붙이게 한다.
    function fixInterpres() {
        const c = ctx();
        const ev = c?.eventSource, T = c?.event_types || c?.eventTypes;
        const list = ev?.events?.[T?.CHARACTER_MESSAGE_RENDERED];
        if (!Array.isArray(list)) return;
        for (const fn of list) {
            let src = '';
            try { src = Function.prototype.toString.call(fn); } catch { continue; }
            if (src.includes('decorateMessages') && src.includes('translateIncoming')) {
                Promise.resolve().then(() => fn.call(ev, -1)).catch(() => {});
                return;
            }
        }
    }
    let interpTimer = null;
    const fixInterpresSoon = () => { clearTimeout(interpTimer); interpTimer = setTimeout(fixInterpres, 300); };

    // ---------- 시작 ----------
    function init() {
        const c = ctx();
        if (!c) return setTimeout(init, 500);
        settings();
        migrateKey();
        addSettingsUI();
        render();
        refresh(true);
        schedule();
        const ev = c.eventSource, T = c.event_types || c.eventTypes;
        if (ev && T) {
            const later = () => { clearTimeout(afterMsgTimer); afterMsgTimer = setTimeout(() => refresh(true), 4000); };
            ev.on(T.MESSAGE_RECEIVED, later);
            ev.on(T.CHAT_CHANGED, () => setTimeout(render, 300));
            if (T.CHAT_COMPLETION_SETTINGS_READY) {
                ev.on(T.CHAT_COMPLETION_SETTINGS_READY, applyEffort);
                ev.on(T.CHAT_COMPLETION_SETTINGS_READY, guardCache);
            }
            if (T.MORE_MESSAGES_LOADED) ev.on(T.MORE_MESSAGES_LOADED, fixInterpresSoon);
        }
        // 이벤트가 없는 버전 대비: 채팅에 메시지가 새로 끼워지면 확인
        const chatEl = document.getElementById('chat');
        if (chatEl) new MutationObserver((muts) => {
            if (muts.some((m) => [...m.addedNodes].some((n) => n.classList?.contains('mes') && !n.querySelector('.interp_msg_btn')))) fixInterpresSoon();
        }).observe(chatEl, { childList: true });
        document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
        // 다른 확장이 입력창 주변을 다시 그려도 막대가 사라지지 않게
        new MutationObserver(() => { if (settings().enabled && !document.getElementById('cpm-bar')) render(); })
            .observe(document.body, { childList: true, subtree: false });
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
})();

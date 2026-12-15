// 🪙 크레딧 미터 — 입력창 위에 AI 크레딧 남은 양(%)을 한 줄로 보여줌
(() => {
    const NAME = 'credit_meter';
    const DEFAULTS = {
        enabled: true,
        relay: '',
        key: '',
        everyMin: 5,
    };

    const ctx = () => window.SillyTavern?.getContext?.();
    let state = { last: null, error: '', loading: false, at: 0 };
    let timer = null;
    let afterMsgTimer = null;

    function settings() {
        const c = ctx();
        if (!c.extensionSettings[NAME]) c.extensionSettings[NAME] = {};
        const s = c.extensionSettings[NAME];
        for (const [k, v] of Object.entries(DEFAULTS)) if (s[k] === undefined) s[k] = v;
        return s;
    }
    const save = () => ctx().saveSettingsDebounced();

    const fmt = (n) => (n == null ? '?' : Math.round(n).toLocaleString('ko-KR'));

    function resetText(reset) {
        if (!reset) return '';
        const d = new Date(reset);
        if (isNaN(d)) return '';
        const days = Math.ceil((d - Date.now()) / 86400000);
        const md = `${d.getMonth() + 1}/${d.getDate()}`;
        return days <= 0 ? '곧 충전' : `${md} 충전(${days}일)`;
    }

    // ---------- 막대 ----------
    function ensureBar() {
        let bar = document.getElementById('cpm-bar');
        if (bar) return bar;
        const sendForm = document.getElementById('send_form');
        if (!sendForm?.parentElement) return null;
        bar = document.createElement('div');
        bar.id = 'cpm-bar';
        bar.title = '눌러서 새로고침 · 길게 누르면 자세히';
        bar.innerHTML = `
            <span class="cpm-ico">🪙</span>
            <span class="cpm-track"><span class="cpm-fill"></span></span>
            <span class="cpm-text">크레딧 확인 중…</span>`;
        sendForm.parentElement.insertBefore(bar, sendForm);
        bar.addEventListener('click', () => refresh(true));
        let press;
        bar.addEventListener('pointerdown', () => { press = setTimeout(showDetail, 600); });
        ['pointerup', 'pointerleave', 'pointercancel'].forEach((e) => bar.addEventListener(e, () => clearTimeout(press)));
        bar.addEventListener('contextmenu', (e) => { e.preventDefault(); showDetail(); });
        return bar;
    }

    function render() {
        const s = settings();
        let bar = document.getElementById('cpm-bar');
        if (!s.enabled) { bar?.remove(); return; }
        bar = ensureBar();
        if (!bar) return;
        const text = bar.querySelector('.cpm-text');
        const fill = bar.querySelector('.cpm-fill');
        bar.classList.remove('cpm-warn', 'cpm-low', 'cpm-err', 'cpm-loading');
        if (state.loading) bar.classList.add('cpm-loading');

        if (!s.key || !s.relay) {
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
            text.textContent = '남은 양을 못 읽었어요 (길게 눌러 자세히)';
            fill.style.width = '0%';
            bar.classList.add('cpm-err');
            return;
        }
        const pct = Math.max(0, Math.min(100, u.percent));
        fill.style.width = pct + '%';
        if (pct <= 10) bar.classList.add('cpm-low');
        else if (pct <= 25) bar.classList.add('cpm-warn');
        const amount = u.entitlement ? ` · ${fmt(u.remaining)}/${fmt(u.entitlement)}` : '';
        const over = u.overage ? ` · 초과 ${fmt(u.overage)}` : '';
        const rs = resetText(u.reset);
        text.textContent = `${pct.toFixed(pct < 10 ? 1 : 0)}% 남음${amount}${over}${rs ? ' · ' + rs : ''}`;
    }

    function showDetail() {
        const u = state.last;
        const when = state.at ? new Date(state.at).toLocaleTimeString('ko-KR') : '-';
        const lines = [
            `<b>🪙 크레딧 미터</b>`,
            `마지막 확인: ${when}`,
            u ? `플랜: ${u.plan ?? '?'} · 항목: ${u.key ?? '?'}` : '',
            u?.reset ? `충전일: ${u.reset}` : '',
            u?.overagePermitted ? '⚠️ 초과 사용(추가 과금) 허용됨' : '',
            state.error ? `오류: ${state.error}` : '',
            u ? `<details><summary>원본 데이터</summary><pre class="cpm-raw">${escapeHtml(JSON.stringify(u.raw?.quota_snapshots ?? u.raw ?? {}, null, 1))}</pre></details>` : '',
        ].filter(Boolean);
        const popup = ctx().callGenericPopup;
        if (popup) popup(lines.join('<br>'), 1 /* TEXT */);
        else alert(lines.join('\n').replace(/<[^>]+>/g, ''));
    }
    const escapeHtml = (t) => t.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

    // ---------- 가져오기 ----------
    async function refresh(manual = false) {
        const s = settings();
        if (!s.enabled || !s.key || !s.relay || state.loading) { render(); return; }
        if (!manual && Date.now() - state.at < 20000) return;
        state.loading = true; render();
        try {
            const base = s.relay.replace(/\/+$/, '');
            const r = await fetch(`${base}/usage`, { headers: { authorization: `Bearer ${s.key.trim()}` }, cache: 'no-store' });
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
            <label class="checkbox_label"><input type="checkbox" id="cpm-enabled"> 입력창 위에 보이기</label>
            <label for="cpm-key">API 키 (추출기로 받은 gho_… 키)</label>
            <input id="cpm-key" class="text_pole" type="password" autocomplete="off" placeholder="gho_...">
            <label for="cpm-relay">서버 주소</label>
            <input id="cpm-relay" class="text_pole" type="text" placeholder="https://…/v1">
            <label for="cpm-every">자동 새로고침 (분)</label>
            <input id="cpm-every" class="text_pole" type="number" min="1" max="60">
            <div class="cpm-row">
              <div id="cpm-test" class="menu_button">지금 확인</div>
            </div>
            <small>키는 이 SillyTavern 설정에만 저장되고, 중계 서버로만 보내져요. 답장을 받을 때마다 자동으로 다시 확인해요.</small>
          </div>
        </div>`;
        host.appendChild(el);
        const $ = (id) => el.querySelector('#' + id);
        $('cpm-enabled').checked = !!s.enabled;
        $('cpm-key').value = s.key;
        $('cpm-relay').value = s.relay;
        $('cpm-every').value = s.everyMin;
        $('cpm-enabled').addEventListener('change', (e) => { s.enabled = e.target.checked; save(); render(); refresh(true); });
        $('cpm-key').addEventListener('change', (e) => { s.key = e.target.value.trim(); save(); state.last = null; refresh(true); });
        $('cpm-relay').addEventListener('change', (e) => { s.relay = e.target.value.trim(); save(); refresh(true); });
        $('cpm-every').addEventListener('change', (e) => { s.everyMin = Math.max(1, Number(e.target.value) || 5); save(); schedule(); });
        $('cpm-test').addEventListener('click', () => refresh(true));
    }

    // ---------- 시작 ----------
    function init() {
        const c = ctx();
        if (!c) return setTimeout(init, 500);
        settings();
        addSettingsUI();
        render();
        refresh(true);
        schedule();
        const ev = c.eventSource, T = c.event_types || c.eventTypes;
        if (ev && T) {
            const later = () => { clearTimeout(afterMsgTimer); afterMsgTimer = setTimeout(() => refresh(true), 4000); };
            ev.on(T.MESSAGE_RECEIVED, later);
            ev.on(T.CHAT_CHANGED, () => setTimeout(render, 300));
        }
        document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
        // 다른 확장이 입력창 주변을 다시 그려도 막대가 사라지지 않게
        new MutationObserver(() => { if (settings().enabled && !document.getElementById('cpm-bar')) render(); })
            .observe(document.body, { childList: true, subtree: false });
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
})();

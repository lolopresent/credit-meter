// 🪙 크레딧 미터 — 입력창 위에 AI 크레딧 남은 양(%)을 한 줄로 보여줌
(() => {
    const NAME = 'credit_meter';
    const DEFAULTS = { subDay: 0,
        enabled: true,
        relay: '',
        everyMin: 5,
        effort: 'low',
        cacheGuard: true,
        mainOn: true,
        nanoOn: true,
        nanoWarn: 2,
        dsOn: true,
        dsWarn: 2,
    };
    const EFFORTS = [
        ['off', 'none'],
        ['low', 'low'],
        ['medium', 'medium'],
        ['high', 'high'],
    ];

    const ctx = () => window.SillyTavern?.getContext?.();
    let state = { last: null, error: '', loading: false, at: 0 };
    let nano = { usd: null, sub: null, error: '', loading: false, at: 0 };
    const nanoHas = () => nano.sub != null || nano.usd != null;
    let ds = { bal: null, cur: '', avail: true, error: '', loading: false, at: 0 };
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
    // NanoGPT API key: same rule, this device only.
    const NANO_STORE = 'credit_meter_nano_key';
    function getNanoKey() {
        try { return localStorage.getItem(NANO_STORE) || ''; } catch { return ''; }
    }
    function setNanoKey(v) {
        try { v ? localStorage.setItem(NANO_STORE, v) : localStorage.removeItem(NANO_STORE); } catch { /* storage blocked */ }
    }
    const nanoReady = () => settings().nanoOn !== false && !!getNanoKey();
    // DeepSeek API key: same rule, this device only.
    const DS_STORE = 'credit_meter_ds_key';
    function getDsKey() {
        try { return localStorage.getItem(DS_STORE) || ''; } catch { return ''; }
    }
    function setDsKey(v) {
        try { v ? localStorage.setItem(DS_STORE, v) : localStorage.removeItem(DS_STORE); } catch { /* storage blocked */ }
    }
    const dsReady = () => settings().dsOn !== false && !!getDsKey();
    const money = (n, cur) => (cur === 'CNY' ? '¥' : '$') + Number(n).toFixed(2);
    const mainReady = () => settings().mainOn !== false && !!getKey() && !!settings().relay;
    const usd = (n) => '$' + Number(n).toFixed(2);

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
            <span class="cpm-dday" hidden></span>
            <span class="cpm-nano" hidden title="NanoGPT"><span class="cpm-nano-tag">Nano</span><span class="cpm-nano-val"></span></span>
            <span class="cpm-nano cpm-ds" hidden title="DeepSeek"><span class="cpm-nano-tag">DS</span><span class="cpm-ds-val"></span></span>`;
        sendForm.parentElement.insertBefore(bar, sendForm);
        bar.addEventListener('click', async () => { await Promise.all([refresh(true), refreshNano(true), refreshDs(true)]); showDetail(); });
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
        bar.classList.remove('cpm-warn', 'cpm-low', 'cpm-err', 'cpm-loading', 'cpm-nano-only', 'cpm-nano-sub');
        if (state.loading) bar.classList.add('cpm-loading');
        renderNanoChip(bar);
        renderDsChip(bar);

        if (!mainReady() && (nanoReady() || dsReady())) {
            // No main meter: a NanoGPT subscription gets the full bar; balances just their chips.
            const t = nanoReady() && nano.sub ? tightest(nano.sub) : null;
            if (!t) { bar.classList.add('cpm-nano-only'); return; }
            bar.classList.add('cpm-nano-sub');
            fill.style.width = t.left + '%';
            text.innerHTML = `${t.left.toFixed(1)}<small>%</small>`;
            if (t.left <= 10) bar.classList.add('cpm-low'); else if (t.left <= 25) bar.classList.add('cpm-warn');
            bar.querySelector('.cpm-nano-val').textContent = t.short;
            bar.querySelector('.cpm-dday').hidden = true;
            return;
        }
        if (s.mainOn === false) {
            // Main meter switched off and nothing else on: keep a quiet hint instead of an empty bar.
            text.textContent = '보일 항목이 꺼져 있어요';
            fill.style.width = '0%';
            bar.classList.add('cpm-err');
            return;
        }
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

    function renderNanoChip(bar) {
        const chip = bar.querySelector('.cpm-nano');
        if (!chip) return;
        if (!nanoReady()) { chip.hidden = true; return; }
        chip.hidden = false;
        const val = chip.querySelector('.cpm-nano-val');
        const tight = nano.sub ? tightest(nano.sub) : null;
        const low = tight ? tight.left <= 10 : nano.usd != null && nano.usd <= (Number(settings().nanoWarn) || 0);
        chip.classList.toggle('cpm-nano-low', low);
        chip.classList.toggle('cpm-nano-warn', !!tight && !low && tight.left <= 25);
        chip.classList.toggle('cpm-nano-err', !nanoHas() && !!nano.error);
        val.innerHTML = tight ? `${tight.short} ${tight.left.toFixed(0)}<small>%</small>`
            : nano.usd != null ? usd(nano.usd) : nano.error ? '!' : '…';
    }

    function renderDsChip(bar) {
        const chip = bar.querySelector('.cpm-ds');
        if (!chip) return;
        if (!dsReady()) { chip.hidden = true; return; }
        chip.hidden = false;
        chip.classList.toggle('cpm-nano-low', ds.bal != null && (!ds.avail || ds.bal <= (Number(settings().dsWarn) || 0)));
        chip.classList.toggle('cpm-nano-err', ds.bal == null && !!ds.error);
        chip.querySelector('.cpm-ds-val').textContent = ds.bal != null ? money(ds.bal, ds.cur) : ds.error ? '!' : '…';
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
                u.entitlement ? `${fmt(u.remaining)} / ${fmt(u.entitlement)} 크레딧` : null,
                u.entitlement && u.remaining != null ? `이번 달 쓴 양: ${fmt(u.entitlement - u.remaining)} 크레딧` : null,
                `크레딧 다시 차는 날: ${resetKo(u.reset)}`,
                nextBilling(settings().subDay) ? `다음 구독 결제: ${dateKo(nextBilling(settings().subDay))} (${dday(nextBilling(settings().subDay))})` : '구독 결제일: 설정에서 넣어 주세요',
                u.overagePermitted ? '⚠️ 다 쓰면 추가 요금이 나갈 수 있어요' : '다 쓰면 멈춰요 (추가 요금 없음)',
                u.overage ? `초과 사용: ${fmt(u.overage)}` : null,
            );
        } else if (state.error) {
            lines.push(`오류: ${escapeHtml(state.error)}`);
        } else {
            lines.push('아직 숫자를 못 받았어요');
        }
        if (nanoReady()) {
            lines.push('', '<b>NanoGPT</b>');
            if (nano.sub) {
                lines.push('구독 남은 양');
                for (const q of nano.sub) {
                    lines.push(q.left == null
                        ? `${q.label}: 지금은 못 읽었어요`
                        : `${q.label}: <b>${q.left.toFixed(1)}%</b>` + (q.remaining != null ? ` (${fmtTok(q.remaining)} 남음)` : '') + (q.reset ? ` · ${resetKo(q.reset)}에 다시 참` : ''));
                }
            }
            if (nano.usd != null) lines.push(`잔액: <b>${usd(nano.usd)}</b>`);
            if (!nanoHas()) lines.push(nano.error ? `오류: ${escapeHtml(nano.error)}` : '아직 못 받았어요');
            lines.push('');
        }
        if (dsReady()) {
            lines.push('<b>DeepSeek</b>');
            if (ds.bal != null) {
                lines.push(`잔액: <b>${money(ds.bal, ds.cur)}</b>`);
                if (!ds.avail) lines.push('⚠️ 잔액이 모자라서 지금은 못 써요');
            } else lines.push(ds.error ? `오류: ${escapeHtml(ds.error)}` : '아직 못 받았어요');
            lines.push('');
        }
        const ef = settings().effort;
        lines.push(`추론 강도: ${(EFFORTS.find(([v]) => v === ef) || [, ef])[1]}`);
        lines.push(`<small>마지막 확인 ${when}</small>`);
        const html = lines.filter((l) => l !== false && l != null).join('<br>').replace(/(<br>){3,}/g, '<br><br>').replace(/^(<br>)+/, '');
        const popup = ctx().callGenericPopup;
        if (popup) popup(html, 1 /* TEXT */);
        else alert(html.replace(/<br>/g, '\n').replace(/<[^>]+>/g, ''));
    }
    const escapeHtml = (t) => t.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

    // ---------- 가져오기 ----------
    async function refresh(manual = false) {
        const s = settings();
        const key = getKey();
        if (!s.enabled || !key || !s.relay || s.mainOn === false) { render(); return; }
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

    const NANO_BAL = 'https://nano-gpt.com/api/check-balance';
    const NANO_SUB = 'https://nano-gpt.com/api/subscription/v1/usage';
    const fmtTok = (n) => (n >= 1e6 ? (n / 1e6).toFixed(n >= 1e7 ? 0 : 1) + 'M' : n >= 1e4 ? Math.round(n / 1e3) + 'K' : fmt(n));
    // Subscription quotas, in the order to show them. Older accounts report daily/monthly, newer ones input tokens.
    const NANO_QUOTAS = [
        ['dailyInputTokens', '오늘 (입력 토큰)', 'today'],
        ['weeklyInputTokens', '이번 주 (입력 토큰)', 'week'],
        ['daily', '오늘', 'today'],
        ['monthly', '이번 달', 'month'],
        ['tokens', '토큰', 'tokens'],
    ];
    function readSub(j) {
        if (!j || j.active === false || j.state === 'inactive') return null;
        const out = [];
        for (const [k, label, short] of NANO_QUOTAS) {
            const q = j[k];
            if (!q || typeof q !== 'object') continue;
            const used = Number(q.used), rem = Number(q.remaining);
            let left = null;
            if (q.degraded || q.remaining == null) left = null;
            else if (Number.isFinite(used) && Number.isFinite(rem) && used + rem > 0) left = (rem / (used + rem)) * 100;
            else if (Number.isFinite(Number(q.percentUsed))) left = 100 - Number(q.percentUsed) * 100; // a fraction, may pass 1
            if (left != null) left = Math.max(0, Math.min(100, left));
            out.push({ label, short, left, remaining: Number.isFinite(rem) ? rem : null, reset: q.resetAt || null });
        }
        return out.length ? out : null;
    }
    // The quota that runs out first decides the chip.
    function tightest(list) {
        const known = list.filter((q) => q.left != null);
        return known.length ? known.reduce((a, b) => (b.left < a.left ? b : a)) : null;
    }
    async function askNano(url, method, key) {
        const go = async (u, headers) => {
            const r = await fetch(u, { method, headers, cache: 'no-store' });
            const j = await r.json().catch(() => ({}));
            if (!r.ok) throw Object.assign(new Error(j?.message || j?.error?.message || `HTTP ${r.status}`), { http: true });
            return j;
        };
        try {
            return await go(url, { 'x-api-key': key });
        } catch (e) {
            if (e.http) throw e;
            // The browser blocked the direct call: try SillyTavern's own CORS proxy (works when it is turned on).
            const h = { ...(ctx().getRequestHeaders?.() || {}), 'x-api-key': key };
            delete h['Content-Type'];
            try { return await go('/proxy/' + url, h); }
            catch (e2) { throw e2.http ? e2 : new Error('브라우저가 직접 연결을 막았어요'); }
        }
    }
    async function refreshNano(manual = false) {
        if (!settings().enabled || !nanoReady()) { render(); return; }
        if (nano.loading) return;
        if (!manual && Date.now() - nano.at < 20000) return;
        nano.loading = true;
        const key = getNanoKey();
        const prevUsd = nano.usd;
        const prevLeft = nano.sub ? tightest(nano.sub)?.left : null;
        try {
            // Subscription first; pay-as-you-go balance when there is no active subscription.
            let sub = null, subErr = null;
            try { sub = readSub(await askNano(NANO_SUB, 'GET', key)); } catch (e) { subErr = e; }
            let n = null;
            if (!sub) {
                try {
                    const j = await askNano(NANO_BAL, 'POST', key);
                    n = Number(j?.usd_balance);
                    if (!Number.isFinite(n)) throw new Error('잔액 숫자를 못 읽었어요');
                } catch (e) { throw subErr && !subErr.http ? subErr : e; }
            }
            nano.sub = sub; nano.usd = n; nano.error = '';
            if (sub) {
                const left = tightest(sub)?.left;
                warnIfCrossed(prevLeft, left, 'NanoGPT 구독 남은 양이');
            } else {
                const t = Number(settings().nanoWarn) || 0;
                if (prevUsd != null && t > 0 && prevUsd > t && n <= t) toastr?.warning?.(`NanoGPT 잔액이 ${usd(t)} 아래로 내려갔어요`, '🪙 크레딧 미터');
            }
        } catch (e) {
            nano.error = String(e.message || e).slice(0, 120);
            if (manual) toastr?.error?.(`NanoGPT: ${nano.error}`, '🪙 크레딧 미터');
        } finally {
            nano.loading = false; nano.at = Date.now(); render();
        }
    }

    async function refreshDs(manual = false) {
        if (!settings().enabled || !dsReady()) { render(); return; }
        if (ds.loading) return;
        if (!manual && Date.now() - ds.at < 20000) return;
        ds.loading = true;
        const prev = ds.bal;
        try {
            const r = await fetch('https://api.deepseek.com/user/balance', { headers: { authorization: `Bearer ${getDsKey()}`, accept: 'application/json' }, cache: 'no-store' });
            const j = await r.json().catch(() => ({}));
            if (!r.ok) throw new Error(j?.error?.message || j?.message || `HTTP ${r.status}`);
            const infos = Array.isArray(j?.balance_infos) ? j.balance_infos : [];
            const info = infos.find((x) => x?.currency === 'USD') || infos[0];
            const n = Number(info?.total_balance);
            if (!Number.isFinite(n)) throw new Error('잔액 숫자를 못 읽었어요');
            ds.bal = n; ds.cur = String(info.currency || 'USD'); ds.avail = j.is_available !== false; ds.error = '';
            const t = Number(settings().dsWarn) || 0;
            if (prev != null && t > 0 && prev > t && n <= t) toastr?.warning?.(`DeepSeek 잔액이 ${money(t, ds.cur)} 아래로 내려갔어요`, '🪙 크레딧 미터');
        } catch (e) {
            ds.error = (e instanceof TypeError ? '브라우저가 직접 연결을 막았어요' : String(e.message || e)).slice(0, 120);
            if (manual) toastr?.error?.(`DeepSeek: ${ds.error}`, '🪙 크레딧 미터');
        } finally {
            ds.loading = false; ds.at = Date.now(); render();
        }
    }

    function warnIfCrossed(prev, now, what = '크레딧이') {
        if (prev == null || now == null) return;
        for (const t of [25, 10]) {
            if (prev > t && now <= t) toastr?.warning?.(`${what} ${t}% 아래로 내려갔어요`, '🪙 크레딧 미터');
        }
    }

    function schedule() {
        clearInterval(timer);
        const min = Math.max(1, Number(settings().everyMin) || 5);
        timer = setInterval(() => { if (!document.hidden) { refresh(); refreshNano(); refreshDs(); } }, min * 60000);
    }

    // ---------- 설정 화면 ----------
    let paintNanoCard = null;
    function paintStatus() {
        paintNanoCard?.();
        const box = document.getElementById('cpm-status');
        if (!box) return;
        const u = state.last;
        const num = box.querySelector('.cpm-st-num'), sub = box.querySelector('.cpm-st-sub'), fill = box.querySelector('.cpm-st-fill');
        if (!mainReady() && (nanoReady() || dsReady())) {
            const t = nanoReady() && nano.sub ? tightest(nano.sub) : null;
            num.innerHTML = t ? `${t.left.toFixed(1)}<small>% 남음 · NanoGPT 구독 (${t.short})</small>`
                : nanoReady() && nano.usd != null ? `${usd(nano.usd)}<small>NanoGPT 남음</small>`
                : dsReady() && ds.bal != null ? `${money(ds.bal, ds.cur)}<small>DeepSeek 남음</small>` : (nano.loading || ds.loading ? '확인 중…' : '—');
            if (t) fill.style.width = t.left + '%';
            sub.textContent = [nanoReady() && nano.error ? `Nano: ${nano.error}` : '', dsReady() && ds.error ? `DeepSeek: ${ds.error}` : ''].filter(Boolean).join(' · ');
            if (!t) fill.style.width = '0%'; return;
        }
        if (settings().mainOn === false) { num.textContent = '꺼짐'; sub.textContent = '켜 둔 항목이 없어요'; fill.style.width = '0%'; return; }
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

            <details class="cpm-card cpm-conn" id="cpm-main-card">
              <summary><span class="cpm-title">기본 크레딧</span><span class="cpm-conn-state cpm-main-state"></span></summary>
              <label class="cpm-line"><span>막대에 보이기</span><input type="checkbox" id="cpm-main-on" class="cpm-switch"></label>
              <div class="cpm-field"><span>API 키</span><input id="cpm-key" type="password" autocomplete="off" placeholder="gho_..."></div>
              <div class="cpm-field"><span>서버 주소</span><input id="cpm-relay" type="text" placeholder="https://…/v1"></div>
              <div class="cpm-hint">키는 이 기기 브라우저에만 저장되고, 위 서버 주소로만 보내져요</div>
            </details>

            <details class="cpm-card cpm-conn" id="cpm-nano-card">
              <summary><span class="cpm-title">NanoGPT</span><span class="cpm-conn-state cpm-nano-state"></span></summary>
              <label class="cpm-line"><span>막대에 같이 보이기</span><input type="checkbox" id="cpm-nano-on" class="cpm-switch"></label>
              <label class="cpm-line"><span>잔액이 이 아래면 알림</span><span class="cpm-inline">$ <input id="cpm-nano-warn" type="number" min="0" step="0.5"></span></label>
              <div class="cpm-field"><span>NanoGPT API 키</span><input id="cpm-nano-key" type="password" autocomplete="off" placeholder="sk-nano-..."></div>
              <div class="cpm-hint">구독 중이면 구독 남은 양(오늘·이번 주 중 더 적은 쪽)을, 아니면 충전 잔액을 보여줘요 · 구독은 25%·10% 아래에서 알림<br>키는 이 기기 브라우저에만 저장되고 NanoGPT로만 보내져요 · 위 연결을 비워 두면 NanoGPT만 보여요</div>
            </details>

            <details class="cpm-card cpm-conn" id="cpm-ds-card">
              <summary><span class="cpm-title">DeepSeek</span><span class="cpm-conn-state cpm-ds-state"></span></summary>
              <label class="cpm-line"><span>막대에 같이 보이기</span><input type="checkbox" id="cpm-ds-on" class="cpm-switch"></label>
              <label class="cpm-line"><span>잔액이 이 아래면 알림</span><span class="cpm-inline"><input id="cpm-ds-warn" type="number" min="0" step="0.5"></span></label>
              <div class="cpm-field"><span>DeepSeek API 키</span><input id="cpm-ds-key" type="password" autocomplete="off" placeholder="sk-..."></div>
              <div class="cpm-hint">미리 충전해 둔 잔액을 보여줘요 · 키는 이 기기 브라우저에만 저장되고 DeepSeek으로만 보내져요</div>
            </details>

          </div>
        </div>`;
        host.appendChild(el);
        const $ = (id) => el.querySelector('#' + id);
        const paintConn = () => {
            const ok = !!getKey() && !!s.relay;
            const st = el.querySelector('.cpm-main-state');
            st.textContent = s.mainOn === false ? '꺼짐' : ok ? '연결됨' : '설정 필요';
            st.classList.toggle('ok', ok);
        };
        $('cpm-enabled').checked = !!s.enabled;
        $('cpm-key').value = getKey();
        $('cpm-relay').value = s.relay;
        $('cpm-every').value = s.everyMin;
        if (!getKey() || !s.relay) el.querySelector('#cpm-main-card').open = true;
        paintConn();
        $('cpm-main-on').checked = s.mainOn !== false;
        $('cpm-main-on').addEventListener('change', (e) => { s.mainOn = e.target.checked; save(); paintConn(); render(); refresh(true); });
        const paintNano = () => {
            const st = el.querySelector('.cpm-nano-state');
            const ok = nanoReady();
            const t = nano.sub ? tightest(nano.sub) : null;
            st.textContent = !getNanoKey() ? '키 없음' : s.nanoOn === false ? '꺼짐' : t ? `구독 ${t.left.toFixed(0)}%` : nano.usd != null ? usd(nano.usd) : '연결됨';
            st.classList.toggle('ok', ok);
        };
        const paintDs = () => {
            const st = el.querySelector('.cpm-ds-state');
            st.textContent = !getDsKey() ? '키 없음' : s.dsOn === false ? '꺼짐' : ds.bal != null ? money(ds.bal, ds.cur) : '연결됨';
            st.classList.toggle('ok', dsReady());
        };
        paintNanoCard = () => { paintNano(); paintDs(); };
        $('cpm-ds-on').checked = s.dsOn !== false;
        $('cpm-ds-warn').value = s.dsWarn;
        $('cpm-ds-key').value = getDsKey();
        paintDs();
        $('cpm-ds-on').addEventListener('change', (e) => { s.dsOn = e.target.checked; save(); paintDs(); render(); refreshDs(true); });
        $('cpm-ds-warn').addEventListener('change', (e) => { const n = Math.max(0, Number(e.target.value) || 0); s.dsWarn = n; e.target.value = n; save(); render(); });
        $('cpm-ds-key').addEventListener('change', (e) => { setDsKey(e.target.value.trim()); ds = { bal: null, cur: '', avail: true, error: '', loading: false, at: 0 }; paintDs(); render(); refreshDs(true); });
        $('cpm-nano-on').checked = s.nanoOn !== false;
        $('cpm-nano-warn').value = s.nanoWarn;
        $('cpm-nano-key').value = getNanoKey();
        paintNano();
        $('cpm-nano-on').addEventListener('change', (e) => { s.nanoOn = e.target.checked; save(); paintNano(); render(); refreshNano(true); });
        $('cpm-nano-warn').addEventListener('change', (e) => { const n = Math.max(0, Number(e.target.value) || 0); s.nanoWarn = n; e.target.value = n; save(); render(); });
        $('cpm-nano-key').addEventListener('change', (e) => { setNanoKey(e.target.value.trim()); nano = { usd: null, sub: null, error: '', loading: false, at: 0 }; paintNano(); render(); refreshNano(true); });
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
        $('cpm-test').addEventListener('click', () => { refresh(true); refreshNano(true); refreshDs(true); });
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

    // ---------- 시작 ----------
    function init() {
        const c = ctx();
        if (!c) return setTimeout(init, 500);
        settings();
        migrateKey();
        addSettingsUI();
        render();
        refresh(true);
        refreshNano(true);
        refreshDs(true);
        schedule();
        const ev = c.eventSource, T = c.event_types || c.eventTypes;
        if (ev && T) {
            const later = () => { clearTimeout(afterMsgTimer); afterMsgTimer = setTimeout(() => { refresh(true); refreshNano(true); refreshDs(true); }, 4000); };
            ev.on(T.MESSAGE_RECEIVED, later);
            ev.on(T.CHAT_CHANGED, () => setTimeout(render, 300));
            if (T.CHAT_COMPLETION_SETTINGS_READY) {
                ev.on(T.CHAT_COMPLETION_SETTINGS_READY, applyEffort);
                ev.on(T.CHAT_COMPLETION_SETTINGS_READY, guardCache);
            }
        }
        document.addEventListener('visibilitychange', () => { if (!document.hidden) { refresh(); refreshNano(); refreshDs(); } });
        // 다른 확장이 입력창 주변을 다시 그려도 막대가 사라지지 않게
        new MutationObserver(() => { if (settings().enabled && !document.getElementById('cpm-bar')) render(); })
            .observe(document.body, { childList: true, subtree: false });
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
})();

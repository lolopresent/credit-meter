import { yaml } from '../../../../lib.js';
// 🪙 크레딧 미터 — 입력창 위(또는 오른쪽 위 박스)에 API 크레딧 남은 양을 보여줌
(() => {
    // 글꼴은 화면이 뜬 뒤 따로 받는다. CSS @import로 넣으면 다 받을 때까지 실리태번 로딩이 멈춘다.
    if (!document.getElementById('lolo-font-pretendard')) {
        const font = document.createElement('link');
        font.id = 'lolo-font-pretendard';
        font.rel = 'stylesheet';
        font.href = 'https://cdn.jsdelivr.net/npm/pretendard@1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css';
        document.head.appendChild(font);
    }
    const NAME = 'credit_meter';
    const VERSION = '2.1.11';
    // 업데이트하면 한 번 보여줄 새 기능. NEWS_VERSION은 이 문구가 나온 버전: 자잘한 수정만 한 버전은 그대로 두면 알림이 안 뜬다
    const NEWS_VERSION = '2.1.11';
    const WHATS_NEW = '미터를 꾹 누르면 뜨는 창에 달·해 버튼이 생겼어요. 밝은 화면과 어두운 화면을 바로 바꿔요';
    // 설정 맨 아래 「업데이트 내역」 (최신이 위, 최근 3개만 보임)
    const CHANGELOG = [
        ['2.1.11', '미터를 꾹 누르면 뜨는 창에 달·해 버튼 추가. 누르면 어두운 화면과 밝은 화면이 바로 바뀌어요. 실리 테마와 반대 밝기를 골라도 글자가 또렷해요'],
        ['2.1.10', '추론 강도 고정의 기본값을 「끔」으로 바꿨어요. 직접 고르기 전에는 요청에 추론 강도를 붙이지 않아요'],
        ['2.1.9', '퍼센트가 스위치·잔액과 어긋나 보이던 것 맞춤, 작은 창이 실리 테마 색과 불투명도를 따라감, 퍼센트를 남은 양에서 직접 계산'],
        ['2.1.8', '한 번 본 업데이트 알림과 결제일 경고창이 다시 뜨던 것 고침'],
        ['2.1.7', '플로팅을 누르면 뜨는 창에서 크기를 바꿀 수 있어요'],
        ['2.1.6', '테마에 따라 결제일 경고창과 작은 창이 화면 위로 밀려 잘리던 것, 지난 결제일로 경고가 또 뜨던 것 고침. 경고창에는 이름만 보여요. 상태창을 꾹 눌러도 창이 안 보이던 것, 테마가 글자를 키워 플로팅 이름과 D-DAY가 잘리던 것 고침. 플로팅은 계정마다 한 줄로 작아졌어요 (날짜는 누르면 보여요)'],
        ['2.1.5', '긴 채팅에서 화면을 누르거나 글을 쓸 때 버벅이던 것 고침'],
        ['2.1.4', '요술봉 메뉴나 다른 확장 창을 열면 상태창이 위로 올라가던 것 고침'],
        ['2.1.3', '설정과 작은 창의 남은 날도 상태창처럼 D-9로 보여요'],
        ['2.1.2', '잔액이 뜨는 계정(DeepSeek 등)도 다른 계정과 상태창 크기가 똑같아요'],
        ['2.1.1', '줄 위치를 테마가 막아 두거나 움직임 효과를 넣어도 겹치지 않게 다시 고침'],
        ['2.1', '입력창 위에 QR 버튼이나 다른 줄이 있으면 겹치지 않고 항상 그 위에 떠요'],
        ['2.0', '불투명도 미리보기, 투명하게 해도 글자는 또렷하게, 상태창·플로팅 이름, 늦게 켜져도 알림 보이게, 창이 채팅에 가려지던 것 고침'],
        ['1.9.5', '글라스모피즘 새로 다듬음, 불투명도를 낮출수록 뒤 화면이 맑게 비침'],
        ['1.9.0', '불투명도 조절, 충전 잔액도 막대·%로, 이름 잘림·줄 간격·PC 클릭 고침'],
        ['1.8.2', '첫 로딩이 빨라졌어요'],
        ['1.8.1', '설정 정리'],
        ['1.7.2', '계정 추가를 접어 두기, 설정 맨 아래 업데이트 내역'],
        ['1.7.1', '요술봉 메뉴 아이콘 줄 맞춤, 업데이트 알림 새 디자인·끄기'],
        ['1.7.0', '「직접 입력」 계정: 남은 양·처음 양·단위·만료일 적어 두기, 만료일 경고'],
    ];
    const DEFAULTS = {
        enabled: true,
        everyMin: 5,
        effort: 'off',
        look: 'bar',
        boxPos: null,
        barOp: null, // 미터 전체 불투명도 10~100, null = 기본값
        boxOp: null,
        boxSize: null, // 플로팅 크기 80~160(%), null = 기본값
        expanded: false,
        palette: 'serenity',
        mode: 'auto',
        billAlarm: true,
        lampOn: true,
        lowAlert: true,
        updateNote: true,
        alarmed: {},
    };
    const EFFORTS = [
        ['off', 'none'],
        ['low', 'low'],
        ['medium', 'medium'],
        ['high', 'high'],
    ];
    // 색 조합: 막대 그라데이션 두 색 (밝을 때 / 어두울 때)
    const PALETTES = [
        { id: 'serenity', name: '세레니티 · 로즈쿼츠', a: '#92a8d1', b: '#f7cac9' },
        { id: 'mint', name: '민트 · 라벤더', a: '#9fd8c8', b: '#c9b8e8' },
        { id: 'peach', name: '피치 · 코랄', a: '#f8c8a8', b: '#f08a7e' },
        { id: 'sage', name: '세이지 · 샌드', a: '#b2c2a4', b: '#e6d3b0' },
        { id: 'lilac', name: '라일락 · 스카이', a: '#c8b6e2', b: '#a7d3ec' },
        { id: 'mono', name: '모노', a: '#b9bcc4', b: '#5d616b', da: '#6b6f79', db: '#d0d3da' },
    ];
    // 달·해 아이콘 (lucide)
    const icon = (d) => `<svg class="cpm-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
    const MOON = icon('<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>');
    const SUN = icon('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>');
    const MODES = [['auto', '자동', '자동'], ['light', SUN, '밝게'], ['dark', MOON, '어둡게']];

    const ctx = () => window.SillyTavern?.getContext?.();
    let timer = null;
    let afterMsgTimer = null;

    function settings() {
        const c = ctx();
        if (!c.extensionSettings[NAME]) c.extensionSettings[NAME] = {};
        const s = c.extensionSettings[NAME];
        for (const [k, v] of Object.entries(DEFAULTS)) if (s[k] === undefined) s[k] = v;
        // 2.1.10: 예전 기본값 'low'가 모르는 새 모든 요청에 붙던 것을 한 번 끔으로 되돌린다
        if (!s.effortOffDefault) { if (s.effort === 'low') s.effort = 'off'; s.effortOffDefault = true; }
        if (!EFFORTS.some(([v]) => v === s.effort)) s.effort = 'off';
        if (s.look !== 'box') s.look = 'bar'; // bar = the line above the input, box = the little box at the top right
        if (!PALETTES.some((p) => p.id === s.palette)) s.palette = 'serenity';
        if (!MODES.some(([v]) => v === s.mode)) s.mode = 'auto';
        delete s.cacheGuard; delete s.barBg; delete s.boxBg; delete s.boxOpacity; // 없앤 설정
        if (!Array.isArray(s.accounts)) migrateAccounts(s);
        return s;
    }
    const save = () => ctx().saveSettingsDebounced();
    const escapeHtml = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

    // ---------- 키: 이 기기 브라우저에만 (extensionSettings는 서버에 저장되니까 거기엔 안 둠) ----------
    const LEGACY_KEYS = { main: 'credit_meter_key', nano: 'credit_meter_nano_key', ds: 'credit_meter_ds_key' };
    const keyName = (id) => LEGACY_KEYS[id] || 'credit_meter_key_' + id;
    function getKey(id) {
        try { return localStorage.getItem(keyName(id)) || ''; } catch { return ''; }
    }
    function setKey(id, v) {
        try { v ? localStorage.setItem(keyName(id), v) : localStorage.removeItem(keyName(id)); } catch { /* storage blocked */ }
    }

    // ---------- 이미 본 알림: 서버 설정과 이 기기 양쪽에 적음 ----------
    // 서버 설정은 다른 기기나 오래 열어 둔 탭이 저장할 때 옛날 값으로 덮일 수 있다
    const SEEN_KEY = 'credit_meter_seen_version', ALARMED_KEY = 'credit_meter_alarmed';
    const readLocal = (k) => { try { return localStorage.getItem(k) || ''; } catch { return ''; } };
    const writeLocal = (k, v) => { try { localStorage.setItem(k, v); } catch { /* storage blocked */ } };
    function cmpVer(a, b) {
        const x = String(a || '0').split('.').map(Number), y = String(b || '0').split('.').map(Number);
        for (let i = 0; i < Math.max(x.length, y.length); i++) {
            const d = (x[i] || 0) - (y[i] || 0);
            if (d) return d;
        }
        return 0;
    }
    function localAlarmed() {
        try { const o = JSON.parse(readLocal(ALARMED_KEY)); return o && typeof o === 'object' ? o : {}; } catch { return {}; }
    }

    // ---------- 서비스 종류 ----------
    const sym = (cur) => (cur === 'CNY' ? '¥' : '$');
    const money = (n, cur) => sym(cur) + Number(n).toFixed(2);
    // 직접 입력 계정의 단위: $ · ¥ · ₩ · 없음
    const fmtAmt = (n, u) => (u === '₩' ? '₩' + (n >= 10000 ? `${+(n / 10000).toFixed(1)}만` : Math.round(n).toLocaleString('ko-KR')) : u ? u + Number(n).toFixed(2) : (Math.round(n * 100) / 100).toLocaleString('ko-KR'));
    const amt = (n, d) => (d.unit !== undefined ? fmtAmt(n, d.unit) : money(n, d.cur));
    const fmt = (n) => (n == null ? '?' : Math.round(n).toLocaleString('ko-KR'));
    const fmtTok = (n) => (n >= 1e6 ? (n / 1e6).toFixed(n >= 1e7 ? 0 : 1) + 'M' : n >= 1e4 ? Math.round(n / 1e3) + 'K' : fmt(n));
    const bearer = (key) => ({ authorization: `Bearer ${key}`, accept: 'application/json' });

    // fetch, and when the browser blocks the direct call, SillyTavern's own CORS proxy (works when it is turned on).
    async function ask(url, { method = 'GET', headers = {} } = {}) {
        const go = async (u, h) => {
            const r = await fetch(u, { method, headers: h, cache: 'no-store' });
            const j = await r.json().catch(() => ({}));
            const msg = j?.error?.message || j?.message || (typeof j?.error === 'string' ? j.error : '');
            if (!r.ok) throw Object.assign(new Error(msg || `HTTP ${r.status}`), { http: true });
            return j;
        };
        try {
            return await go(url, headers);
        } catch (e) {
            if (e.http || url.startsWith('/')) throw e;
            const h = { ...(ctx().getRequestHeaders?.() || {}), ...headers };
            delete h['Content-Type'];
            try { return await go('/proxy/' + url, h); }
            catch (e2) { throw e2.http ? e2 : new Error('브라우저가 직접 연결을 막았어요'); }
        }
    }

    // NanoGPT subscription quotas, in the order to show them.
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
            else if (Number.isFinite(Number(q.percentUsed))) left = 100 - Number(q.percentUsed) * 100;
            if (left != null) left = Math.max(0, Math.min(100, left));
            out.push({ label, short, left, remaining: Number.isFinite(rem) ? rem : null, reset: q.resetAt || null });
        }
        if (!out.length) return null;
        return { quotas: out, end: j.period?.currentPeriodEnd || null };
    }
    const tightest = (list) => {
        const known = (list || []).filter((q) => q.left != null);
        return known.length ? known.reduce((a, b) => (b.left < a.left ? b : a)) : null;
    };
    const num = (v) => { const n = Number(v); if (v == null || typeof v === 'boolean' || !String(v).trim() || !Number.isFinite(n)) throw new Error('숫자를 못 읽었어요'); return n; };

    // Every fetcher returns one of:
    //   { kind: 'pct', pct, rem, lim, money?, reset? }   — a quota with a ceiling
    //   { kind: 'sub', pct, quotas, end }                 — NanoGPT subscription
    //   { kind: 'bal', bal, cur, avail? }                 — a prepaid balance
    //   { kind: 'used', used, cur }                       — no ceiling, only what was spent
    const TYPES = {
        relay: {
            label: '중계 서버', def: '기본', keyPh: '키', relay: true,
            hint: '중계 서버의 /usage에서 남은 양(%)을 읽어요 · 키는 위 서버 주소로만 보내져요',
            async fetch(a, key) {
                const base = String(a.relay || '').replace(/\/+$/, '');
                if (!base) throw new Error('서버 주소를 넣어 주세요');
                const j = await ask(`${base}/usage`, { headers: bearer(key) });
                if (!j.ok || j.percent == null) throw new Error('못 읽었어요');
                // 서버의 퍼센트는 소수점이 잘려 와서 아래 줄의 숫자와 어긋난다: 남은 양 / 전체로 직접 계산
                const rem = Number(j.remaining), lim = Number(j.entitlement);
                const pct = j.remaining != null && lim > 0 && Number.isFinite(rem) ? Math.max(0, Math.min(100, (rem / lim) * 100)) : num(j.percent);
                return { kind: 'pct', pct, rem: j.remaining, lim: j.entitlement, reset: j.reset || null };
            },
        },
        nano: {
            label: 'NanoGPT', def: 'NanoGPT', keyPh: 'sk-nano-...', bal: true,
            hint: '구독 중이면 남은 양(오늘·이번 주 중 더 적은 쪽), 아니면 충전 잔액',
            async fetch(a, key) {
                let subErr = null;
                try {
                    const sub = readSub(await ask('https://nano-gpt.com/api/subscription/v1/usage', { headers: { 'x-api-key': key } }));
                    if (sub) {
                        let usd = null; // 구독 중이어도 따로 충전해 둔 달러 잔액이 있으면 같이
                        try { const n = num((await ask('https://nano-gpt.com/api/check-balance', { method: 'POST', headers: { 'x-api-key': key } }))?.usd_balance); if (Number.isFinite(n)) usd = n; } catch { /* no balance */ }
                        return { kind: 'sub', pct: tightest(sub.quotas)?.left ?? null, ...sub, usd };
                    }
                } catch (e) { subErr = e; }
                try {
                    const j = await ask('https://nano-gpt.com/api/check-balance', { method: 'POST', headers: { 'x-api-key': key } });
                    return { kind: 'bal', bal: num(j?.usd_balance), cur: 'USD' };
                } catch (e) { throw subErr && !subErr.http ? subErr : e; }
            },
        },
        ds: {
            label: 'DeepSeek', def: 'DeepSeek', keyPh: 'sk-...', bal: true,
            hint: '미리 충전해 둔 잔액',
            async fetch(a, key) {
                const j = await ask('https://api.deepseek.com/user/balance', { headers: bearer(key) });
                const infos = Array.isArray(j?.balance_infos) ? j.balance_infos : [];
                const info = infos.find((x) => x?.currency === 'USD') || infos[0];
                return { kind: 'bal', bal: num(info?.total_balance), cur: String(info?.currency || 'USD'), avail: j.is_available !== false };
            },
        },
        openrouter: {
            label: 'OpenRouter', def: 'OpenRouter', keyPh: 'sk-or-...', bal: true,
            hint: '키에 한도를 걸어 두면 남은 %를, 아니면 계정 잔액(못 읽으면 쓴 금액)을 보여줘요',
            async fetch(a, key) {
                const k = (await ask('https://openrouter.ai/api/v1/key', { headers: bearer(key) }))?.data || {};
                const lim = Number(k.limit), rem = Number(k.limit_remaining);
                if (lim > 0 && Number.isFinite(rem)) return { kind: 'pct', pct: Math.max(0, Math.min(100, (rem / lim) * 100)), rem, lim, money: true, limReset: k.limit_reset || '' };
                try {
                    const c = (await ask('https://openrouter.ai/api/v1/credits', { headers: bearer(key) }))?.data || {};
                    return { kind: 'bal', bal: num(c.total_credits) - num(c.total_usage), cur: 'USD' };
                } catch { /* this key cannot read the account balance */ }
                return { kind: 'used', used: Number(k.usage) || 0, cur: 'USD' };
            },
        },
        kimi: {
            label: 'Kimi', def: 'Kimi', keyPh: 'sk-...', bal: true,
            hint: 'Moonshot(platform.moonshot.ai) 충전 잔액',
            async fetch(a, key) {
                const d = (await ask('https://api.moonshot.ai/v1/users/me/balance', { headers: bearer(key) }))?.data || {};
                const bal = num(d.available_balance);
                return { kind: 'bal', bal, cur: 'USD', avail: bal > 0 };
            },
        },
        manual: {
            label: '직접 입력', def: '직접 입력', nokey: true, bal: true,
            hint: '키 없이 숫자를 직접 적어 두는 계정이에요 (버텍스·AI Studio처럼 잔액을 알려주지 않는 곳) · 콘솔에서 확인하고 가끔 남은 양만 고쳐 주세요',
            async fetch(a) {
                const left = Number(a.manLeft), total = Number(a.manTotal), unit = a.manUnit ?? '$';
                if (!(a.manLeft !== '' && a.manLeft != null && Number.isFinite(left))) throw new Error('남은 양을 적어 주세요');
                const expire = a.manExpire || null;
                if (total > 0) return { kind: 'pct', pct: Math.max(0, Math.min(100, (left / total) * 100)), rem: left, lim: total, unit, expire };
                return { kind: 'bal', bal: left, unit, expire };
            },
        },
        silicon: {
            label: 'SiliconFlow', def: 'SiliconFlow', keyPh: 'sk-...', bal: true,
            hint: 'SiliconFlow(siliconflow.cn) 잔액 · 위안(¥)으로 보여요',
            async fetch(a, key) {
                const d = (await ask('https://api.siliconflow.cn/v1/user/info', { headers: bearer(key) }))?.data || {};
                return { kind: 'bal', bal: num(d.totalBalance ?? d.balance), cur: 'CNY' };
            },
        },
    };

    // ---------- 계정 ----------
    // Old single-service settings → a list of accounts. The keys stay where they were (LEGACY_KEYS).
    function migrateAccounts(s) {
        const list = [];
        if (s.key) { if (!getKey('main')) setKey('main', String(s.key).trim()); delete s.key; }
        if (s.relay || getKey('main')) list.push({ id: 'main', type: 'relay', name: String(s.mainName || '').trim() || '기본', on: s.mainOn !== false, relay: s.relay || '', subDay: s.subDay || 0 });
        if (getKey('nano')) list.push({ id: 'nano', type: 'nano', name: '', on: s.nanoOn !== false, warn: s.nanoWarn ?? 2, subDay: 0 });
        if (getKey('ds')) list.push({ id: 'ds', type: 'ds', name: '', on: s.dsOn !== false, warn: s.dsWarn ?? 2, subDay: 0, peak: s.dsPeak || 0, peakCur: s.dsPeakCur || '' });
        s.accounts = list;
        if (s.show && !list.some((a) => a.id === s.show)) delete s.show;
        for (const k of ['relay', 'mainName', 'mainOn', 'subDay', 'nanoOn', 'nanoWarn', 'dsOn', 'dsWarn', 'dsPeak', 'dsPeakCur']) delete s[k];
        setTimeout(save, 0);
    }
    const accounts = () => settings().accounts.filter((a) => TYPES[a.type]);
    const accById = (id) => accounts().find((a) => a.id === id);
    const accName = (a) => String(a.name || '').trim() || TYPES[a.type].def;
    const hasKey = (a) => !!TYPES[a.type]?.nokey || (!!getKey(a.id) && (!TYPES[a.type].relay || !!a.relay));
    const ready = (a) => a.on !== false && hasKey(a);
    const shownSources = () => accounts().filter(ready).map((a) => a.id);

    const live = {}; // id → { d, error, loading, at }
    const S = (id) => (live[id] ||= { d: null, error: '', loading: false, at: 0 });

    // ---------- 테마 ----------
    function stIsDark() {
        const v = getComputedStyle(document.documentElement).getPropertyValue('--SmartThemeBodyColor').trim();
        const m = v.match(/\d+(\.\d+)?/g);
        if (m && m.length >= 3) { const [r, g, b] = m.map(Number); return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.55; }
        return matchMedia?.('(prefers-color-scheme: dark)').matches;
    }
    const isDark = () => { const m = settings().mode; return m === 'dark' || (m === 'auto' && stIsDark()); };
    function themeEl(el) {
        if (!el) return;
        const p = PALETTES.find((x) => x.id === settings().palette) || PALETTES[0];
        const dark = isDark();
        el.dataset.cpmMode = dark ? 'dark' : 'light';
        el.toggleAttribute('data-cpm-clash', settings().mode !== 'auto' && dark !== !!stIsDark()); // 실리 테마와 반대 밝기면 유리를 진하게
        el.toggleAttribute('data-cpm-auto', settings().mode === 'auto'); // 자동일 때만 실리 테마 색을 따라간다
        el.style.setProperty('--cpm-a', dark && p.da ? p.da : p.a);
        el.style.setProperty('--cpm-b', dark && p.db ? p.db : p.b);
    }
    // 불투명도: 글자·유리 테두리는 남기고 유리 색·흐림·막대만 옅어져 뒤 화면이 비친다. 입력창 위 막대와 오른쪽 위 박스가 따로 기억
    const bgKey = () => (settings().look === 'box' ? 'boxOp' : 'barOp');
    const bgDef = () => 100;
    const bgNow = () => settings()[bgKey()] ?? bgDef();
    function applyBg() {
        const s = settings();
        for (const [id, v] of [['cpm-bar', s.barOp], ['cpm-box', s.boxOp]]) {
            const el = document.getElementById(id);
            if (!el) continue;
            el.style.setProperty('--cpm-k', String((v ?? 100) / 100));
        }
        // 작은 창도 같이 비친다. 글이 많아 덜 옅어지게(가장 낮춰도 절반 이상), 두 겹을 합쳐 t가 되는 한 겹 값도 같이
        const pop = document.getElementById('cpm-pop');
        if (pop) {
            const t = .5 + bgNow() / 200;
            pop.style.setProperty('--cpm-pt', `${(t * 100).toFixed(1)}%`);
            pop.style.setProperty('--cpm-pl', `${((1 - Math.sqrt(1 - t)) * 100).toFixed(1)}%`);
            pop.style.setProperty('--cpm-pk', String(1 - t));
        }
    }
    const bgHtml = () => `<div class="cpm-range cpm-bg"><input type="range" min="10" max="100" step="1" value="${bgNow()}" aria-label="불투명도"><output>${bgNow()}%</output><button type="button" class="cpm-bg-reset"${settings()[bgKey()] == null ? ' disabled' : ''}>기본값</button></div>`;
    let sliding = false; // 끄는 동안에는 작은 창을 다시 그리지 않는다
    function paintBg() {
        document.querySelectorAll('.cpm-bg:not(.cpm-size)').forEach((w) => {
            const i = w.querySelector('input');
            if (Number(i.value) !== bgNow()) i.value = bgNow();
            w.querySelector('output').textContent = bgNow() + '%';
            w.querySelector('button').disabled = settings()[bgKey()] == null;
        });
    }
    function bindBg(host) {
        const i = host.querySelector('.cpm-bg input');
        i.addEventListener('input', () => { sliding = true; settings()[bgKey()] = Number(i.value); applyBg(); paintBg(); paintPreview(); });
        i.addEventListener('change', () => { sliding = false; save(); });
        host.querySelector('.cpm-bg-reset').addEventListener('click', () => { settings()[bgKey()] = null; save(); render(); });
    }
    // 플로팅 크기: 글자·칸·여백이 같은 비율로 커진다
    const sizeNow = () => Math.min(160, Math.max(80, Number(settings().boxSize) || 100));
    const applySize = () => document.getElementById('cpm-box')?.style.setProperty('--cpm-z', String(sizeNow() / 100));
    const sizeHtml = () => `<div class="cpm-p-label">크기</div><div class="cpm-range cpm-bg cpm-size"><input type="range" min="80" max="160" step="5" value="${sizeNow()}" aria-label="플로팅 크기"><output>${sizeNow()}%</output><button type="button" class="cpm-bg-reset"${settings().boxSize == null ? ' disabled' : ''}>기본값</button></div>`;
    function bindSize(host) {
        const w = host.querySelector('.cpm-size');
        if (!w) return;
        const i = w.querySelector('input'), reset = w.querySelector('button');
        i.addEventListener('input', () => {
            sliding = true;
            settings().boxSize = Number(i.value) === 100 ? null : Number(i.value);
            w.querySelector('output').textContent = i.value + '%';
            reset.disabled = settings().boxSize == null;
            applySize(); placeBox();
        });
        // 손을 뗀 뒤에 창을 옮긴다: 끄는 동안 움직이면 막대가 손가락에서 벗어난다
        i.addEventListener('change', () => { sliding = false; save(); placePanel(); });
        reset.addEventListener('click', () => { settings().boxSize = null; save(); render(); });
    }
    // 설정의 불투명도 미리보기: 진짜 미터를 그대로 베껴 예시 채팅 위에 얹는다 (미터가 꺼져 있거나 비어 있으면 예시 숫자)
    function paintPreview() {
        const stage = document.querySelector('#cpm-settings .cpm-stage');
        if (!stage) return;
        const box = settings().look === 'box';
        const real = document.getElementById(box ? 'cpm-box' : 'cpm-bar');
        const m = stage.querySelector('.cpm-demo');
        const usable = real && real.querySelector('.cpm-n, .cpm-box-num');
        m.className = `cpm-demo ${box ? 'cpm-demo-box' : 'cpm-demo-bar'}${usable && real.classList.contains('cpm-open') ? ' cpm-open' : ''}`;
        m.dataset.look = box ? 'box' : 'bar';
        const color = pctColor(72);
        const html = usable ? real.innerHTML : box
            ? `<div class="cpm-box-row"><span class="cpm-box-name">예시</span><span class="cpm-box-num" style="color:${color}">72.0</span><span class="cpm-box-unit">%</span><span class="cpm-box-dday">D-9</span></div>`
            : `<div class="cpm-row"><span class="cpm-src">예시</span><span class="cpm-track"><span class="cpm-fill" style="width:72%"></span></span><span class="cpm-text"><span class="cpm-n" style="color:${color}">72.0</span><small>%</small></span><span class="cpm-dday">D-9</span></div>`;
        if (m._html !== html) { m.innerHTML = html; m._html = html; }
        const bdw = real?.style.getPropertyValue('--cpm-bdw');
        if (bdw) m.style.setProperty('--cpm-bdw', bdw);
        themeEl(m);
        m.style.setProperty('--cpm-k', String(bgNow() / 100));
        stage.dataset.look = m.dataset.look;
        stage.dataset.scene = stIsDark() ? 'dark' : 'light';
    }
    const applyTheme = () => { ['cpm-bar', 'cpm-box', 'cpm-pop', 'cpm-settings'].forEach((id) => themeEl(document.getElementById(id))); applyBg(); paintBg(); paintPreview(); };

    // Percent colour: green when full, through yellow, to red when empty (soft tones). Brighter on dark.
    const pctColor = (p) => `hsl(${Math.round(125 * Math.pow(Math.max(0, Math.min(100, p)) / 100, 1.6))}, ${isDark() ? 44 : 46}%, ${isDark() ? 68 : 36}%)`;

    // ---------- 날짜 ----------
    // 다음 결제일 (매달 N일, 그 달에 N일이 없으면 마지막 날)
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
    function dday(when) {
        const d = asDate(when);
        if (!d) return '';
        const day = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate());
        const n = Math.round((day(d) - day(new Date())) / 86400000);
        return n > 0 ? `D-${n}` : n === 0 ? 'D-DAY' : ''; // already past: nothing to count down to
    }
    // "2026-12-26" alone would be read as UTC and land on the day before in the Americas
    const asDate = (v) => { const d = v ? new Date(/^\d{4}-\d\d-\d\d$/.test(v) ? v + 'T00:00:00' : v) : null; return d && !isNaN(d) ? d : null; };
    // 충전일(크레딧 다시 차는 날)과 결제일(돈 나가는 날). 직접 넣은 날이 먼저, 없으면 서비스가 알려주는 날.
    const refillOf = (a, d) => nextBilling(a.refillDay) || asDate(d?.reset);
    const billOf = (a, d) => nextBilling(a.subDay) || asDate(d?.end) || asDate(d?.expire);
    // D-day: 직접 넣은 충전일 → 직접 넣은 결제일 → 서비스가 알려주는 충전일 → 결제일
    const ddayOf = (a, d) => nextBilling(a.refillDay) || nextBilling(a.subDay) || asDate(d?.reset) || asDate(d?.end) || asDate(d?.expire);
    const sameDay = (x, y) => x && y && x.toDateString() === y.toDateString();
    // 경고등: 결제일 당일 = 빨강, 1~3일 전 = 주황
    function lampOf(id) {
        const a = accById(id);
        if (!a || settings().lampOn === false) return '';
        const bill = billOf(a, S(id).d);
        if (!bill || (bill < new Date() && !sameDay(bill, new Date()))) return '';
        const t = dday(bill);
        // SVG 원: CSS 둥근 상자는 화면 배율에 따라 1픽셀씩 찌그러져 네모처럼 보인다
        const dot = (cls, title) => `<svg class="cpm-lamp ${cls}" viewBox="0 0 10 10" role="img" aria-label="${title}"><title>${title}</title><circle cx="5" cy="5" r="5"/></svg>`;
        if (t === 'D-DAY') return dot('cpm-lamp-today', '오늘 결제일');
        const m = /^D-([1-3])$/.exec(t);
        return m ? dot('cpm-lamp-soon', `결제일 ${m[1]}일 전`) : '';
    }
    const md = (d) => `${d.getMonth() + 1}/${d.getDate()}`;
    const daysLeft = (d) => { const t = dday(d); return t === 'D-DAY' ? '오늘' : t || '지남'; };
    const ddHtml = (d, date) => (date ? `<small class="cpm-dd-date">${md(date)}</small>` : '') + escapeHtml(d || '');
    const LIMIT_RESET = { daily: '매일', weekly: '매주', monthly: '매달' };

    // ---------- 한 줄에 보일 것 ----------
    function rowState(id) {
        const a = accById(id);
        const st = S(id);
        const lv = (p) => (p <= 10 ? 'low' : p <= 25 ? 'warn' : '');
        const bad = (msg, mark) => ({ err: true, n: mark, unit: '', html: escapeHtml(msg) });
        const ok = (o) => {
            const color = o.pct != null ? pctColor(o.pct) : '';
            const numHtml = `${o.pre ? `<small class="cpm-pre">${o.pre}</small>` : ''}${o.n}`;
            return { ...o, color, numHtml, html: `<span class="cpm-n"${color ? ` style="color:${color}"` : ''}>${numHtml}</span>${o.unit ? `<small>${o.unit}</small>` : ''}` };
        };
        if (!a) return bad('없는 계정', '!');
        const d = st.d;
        if (st.error && d) return bad('갱신 실패 · 마지막 확인 ' + new Date(st.successAt).toLocaleTimeString(), '!');
        if (!d) return bad(st.error || '확인 중…', st.error ? '!' : '…');
        const when = ddayOf(a, d);
        const dd = when ? { dday: dday(when), ddate: when } : {};
        if (d.kind === 'pct' || d.kind === 'sub') {
            if (d.pct == null) return bad('지금은 못 읽었어요', '!');
            const pct = Math.max(0, Math.min(100, d.pct));
            return ok({ pct, n: pct.toFixed(1), unit: '%', level: lv(pct), ...dd });
        }
        if (d.kind === 'bal') {
            // Full = the amount right after the last top-up (remembered automatically).
            const peak = Number(a.peak) || d.bal;
            const pct = peak > 0 ? Math.max(0, Math.min(100, (d.bal / peak) * 100)) : 0;
            const low = d.avail === false || d.bal <= (Number(a.warn) || 0);
            const shown = d.unit !== undefined ? fmtAmt(d.bal, d.unit) : sym(d.cur) + Number(d.bal).toFixed(2);
            const pre = d.unit !== undefined ? (d.unit || '') : sym(d.cur);
            return ok({ pct, n: pct.toFixed(1), unit: '%', money: shown, level: low ? 'low' : lv(pct), ...dd });
        }
        if (d.kind === 'used') return ok({ bal: true, n: Number(d.used).toFixed(2), pre: sym(d.cur), unit: '씀', ...dd });
        return bad('못 읽었어요', '!');
    }

    // Small grey line under each account: left = what is left in detail, right = the date that matters.
    function subParts(id) {
        const a = accById(id);
        const d = S(id).d;
        if (!a || !d) return null;
        // 오른쪽 날짜: 둘 다 있고 다르면 「충전 1/1 · D-11 · 결제 1/16」, 하나뿐이거나 같은 날이면 그 하나만
        const refill = refillOf(a, d), bill = billOf(a, d);
        const billTxt = refill && bill && !sameDay(refill, bill) ? `충전 ${md(refill)} · ${daysLeft(refill)} · 결제 ${md(bill)}${dday(bill) === 'D-DAY' ? ' 오늘' : ''}`
            : bill ? `결제 ${md(bill)} · ${daysLeft(bill)}`
            : refill ? `충전 ${md(refill)} · ${daysLeft(refill)}` : '';
        const exp = asDate(d.expire);
        const expTxt = exp ? `만료 ${md(exp)} · ${daysLeft(exp)}` : '';
        const right0 = !a.subDay && !a.refillDay && exp ? expTxt : billTxt;
        if (d.kind === 'pct') {
            const left = d.lim ? (d.unit !== undefined ? `${fmtAmt(d.rem, d.unit)} / ${fmtAmt(d.lim, d.unit)}` : d.money ? `${money(d.rem, 'USD')} / ${money(d.lim, 'USD')}` : `${fmt(d.rem)} / ${fmt(d.lim)}크레딧`) : '';
            return { left, right: right0 || (d.limReset ? `${LIMIT_RESET[d.limReset] || d.limReset} 초기화` : '') };
        }
        if (d.kind === 'sub') {
            const names = { today: '오늘', week: '이번 주', month: '이번 달', tokens: '토큰' };
            const q = d.quotas.filter((x) => x.left != null).map((x) => `${names[x.short] || x.short} ${x.left.toFixed(0)}%`);
            if (d.usd > 0.005) q.push(`잔액 ${money(d.usd, 'USD')}`);
            return { left: q.join(' · '), right: billTxt };
        }
        if (d.kind === 'bal') {
            const peak = Number(a.peak);
            return { left: `${amt(d.bal, d)}${peak > 0 ? ` / ${amt(peak, d)}` : ''}`, right: d.avail === false ? '잔액 부족' : right0 };
        }
        if (d.kind === 'used') return { left: '한도 없는 키 · 지금까지 쓴 금액', right: billTxt };
        return null;
    }
    const subHtml = (id) => {
        const p = subParts(id);
        if (!p || (!p.left && !p.right)) return '';
        return `<span>${escapeHtml(p.left)}</span><span>${escapeHtml(p.right)}</span>`;
    };

    // ---------- 입력창 위 막대 ----------
    const currentSource = (list) => (list.includes(settings().show) ? settings().show : list[0]);
    // One tap on the line: the switched-on accounts one by one → 전부 → back to the first.
    function flipSource() {
        const list = shownSources();
        if (list.length < 2) return false;
        const s = settings();
        const steps = [...list, '*all'];
        const cur = s.expanded ? '*all' : currentSource(list);
        const next = steps[(steps.indexOf(cur) + 1) % steps.length];
        if (next === '*all') s.expanded = true;
        else { s.expanded = false; s.show = next; }
        save(); render(); syncSettingsUI();
        return true;
    }

    function rowHtml(id, tag, flip, padDday, list = [id]) {
        const r = rowState(id);
        const cls = ['cpm-row', r.err ? 'cpm-err' : '', r.bal ? 'cpm-bal' : '', r.level ? 'cpm-' + r.level : ''].filter(Boolean).join(' ');
        // 잔액이 있는 계정은 날짜 칸에 금액만: 퍼센트와 같은 줄에 나란히 (충전액·결제일은 꾹 누르면 뜨는 창에)
        const dd = r.money ? `<span class="cpm-dday cpm-dmoney">${escapeHtml(r.money)}</span>`
            : r.dday ? `<span class="cpm-dday${/^D-(DAY|[1-3])$/.test(r.dday) ? ' cpm-dday-soon' : ''}">${ddHtml(r.dday, r.ddate)}</span>`
            : padDday ? '<span class="cpm-dday cpm-dday-pad"><small class="cpm-dd-date">0/0</small>D-00</span>' : '';
        // 이름 칸: 켜 둔 계정 이름을 안 보이게 겹쳐 두어, 가장 긴 이름에 폭이 맞고 줄마다 같다. 경고등은 이름 오른쪽 위
        const nm = (x, ghost) => `<span class="cpm-nm${ghost ? ' cpm-src-ghost" aria-hidden="true' : ''}"><span class="cpm-nm-t">${escapeHtml(accName(accById(x) || { type: 'relay' }))}</span>${lampOf(x)}</span>`;
        const name = tag ? `<span class="cpm-src${flip ? ' cpm-src-flip' : ''}">${nm(id)}${list.filter((x) => x !== id).map((x) => nm(x, true)).join('')}</span>` : '';
        const lamp = tag ? '' : lampOf(id);
        // 숫자 칸: 켜 둔 계정 중 가장 긴 숫자에 맞춰 막대 끝도 줄마다 같게
        const len = Math.max(...list.map((x) => { const o = rowState(x); return o.err ? 0 : `${o.pre || ''}${o.n}`.length; }));
        const mlen = Math.max(...list.map((x) => (rowState(x).money || '').length));
        return `<div class="${cls}" style="--cpm-nw:${(len * 0.62).toFixed(2)}em;--cpm-dw:${(mlen * 0.64).toFixed(2)}em">${name}${lamp}<span class="cpm-track"><span class="cpm-fill" style="width:${r.pct != null ? r.pct : 0}%"></span></span><span class="cpm-text">${r.html}</span>${dd}</div>`;
    }

    // Tap = one thing, press and hold (or right-click) = another.
    function tapHold(el, tap, hold) {
        let t = null, held = false, at = null;
        const stop = () => { clearTimeout(t); t = null; };
        el.addEventListener('pointerdown', (e) => {
            stop();
            held = false; at = null;
            if (e.button !== 0) return; // 오른쪽 클릭은 contextmenu에서
            at = { x: e.clientX, y: e.clientY };
            t = setTimeout(() => { t = null; held = true; navigator.vibrate?.(12); hold(e); }, 480);
        });
        el.addEventListener('pointermove', (e) => { if (t && at && Math.hypot(e.clientX - at.x, e.clientY - at.y) > 10) stop(); });
        // click 대신 손을 뗄 때 처리: 누르는 사이 줄이 새로 그려지면 브라우저가 click을 안 보내서 씹힌다
        el.addEventListener('pointerup', (e) => {
            stop();
            const ok = at && !held && e.button === 0 && Math.hypot(e.clientX - at.x, e.clientY - at.y) <= 10;
            at = null;
            if (ok) tap(e);
        });
        el.addEventListener('pointercancel', () => { stop(); at = null; });
        el.addEventListener('pointerleave', stop);
        el.addEventListener('contextmenu', (e) => { e.preventDefault(); if (!held) { stop(); held = true; hold(e); } });
    }

    function ensureBar() {
        let bar = document.getElementById('cpm-bar');
        if (bar) return bar;
        const sendForm = document.getElementById('send_form');
        if (!sendForm?.parentElement) return null;
        bar = document.createElement('div');
        bar.id = 'cpm-bar';
        lastPlace = '';
        sendForm.parentElement.prepend(bar);
        // Tap: next account (… → 전부). Press and hold: the on/off panel. With only one account a tap opens the panel.
        tapHold(bar, () => { if (!flipSource()) openPanel(bar); }, () => openPanel(bar));
        return bar;
    }

    // ---------- 상태창 자리: 입력창 위에 다른 줄(QR 버튼, 다른 확장 막대)이 있으면 항상 그 위로 ----------
    // Themes often lift the quick-reply row out of the input box, so document order alone is not enough:
    // measure what is really drawn between the bar and the input box, and move up by the overlap.
    const BAR_GAP = 4;
    let barMoves = 0, placeQueued = 0, lastPlace = '';
    const ROW_SKIP = '#cpm-bar, #cpm-box, #cpm-pop, #cpm-alarm, #send_form, #form_sheld, #sheld, #chat, #toast-container, #dialogue_del_mes, #options, #extensionsMenu, .autoComplete-wrap, .popup, dialog, script, style, body, html';
    // Menus and windows float over the page only while they are open, so the bar must not climb over them.
    // Their inner lines look just like rows, so judge the floating box they sit in, not the line itself:
    // a tall box is a menu or window, and so is a small one that showed up right after a tap.
    const MENUS = '#chat, #dialogue_del_mes, #cpm-pop, #options, #extensionsMenu, .options-content, .list-group, .ctx-menu, .popup, dialog, [role=menu], [role=dialog], [popover]';
    const isPopup = new WeakMap(); // floating box -> was it opened by a tap
    let lastTap = -Infinity;
    function inPopup(el, form) {
        if (el.closest('#qr--bar')) return false;
        if (el.closest(MENUS)) return true;
        let box = null;
        for (let n = el; n && !n.contains(form) && n !== form; n = n.parentElement) {
            if (!/^(absolute|fixed)$/.test(getComputedStyle(n).position)) continue;
            if (n.getBoundingClientRect().height > 130) return true;
            box = n;
        }
        if (!box) return false;
        if (!isPopup.has(box)) isPopup.set(box, performance.now() - lastTap < 3000);
        return isPopup.get(box);
    }
    // Finding what is drawn above the input box is the slow part (the browser has to hit-test the whole chat),
    // so it is done once per placement. Measuring the found elements again afterwards is cheap.
    function thingsAboveInput(bar, form) {
        const f = form.getBoundingClientRect();
        const found = new Set(form.parentElement.querySelectorAll(':scope > *, :scope > * > *, #qr--bar *'));
        for (const el of document.body.children) if (getComputedStyle(el).position === 'fixed') found.add(el);
        // Also whatever is really drawn there, however deep some other extension put it.
        for (let y = f.top - 3; y > Math.max(0, f.top - 220); y -= 12) {
            // A row is at least 35% wide, so it always covers one of these two spots.
            for (const x of [0.33, 0.67]) {
                // Asking only for the top element is quick. Most spots are bare chat, and then nothing covers it there.
                const at = [f.left + f.width * x, y];
                if (!document.elementFromPoint(...at)?.closest('#chat')) document.elementsFromPoint(...at).forEach((el) => found.add(el));
            }
        }
        return [...found].filter((el) => !bar.contains(el) && !el.contains(bar) && !el.matches(ROW_SKIP) && !el.closest('#chat'));
    }
    function rowsAboveInput(things, form) {
        const f = form.getBoundingClientRect();
        const rows = [];
        for (const el of things) {
            const r = el.getBoundingClientRect();
            // Rows only: a menu or window that opens for a moment is taller, an icon is smaller.
            const wide = el.closest('#qr--bar') ? r.width > 8 : r.width >= f.width * 0.35;
            if (!wide || r.height < 8 || r.height > 130 || r.top >= f.top - 1 || r.bottom < f.top - 260) continue;
            const st = getComputedStyle(el);
            if (st.visibility === 'hidden' || Number(st.opacity) < 0.05 || inPopup(el, form)) continue;
            rows.push(r);
        }
        return rows.sort((x, y) => y.top - x.top);
    }
    function clearLift(bar) {
        bar.style.removeProperty('margin-bottom');
        bar.style.removeProperty('translate');
        delete bar.dataset.lift;
        const chat = document.getElementById('chat');
        if (chat?.dataset.cpmPad) { chat.style.paddingBottom = ''; delete chat.dataset.cpmPad; }
    }
    function placeBar() {
        const bar = document.getElementById('cpm-bar');
        const form = document.getElementById('send_form');
        if (!bar || !form?.parentElement || !bar.offsetHeight) return;
        // A window that covers the whole page is open: nobody sees the bar. The 'close' listener looks again.
        if (document.querySelector('dialog:modal')) return;
        // Stay first in the stack. Capped, so two extensions that both insist cannot loop forever.
        if (bar !== form.parentElement.firstElementChild && barMoves < 20) { barMoves++; form.parentElement.prepend(bar); }
        let things = thingsAboveInput(bar, form);
        const hit = (rows = rowsAboveInput(things, form)) => { const b = bar.getBoundingClientRect(); return rows.some((r) => r.top < b.bottom - 0.5 && r.bottom > b.top + 0.5); };
        const shot = (rows = rowsAboveInput(things, form)) => { const b = bar.getBoundingClientRect(); return [b.top, b.bottom, form.getBoundingClientRect().top, ...rows.map((r) => r.top)].map(Math.round).join(); };
        // Nothing moved since the last time: leave the page alone.
        const rowsNow = rowsAboveInput(things, form);
        const now = shot(rowsNow);
        if (now === lastPlace) return;
        if (!bar.dataset.lift && !hit(rowsNow)) { lastPlace = now; return; }

        // Measure without any lift, then try the ways to lift until one really works. All of it happens before the next
        // paint. Theme transitions are held off meanwhile, or the bar would be measured before it has moved.
        const chat = document.getElementById('chat');
        const fromEnd = chat ? chat.scrollHeight - chat.scrollTop - chat.clientHeight : 0;
        bar.style.setProperty('transition', 'none', 'important');
        clearLift(bar);
        things = thingsAboveInput(bar, form); // rows may have come down with the bar
        const start = bar.getBoundingClientRect();
        const formTop = form.getBoundingClientRect().top;
        let lift = 0;
        // Climb over the rows one after another, in case several are stacked.
        for (const r of rowsAboveInput(things, form)) {
            if (r.top < start.bottom - lift + BAR_GAP - 0.5 && r.bottom > start.top - lift) lift = start.bottom - r.top + BAR_GAP;
        }
        if (lift > 0) {
            const goal = start.bottom - Math.min(320, lift);
            const margin = parseFloat(getComputedStyle(bar).marginBottom) || 0;
            const ways = {
                margin: (n) => bar.style.setProperty('margin-bottom', `${margin + n}px`, 'important'), // the chat makes room by itself
                shift: (n) => bar.style.setProperty('translate', `0 ${-n}px`, 'important'), // for themes that pin the bar or the rows
            };
            for (const [name, set] of Object.entries(ways)) {
                clearLift(bar);
                bar.dataset.lift = name;
                let n = lift;
                for (let i = 0; i < 4; i++) {
                    set(n);
                    const off = bar.getBoundingClientRect().bottom - goal;
                    if (Math.abs(off) < 1) break;
                    n = Math.min(600, Math.max(0, n + off)); // a zoomed page needs more or less than measured
                }
                if (!hit() && (name === 'shift' || Math.abs(form.getBoundingClientRect().top - formTop) < 2)) break;
            }
            if (bar.dataset.lift === 'shift' && chat) {
                const under = chat.getBoundingClientRect().bottom - bar.getBoundingClientRect().top;
                if (under > 0) { chat.style.paddingBottom = `${Math.ceil(under)}px`; chat.dataset.cpmPad = '1'; }
            }
        }
        void bar.offsetHeight;
        bar.style.removeProperty('transition');
        // Keep the reading position, counted from the end of the chat.
        if (chat) { const top = chat.scrollHeight - chat.clientHeight - fromEnd; if (Math.abs(chat.scrollTop - top) > 1) chat.scrollTop = top; }
        lastPlace = shot();
    }
    function queuePlaceBar() {
        if (placeQueued) return;
        placeQueued = requestAnimationFrame(() => { placeQueued = 0; placeBar(); });
    }
    function watchBar() {
        const form = document.getElementById('send_form');
        const sheld = form?.parentElement;
        if (!sheld) return;
        const size = new ResizeObserver(queuePlaceBar);
        const follow = (list) => {
            if (Array.isArray(list) && list.every((m) => m.target.closest?.('#cpm-bar'))) return; // the bar's own redraw places itself
            [sheld, form, document.getElementById('qr--bar')].filter(Boolean).forEach((el) => size.observe(el));
            queuePlaceBar();
        };
        // Rows appear, vanish or get restyled (QR sets, other extensions).
        new MutationObserver(follow).observe(sheld, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'hidden'] });
        new MutationObserver(queuePlaceBar).observe(document.body, { childList: true });
        // Theme changes: custom CSS is swapped inside <head>.
        new MutationObserver(() => { queuePlaceBar(); setTimeout(queuePlaceBar, 400); }).observe(document.head, { childList: true, subtree: true, characterData: true });
        sheld.addEventListener('transitionend', (e) => { if (!e.target.closest('#cpm-bar')) queuePlaceBar(); });
        window.addEventListener('resize', queuePlaceBar);
        document.addEventListener('close', queuePlaceBar, true); // a covering window has closed
        // Look again soon after a tap, so a window it opened is recognised as one.
        // Most taps open nothing, so look only when something outside the chat really changed.
        let tapTimer = 0, tapChanged = false;
        const tapWatch = new MutationObserver((list) => {
            if (tapChanged) return;
            tapChanged = list.some((m) => { const el = m.target.nodeType === 1 ? m.target : m.target.parentElement; return el && !el.closest('#chat, #cpm-bar, #cpm-box, #cpm-pop, #cpm-settings'); });
        });
        const afterTap = () => { tapTimer = 0; tapWatch.disconnect(); if (tapChanged) queuePlaceBar(); tapChanged = false; };
        for (const type of ['pointerdown', 'click']) document.addEventListener(type, () => {
            lastTap = performance.now();
            if (!tapTimer) tapWatch.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style', 'hidden', 'open'] });
            clearTimeout(tapTimer);
            tapTimer = setTimeout(afterTap, 300);
        }, { capture: true, passive: true });
        follow();
        setTimeout(queuePlaceBar, 1500); // late fonts and theme CSS
    }

    function ensureBox() {
        let box = document.getElementById('cpm-box');
        if (box) return box;
        box = document.createElement('div');
        box.id = 'cpm-box';
        document.body.appendChild(box);
        box.addEventListener('click', () => { if (!box.dataset.dragged) openPanel(box); });
        dragBox(box);
        return box;
    }
    // Drag the little box anywhere; the spot is remembered (as a share of the screen, so it survives rotation).
    function dragBox(box) {
        let start = null;
        box.addEventListener('pointerdown', (e) => {
            const r = box.getBoundingClientRect();
            start = { x: e.clientX, y: e.clientY, left: r.left, top: r.top, moved: false };
            delete box.dataset.dragged;
        });
        box.addEventListener('pointermove', (e) => {
            if (!start) return;
            const dx = e.clientX - start.x, dy = e.clientY - start.y;
            if (!start.moved && Math.hypot(dx, dy) < 8) return;
            if (!start.moved) { start.moved = true; try { box.setPointerCapture(e.pointerId); } catch { /* ignore */ } }
            e.preventDefault();
            const left = Math.min(Math.max(4, start.left + dx), innerWidth - box.offsetWidth - 4);
            const top = Math.min(Math.max(4, start.top + dy), innerHeight - box.offsetHeight - 4);
            box.style.left = left + 'px'; box.style.right = 'auto'; box.style.top = top + 'px';
        });
        const end = () => {
            if (!start) return;
            if (start.moved) {
                box.dataset.dragged = '1';
                setTimeout(() => { delete box.dataset.dragged; }, 400);
                const r = box.getBoundingClientRect();
                settings().boxPos = { x: (r.left + r.width) / innerWidth, y: r.top / innerHeight };
                save();
            }
            start = null;
        };
        box.addEventListener('pointerup', end);
        box.addEventListener('pointercancel', end);
    }
    // Default: just under SillyTavern's top bar, near the right edge. After a drag: wherever the user left it.
    function placeBox() {
        const box = document.getElementById('cpm-box');
        if (!box) return;
        // 채팅 칸·입력칸을 높이 띄우는 테마에서는 그 바로 위로 (상단 메뉴 창보다는 아래)
        const z = ['sheld', 'form_sheld'].map((id) => document.getElementById(id)).filter(Boolean).map((el) => parseInt(getComputedStyle(el).zIndex, 10) || 0);
        box.style.zIndex = String(Math.max(3000, ...z.map((n) => n + 1)));
        const p = settings().boxPos;
        if (p && p.x > 0 && p.y >= 0) {
            box.style.right = 'auto';
            box.style.left = `${Math.min(Math.max(4, p.x * innerWidth - box.offsetWidth), innerWidth - box.offsetWidth - 4)}px`;
            box.style.top = `${Math.min(Math.max(4, p.y * innerHeight), innerHeight - box.offsetHeight - 4)}px`;
            return;
        }
        box.style.left = 'auto';
        box.style.right = '';
        const top = ['top-settings-holder', 'top-bar'].map((id) => document.getElementById(id)).filter(Boolean)
            .map((el) => el.getBoundingClientRect()).filter((r) => r.height > 0 && r.top < innerHeight / 3)
            .reduce((m, r) => Math.max(m, r.bottom), 0);
        box.style.top = `${Math.round(top) + 8}px`;
    }

    function render() {
        renderBar(); placeBar(); renderBox(); paintStatus(); addWandItem(); applyTheme();
        if (!settings().enabled) closePanel(); else if (document.getElementById('cpm-pop')) paintPanel();
    }
    const anyLoading = () => Object.values(live).some((x) => x.loading);
    function renderBar() {
        const s = settings();
        let bar = document.getElementById('cpm-bar');
        if (!s.enabled || isFloat()) { if (bar) { clearLift(bar); bar.remove(); lastPlace = ''; } return; }
        bar = ensureBar();
        if (!bar) return;
        const list = shownSources();
        bar.classList.toggle('cpm-loading', anyLoading());
        bar.classList.toggle('cpm-open', !!s.expanded && list.length > 1);
        if (!list.length) {
            const msg = !accounts().length ? '확장 설정에서 계정을 추가해 주세요' : accounts().some((a) => a.on !== false && !hasKey(a)) ? '이 기기에는 키가 없어요 · 확장 설정에서 넣어 주세요' : '보일 항목이 다 꺼져 있어요';
            bar.innerHTML = `<div class="cpm-row cpm-err"><span class="cpm-text">${msg}</span></div>`;
            return;
        }
        const pad = list.some((id) => rowState(id).dday || rowState(id).money);
        if (s.expanded && list.length > 1) { bar.innerHTML = list.map((id) => rowHtml(id, true, false, pad, list)).join(''); return; }
        const cur = currentSource(list);
        bar.innerHTML = rowHtml(cur, true, list.length > 1, pad, list);
    }
    function renderBox() {
        const s = settings();
        let box = document.getElementById('cpm-box');
        const list = shownSources();
        if (!s.enabled || !isFloat() || !list.length) { box?.remove(); return; }
        box = ensureBox();
        box.dataset.look = s.look;
        // Four columns shared by every line (name · number · unit · D-day), so the numbers line up.
        box.innerHTML = list.map((id) => {
            const r = rowState(id);
            const cls = ['cpm-box-row', r.err ? 'cpm-err' : '', r.level ? 'cpm-' + r.level : ''].filter(Boolean).join(' ');
            return `<div class="${cls}"><span class="cpm-box-name cpm-nm"><span class="cpm-nm-t">${escapeHtml(accName(accById(id)))}</span>${lampOf(id)}</span><span class="cpm-box-num"${r.color ? ` style="color:${r.color}"` : ''}>${r.err ? escapeHtml(r.n) : r.numHtml}</span>`
                + `<span class="cpm-box-unit">${escapeHtml(r.unit || '')}</span><span class="cpm-box-dday">${r.money ? `<small class="cpm-dd-date">잔액</small>${escapeHtml(r.money)}` : ddHtml(r.dday, r.ddate)}</span></div>`;
        }).join('');
        box.style.setProperty('--cpm-bdw', `${Math.max(34, ...list.map((id) => rowState(id).money ? rowState(id).money.length * 5 + 4 : 0))}px`);
        applySize();
        placeBox();
    }

    // ---------- 빠른 창: 누르면 뜨는 작은 창 (계정별 켜기·끄기, 위치, 보기, 미터 끄기) ----------
    const VIEWS = [['one', '하나씩'], ['all', '전부 한꺼번에']];
    const LOOKS = [['bar', '상태창'], ['box', '플로팅']];
    const viewOf = (s) => (s.expanded ? 'all' : 'one');
    const isFloat = () => settings().look !== 'bar';

    // Some themes make <body> the frame that position:fixed is measured from, and that frame can be 0px tall.
    // The browser's top layer is always measured from the real screen.
    function toTopLayer(el) {
        if (typeof el.showPopover !== 'function') return;
        el.setAttribute('popover', 'manual');
        try { el.showPopover(); } catch { el.removeAttribute('popover'); }
    }
    let panelAnchor = null;
    function closePanel() {
        document.getElementById('cpm-pop')?.remove();
        sliding = false;
        panelAnchor = null;
        document.removeEventListener('pointerdown', outsidePanel, true);
    }
    function outsidePanel(e) {
        const pop = document.getElementById('cpm-pop');
        if (!pop || pop.contains(e.target) || panelAnchor?.contains(e.target)) return;
        closePanel();
    }
    function openPanel(anchor) {
        if (document.getElementById('cpm-pop')) { closePanel(); return; }
        panelAnchor = anchor;
        const pop = document.createElement('div');
        pop.id = 'cpm-pop';
        document.body.appendChild(pop);
        toTopLayer(pop);
        paintPanel();
        document.addEventListener('pointerdown', outsidePanel, true);
        refreshAll(true).then(paintPanel);
    }
    function paintPanel() {
        const pop = document.getElementById('cpm-pop');
        if (!pop || sliding) return;
        themeEl(pop);
        applyBg();
        const s = settings();
        const rows = accounts().map((a) => {
            const on = a.on !== false;
            const key = hasKey(a);
            let val = '', cls = '';
            if (!key) { val = '키 없음'; cls = 'cpm-p-off'; }
            else if (!on) { val = '꺼짐'; cls = 'cpm-p-off'; }
            else {
                const r = rowState(a.id);
                val = r.err ? escapeHtml(r.n) : `<span class="cpm-n"${r.color ? ` style="color:${r.color}"` : ''}>${r.numHtml}</span>${r.unit ? `<small>${escapeHtml(r.unit)}</small>` : ''}`;
                cls = r.err ? 'cpm-err' : r.level ? 'cpm-' + r.level : '';
            }
            const sub = key && on ? subHtml(a.id) : !key ? '<span>키는 기기마다 따로 넣어요 (확장 설정)</span>' : '';
            return `<div class="cpm-p-row ${cls}">
                <div class="cpm-p-main"><span class="cpm-p-name">${escapeHtml(accName(a))}${on && key ? lampOf(a.id) : ''}</span></div>
                ${sub ? `<div class="cpm-p-sub cpm-sub2">${sub}</div>` : ''}
                <span class="cpm-p-val">${val}</span>
                <button type="button" class="cpm-p-switch" role="switch" aria-checked="${on}" data-id="${escapeHtml(a.id)}" ${key ? '' : 'disabled'} aria-label="${escapeHtml(accName(a))} 켜기/끄기"></button>
            </div>`;
        }).join('') || '<div class="cpm-p-row cpm-p-off"><div class="cpm-p-main"><span class="cpm-p-name">계정이 없어요</span></div><div class="cpm-p-sub">확장 설정 맨 아래에서 추가해요</div></div>';
        const at = Math.max(0, ...Object.values(live).map((x) => x.at));
        const when = at ? new Date(at).toLocaleTimeString('ko-KR', { hour: 'numeric', minute: '2-digit' }) : '';
        pop.innerHTML = `
            <div class="cpm-p-head"><b>크레딧 미터</b><span class="cpm-p-when">${when ? when + ' 확인' : ''}</span><button type="button" class="cpm-p-icon" data-act="mode" title="${isDark() ? '밝게' : '어둡게'}" aria-label="${isDark() ? '밝게' : '어둡게'}">${isDark() ? SUN : MOON}</button><button type="button" class="cpm-p-icon" data-act="refresh" title="지금 확인">↻</button></div>
            <div class="cpm-p-list">${rows}</div>
            <div class="cpm-p-label">위치</div>
            <div class="cpm-p-seg">${LOOKS.map(([v, t]) => `<button type="button" data-look="${v}" aria-pressed="${s.look === v}">${t}</button>`).join('')}</div>
            ${isFloat() ? '' : `<div class="cpm-p-label">보기 <span class="cpm-p-tip">줄을 누를 때마다 다음으로 넘어가요</span></div>
            <div class="cpm-p-seg">${VIEWS.map(([v, t]) => `<button type="button" data-view="${v}" aria-pressed="${viewOf(s) === v}">${t}</button>`).join('')}</div>`}
            <div class="cpm-p-label">불투명도</div>
            ${bgHtml()}
            ${isFloat() ? sizeHtml() : ''}
            <button type="button" class="cpm-p-off-btn" data-act="off">크레딧 미터 끄기</button>
            <div class="cpm-p-foot">다시 켤 때는 요술봉 메뉴의 「크레딧 미터 켜기」</div>`;
        bindBg(pop);
        bindSize(pop);
        pop.onclick = (e) => {
            const sw = e.target.closest('.cpm-p-switch');
            if (sw && !sw.disabled) {
                const a = accById(sw.dataset.id);
                if (!a) return;
                a.on = a.on === false;
                save(); render(); paintPanel(); syncSettingsUI();
                if (a.on) refreshAcc(a, true).then(paintPanel);
                return;
            }
            const lk = e.target.closest('[data-look]');
            if (lk) { if (s.look !== lk.dataset.look) { s.look = lk.dataset.look; save(); closePanel(); render(); syncSettingsUI(); } return; }
            const vw = e.target.closest('[data-view]');
            if (vw) { s.expanded = vw.dataset.view === 'all'; save(); render(); syncSettingsUI(); return; }
            const act = e.target.closest('[data-act]')?.dataset.act;
            if (act === 'refresh') refreshAll(true).then(paintPanel);
            if (act === 'mode') { s.mode = isDark() ? 'light' : 'dark'; save(); render(); paintPanel(); syncSettingsUI(); return; }
            if (act === 'off') { s.enabled = false; save(); closePanel(); render(); syncSettingsUI(); toastr?.info?.('크레딧 미터를 껐어요. 요술봉 메뉴에서 다시 켤 수 있어요', '🪙 크레딧 미터'); }
        };
        placePanel();
    }
    // Under the box when it sits high on the screen, above the bar when it sits low.
    function placePanel() {
        const pop = document.getElementById('cpm-pop');
        if (!pop || !panelAnchor?.isConnected) return;
        const a = panelAnchor.getBoundingClientRect();
        const w = Math.min(300, innerWidth - 16);
        pop.style.width = w + 'px';
        pop.style.left = Math.min(Math.max(8, a.right - w), innerWidth - w - 8) + 'px';
        if (a.top < innerHeight / 2) { pop.style.top = (a.bottom + 8) + 'px'; pop.style.bottom = 'auto'; pop.style.maxHeight = (innerHeight - a.bottom - 16) + 'px'; }
        else { pop.style.bottom = (innerHeight - a.top + 8) + 'px'; pop.style.top = 'auto'; pop.style.maxHeight = (a.top - 16) + 'px'; }
        // Older browsers without popover: undo whatever offset the theme's frame adds.
        const gap = pop.matches('[popover]') ? 0 : a.top - 8 - pop.getBoundingClientRect().bottom;
        if (a.top >= innerHeight / 2 && Math.abs(gap) > 24) pop.style.bottom = (parseFloat(pop.style.bottom) - gap) + 'px';
    }

    // ---------- 요술봉 메뉴: 미터 전체 켜기·끄기 ----------
    function addWandItem() {
        const menu = document.getElementById('extensionsMenu');
        if (!menu) return;
        let it = document.getElementById('cpm-wand');
        if (!it) {
            it = document.createElement('div');
            it.id = 'cpm-wand';
            it.className = 'list-group-item flex-container flexGap5 interactable';
            it.tabIndex = 0;
            // 다른 확장과 같은 구조: 아이콘 칸(extensionsMenuExtensionButton) + 글자
            it.innerHTML = '<div class="fa-solid fa-coins extensionsMenuExtensionButton"></div><span class="cpm-wand-text"></span>';
            it.addEventListener('click', () => {
                const s = settings();
                s.enabled = !s.enabled; save(); render(); syncSettingsUI();
                if (s.enabled) refreshAll(true);
            });
            menu.appendChild(it);
        }
        it.querySelector('.cpm-wand-text').textContent = settings().enabled ? '크레딧 미터 끄기' : '크레딧 미터 켜기';
    }
    let syncSettingsUI = () => {};

    // ---------- 알림은 화면이 다 켜진 뒤에 ----------
    // 실리 로딩 화면이 떠 있는 동안 띄우면 가려진 채 사라진다. 로딩 화면이 걷히고, 탭을 보고 있을 때까지 미룬다.
    let appReady = false; // 실리의 APP_READY
    let shown = false; // 이제 알림을 띄워도 됨
    const waiting = [];
    const whenShown = (fn) => { if (shown) fn(); else waiting.push(fn); };
    const loaderUp = () => ['preloader', 'loader', 'load-spinner'].some((id) => document.getElementById(id)?.getClientRects().length);
    function watchReady() {
        let clear = 0; // 로딩 화면 없이 지난 횟수 (0.5초마다)
        const t = setInterval(() => {
            clear = loaderUp() || document.hidden ? 0 : clear + 1;
            // APP_READY를 못 받은 옛 버전은 로딩 화면이 5초 없으면 켜진 것으로 본다
            if (clear < (appReady ? 3 : 10)) return;
            clearInterval(t);
            shown = true;
            waiting.splice(0).forEach((fn) => { try { fn(); } catch (e) { console.error('[credit-meter]', e); } });
        }, 500);
    }
    const note = (kind, msg) => whenShown(() => window.toastr?.[kind]?.(msg, '🪙 크레딧 미터'));

    // ---------- 가져오기 ----------
    function warnIfCrossed(prev, now, what) {
        if (prev == null || now == null || settings().lowAlert === false) return;
        for (const t of [25, 10]) if (prev > t && now <= t) note('warning', `${what} ${t}% 아래로 내려갔어요`);
    }
    async function refreshAcc(a, manual = false) {
        if (!settings().enabled || !ready(a)) return;
        const st = S(a.id);
        if (st.loading) return;
        if (!manual && Date.now() - st.at < 20000) return;
        st.loading = true;
        const prev = st.d;
        try {
            const d = await TYPES[a.type].fetch(a, getKey(a.id));
            if (live[a.id] !== st || !settings().enabled) return;
            st.successAt = Date.now(); st.d = d; st.error = '';
            const name = accName(a);
            if (d.kind === 'bal') {
                // The balance went up (a top-up) or there is no reference yet: this is the new "full".
                if (!(Number(a.peak) > 0) || d.bal > Number(prev?.bal ?? a.peak) + 0.005 || a.peakCur !== d.cur) { a.peak = d.bal; a.peakCur = d.cur; save(); }
                const t = Number(a.warn) || 0;
                if (settings().lowAlert !== false && prev?.kind === 'bal' && t > 0 && prev.bal > t && d.bal <= t) note('warning', `${name} 잔액이 ${d.unit !== undefined ? fmtAmt(t, d.unit) : money(t, d.cur)} 아래로 내려갔어요`);
            } else if (d.pct != null) warnIfCrossed(prev?.pct, d.pct, `${name} 남은 양이`);
        } catch (e) {
            if (live[a.id] !== st || !settings().enabled) return;
            st.error = (e instanceof TypeError ? '브라우저가 직접 연결을 막았어요' : String(e.message || e)).slice(0, 120);
            if (manual) note('error', `${accName(a)}: ${st.error}`);
        } finally {
            st.loading = false; st.at = Date.now();
            if (live[a.id] === st) scheduleMeterRender();
        }
    }
    let meterFrame = 0;
    function scheduleMeterRender() {
        if (meterFrame) return;
        meterFrame = requestAnimationFrame(() => { meterFrame = 0; render(); });
    }
    const refreshAll = (manual = false) => Promise.all(accounts().map((a) => refreshAcc(a, manual))).then(scheduleMeterRender);

    // ---------- 결제일 당일 알림 ----------
    const todayKey = () => { const n = new Date(); return `${n.getFullYear()}-${n.getMonth() + 1}-${n.getDate()}`; };
    let alarmWait = null;
    const modalOpen = () => { try { return !!document.querySelector('dialog:modal'); } catch { return !!document.querySelector('dialog[open]'); } };
    function checkBillDay() {
        const s = settings();
        if (!shown || !s.enabled || s.billAlarm === false) return;
        if (!s.alarmed || typeof s.alarmed !== 'object') s.alarmed = {};
        const today = todayKey(), local = localAlarmed();
        const due = accounts().filter((a) => {
            if (a.on === false || s.alarmed[a.id] === today || local[a.id] === today) return false;
            const bill = billOf(a, S(a.id).d);
            return sameDay(bill, new Date()); // a date already past must not ring again every day
        });
        if (!due.length) return;
        // While one of SillyTavern's own dialogs is open, nothing outside it can be tapped: come back once it is closed.
        if (modalOpen()) { clearTimeout(alarmWait); alarmWait = setTimeout(checkBillDay, 1500); return; }
        due.forEach((a) => { s.alarmed[a.id] = local[a.id] = today; });
        writeLocal(ALARMED_KEY, JSON.stringify(local));
        save();
        showBillAlarm(due);
    }
    // 결제일 경고창: 글라스모피즘 창, 닫기(×)·확인 버튼, 바깥 누르기·Esc로도 닫힘
    function showBillAlarm(due) {
        document.getElementById('cpm-alarm')?.remove();
        const wrap = document.createElement('div');
        wrap.id = 'cpm-alarm';
        const rows = due.map((a) => {
            return `<div class="cpm-al-row"><span class="cpm-al-name">${escapeHtml(accName(a))}</span></div>`;
        }).join('');
        wrap.innerHTML = `<div class="cpm-al-card" role="alertdialog" aria-modal="true" aria-labelledby="cpm-al-title">
            <button type="button" class="cpm-al-x" aria-label="닫기">×</button>
            <div class="cpm-al-siren" aria-hidden="true">🚨</div>
            <div class="cpm-al-title" id="cpm-al-title">${due.every((a) => !a.subDay && S(a.id).d?.expire) ? '오늘 크레딧이 만료돼요' : '오늘은 결제일이에요'}</div>
            <div class="cpm-al-list">${rows}</div>
            <div class="cpm-al-hint">카드 잔액이나 구독 갱신을 확인해 보세요</div>
            <button type="button" class="cpm-al-ok">확인</button>
            <button type="button" class="cpm-al-off">결제일 경고창 그만 띄우기</button>
        </div>`;
        document.body.appendChild(wrap);
        toTopLayer(wrap);
        themeEl(wrap);
        const close = () => { wrap.remove(); document.removeEventListener('keydown', onKey, true); };
        const onKey = (e) => { if (e.key === 'Escape') close(); };
        document.addEventListener('keydown', onKey, true);
        wrap.addEventListener('click', (e) => {
            if (e.target.closest('.cpm-al-off')) {
                settings().billAlarm = false; save(); syncSettingsUI(); close();
                toastr?.info?.('결제일 경고창을 껐어요. 설정의 「알림」에서 다시 켤 수 있어요', '🪙 크레딧 미터');
                return;
            }
            if (e.target === wrap || e.target.closest('.cpm-al-x, .cpm-al-ok')) close();
        });
    }

    function schedule() {
        clearInterval(timer);
        const min = Math.max(1, Number(settings().everyMin) || 5);
        timer = setInterval(() => { if (!document.hidden) { refreshAll(); checkBillDay(); } }, min * 60000);
    }

    // ---------- 설정 화면 ----------
    let paintAcctStates = null;
    // Settings top card: every switched-on account, one block each.
    function paintStatus() {
        paintAcctStates?.();
        const box = document.querySelector('#cpm-status .cpm-st-list');
        if (!box) return;
        const list = shownSources();
        if (!list.length) {
            box.innerHTML = `<div class="cpm-st-empty">${!accounts().length ? '맨 아래에서 계정을 추가하면 여기 떠요' : '켜 둔 계정이 없거나 키가 비어 있어요'}</div>`;
            return;
        }
        box.innerHTML = list.map((id) => {
            const r = rowState(id);
            const val = r.err ? `<span class="cpm-st-err">${r.html}</span>`
                : `<span class="cpm-st-n"${r.color ? ` style="color:${r.color}"` : ''}>${r.numHtml}</span><small>${escapeHtml(r.unit || '')}</small>`;
            const sub = subHtml(id);
            return `<div class="cpm-st-row">
                <div class="cpm-st-top"><span class="cpm-st-name">${escapeHtml(accName(accById(id)))}${lampOf(id)}</span><span class="cpm-st-val">${val}</span></div>
                ${r.nobar || r.bal || r.err ? '' : `<div class="cpm-st-track"><span class="cpm-st-fill" style="width:${r.pct != null ? r.pct : 0}%"></span></div>`}
                ${sub ? `<div class="cpm-st-sub cpm-sub2">${sub}</div>` : ''}
            </div>`;
        }).join('');
    }

    const pvHtml = (v) => `<span class="cpm-pv cpm-pv-${v}" aria-hidden="true"><i></i></span>`;

    function addSettingsUI() {
        const s = settings();
        const host = document.getElementById('extensions_settings2') || document.getElementById('extensions_settings');
        if (!host || document.getElementById('cpm-settings')) return;
        const el = document.createElement('div');
        el.id = 'cpm-settings';
        el.innerHTML = `
        <div class="inline-drawer">
          <div class="inline-drawer-toggle inline-drawer-header">
            <b>🪙 크레딧 미터 <small class="cpm-ver">v${VERSION}</small></b>
            <div class="inline-drawer-icon fa-solid fa-circle-chevron-down down"></div>
          </div>
          <div class="inline-drawer-content">
            <div id="cpm-status" class="cpm-card cpm-status">
              <div class="cpm-st-head"><span class="cpm-title">남은 양</span><div id="cpm-test" class="cpm-pill" title="지금 확인">↻</div></div>
              <div class="cpm-st-list"></div>
            </div>

            <div class="cpm-card">
              <label class="cpm-line"><span>미터 보이기</span><input type="checkbox" id="cpm-enabled" class="cpm-switch"></label>
              <div class="cpm-title cpm-title-gap">위치</div>
              <div id="cpm-place" class="cpm-seg cpm-seg-2 cpm-seg-pv">${LOOKS.map(([v, t]) => `<div class="cpm-seg-btn" data-v="${v}">${pvHtml(v)}<span>${t}</span></div>`).join('')}</div>
              <div class="cpm-look-only">
                <div class="cpm-title cpm-title-gap">보기</div>
                <div id="cpm-look" class="cpm-seg cpm-seg-2">${VIEWS.map(([v, t]) => `<div class="cpm-seg-btn" data-v="${v}">${t}</div>`).join('')}</div>
              </div>
              <div class="cpm-hint cpm-look-hint"></div>
            </div>

            <div class="cpm-card">
              <div class="cpm-title">색</div>
              <div id="cpm-pal" class="cpm-pal">${PALETTES.map((p) => `<div class="cpm-pal-btn" data-v="${p.id}" role="button" tabindex="0"><span class="cpm-pal-sw" style="--a:${p.a};--b:${p.b}"></span><span class="cpm-pal-name">${escapeHtml(p.name)}</span></div>`).join('')}</div>
              <div class="cpm-title cpm-title-gap">밝기</div>
              <div id="cpm-mode" class="cpm-seg cpm-seg-3">${MODES.map(([v, t, name]) => `<div class="cpm-seg-btn" data-v="${v}" title="${name}" role="button" aria-label="${name}">${t}</div>`).join('')}</div>
              <div class="cpm-hint">자동은 실리 테마를 따라가고, 해는 밝게, 달은 어둡게 고정해요</div>
              <div class="cpm-title cpm-title-gap">불투명도</div>
              <div class="cpm-stage" aria-hidden="true">
                <div class="cpm-stage-chat"><b>미리보기</b><p>창밖으로 눈이 내리고 있었다. <q>오늘은 좀 늦었네.</q> 그가 웃으며 찻잔을 밀어 주었다. 김이 천천히 피어올랐다. <q>길이 미끄러웠어.</q> 나는 젖은 장갑을 벗어 난롯가에 올려 두고, 두 손으로 따뜻한 잔을 감싸 쥐었다. 멀리서 종소리가 들려왔다. <q>자고 갈 거지?</q> 대답 대신 고개를 끄덕이자 그가 등불을 하나 더 켰다.</p></div>
                <div class="cpm-demo"></div>
              </div>
              ${bgHtml()}
              <div class="cpm-hint">낮출수록 투명해지고 글자는 그대로 보여요</div>
            </div>

            <div class="cpm-card">
              <div class="cpm-title">보일 항목</div>
              <div id="cpm-toggles"></div>
              <div class="cpm-hint">계정은 맨 아래에서 추가하고 키를 넣어요</div>
            </div>

            <div class="cpm-card cpm-alerts">
              <div class="cpm-title">알림</div>
              <label class="cpm-line"><span>결제일 경고창 <small class="cpm-muted">당일 처음 열 때 한 번</small></span><input type="checkbox" id="cpm-billalarm" class="cpm-switch"></label>
              <label class="cpm-line"><span>경고등 <small class="cpm-muted">결제일 3일 전부터 🟠 · 당일 🔴</small></span><input type="checkbox" id="cpm-lamp" class="cpm-switch"></label>
              <label class="cpm-line"><span>크레딧 부족 알림 <small class="cpm-muted">25%·10%·잔액</small></span><input type="checkbox" id="cpm-lowalert" class="cpm-switch"></label>
              <label class="cpm-line"><span>업데이트 알림 <small class="cpm-muted">새 버전 처음 열 때 한 번</small></span><input type="checkbox" id="cpm-updatenote" class="cpm-switch"></label>
            </div>

            <div class="cpm-card">
              <label class="cpm-line"><span>자동 새로고침</span><span class="cpm-inline"><input id="cpm-every" type="number" min="1" max="60"> 분</span></label>
            </div>

            <div class="cpm-card">
              <div class="cpm-title">추론 강도</div>
              <div id="cpm-effort" class="cpm-seg">${EFFORTS.map(([v, t]) => `<div class="cpm-seg-btn" data-v="${v}">${t}</div>`).join('')}</div>
              <div class="cpm-hint">한 번 고르면 바꿀 때까지 유지돼요 · 높을수록 크레딧이 빨리 줄어요 · <b>low</b> 추천<br>none은 아무것도 안 붙여서 모델 기본값대로 생각해요</div>
            </div>

            <div class="cpm-sec">계정</div>
            <div id="cpm-accts"></div>
            <details class="cpm-card cpm-conn cpm-add"${s.accounts.length ? '' : ' open'}>
              <summary><span class="cpm-title">＋ 계정 추가</span></summary>
              <div class="cpm-fold-body">
                <div class="cpm-chips">${Object.entries(TYPES).sort(([a], [b]) => (a === 'manual') - (b === 'manual')).map(([t, v]) => `<button type="button" class="cpm-chip" data-add="${t}">${escapeHtml(v.label)}</button>`).join('')}</div>
                <div class="cpm-hint">같은 서비스도 여러 개 넣을 수 있어요 · 이름은 마음대로 · 키는 이 기기 브라우저에만 저장돼요</div>
              </div>
            </details>

            <details class="cpm-card cpm-conn cpm-log">
              <summary><span class="cpm-title">업데이트 내역 <small class="cpm-log-now">v${VERSION}</small></span></summary>
              <ol class="cpm-log-list">${CHANGELOG.slice(0, 3).map(([v, t]) => `<li><span class="cpm-log-v">v${v}</span><span class="cpm-log-t">${escapeHtml(t)}</span></li>`).join('')}</ol>
            </details>
          </div>
        </div>`;
        host.appendChild(el);
        themeEl(el);
        bindBg(el);
        const $ = (id) => el.querySelector('#' + id);

        // 위치 · 보기
        const paintLook = () => {
            el.querySelectorAll('#cpm-place .cpm-seg-btn').forEach((b) => b.classList.toggle('active', b.dataset.v === s.look));
            el.querySelectorAll('#cpm-look .cpm-seg-btn').forEach((b) => b.classList.toggle('active', b.dataset.v === viewOf(s)));
            el.querySelector('.cpm-look-only').hidden = isFloat();
            el.querySelector('.cpm-look-hint').textContent = isFloat()
                ? '화면에 떠 있는 작은 창에 켜 둔 계정이 다 떠요 · 끌어서 옮기고, 누르면 빠른 설정 창'
                : '누를 때마다 켜 둔 계정이 하나씩 → 전부 순서로 넘어가요 · 꾹 누르면 빠른 설정 창';
        };
        $('cpm-place').addEventListener('click', (e) => {
            const b = e.target.closest('.cpm-seg-btn');
            if (!b || s.look === b.dataset.v) return;
            s.look = b.dataset.v; save(); closePanel(); paintLook(); render();
        });
        $('cpm-look').addEventListener('click', (e) => {
            const b = e.target.closest('.cpm-seg-btn');
            if (!b) return;
            s.expanded = b.dataset.v === 'all'; save(); paintLook(); render();
        });

        // 색 · 밝기
        const paintTheme = () => {
            el.querySelectorAll('#cpm-pal .cpm-pal-btn').forEach((b) => b.classList.toggle('active', b.dataset.v === s.palette));
            el.querySelectorAll('#cpm-mode .cpm-seg-btn').forEach((b) => b.classList.toggle('active', b.dataset.v === s.mode));
        };
        const pickPal = (e) => {
            const b = e.target.closest('.cpm-pal-btn');
            if (!b || (e.type === 'keydown' && e.key !== 'Enter' && e.key !== ' ')) return;
            e.preventDefault?.();
            s.palette = b.dataset.v; save(); paintTheme(); render();
        };
        $('cpm-pal').addEventListener('click', pickPal);
        $('cpm-pal').addEventListener('keydown', pickPal);
        $('cpm-mode').addEventListener('click', (e) => {
            const b = e.target.closest('.cpm-seg-btn');
            if (!b) return;
            s.mode = b.dataset.v; save(); paintTheme(); render();
        });

        // 보일 항목: 계정마다 스위치
        const paintToggles = () => {
            const list = accounts();
            $('cpm-toggles').innerHTML = list.length
                ? list.map((a) => `<label class="cpm-line"><span>${escapeHtml(accName(a))}${hasKey(a) ? '' : ' <small class="cpm-muted">키 없음</small>'}</span><input type="checkbox" class="cpm-switch" data-id="${escapeHtml(a.id)}"${a.on !== false ? ' checked' : ''}></label>`).join('')
                : '<div class="cpm-st-empty">아직 계정이 없어요</div>';
        };
        $('cpm-toggles').addEventListener('change', (e) => {
            const a = accById(e.target.dataset.id);
            if (!a) return;
            a.on = e.target.checked; save(); render(); paintAccounts();
            if (a.on) refreshAcc(a, true);
        });

        // 계정 카드
        const stateOf = (a) => {
            if (!TYPES[a.type].nokey && !getKey(a.id)) return ['키 없음', false];
            if (TYPES[a.type].relay && !a.relay) return ['주소 필요', false];
            if (a.on === false) return ['꺼짐', false];
            const st = S(a.id);
            if (st.error) return ['오류', false];
            const r = st.d ? rowState(a.id) : null;
            return [r && !r.err ? `${r.pre || ''}${r.n}${r.unit === '%' ? '%' : ''}` : '연결됨', true];
        };
        const acctHtml = (a, open) => {
            const T = TYPES[a.type];
            return `<details class="cpm-card cpm-conn cpm-acct" data-id="${escapeHtml(a.id)}"${open ? ' open' : ''}>
              <summary><span class="cpm-title cpm-acct-name"></span><span class="cpm-acct-type">${escapeHtml(T.label)}</span><span class="cpm-conn-state"></span></summary>
              <div class="cpm-field"><span>이름 <small class="cpm-muted">(미터에 보일 이름)</small></span><input data-f="name" type="text" maxlength="20" placeholder="${escapeHtml(T.def)}"></div>
              ${T.relay ? '<div class="cpm-field"><span>서버 주소</span><input data-f="relay" type="text" placeholder="https://…/v1"></div>' : ''}
              ${T.nokey ? `<label class="cpm-line cpm-line-top"><span>남은 양</span><span class="cpm-inline"><input data-f="manLeft" type="number" min="0" step="any" placeholder="0" style="width:84px"></span></label>
              <label class="cpm-line"><span>처음 양 <small class="cpm-muted">(넣으면 %로)</small></span><span class="cpm-inline"><input data-f="manTotal" type="number" min="0" step="any" placeholder="—" style="width:84px"></span></label>
              <label class="cpm-line"><span>단위</span><span class="cpm-inline"><select data-f="manUnit" class="cpm-sel"><option value="$">$</option><option value="¥">¥</option><option value="₩">₩</option><option value="">없음</option></select></span></label>
              <label class="cpm-line"><span>만료일 <small class="cpm-muted">(크레딧 끝나는 날)</small></span><span class="cpm-inline"><input data-f="manExpire" type="date" style="width:auto"></span></label>`
              : `<div class="cpm-field"><span>API 키</span><input data-f="key" type="password" autocomplete="off" placeholder="${escapeHtml(T.keyPh)}"></div>`}
              <label class="cpm-line cpm-line-top"><span>충전일 <small class="cpm-muted">(크레딧 다시 차는 날)</small></span><span class="cpm-inline">매달 <input data-f="refillDay" type="number" min="1" max="31" placeholder="—"> 일</span></label>
              <label class="cpm-line"><span>결제일 <small class="cpm-muted">(돈 나가는 날)</small></span><span class="cpm-inline">매달 <input data-f="subDay" type="number" min="1" max="31" placeholder="—"> 일</span></label>
              <div class="cpm-hint">D-day는 충전일 기준 · 하나만 넣으면 그 날로 · 둘 다 비우면 서비스가 알려주는 날</div>
              ${T.bal ? '<label class="cpm-line"><span>잔액이 이 아래면 알림</span><span class="cpm-inline"><span class="cpm-cur">$</span> <input data-f="warn" type="number" min="0" step="0.5"></span></label>' : ''}
              <div class="cpm-hint">${escapeHtml(T.hint)}</div>
              <button type="button" class="cpm-del" data-del="${escapeHtml(a.id)}">이 계정 지우기</button>
            </details>`;
        };
        const paintAccounts = (openId) => {
            const box = $('cpm-accts');
            const opened = new Set([...box.querySelectorAll('details[open]')].map((d) => d.dataset.id));
            if (openId) opened.add(openId);
            box.innerHTML = accounts().map((a) => acctHtml(a, opened.has(a.id) || !hasKey(a))).join('');
            box.querySelectorAll('.cpm-acct').forEach((card) => {
                const a = accById(card.dataset.id);
                const f = (k) => card.querySelector(`[data-f="${k}"]`);
                f('name').value = a.name || '';
                if (f('relay')) f('relay').value = a.relay || '';
                if (f('key')) f('key').value = getKey(a.id);
                if (f('manLeft')) { f('manLeft').value = a.manLeft ?? ''; f('manTotal').value = a.manTotal || ''; f('manUnit').value = a.manUnit ?? '$'; f('manExpire').value = a.manExpire || ''; }
                f('subDay').value = a.subDay || '';
                f('refillDay').value = a.refillDay || '';
                if (f('warn')) f('warn').value = a.warn ?? 2;
            });
            paintAcctStates();
            paintToggles();
        };
        paintAcctStates = () => {
            el.querySelectorAll('#cpm-accts .cpm-acct').forEach((card) => {
                const a = accById(card.dataset.id);
                if (!a) return;
                card.querySelector('.cpm-acct-name').textContent = accName(a);
                const [txt, ok] = stateOf(a);
                const st = card.querySelector('.cpm-conn-state');
                st.textContent = txt;
                st.classList.toggle('ok', ok);
                const cur = card.querySelector('.cpm-cur');
                if (cur) cur.textContent = TYPES[a.type].nokey ? (a.manUnit ?? '$') || '' : sym(S(a.id).d?.cur || a.peakCur);
            });
        };
        $('cpm-accts').addEventListener('change', (e) => {
            const card = e.target.closest('.cpm-acct');
            const a = card && accById(card.dataset.id);
            const k = e.target.dataset.f;
            if (!a || !k) return;
            const v = e.target.value.trim();
            if (k === 'key') { setKey(a.id, v); delete live[a.id]; a.peak = 0; }
            else if (k === 'manLeft' || k === 'manTotal') { a[k] = v === '' ? '' : Math.max(0, Number(v) || 0); }
            else if (k === 'manUnit' || k === 'manExpire') { a[k] = v; }
            else if (k === 'relay') { a.relay = v; delete live[a.id]; }
            else if (k === 'name') a.name = v;
            else if (k === 'subDay' || k === 'refillDay') { const n = Math.round(Number(v)); a[k] = n >= 1 && n <= 31 ? n : 0; e.target.value = a[k] || ''; if (k === 'subDay') checkBillDay(); }
            else if (k === 'warn') { a.warn = Math.max(0, Number(v) || 0); e.target.value = a.warn; }
            save(); paintAcctStates(); paintToggles(); render();
            if (k === 'manUnit') a.peak = 0;
            if (k === 'key' || k === 'relay' || k.startsWith('man')) refreshAcc(a, true);
        });
        $('cpm-accts').addEventListener('click', (e) => {
            const del = e.target.closest('[data-del]');
            if (!del) return;
            const a = accById(del.dataset.del);
            if (!a || !confirm(`「${accName(a)}」 계정을 지울까요? 이 기기에 저장된 키도 같이 지워져요.`)) return;
            setKey(a.id, '');
            delete live[a.id];
            s.accounts = s.accounts.filter((x) => x.id !== a.id);
            if (s.show === a.id) delete s.show;
            save(); paintAccounts(); render();
        });
        el.querySelector('.cpm-add').addEventListener('click', (e) => {
            const b = e.target.closest('[data-add]');
            if (!b) return;
            const type = b.dataset.add;
            const same = accounts().filter((a) => a.type === type).length;
            const id = `${type}_${Date.now().toString(36)}`;
            s.accounts.push({ id, type, name: same ? `${TYPES[type].def} ${same + 1}` : '', on: true, subDay: 0, refillDay: 0, warn: TYPES[type].bal ? 2 : undefined, relay: '' });
            save(); paintAccounts(id); render();
            el.querySelector('.cpm-add').open = false; // 하나 넣으면 다시 접기
            setTimeout(() => el.querySelector(`.cpm-acct[data-id="${id}"] [data-f="${TYPES[type].relay ? 'relay' : 'key'}"]`)?.focus(), 50);
        });

        // 나머지
        $('cpm-enabled').checked = !!s.enabled;
        $('cpm-enabled').addEventListener('change', (e) => { s.enabled = e.target.checked; save(); render(); if (s.enabled) refreshAll(true); });
        $('cpm-billalarm').checked = s.billAlarm !== false;
        $('cpm-billalarm').addEventListener('change', (e) => { s.billAlarm = e.target.checked; save(); if (s.billAlarm) checkBillDay(); });
        $('cpm-lamp').checked = s.lampOn !== false;
        $('cpm-lamp').addEventListener('change', (e) => { s.lampOn = e.target.checked; save(); render(); });
        $('cpm-lowalert').checked = s.lowAlert !== false;
        $('cpm-lowalert').addEventListener('change', (e) => { s.lowAlert = e.target.checked; save(); });
        $('cpm-updatenote').checked = s.updateNote !== false;
        $('cpm-updatenote').addEventListener('change', (e) => { s.updateNote = e.target.checked; save(); });
        $('cpm-every').value = s.everyMin;
        $('cpm-every').addEventListener('change', (e) => { s.everyMin = Math.max(1, Number(e.target.value) || 5); e.target.value = s.everyMin; save(); schedule(); });
        $('cpm-test').addEventListener('click', () => refreshAll(true));
        const paintEffort = () => el.querySelectorAll('#cpm-effort .cpm-seg-btn').forEach((b) => b.classList.toggle('active', b.dataset.v === s.effort));
        $('cpm-effort').addEventListener('click', (e) => {
            const btn = e.target.closest('.cpm-seg-btn');
            if (!btn) return;
            s.effort = btn.dataset.v; save(); paintEffort();
            toastr?.info?.(s.effort === 'off' ? '추론 강도를 따로 붙이지 않아요 (모델 기본값)' : `추론 강도를 ${btn.textContent}(으)로 고정했어요`, '🪙 크레딧 미터');
        });

        syncSettingsUI = () => {
            $('cpm-enabled').checked = !!s.enabled;
            $('cpm-billalarm').checked = s.billAlarm !== false;
            paintLook(); paintTheme(); paintToggles(); paintAcctStates();
        };
        paintLook(); paintTheme(); paintEffort(); paintAccounts();
        paintStatus();
    }

    // ---------- 추론 강도 고정 ----------
    function applyEffort(data) {
        const e = settings().effort;
        if (!settings().enabled || !data || !e || e === 'off') return;
        if (data.chat_completion_source !== 'custom') { data.reasoning_effort = e; return; }
        // Custom 연결은 '추가 본문'에 넣어야 실제로 전송됨
        const body = String(data.custom_include_body || '');
        if (body.trimStart().startsWith('{')) {
            try {
                const o = JSON.parse(body);
                o.reasoning_effort = e;
                data.reasoning_effort = e;
                data.custom_include_body = JSON.stringify(o);
                return;
            } catch { return; }
        }
        if (body.trim()) {
            try {
                const doc = yaml.parseDocument(body);
                if (doc.errors.length || doc.warnings.length || !yaml.isMap(doc.contents)) return;
                doc.set('reasoning_effort', e);
                data.custom_include_body = String(doc);
            } catch { return; }
        } else data.custom_include_body = 'reasoning_effort: ' + e;
        data.reasoning_effort = e;
    }

    // 업데이트 뒤 처음 열 때 한 번: 「v1.6.0으로 업데이트됐어요」
    function announceUpdate() {
        const s = settings();
        const local = readLocal(SEEN_KEY);
        const prev = cmpVer(local, s.seenVersion) > 0 ? local : s.seenVersion; // 둘 중 더 최신 기록
        if (cmpVer(local, VERSION) < 0) writeLocal(SEEN_KEY, VERSION);
        if (cmpVer(s.seenVersion, VERSION) < 0) { s.seenVersion = VERSION; save(); }
        if (cmpVer(prev, NEWS_VERSION) >= 0 || (!prev && !s.accounts.length)) return; // 이미 봤거나 처음 설치
        if (s.updateNote === false) return; // 설정에서 끔
        const t = window.toastr?.info?.(`<div class="cpm-whatsnew">${WHATS_NEW}</div>`, `🪙 크레딧 미터 <span class="cpm-new-ver">v${VERSION}</span><span class="cpm-new-tag">NEW</span>`, { timeOut: 0, extendedTimeOut: 0, escapeHtml: false, closeButton: true });
        if (!t) return;
        // 화면을 처음 만질 때까지 남아 있다가, 그 뒤 9초 지나면 사라진다
        document.addEventListener('pointerdown', () => setTimeout(() => window.toastr?.clear?.(t), 9000), { once: true, capture: true });
    }

    // ---------- 시작 ----------
    function init() {
        const c = ctx();
        if (!c) return setTimeout(init, 500);
        settings();
        addSettingsUI();
        render();
        whenShown(announceUpdate);
        refreshAll(true).then(() => whenShown(checkBillDay));
        schedule();
        const ev = c.eventSource, T = c.event_types || c.eventTypes;
        if (ev && T) {
            if (T.APP_READY) ev.on(T.APP_READY, () => { appReady = true; });
            const later = () => { clearTimeout(afterMsgTimer); afterMsgTimer = setTimeout(() => refreshAll(true), 4000); };
            ev.on(T.MESSAGE_RECEIVED, later);
            ev.on(T.CHAT_CHANGED, () => setTimeout(render, 300));
            if (T.SETTINGS_UPDATED) ev.on(T.SETTINGS_UPDATED, () => { if (settings().mode === 'auto') applyTheme(); });
            if (T.CHAT_COMPLETION_SETTINGS_READY) {
                ev.on(T.CHAT_COMPLETION_SETTINGS_READY, applyEffort);
            }
        }
        watchReady();
        document.addEventListener('visibilitychange', () => { if (!document.hidden) { refreshAll(); checkBillDay(); } });
        watchBar();
        window.addEventListener('resize', placeBox);
        window.addEventListener('resize', placePanel);
        // 실리 테마를 바꾸면(자동일 때) 색도 따라가게
        new MutationObserver(() => { if (settings().mode === 'auto') applyTheme(); })
            .observe(document.documentElement, { attributes: true, attributeFilter: ['style', 'class'] });
        // 다른 확장이 입력창 주변을 다시 그려도 막대가 사라지지 않게
        new MutationObserver(() => {
            const s = settings();
            if ((s.enabled && (isFloat() ? !document.getElementById('cpm-box') && shownSources().length : !document.getElementById('cpm-bar'))) || !document.getElementById('cpm-wand')) render();
        }).observe(document.body, { childList: true, subtree: false });
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
})();

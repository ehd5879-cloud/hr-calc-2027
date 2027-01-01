/*
 * 올인원 노무·급여 계산기 2027 — UI 바인딩
 * - 입력 즉시 실시간 계산 (input/change 이벤트)
 * - 탭 전환 + hash 라우팅 (#unemployment / #leave / #severance / #ordinary)
 * - 결과 복사 / 공유 (공유 문구: Grok 바이럴 훅 템플릿, [금액] 치환)
 * - 앱 웹뷰(UA: AllInOneLaborApp/1.0) 분기: .in-app-webview 클래스 → .ad-slot 숨김 (웹뷰에는 애드센스 미삽입)
 */
(function () {
  'use strict';

  var C = window.HRCalc;
  var $ = function (id) { return document.getElementById(id); };
  var TABS = ['unemployment', 'leave', 'severance', 'ordinary'];
  var activeTab = 'unemployment';
  var results = { unemployment: null, leave: null, severance: null, ordinary: null };

  /* ---------- 앱 웹뷰 분기 ---------- */
  function isAppWebView() {
    // 원스토어 앱 WebView User-Agent 에 AllInOneLaborApp/1.0 토큰을 추가해 구분합니다.
    // 웹뷰에서는 애드센스 <script> 를 삽입하지 말고 네이티브 AdMob 만 노출하세요.
    return /AllInOneLaborApp\/1\.0/i.test(navigator.userAgent || '');
  }
  if (isAppWebView()) document.documentElement.classList.add('in-app-webview');

  /* ---------- 형식 유틸 ---------- */
  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (ch) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch];
    });
  }
  function won(n) { return C.formatInt(n) + '원'; }
  function won2(n) { return C.formatWon2(n); }
  function amountHTML(n) { return C.formatInt(n) + '<small>원</small>'; }
  function numVal(el) {
    var v = String(el && el.value !== undefined ? el.value : '').replace(/[^\d.\-]/g, '');
    var n = parseFloat(v);
    return isFinite(n) ? n : 0;
  }
  function moneyVal(el) {
    var v = String(el && el.value !== undefined ? el.value : '').replace(/[^\d]/g, '');
    var n = parseInt(v, 10);
    return isFinite(n) ? n : 0;
  }
  function checkedValue(name, fallback) {
    var el = document.querySelector('input[name="' + name + '"]:checked');
    return el ? el.value : fallback;
  }

  /* ---------- 렌더 helpers ---------- */
  function setAmount(el, value, hasValue) {
    el.innerHTML = hasValue ? amountHTML(value) : '—';
  }
  function setChips(el, list) {
    el.innerHTML = (list || []).map(function (c) {
      return '<span class="chip' + (c.tone ? ' ' + c.tone : '') + '">' + escapeHtml(c.text) + '</span>';
    }).join('');
  }
  function setRows(el, rows) {
    el.innerHTML = (rows || []).map(function (r) {
      return '<div class="brow' + (r.key ? ' is-key' : '') + '"><dt>' + escapeHtml(r.k) + '</dt><dd>' + r.v + '</dd></div>';
    }).join('');
  }
  function setWarn(el, text, danger) {
    if (!text) {
      el.hidden = true; el.textContent = ''; el.classList.remove('is-danger');
    } else {
      el.hidden = false; el.textContent = text; el.classList.toggle('is-danger', !!danger);
    }
  }
  function basisLabel(b) {
    if (b === 'floor') return '하한액 적용';
    if (b === 'cap') return '상한액 적용';
    return '평균임금 60% 적용';
  }

  /* ========================================================
     ① 실업급여(구직급여)
     ======================================================== */
  function readUnemployment() {
    return {
      age50: checkedValue('u-age', 'under50') === 'over50',
      disabled: checkedValue('u-dis', 'no') === 'yes',
      insuredMonths: numVal($('u-months')),
      avgMonthlyWage: moneyVal($('u-wage')),
      leaveDate: $('u-leave').value || ''
    };
  }

  function renderUnemployment() {
    var inp = readUnemployment();
    var amountEl = $('u-total'), chipsEl = $('u-chips'), warnEl = $('u-warn'), breakEl = $('u-break'), noteEl = $('u-note');

    if (inp.avgMonthlyWage <= 0) {
      results.unemployment = null;
      setAmount(amountEl, 0, false); setChips(chipsEl, []); setRows(breakEl, []); setWarn(warnEl, '');
      noteEl.textContent = '퇴직 전 3개월 평균 월급을 입력하면 바로 계산됩니다.';
      return;
    }

    var r = C.calcUnemployment(inp);
    if (r.error) {
      results.unemployment = null;
      setAmount(amountEl, 0, false); setChips(chipsEl, []); setRows(breakEl, []); setWarn(warnEl, '');
      noteEl.textContent = '이직일을 정확히 입력해 주세요.';
      return;
    }
    results.unemployment = r;

    setAmount(amountEl, r.total, true);
    setChips(chipsEl, [
      { text: '1일 구직급여 ' + won(r.dailyBenefit) },
      { text: '소정급여일수 ' + r.payoutDays + '일' },
      { text: basisLabel(r.basis), tone: r.basis === 'wage' ? 'is-accent' : 'is-warn' }
    ]);

    setRows(breakEl, [
      { k: '1일 평균임금 (평균 월급 ÷ 30)', v: escapeHtml(won(r.dailyAvgWage)) },
      { k: '1일 구직급여 (평균임금 × 60%)', v: escapeHtml(won2(r.rawDaily)) },
      { k: r.schemeYear + '년 1일 하한액 (8시간)', v: escapeHtml(won(r.floorDaily)) },
      { k: r.schemeYear + '년 1일 상한액', v: escapeHtml(won(r.capDaily)) },
      { k: '적용 1일 구직급여', v: escapeHtml(won(r.dailyBenefit)) },
      { k: '소정급여일수', v: r.payoutDays + '일' },
      { k: '총 예상 수령액', v: escapeHtml(won(r.total)), key: true }
    ]);

    var warns = [];
    if (r.eligibleWarning) warns.push('고용보험 피보험 단위기간 180일(약 6개월) 미만이면 수급 자격이 제한될 수 있습니다. 가입기간이 아니라 이직 전 18개월 중 실제 피보험 단위기간(180일) 기준입니다.');
    setWarn(warnEl, warns.join(' '), false);

    var notes = [];
    if (r.schemeYear === 2026) notes.push('이직일이 2026. 12. 31. 이전이라 종전 기준(하한 66,048원·상한 68,100원)을 적용했습니다. 기준은 신청일이 아니라 이직일입니다.');
    if (r.basis === 'floor') notes.push('평균임금의 60%가 하한액보다 낮아 ' + r.schemeYear + '년 하한액(' + won(r.floorDaily) + ')을 적용했습니다.');
    if (r.basis === 'cap') notes.push('평균임금의 60%가 상한액을 넘어 ' + r.schemeYear + '년 상한액(' + won(r.capDaily) + ')을 적용했습니다.');
    if (r.schemeYear === 2027) notes.push('2027년 상한 70,568원은 시행령 산식(최저임금 × 8시간 × 1.374 × 60%) 기준이며 보도자료의 103% 단순 계산(70,534원)과 34원 차이가 있습니다. 실제 수급액은 고용24에서 확인하세요.');
    else notes.push('실제 수급액은 고용24에서 확인하세요.');
    noteEl.textContent = notes.join(' ');
  }

  /* ========================================================
     ② 연차수당
     ======================================================== */
  function readLeave() {
    var overrideRaw = $('l-override').value.trim();
    return {
      hireDate: $('l-hire').value,
      baseDate: $('l-base').value,
      usedDays: numVal($('l-used')),
      entitlementOverride: overrideRaw === '' ? null : numVal($('l-override')),
      wageType: checkedValue('l-wtype', 'hourly'),
      hourlyWage: moneyVal($('l-hourly')),
      monthlyWage: moneyVal($('l-monthly'))
    };
  }

  function renderLeave() {
    var inp = readLeave();
    var amountEl = $('l-total'), chipsEl = $('l-chips'), warnEl = $('l-warn'), breakEl = $('l-break'), noteEl = $('l-note');

    var r = C.calcAnnualLeave(inp);
    if (r.error) {
      results.leave = null;
      setAmount(amountEl, 0, false); setChips(chipsEl, []); setRows(breakEl, []); setWarn(warnEl, '');
      noteEl.textContent = r.error === 'BASE_BEFORE_HIRE' ? '기준일은 입사일 이후여야 합니다.' : '입사일과 기준일을 정확히 입력해 주세요.';
      return;
    }
    results.leave = r;

    var methodText = r.method === 'monthly' ? '1년 미만 월차' : (r.method === 'manual' ? '발생 연차 직접 입력' : (r.entitlement >= 25 ? '근속 가산 (최대 25일)' : '1년 이상 15일 + 근속 가산'));

    var hasWage = r.hourlyWageRaw > 0;
    setAmount(amountEl, r.allowance, hasWage);
    setChips(chipsEl, [
      { text: '발생 ' + r.entitlement + '일' },
      { text: '잔여 ' + r.remaining + '일', tone: 'is-accent' },
      { text: methodText }
    ]);

    var tenureText = r.fullYears >= 1
      ? r.fullYears + '년 ' + (r.fullMonths - r.fullYears * 12) + '개월 (' + C.formatInt(r.daysTotal) + '일)'
      : r.fullMonths + '개월 (' + C.formatInt(r.daysTotal) + '일)';

    var rows = [
      { k: '근속기간 (기준일 현재)', v: escapeHtml(tenureText) },
      { k: '발생 연차', v: r.entitlement + '일' },
      { k: '사용 연차', v: (Math.round(r.usedDays * 100) / 100) + '일' },
      { k: '잔여 연차', v: r.remaining + '일' }
    ];
    if (hasWage) {
      rows.push({ k: r.wageType === 'monthly' ? '통상시급 (월급 ÷ 209)' : '통상시급', v: escapeHtml(won2(r.hourlyWage)) });
      rows.push({ k: '1일 통상임금 (× 8시간)', v: escapeHtml(won2(r.dailyOrdinaryWage)) });
      rows.push({ k: '예상 연차수당', v: escapeHtml(won(r.allowance)), key: true });
    }
    setRows(breakEl, rows);

    var warns = [];
    if (r.overused > 0) warns.push('사용 연차가 발생 연차보다 ' + r.overused + '일 많습니다.');
    if (r.entitlement === 0) warns.push('기준일 현재 발생한 연차가 없습니다.');
    setWarn(warnEl, warns.join(' '), false);

    var notes = [];
    if (r.underOneYear) notes.push('1년 미만 근로자는 1개월 개근 시 1일(최대 11일)의 월차가 발생합니다. 기준일 현재 ' + r.fullMonths + '개월 경과 → ' + r.entitlement + '일.');
    if (r.method === 'annual') notes.push('1년 이상 근로자는 15일이 발생하고, 최초 1년을 초과하는 기간에 2년마다 1일이 가산되어 최대 25일입니다(근로기준법 제60조).');
    notes.push('연차수당 = 잔여 연차 × 1일 통상임금(통상시급 × 8시간). 입사일 기준 자동 산출이며 회계연도 기준 등 취업규칙에 따라 달라질 수 있습니다.');
    noteEl.textContent = notes.join(' ');
  }

  /* ========================================================
     ③ 퇴직금
     ======================================================== */
  function readSeverance() {
    return {
      hireDate: $('s-hire').value,
      retireDate: $('s-retire').value,
      last3mWageTotal: moneyVal($('s-w3')),
      annualBonus: moneyVal($('s-bonus')),
      annualLeaveAllowance: moneyVal($('s-leave')),
      monthlyOrdinaryWage: moneyVal($('s-ord')) > 0 ? moneyVal($('s-ord')) : null
    };
  }

  function renderSeverance() {
    var inp = readSeverance();
    var amountEl = $('s-total'), chipsEl = $('s-chips'), warnEl = $('s-warn'), breakEl = $('s-break'), noteEl = $('s-note');

    if (inp.last3mWageTotal <= 0) {
      results.severance = null;
      setAmount(amountEl, 0, false); setChips(chipsEl, []); setRows(breakEl, []); setWarn(warnEl, '');
      noteEl.textContent = '최근 3개월 급여 합계를 입력하면 바로 계산됩니다.';
      return;
    }
    var r = C.calcSeverance(inp);
    if (r.error) {
      results.severance = null;
      setAmount(amountEl, 0, false); setChips(chipsEl, []); setRows(breakEl, []); setWarn(warnEl, '');
      noteEl.textContent = r.error === 'RETIRE_BEFORE_HIRE' ? '퇴직일은 입사일 이후여야 합니다.' : '입사일과 퇴직일을 정확히 입력해 주세요.';
      return;
    }
    results.severance = r;

    setAmount(amountEl, r.severance, true);
    setChips(chipsEl, [
      { text: '재직 ' + C.formatInt(r.daysEmployed) + '일' },
      { text: '1일 ' + won(r.appliedDailyWageRounded) },
      { text: r.basis === 'ordinary' ? '통상임금 하한 적용' : '평균임금 적용', tone: r.basis === 'ordinary' ? 'is-warn' : 'is-accent' }
    ]);

    setRows(breakEl, [
      { k: '재직일수 (입사일 ~ 퇴직일 전일)', v: C.formatInt(r.daysEmployed) + '일' },
      { k: '평균임금 산정기간 (' + r.period3mStart + ' ~ 퇴직 전일)', v: r.period3mDays + '일' },
      { k: '3개월 임금총액 (급여+상여+연차)', v: escapeHtml(won(r.total3m)) },
      { k: '1일 평균임금 (÷ ' + r.period3mDays + '일)', v: escapeHtml(won2(r.avgDailyWage)) },
      { k: '1일 통상임금 (하한 비교)', v: escapeHtml(won2(r.ordinaryDailyWage)) },
      { k: '적용 1일 임금', v: escapeHtml(won2(r.appliedDailyWage)) },
      { k: '세전 예상 퇴직금', v: escapeHtml(won(r.severance)), key: true }
    ]);

    var warns = [];
    if (!r.eligible) warns.push('계속근로기간이 1년(365일) 미만(' + C.formatInt(r.daysEmployed) + '일)이라 법정 퇴직금 지급 대상이 아닙니다. 퇴직금은 0원으로 계산됩니다.');
    setWarn(warnEl, warns.join(' '), true);

    var notes = [];
    if (r.basis === 'ordinary') {
      notes.push('평균임금(' + won2(r.avgDailyWage) + ')이 1일 통상임금(' + won2(r.ordinaryDailyWage) + ')보다 적어 근로기준법 제2조 제2항에 따라 통상임금을 기준으로 계산했습니다.');
    } else {
      notes.push('1일 평균임금이 1일 통상임금보다 크므로 평균임금을 기준으로 계산했습니다.');
    }
    notes.push('임금총액 = 최근 3개월 급여 ' + won(r.wage3m) + ' + 상여 3/12 ' + won(r.bonus3m) + ' + 연차수당 3/12 ' + won(r.leave3m) + '. 퇴직금 = 1일 평균임금 × 30일 × 재직일수 ÷ 365, 퇴직일부터 14일 이내 지급(근로자퇴직급여 보장법 제9조).');
    noteEl.textContent = notes.join(' ');
  }

  /* ========================================================
     ④ 통상임금·주휴수당
     ======================================================== */
  function readOrdinary() {
    return {
      mode: checkedValue('o-mode', 'monthly'),
      baseSalary: moneyVal($('o-base')),
      fixedAllowances: moneyVal($('o-fixed')),
      monthlyHours: numVal($('o-hours')) > 0 ? numVal($('o-hours')) : 209,
      hourlyWage: moneyVal($('o-hourly')),
      weeklyHours: numVal($('o-weekly'))
    };
  }

  function renderOrdinary() {
    var inp = readOrdinary();
    var amountEl = $('o-total'), chipsEl = $('o-chips'), warnEl = $('o-warn'), breakEl = $('o-break'), noteEl = $('o-note');

    if (inp.mode === 'monthly' && inp.baseSalary + inp.fixedAllowances <= 0) {
      results.ordinary = null;
      setAmount(amountEl, 0, false); setChips(chipsEl, []); setRows(breakEl, []); setWarn(warnEl, '');
      noteEl.textContent = '기본급과 고정수당을 입력하면 바로 계산됩니다.';
      return;
    }
    if (inp.mode === 'hourly' && inp.hourlyWage <= 0) {
      results.ordinary = null;
      setAmount(amountEl, 0, false); setChips(chipsEl, []); setRows(breakEl, []); setWarn(warnEl, '');
      noteEl.textContent = '시급을 입력하면 바로 계산됩니다.';
      return;
    }

    var r = C.calcOrdinaryWage(inp);
    results.ordinary = r;

    setAmount(amountEl, r.monthlyTotal, true);

    var chips = [
      { text: '통상시급 ' + won2(r.hourlyWage) },
      { text: '1일 통상임금 ' + won2(r.dailyOrdinaryWage) },
      { text: '주휴수당 ' + won2(r.weeklyHolidayPay) },
      { text: r.minWageOk ? '2027 최저임금 충족' : '2027 최저임금 미달', tone: r.minWageOk ? 'is-ok' : 'is-warn' }
    ];
    setChips(chipsEl, chips);

    var rows, warns = [], notes = [];
    if (r.mode === 'monthly') {
      rows = [
        { k: '월 통상임금 (기본급 + 고정수당)', v: escapeHtml(won(r.monthlyOrdinaryWage)) },
        { k: '월 소정근로시간', v: r.monthlyHours + '시간' },
        { k: '통상시급 (÷ ' + r.monthlyHours + '시간)', v: escapeHtml(won2(r.hourlyWage)) },
        { k: '1일 통상임금 (× 8시간)', v: escapeHtml(won2(r.dailyOrdinaryWage)) },
        { k: '주휴수당 (주 8시간분)', v: escapeHtml(won2(r.weeklyHolidayPay)) },
        { k: '월 예상 총액 (세전)', v: escapeHtml(won(r.monthlyTotal)), key: true }
      ];
      notes.push('월 소정근로시간 209시간에는 주휴 8시간이 포함되어 있어 월급에 주휴수당이 이미 반영됩니다. 최저임금 판정은 정기 지급 임금을 209시간으로 환산한 시간급으로 비교합니다.');
    } else {
      rows = [
        { k: '시급', v: escapeHtml(won(r.hourlyWage)) },
        { k: '주 소정근로시간', v: r.weeklyHours + '시간' },
        { k: '주휴시간', v: r.weeklyHolidayHours + '시간' },
        { k: '주휴수당 (주 1회)', v: escapeHtml(won2(r.weeklyHolidayPay)) },
        { k: '1일 통상임금 (× 8시간)', v: escapeHtml(won2(r.dailyOrdinaryWage)) },
        { k: '주간 총액 (세전)', v: escapeHtml(won(r.weeklyTotal)) },
        { k: '월 환산시간 (주 근로+주휴)', v: r.monthlyConvertedHours + '시간' },
        { k: '월 예상 총액 (세전)', v: escapeHtml(won(r.monthlyTotal)), key: true }
      ];
      if (r.weeklyHours < 15) warns.push('주 소정근로시간이 15시간 미만(' + r.weeklyHours + '시간)이라 주휴수당이 없습니다.');
      notes.push('주휴수당 = 시급 × 주휴시간(주 15시간 이상: 주 40시간 8시간, 40시간 미만은 주 근로시간 ÷ 5). 월 환산시간 = (주 근로 + 주휴) × 365 ÷ 7 ÷ 12, 반올림(주 40시간 → 209시간).');
    }
    if (!r.minWageOk) {
      warns.push('2027년 최저임금(시간급 10,700원)에 미달합니다. 월 기준 약 ' + won(r.shortageMonthly) + ' 부족합니다(월 환산 최저임금 ' + won(r.minMonthly) + ' 기준).');
    }
    setRows(breakEl, rows);
    setWarn(warnEl, warns.join(' '), false);
    notes.push('통상임금은 정기성·일률성·소정근로 대가성으로 판단합니다. 대법원 2024. 12. 19. 선고 전원합의체 판결로 종전의 고정성 요건은 폐지되었습니다.');
    noteEl.textContent = notes.join(' ');
  }

  /* ========================================================
     전체 렌더
     ======================================================== */
  function renderAll() {
    renderUnemployment();
    renderLeave();
    renderSeverance();
    renderOrdinary();
  }

  /* ========================================================
     복사·공유 문구
     ======================================================== */
  function buildDetailedText(type) {
    if (type === 'unemployment') {
      var u = results.unemployment; if (!u) return null;
      return [
        '[2027 실업급여(구직급여) 계산 결과]',
        '· 1일 구직급여: ' + won(u.dailyBenefit) + ' (' + basisLabel(u.basis) + ')',
        '· 소정급여일수: ' + u.payoutDays + '일',
        '· 총 예상 수령액: ' + won(u.total),
        '· 조건: ' + u.schemeLabel + ', ' + (u.age50 ? '만 50세 이상' : '만 50세 미만') + (u.disabled ? '·장애인' : '') + ', 고용보험 ' + u.insuredMonths + '개월, 평균 월급 ' + won(u.avgMonthlyWage),
        '· ' + u.schemeYear + '년 1일 하한 ' + won(u.floorDaily) + ' / 상한 ' + won(u.capDaily) + ' 자동 적용',
        '- 출처: 올인원 노무·급여 계산기 2027'
      ].join('\n');
    }
    if (type === 'leave') {
      var l = results.leave; if (!l) return null;
      if (l.hourlyWageRaw <= 0) return null;
      return [
        '[2027 연차수당 계산 결과]',
        '· 발생 연차: ' + l.entitlement + '일 / 사용 ' + l.usedDays + '일 / 잔여 ' + l.remaining + '일',
        '· 1일 통상임금: ' + won2(l.dailyOrdinaryWage) + ' (통상시급 ' + won2(l.hourlyWage) + ' × 8시간)',
        '· 예상 연차수당: ' + won(l.allowance),
        '· 근속기간: ' + l.fullYears + '년 ' + (l.fullMonths - l.fullYears * 12) + '개월 (기준일 기준, 입사일 기준 산출)',
        '- 출처: 올인원 노무·급여 계산기 2027'
      ].join('\n');
    }
    if (type === 'severance') {
      var s = results.severance; if (!s) return null;
      return [
        '[2027 퇴직금 계산 결과]',
        '· 세전 예상 퇴직금: ' + won(s.severance) + (s.eligible ? '' : ' (계속근로 1년 미만으로 지급 대상 아님)'),
        '· 재직일수: ' + C.formatInt(s.daysEmployed) + '일',
        '· 1일 평균임금: ' + won2(s.avgDailyWage) + ' / 1일 통상임금: ' + won2(s.ordinaryDailyWage) + ' → 적용 ' + won2(s.appliedDailyWage) + ' (' + (s.basis === 'ordinary' ? '통상임금 하한 적용' : '평균임금 적용') + ')',
        '· 3개월 임금총액: ' + won(s.total3m) + ' (' + s.period3mStart + ' ~ 퇴직 전일, ' + s.period3mDays + '일)',
        '- 출처: 올인원 노무·급여 계산기 2027'
      ].join('\n');
    }
    if (type === 'ordinary') {
      var o = results.ordinary; if (!o) return null;
      if (o.mode === 'monthly') {
        return [
          '[2027 통상임금·주휴수당 계산 결과]',
          '· 월 예상 총액(세전): ' + won(o.monthlyTotal),
          '· 통상시급: ' + won2(o.hourlyWage) + ' / 1일 통상임금: ' + won2(o.dailyOrdinaryWage),
          '· 주휴수당(주 8시간분): ' + won2(o.weeklyHolidayPay),
          '· 월 통상임금 ' + won(o.monthlyOrdinaryWage) + ' ÷ ' + o.monthlyHours + '시간',
          '· 2027 최저임금(10,700원) ' + (o.minWageOk ? '충족' : '미달 — 월 ' + won(o.shortageMonthly) + ' 부족'),
          '- 출처: 올인원 노무·급여 계산기 2027'
        ].join('\n');
      }
      return [
        '[2027 통상임금·주휴수당 계산 결과]',
        '· 월 예상 총액(세전): ' + won(o.monthlyTotal),
        '· 시급: ' + won(o.hourlyWage) + ' / 주휴시간: ' + o.weeklyHolidayHours + '시간 / 주휴수당(주): ' + won2(o.weeklyHolidayPay),
        '· 월 환산시간: ' + o.monthlyConvertedHours + '시간 (주 ' + o.weeklyHours + '시간 + 주휴 ' + o.weeklyHolidayHours + '시간)',
        '· 2027 최저임금(10,700원) ' + (o.minWageOk ? '충족' : '미달 — 월 ' + won(o.shortageMonthly) + ' 부족'),
        '- 출처: 올인원 노무·급여 계산기 2027'
      ].join('\n');
    }
    return null;
  }

  // 공유 문구 템플릿 (출처: squad_inputs/04_grok_바이럴_훅 — [금액] 자리에 계산 금액 치환)
  function buildShareText(type) {
    if (type === 'unemployment') {
      var u = results.unemployment; if (!u) return null;
      return '퇴사 후 실업급여 예상액 ' + C.formatInt(u.total) + '원. 신청 기간·조건 놓치면 진짜 날아감';
    }
    if (type === 'leave') {
      var l = results.leave; if (!l || l.hourlyWageRaw <= 0) return null;
      return '미사용 연차수당 ' + C.formatInt(l.allowance) + '원. 연말에 안 챙기면 그냥 사라지는 돈';
    }
    if (type === 'severance') {
      var s = results.severance; if (!s) return null;
      return '내 퇴직금 예상 ' + C.formatInt(s.severance) + '원. 평균임금 기준으로 다시 계산해보니 이렇게 나옴';
    }
    if (type === 'ordinary') {
      var o = results.ordinary; if (!o) return null;
      return '통상임금 다시 잡으니까 주휴수당까지 합쳐 ' + C.formatInt(o.monthlyTotal) + '원. 월급명세서에 빠진 거 없는지 확인해';
    }
    return null;
  }

  function pageUrl(type) {
    var base = location.href.split('#')[0];
    return base + '#' + type;
  }

  /* ---------- 토스트 ---------- */
  var toastTimer = null;
  function toast(msg) {
    var el = $('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('is-show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('is-show'); }, 2200);
  }

  /* ---------- 클립보드 ---------- */
  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).then(function () { return true; }, function () { return legacyCopy(text); });
    }
    return Promise.resolve(legacyCopy(text));
  }
  function legacyCopy(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '-1000px';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      var ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch (e) {
      return false;
    }
  }

  function handleCopy(type) {
    var text = buildDetailedText(type);
    if (!text) { toast('먼저 계산 결과를 확인해 주세요'); return; }
    var full = text + '\n' + pageUrl(type);
    copyText(full).then(function (ok) {
      toast(ok ? '계산 결과를 복사했어요' : '복사에 실패했어요. 길게 눌러 직접 복사해 주세요');
    });
  }

  function handleShare(type) {
    var shareText = buildShareText(type);
    if (!shareText) { toast('먼저 계산 결과를 확인해 주세요'); return; }
    var url = pageUrl(type);
    if (navigator.share) {
      navigator.share({ title: '올인원 노무·급여 계산기 2027', text: shareText, url: url }).catch(function (err) {
        if (err && err.name === 'AbortError') return;
        copyText(shareText + '\n' + url).then(function (ok) {
          toast(ok ? '공유 문구를 복사했어요' : '공유를 실행하지 못했어요');
        });
      });
      return;
    }
    copyText(shareText + '\n' + url).then(function (ok) {
      toast(ok ? '공유 문구를 복사했어요 (붙여넣기 하세요)' : '공유를 지원하지 않아요');
    });
  }

  /* ========================================================
     탭 · 해시 라우팅
     ======================================================== */
  function activateTab(name, opts) {
    if (TABS.indexOf(name) === -1) name = 'unemployment';
    TABS.forEach(function (t) {
      var btn = $('tab-' + t), panel = $('panel-' + t);
      var on = (t === name);
      if (btn) {
        btn.classList.toggle('is-active', on);
        btn.setAttribute('aria-selected', on ? 'true' : 'false');
        btn.tabIndex = on ? 0 : -1;
      }
      if (panel) panel.hidden = !on;
    });
    activeTab = name;
    if (opts && opts.updateHash) {
      try { history.replaceState(null, '', '#' + name); } catch (e) { location.hash = name; }
    }
  }

  function openHashTarget() {
    var h = (location.hash || '').replace('#', '');
    if (!h) return;
    if (TABS.indexOf(h) !== -1) { activateTab(h, { updateHash: false }); return; }
    var el = document.getElementById(h);
    if (el && el.tagName === 'DETAILS') { el.open = true; }
  }

  /* ---------- 이벤트 바인딩 ---------- */
  function bindPanel(panelId, renderFn) {
    var panel = $(panelId);
    if (!panel) return;
    panel.addEventListener('input', function (e) {
      if (e.target && e.target.matches && e.target.matches('input')) renderFn();
    });
    panel.addEventListener('change', function (e) {
      if (e.target && e.target.matches && e.target.matches('input')) renderFn();
    });
  }

  function init() {
    // 금액 입력칸: 숫자만 남기고 3자리 콤마
    Array.prototype.forEach.call(document.querySelectorAll('input[data-money]'), function (el) {
      el.addEventListener('input', function () {
        var digits = el.value.replace(/[^\d]/g, '').slice(0, 12);
        var formatted = digits ? C.formatInt(parseInt(digits, 10)) : '';
        if (el.value !== formatted) el.value = formatted;
      });
    });

    bindPanel('panel-unemployment', renderUnemployment);
    bindPanel('panel-leave', function () {
      var t = checkedValue('l-wtype', 'hourly');
      $('l-field-hourly').hidden = (t !== 'hourly');
      $('l-field-monthly').hidden = (t !== 'monthly');
      renderLeave();
    });
    bindPanel('panel-severance', renderSeverance);
    bindPanel('panel-ordinary', function () {
      var m = checkedValue('o-mode', 'monthly');
      $('o-group-monthly').hidden = (m !== 'monthly');
      $('o-group-hourly').hidden = (m !== 'hourly');
      renderOrdinary();
    });

    // 초기 상태: 임금 입력 방식 그룹 표시
    $('l-field-hourly').hidden = checkedValue('l-wtype', 'hourly') !== 'hourly';
    $('l-field-monthly').hidden = checkedValue('l-wtype', 'hourly') !== 'monthly';
    $('o-group-monthly').hidden = checkedValue('o-mode', 'monthly') !== 'monthly';
    $('o-group-hourly').hidden = checkedValue('o-mode', 'monthly') !== 'hourly';

    // 탭 클릭 / 키보드 이동
    TABS.forEach(function (t, idx) {
      var btn = $('tab-' + t);
      if (!btn) return;
      btn.addEventListener('click', function () { activateTab(t, { updateHash: true }); });
      btn.addEventListener('keydown', function (e) {
        if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
        e.preventDefault();
        var next = TABS[(idx + (e.key === 'ArrowRight' ? 1 : TABS.length - 1)) % TABS.length];
        activateTab(next, { updateHash: true });
        var nb = $('tab-' + next); if (nb) nb.focus();
      });
    });

    // 복사 / 공유
    Array.prototype.forEach.call(document.querySelectorAll('[data-copy]'), function (btn) {
      btn.addEventListener('click', function () { handleCopy(btn.getAttribute('data-copy')); });
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-share]'), function (btn) {
      btn.addEventListener('click', function () { handleShare(btn.getAttribute('data-share')); });
    });

    window.addEventListener('hashchange', openHashTarget);
    openHashTarget();
    renderAll();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  window.HRApp = {
    isAppWebView: isAppWebView,
    activateTab: activateTab,
    renderAll: renderAll,
    getResults: function () { return results; },
    buildDetailedText: buildDetailedText,
    buildShareText: buildShareText
  };
})();

/*
 * 올인원 노무·급여 계산기 2027 — 3단계 신규 계산기 UI 바인딩
 *   data-page="salary"        → 2027 연봉·월급 실수령액 계산기 (salary-net-2027.html)
 *   data-page="parental"      → 2027 육아휴직 급여 계산기 (parental-leave-2027.html)
 *   data-page="severance-tax" → 2027 퇴직소득세·실수령액 계산기 (severance-tax-2027.html)
 *
 * - 입력 즉시 실시간 계산 (input/change)
 * - 금액 입력: 숫자만 남기고 3자리 콤마
 * - 결과 복사 / 공유 (공유 문구 템플릿은 index.html 과 동일한 톤)
 * - 앱 웹뷰(UA: AllInOneLaborApp/1.0) 분기: .in-app-webview → .ad-slot 숨김
 */
(function () {
  'use strict';

  var C = window.HRCalc;
  var $ = function (id) { return document.getElementById(id); };
  var PAGE = (document.body && document.body.getAttribute('data-page')) || '';
  var state = { result: null };

  /* ---------- 앱 웹뷰 분기 ---------- */
  function isAppWebView() {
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
  function pct(r) { return (Math.round((Number(r) || 0) * 1000) / 10).toFixed(1) + '%'; }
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
    if (el) el.innerHTML = hasValue ? amountHTML(value) : '—';
  }
  function setChips(el, list) {
    if (!el) return;
    el.innerHTML = (list || []).map(function (c) {
      return '<span class="chip' + (c.tone ? ' ' + c.tone : '') + '">' + escapeHtml(c.text) + '</span>';
    }).join('');
  }
  function setRows(el, rows) {
    if (!el) return;
    el.innerHTML = (rows || []).map(function (r) {
      return '<div class="brow' + (r.key ? ' is-key' : '') + '"><dt>' + escapeHtml(r.k) + '</dt><dd>' + r.v + '</dd></div>';
    }).join('');
  }
  function setWarn(el, text, danger) {
    if (!el) return;
    if (!text) {
      el.hidden = true; el.textContent = ''; el.classList.remove('is-danger');
    } else {
      el.hidden = false; el.textContent = text; el.classList.toggle('is-danger', !!danger);
    }
  }

  /* ========================================================
     ⑤ 2027 연봉·월급 실수령액
     ======================================================== */
  function readSalary() {
    return {
      mode: checkedValue('n-mode', 'monthly'),
      amount: moneyVal($('n-amount')),
      nonTaxableMeal: moneyVal($('n-meal')),
      dependents: numVal($('n-fam'))
    };
  }

  function renderSalary() {
    var inp = readSalary();
    var amountEl = $('n-net'), chipsEl = $('n-chips'), warnEl = $('n-warn'), breakEl = $('n-break'), barsEl = $('n-bars'), noteEl = $('n-note');

    if (inp.amount <= 0) {
      state.result = null;
      setAmount(amountEl, 0, false); setChips(chipsEl, []); setRows(breakEl, []); setWarn(warnEl, '');
      if (barsEl) barsEl.innerHTML = '';
      noteEl.textContent = '월급 또는 연봉을 입력하면 2027년 요율로 바로 계산됩니다.';
      return;
    }

    var r = C.calcSalaryNet(inp);
    if (r.error) {
      state.result = null;
      setAmount(amountEl, 0, false); setChips(chipsEl, []); setRows(breakEl, []); setWarn(warnEl, '');
      if (barsEl) barsEl.innerHTML = '';
      noteEl.textContent = '금액을 정확히 입력해 주세요.';
      return;
    }
    state.result = r;

    setAmount(amountEl, r.netMonthly, true);
    setChips(chipsEl, [
      { text: '세전 월급 ' + won(r.grossMonthly) },
      { text: '공제 합계 ' + won(r.totalDeduction) },
      { text: '공제율 ' + pct(r.deductionRate), tone: 'is-accent' },
      { text: '연 실수령 ' + won(r.netAnnual) },
      { text: '2026년 간이세액표 기준 근사' }
    ]);

    var rows = [
      { k: '세전 월급' + (r.mode === 'annual' ? ' (연봉 ÷ 12)' : ''), v: escapeHtml(won(r.grossMonthly)) },
      { k: '비과세 식대 (월 20만원까지)', v: '−' + escapeHtml(won(r.nonTaxableMeal)) },
      { k: '과세 대상 월급', v: escapeHtml(won(r.taxableMonthly)) },
      { k: '국민연금 (5.0%)', v: '−' + escapeHtml(won(r.pension)) },
      { k: '건강보험 (3.595%)', v: '−' + escapeHtml(won(r.health)) },
      { k: '장기요양보험 (건강보험료 × 13.90%)', v: '−' + escapeHtml(won(r.longTermCare)) },
      { k: '고용보험 (1.0%)', v: '−' + escapeHtml(won(r.employment)) },
      { k: '4대보험 합계', v: '−' + escapeHtml(won(r.insuranceTotal)) },
      { k: '근로소득세 (2026년 간이세액표 기준 근사)', v: '−' + escapeHtml(won(r.incomeTax)) },
      { k: '지방소득세 (소득세의 10%)', v: '−' + escapeHtml(won(r.localIncomeTax)) },
      { k: '공제 합계', v: '−' + escapeHtml(won(r.totalDeduction)) },
      { k: '월 실수령액', v: escapeHtml(won(r.netMonthly)), key: true }
    ];
    setRows(breakEl, rows);

    // 실수령액 비교 바 (세전 월급 = 100%)
    if (barsEl) {
      var total = r.grossMonthly;
      var wNet = Math.max(0, r.netRatio * 100);
      var wIns = total > 0 ? r.insuranceTotal / total * 100 : 0;
      var wTax = total > 0 ? r.taxTotal / total * 100 : 0;
      barsEl.innerHTML =
        '<div class="compare-head"><span>세전 월급 대비</span><b>실수령 ' + pct(r.netRatio) + '</b></div>' +
        '<div class="compare-track" role="img" aria-label="실수령 ' + pct(r.netRatio) + ', 4대보험 ' + pct(r.insuranceTotal / total) + ', 세금 ' + pct(r.taxTotal / total) + '">' +
          '<span class="seg-net" style="width:' + wNet.toFixed(2) + '%"></span>' +
          '<span class="seg-ins" style="width:' + wIns.toFixed(2) + '%"></span>' +
          '<span class="seg-tax" style="width:' + wTax.toFixed(2) + '%"></span>' +
        '</div>' +
        '<ul class="compare-legend">' +
          '<li><i class="lg-net"></i>실수령 <b>' + escapeHtml(won(r.netMonthly)) + '</b></li>' +
          '<li><i class="lg-ins"></i>4대보험 <b>' + escapeHtml(won(r.insuranceTotal)) + '</b></li>' +
          '<li><i class="lg-tax"></i>세금 <b>' + escapeHtml(won(r.taxTotal)) + '</b></li>' +
        '</ul>';
    }

    var warns = [];
    if (r.mealCapped) warns.push('비과세 식대는 월 20만원까지만 비과세입니다. 입력한 ' + won(r.mealInput) + ' 중 20만원만 비과세로 반영하고 초과분은 과세 대상 월급에 포함했습니다.');
    if (r.taxableMonthly > 6590000) warns.push('국민연금은 기준소득월액 상한(월 659만원, 2026. 7.~2027. 6. 고시)까지만 부과되어 ' + won(r.pension) + '으로 계산했습니다.');
    setWarn(warnEl, warns.join(' '), false);

    var notes = [];
    if (r.mode === 'annual') notes.push('연봉 ' + won(r.annualGross) + '을 12개월로 나눠 월 급여 ' + won(r.grossMonthly) + ' 기준으로 계산했습니다.');
    notes.push('2027년 1월 1일 시행 요율 적용: 국민연금 5.0%, 건강보험 3.595%, 장기요양보험료는 건강보험료의 13.90%, 고용보험(실업급여) 1.0%.');
    notes.push('2027년 근로소득 간이세액표는 2027년 1월 1일 기준 아직 고시 전이라 2026년(2026. 2. 27. 개정) 간이세액표 기준 근사치로 계산했습니다. 실제 원천징수액은 공제대상 가족 수·자녀 나이·연말정산 공제 항목에 따라 달라질 수 있으니 홈택스 간이세액표로 확인하세요.');
    notes.push('2027년 세법 개정 추진안(6% 구간 1,500만원·15% 구간 5,300만원 확대 등)은 확정 전이라 반영하지 않았습니다.');
    notes.push('기본공제 1명당 150만원, 비과세 식대 월 20만원, 근로소득세액공제가 반영되어 있습니다.');
    noteEl.textContent = notes.join(' ');

    var ta = document.querySelector('[data-copy="salary-net"]');
    if (ta) ta.setAttribute('aria-label', '실수령액 계산 결과 복사');
  }

  /* ========================================================
     ⑥ 2027 육아휴직 급여
     ======================================================== */
  function readParental() {
    return {
      monthlyWage: moneyVal($('p-wage')),
      months: numVal($('p-months')),
      mode: checkedValue('p-mode', 'normal')
    };
  }

  function renderParental() {
    var inp = readParental();
    var totalEl = $('p-total'), chipsEl = $('p-chips'), warnEl = $('p-warn'), breakEl = $('p-break'), tableEl = $('p-table'), noteEl = $('p-note');

    if (inp.monthlyWage <= 0) {
      state.result = null;
      setAmount(totalEl, 0, false); setChips(chipsEl, []); setRows(breakEl, []); setWarn(warnEl, '');
      if (tableEl) tableEl.innerHTML = '';
      noteEl.textContent = '월 통상임금을 입력하면 매월 받는 급여를 계산합니다.';
      return;
    }

    var r = C.calcParentalLeave(inp);
    state.result = r;

    setAmount(totalEl, r.total, true);
    setChips(chipsEl, [
      { text: r.months + '개월 총액' },
      { text: '월 평균 ' + won(r.monthlyAverage) },
      { text: r.mode === 'sixplus' ? '6+6 부모육아휴직제' : '일반 육아휴직', tone: r.mode === 'sixplus' ? 'is-accent' : undefined },
      { text: '사후지급금 폐지 · 매월 전액', tone: 'is-ok' }
    ]);

    var first = r.schedule.length ? r.schedule[0] : null;
    var fourth = r.schedule.length >= 4 ? r.schedule[3] : null;
    var seventh = r.schedule.length >= 7 ? r.schedule[6] : null;
    var rows = [
      { k: '월 통상임금 (휴직 시작일 기준)', v: escapeHtml(won(r.monthlyWage)) },
      { k: '1~3개월 (통상임금 100%' + (r.mode === 'sixplus' ? ' · 6+6 특례 상한 우선' : '') + ')', v: first ? escapeHtml(won(first.paid)) + ' / 월' : '—' },
      { k: '4~6개월 (통상임금 100%)', v: fourth ? escapeHtml(won(fourth.paid)) + ' / 월' : (r.months >= 4 ? '—' : '해당 없음') },
      { k: '7개월~ (통상임금 80%, 월 상한 160만원)', v: seventh ? escapeHtml(won(seventh.paid)) + ' / 월' : (r.months >= 7 ? '—' : '해당 없음') },
      { k: '월 하한액', v: escapeHtml(won(C.CONST.parentalLeave.floorMonthly)) + ' (전 구간)' },
      { k: r.months + '개월 총 예상 급여', v: escapeHtml(won(r.total)), key: true }
    ];
    setRows(breakEl, rows);

    if (tableEl) {
      var html = r.schedule.map(function (row) {
        return '<tr' + (row.isSixPlus ? ' class="is-highlight"' : '') + '>' +
          '<td>' + row.month + '개월</td>' +
          '<td>' + escapeHtml(row.label) + '</td>' +
          '<td>' + Math.round(row.rate * 100) + '%</td>' +
          '<td>' + C.formatInt(row.cap) + '원</td>' +
          '<td><b>' + C.formatInt(row.paid) + '원</b></td>' +
        '</tr>';
      }).join('');
      html += '<tr class="is-total"><td colspan="4">합계 (' + r.months + '개월)</td><td><b>' + C.formatInt(r.total) + '원</b></td></tr>';
      tableEl.innerHTML = html;
    }

    var warns = [];
    if (r.mode === 'sixplus') warns.push('6+6 부모육아휴직제는 같은 자녀에 대해 자녀 출생 후 18개월이 될 때까지 부모 모두 육아휴직을 써야 하고, 부모가 각각 사용한 기간 중 짧은 기간까지만 특례 상한(최대 6개월)이 적용됩니다. 배우자가 3개월만 썼다면 특례 상한도 3개월까지입니다.');
    if (r.floorApplied) warns.push('통상임금이 낮아 계산액이 월 하한액(70만원)보다 적어 하한 70만원을 적용받는 달이 있습니다.');
    setWarn(warnEl, warns.join(' '), false);

    var notes = [];
    notes.push('육아휴직 급여는 비과세 소득입니다. 2025년 1월 1일 이후 휴직 시작자부터 사후지급금(25%)이 폐지되어 휴직 기간 중 매월 전액을 받습니다.');
    notes.push('지급률과 상한은 휴직 시작일을 기준으로 한 월 통상임금에 적용합니다(고용보험법 시행령 제95조·제95조의3, 2027. 1. 1. 시행).');
    if (r.mode !== 'sixplus') notes.push('한부모는 1~3개월 상한이 월 300만원으로 높고, 부모가 각각 3개월 이상 사용하면 최대 1년 6개월까지 쓸 수 있습니다.');
    notes.push('실제 지급액은 고용24 또는 관할 고용센터에서 확인하세요.');
    noteEl.textContent = notes.join(' ');
  }

  /* ========================================================
     ⑦ 2027 퇴직소득세·실수령액
     ======================================================== */
  function readSeveranceTax() {
    var yMode = checkedValue('t-ymode', 'dates');
    return {
      severancePay: moneyVal($('t-pay')),
      yMode: yMode,
      hireDate: yMode === 'dates' ? ($('t-hire').value || '') : '',
      retireDate: yMode === 'dates' ? ($('t-retire').value || '') : '',
      years: yMode === 'years' ? numVal($('t-years')) : null
    };
  }

  function renderSeveranceTax() {
    var inp = readSeveranceTax();
    var netEl = $('t-net'), chipsEl = $('t-chips'), warnEl = $('t-warn'), breakEl = $('t-break'), noteEl = $('t-note');

    if (inp.severancePay <= 0) {
      state.result = null;
      setAmount(netEl, 0, false); setChips(chipsEl, []); setRows(breakEl, []); setWarn(warnEl, '');
      noteEl.textContent = '세전 퇴직금과 근속연수를 입력하면 세금과 세후 실수령액을 계산합니다.';
      return;
    }
    if (inp.yMode === 'dates' && (!inp.hireDate || !inp.retireDate)) {
      state.result = null;
      setAmount(netEl, 0, false); setChips(chipsEl, []); setRows(breakEl, []); setWarn(warnEl, '');
      noteEl.textContent = '입사일과 퇴사일을 모두 입력해 주세요.';
      return;
    }
    if (inp.yMode === 'years' && !(inp.years > 0)) {
      state.result = null;
      setAmount(netEl, 0, false); setChips(chipsEl, []); setRows(breakEl, []); setWarn(warnEl, '');
      noteEl.textContent = '근속연수를 1년 이상 입력해 주세요.';
      return;
    }

    var r = C.calcSeveranceTax(inp);
    if (r.error) {
      state.result = null;
      setAmount(netEl, 0, false); setChips(chipsEl, []); setRows(breakEl, []); setWarn(warnEl, '');
      noteEl.textContent = r.error === 'RETIRE_BEFORE_HIRE' ? '퇴사일은 입사일 이후여야 합니다.' : '세전 퇴직금과 근속연수를 정확히 입력해 주세요.';
      return;
    }
    state.result = r;

    setAmount(netEl, r.netPay, true);
    setChips(chipsEl, [
      { text: '근속연수 ' + r.years + '년' },
      { text: '퇴직소득세 ' + won(r.incomeTax) },
      { text: '지방소득세 ' + won(r.localIncomeTax) },
      { text: '실효세율 ' + pct(r.effectiveRate), tone: r.effectiveRate > 0 ? 'is-accent' : 'is-ok' }
    ]);

    setRows(breakEl, [
      { k: '세전 퇴직금 (퇴직소득금액)', v: escapeHtml(won(r.severancePay)) },
      { k: '근속연수' + (r.yearSource === 'dates' ? ' (1년 미만은 1년으로 절상)' : ''), v: r.years + '년' },
      { k: '근속연수공제', v: '−' + escapeHtml(won(r.serviceDeduction)) },
      { k: '차감 후 금액', v: escapeHtml(won(r.afterServiceDeduction)) },
      { k: '환산급여 (÷ ' + r.years + '년 × 12)', v: escapeHtml(won(r.convertedSalary)) },
      { k: '환산급여공제', v: '−' + escapeHtml(won(r.convertedDeduction)) },
      { k: '과세표준', v: escapeHtml(won(r.taxBase)) },
      { k: '환산산출세액 (기본세율)', v: escapeHtml(won(r.convertedTax)) },
      { k: '퇴직소득세 (환산산출세액 ÷ 12 × ' + r.years + '년)', v: escapeHtml(won(r.incomeTax)) },
      { k: '개인지방소득세 (소득세의 10%)', v: escapeHtml(won(r.localIncomeTax)) },
      { k: '세금 합계', v: escapeHtml(won(r.totalTax)) },
      { k: '세후 실수령액', v: escapeHtml(won(r.netPay)), key: true }
    ]);

    if (r.withinDeduction) {
      setWarn(warnEl, '근속연수공제(' + won(r.serviceDeduction) + ')가 퇴직금보다 커서 과세표준이 0원입니다. 퇴직소득세와 지방소득세는 모두 0원입니다.', false);
    } else {
      setWarn(warnEl, '', false);
    }

    var notes = [];
    notes.push('2027년 귀속 퇴직소득세는 2026년과 같은 구조입니다(소득세법 제48조·제55조 제2항, 2026. 12. 22. 공포 법률 제22151호에서 개정 없음).');
    notes.push('환산산출세액은 과세표준에 현행 기본세율(6~45%, 8구간)을 적용한 뒤 12로 나눠 근속연수를 곱하고, 그 금액의 10%를 개인지방소득세로 더한 값입니다.');
    notes.push('2026년 12월 29일 정부가 발표한 소득세 과세표준 구간 조정안(6% 구간 1,500만원·15% 구간 5,300만원)과 2027년 세법 개정 추진안(퇴직소득 과세표준 5배수 환산·산출세액 50% 공제 등)은 확정 전이라 반영하지 않았습니다(현행 8구간·12배수 유지).');
    notes.push('퇴직금이 IRP로 이전되어 연금으로 수령되면 과세가 이연되고 연금소득세로 낮아질 수 있습니다.');
    noteEl.textContent = notes.join(' ');
  }

  /* ========================================================
     복사·공유 문구
     ======================================================== */
  function buildDetailedText() {
    var r = state.result;
    if (!r) return null;
    if (PAGE === 'salary') {
      return [
        '[2027 연봉·월급 실수령액 계산 결과]',
        '· 세전 월급: ' + won(r.grossMonthly) + (r.mode === 'annual' ? ' (연봉 ' + won(r.annualGross) + ' ÷ 12)' : ''),
        '· 비과세 식대: ' + won(r.nonTaxableMeal) + ' / 과세 대상 월급: ' + won(r.taxableMonthly),
        '· 4대보험: 국민연금 ' + won(r.pension) + ' + 건강보험 ' + won(r.health) + ' + 장기요양 ' + won(r.longTermCare) + ' + 고용보험 ' + won(r.employment) + ' = ' + won(r.insuranceTotal),
        '· 세금: 근로소득세 ' + won(r.incomeTax) + ' + 지방소득세 ' + won(r.localIncomeTax) + ' = ' + won(r.taxTotal),
        '· 공제 합계: ' + won(r.totalDeduction) + ' (세전 월급의 ' + pct(r.deductionRate) + ')',
        '· 월 실수령액: ' + won(r.netMonthly) + ' / 연 실수령액: ' + won(r.netAnnual),
        '- 2027년 요율 기준 · 출처: 올인원 노무·급여 계산기 2027'
      ].join('\n');
    }
    if (PAGE === 'parental') {
      return [
        '[2027 육아휴직 급여 계산 결과]',
        '· 월 통상임금: ' + won(r.monthlyWage) + ' / 육아휴직 ' + r.months + '개월' + (r.mode === 'sixplus' ? ' (6+6 부모육아휴직제)' : ''),
        '· 1~3개월: ' + (r.schedule[0] ? won(r.schedule[0].paid) + '/월' : '—'),
        '· 4~6개월: ' + (r.schedule[3] ? won(r.schedule[3].paid) + '/월' : '해당 없음'),
        '· 7개월~: ' + (r.schedule[6] ? won(r.schedule[6].paid) + '/월' : '해당 없음'),
        '· ' + r.months + '개월 총 예상 급여: ' + won(r.total) + ' (월 평균 ' + won(r.monthlyAverage) + ')',
        '· 사후지급금 없이 휴직 중 매월 전액 지급 · 비과세',
        '- 출처: 올인원 노무·급여 계산기 2027'
      ].join('\n');
    }
    if (PAGE === 'severance-tax') {
      return [
        '[2027 퇴직소득세·실수령액 계산 결과]',
        '· 세전 퇴직금: ' + won(r.severancePay) + ' / 근속연수 ' + r.years + '년',
        '· 근속연수공제 ' + won(r.serviceDeduction) + ' → 환산급여 ' + won(r.convertedSalary) + ' → 환산급여공제 ' + won(r.convertedDeduction) + ' → 과세표준 ' + won(r.taxBase),
        '· 퇴직소득세: ' + won(r.incomeTax) + ' / 개인지방소득세: ' + won(r.localIncomeTax) + ' / 세금 합계: ' + won(r.totalTax),
        '· 세후 실수령액: ' + won(r.netPay) + ' (실효세율 ' + pct(r.effectiveRate) + ')',
        '- 출처: 올인원 노무·급여 계산기 2027'
      ].join('\n');
    }
    return null;
  }

  function buildShareText() {
    var r = state.result;
    if (!r) return null;
    if (PAGE === 'salary') return '세전 월급 ' + C.formatInt(r.grossMonthly) + '원, 실수령액 ' + C.formatInt(r.netMonthly) + '원. 4대보험·세금 떼고 나니 이만큼 남음';
    if (PAGE === 'parental') return '육아휴직 ' + r.months + '개월 예상 급여 총 ' + C.formatInt(r.total) + '원. 2027년 상한 제대로 받는지 계산해봐';
    if (PAGE === 'severance-tax') return '퇴직금 세전 ' + C.formatInt(r.severancePay) + '원 → 세후 ' + C.formatInt(r.netPay) + '원. 퇴직소득세 ' + C.formatInt(r.totalTax) + '원, 실효세율 ' + pct(r.effectiveRate);
    return null;
  }

  function pageUrl() {
    return location.href.split('#')[0];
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
  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).then(function () { return true; }, function () { return legacyCopy(text); });
    }
    return Promise.resolve(legacyCopy(text));
  }
  function handleCopy() {
    var text = buildDetailedText();
    if (!text) { toast('먼저 계산 결과를 확인해 주세요'); return; }
    copyText(text + '\n' + pageUrl()).then(function (ok) {
      toast(ok ? '계산 결과를 복사했어요' : '복사에 실패했어요. 길게 눌러 직접 복사해 주세요');
    });
  }
  function handleShare() {
    var shareText = buildShareText();
    if (!shareText) { toast('먼저 계산 결과를 확인해 주세요'); return; }
    var url = pageUrl();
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

  /* ---------- 이벤트 바인딩 ---------- */
  function syncGroups() {
    if (PAGE === 'severance-tax') {
      var ym = checkedValue('t-ymode', 'dates');
      if ($('t-group-dates')) $('t-group-dates').hidden = (ym !== 'dates');
      if ($('t-group-years')) $('t-group-years').hidden = (ym !== 'years');
    }
  }

  function renderAll() {
    if (PAGE === 'salary') renderSalary();
    else if (PAGE === 'parental') renderParental();
    else if (PAGE === 'severance-tax') renderSeveranceTax();
  }

  /* ---------- 프리셋 칩 ---------- */
  function setMoney(id, value) {
    var el = $(id);
    if (el) el.value = C.formatInt(value);
  }
  function applyPreset(btn) {
    if (PAGE === 'salary' && btn.hasAttribute('data-preset-salary')) {
      var annual = parseInt(btn.getAttribute('data-preset-salary'), 10);
      var radio = document.querySelector('input[name="n-mode"][value="annual"]');
      if (radio) radio.checked = true;
      setMoney('n-amount', annual);
    } else if (PAGE === 'parental' && btn.hasAttribute('data-preset-parental')) {
      setMoney('p-wage', parseInt(btn.getAttribute('data-preset-parental'), 10));
    } else if (PAGE === 'severance-tax' && btn.hasAttribute('data-preset-sev-tax')) {
      var parts = btn.getAttribute('data-preset-sev-tax').split('|');
      var radioY = document.querySelector('input[name="t-ymode"][value="years"]');
      if (radioY) radioY.checked = true;
      var yearsEl = $('t-years');
      if (yearsEl) yearsEl.value = parts[0];
      setMoney('t-pay', parseInt(parts[1], 10));
    }
    syncGroups();
    renderAll();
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

    Array.prototype.forEach.call(document.querySelectorAll('.preset-chip'), function (btn) {
      btn.addEventListener('click', function () { applyPreset(btn); });
    });

    var form = document.getElementById('calc-form');
    if (form) {
      form.addEventListener('input', function () { syncGroups(); renderAll(); });
      form.addEventListener('change', function () { syncGroups(); renderAll(); });
    }
    Array.prototype.forEach.call(document.querySelectorAll('[data-copy]'), function (btn) {
      btn.addEventListener('click', handleCopy);
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-share]'), function (btn) {
      btn.addEventListener('click', handleShare);
    });

    syncGroups();
    renderAll();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  window.HRApp3 = {
    page: PAGE,
    isAppWebView: isAppWebView,
    renderAll: renderAll,
    getResults: function () { return state.result; },
    buildDetailedText: buildDetailedText,
    buildShareText: buildShareText
  };
})();

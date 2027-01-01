/*
 * 올인원 노무·급여 계산기 2027 — 계산 엔진 (순수 함수, DOM 의존 없음)
 * 브라우저에서는 window.HRCalc, Node에서는 module.exports 로 사용합니다.
 *
 * 기준일: 2027-01-01 (2027년 시행 법령·고시 반영, FACTCHECK.md 참고)
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.HRCalc = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const STANDARD_MONTHLY_HOURS = 209; // 주 40시간 + 주휴 8시간 기준 월 환산시간
  const DAILY_HOURS = 8;              // 1일 소정근로시간(주 40시간제)

  /*
   * 2027년 공식 기준값 (출처: FACTCHECK.md)
   * - 최저임금: 고용노동부 고시 제2026-60호(2026. 8. 5.) — 시간급 10,700원, 월 환산 2,236,300원(209h)
   * - 구직급여 하한: 최저임금 × 80% × 8시간 = 68,480원
   * - 구직급여 상한: 고용보험법 시행령 제68조(대통령령 제37052호, 2026. 12. 31. 공포, 2027. 1. 1. 시행)
   *                최저임금 × 8시간 × 1.374 × 60% = 117,614.4 × 60% = 70,568.64원 → 원 미만 절사 70,568원
   */
  const CONST = {
    year: 2027,
    standardMonthlyHours: STANDARD_MONTHLY_HOURS,
    dailyHours: DAILY_HOURS,
    minimumWage: {
      hourly: 10700,
      monthly: 2236300 // 10,700 × 209
    },
    unemployment: {
      benefitRate: 0.6,
      floorRate: 0.8,
      floorDaily8h: 68480,
      capDaily: 70568,
      capBaseDaily: 117614.4 // 최저임금 × 8 × 1.374
    },
    // 이직일 기준 연도별 구직급여 1일 하한·상한 (이직일이 기준, 신청일 아님)
    unemploymentByYear: {
      2027: { floorDaily8h: 68480, capDaily: 70568, capBaseDaily: 117614.4, minHourly: 10700, label: '2027년 이직자 기준' },
      2026: { floorDaily8h: 66048, capDaily: 68100, capBaseDaily: 113500, minHourly: 10320, label: '2026. 12. 31. 이전 이직자 종전 기준' }
    }, 
    insurance: {
      // 참고 표시용 (2027년 1월 1일 시행)
      nationalPensionTotal: 0.10,
      nationalPensionEmployee: 0.05,
      nationalPensionEmployer: 0.05,
      healthTotal: 0.0719,
      healthEmployee: 0.03595,
      healthEmployer: 0.03595,
      longTermCareOfIncome: 0.009994,   // 노인장기요양보험법 시행령 제4조 (대통령령 제37003호)
      longTermCareOfHealth: 0.1390,     // 건강보험료의 13.90%
      employmentInsuranceTotal: 0.02,   // 실업급여분 (대통령령 제37053호)
      employmentInsuranceEmployee: 0.01,
      employmentInsuranceEmployer: 0.01,
      employmentStabilityEmployerMin: 0.0025, // 사업주만, 규모별 0.25~0.85%
      employmentStabilityEmployerMax: 0.0085,
      industrialAccidentAvg: 0.0147     // 사업주 전액, 업종별(2027년 평균 1.47%)
    },

    /* ---------- 2027-01-01 확장: 실수령액·육아휴직·퇴직소득세 (FACTCHECK.md 7~10항) ---------- */
    // ⑤ 연봉·월급 실수령액 — 2027년 4대보험 근로자 부담률 + 근로소득세 간이세액표 근사
    salaryNet: {
      nonTaxableMealLimit: 200000,        // 비과세 식대 월 20만원 한도 (소득세법 시행령 제17조의2)
      pensionEmployee: 0.05,              // 국민연금 근로자 5.0% (총 10.0%, 국민연금법 부칙)
      healthEmployee: 0.03595,            // 건강보험 근로자 3.595% (7.19% 동결)
      longTermCareOfHealth: 0.1390,       // 장기요양 = 근로자 건강보험료의 13.90% (= 소득의 0.4997%)
      employmentEmployee: 0.01,           // 고용보험(실업급여) 근로자 1.0% (총 2.0%)
      pensionIncomeCeiling: 6590000,      // 국민연금 기준소득월액 상한 (2026. 7.~2027. 6. 고시)
      pensionIncomeFloor: 410000,         // 국민연금 기준소득월액 하한 (2026. 7.~2027. 6. 고시)
      basicDeductionPerPerson: 1500000,   // 기본공제 1명당 150만원 (소득세법 제50조)
      workingIncomeDeductionCap: 20000000,// 근로소득공제 한도 2,000만원 (제47조)
      localIncomeTaxRate: 0.10,           // 개인지방소득세 = 소득세의 10%
      // 근로소득세액공제 한도 (소득세법 제59조 제2항)
      creditLimit: { upTo33m: 740000, base66m: 660000, base50m: 500000, base20m: 200000 },
      // 간이세액표(소득세법 시행령 별표 2, 2026. 2. 27. 개정)의 ‘특별소득공제·특별세액공제 일부’를
      // 단순화한 근사 상수 — 표본 48셀 대조 평균오차 약 4.6%
      simplifiedDeduction: {
        base: 3000000,                    // 가족 1·2명: 연 300만원
        family3GrossRate: 0.06,           // 가족 3명 이상: 300만원 + 연간 총급여 × 6%
        extraFamilyLowIncome: 600000,     // 총급여 4,500만원 이하에서 가족 3명 초과 1명당 추가
        lowIncomeLine: 45000000
      }
    },
    // 종합소득 기본세율 8구간 (소득세법 제55조 제1항) — 근로소득세·퇴직소득세 환산산출세액 공용
    incomeTaxBrackets: [
      { limit: 14000000, rate: 0.06, deduction: 0 },
      { limit: 50000000, rate: 0.15, deduction: 1260000 },
      { limit: 88000000, rate: 0.24, deduction: 5760000 },
      { limit: 150000000, rate: 0.35, deduction: 15440000 },
      { limit: 300000000, rate: 0.38, deduction: 19940000 },
      { limit: 500000000, rate: 0.40, deduction: 25940000 },
      { limit: 1000000000, rate: 0.42, deduction: 35940000 },
      { limit: 1000000000000000, rate: 0.45, deduction: 65940000 }
    ],
    // ⑥ 육아휴직 급여 — 고용보험법 시행령 제95조·제95조의3 (2027. 1. 1. 시행, 2025년 개편 유지)
    parentalLeave: {
      floorMonthly: 700000,               // 월 하한 70만원 (전 구간)
      normal: {
        first3: { rate: 1.0, cap: 2500000 },  // 1~3개월: 통상임금 100%, 월 상한 250만원
        next3: { rate: 1.0, cap: 2000000 },   // 4~6개월: 통상임금 100%, 월 상한 200만원
        rest: { rate: 0.8, cap: 1600000 }     // 7개월~: 통상임금 80%, 월 상한 160만원
      },
      // 6+6 부모육아휴직제: 부모 각각 첫 6개월 월별 상한
      sixPlusCaps: [2500000, 2500000, 3000000, 3500000, 4000000, 4500000],
      maxMonths: 18,                      // 부모 각 3개월 이상 사용·한부모·장애아동은 최대 1년 6개월
      defaultMonths: 12,
      retroactivePayAbolished: true       // 사후지급금(25%) 2025. 1. 1. 폐지 → 휴직 중 전액 지급
    },
    // ⑦ 퇴직소득세 — 소득세법 제48조·제55조 제2항, 지방세법 제92조 (2027년 귀속 변경 없음)
    severanceTax: {
      localIncomeTaxRate: 0.10,
      // 근속연수공제 (2023. 1. 1. 이후 퇴직분, 제48조 제1항 제1호)
      serviceTiers: [
        { upToYears: 5, base: 0, perYear: 1000000, fromYears: 0 },
        { upToYears: 10, base: 5000000, perYear: 2000000, fromYears: 5 },
        { upToYears: 20, base: 15000000, perYear: 2500000, fromYears: 10 },
        { upToYears: 1000000, base: 40000000, perYear: 3000000, fromYears: 20 }
      ],
      // 환산급여공제 (제48조 제1항 제2호)
      convertedTiers: [
        { upTo: 8000000, base: 0, rate: 1.0, from: 0 },
        { upTo: 70000000, base: 8000000, rate: 0.6, from: 8000000 },
        { upTo: 100000000, base: 45200000, rate: 0.55, from: 70000000 },
        { upTo: 300000000, base: 61700000, rate: 0.45, from: 100000000 },
        { upTo: 1000000000000000, base: 151700000, rate: 0.35, from: 300000000 }
      ],
      roundingUnit: 10
    }
  };

  /* ---------- 날짜 유틸 (시간대 영향 없는 UTC 연산) ---------- */
  function parseYMD(str) {
    if (typeof str !== 'string') return null;
    const m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(str.trim());
    if (!m) return null;
    const y = +m[1], mo = +m[2], d = +m[3];
    const t = Date.UTC(y, mo - 1, d);
    const dt = new Date(t);
    if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null;
    return { y: y, m: mo, d: d, t: t };
  }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function ymdToString(o) { return o.y + '-' + pad2(o.m) + '-' + pad2(o.d); }
  function dayDiff(a, b) { return Math.round((b.t - a.t) / 86400000); }
  function addMonths(o, delta) {
    const total = o.y * 12 + (o.m - 1) + delta;
    const y = Math.floor(total / 12);
    const m = (total - y * 12) + 1;
    const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const d = Math.min(o.d, lastDay);
    return { y: y, m: m, d: d, t: Date.UTC(y, m - 1, d) };
  }

  /* ---------- 1. 실업급여(구직급여) ---------- */
  function payoutDays(insuredMonths, isSeniorOrDisabled) {
    if (insuredMonths < 12) return 120;
    if (insuredMonths < 36) return isSeniorOrDisabled ? 180 : 150;
    if (insuredMonths < 60) return isSeniorOrDisabled ? 210 : 180;
    if (insuredMonths < 120) return isSeniorOrDisabled ? 240 : 210;
    return isSeniorOrDisabled ? 270 : 240;
  }

  function calcUnemployment(inp) {
    inp = inp || {};
    const cfg = CONST.unemployment;
    const months = Math.max(0, Number(inp.insuredMonths) || 0);
    const wage = Math.max(0, Number(inp.avgMonthlyWage) || 0);
    const senior = !!(inp.age50 || inp.disabled);

    // 이직일 기준으로 적용 연도 결정 (이직일이 2026-12-31 이전이면 종전 상한 68,100원)
    let schemeYear = 2027;
    if (inp.leaveDate) {
      const leave = parseYMD(inp.leaveDate);
      if (!leave) return { error: 'INVALID_DATE' };
      if (leave.y < 2026 || (leave.y === 2026 && leave.m <= 12)) schemeYear = 2026;
    }
    const scheme = CONST.unemploymentByYear[schemeYear];

    // 퇴직 전 3개월 평균 월급 → 1일 평균임금(÷30) → 60%
    const dailyAvgWage = wage / 30;
    const rawDaily = dailyAvgWage * cfg.benefitRate;
    const roundedRaw = Math.round(rawDaily);

    let dailyBenefit, basis;
    if (roundedRaw < scheme.floorDaily8h) {
      dailyBenefit = scheme.floorDaily8h; basis = 'floor';
    } else if (roundedRaw > scheme.capDaily) {
      dailyBenefit = scheme.capDaily; basis = 'cap';
    } else {
      dailyBenefit = roundedRaw; basis = 'wage';
    }

    const days = payoutDays(months, senior);
    return {
      insuredMonths: months,
      avgMonthlyWage: wage,
      age50: !!inp.age50,
      disabled: !!inp.disabled,
      leaveDate: inp.leaveDate || '',
      schemeYear: schemeYear,
      schemeLabel: scheme.label,
      dailyAvgWage: Math.round(dailyAvgWage),
      rawDaily: Math.round(rawDaily * 100) / 100,
      dailyBenefit: dailyBenefit,
      basis: basis, // 'floor' | 'cap' | 'wage'
      payoutDays: days,
      total: dailyBenefit * days,
      floorDaily: scheme.floorDaily8h,
      capDaily: scheme.capDaily,
      eligibleWarning: months <= 6
    };
  }

  /* ---------- 2. 연차수당 ---------- */
  function calcAnnualLeave(inp) {
    inp = inp || {};
    const hire = parseYMD(inp.hireDate);
    const base = parseYMD(inp.baseDate);
    if (!hire || !base) return { error: 'INVALID_DATE' };
    const daysTotal = dayDiff(hire, base);
    if (daysTotal < 0) return { error: 'BASE_BEFORE_HIRE' };

    let fullYears = base.y - hire.y;
    if (base.m < hire.m || (base.m === hire.m && base.d < hire.d)) fullYears--;

    let fullMonths = (base.y - hire.y) * 12 + (base.m - hire.m);
    if (base.d < hire.d) fullMonths--;

    const manualRaw = inp.entitlementOverride;
    const hasManual = manualRaw !== undefined && manualRaw !== null && manualRaw !== '' && isFinite(Number(manualRaw));

    let entitlement, method;
    if (hasManual) {
      entitlement = Math.max(0, Math.floor(Number(manualRaw)));
      method = 'manual';
    } else if (fullYears < 1) {
      // 1년 미만: 1개월 개근 시 1일, 최대 11일
      entitlement = Math.min(11, Math.max(0, fullMonths));
      method = 'monthly';
    } else {
      // 1년 이상: 15일 + 최초 1년 초과 기간 2년마다 1일 가산, 최대 25일
      entitlement = Math.min(25, 15 + Math.floor((fullYears - 1) / 2));
      method = 'annual';
    }

    const used = Math.max(0, Number(inp.usedDays) || 0);
    const remaining = Math.max(0, entitlement - used);
    const overused = Math.max(0, used - entitlement);

    let hourly = 0;
    const type = inp.wageType === 'monthly' ? 'monthly' : 'hourly';
    if (type === 'monthly') {
      hourly = Math.max(0, Number(inp.monthlyWage) || 0) / STANDARD_MONTHLY_HOURS;
    } else {
      hourly = Math.max(0, Number(inp.hourlyWage) || 0);
    }
    const dailyOrdinary = hourly * DAILY_HOURS;
    const allowance = Math.round(remaining * dailyOrdinary);

    return {
      daysTotal: daysTotal,
      fullYears: Math.max(0, fullYears),
      fullMonths: Math.max(0, fullMonths),
      method: method, // 'monthly' | 'annual' | 'manual'
      entitlement: entitlement,
      usedDays: used,
      remaining: remaining,
      overused: overused,
      wageType: type,
      hourlyWage: Math.round(hourly * 100) / 100,
      hourlyWageRaw: hourly,
      dailyOrdinaryWage: Math.round(dailyOrdinary * 100) / 100,
      dailyOrdinaryRaw: dailyOrdinary,
      allowance: allowance,
      underOneYear: fullYears < 1
    };
  }

  /* ---------- 3. 퇴직금 ---------- */
  function calcSeverance(inp) {
    inp = inp || {};
    const hire = parseYMD(inp.hireDate);
    const retire = parseYMD(inp.retireDate);
    if (!hire || !retire) return { error: 'INVALID_DATE' };
    const daysEmployed = dayDiff(hire, retire);
    if (daysEmployed <= 0) return { error: 'RETIRE_BEFORE_HIRE' };

    // 퇴직일 이전 3개월(퇴직일 기준 역산 3개월 ~ 퇴직일 전일)의 총일수
    const start3 = addMonths(retire, -3);
    const period3mDays = dayDiff(start3, retire);

    const wage3m = Math.max(0, Number(inp.last3mWageTotal) || 0);
    const annualBonus = Math.max(0, Number(inp.annualBonus) || 0);
    const annualLeavePay = Math.max(0, Number(inp.annualLeaveAllowance) || 0);

    // 연간 상여금·연차수당은 1년 지급액의 3/12을 3개월 임금총액에 가산
    const bonus3m = annualBonus * 3 / 12;
    const leave3m = annualLeavePay * 3 / 12;
    const total3m = wage3m + bonus3m + leave3m;

    const avgDailyRaw = total3m / period3mDays;

    // 1일 통상임금: 월 통상임금(미입력 시 3개월 급여의 월평균) ÷ 209 × 8
    const ordinaryMonthlyRaw = Number(inp.monthlyOrdinaryWage) > 0
      ? Number(inp.monthlyOrdinaryWage)
      : wage3m / 3;
    const ordinaryDailyRaw = ordinaryMonthlyRaw / STANDARD_MONTHLY_HOURS * DAILY_HOURS;

    // 근로기준법 제2조 제2항: 평균임금이 통상임금보다 적으면 통상임금을 평균임금으로 본다
    const useOrdinary = ordinaryDailyRaw > avgDailyRaw;
    const appliedDailyRaw = useOrdinary ? ordinaryDailyRaw : avgDailyRaw;

    const eligible = daysEmployed >= 365; // 계속근로 1년 이상
    const severance = eligible ? Math.round(appliedDailyRaw * 30 * daysEmployed / 365) : 0;

    return {
      daysEmployed: daysEmployed,
      period3mStart: ymdToString(start3),
      period3mDays: period3mDays,
      wage3m: wage3m,
      bonus3m: Math.round(bonus3m),
      leave3m: Math.round(leave3m),
      total3m: Math.round(total3m),
      avgDailyWage: Math.round(avgDailyRaw * 100) / 100,
      avgDailyWageRounded: Math.round(avgDailyRaw),
      ordinaryMonthlyWage: Math.round(ordinaryMonthlyRaw),
      ordinaryDailyWage: Math.round(ordinaryDailyRaw * 100) / 100,
      ordinaryDailyWageRounded: Math.round(ordinaryDailyRaw),
      appliedDailyWage: Math.round(appliedDailyRaw * 100) / 100,
      appliedDailyWageRounded: Math.round(appliedDailyRaw),
      basis: useOrdinary ? 'ordinary' : 'average',
      eligible: eligible,
      severance: severance
    };
  }

  /* ---------- 4. 통상임금·주휴수당 ---------- */
  function calcOrdinaryWage(inp) {
    inp = inp || {};
    const minHourly = CONST.minimumWage.hourly;
    const mode = inp.mode === 'hourly' ? 'hourly' : 'monthly';

    if (mode === 'monthly') {
      const base = Math.max(0, Number(inp.baseSalary) || 0);
      const fixed = Math.max(0, Number(inp.fixedAllowances) || 0);
      const hours = Number(inp.monthlyHours) > 0 ? Number(inp.monthlyHours) : STANDARD_MONTHLY_HOURS;
      const monthlyOrdinary = base + fixed;
      const hourlyRaw = monthlyOrdinary / hours;
      const dailyRaw = hourlyRaw * DAILY_HOURS;
      const holidayHours = DAILY_HOURS; // 주 40시간제 주휴일 8시간
      const holidayPayRaw = hourlyRaw * holidayHours;
      const minMonthly = minHourly * hours;
      const ok = hourlyRaw >= minHourly;
      return {
        mode: 'monthly',
        baseSalary: base,
        fixedAllowances: fixed,
        monthlyHours: hours,
        monthlyOrdinaryWage: monthlyOrdinary,
        hourlyWage: Math.round(hourlyRaw * 100) / 100,
        hourlyWageRaw: hourlyRaw,
        dailyOrdinaryWage: Math.round(dailyRaw * 100) / 100,
        dailyOrdinaryRaw: dailyRaw,
        weeklyHolidayHours: holidayHours,
        weeklyHolidayPay: Math.round(holidayPayRaw),
        weeklyHolidayPayRaw: holidayPayRaw,
        weeklyWorkHours: 40,
        monthlyConvertedHours: hours,
        monthlyTotal: monthlyOrdinary,
        minWageOk: ok,
        minHourly: minHourly,
        minMonthly: Math.round(minMonthly),
        shortageMonthly: ok ? 0 : Math.max(0, Math.round(minMonthly - monthlyOrdinary))
      };
    }

    const wage = Math.max(0, Number(inp.hourlyWage) || 0);
    const weekly = Math.max(0, Number(inp.weeklyHours) || 0);
    // 주휴: 주 소정근로 15시간 이상일 때, 40시간 이상은 8시간, 미만은 주 근로시간 ÷ 5
    const holidayHours = weekly >= 15 ? Math.min(8, weekly / 5) : 0;
    const holidayPayRaw = wage * holidayHours;
    const monthlyConvertedHours = Math.round((weekly + holidayHours) * 365 / 7 / 12);
    const monthlyTotal = Math.round(wage * monthlyConvertedHours);
    const ok = wage >= minHourly;
    const shortage = ok ? 0 : Math.max(0, Math.round((minHourly - wage) * monthlyConvertedHours));

    return {
      mode: 'hourly',
      hourlyWage: wage,
      hourlyWageRaw: wage,
      weeklyHours: weekly,
      weeklyHolidayHours: holidayHours,
      weeklyHolidayPay: Math.round(holidayPayRaw),
      weeklyHolidayPayRaw: holidayPayRaw,
      dailyOrdinaryWage: Math.round(wage * DAILY_HOURS * 100) / 100,
      dailyOrdinaryRaw: wage * DAILY_HOURS,
      weeklyTotal: Math.round(wage * (weekly + holidayHours)),
      monthlyConvertedHours: monthlyConvertedHours,
      monthlyTotal: monthlyTotal,
      minWageOk: ok,
      minHourly: minHourly,
      minMonthly: Math.round(minHourly * monthlyConvertedHours),
      shortageMonthly: shortage
    };
  }

  /* ================================================================
     5. 2027 연봉·월급 실수령액 (4대보험 + 근로소득세 근사)
     ================================================================ */
  function floor10(n) { return Math.floor((Number(n) || 0) / 10) * 10; }

  // 종합소득 기본세율 (소득세법 제55조 제1항) — 누진공제 방식
  function basicRateTax(taxBase) {
    const t = Math.max(0, Number(taxBase) || 0);
    if (t <= 0) return 0;
    const brackets = CONST.incomeTaxBrackets;
    let b = brackets[brackets.length - 1];
    for (let i = 0; i < brackets.length; i++) {
      if (t <= brackets[i].limit) { b = brackets[i]; break; }
    }
    return Math.max(0, t * b.rate - b.deduction);
  }

  // 근로소득공제 (소득세법 제47조)
  function workingIncomeDeduction(grossAnnual) {
    const g = Math.max(0, Number(grossAnnual) || 0);
    let d;
    if (g <= 5000000) d = g * 0.7;
    else if (g <= 15000000) d = 3500000 + (g - 5000000) * 0.4;
    else if (g <= 45000000) d = 7500000 + (g - 15000000) * 0.15;
    else if (g <= 100000000) d = 12000000 + (g - 45000000) * 0.05;
    else d = 14750000 + (g - 100000000) * 0.02;
    return Math.max(0, Math.min(d, CONST.salaryNet.workingIncomeDeductionCap, g));
  }

  // 근로소득세액공제 한도 (소득세법 제59조 제2항)
  function earnedTaxCreditLimit(g) {
    if (g <= 33000000) return 740000;
    if (g <= 70000000) return Math.max(660000, 740000 - (g - 33000000) * 0.008);
    if (g <= 120000000) return Math.max(500000, 660000 - (g - 70000000) * 0.5);
    return Math.max(200000, 500000 - (g - 120000000) * 0.5);
  }

  function calcSalaryNet(inp) {
    inp = inp || {};
    const cfg = CONST.salaryNet;
    const mode = inp.mode === 'annual' ? 'annual' : 'monthly';
    const amount = Math.max(0, Number(inp.amount) || 0);
    const grossMonthly = mode === 'annual' ? Math.round(amount / 12) : Math.round(amount);
    if (grossMonthly <= 0) return { error: 'NO_AMOUNT' };

    const dependents = Math.min(10, Math.max(1, Math.floor(Number(inp.dependents) || 1)));
    const mealInput = Math.max(0, Number(inp.nonTaxableMeal) || 0);
    const meal = Math.min(mealInput, cfg.nonTaxableMealLimit, grossMonthly);
    const taxableMonthly = Math.max(0, grossMonthly - meal);
    const g = taxableMonthly * 12;

    if (taxableMonthly <= 0) {
      return {
        mode: mode, amount: amount, grossMonthly: grossMonthly, annualGross: grossMonthly * 12,
        mealInput: mealInput, nonTaxableMeal: meal, mealCapped: mealInput > cfg.nonTaxableMealLimit,
        taxableMonthly: 0, taxableAnnual: 0, dependents: dependents,
        pensionBase: 0, pension: 0, health: 0, longTermCare: 0, employment: 0, insuranceTotal: 0,
        workingDeduction: 0, basicDeduction: 0, pensionDeduction: 0, simplifiedDeduction: 0, taxBase: 0,
        computedTax: 0, taxCredit: 0, annualIncomeTax: 0, incomeTax: 0, localIncomeTax: 0, taxTotal: 0,
        totalDeduction: 0, netMonthly: grossMonthly, netAnnual: grossMonthly * 12,
        deductionRate: 0, netRatio: 1
      };
    }

    // 국민연금: 기준소득월액 상한(659만원) 적용, 10원 미만 절사
    const pensionBase = Math.min(Math.max(taxableMonthly, 0), cfg.pensionIncomeCeiling);
    const pension = floor10(pensionBase * cfg.pensionEmployee);
    const health = floor10(taxableMonthly * cfg.healthEmployee);
    const longTermCare = floor10(health * cfg.longTermCareOfHealth);
    const employment = floor10(taxableMonthly * cfg.employmentEmployee);
    const insuranceTotal = pension + health + longTermCare + employment;

    // 근로소득세 (간이세액표 산식 단순화 근사)
    const workingDeduction = workingIncomeDeduction(g);
    const basicDeduction = cfg.basicDeductionPerPerson * dependents;
    const pensionDeduction = pension * 12;
    let simplified = cfg.simplifiedDeduction.base;
    if (dependents >= 3) {
      simplified += g * cfg.simplifiedDeduction.family3GrossRate;
      if (g <= cfg.simplifiedDeduction.lowIncomeLine) {
        simplified += (dependents - 3) * cfg.simplifiedDeduction.extraFamilyLowIncome;
      }
    }
    const taxBase = Math.max(0, g - workingDeduction - basicDeduction - pensionDeduction - simplified);
    const computedTax = basicRateTax(taxBase);
    const creditRaw = computedTax <= 0 ? 0 : (computedTax <= 1300000 ? computedTax * 0.55 : 715000 + (computedTax - 1300000) * 0.3);
    const taxCredit = Math.min(creditRaw, earnedTaxCreditLimit(g));
    const annualIncomeTax = Math.max(0, computedTax - taxCredit);
    const incomeTax = floor10(annualIncomeTax / 12);
    const localIncomeTax = floor10(incomeTax * cfg.localIncomeTaxRate);
    const taxTotal = incomeTax + localIncomeTax;
    const totalDeduction = insuranceTotal + taxTotal;
    const netMonthly = grossMonthly - totalDeduction;

    return {
      mode: mode, amount: amount,
      grossMonthly: grossMonthly, annualGross: grossMonthly * 12,
      mealInput: mealInput, nonTaxableMeal: meal, mealCapped: mealInput > cfg.nonTaxableMealLimit,
      taxableMonthly: taxableMonthly, taxableAnnual: g, dependents: dependents,
      pensionBase: pensionBase, pension: pension, health: health, longTermCare: longTermCare,
      employment: employment, insuranceTotal: insuranceTotal,
      workingDeduction: Math.round(workingDeduction), basicDeduction: basicDeduction,
      pensionDeduction: pensionDeduction, simplifiedDeduction: Math.round(simplified), taxBase: Math.round(taxBase),
      computedTax: Math.round(computedTax), taxCredit: Math.round(taxCredit), annualIncomeTax: Math.round(annualIncomeTax),
      incomeTax: incomeTax, localIncomeTax: localIncomeTax, taxTotal: taxTotal,
      totalDeduction: totalDeduction, netMonthly: netMonthly, netAnnual: netMonthly * 12,
      deductionRate: grossMonthly > 0 ? totalDeduction / grossMonthly : 0,
      netRatio: grossMonthly > 0 ? netMonthly / grossMonthly : 0
    };
  }

  /* ================================================================
     6. 2027 육아휴직 급여 (고용보험법 시행령 제95조·제95조의3)
     ================================================================ */
  function parentalLeaveMonth(wage, month, mode) {
    const cfg = CONST.parentalLeave;
    let rate, cap, label;
    if (mode === 'sixplus' && month <= 6) {
      rate = 1.0; cap = cfg.sixPlusCaps[month - 1]; label = '6+6 특례';
    } else if (month <= 3) {
      rate = cfg.normal.first3.rate; cap = cfg.normal.first3.cap; label = '1~3개월';
    } else if (month <= 6) {
      rate = cfg.normal.next3.rate; cap = cfg.normal.next3.cap; label = '4~6개월';
    } else {
      rate = cfg.normal.rest.rate; cap = cfg.normal.rest.cap; label = '7개월~';
    }
    const raw = Math.round(wage * rate);
    let paid = Math.min(raw, cap);
    if (paid < cfg.floorMonthly) paid = cfg.floorMonthly;
    return { month: month, rate: rate, cap: cap, raw: raw, paid: paid, label: label, isSixPlus: mode === 'sixplus' && month <= 6 };
  }

  function calcParentalLeave(inp) {
    inp = inp || {};
    const cfg = CONST.parentalLeave;
    const wage = Math.max(0, Number(inp.monthlyWage) || 0);
    const months = Math.min(cfg.maxMonths, Math.max(1, Math.floor(Number(inp.months) || cfg.defaultMonths)));
    const mode = inp.mode === 'sixplus' ? 'sixplus' : 'normal';
    const schedule = [];
    let total = 0;
    if (wage > 0) {
      for (let m = 1; m <= months; m++) {
        const row = parentalLeaveMonth(wage, m, mode);
        schedule.push(row);
        total += row.paid;
      }
    }
    const firstMonth = schedule.length ? schedule[0].paid : 0;
    const lastMonth = schedule.length ? schedule[schedule.length - 1].paid : 0;
    return {
      mode: mode, monthlyWage: wage, months: months, schedule: schedule,
      total: total, monthlyAverage: schedule.length ? Math.round(total / schedule.length) : 0,
      firstMonth: firstMonth, lastMonth: lastMonth,
      eligible: wage > 0, sixPlusApplied: mode === 'sixplus',
      floorApplied: schedule.some(function (r) { return r.raw < cfg.floorMonthly; }),
      capApplied: schedule.some(function (r) { return r.raw > r.cap; })
    };
  }

  /* ================================================================
     7. 2027 퇴직소득세·실수령액 (소득세법 제48조·제55조 제2항)
     ================================================================ */
  // 근속연수: 입사일~퇴직일, 1년 미만 기간이 있으면 1년으로 봄 (제48조 제1항)
  function serviceYearsFromDates(hireDate, retireDate) {
    const hire = parseYMD(hireDate);
    const retire = parseYMD(retireDate);
    if (!hire || !retire) return null;
    const days = dayDiff(hire, retire);
    if (days <= 0) return { error: 'RETIRE_BEFORE_HIRE' };
    let months = (retire.y - hire.y) * 12 + (retire.m - hire.m);
    if (retire.d < hire.d) months -= 1;
    if (months < 0) months = 0;
    let years = Math.ceil(months / 12);
    if (years < 1) years = 1;
    return { years: years, months: months, days: days };
  }

  function calcSeveranceTax(inp) {
    inp = inp || {};
    const cfg = CONST.severanceTax;
    const pay = Math.max(0, Number(inp.severancePay) || 0);
    let years, yearSource;
    const hasDates = inp.hireDate && inp.retireDate;
    if (hasDates) {
      const r = serviceYearsFromDates(inp.hireDate, inp.retireDate);
      if (!r) return { error: 'INVALID_DATE' };
      if (r.error) return r;
      years = r.years; yearSource = 'dates';
    } else if (inp.years !== undefined && inp.years !== null && inp.years !== '' && isFinite(Number(inp.years)) && Number(inp.years) > 0) {
      years = Math.max(1, Number(inp.years)); yearSource = 'years';
    } else {
      return { error: 'NO_YEARS' };
    }
    if (pay <= 0) return { error: 'NO_PAY' };

    // ① 근속연수공제 (퇴직소득금액에 미달하면 그 금액, 제48조 제2항)
    let serviceDeduction = 0;
    for (let i = 0; i < cfg.serviceTiers.length; i++) {
      const t = cfg.serviceTiers[i];
      if (years <= t.upToYears) { serviceDeduction = t.base + t.perYear * (years - t.fromYears); break; }
    }
    serviceDeduction = Math.max(0, Math.min(serviceDeduction, pay));
    const afterService = Math.max(0, pay - serviceDeduction);

    // ② 환산급여 = (퇴직소득금액 - 근속연수공제) ÷ 근속연수 × 12
    const convertedSalary = afterService / years * 12;

    // ③ 환산급여공제
    let convertedDeduction = 0;
    for (let i = 0; i < cfg.convertedTiers.length; i++) {
      const t = cfg.convertedTiers[i];
      if (convertedSalary <= t.upTo) { convertedDeduction = t.base + (convertedSalary - t.from) * t.rate; break; }
    }
    convertedDeduction = Math.max(0, Math.min(convertedDeduction, convertedSalary));

    // ④ 과세표준 → ⑤ 환산산출세액(기본세율) → ⑥ ÷12 × 근속연수
    const taxBase = Math.max(0, convertedSalary - convertedDeduction);
    const convertedTax = basicRateTax(taxBase);
    const incomeTax = Math.round(convertedTax / 12 * years);
    const localIncomeTax = Math.round(incomeTax * cfg.localIncomeTaxRate);
    const totalTax = incomeTax + localIncomeTax;
    const netPay = pay - totalTax;

    return {
      severancePay: pay, years: years, yearSource: yearSource,
      serviceDeduction: Math.round(serviceDeduction),
      afterServiceDeduction: Math.round(afterService),
      convertedSalary: Math.round(convertedSalary),
      convertedDeduction: Math.round(convertedDeduction),
      taxBase: Math.round(taxBase),
      convertedTax: Math.round(convertedTax),
      incomeTax: incomeTax, localIncomeTax: localIncomeTax, totalTax: totalTax,
      netPay: netPay, effectiveRate: pay > 0 ? totalTax / pay : 0,
      withinDeduction: afterService <= 0
    };
  }

  /* ---------- 숫자 서식 ---------- */
  function formatInt(n) {
    const num = Math.round(Number(n) || 0);
    const neg = num < 0;
    const s = String(Math.abs(num)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return (neg ? '-' : '') + s;
  }
  function formatWon(n) { return formatInt(n) + '원'; }
  function formatWon2(n) {
    const v = Number(n) || 0;
    const rounded = Math.round(v * 100) / 100;
    if (Math.abs(rounded - Math.round(rounded)) < 1e-9) return formatInt(rounded) + '원';
    return formatInt(Math.floor(rounded)) + '.' + pad2(Math.round((rounded - Math.floor(rounded)) * 100)) + '원';
  }

  return {
    CONST: CONST,
    parseYMD: parseYMD,
    dayDiff: dayDiff,
    addMonths: addMonths,
    payoutDays: payoutDays,
    calcUnemployment: calcUnemployment,
    calcAnnualLeave: calcAnnualLeave,
    calcSeverance: calcSeverance,
    calcOrdinaryWage: calcOrdinaryWage,
    calcSalaryNet: calcSalaryNet,
    calcParentalLeave: calcParentalLeave,
    calcSeveranceTax: calcSeveranceTax,
    serviceYearsFromDates: serviceYearsFromDates,
    basicRateTax: basicRateTax,
    workingIncomeDeduction: workingIncomeDeduction,
    formatInt: formatInt,
    formatWon: formatWon,
    formatWon2: formatWon2
  };
});

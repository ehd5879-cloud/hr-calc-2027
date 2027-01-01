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
    formatInt: formatInt,
    formatWon: formatWon,
    formatWon2: formatWon2
  };
});

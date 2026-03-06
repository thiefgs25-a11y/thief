import { isPublicHoliday } from './holidays_kr.mjs';

const ROUTE_CONFIG = {
    '1004번': { startRow: 0, rotationRange: [4, 14], isRotating: true },
    '2000번': { startRow: 25, rotationRange: null, isRotating: true },
    '3002번': { startRow: 32, rotationRange: [18, 27], isRotating: true },
    '3005번': { startRow: 51, rotationRange: [31, 37], isRotating: true },
    '109번': { startRow: 68, rotationRange: [41, 42], isRotating: true }
};

/**
 * 특정 날짜의 순번 계산 (시트 순환)
 */
export function getRotationForDate(baseRotation, dateStr, referenceDateStr, shiftRules = { weekday: 1, saturday: 1, sunday: 1 }) {
    const targetDate = new Date(dateStr);
    const refDate = new Date(referenceDateStr);

    let current = new Date(refDate);
    current.setHours(12, 0, 0, 0);
    const end = new Date(targetDate);
    end.setHours(12, 0, 0, 0);

    let totalShift = 0;

    if (current > end) return baseRotation;

    while (current < end) {
        current.setDate(current.getDate() + 1);
        const dayOfWeek = current.getDay();
        const dateKey = current.toISOString().split('T')[0];
        const isHoliday = isPublicHoliday(dateKey);

        if (dayOfWeek === 0 || isHoliday) {
            totalShift += (shiftRules.sunday ?? 1);
        } else if (dayOfWeek === 6) {
            totalShift += (shiftRules.saturday ?? 1);
        } else {
            totalShift += (shiftRules.weekday ?? 1);
        }
    }

    const len = baseRotation.length;
    if (len === 0) return [];

    const shift = totalShift % len;
    const rotated = [];
    for (let i = 0; i < len; i++) {
        rotated.push(baseRotation[(i + shift) % len]);
    }
    return rotated;
}

/**
 * 월배차 시트 파싱
 */
export function parseMonthlyStatus(monthlyRows, day, routeName) {
    const config = ROUTE_CONFIG[routeName];
    if (!config) return [];

    const drivers = [];
    const colIndex = day + 1;

    const startIdx = config.startRow;
    let endIdx = monthlyRows.length;

    const nextRoutes = Object.values(ROUTE_CONFIG).map(c => c.startRow).filter(r => r > startIdx).sort((a, b) => a - b);
    if (nextRoutes.length > 0) endIdx = nextRoutes[0];

    for (let i = startIdx; i < endIdx; i++) {
        const row = monthlyRows[i];
        if (!row) continue;

        const carNum = (row[0] || '').trim();
        const driverName = (row[1] || '').trim();

        if (!driverName || driverName === '성명' || driverName.includes('번')) continue;

        const status = (row[colIndex] || '').trim();
        const isFirstDriver = carNum !== '' && !isNaN(carNum);

        let shift = '';
        if (['1', '0', '9', '오전'].includes(status)) shift = '오전';
        else if (['2', '3', '심', '오후'].includes(status)) shift = '오후';
        else if (['휴', '결', '공가', '교육'].includes(status)) shift = '휴무';
        else if (status === '' || status === undefined) {
            shift = isFirstDriver ? '오전' : '오후';
        }

        drivers.push({
            name: driverName,
            car: isFirstDriver ? carNum : (monthlyRows[i - 1] ? (monthlyRows[i - 1][0] || '') : ''),
            shift,
            status: status || '정상'
        });
    }
    return drivers;
}

/**
 * 단일 노선 배차 생성
 */
export function generateDispatchForRoute(dateStr, monthlyRows, routeName, settings) {
    const config = ROUTE_CONFIG[routeName];
    if (!config) return [];

    const date = new Date(dateStr);
    const day = date.getDate();
    const dayOfWeek = date.getDay();

    const { referenceDate, baseRotation, offDayRules } = settings;

    const allDrivers = parseMonthlyStatus(monthlyRows, day, routeName);

    let currentRotation;
    if (config.isRotating) {
        currentRotation = getRotationForDate(baseRotation, dateStr, referenceDate, settings.shiftRules);
    } else {
        currentRotation = baseRotation;
    }

    let dayType = 'weekday';
    const holiday = isPublicHoliday(dateStr);

    if (dayOfWeek === 0 || holiday) {
        dayType = 'sunday';
    } else if (dayOfWeek === 6) {
        dayType = 'saturday';
    }

    const offRanks = offDayRules[dayType] || [];

    const result = [];
    currentRotation.forEach((car, index) => {
        if (car === '금진' || car === '') return;

        const rank = index + 1;
        const isOff = offRanks.includes(rank);

        const amDriver = allDrivers.find(d => d.car === car && d.shift === '오전');
        const pmDriver = allDrivers.find(d => d.car === car && d.shift === '오후');

        if (isOff) return;

        result.push({
            id: `am-${car}-${index}-${routeName}`,
            route: routeName,
            order: rank,
            car,
            driver: (amDriver && amDriver.shift !== '휴무') ? amDriver.name : '배차 전',
            time: '05:00 ~ 14:00',
            type: '오전',
            status: (amDriver && amDriver.shift !== '휴무') ? '배차 완료' : '공석'
        });

        result.push({
            id: `pm-${car}-${index}-${routeName}`,
            route: routeName,
            order: rank,
            car,
            driver: (pmDriver && pmDriver.shift !== '휴무') ? pmDriver.name : '배차 전',
            time: '14:00 ~ 23:00',
            type: '오후',
            status: (pmDriver && pmDriver.shift !== '휴무') ? '배차 완료' : '공석'
        });
    });

    const spareDrivers = getSpareDrivers(monthlyRows, day, settings.reserveDrivers || { baseList: [], rotationRules: { offDays: {} } }, dateStr);
    return matchSparesToVacancies(result, spareDrivers, day);
}

/**
 * 비전속 기사 정보 및 히스토리 추출
 */
export function getSpareDrivers(monthlyRows, targetDay, reserveSettings = { baseList: [], rotationRules: { offDays: {} } }, dateStrFull = null) {
    const spares = [];
    const SPARE0_START_ROW = 76;
    const SPARE_END_ROW = 95;

    for (let i = SPARE0_START_ROW; i < SPARE_END_ROW; i++) {
        const row = monthlyRows[i];
        if (!row || !row[1]) continue;

        const name = row[1].trim();
        const history = [];
        let consecutiveWorkDays = 0;
        let lastShift = null;
        let turnCounts = { turn1: 0, turn3: 0 };
        let totalWorkDaysInMonth = 0;

        for (let d = 1; d <= 31; d++) {
            const dayIdx = targetDay - d;
            if (dayIdx < 1) break;

            const status = (row[dayIdx + 1] || '').trim();
            history.push(status);

            if (d === 1) lastShift = status;

            if (['휴', '결', '공가', '교육'].includes(status) || status === '') {
                // Skip counting consecutive work days once broken
            } else {
                if (history.length === consecutiveWorkDays + 1) {
                    consecutiveWorkDays++;
                }
                totalWorkDaysInMonth++; // 이전 근무일수 누적
            }

            if (status === '0') turnCounts.turn1++;
            if (status === '3') turnCounts.turn3++;
        }

        const todayStatus = (row[targetDay + 1] || '').trim();
        let todayShift = null;
        if (['1', '0', '9', '오전'].includes(todayStatus)) todayShift = '오전';
        else if (['2', '3', '심', '오후'].includes(todayStatus)) todayShift = '오후';

        const dayNames = ['일', '월', '화', '수', '목', '금', '토'];
        // dateStrFull이 있으면 정확한 날짜 사용, 없으면 targetDay로 추정
        const dateObj = dateStrFull ? new Date(dateStrFull) : new Date();
        if (!dateStrFull) dateObj.setDate(targetDay);
        const actualDayName = dayNames[dateObj.getDay()];
        const dateStr = dateStrFull || dateObj.toISOString().split('T')[0];

        const offDays = reserveSettings.rotationRules?.offDays?.[name] || [];
        const isOffByWeekly = offDays.includes(actualDayName);

        // 특정 날짜 휴무(결근계) 체크
        const specificOffDates = reserveSettings.rotationRules?.specificOffDates?.[name] || [];
        const isOffByDate = specificOffDates.includes(dateStr);

        const isOffByRotation = isOffByWeekly || isOffByDate;

        spares.push({
            name,
            lastShift,
            todayShift,
            consecutiveWorkDays,
            totalWorkDaysInMonth,
            turnCounts,
            isOffByRotation,
            isAvailable: !['휴', '결', '공가', '교육'].includes(todayStatus) && !isOffByRotation
        });
    }
    return spares.reverse();
}

/**
 * 전속기사 공석 채우기 로직 (Smart Match)
 */
export function matchSparesToVacancies(dispatches, spares, targetDay) {
    const updatedDispatches = [...dispatches];
    const vacancies = updatedDispatches.filter(d => d.driver === '배차 전' || d.driver === '');

    vacancies.forEach(vacancy => {
        const candidates = spares.filter(s => {
            if (!s.isAvailable) return false;
            if (s.todayShift && s.todayShift !== vacancy.type) return false;
            if (vacancy.type === '오전') {
                if (['2', '3', '심', '오후'].includes(s.lastShift)) return false;
            }
            if (s.consecutiveWorkDays >= 6) return false;
            return true;
        });

        if (candidates.length > 0) {
            candidates.sort((a, b) => {
                if (a.todayShift === vacancy.type && b.todayShift !== vacancy.type) return -1;
                if (a.todayShift !== vacancy.type && b.todayShift === vacancy.type) return 1;
                return a.totalWorkDaysInMonth - b.totalWorkDaysInMonth;
            });

            const chosen = candidates[0];
            vacancy.driver = chosen.name;
            vacancy.status = '자동 배정(비전속)';
            chosen.isAvailable = false;
        }
    });

    return updatedDispatches;
}

/**
 * 전체 노선 배차 생성 (지능형 엔진 포함)
 */
export function generateAllDispatches(dateStr, monthlyRows, allSettings) {
    let allResults = [];
    const date = new Date(dateStr);
    const day = date.getDate();

    Object.keys(ROUTE_CONFIG).forEach(routeName => {
        const settings = allSettings[routeName];
        if (!settings) return;
        const routeResult = generateDispatchForRoute(dateStr, monthlyRows, routeName, settings);
        allResults = [...allResults, ...routeResult];
    });

    const reserveSettings = allSettings.reserveDrivers || { baseList: [], rotationRules: { offDays: {} } };
    const spareDrivers = getSpareDrivers(monthlyRows, day, reserveSettings, dateStr);

    allResults = matchSparesToVacancies(allResults, spareDrivers, day);

    return allResults;
}

/**
 * 배차 요약 정보 계산
 */
export function getDispatchSummary(allDispatches) {
    const summary = {
        '1004번': 0, '3002번': 0, '3005번': 0, '109번': 0, '2000번': 0, total: 0
    };

    const carGroups = new Set();
    allDispatches.forEach(item => {
        if (item.driver && item.driver !== '배차 전' && item.driver !== '공석') {
            const key = `${item.route}-${item.car}`;
            if (!carGroups.has(key)) {
                summary[item.route] = (summary[item.route] || 0) + 1;
                carGroups.add(key);
            }
        }
    });

    summary.total = Object.keys(ROUTE_CONFIG).reduce((acc, route) => acc + (summary[route] || 0), 0);
    return summary;
}

/**
 * 한 달 전체 예비기사 배차 시뮬레이션
 */
export function simulateReserveMonth(year, month, monthlyRows, allSettings) {
    const lastDay = new Date(year, month, 0).getDate();
    const reserveSettings = allSettings.reserveDrivers || { baseList: [], rotationRules: { offDays: {}, specificOffDates: {} } };
    const reserveNames = reserveSettings.baseList || [];

    // 시뮬레이션용 가상 상태 초기화
    let simulatedSpares = reserveNames.map(name => ({
        name,
        lastShift: null,
        consecutiveWorkDays: 0,
        totalWorkDaysInMonth: 0,
        history: [] // [ { day: 1, shift: '오전' }, ... ]
    }));

    const dailyResults = [];

    for (let day = 1; day <= lastDay; day++) {
        const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        const dayOfWeek = new Date(dateStr).getDay();
        const dayNames = ['일', '월', '화', '수', '목', '금', '토'];
        const actualDayName = dayNames[dayOfWeek];

        // 1. 해당 일의 모든 노선 공석(Vacancies) 파악
        let dailyVacancies = [];
        Object.keys(ROUTE_CONFIG).forEach(routeName => {
            const settings = allSettings[routeName];
            if (!settings) return;

            // generateDispatchForRoute의 내부 로직 중 공석 파악 부분만 수행
            const { referenceDate, baseRotation, offDayRules } = settings;
            const currentRotation = ROUTE_CONFIG[routeName].isRotating
                ? getRotationForDate(baseRotation, dateStr, referenceDate, settings.shiftRules)
                : baseRotation;

            let dayType = 'weekday';
            if (dayOfWeek === 0 || isPublicHoliday(dateStr)) dayType = 'sunday';
            else if (dayOfWeek === 6) dayType = 'saturday';

            const offRanks = offDayRules[dayType] || [];
            const allDrivers = parseMonthlyStatus(monthlyRows, day, routeName);

            currentRotation.forEach((car, index) => {
                if (car === '금진' || car === '') return;
                const rank = index + 1;
                if (offRanks.includes(rank)) return;

                const amDriver = allDrivers.find(d => d.car === car && d.shift === '오전');
                const pmDriver = allDrivers.find(d => d.car === car && d.shift === '오후');

                if (!amDriver || amDriver.shift === '휴무') {
                    dailyVacancies.push({ route: routeName, car, type: '오전', id: `am-${car}-${day}` });
                }
                if (!pmDriver || pmDriver.shift === '휴무') {
                    dailyVacancies.push({ route: routeName, car, type: '오후', id: `pm-${car}-${day}` });
                }
            });
        });

        // 2. 해당 일의 예비기사 가용성 판단 (시뮬레이션 상태 기준)
        // SPARE0_START_ROW는 사용되지 않음 (monthlyRows.find로 이름 검색)
        const currentSpares = simulatedSpares.map(s => {
            const row = monthlyRows.find(r => r && r[1]?.trim() === s.name);
            const sheetStatus = row ? (row[day + 1] || '').trim() : '';

            let todayShift = null;
            if (['1', '0', '9', '오전'].includes(sheetStatus)) todayShift = '오전';
            else if (['2', '3', '심', '오후'].includes(sheetStatus)) todayShift = '오후';

            const offDays = reserveSettings.rotationRules?.offDays?.[s.name] || [];
            const specificOffDates = reserveSettings.rotationRules?.specificOffDates?.[s.name] || [];
            const isOffByRotation = offDays.includes(actualDayName) || specificOffDates.includes(dateStr);

            return {
                ...s,
                todayShift,
                isOffByRotation,
                isAvailable: !['휴', '결', '공가', '교육'].includes(sheetStatus) && !isOffByRotation
            };
        });

        // 3. 매칭 수행
        const assignments = [];
        dailyVacancies.forEach(vacancy => {
            const candidates = currentSpares.filter(s => {
                if (!s.isAvailable) return false;
                if (s.todayShift && s.todayShift !== vacancy.type) return false;
                if (vacancy.type === '오전' && ['2', '3', '심', '오후', '오후(S)'].includes(s.lastShift)) return false;
                if (s.consecutiveWorkDays >= 6) return false;
                return true;
            });

            if (candidates.length > 0) {
                candidates.sort((a, b) => {
                    if (a.todayShift === vacancy.type && b.todayShift !== vacancy.type) return -1;
                    if (a.todayShift !== vacancy.type && b.todayShift === vacancy.type) return 1;
                    return a.totalWorkDaysInMonth - b.totalWorkDaysInMonth;
                });

                const chosen = candidates[0];
                assignments.push({ driver: chosen.name, ...vacancy });

                // 가상 상태 업데이트 (당일 내 중복 배정 방지)
                chosen.isAvailable = false;
                chosen.lastShift = vacancy.type;
                chosen.workedToday = true;
            }
        });

        // 4. 익일 시뮬레이션을 위한 상태 전이
        simulatedSpares.forEach(s => {
            const todayAssign = assignments.find(a => a.driver === s.name);
            if (todayAssign) {
                s.lastShift = todayAssign.type;
                s.consecutiveWorkDays++;
                s.totalWorkDaysInMonth++;
                s.history.push(todayAssign.type);
            } else {
                s.lastShift = null; // 휴무인 경우 lastShift 초기화 (다음날 오전 가능)
                s.consecutiveWorkDays = 0;
                s.history.push('휴무');
            }
        });

        dailyResults.push({
            day,
            vacancyCount: dailyVacancies.length,
            assignedCount: assignments.length,
            remaining: currentSpares.length - assignments.length,
            assignments
        });
    }

    return {
        drivers: simulatedSpares,
        dailyResults
    };
}

export { ROUTE_CONFIG };

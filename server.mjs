import express from 'express';
import cors from 'cors';
import { google } from 'googleapis';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { generateDispatchForRoute, generateAllDispatches, simulateReserveMonth, ROUTE_CONFIG } from './dispatch_logic.mjs';
import { isPublicHoliday } from './holidays_kr.mjs';
import { saveMonthlySchedule, loadMonthlySchedule, listAvailableMonths } from './schedule_manager.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(cors());
app.use(express.json());

const SPREADSHEET_ID = '1EMAYwmBFezd0EwWaKbJ0L2DuMn2zUQKFTGMWXdXt2p0';
const CREDENTIALS_PATH = path.join(__dirname, 'credentials.json');
const SETTINGS_PATH = path.join(__dirname, 'rotation_settings.json');
const TIMETABLES_PATH = path.join(__dirname, 'timetables.json');

const auth = new google.auth.GoogleAuth({
  keyFile: CREDENTIALS_PATH,
  scopes: ['https://www.googleapis.com/auth/spreadsheets'],
});

// --- Helper for Settings ---
const getSettings = () => {
  return JSON.parse(fs.readFileSync(SETTINGS_PATH, 'utf8'));
};

const saveSettings = (allSettings) => {
  fs.writeFileSync(SETTINGS_PATH, JSON.stringify(allSettings, null, 2));
};

// --- API Endpoints ---

app.get('/api/stats', async (req, res) => {
  try {
    const client = await auth.getClient();
    const sheets = google.sheets({ version: 'v4', auth: client });
    const response = await sheets.spreadsheets.values.get({
      spreadsheetId: SPREADSHEET_ID,
      range: "'일일배차표(김해)'!A1:Z60",
    });
    const rows = response.data.values || [];
    res.json({
      totalRoutes: 5,
      operatingDrivers: rows.filter(r => r[3] && r[3] !== '성명' && r[3].trim() !== '').length,
      offToday: 15,
      unassignedVehicles: 2,
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/dispatch', async (req, res) => {
  try {
    const client = await auth.getClient();
    const sheets = google.sheets({ version: 'v4', auth: client });
    const response = await sheets.spreadsheets.values.get({
      spreadsheetId: SPREADSHEET_ID,
      range: "'일일배차표(김해)'!A1:Z60",
    });
    const rows = response.data.values || [];
    const dispatchList = rows
      .filter(row => row[2] && row[2].length >= 4 && !isNaN(row[2]))
      .map((row, index) => ({
        id: index,
        route: row[0] || '1004번',
        car: row[2],
        driver: row[3] || '배차 전',
        time: row[5] ? `${row[5]} ~ ${row[6]}` : '시간 미정',
        status: row[3] ? '배차 완료' : '대기중',
        type: '정상'
      }));
    res.json(dispatchList);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/rotation', async (req, res) => {
  const { route = '1004번' } = req.query;
  try {
    const allSettings = getSettings();
    const settings = allSettings[route];
    if (!settings) return res.status(404).json({ error: `Route ${route} not found` });

    res.json({
      route,
      ...settings,
      isRotating: ROUTE_CONFIG[route]?.isRotating || false,
      updatedAt: new Date().toISOString()
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/dispatch/generate-preview', async (req, res) => {
  const { date, route } = req.body;
  try {
    const allSettings = getSettings();
    let monthlyRows = [];

    // 1. 로컬 월배차 데이터 우선 사용
    const dateObj = new Date(date);
    const year = dateObj.getFullYear();
    const month = dateObj.getMonth() + 1;
    const localMonthly = loadMonthlySchedule(year, month);

    if (localMonthly) {
      console.log(`[배차생성] 로컬 월배차 데이터 사용 (${year}년 ${month}월)`);
      monthlyRows = localMonthly.data;
    } else {
      // 2. 로컬 데이터 없으면 구글 시트에서 가져오기 (fallback)
      console.log(`[배차생성] 로컬 데이터 없음 → 구글 시트에서 가져오기`);
      const client = await auth.getClient();
      const sheets = google.sheets({ version: 'v4', auth: client });

      const meta = await sheets.spreadsheets.get({ spreadsheetId: SPREADSHEET_ID });
      const sheetNames = meta.data.sheets.map(s => s.properties.title);
      console.log("Available sheets:", sheetNames);

      const targetSheetName = "월배차(김해) ";
      console.log(`[DEBUG] Final target sheet name: "${targetSheetName}"`);

      const monthlyRes = await sheets.spreadsheets.values.get({
        spreadsheetId: SPREADSHEET_ID,
        range: `'${targetSheetName}'!A1:AJ500`,
      });
      monthlyRows = monthlyRes.data.values || [];
    }

    let previewData;
    if (route && route !== '전체') {
      previewData = generateDispatchForRoute(date, monthlyRows, route, allSettings[route]);
    } else {
      previewData = generateAllDispatches(date, monthlyRows, allSettings);
    }
    res.json(previewData);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/settings', (req, res) => {
  try {
    res.json(getSettings());
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/settings/update', (req, res) => {
  const { route, settings } = req.body;
  try {
    const allSettings = getSettings();
    allSettings[route] = { ...allSettings[route], ...settings };
    saveSettings(allSettings);
    res.json({ success: true, message: `${route} 설정이 저장되었습니다.` });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/dispatch/save', async (req, res) => {
  const { date, dispatchData } = req.body;
  try {
    const client = await auth.getClient();
    const sheets = google.sheets({ version: 'v4', auth: client });

    // 1. Group data by Car (combining AM/PM)
    const carGroups = {};
    dispatchData.forEach(item => {
      const key = `${item.route}-${item.order}-${item.car}`;
      if (!carGroups[key]) {
        carGroups[key] = {
          route: item.route,
          order: item.order,
          car: item.car,
          am: '',
          pm: '',
          times: ['', '', '', '', '', ''],
          note: item.status === '공석' ? '공석' : ''
        };
      }
      if (item.type === '오전') carGroups[key].am = item.driver;
      else if (item.type === '오후') carGroups[key].pm = item.driver;
    });

    // 2. Sort and Format for Spreadsheet
    const finalRows = Object.values(carGroups)
      .sort((a, b) => {
        if (a.route !== b.route) return a.route.localeCompare(b.route);
        return parseInt(a.order) - parseInt(b.order);
      })
      .map(g => [g.route, g.order, g.car, g.am, g.pm, ...g.times, g.note]);

    // 3. Update Sheet
    const formattedDateForSheet = new Date(date).toLocaleDateString('ko-KR', {
      year: 'numeric', month: '2-digit', day: 'numeric'
    });

    // Update Date in Row 2, Col A
    await sheets.spreadsheets.values.update({
      spreadsheetId: SPREADSHEET_ID,
      range: "'일일배차표(김해)'!A2",
      valueInputOption: 'USER_ENTERED',
      resource: { values: [[`배차일지  ${formattedDateForSheet}`]] }
    });

    // Clear existing data from Row 4 downwards (approx 100 rows)
    await sheets.spreadsheets.values.clear({
      spreadsheetId: SPREADSHEET_ID,
      range: "'일일배차표(김해)'!A4:L100",
    });

    // Write New Data
    await sheets.spreadsheets.values.update({
      spreadsheetId: SPREADSHEET_ID,
      range: "'일일배차표(김해)'!A4",
      valueInputOption: 'USER_ENTERED',
      resource: { values: finalRows }
    });

    res.json({ success: true, message: `${date} 배차표가 '일일배차표(김해)' 시트에 저장되었습니다.` });
  } catch (error) {
    console.error("Save Error:", error);
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/drivers', async (req, res) => {
  try {
    const client = await auth.getClient();
    const sheets = google.sheets({ version: 'v4', auth: client });
    const response = await sheets.spreadsheets.values.get({
      spreadsheetId: SPREADSHEET_ID,
      range: "'월배차(김해) '!A1:B1000",
    });
    const rows = response.data.values || [];
    // Filter out headers and empty rows
    const drivers = rows
      .filter(row => row[1] && row[1] !== '성명' && !row[1].includes('번'))
      .map(row => ({
        car: row[0] || '',
        name: row[1]
      }));
    res.json(drivers);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/reserve-settings', (req, res) => {
  try {
    const allSettings = getSettings();
    res.json(allSettings.reserveDrivers || { baseList: [], rotationRules: { offDays: {}, specificOffDates: {} }, referenceDate: '' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/reserve-simulation', async (req, res) => {
  const { year, month } = req.query;
  try {
    const allSettings = getSettings();

    // Check for local monthly data first
    const localMonthly = loadMonthlySchedule(year, month);
    let monthlyRows = [];

    if (localMonthly) {
      monthlyRows = localMonthly.data;
    } else {
      const client = await auth.getClient();
      const sheets = google.sheets({ version: 'v4', auth: client });
      const targetSheetName = "월배차(김해) ";
      const monthlyRes = await sheets.spreadsheets.values.get({
        spreadsheetId: SPREADSHEET_ID,
        range: `'${targetSheetName}'!A1:AJ500`,
      });
      monthlyRows = monthlyRes.data.values || [];
    }

    const simulationResult = simulateReserveMonth(
      parseInt(year) || 2026,
      parseInt(month) || 3,
      monthlyRows,
      allSettings
    );
    res.json(simulationResult);
  } catch (error) {
    console.error("Simulation Error:", error);
    res.status(500).json({ error: error.message });
  }
});

// --- Monthly Schedule Editor Endpoints ---

app.get('/api/monthly-schedule/list', (req, res) => {
  res.json(listAvailableMonths());
});

app.get('/api/monthly-schedule/get', async (req, res) => {
  const { year, month } = req.query;
  try {
    const local = loadMonthlySchedule(year, month);
    if (local) return res.json(local);
    res.status(404).json({ error: '데이터가 없습니다. 구글 시트에서 불러오기를 권장합니다.' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/monthly-schedule/update', (req, res) => {
  const { year, month, data } = req.body;
  try {
    const result = saveMonthlySchedule(year, month, data);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/monthly-schedule/import-google', async (req, res) => {
  const { year, month } = req.body;
  try {
    const client = await auth.getClient();
    const sheets = google.sheets({ version: 'v4', auth: client });

    // Scan for sheet name
    const meta = await sheets.spreadsheets.get({ spreadsheetId: SPREADSHEET_ID });
    const sheetNames = meta.data.sheets.map(s => s.properties.title);

    // More flexible matching
    const targetName = sheetNames.find(n => n.includes(`${month}월`) && n.includes('김해'))
      || sheetNames.find(n => n.includes('월배차(김해)'))
      || "월배차(김해) ";

    const response = await sheets.spreadsheets.values.get({
      spreadsheetId: SPREADSHEET_ID,
      range: `'${targetName}'!A1:AJ500`,
    });

    const rows = response.data.values || [];
    saveMonthlySchedule(year, month, rows);
    res.json({ success: true, message: `${targetName}에서 성공적으로 가져왔습니다.`, data: rows });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/reserve-settings/update', (req, res) => {
  const settings = req.body;
  try {
    const allSettings = getSettings();
    allSettings.reserveDrivers = { ...allSettings.reserveDrivers, ...settings, updatedAt: new Date().toISOString() };
    saveSettings(allSettings);
    res.json({ success: true, message: '비전속 로테이션 설정이 저장되었습니다.' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/timetables', (req, res) => {
  try {
    if (!fs.existsSync(TIMETABLES_PATH)) return res.json({});
    res.json(JSON.parse(fs.readFileSync(TIMETABLES_PATH, 'utf8')));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/is-holiday', (req, res) => {
  const { date } = req.query;
  if (!date) return res.status(400).json({ error: 'Date is required' });
  res.json({ isHoliday: isPublicHoliday(date) });
});

app.post('/api/timetables/update', (req, res) => {
  const { route, timetables } = req.body;
  try {
    let allTimetables = {};
    if (fs.existsSync(TIMETABLES_PATH)) {
      allTimetables = JSON.parse(fs.readFileSync(TIMETABLES_PATH, 'utf8'));
    }
    allTimetables[route] = timetables;
    fs.writeFileSync(TIMETABLES_PATH, JSON.stringify(allTimetables, null, 2));
    res.json({ success: true, message: `${route} 시간표가 저장되었습니다.` });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/debug/sheets', async (req, res) => {
  try {
    const client = await auth.getClient();
    const sheets = google.sheets({ version: 'v4', auth: client });
    const meta = await sheets.spreadsheets.get({ spreadsheetId: SPREADSHEET_ID });
    const sheetNames = meta.data.sheets.map(s => s.properties.title);
    res.json({ sheets: sheetNames });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

const PORT = 3001;
app.listen(PORT, () => {
  console.log(`Backend server running on http://localhost:${PORT}`);
});

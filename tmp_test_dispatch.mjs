import { generateAllDispatches } from './dispatch_logic.mjs';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { google } from 'googleapis';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SPREADSHEET_ID = '1EMAYwmBFezd0EwWaKbJ0L2DuMn2zUQKFTGMWXdXt2p0';
const CREDENTIALS_PATH = path.join(__dirname, 'credentials.json');
const SETTINGS_PATH = path.join(__dirname, 'rotation_settings.json');

const auth = new google.auth.GoogleAuth({
    keyFile: CREDENTIALS_PATH,
    scopes: ['https://www.googleapis.com/auth/spreadsheets'],
});

async function test_dispatch(dateStr) {
    const client = await auth.getClient();
    const sheets = google.sheets({ version: 'v4', auth: client });
    const response = await sheets.spreadsheets.values.get({
        spreadsheetId: SPREADSHEET_ID,
        range: "'월배차(김해) '!A1:Z100",
    });
    const monthlyRows = response.data.values || [];
    const settings = JSON.parse(fs.readFileSync(SETTINGS_PATH, 'utf8'));

    const results = generateAllDispatches(dateStr, monthlyRows, settings);
    const spareDrivers = results.spareDrivers || []; // Wait, generateAllDispatches doesn't return this.
    // I need to call getSpareDrivers directly.
    const { getSpareDrivers } = await import('./dispatch_logic.mjs');
    const spares = getSpareDrivers(monthlyRows, new Date(dateStr).getDate(), settings.reserveDrivers);
    const target = spares.find(s => s.name === '김형규');

    console.log(`Date: ${dateStr}`);
    console.log(`김형규 availability:`, target?.isAvailable);
    console.log(`김형규 OffByRotation:`, target?.isOffByRotation);
}

async function run() {
    console.log('--- Testing March 11 (Off-date) ---');
    await test_dispatch('2026-03-11');
    console.log('\n--- Testing March 12 (Working date) ---');
    await test_dispatch('2026-03-12');
}

run();

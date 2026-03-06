import { google } from 'googleapis';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SPREADSHEET_ID = '1EMAYwmBFezd0EwWaKbJ0L2DuMn2zUQKFTGMWXdXt2p0';
const CREDENTIALS_PATH = path.join(__dirname, 'credentials.json');

const auth = new google.auth.GoogleAuth({
    keyFile: CREDENTIALS_PATH,
    scopes: ['https://www.googleapis.com/auth/spreadsheets'],
});

async function debug() {
    const client = await auth.getClient();
    const sheets = google.sheets({ version: 'v4', auth: client });
    // Row 95-120 (1-indexed 96-121)
    const response = await sheets.spreadsheets.values.get({
        spreadsheetId: SPREADSHEET_ID,
        range: "'월배차(김해) '!A95:Z120",
    });
    const rows = response.data.values || [];
    rows.forEach((row, i) => {
        console.log(`Row ${95 + i}: ${JSON.stringify(row)}`);
    });
}

debug();

import { google } from 'googleapis';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SPREADSHEET_ID = '1EMAYwmBFezd0EwWaKbJ0L2DuMn2zUQKFTGMWXdXt2p0';
const CREDENTIALS_PATH = path.join(__dirname, 'credentials.json');

const auth = new google.auth.GoogleAuth({
  keyFile: CREDENTIALS_PATH,
  scopes: ['https://www.googleapis.com/auth/spreadsheets.readonly'],
});

async function findSpares() {
  const client = await auth.getClient();
  const sheets = google.sheets({ version: 'v4', auth: client });
  const response = await sheets.spreadsheets.values.get({
    spreadsheetId: SPREADSHEET_ID,
    range: "'월배차(김해) '!A70:AJ200",
  });
  const rows = response.data.values || [];
  rows.forEach((row, i) => {
    console.log(`${i + 70}: ${row.slice(0, 5).join(' | ')}`);
  });
}

findSpares();

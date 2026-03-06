import { google } from 'googleapis';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

(async () => {
    const auth = new google.auth.GoogleAuth({
        keyFile: path.join(__dirname, 'credentials.json'),
        scopes: ['https://www.googleapis.com/auth/spreadsheets.readonly'],
    });
    const client = await auth.getClient();
    const sheets = google.sheets({ version: 'v4', auth: client });

    const SPREADSHEET_ID = '1EMAYwmBFezd0EwWaKbJ0L2DuMn2zUQKFTGMWXdXt2p0';
    
    try {
        const res = await sheets.spreadsheets.values.get({
            spreadsheetId: SPREADSHEET_ID,
            range: "'월배차(김해) '!B1:B1000",
        });

        const rows = res.data.values;
        if (!rows) return;

        console.log('ALL_DRIVERS_START');
        rows.forEach((row, i) => {
            if (row[0]) console.log(`${i+1}: ${row[0]}`);
        });
        console.log('ALL_DRIVERS_END');
    } catch (err) {
        console.error('Error:', err.message);
    }
})();

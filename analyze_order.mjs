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
            range: "'순번표(김해)'!A1:Z50",
        });

        const rows = res.data.values;
        if (!rows) {
            console.log('데이터를 읽을 수 없습니다.');
            return;
        }

        console.log('ORDER_DATA_START');
        rows.forEach((row, i) => {
            console.log(`L${i + 1}: ${JSON.stringify(row)}`);
        });
        console.log('ORDER_DATA_END');
    } catch (err) {
        console.error('Error:', err.message);
    }
})();

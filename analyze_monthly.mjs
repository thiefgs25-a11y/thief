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
            range: "'월배차(김해) '!A1:AJ100", // 공백 포함
        });

        const rows = res.data.values;
        if (!rows) {
            console.log('데이터를 읽을 수 없습니다.');
            return;
        }

        console.log('STRUCTURE_ANALYSIS_START');
        rows.slice(0, 20).forEach((row, i) => {
            console.log(`L${i + 1}: ${JSON.stringify(row)}`);
        });
        console.log('STRUCTURE_ANALYSIS_END');
    } catch (err) {
        console.error('Error:', err.message);
    }
})();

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

(async () => {
    try {
        const client = await auth.getClient();
        const sheets = google.sheets({ version: 'v4', auth: client });

        // Read the first 5 rows of the '일일배차표(김해)' sheet
        const res = await sheets.spreadsheets.values.get({
            spreadsheetId: SPREADSHEET_ID,
            range: "'일일배차표(김해)'!A1:Z10",
        });

        console.log("--- 일일배차표(김해) 구조 분석 ---");
        const rows = res.data.values;
        if (rows && rows.length > 0) {
            rows.forEach((row, i) => {
                console.log(`Row ${i + 1}: ${JSON.stringify(row)}`);
            });
        } else {
            console.log("데이터가 없습니다.");
        }
    } catch (error) {
        console.error("에러 발생:", error.message);
    }
})();

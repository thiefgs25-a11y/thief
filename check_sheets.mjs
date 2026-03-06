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
    scopes: ['https://www.googleapis.com/auth/spreadsheets.readonly'],
});

(async () => {
    try {
        console.log("--- 시트 목록 확인 시작 ---");
        const client = await auth.getClient();
        const sheets = google.sheets({ version: 'v4', auth: client });
        const meta = await sheets.spreadsheets.get({ spreadsheetId: SPREADSHEET_ID });
        const sheetNames = meta.data.sheets.map(s => s.properties.title);

        console.log("발견된 시트 목록:");
        sheetNames.forEach((name, i) => {
            console.log(`${i + 1}. [${name}] (글자수: ${name.length})`);
        });
        console.log("--- 확인 완료 ---");
    } catch (error) {
        console.error("에러 발생:", error.message);
    }
})();

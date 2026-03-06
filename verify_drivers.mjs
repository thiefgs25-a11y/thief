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
            range: "'월배차(김해) '!A1:AJ1000",
        });

        const rows = res.data.values;
        const targetDrivers = ['문창훈', '정율', '신왕훈', '강창식'];
        
        console.log('DRIVER_VERIFICATION_FULL_START');
        rows.forEach((row, i) => {
            const name = (row[1] || '').trim();
            if (targetDrivers.some(td => name.includes(td))) {
                console.log(`Row ${i+1}: ${JSON.stringify(row)}`);
            }
        });
        console.log('DRIVER_VERIFICATION_FULL_END');
    } catch (err) {
        console.error('Error:', err.message);
    }
})();

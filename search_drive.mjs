import { google } from 'googleapis';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const CREDENTIALS_PATH = path.join(__dirname, 'credentials.json');

const auth = new google.auth.GoogleAuth({
    keyFile: CREDENTIALS_PATH,
    scopes: [
        'https://www.googleapis.com/auth/spreadsheets.readonly',
        'https://www.googleapis.com/auth/drive.metadata.readonly'
    ],
});

async function searchFiles() {
    try {
        const client = await auth.getClient();
        const drive = google.drive({ version: 'v3', auth: client });

        console.log('Searching for files with "인가" in title...');
        const res = await drive.files.list({
            q: "name contains '인가' and trashed = false",
            fields: 'files(id, name, mimeType, webViewLink)',
        });

        const files = res.data.files;
        if (files.length === 0) {
            console.log('No files found.');

            // Also list some recent files to see what's there
            console.log('\nRecent files accessible to this account:');
            const recentRes = await drive.files.list({
                pageSize: 10,
                fields: 'files(id, name)',
                orderBy: 'modifiedTime desc'
            });
            recentRes.data.files.forEach(f => console.log(`- ${f.name} (${f.id})`));
        } else {
            console.log('Found files:');
            files.forEach((file) => {
                console.log(`- Name: ${file.name}\n  Type: ${file.mimeType}\n  Link: ${file.webViewLink}\n`);
            });
        }
    } catch (err) {
        console.error('Error searching files:', err.message);
    }
}

searchFiles();

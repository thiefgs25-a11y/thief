import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.join(__dirname, 'data', 'monthly_schedules');

if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
}

export function getMonthlyFilePath(year, month) {
    return path.join(DATA_DIR, `schedule_${year}_${String(month).padStart(2, '0')}.json`);
}

export function saveMonthlySchedule(year, month, data) {
    const filePath = getMonthlyFilePath(year, month);
    const payload = {
        updatedAt: new Date().toISOString(),
        year: parseInt(year),
        month: parseInt(month),
        data
    };
    fs.writeFileSync(filePath, JSON.stringify(payload, null, 2));
    return { success: true };
}

export function loadMonthlySchedule(year, month) {
    const filePath = getMonthlyFilePath(year, month);
    if (!fs.existsSync(filePath)) {
        return null;
    }
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

export function listAvailableMonths() {
    const files = fs.readdirSync(DATA_DIR);
    return files
        .filter(f => f.startsWith('schedule_') && f.endsWith('.json'))
        .map(f => {
            const parts = f.replace('schedule_', '').replace('.json', '').split('_');
            return { year: parts[0], month: parts[1] };
        });
}

import { simulateReserveMonth } from './dispatch_logic.mjs';
import fs from 'fs';

async function verifySimulation() {
    try {
        const year = 2026;
        const month = 3;

        // We need to fetch data similar to how the API does it
        // Since we can't easily call the API from within node without localhost
        // But the server is running, so we can just use fetch!
        const res = await fetch(`http://localhost:3001/api/reserve-simulation?year=${year}&month=${month}`);
        const data = await res.json();

        console.log('--- Simulation Verification for March 2026 ---');
        console.log(`Driver count: ${data.drivers.length}`);
        console.log(`Total days: ${data.dailyResults.length}`);

        const summary = data.drivers.map(d => ({
            name: d.name,
            totalWork: d.totalWorkDaysInMonth,
            workDays: d.history.filter(h => h !== '휴무').length
        }));

        console.log('\nDriver Workload Summary:');
        console.table(summary);

        const shortages = data.dailyResults.filter(r => r.remaining < 0);
        if (shortages.length > 0) {
            console.log('\nShortages detected on:');
            shortages.forEach(s => console.log(`Day ${s.day}: ${s.vacancyCount} vacancies, ${s.assignedCount} assigned (Remaining: ${s.remaining})`));
        } else {
            console.log('\nNo shortages detected - all vacancies covered!');
        }

    } catch (e) {
        console.error('Verification failed:', e);
    }
}

verifySimulation();

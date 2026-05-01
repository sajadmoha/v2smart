import { exec } from 'child_process';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BACKUP_DIR = path.join(__dirname, 'backups');

export function runDailyBackup() {
    if (!fs.existsSync(BACKUP_DIR)) {
        fs.mkdirSync(BACKUP_DIR);
    }

    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const backupPath = path.join(BACKUP_DIR, `sahara_db_backup_${timestamp}`);

    console.log(`📦 Starting Daily Local Backup: ${timestamp}`);

    // This requires mongodump to be installed on the system
    const cmd = `mongodump --db sahara_db --out "${backupPath}"`;

    exec(cmd, (error, stdout, stderr) => {
        if (error) {
            console.error(`❌ Local Backup Failed: ${error.message}`);
            return;
        }
        console.log(`✅ Local Backup Success: ${backupPath}`);

        // Keep only last 7 backups locally
        const files = fs.readdirSync(BACKUP_DIR).sort();
        if (files.length > 7) {
            const toDelete = files.slice(0, files.length - 7);
            toDelete.forEach(f => {
                const p = path.join(BACKUP_DIR, f);
                fs.rmSync(p, { recursive: true, force: true });
                console.log(`🗑️ Deleted old backup: ${f}`);
            });
        }
    });
}

import fs from 'fs';
import path from 'path';

const apiRoutesDir = path.join(process.cwd(), 'src/app/api');
const pagesDir = path.join(process.cwd(), 'src/app/(dashboard)');
const componentsDir = path.join(process.cwd(), 'src/presentation/components');

function walk(dir) {
    let results = [];
    if (!fs.existsSync(dir)) return results;
    const list = fs.readdirSync(dir);
    list.forEach(function(file) {
        file = path.join(dir, file);
        const stat = fs.statSync(file);
        if (stat && stat.isDirectory()) {
            results = results.concat(walk(file));
        } else {
            if (file.endsWith('.ts') || file.endsWith('.tsx')) {
                results.push(file);
            }
        }
    });
    return results;
}

function scanDir(dir) {
    const files = walk(dir);
    const results = {};
    for (const file of files) {
        const content = fs.readFileSync(file, 'utf-8');
        const roleMatches = content.match(/role\s*===?\s*['"]\w+['"]|\[[^\]]+\]\.includes\(role\)|session\.user\.(?:pegawai\.)?role|hasRole|checkRole/g);
        if (roleMatches) {
            results[file.replace(process.cwd(), '')] = roleMatches;
        }
    }
    return results;
}

console.log("=== API ROUTES ===");
console.log(JSON.stringify(scanDir(apiRoutesDir), null, 2));
console.log("=== PAGES ===");
console.log(JSON.stringify(scanDir(pagesDir), null, 2));
console.log("=== COMPONENTS ===");
console.log(JSON.stringify(scanDir(componentsDir), null, 2));

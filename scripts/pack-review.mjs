import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT_DIR = path.join(ROOT, '.review');
const MAX_CHUNK_BYTES = 180 * 1024; // ~180 KB / parça (kesilme riski sıfır)

const IGNORED_DIRS = new Set([
    'node_modules',
    '.git',
    '.expo',
    '.review',
    '.idea',
    'assets',
    'dist',
    'web-build',
    'android',
    'ios',
]);

const IGNORED_FILES = new Set([
    'package-lock.json',
    'yarn.lock',
    'pnpm-lock.yaml',
    'bun.lock',
]);

const ALLOWED_EXACT = new Set(['.gitignore', '.env.example', 'LICENSE']);
const ALLOWED_EXTS = new Set(['.ts', '.tsx', '.js', '.jsx', '.mjs', '.json', '.md']);

function shouldIncludeFile(name) {
    if (ALLOWED_EXACT.has(name)) return true;
    if (name === '.env' || name.startsWith('.env.')) return false; // API key koruması
    if (IGNORED_FILES.has(name)) return false;
    return ALLOWED_EXTS.has(path.extname(name).toLowerCase());
}

function collectFiles(dir, relBase = '') {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    entries.sort((a, b) => a.name.localeCompare(b.name));

    const files = [];
    for (const entry of entries) {
        const relPath = relBase ? `${relBase}/${entry.name}` : entry.name;
        const fullPath = path.join(dir, entry.name);

        if (entry.isDirectory()) {
            if (!IGNORED_DIRS.has(entry.name)) {
                files.push(...collectFiles(fullPath, relPath));
            }
        } else if (entry.isFile() && shouldIncludeFile(entry.name)) {
            files.push({ relPath, fullPath });
        }
    }
    return files;
}

fs.mkdirSync(OUT_DIR, { recursive: true });
for (const oldFile of fs.readdirSync(OUT_DIR)) {
    if (oldFile.startsWith('horsepower-part-') && oldFile.endsWith('.txt')) {
        fs.unlinkSync(path.join(OUT_DIR, oldFile));
    }
}

const allFiles = collectFiles(ROOT);
const treeHeader = [
    '=== REPOSITORY FILE TREE ===',
    ...allFiles.map((f) => f.relPath),
    '',
].join('\n');

const chunks = [];
let current = treeHeader;
let currentBytes = Buffer.byteLength(current, 'utf8');

for (const file of allFiles) {
    const content = fs.readFileSync(file.fullPath, 'utf8');
    const block = `\n================\nFile: ${file.relPath}\n================\n${content}\n`;
    const blockBytes = Buffer.byteLength(block, 'utf8');

    if (currentBytes > 0 && currentBytes + blockBytes > MAX_CHUNK_BYTES) {
        chunks.push(current);
        current = block;
        currentBytes = blockBytes;
    } else {
        current += block;
        currentBytes += blockBytes;
    }
}

if (currentBytes > 0) {
    chunks.push(current);
}

chunks.forEach((chunk, index) => {
    const partNum = index + 1;
    const outName = `horsepower-part-${partNum}-of-${chunks.length}.txt`;
    const outPath = path.join(OUT_DIR, outName);
    fs.writeFileSync(outPath, `${chunk}\n=== END OF PART ${partNum}/${chunks.length} ===\n`, 'utf8');
    const kb = (Buffer.byteLength(chunk, 'utf8') / 1024).toFixed(1);
    console.log(`Created .review/${outName} (${kb} KB)`);
});

console.log(`Done: ${allFiles.length} files packed into ${chunks.length} part(s).`);
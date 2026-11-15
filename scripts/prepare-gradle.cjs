const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const os = require('os');

const gradleWrapperDir = path.join(os.homedir(), '.gradle', 'wrapper', 'dists', 'gradle-8.14.3-all', '10utluxaxniiv4wxiphsi49nj');
const zipPath = path.join(gradleWrapperDir, 'gradle-8.14.3-all.zip');
const targetDir = path.join(gradleWrapperDir, 'gradle-8.14.3');
const okFile = path.join(gradleWrapperDir, 'gradle-8.14.3-all.zip.ok');
const lckFile = path.join(gradleWrapperDir, 'gradle-8.14.3-all.zip.lck');

console.log('Gradle wrapper directory:', gradleWrapperDir);

if (fs.existsSync(lckFile)) {
  try { fs.unlinkSync(lckFile); } catch (e) {}
}

if (fs.existsSync(targetDir)) {
  console.log('Cleaning old incomplete directory...');
  try {
    fs.rmSync(targetDir, { recursive: true, force: true });
  } catch (e) {
    spawnSync('cmd.exe', ['/c', `rd /s /q "${targetDir}"`], { stdio: 'ignore' });
  }
}

console.log('Extracting gradle-8.14.3-all.zip with tar.exe...');
const res = spawnSync('tar.exe', ['-xf', zipPath, '-C', gradleWrapperDir], { stdio: 'inherit' });
console.log('Tar exit code:', res.status);

fs.writeFileSync(okFile, '', 'utf8');
console.log('Created .ok marker file.');

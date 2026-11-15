const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const javaHome = 'C:\\Users\\Deepak Singh\\.android-toolchain\\jdk17';
const androidHome = 'C:\\Users\\Deepak Singh\\.android-toolchain\\android-sdk';

console.log('==================================================================');
console.log('🚀 AUTOMATED ANDROID APK BUILDER FOR EV CHARGING APP');
console.log('==================================================================\n');

const env = {
  ...process.env,
  JAVA_HOME: javaHome,
  ANDROID_HOME: androidHome,
  ANDROID_SDK_ROOT: androidHome,
  PATH: `${path.join(javaHome, 'bin')};${path.join(androidHome, 'cmdline-tools', 'latest', 'bin')};${process.env.PATH}`,
};

console.log('☕ Java 17 Path:', path.join(javaHome, 'bin', 'java.exe'));
console.log('📱 Android SDK Path:', androidHome);

const androidDir = path.resolve(__dirname, '..', 'android');
const gradlew = path.join(androidDir, 'gradlew.bat');

console.log('\n🔨 [1/2] Building Android Debug APK via Gradle (assembling APK)...');
const buildRes = spawnSync('cmd.exe', ['/c', 'gradlew.bat assembleDebug --no-daemon --stacktrace'], {
  cwd: androidDir,
  env,
  stdio: 'inherit',
});

console.log('\nGradle build exit code:', buildRes.status);

// 2. Check output and copy to Downloads
const outputApk = path.join(androidDir, 'app', 'build', 'outputs', 'apk', 'debug', 'app-debug.apk');
const targetApk = 'C:\\Users\\Deepak Singh\\Downloads\\EV-Charging-App.apk';

if (fs.existsSync(outputApk)) {
  fs.copyFileSync(outputApk, targetApk);
  const sizeMb = (fs.statSync(targetApk).size / (1024 * 1024)).toFixed(2);
  console.log('\n==================================================================');
  console.log('🎉 SUCCESS! ANDROID APK HAS BEEN GENERATED!');
  console.log(`📱 APK Location: ${targetApk}`);
  console.log(`📦 File Size: ${sizeMb} MB`);
  console.log('==================================================================');
} else {
  console.error('\n❌ Could not find generated APK at:', outputApk);
  process.exit(1);
}

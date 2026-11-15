const { spawn } = require('child_process');
const path = require('path');

const javaHome = 'C:\\Users\\Deepak Singh\\.android-toolchain\\jdk17';
const androidHome = 'C:\\Users\\Deepak Singh\\.android-toolchain\\android-sdk';
const sdkManager = path.join(androidHome, 'cmdline-tools', 'latest', 'bin', 'sdkmanager.bat');

const env = {
  ...process.env,
  JAVA_HOME: javaHome,
  ANDROID_HOME: androidHome,
  PATH: `${path.join(javaHome, 'bin')};${process.env.PATH}`,
};

console.log('Spawning sdkmanager --licenses...');
const child = spawn(`"${sdkManager}"`, ['--licenses'], { env, shell: true, stdio: ['pipe', 'inherit', 'inherit'] });

child.stdin.setEncoding('utf-8');

const interval = setInterval(() => {
  if (child.stdin.writable) {
    child.stdin.write('y\r\n');
  }
}, 300);

child.on('close', (code) => {
  clearInterval(interval);
  console.log('sdkmanager --licenses finished with code:', code);
});

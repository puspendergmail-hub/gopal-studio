// Adds our native code and settings to the generated android/ folder. Safe to run again.
import { cpSync, readFileSync, writeFileSync } from 'node:fs';
const edit = (path, from, to, done) => {
  const s = readFileSync(path, 'utf8');
  if (s.includes(done)) return;
  if (!s.includes(from)) throw new Error(`Could not find "${from}" in ${path}`);
  writeFileSync(path, s.replace(from, to));
};
const sdk = Number(readFileSync('android/variables.gradle', 'utf8').match(/targetSdkVersion\s*=\s*(\d+)/)?.[1]);
if (!(sdk >= 36)) throw new Error(`Google Play needs target API 36 or higher, found ${sdk}`);
console.log('Target API', sdk);
cpSync('native', 'android/app/src/main/java', { recursive: true });
edit('android/app/build.gradle', 'dependencies {', "dependencies {\n    implementation 'com.google.android.gms:play-services-auth:21.6.0'", 'play-services-auth');
edit('android/app/src/main/AndroidManifest.xml', 'android:allowBackup="true"', 'android:allowBackup="false"', 'android:allowBackup="false"');

// Adds our native code and settings to the generated android/ folder. Safe to run again.
import { cpSync, readFileSync, writeFileSync } from 'node:fs';
import { ADS_ON, ADS_TEST, ADMOB_APP_ID } from '../www/js/config.js';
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
cpSync('native-test', 'android/app/src/test/java', { recursive: true });
edit('android/app/build.gradle', 'dependencies {', `dependencies {
    implementation 'com.google.android.gms:play-services-auth:21.6.0'
    implementation 'androidx.work:work-runtime:2.10.5'
    implementation 'androidx.media3:media3-transformer:1.8.0'
    implementation 'androidx.media3:media3-effect:1.8.0'
    implementation 'androidx.media3:media3-common:1.8.0'
    testImplementation 'org.json:json:20240303'
    testImplementation 'com.squareup.okhttp3:mockwebserver:4.12.0'`, 'play-services-auth');
const manifest = 'android/app/src/main/AndroidManifest.xml';
edit(manifest, '</application>', '    <receiver android:name=".PostAlarm" android:exported="false" />\n    </application>', '.PostAlarm');
// server/worker.js sends people back here after they sign in with Facebook.
edit(manifest, '</activity>', `    <intent-filter>
                <action android:name="android.intent.action.VIEW" />
                <category android:name="android.intent.category.DEFAULT" />
                <category android:name="android.intent.category.BROWSABLE" />
                <data android:scheme="gopalstudio" android:host="meta" />
            </intent-filter>
        </activity>`, 'android:host="meta"');
edit('android/app/src/main/AndroidManifest.xml', 'android:allowBackup="true"', 'android:allowBackup="false"', 'android:allowBackup="false"');
// The ads code and Google's advertising ID permission go in only when ads are on.
if (ADS_ON) {
  cpSync('native-ads', 'android/app/src/main/java', { recursive: true });
  edit('android/app/build.gradle', 'dependencies {', `dependencies {
    implementation 'com.google.android.gms:play-services-ads:25.4.0'
    implementation 'com.google.android.ump:user-messaging-platform:4.0.0'`, 'play-services-ads:');
  const id = ADS_TEST ? 'ca-app-pub-3940256099942544~3347511713' : ADMOB_APP_ID;
  if (!/^ca-app-pub-\d+~\d+$/.test(id)) throw new Error('ADMOB_APP_ID is not filled in');
  edit(manifest, '</application>', `    <meta-data android:name="com.google.android.gms.ads.APPLICATION_ID" android:value="${id}" />\n    </application>`, 'gms.ads.APPLICATION_ID');
  edit('android/app/src/main/java/com/gopalstudio/app/MainActivity.java', 'super.onCreate', 'registerPlugin(AdsPlugin.class);\n        super.onCreate', 'AdsPlugin.class');
}

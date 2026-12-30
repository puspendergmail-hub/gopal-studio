set -x
P=com.gopalstudio.app
adb install old/app-debug.apk; adb install -r new/app-debug.apk || { echo 'UPDATE REFUSED, trying a clean install'; adb uninstall $P; adb install new/app-debug.apk || exit 1; }
adb install -r new/app-debug.apk || exit 1
adb logcat -c; adb shell monkey -p $P -c android.intent.category.LAUNCHER 1; sleep 25
adb logcat -d | grep -E "AndroidRuntime|Capacitor/Console|FATAL" | tail -30
adb shell pidof $P || { echo "APP IS NOT RUNNING"; exit 1; }
adb shell am start -W -a android.intent.action.VIEW -d "gopalstudio://meta?e=1"; sleep 5
adb shell dumpsys activity activities | grep -m3 -E "ResumedActivity"
adb shell uiautomator dump /sdcard/u.xml >/dev/null; adb shell cat /sdcard/u.xml | grep -oE 'text="[^"]+"' | head -20
adb shell am force-stop $P; sleep 2; adb shell am start -W -n $P/.MainActivity; sleep 15; adb shell pidof $P
python3 .github/tap.py
adb logcat -b crash -d | tail -60
adb logcat -d | grep -E "ActivityManager.*(gopal|Killing)|lowmemory|Force stopping|has died" | tail -15
adb logcat -d | grep -iE "FATAL|Ads *:|UserMessaging|Plugin: Ads|\"height\"|\"ready\"" | tail -30
adb shell dumpsys activity top | grep -iE "AdView|WebView" | head
adb shell pidof $P || { echo "APP IS NOT RUNNING"; exit 1; }

# Drives the app on the emulator: signs up, then says what is on the screen.
import re, subprocess, sys, time
sh = lambda c: subprocess.run(['adb', 'shell', c], capture_output=True, text=True).stdout
def nodes():
    sh('uiautomator dump /sdcard/u.xml'); x = sh('cat /sdcard/u.xml')
    return [(t or d, c, [int(v) for v in re.findall(r'\d+', b)]) for t, c, d, b in re.findall(r'text="([^"]*)"[^>]*?class="([^"]*)"[^>]*?content-desc="([^"]*)"[^>]*?bounds="([^"]*)"', x)]
def tap(b): sh(f'input tap {(b[0]+b[2])//2} {(b[1]+b[3])//2}'); time.sleep(1.5)
def find(name, cls=''):
    for _ in range(12):
        for t, c, b in nodes():
            if t.strip() == name and cls in c and b[3] > b[1]: return b
        time.sleep(2)
    print('NOT FOUND', name, [n[0] for n in nodes()][:40]); sys.exit(1)
tap(find('Get started'))
find('Create account')
tap([b for t, c, b in nodes() if 'EditText' in c][0])
for v in ['Asha', 'a@gmail.com', 'longpass1', 'longpass1']:
    sh(f'input text {v}'); time.sleep(1); sh('input keyevent 61'); time.sleep(1)  # Tab goes to the next box
sh('input keyevent 66'); time.sleep(35)  # Tab ended on the button, Enter presses it
print('SCREEN', [n for n in nodes() if n[0].strip()][:40])

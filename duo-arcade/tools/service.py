"""Create an ignored, local copy of the Android build inputs for a deployment."""
import argparse,ipaddress,subprocess,shutil,re
from pathlib import Path
p=argparse.ArgumentParser()
p.add_argument('host',help='IP address or fully qualified DNS name without scheme or port')
p.add_argument('ca',type=Path,help='public PEM of the issuing CA')
a=p.parse_args()
host=a.host.lower()
try:
    if ipaddress.ip_address(host).version!=4:raise SystemExit('Use a DNS name or IPv4 address')
except ValueError:
    if not re.fullmatch(r'[a-z0-9][a-z0-9.-]{1,245}[a-z0-9]',host) or '.' not in host or '..' in host:raise SystemExit('Invalid host')
if 'PRIVATE KEY' in a.ca.read_text():raise SystemExit('Provide a public CA certificate only')
subprocess.run(['openssl','x509','-in',str(a.ca),'-noout','-checkend','86400'],check=True)
base=Path(__file__).resolve().parents[1]
target=base/'lab'/'configured'
target.mkdir(exist_ok=True,parents=True)
for name in ['web','android','tools','server','tests','deploy']:
    shutil.copytree(base/name,target/name,dirs_exist_ok=True,ignore=shutil.ignore_patterns('sdk','home','private','tmp','*.zip','__pycache__'))
for name in ['package.json','package-lock.json','双刃战士_离线启动包_Windows.zip','坏蛋冰淇淋_44369.swf']:
    shutil.copyfile(base/name,target/name)
for file in ['tools/app-build.mjs','server/probe.mjs','tests/apk-flow.py','android/src/cn/twoplay/arcade/LocalSite.java','android/res/xml/network_security_config.xml']:
    f=target/file
    f.write_text(f.read_text().replace('games.example.invalid',host))
raw=target/'android/res/raw';raw.mkdir(exist_ok=True)
shutil.copyfile(a.ca,raw/'duo_ca.pem')
sdk=target/'tools/sdk'
if not sdk.exists() and (base/'tools/sdk').is_dir():sdk.symlink_to(base/'tools/sdk',target_is_directory=True)
print('Build from',target)

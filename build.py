"""Builds the standalone app (dist/) from the Claude version of garage-register.html.
Usage: python3 build.py <garage-register.html> <out_dir>"""
import sys, os, shutil
src, out = sys.argv[1], sys.argv[2]
here = os.path.dirname(os.path.abspath(__file__))
s = open(src, encoding="utf-8").read()

def rep(a, b):
    global s
    assert s.count(a) == 1, (a[:70], s.count(a))
    s = s.replace(a, b)

rep('<meta name="claude:viewport-fit-sides" content="cover">\n', '')
rep('toast("Can\'t save here. Open this app inside Claude.")', 'toast("Not connected. Check your internet and sign in again.")')
rep("This app saves to a shared database that only works when it's opened in Claude. Nothing you enter here will be kept.",
    "Can't reach the shop database. Check the internet connection, then reload. Nothing you enter now will be kept.")
s = s.replace('toast("Downloads aren\'t available here. Open the app in a browser or the Claude app.")', 'toast("Downloads aren\'t available here.")')
rep("Open this page in the Claude desktop app, then choose Install as app from the page's menu. It gets its own window and icon.",
    "Open the app in Chrome or Edge and click the install icon at the right end of the address bar. It gets its own window and desktop icon.")
rep("Open the link in the Claude app and pin it, so it's one tap away. Or open the link in Safari or Chrome and choose Share, then Add to Home Screen.",
    "Open the app's web address in Safari (iPhone) or Chrome (Android), then choose Share or the ⋮ menu, then Add to Home Screen.")
rep("Share this app with your manager from the Share button and give them <b>Editor</b> access. They'll see and change the same work orders, invoices and payments as you, on their own phone or computer. Anyone you don't share it with can't open it.",
    "Each person signs in with their own email and password. To add your manager, create a login for them in Supabase and add them to the staff list (README, step 4). Anyone not on the staff list can't see anything.")
rep("Adding pictures needs Editor access to this app. Ask the owner to share it with you as Editor.", "Pictures can't be added right now. Check the internet connection.")

# default shop logo (used until the owner picks one in Settings)
import json
lg = json.load(open(os.path.join(here, "src", "default-logo.json"), encoding="utf-8"))
rep('footer: "Thank you for your business!", fleetTerms: "Net 30" }',
    'footer: "Thank you for your business!", fleetTerms: "Net 30", logo: ' + json.dumps(lg["logo"]) + ', logoW: ' + str(lg["logoW"]) + ', logoH: ' + str(lg["logoH"]) + ' }')

head = '''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#1f5fbf">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="Garage">
<link rel="manifest" href="manifest.webmanifest">
<link rel="icon" href="icon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="icon-192.png">
<style>
#loginWrap{position:fixed;inset:0;z-index:9999;display:grid;place-items:center;background:var(--bg,#eef1f4);padding:16px}
#loginForm{width:100%;max-width:360px;background:var(--surface,#fff);color:var(--ink,#16202a);border:1px solid var(--line,#d6dce3);border-radius:14px;padding:22px;font-family:var(--f-body,system-ui)}
#loginForm h1{font-family:var(--f-display,system-ui);font-size:24px;margin:0 0 4px}
#loginForm p{color:var(--muted,#5b6876);margin:0 0 14px}
#loginForm label{display:block;font-size:14px;font-weight:600;margin-bottom:12px}
#loginForm input{display:block;width:100%;box-sizing:border-box;margin-top:4px;padding:12px;font-size:16px;border:1px solid var(--line,#d6dce3);border-radius:10px;background:var(--surface2,#f6f8fa);color:inherit}
#loginForm button{width:100%;padding:13px;font-size:16px;font-weight:600;border:0;border-radius:10px;background:var(--accent,#1f5fbf);color:var(--accent-ink,#fff);cursor:pointer}
#lgErr{color:var(--bad,#b3261e);margin:10px 0 0!important}
#signOutBtn{display:block;margin:14px auto 0;max-width:720px;width:100%;padding:12px;border-radius:10px;border:1px solid var(--line);background:var(--surface);color:var(--bad);font-weight:600;cursor:pointer}
</style>
<script src="config.js"></script>
<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.57.4/dist/umd/supabase.min.js"></script>
<script src="shim.js"></script>
</head>
<body>
'''
tail = '''
<script>if ("serviceWorker" in navigator) addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));</script>
</body>
</html>
'''
os.makedirs(out, exist_ok=True)
open(os.path.join(out, "index.html"), "w", encoding="utf-8").write(head + s + tail)
for f in ["shim.js", "sw.js", "manifest.webmanifest", "icon.svg", "icon-192.png", "icon-512.png"]:
    shutil.copy(os.path.join(here, "src", f), os.path.join(out, f))
if not os.path.exists(os.path.join(out, "config.js")):
    shutil.copy(os.path.join(here, "src", "config.example.js"), os.path.join(out, "config.js"))
print("built", out)

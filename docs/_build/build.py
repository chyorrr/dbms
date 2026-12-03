"""Builds everything: diagrams → PNG, reports → .docx, and print-ready HTML → PDF (headless Edge).
Run from anywhere:  python docs/_build/build.py
Needs the `docx` npm package reachable by node (set NODE_PATH if it is installed globally)."""
import os, subprocess, sys

here = os.path.dirname(os.path.abspath(__file__))
docs = os.path.dirname(here)
EDGE = r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
env = dict(os.environ)

subprocess.run([sys.executable, '-I', os.path.join(here, 'diagrams.py')], check=True)
subprocess.run([sys.executable, '-I', os.path.join(here, 'render.py')], check=True)
for script in ('req.js', 'er.js'):
    subprocess.run(['node', os.path.join(here, script)], check=True, env=env)
    subprocess.run(['node', os.path.join(here, script)], check=True, env={**env, 'FORMAT': 'html'})

for name in ('socAil_Document2_Requirement_Analysis', 'socAil_Document3_ER_Document'):
    html = os.path.join(docs, name + '.html')
    pdf = os.path.join(docs, name + '.pdf')
    subprocess.run([EDGE, '--headless=new', '--disable-gpu', '--no-pdf-header-footer', f'--print-to-pdf={pdf}',
                    'file:///' + html.replace(os.sep, '/')], capture_output=True, timeout=120)
    os.remove(html)
    print('pdf', pdf, os.path.getsize(pdf))

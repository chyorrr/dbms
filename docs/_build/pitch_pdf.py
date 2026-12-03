# Prints docs/_build/pitch.html to docs/socAil_Pitch_Script.pdf with headless Edge.
import subprocess, pathlib
edge = r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
here = pathlib.Path(__file__).resolve().parent
src = (here / 'pitch.html').as_uri()
out = here.parent / 'socAil_Pitch_Script.pdf'
subprocess.run([edge, '--headless=new', '--disable-gpu', '--no-pdf-header-footer', '--virtual-time-budget=15000',
                f'--print-to-pdf={out}', src], check=True, capture_output=True)
print(out, out.stat().st_size)

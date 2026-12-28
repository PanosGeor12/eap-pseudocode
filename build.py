"""Συναρμολογεί το site από τα src/ και examples/.

Χρήση: python3 build.py
  assets/core.js   lexer, parser, έλεγχος, διερμηνέας, γεννήτρια C, λεξικό, παραδείγματα (κοινό για IDE και αρχική)
  ide/index.html   το IDE
Η αρχική σελίδα (index.html) και τα ide/*-worker.js γράφονται απευθείας, χωρίς build.
"""
import hashlib, json
from pathlib import Path

W = Path(__file__).resolve().parent
read = lambda p: (W / p).read_text(encoding='utf8')
js = lambda o: json.dumps(o, ensure_ascii=False).replace('</', '<\\/')

CORE = ['c1_lexer', 'c2_parser', 'c3_check', 'c4_interp', 'c5_cgen', 'c6_dict']
C_EXAMPLES = {
    'mesos-oros.c · πίνακας και scanf': 'mesos-oros.c',
    'lista.c · struct, malloc, δείκτες': 'lista.c',
    'lathos-oria.c · άσκηση: όρια πίνακα': 'lathos-oria.c',
}
core = '\n'.join(read(f'src/{f}.js') for f in CORE)
core += '\nconst EXAMPLES=' + js(json.loads(read('examples/examples.json'))) + ';\n'
core += 'const CEXAMPLES=' + js({k: read('examples/c/' + f) for k, f in C_EXAMPLES.items()}) + ';\n'
(W / 'assets').mkdir(exist_ok=True)
(W / 'assets/core.js').write_text(core, encoding='utf8')
ver = hashlib.sha256(core.encode()).hexdigest()[:8]  # αλλάζει το URL όταν αλλάζει ο κώδικας, ώστε να μη μένει παλιός στην cache

app = read('src/ide/app.js').replace('//@CMODE@', read('src/ide/cmode.js'))
page = (read('src/ide/head.html').rstrip('\n') + f'\n<script src="../assets/core.js?v={ver}"></script>\n<script>\n'
        + read('src/ui_script.js') + '\n' + read('src/ui_extra.js') + '\n</script>\n<script>\n' + app + '</script>\n</body></html>\n')
(W / 'ide/index.html').write_text(page, encoding='utf8')

home = W / 'index.html'
if home.exists():
    import re
    t = home.read_text(encoding='utf8')
    home.write_text(re.sub(r'assets/core\.js(\?v=\w+)?', f'assets/core.js?v={ver}', t), encoding='utf8')
print('assets/core.js', len(core), '· ide/index.html', len(page))

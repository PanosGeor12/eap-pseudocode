"""Συναρμολογεί το web IDE (index.html).

Χρήση: python3 build_ide.py <interp.html> <out.html>
  interp.html: η σελίδα του διερμηνέα όπως τη βγάζει το build.py
  (το <script> στις γραμμές 112..1038 μένει αυτούσιο).
Προσθέτει το src/ide/head.html (head, CSS, markup) και το src/ide/app.js
(Monaco editor, συντομεύσεις τύπου VS Code, debugger UI).
"""
import os, sys
W = os.path.dirname(os.path.abspath(__file__)) + '/'
orig = open(sys.argv[1], encoding='utf8').read().split('\n')
head = open(W + 'src/ide/head.html', encoding='utf8').read()
app = open(W + 'src/ide/app.js', encoding='utf8').read()
assert orig[111].startswith('<script>') and orig[1038].startswith('</script>')
old = '\n'.join(orig[111:1038])
out = head.rstrip('\n') + '\n' + old + '\n</script>\n<script>\n' + app + '</script>\n</body></html>\n'
open(sys.argv[2], 'w', encoding='utf8').write(out)
print(len(out))

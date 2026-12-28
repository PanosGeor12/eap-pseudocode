# Ψευδοκώδικας ΕΑΠ · ΠΛΗ10

IDE στον περιηγητή για τον ψευδοκώδικα του ΕΑΠ: διερμηνέας, debugger (βήμα-βήμα, breakpoints, πίσω), έλεγχος λαθών,
λεξικό, μετατροπή σε C με τις συμβάσεις των οδηγών της ΠΛΗ10, και μεταγλώττιση/εκτέλεση C (δικής σου ή παραγόμενης).
Στατικό site, χωρίς server.

- `index.html`, `assets/home.js` — αρχική σελίδα με ζωντανό παράδειγμα
- `ide/index.html` — το IDE (παράγεται από το build)
- `ide/cc-worker.js` — μεταγλωττιστής C: Clang/LLD σε WebAssembly ([@yowasp/clang](https://github.com/YoWASP/clang)), από CDN στην πρώτη εκτέλεση C (~27 MB)
- `ide/run-worker.js` — εκτέλεση του προγράμματος C (WASI, διαδραστική είσοδος)
- `assets/core.js` — η μηχανή, κοινή για αρχική και IDE (παράγεται από το build)
- `src/c1…c6` — lexer, parser, έλεγχος, διερμηνέας, γεννήτρια C, λεξικό
- `src/ui_*.js`, `src/ide/` — διεπαφή του IDE (`cmode.js`: λειτουργία C)
- `examples/` — παραδείγματα ψευδοκώδικα και C

Μετά από αλλαγή στα `src/` ή `examples/`:

```bash
python3 build.py
```

Τοπικά χρειάζεται http (οι workers δεν τρέχουν από `file://`):

```bash
python3 -m http.server
```

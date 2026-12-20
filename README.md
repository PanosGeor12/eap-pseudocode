# Ψευδοκώδικας ΕΑΠ · ΠΛΗ10

Web IDE για τον ψευδοκώδικα του ΕΑΠ: editor Monaco (ο editor του VS Code) με συντομεύσεις τύπου VS Code,
διερμηνέας, debugger (βήμα-βήμα, breakpoints, πίσω), έλεγχος λαθών, λεξικό και μετάφραση σε C.
Στατική σελίδα: `index.html` (ο Monaco φορτώνεται από CDN· αν δεν φορτώσει, η σελίδα πέφτει σε απλό editor).

- `src/` — lexer, parser, έλεγχος, διερμηνέας, C generator, λεξικό, UI του διερμηνέα
- `src/ide/` — head/CSS/markup (`head.html`) και λογική του IDE (`app.js`)
- `build.py` — συναρμολογεί τα `src/` στη σελίδα του διερμηνέα
- `build_ide.py` — τυλίγει τη σελίδα του διερμηνέα με το IDE και βγάζει το τελικό `index.html`
- `logo/` — λογότυπο (SVG, PNG, web icons, οδηγός `logo-guide.html`)
- `favicon.*`, `apple-touch-icon.png`, `icon-*.png`, `site.webmanifest` — εικονίδια του site

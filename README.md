<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="logo/svg/lockup-horizontal-reversed.svg">
    <img src="logo/svg/lockup-horizontal.svg" alt="Ψευδοκώδικας ΕΑΠ" height="64">
  </picture>
</p>

<p align="center">
  A browser IDE for the Greek pseudocode taught in ΕΑΠ's ΠΛΗ10 course.<br>
  Run it step by step, convert it to C, and compile that C without leaving the page.
</p>

<p align="center">
  <a href="https://pseudocode-eap.panosgeor.app/"><b>Website</b></a> ·
  <a href="https://pseudocode-eap.panosgeor.app/ide/"><b>Open the IDE</b></a> ·
  <a href="README.el.md">Ελληνικά</a>
</p>

![Each pseudocode line lights up together with the C line it becomes, then the algorithm runs and prints an average of 7.25](docs/demo.gif)

## What it does

- **Runs pseudocode.** Step in, over, out and *back*, with breakpoints, live variables, the call stack, the heap and an automatic trace table.
- **Converts it to C the way the course does.** Comments stay next to their statements, variables become lowercase and constants become `#define`.
- **Compiles and runs C.** Use the generated code or write your own, with interactive `scanf` input.
- **Explains mistakes in Greek.** This covers pseudocode errors, common compiler errors, and C runtime errors such as an out-of-bounds index, with the line number.

No account and no server: programs are saved in your browser and your code never leaves it.

<details>
<summary><b>Screenshots</b></summary>
<br>

| Debugging a bubble sort | A C array index out of bounds |
| --- | --- |
| ![The IDE paused on line 17, showing the array and variables](assets/debugger.webp) | ![A C program stopped on line 10 with a Greek explanation](assets/c-error.webp) |

</details>

## How the conversion works

| Pseudocode | C | Why |
| --- | --- | --- |
| `ΜΕΧΡΙ (N > 0) AND (N <= 20)` | `while (n <= 0 \|\| n > 20);` | "Repeat until" becomes "do while", so the condition flips |
| `ΓΙΑ I := 1 ΕΩΣ N` … `P[I]` | `for (i = 0; i < N; i++)` … `p[i]` | C arrays start at 0 |
| `X := S / N` | `x = (float)s / n;` | Integer division would drop the decimals |
| `ΥΠΟΛΟΓΙΣΕ SWAP(%A, %B)` | `swap(&a, &b);` | Output parameters become pointers |

## Run it locally

You need Python 3, and nothing to install.

```bash
git clone https://github.com/PanosGeor12/eap-pseudocode.git
```

```bash
cd eap-pseudocode
```

```bash
python3 -m http.server 8000
```

Open <http://localhost:8000>. Opening the files directly won't work, because the C compiler runs in web workers that need `http`.

The editor and the fonts load from a CDN. The first C run also downloads the compiler, about 27 MB.

## How it is built

Plain JavaScript with no framework and no npm install. The landing page demo and the IDE share one engine.

```mermaid
flowchart LR
  P[Pseudocode] --> L[Lexer] --> A[Parser] --> K[Checker]
  K --> I[Interpreter + debugger]
  K --> G[C generator] --> C[C code]
  O[Your own .c] --> C
  C --> W["Clang + LLD<br/>(WebAssembly worker)"] --> R["WASI runner<br/>(worker)"]
```

Two details worth a look:

- **Interactive input without special headers.** When a C program needs input it doesn't have, the runner stops, asks for a line, then replays the program from the start and hides output already shown. See [`ide/run-worker.js`](ide/run-worker.js).
- **C errors with line numbers.** The compiler adds bounds, NULL and division checks, and a small shim reports the failing source line to the page. See [`ide/cc-worker.js`](ide/cc-worker.js).

```text
index.html          landing page
assets/core.js      shared engine (generated)
ide/index.html      the IDE (generated)
ide/*-worker.js     C compiler and program runner
src/c1…c6_*.js      lexer, parser, checker, interpreter, C generator, glossary
src/ui_*.js, ide/   IDE interface
examples/           pseudocode and C examples
build.py            builds the generated files
```

## Contributing

Bug reports are most useful with the pseudocode that triggers them: [open an issue](https://github.com/PanosGeor12/eap-pseudocode/issues).

To change the code, edit `src/` or `examples/` rather than the generated files, then rebuild:

```bash
python3 build.py
```

## Credits

[Clang/LLD for WebAssembly](https://github.com/YoWASP/clang) by YoWASP, the [Monaco editor](https://github.com/microsoft/monaco-editor), and the [Commissioner](https://fonts.google.com/specimen/Commissioner) and [JetBrains Mono](https://www.jetbrains.com/lp/mono/) typefaces.

This is an independent tool, not an official product of the Hellenic Open University (ΕΑΠ).

import json,subprocess,re
import os
W=os.path.dirname(os.path.abspath(__file__))+'/'
U='/mnt/user-data/uploads/Συμπληρωματικό Υλικό/'
def eap(p): return subprocess.check_output(['iconv','-f','ISO-8859-7','-t','UTF-8',U+p]).decode('utf8').replace('\r\n','\n').strip()+'\n'
ex={}
ex['Fibonacci — Εβδ. 7']={'code':open(W+'examples/fibonacci.txt',encoding='utf8').read(),'input':'10'}
ex['Δύναμη με αναδρομή — Εβδ. 9']={'code':open(W+'examples/dynami.txt',encoding='utf8').read(),'input':'2 10'}
ex['Μέγιστα με απαλοιφή γραμμών/στηλών — Εβδ. 6']={'code':open(W+'examples/megisto.txt',encoding='utf8').read(),'input':'5 3 9 1 7 2 8 4 6 10 11 12'}
ex['Υποπρογράμματα και πίνακες — Εβδ. 8']={'code':open(W+'examples/t3.txt',encoding='utf8').read().strip()+'\n','input':'1 2 3 4 5 6 7 8 9 9 8 7 6 5 4 3 2 1'}
ex['Bubble sort — Εβδ. 9']={'code':'''ΑΛΓΟΡΙΘΜΟΣ BUBBLE_SORT
ΣΤΑΘΕΡΕΣ
  N = 6;
ΔΕΔΟΜΕΝΑ
  P: ARRAY [1..N] OF INTEGER;
  I, K, TEMP: INTEGER;
ΑΡΧΗ
  ΓΙΑ I := 1 ΕΩΣ N ΕΠΑΝΑΛΑΒΕ
    ΤΥΠΩΣΕ ("Δώσε τον ", I, "ο αριθμό: ");
    ΔΙΑΒΑΣΕ (P[I])
  ΓΙΑ-ΤΕΛΟΣ;
  ΓΙΑ I := 1 ΕΩΣ N-1 ΕΠΑΝΑΛΑΒΕ
    ΓΙΑ K := N ΕΩΣ I+1 ΜΕ ΒΗΜΑ -1 ΕΠΑΝΑΛΑΒΕ
      ΕΑΝ (P[K] < P[K-1]) ΤΟΤΕ
        TEMP := P[K];
        P[K] := P[K-1];
        P[K-1] := TEMP
      ΕΑΝ-ΤΕΛΟΣ
    ΓΙΑ-ΤΕΛΟΣ
  ΓΙΑ-ΤΕΛΟΣ;
  ΤΥΠΩΣΕ ("Ταξινομημένος πίνακας: ");
  ΓΙΑ I := 1 ΕΩΣ N ΕΠΑΝΑΛΑΒΕ
    ΤΥΠΩΣΕ (P[I], " ")
  ΓΙΑ-ΤΕΛΟΣ;
  ΤΥΠΩΣΕ (EOLN)
ΤΕΛΟΣ
''','input':'3 2 8 7 5 1'}
ex['Εξάσκηση: βρες τα λάθη (σύνταξη)']={'code':'''ΑΛΓΟΡΙΘΜΟΣ ΛΑΘΗ1
ΔΕΔΟΜΕΝΑ
  I, S: INTEGER;
ΑΡΧΗ
  S := 0;
  ΓΙΑ I := 1 ΕΩΣ 10 ΕΠΑΝΑΛΑΒΕ
    S := S + I
  ΤΥΠΩΣΕ (S);
  ΕΑΝ S = 55 ΑΛΛΙΩΣ
    ΓΡΑΨΕ ("σωστό")
  ΕΑΝ-ΤΕΛΟΣ
ΤΕΛΟΣ
''','input':''}
ex['Εξάσκηση: βρες τα λάθη (τύποι, δηλώσεις)']={'code':'''ΑΛΓΟΡΙΘΜΟΣ ΛΑΘΗ2
ΣΤΑΘΕΡΕΣ
  N = 5;
ΔΕΔΟΜΕΝΑ
  I, S: INTEGER;
  X: REAL;
  P: ARRAY [1..N] OF INTEGER;
ΑΡΧΗ
  S := 0;
  ΓΙΑ I := 1 ΕΩΣ N ΕΠΑΝΑΛΑΒΕ
    P[I] := I * 2;
    S := S + P[I]
  ΓΙΑ-ΤΕΛΟΣ;
  X := S / 2;
  S := X;
  ΤΥΠΩΣΕ (Y);
  P[0] := 1;
  ΕΝΟΣΩ (S > 0) ΕΠΑΝΑΛΑΒΕ
    ΤΥΠΩΣΕ (S)
  ΕΝΟΣΩ-ΤΕΛΟΣ
ΤΕΛΟΣ
''','input':''}
ex['Εξάσκηση: σφάλμα εκτέλεσης (όρια πίνακα)']={'code':'''ΑΛΓΟΡΙΘΜΟΣ ΛΑΘΗ3
ΔΕΔΟΜΕΝΑ
  A: ARRAY [1..3] OF INTEGER;
  I: INTEGER;
ΑΡΧΗ
  ΓΙΑ I := 1 ΕΩΣ 4 ΕΠΑΝΑΛΑΒΕ
    A[I] := I * 2;
    ΤΥΠΩΣΕ (A[I], EOLN)
  ΓΙΑ-ΤΕΛΟΣ
ΤΕΛΟΣ
''','input':''}

ex['Εξάσκηση: Bayes — τεστ COVID-19 (n διαδοχικά τεστ)']={'code':'''ΑΛΓΟΡΙΘΜΟΣ COVID_BAYES
ΣΤΑΘΕΡΕΣ
  P0 = 0.01;      /* επιπολασμός (προηγούμενη πιθανότητα) */
  SENS = 0.95;    /* ευαισθησία  P(Θ|Υ)  */
  SPEC = 0.98;    /* ειδικότητα  P(Α|Ν)  */
ΔΕΔΟΜΕΝΑ
  N, I, TYPOS: INTEGER;
  P, PTEST: REAL;
ΑΡΧΗ
  ΤΥΠΩΣΕ ("Τύπος (1 = θετικά τεστ, 2 = αρνητικά τεστ): ");
  ΔΙΑΒΑΣΕ (TYPOS);
  ΤΥΠΩΣΕ ("Πλήθος διαδοχικών τεστ n: ");
  ΔΙΑΒΑΣΕ (N);
  P := P0;
  ΓΙΑ I := 1 ΕΩΣ N ΕΠΑΝΑΛΑΒΕ
    ΕΑΝ TYPOS = 1 ΤΟΤΕ
      /* P(Θ|Υ) = P(Υ|Θ)·P / [P(Υ|Θ)·P + P(Υ|Α)·(1−P)],  P(Υ|Α) = 1−SPEC */
      PTEST := SENS * P + (1 - SPEC) * (1 - P);
      P := SENS * P / PTEST
    ΑΛΛΙΩΣ
      /* P(Θ|Ν) = P(Ν|Θ)·P / [P(Ν|Θ)·P + P(Ν|Α)·(1−P)],  P(Ν|Θ) = 1−SENS */
      PTEST := (1 - SENS) * P + SPEC * (1 - P);
      P := (1 - SENS) * P / PTEST
    ΕΑΝ-ΤΕΛΟΣ;
    ΤΥΠΩΣΕ ("Μετά το τεστ ", I, ": P(νόσος) = ", P, EOLN)
  ΓΙΑ-ΤΕΛΟΣ
ΤΕΛΟΣ
''','input':'1 3'}
ex['Λίστες: ταξινομημένη εισαγωγή κόμβων — Εβδ. 26']={'code':'''ΑΛΓΟΡΙΘΜΟΣ ΤΑΞΙΝΟΜΗΜΕΝΗ_ΛΙΣΤΑ
ΤΥΠΟΙ
  ΚΟΜΒΟΣ:
    ΤΙΜΗ: INTEGER;
    ΕΠΟΜΕΝΟΣ: POINTER[ΚΟΜΒΟΣ];
ΔΕΔΟΜΕΝΑ
  ΚΕΦΑΛΗ, ΝΕΟΣ, CUR, PRE: POINTER[ΚΟΜΒΟΣ];
  X, K: INTEGER;
ΑΡΧΗ
  ΚΕΦΑΛΗ := NIL;
  ΓΙΑ K := 1 ΕΩΣ 5 ΕΠΑΝΑΛΑΒΕ
    ΔΙΑΒΑΣΕ (X);
    ΥΠΟΛΟΓΙΣΕ ΔΗΜΙΟΥΡΓΗΣΕ-ΚΟΜΒΟ (ΝΕΟΣ);
    ΝΕΟΣ^.ΤΙΜΗ := X;
    CUR := ΚΕΦΑΛΗ;
    PRE := NIL;
    /* βρες τη θέση εισαγωγής */
    ΕΝΟΣΩ (CUR <> NIL) AND (CUR^.ΤΙΜΗ < X) ΕΠΑΝΑΛΑΒΕ
      PRE := CUR;
      CUR := CUR^.ΕΠΟΜΕΝΟΣ
    ΕΝΟΣΩ-ΤΕΛΟΣ;
    ΝΕΟΣ^.ΕΠΟΜΕΝΟΣ := CUR;
    ΕΑΝ PRE = NIL ΤΟΤΕ
      ΚΕΦΑΛΗ := ΝΕΟΣ
    ΑΛΛΙΩΣ
      PRE^.ΕΠΟΜΕΝΟΣ := ΝΕΟΣ
    ΕΑΝ-ΤΕΛΟΣ
  ΓΙΑ-ΤΕΛΟΣ;
  ΤΥΠΩΣΕ ("Ταξινομημένη λίστα: ");
  CUR := ΚΕΦΑΛΗ;
  ΕΝΟΣΩ CUR <> NIL ΕΠΑΝΑΛΑΒΕ
    ΤΥΠΩΣΕ (CUR^.ΤΙΜΗ, " ");
    CUR := CUR^.ΕΠΟΜΕΝΟΣ
  ΕΝΟΣΩ-ΤΕΛΟΣ;
  ΤΥΠΩΣΕ (EOLN)
ΤΕΛΟΣ
''','input':'5 2 8 1 9'}
ex['Στοίβα με δείκτες (push / pop) — Εβδ. 27']={'code':'''ΑΛΓΟΡΙΘΜΟΣ ΣΤΟΙΒΑ
ΤΥΠΟΙ
  ΚΟΜΒΟΣ:
    ΤΙΜΗ: INTEGER;
    ΚΑΤΩ: POINTER[ΚΟΜΒΟΣ];
ΔΕΔΟΜΕΝΑ
  ΚΟΡΥΦΗ, Τ: POINTER[ΚΟΜΒΟΣ];
  I: INTEGER;
ΑΡΧΗ
  ΚΟΡΥΦΗ := NIL;
  /* push των 10, 20, 30 */
  ΓΙΑ I := 1 ΕΩΣ 3 ΕΠΑΝΑΛΑΒΕ
    ΥΠΟΛΟΓΙΣΕ ΔΗΜΙΟΥΡΓΗΣΕ-ΚΟΜΒΟ (Τ);
    Τ^.ΤΙΜΗ := I * 10;
    Τ^.ΚΑΤΩ := ΚΟΡΥΦΗ;
    ΚΟΡΥΦΗ := Τ
  ΓΙΑ-ΤΕΛΟΣ;
  /* pop μέχρι να αδειάσει */
  ΕΝΟΣΩ ΚΟΡΥΦΗ <> NIL ΕΠΑΝΑΛΑΒΕ
    ΤΥΠΩΣΕ ("pop: ", ΚΟΡΥΦΗ^.ΤΙΜΗ, EOLN);
    ΚΟΡΥΦΗ := ΚΟΡΥΦΗ^.ΚΑΤΩ
  ΕΝΟΣΩ-ΤΕΛΟΣ
ΤΕΛΟΣ
''','input':''}
core=''.join(open(W+'src/'+f+'.js',encoding='utf8').read()+'\n' for f in ['c1_lexer','c2_parser','c3_check','c4_interp','c5_cgen','c6_dict'])
exs='const EXAMPLES='+json.dumps(ex,ensure_ascii=False).replace('</','<\\/')+';\n'
html=open(W+'src/ui_head.html',encoding='utf8').read()+core+exs+open(W+'src/ui_script.js',encoding='utf8').read()+'\n'+open(W+'src/ui_extra.js',encoding='utf8').read()+'\n</script></body></html>\n'
import os;pass
open(W+'index.html','w',encoding='utf8').write(html)
print(len(html))

#include <stdio.h>
#define N 5

/* Άσκηση: το πρόγραμμα σταματά με σφάλμα. Βρες γιατί. */
int main()
{
    int a[N], i;

    for (i = 1; i <= N; i++) {
        a[i] = i * i;
        printf("%d\n", a[i]);
    }
    return 0;
}

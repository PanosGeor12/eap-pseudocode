#include <stdio.h>
#include <stdlib.h>
#define N 5  /* πλήθος βαθμών */

int main()
{
    float vathmos[N], sum;
    int i;

    sum = 0;
    for (i = 0; i < N; i++) {
        printf("Βαθμός %d: ", i + 1);
        scanf("%f", &vathmos[i]);
        sum = sum + vathmos[i];
    }
    printf("Μέσος όρος: %.2f\n", sum / N);
    return 0;
}

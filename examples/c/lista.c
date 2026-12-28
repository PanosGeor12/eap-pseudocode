#include <stdio.h>
#include <stdlib.h>

struct kombos {
    int timh;
    struct kombos *next;
};

/* προσθέτει κόμβο στην αρχή της λίστας */
void eisagogi(struct kombos **head, int x)
{
    struct kombos *p;

    p = (struct kombos *)malloc(sizeof(struct kombos));
    p->timh = x;
    p->next = *head;
    *head = p;
}

int main()
{
    struct kombos *head, *p;
    int i;

    head = NULL;
    for (i = 1; i <= 5; i++) {
        eisagogi(&head, i * 10);
    }
    p = head;
    while (p != NULL) {
        printf("%d ", p->timh);
        p = p->next;
    }
    printf("\n");
    return 0;
}

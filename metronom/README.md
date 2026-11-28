# Metrònom

Web app molt simple: un metrònom amb clic digital i pols visible. És un fitxer únic, sense
dependències ni pas de compilació, per facilitar la prova de sincronització entre Linux i
Windows. Funciona sense connexió.

Està unit a l'app de l'afinador: la icona de diapasó de la barra superior obre
`../tuner/dist/index.html` i, si s'hi arriba des de l'afinador, torna a la seva
arrel. Quan s'obre dins de la PWA de l'afinador (`<base>/metronom/`), la icona
porta a l'afinador publicat. L'afinador té la icona del metrònom a la barra superior.

## Ús

Obre `index.html` amb qualsevol navegador modern (doble clic a Windows o `xdg-open index.html`
a Linux) i prem **Inicia**.

Controls:

- **+ / −**, el lliscador o les fletxes amunt/avall: ajusten el tempo entre 30 i 300 BPM.
- **Espai**: inicia o atura el metrònom.
- **T** o el botó *Toca 4 cops*: marca el tempo a cop de dit (mitjana dels últims intervals).
- **Compàs**: 2/4, 3/4, 4/4 o 6/8; el primer temps es marca amb un clic més agut.
- **Volum**: controla el nivell del clic.

El so es genera amb l'API Web Audio directament al dispositiu; no es descarrega cap fitxer
d'àudio i no s'envia res a la xarxa.

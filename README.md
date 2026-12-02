# Min kælder

Et privat dashboard over vinsamlingen, bygget på dine data fra CellarTracker. Du registrerer fortsat alt i CellarTracker. Dashboardet læser kun.

**Der ligger ingen kælderdata i dette repository.** Repositoriet er offentligt. Dataene ligger enten i din egen Google Drive (automatisk synkronisering) eller kun i din browser (manuel import).

## Indhold

| Fane | Hvad den gør |
|---|---|
| Overblik | Nøgletal, vintype, regioner, druer, producenter, årgange og beregnede observationer |
| Samling | Søgbar beholdning grupperet pr. producent (fold ud for detaljer) |
| Udforsk | Geografi, druer (inkl. drue › regioner og region › druer) og producenter; klik på alt for en profil |
| Udvikling & værdi | Andele og antal over årene (farve, vintype, druer m.m.), lagkage for et valgt år, gennemsnitspris pr. købt flaske, priser og værdi i € eller kr. |
| Cellar Lab | Fri analysebygger, bredde/dybde, vertikaler, horisontaler, årgangsunivers, diversitet, sjældne kombinationer |
| Vinkort | Overskueligt vinkort (land › region › producent › vin) med antal; udskriv eller gem som PDF |
| Mad og vin | Find de flasker i kælderen, der passer til en ret, med slidere og hurtigvalg (uden AI) |
| Data & synk (tandhjulet) | Status, import, importlog, producentgrupper, weekendlokationer, valuta, sikkerhedskopi, kontroltal |

Globale filtre (lokation, land, region, producent, drue, farve, vintype, årgang, pris, størrelse, forhandler m.fl.) gælder på alle sider. Flere valg inden for samme filter er »eller«, på tværs er »og«, og hvert filter kan vendes til »udelad valgte«.

Producentgruppen *Ganevat* samler »Jean-François Ganevat« og »Anne et Jean-François Ganevat«. Flere grupper kan oprettes under Data & synk.

## Sådan åbner du det

Dashboardet kører direkte i browseren uden server. Med GitHub Pages slået til for repositoriet er adressen:

```
https://larsespost-code.github.io/kaelder/
```

Siden er sat til ikke at blive indekseret af søgemaskiner. Den indeholder ingen data, før du selv forbinder den.

## Automatisk opdatering fra CellarTracker (anbefalet)

CellarTracker har en officiel eksportadresse (`xlquery.asp`). Et lille Google Apps Script i din egen Google-konto henter dine tabeller derfra hver nat og ved »Opdater nu«, gemmer dem i en privat Drive-mappe og udleverer dem kun til dashboardet, når det sender din hemmelige nøgle. Ingen computer skal stå tændt.

1. Gå til <https://script.google.com>, vælg **Nyt projekt**, og kald det »Min kælder«.
2. Slet indholdet i `Code.gs`, og indsæt hele [`apps-script/Kaelder.gs`](apps-script/Kaelder.gs). Gem.
3. Klik på tandhjulet **Projektindstillinger** › **Scriptegenskaber** › **Tilføj scriptegenskab**:
   - `CT_USER`: dit CellarTracker-brugernavn
   - `CT_PASS`: din CellarTracker-adgangskode
4. Vælg funktionen `setup` i menuen foroven, og tryk **▶ Kør**. Godkend adgangen (Drive, eksterne forespørgsler, tidsudløser). Loggen viser din **dashboard-nøgle** og hvilke tabeller der blev hentet.
5. **Implementer** › **Ny implementering** › type **Webapp**. *Kør som:* Mig. *Hvem har adgang:* Alle. Kopiér webapp-URL'en, der slutter på `/exec`.
6. Åbn dashboardet › **Data & synk** › indsæt URL og nøgle › **Gem og hent**. Gør det samme på mobilen.

Herefter opdateres dashboardet hver nat ca. kl. 6 dansk tid. Det er ikke realtid.

Scriptet henter tabellerne `List` (beholdning, med lokation), `Inventory` (individuelle flasker), `Purchase` (køb), `Consumed` (afgang), `Notes` (smagninger) og `Pending`. Hvad din konto faktisk giver adgang til, og om dato, forhandler og lokation er udfyldt, ses under **Data & synk › Datakilder**. De funktioner, der mangler data, viser det i stedet for at gætte.

**Sikkerhed:** Adgangskoden ligger kun i Scriptegenskaber i din egen Google-konto og sendes kun til cellartracker.com over HTTPS. CellarTrackers eksport tager brugernavn og adgangskode i adressen; Google logger ikke adressen i scriptets log, men CellarTracker kan have den i sine egne serverlogs. Webappen svarer ikke uden nøglen. Vil du have en ny nøgle, så kør `nyNoegle` og indsæt den nye i dashboardet.

**Hvis noget går galt:**

- *Login udløbet eller adgangskode ændret:* ret `CT_PASS` i Scriptegenskaber. Næste synk virker igen.
- *Synkroniseringen fejler:* dashboardet viser »ikke opdateret« og bruger seneste gode data. Se årsagen i importloggen under Data & synk.
- *Stort fald i beholdningen:* hvis en eksport pludselig har under halvdelen af flaskerne, lægges den til godkendelse i stedet for at erstatte beholdningen. Godkend den under Data & synk, hvis den er rigtig.
- *Nye versioner af scriptet:* indsæt den nye kode, gem, og vælg **Implementer › Administrer implementeringer › Rediger › Ny version**. URL'en forbliver den samme.

## Manuel import (virker altid)

I CellarTracker: **My Cellar › Wines › Export › CSV** (desktop-browser). Vælg filen under **Data & synk › Importér filer**. Du kan vælge flere filer på én gang (Individual Bottles, Purchased, Consumed); filtypen genkendes automatisk. Dashboardet viser kontroltal og observeret ændring, og du godkender, før den erstatter beholdningen. Filerne gemmes kun i den browser, du importerer i. Brug **Sikkerhedskopi** for at flytte dem til en anden enhed.

## Historik

Ved hver import eller synkronisering, hvor beholdningen har ændret sig, gemmes en dateret observation. Dermed bygges udviklingen op fra første import. Forskellen mellem to observationer er en nettoændring (køber du tre og drikker to, ses +1), så den præsenteres aldrig som køb eller forbrug. Rigtige købs- og forbrugstrends kommer fra CellarTrackers `Purchase`- og `Consumed`-tabeller.

## Mad og vin

Beskriv retten med hurtigvalg (fx Ceviche, Oksesteg, Indisk karry) eller ved at vælge hovedingrediens, tilberedning og smag, og finjustér tyngde, fedme, syre, chili og sødme med slidere. Listen viser med det samme de flasker i de valgte lokationer, der passer bedst, med en kort begrundelse.

Der bruges ingen sprogmodel. Hver vin får en skønnet smagsprofil (fylde, syre, tannin, sødme, aromatik, fad/oxidation, bobler) ud fra vintype, drue, region og navn, og vinene scores efter klassiske parringsprincipper (syre mod fedme og syre, tannin mod protein og fedt, ingen tannin mod chili og fisk, sødme mod chili og dessert, bobler mod salt og fedme) og klassiske kombinationer. Profilerne er skøn over stilen, ikke beskrivelser af den enkelte flaske. Reglerne ligger i `js/pairing.js`.

Apps Scriptet har stadig et generisk AI-mellemled (`action: 'llm'`), men dashboardet bruger det ikke længere.

## Teknik

- `index.html`: layout og stil
- `js/core.js`: indlæsning af CSV (Windows-1252 eller UTF-8, decimalkomma), normalisering, filtre, målinger
- `js/ui.js`: diagrammer og tabeller (ren SVG/HTML, ingen biblioteker)
- `js/pages.js`: siderne
- `js/app.js`: datakilder, navigation, filterlinje, import
- `apps-script/Kaelder.gs`: synkronisering og madmatch

Ingen afhængigheder ud over skrifttyper fra Google Fonts.

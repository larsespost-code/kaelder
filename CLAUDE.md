# Lars' vine (kaelder)

Statisk dashboard på GitHub Pages (`main`, roden) + Google Apps Script (`apps-script/Kaelder.gs`) i ejerens Google-konto.

- Ved ændringer: opdater samme versionsnummer tre steder: `?v=` på script-tags og `window.APP_V` i `index.html`, og `version.json`. Appen tjekker `version.json` og genindlæser sig selv, når der er en ny udgave (telefoner cacher ellers gammel kode).
- Apps Scriptet kan kun opdateres af ejeren (indsæt kode + Implementer › Administrer implementeringer › Ny version). Undgå ændringer i det; AI-instruktioner hører til i `js/ai.js`. Hvis scriptet skal ændres, så sig det før, og hold dashboardet bagudkompatibelt.
- AI går gennem `action: 'llm'` i scriptet (generisk mellemled). Gemini-standard er Flash-Lite; `gemini-flash-latest` hang uden svar fra Apps Script (nov. 2026).
- Ingen kælderdata i repoet (offentligt). `*.csv` er ignoreret.

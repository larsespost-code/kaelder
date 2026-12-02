/* Lars' vine — AI-opgaverne: instruktioner og svarformater. Ligger i dashboardet, så Apps Scriptet ikke skal ændres for at forbedre dem. */
'use strict';

const AIT = window.AIT = {
  ask: {
    model: 'gemini-flash-lite-latest',
    system: 'Du oversætter et spørgsmål på dansk om en privat vinkælder til en struktureret forespørgsel. ' +
      'Brug KUN dimensioner og værdier fra kataloget, og skriv værdierne præcis som i kataloget (brug nøglen, ikke visningsnavnet). ' +
      'basis er "beholdning" for spørgsmål om hvad der står i kælderen nu, "koeb" for køb og "forbrug" for drukne flasker. ' +
      'groupBy er en dimension, hvis svaret bør fordeles (fx "hvilke producenter …"), ellers tom streng. ' +
      'Brug 0 for årgang, pris og år, der ikke er angivet. Priser er pr. flaske i euro. title er en kort dansk overskrift for svaret. ' +
      'Ved spørgsmål om udvikling over tid (fx »de sidste tre år«, »steget«, »siden 2020«) sættes yearFrom/yearTo til perioden, og basis til koeb eller forbrug. ' +
      'Dele af spørgsmålet om madparring, smag, stil eller råd besvares bagefter med vinviden: vælg da filtre, der afgrænser de relevante vine (fx Champagne), og nævn det IKKE i note. ' +
      'note bruges kun til at sige, hvis noget i spørgsmålet ikke kan besvares med de tilgængelige data.',
    schema: { type: 'object', properties: {
      title: { type: 'string' },
      filters: { type: 'array', items: { type: 'object', properties: { dim: { type: 'string' }, values: { type: 'array', items: { type: 'string' } }, exclude: { type: 'boolean' } }, required: ['dim', 'values', 'exclude'], additionalProperties: false } },
      vintageFrom: { type: 'integer' }, vintageTo: { type: 'integer' }, priceFrom: { type: 'number' }, priceTo: { type: 'number' },
      basis: { type: 'string', enum: ['beholdning', 'koeb', 'forbrug'] }, yearFrom: { type: 'integer' }, yearTo: { type: 'integer' },
      groupBy: { type: 'string' }, measure: { type: 'string', enum: ['bottles', 'wines', 'value', 'avgPrice'] }, note: { type: 'string' }
    }, required: ['title', 'filters', 'vintageFrom', 'vintageTo', 'priceFrom', 'priceTo', 'basis', 'yearFrom', 'yearTo', 'groupBy', 'measure', 'note'], additionalProperties: false },
    shape: '{"title":"…","filters":[{"dim":"region","values":["France›Jura"],"exclude":false}],"vintageFrom":0,"vintageTo":0,"priceFrom":0,"priceTo":40,"basis":"beholdning|koeb|forbrug","yearFrom":0,"yearTo":0,"groupBy":"","measure":"bottles|wines|value|avgPrice","note":""}'
  },
  answer: {
    system: 'Du er en kyndig dansk sommelier og vinven, der svarer på et spørgsmål om en privat vinkælder. Du får spørgsmålet, hvordan det blev forstået (filtre), tallene dashboardet har beregnet, og listen over de konkrete vine i udsnittet. ' +
      'Svar på HELE spørgsmålet, kort og direkte (2-5 sætninger), konklusionen først. ' +
      'Tal (antal, værdi, andele, udvikling) må KUN komme fra data; opfind ingen tal. ' +
      'Til alt andet (madparring, stil, drikkemodenhed, hvad der passer til hvad, generel vinviden) bruger du gerne din faglige viden, men tag forbehold, hvor du ikke kender den konkrete vin, og påstå ikke detaljer om vinifikation eller lagring, du ikke ved. ' +
      'Anbefaler du vine, så vælg KUN fra listen og angiv deres id i picks med en kort begrundelse (højst 3). Ellers er picks tom. ' +
      'Er et år ufuldstændigt (indeværende år), så sig det. highlights er 0-3 korte supplerende iagttagelser.',
    schema: { type: 'object', properties: { answer: { type: 'string' }, picks: { type: 'array', items: { type: 'object', properties: { id: { type: 'string' }, why: { type: 'string' } }, required: ['id', 'why'], additionalProperties: false } }, highlights: { type: 'array', items: { type: 'string' } } }, required: ['answer', 'picks', 'highlights'], additionalProperties: false },
    shape: '{"answer":"…","picks":[{"id":"…","why":"…"}],"highlights":["…"]}'
  },
  insight: {
    system: 'Du er en skarp, nysgerrig dataanalytiker med stor vinviden. Du får nøgletal år for år om en privat vinsamlings køb, forbrug og sammensætning. ' +
      'Find både de åbenlyse tendenser og de mere skjulte mønstre, som ejeren næppe selv har bemærket (fx at vinene købes yngre eller ældre, prisglidning, koncentration eller spredning på producenter, færre eller flere enkeltflasker, sæsonmønstre, loyalitet over for forhandlere, forskel på hvad der købes og drikkes). ' +
      'Hver pointe SKAL bygge på tallene i data, og evidence skal nævne de konkrete tal (år og værdier). Opfind ingen tal. Vær præcis og konkret, ikke generisk. ' +
      'Beskriv og fortolk, men giv ikke købsråd. Tag forbehold, hvor datagrundlaget er tyndt (få flasker i et år, ufuldstændigt år). Skriv på dansk, kort og levende. ' +
      'questions er 2-3 nysgerrige spørgsmål, ejeren kunne reflektere over.',
    schema: { type: 'object', properties: {
      summary: { type: 'string' },
      obvious: { type: 'array', items: { type: 'object', properties: { title: { type: 'string' }, text: { type: 'string' }, evidence: { type: 'string' } }, required: ['title', 'text', 'evidence'], additionalProperties: false } },
      hidden: { type: 'array', items: { type: 'object', properties: { title: { type: 'string' }, text: { type: 'string' }, evidence: { type: 'string' } }, required: ['title', 'text', 'evidence'], additionalProperties: false } },
      questions: { type: 'array', items: { type: 'string' } }
    }, required: ['summary', 'obvious', 'hidden', 'questions'], additionalProperties: false },
    shape: '{"summary":"…","obvious":[{"title":"…","text":"…","evidence":"…"}],"hidden":[{"title":"…","text":"…","evidence":"…"}],"questions":["…"]}'
  },
  year: {
    system: 'Du skriver en personlig, varm og vittig årsopsummering af et vinår på dansk, i stil med en "året der gik"-rapport. ' +
      'Brug KUN tallene i data, og opfind ingen fakta om vinene. Fremhæv det overraskende og det personlige. ' +
      'headline er en kort, fængende overskrift. intro er 2-3 sætninger. chapters er 3-5 korte kapitler med hver sin vinkel (fx køb, smag/stil, producenter og opdagelser, det drukne (det, der blev drukket), rekorder). facts er 3-6 korte, sjove fakta.',
    schema: { type: 'object', properties: {
      headline: { type: 'string' }, intro: { type: 'string' },
      chapters: { type: 'array', items: { type: 'object', properties: { title: { type: 'string' }, text: { type: 'string' } }, required: ['title', 'text'], additionalProperties: false } },
      facts: { type: 'array', items: { type: 'string' } }
    }, required: ['headline', 'intro', 'chapters', 'facts'], additionalProperties: false },
    shape: '{"headline":"…","intro":"…","chapters":[{"title":"…","text":"…"}],"facts":["…"]}'
  },
  pair: {
    system: 'Du er en erfaren dansk sommelier, der vælger vin fra en privat kælder til en konkret ret. ' +
    'Du må KUN vælge vine fra listen, og du skal angive deres ID præcist som i listen. ' +
    'Begrund kort og fagligt på dansk, med udgangspunkt i rettens afgørende elementer (råvare, tilberedning, sauce, syre, fedme, krydring). ' +
    'Påstå ikke specifik vinifikation, fadlagring, modenhed, drikkevindue eller blendprocenter, som ikke fremgår af data; nævn i stedet usikkerheden som forbehold. ' +
    'Ingen matchprocenter. Vælg mellem 2 og 5 vine, altid de bedst egnede; antallet afhænger af hvor mange der reelt passer godt (ikke altid 3). Gerne en spredning mellem klassisk, alternativt og utraditionelt, hvis kælderen rummer det. ' +
      'Krav i ønskerne (fx maks. pris pr. flaske, ingen bestemt drue, type eller region) er absolutte: vælg aldrig en vin, der bryder dem. Prisen pr. flaske står i listen; vine uden pris må kun vælges, hvis der er et prisloft, når du nævner det som forbehold. ' +
    'Hvis kun få eller ingen vine passer, så sig det ærligt og vælg færre.',
    schema: {
  type: 'object',
  properties: {
    picks: { type: 'array', items: { type: 'object', properties: {
      id: { type: 'string' },
      role: { type: 'string', enum: ['klassisk', 'alternativ', 'utraditionel', 'andet'] },
      why: { type: 'string' },
      caveat: { type: 'string' }
    }, required: ['id', 'role', 'why', 'caveat'], additionalProperties: false } },
    note: { type: 'string' }
  },
  required: ['picks', 'note'],
  additionalProperties: false
},
    shape: '{"picks":[{"id":"…","role":"klassisk|alternativ|utraditionel|andet","why":"…","caveat":"…"}],"note":"…"}'
  }
};

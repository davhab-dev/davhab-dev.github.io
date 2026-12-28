# Přechod mzdové kalkulačky na rok 2027

Kalkulačka pro standardní pracovní poměr má volbu mzdového roku 2026 nebo 2027; výchozí režim volí pravidla podle kalendářního roku v pásmu Europe/Prague. Poslední okamžik s pravidly 2026 je 31. 12. 2026 22:59:59 UTC; 23:00 UTC je už 1. 1. 2027 v Praze. Rok parametrů je vidět u výsledku. Pro prosincovou mzdu vyplacenou v lednu se změna týká mzdového období, nikoli data, kdy byla výplata připsána.

| Měsíční parametr | 2026 | 2027 |
| --- | ---: | ---: |
| Hranice zálohy mezi 15 % a 23 % | 146 901 Kč | 154 989 Kč |
| Nejnižší příjem pro daňový bonus na děti | 11 200 Kč | 12 450 Kč |
| Minimální vyměřovací základ zdravotního pojištění | 22 400 Kč | 24 900 Kč |
| Sleva na studenta, je-li nárok | 0 Kč | 335 Kč |

Stejně jako původní verze výpočet nezahrnuje doplatky zdravotního pojištění do minima, souběhy pracovních poměrů ani individuální výjimky. Školkovné je roční položka, ne součást běžné měsíční zálohy; v kalkulačce není.

Podklady: [nařízení vlády 177/2026 Sb.](https://e-sbirka.gov.cz/sb/2026/177), jeho [důvodová zpráva](https://e-sbirka.gov.cz/sb/2026/177?zalozka=duvodovazprava), [minimální mzda 2027](https://e-sbirka.gov.cz/sb/2026/171), [Finanční správa k měsíční záloze a bonusu](https://financnisprava.gov.cz/cs/dane/dane/dan-z-prijmu/zamestnanci-zamestnavatele/obecne-informace) a [Finanční správa ke slevě na studenta](https://app.fs.gov.cz/dotazy-verejnosti/dotaz/nove-danove-atributy-v-jmhz-od-roku-2027-5311).

## Ověření před nasazením

- `node --test mzda/tests/calculator.test.cjs` ověřuje obě sady pravidel, obě cesty výpočtu a hranice přechodu.
- Technický audit lze v pracovním checkoutu simulovat příkazem `PYTHONPATH=mzda/scripts python -c "from check_sources import main,datetime; main(datetime.fromisoformat('2026-12-31T23:00:00+00:00'))"`. Zapíše stavové soubory v tomto checkoutu; simulovaný stav se nenasazuje.
- Částka 154 989 Kč = 3 × 51 663 Kč. Audit ověřuje vzorec měsíční zálohy ve Finanční správě a roční podklady ČSSZ pro každý rok, včetně skutečného výpočtu součinu. Minimum 12 450 Kč = 24 900 / 2. Kontroluje se rovněž sazba pojistného a minima podle VZP. Všechny výsledky jsou oddělené podle roku; chybějící nebo rozporný podklad vyvolá varování, nikoli automatickou změnu částek.
- Po nasazení zkontrolovat zveřejněný stav a skutečný naplánovaný běh v GitHub Actions nezávisle na tom, zda změna v repozitáři vyvolala kontrolu.

Dne 28. 12. 2026 bylo ověřeno 27 kontrol pro rok 2026 a 29 kontrol pro rok 2027, všech 13 regresních testů i interaktivní výpočet obou let v mobilním a desktopovém Chromiu, včetně půlnočního přepnutí, ručního výběru roku, studentské slevy a stavového upozornění.

# Handleiding — Audio Workflow Ordering Tool

---

## Voor studenten

### De oefening maken

1. Open de opdracht in Canvas
2. De tool laadt automatisch in de opdracht
3. Kies een scenario via het paneel rechts (of het scenario is vooraf ingesteld)
4. Sleep de componenten vanuit de **kaartenbak** naar de **signaalketen**
5. Zet de componenten in de juiste volgorde van boven naar onder
6. Klik **Controleer antwoord**

### Feedback begrijpen

Na het controleren kleurt elke positie:

- **Groen** — correct geplaatst
- **Oranje** — eerste foutpunt (hier gaat het mis)
- **Rood** — incorrect

De tool gebruikt **breekpunt-logica**: alles vóór de eerste fout telt volledig mee. Eén fout in het midden maakt niet alles fout.

Onder de keten zie je ook per **segment** (bv. Bronsignaal, Verwerking, Weergave) of dat deel correct is.

### Score

Je score wordt automatisch ingediend in het Canvas gradeboek zodra je op "Controleer antwoord" klikt. Je hoeft niets extra te doen.

### Opnieuw proberen

Klik op **Opnieuw starten** om de oefening opnieuw te doen. Je kan meerdere keren proberen — de laatste score wordt bijgehouden.

### Geluid

Rechtsboven staat een schakelaar voor geluid. Zet dit uit als je in een stille omgeving werkt.

---

## Voor docenten

### Docentenpaneel openen

Open de opdracht in Canvas als docent — je wordt automatisch naar het docentenpaneel geleid in plaats van de studentenview.

### Scenario's beheren

**Tabblad "Scenario's beheren"**

Hier zie je alle beschikbare scenario's:
- **Standaard** scenario's zijn ingebouwd en kunnen niet verwijderd worden
- **Eigen** scenario's zijn door jou aangemaakt

Via de **Kopieer link** knop kan je een directe link naar een specifiek scenario kopiëren om aan studenten te geven.

### Nieuw scenario aanmaken

**Tabblad "Nieuw scenario"**

1. **Titel** — korte naam voor het scenario (bv. "PA-installatie sporthal")
2. **Beschrijving** — de opdrachttekst die studenten zien
3. **Onderdelen toevoegen** — klik "+ Onderdeel toevoegen" voor elk component
   - Vul de naam in (bv. "Microfoon")
   - Optioneel: voeg een toelichting toe die studenten kunnen bekijken via de info-knop
4. **Juiste volgorde** — sleep de onderdelen in de correcte volgorde
5. **Segmenten** (optioneel) — groepeer onderdelen voor gedetailleerde feedback:
   ```
   Bronsignaal: Microfoon, XLR-kabel
   Verwerking: Voorversterker, Mengpaneel
   Weergave: Eindversterker, Luidspreker
   ```
6. Klik **Scenario opslaan**

**Let op:** je velden worden automatisch bewaard terwijl je typt. Als je de pagina herlaadt, staan ze er nog.

### Resultaten bekijken

**Tabblad "Resultaten"**

Klik op **Vernieuwen** om de laatste inzendingen te laden. Per student zie je:
- Gebruikers-ID
- Welk scenario gemaakt
- Score in procent
- Tijdstip van inzending

### Specifiek scenario koppelen aan opdracht

Als je wil dat studenten direct een bepaald scenario zien zonder te moeten kiezen, voeg dan een aangepast veld toe bij de app-configuratie in Canvas:

```
custom_scenario_id=live-basis
```

De beschikbare scenario-ID's zijn:
- `live-basis` — Live signaalketen basis
- `monitor` — Monitorroute artiest
- `daw` — DAW opname & postproductie
- ID's van eigen scenario's vind je via de "Kopieer link" knop

---

## Ingebouwde scenario's

### Live signaalketen — basis
Een artiest treedt op. Volledige signaalketen van bron tot publiek.

Componenten: Microfoon → XLR-kabel → Voorversterker → Mengpaneel → Eindversterker → Luidspreker

### Monitorroute artiest
De zanger wil zichzelf horen via een wedge-monitor.

Componenten: Zangmicrofoon → Stagebox → FOH-mengpaneel → Aux-send → Monitor-versterker → Wedge-monitor

### DAW opname & postproductie
Van opname tot afgeleverd product.

Componenten: Gain staging → Opname → Bewerken & tuning → Mixen → Mastering → Exporteren

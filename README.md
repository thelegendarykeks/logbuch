# Logbuch

Persönliches Logbuch auf Deutsch: Gym, Tagebuch, Gewohnheiten, Tracker und ein Analyse-Dashboard.

- `index.html`: App (Vanilla-JavaScript, ohne Build-Schritt)
- `analyse.js`: Analyse-Dashboard inklusive Korrelationen

Die App wurde als Claude-Artifact gebaut. Sie speichert lokal im Browser (`localStorage`) und synchronisiert über die `db`-Funktion der Artifact-Plattform, sofern verfügbar. Außerhalb von Claude läuft sie nur mit lokalem Speicher; die Sicherung geht über den Tab „Daten“.

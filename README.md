# Kaffee-Karten für Home Assistant

Dashboardkarten für Espresso: Bohnen und Rezepte anzeigen, Bezüge mit Ampel-Reglern eintragen.

## Karten

- `custom:kaffee-karte-v2` – Bohnen-Datenbank in der Kartenkonfiguration (`bohnen[]` mit `bester`, `naechster`, `ziele`, `bezuege`): Rezept, Ablauf, Durchlauf-Diagramm, Frische ab Röstdatum, Bezüge mit Ampel.
- `custom:kaffee-eingabe` – Bezug eintragen: Bohne, Getränk, Brühmodus, Sieb, Dosis, Sprühstöße, Mahlgrad, Temperatur, Gramm in der Tasse, Pumpenzeit, erste Tropfen, Volumen, Milchtemperatur, Geschmack (Säure, Bitterkeit, Süße, Körper, Kratzig, Gesamturteil), Notiz. Speichern über ein Skript in eine To-do-Liste.

## Installation (Home Assistant 2026.11 und neuer)

Einstellungen → Marketplace → „Aus Link hinzufügen“ → Link zu diesem Repository einfügen → Typ „Dashboard“ → installieren → Browser neu laden.

## Voraussetzungen in Home Assistant

Helfer `input_select.kaffee_bohne`, `input_select.kaffee_getrank`, `input_select.kaffee_bruhmodus`, `input_select.kaffee_sieb`, `input_number.kaffee_*` (dosis, spruhstosse, mahlgrad, temperatur, gramm_tasse, pumpenzeit, erste_tropfen, volumen, milchtemperatur, saure, bitterkeit, susse, korper, adstringenz, gesamturteil), `input_text.kaffee_notiz`, Skript `script.kaffee_bezug_speichern` und To-do-Liste `todo.kaffee_bezuge`.

Zielbereiche (Ampel) liest die Karte aus einer Karte im selben Stapel, deren Konfiguration `bohnen[]` mit `ziele`, `bester` und `naechster` enthält.

## Datenschutz

Der Code enthält keine persönlichen Daten. Bohnen, Rezepte und Bezüge liegen ausschließlich in der eigenen Home-Assistant-Instanz.

# Dashboard Native

Persönliches iPhone-Dashboard. Ausgangspunkt ist [der vorhandene Expo Snack](https://snack.expo.dev/@builtwithyr/dashboard). Das Projekt übernimmt sein Layout, den Hell- und Dunkelmodus sowie die Portfolio- und GitHub-Kacheln. Die Portfolio-Kachel zeigt den Demo-Wert aus dem Snack. Die GitHub-Kachel ist weiterhin ein Platzhalter für eine spätere App-Funktion.

## Web-App

Öffne [Mein Dashboard](https://buildwithyr.github.io/Dashboard-Native/). In Safari am iPhone wählst du im Teilen-Menü **Zum Home-Bildschirm**. Wenn Safari **Als Web-App öffnen** anbietet, lass die Option aktiviert.

Kalender und Erinnerungen verlinken im Browser zu iCloud.com. Akkustand, Stromsparmodus und der Haptiktest stehen in der nativen iOS-App zur Verfügung.

GitHub Pages veröffentlicht nach jedem Push auf `main` automatisch den Expo-Web-Build aus `dist/`. Der Workflow lässt sich im Actions-Tab auch manuell starten. Der Basispfad in `app.json` entspricht dem Repository-Namen.

```sh
npm ci
npm run build:web
```

## Expo Go

```sh
npm ci
npx expo start --go
```

Scanne den QR-Code mit der iPhone-Kamera. Das iPhone braucht eine Expo-Go-Version, die SDK 56 unterstützt. Läuft das Projekt auf einem anderen Netzwerk, ist `npx expo start --go --tunnel` die kostenlose Alternative, sofern das Netzwerk den Tunnel zulässt. Der QR-Code gilt, solange Metro läuft.

Expo Go kann Akkustand, Stromsparmodus und die drei Haptik-Stufen testen. iOS kann Haptik unter anderem im Stromsparmodus und bei deaktivierten Systemhaptiken unterdrücken. Kalender und Erinnerungen zeigen in Expo Go einen Hinweis zum Entwicklungsbuild.

## Apple Kalender und Erinnerungen

Für die echten Daten ist ein eigener iOS-Build erforderlich. Mit einem Mac, Xcode und einem Apple-Konto lässt sich der Build lokal auf dem eigenen iPhone testen. Unterstützt das verfügbare Signing-Team die erforderlichen Fähigkeiten, kann Xcodes kostenloses Personal Team dafür verwendet werden. Die kostenpflichtige Apple-Developer-Mitgliedschaft für Cloud-Signierung oder TestFlight gehört nicht zum aktuellen Projekt.

Die App öffnet die Berechtigungsdialoge erst nach „Zugriff erlauben“. Sie zeigt bis zu acht Termine für die kommenden sieben Tage und bis zu acht offene Erinnerungen, sortiert nach Fälligkeit. Geräteinformationen, Termine und Erinnerungen werden im Arbeitsspeicher gehalten und von der App weder hochgeladen noch dauerhaft gespeichert. Die App schreibt keine Kalender- oder Erinnerungsdaten.

## Native Erweiterungen

Die Gerätezugriffe liegen in `src/`. Die Darstellung verarbeitet die Ergebnisse der Adapter und enthält keine Zugriffslogik für native Dienste.

- **Apple Health** – eigenen HealthKit-Adapter ergänzen. Zuerst Datentypen festlegen und erst dann lesenden Zugriff und das HealthKit-Entitlement im eigenen Build konfigurieren.
- **Face ID** – `expo-local-authentication` mit eigener Berechtigungsbeschreibung ergänzen. Die Freigabe am Dashboard-Einstieg prüfen und die Apple-Panels erst nach erfolgreicher Authentifizierung einhängen.
- **Widgets** – WidgetKit-Erweiterung über `expo-widgets` ergänzen. Vor dem Signing die unterstützten Capabilities prüfen. Das Widget soll nur explizit ausgewählte Zusammenfassungen erhalten, eigene Berechtigungen bleiben in der Haupt-App.

## Prüfen

```sh
npm run typecheck
npm run lint
npx expo export --platform ios
```

Für den Gerätetest im eigenen iOS-Build beide Berechtigungen einzeln zulassen und verweigern. Danach die App erneut öffnen, die Berechtigungen in iOS ändern und kontrollieren, dass die Anzeige beim Wechsel in den Vordergrund aktualisiert wird.

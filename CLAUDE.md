# Kuutiokoulu

Verkkosovellus, joka opettaa 3x3-kuution ratkaisun GANin Bluetooth-kuutiolla. Käyttöliittymä on suomeksi ja pystynäytölle.

## Komennot
- `npm install`
- `node build.mjs` rakentaa yhden tiedoston: `dist/index.html`
- `node test/coach.test.mjs 1000` ratkaisee satunnaisia kuutioita joka tasolla
- `NATIVE=1 node test/ui.test.mjs` ajaa saman testin iOS-äpin Bluetooth-kerroksen (`src/native-ble.js`) läpi
- `node test/ui.test.mjs` ajaa sovelluksen Chromessa valekuutiolla (Chrome: CHROME_PATH tai oletuksena /Applications/Google Chrome.app)

## Rakenne
- `src/logic.js` siirrot, `Guide` (seuraa siirtoja ja korjaa virheet), keskiarvot
- `src/coach.js` opetuksen vaiheet, kaavat ja seuraavan askeleen haku
- `src/view.js` 3D-kuutio, nuoli ja gyroskooppi
- `src/app.js` yhteys ja näkymät
- `src/native-ble.js` iOS-äpissä navigator.bluetooth @capacitor-community/bluetooth-le:n päällä; MAC luetaan mainospaketin valmistajadatasta
- `test/mock.js` valekuutio, joka lähettää salattuja Gen2-paketteja

## Säännöt
- Tila on Kociemba-jono URFDLB. Rungossa U on valkoinen ja F vihreä. Oppilas pitää keltaista ylhäällä.
- Kaavat ovat oppilaan kirjaimin. `toBody` muuttaa ne rungon siirroiksi.
- Älä käytä kaavoissa siirtoja M, r tai x. Kuutio ilmoittaa vain sivujen käännökset.
- Aja molemmat testit ennen julkaisua.

## Julkaisu
Web Bluetooth vaatii HTTPS-osoitteen. iPhonessa sivu toimii Bluefy-selaimessa, jossa on päällä Enable BLE Advertisements.

## iOS-äppi
Capacitor (`ios/`, SPM). `npm run ios` rakentaa dist:n, synkkaa sen äppiin ja avaa Xcoden. Tiimi 2GL44V5VF4, bundle id fi.jonivainio.kuutiokoulu, vain iPhone ja pystynäyttö.
Komentoriviltä puhelimeen: `xcodebuild -project ios/App/App.xcodeproj -scheme App -destination 'id=<UDID>' -allowProvisioningUpdates build` ja `xcrun devicectl device install app`.
Älä lataa mitään App Store Connectiin ilman Jonin lupaa.

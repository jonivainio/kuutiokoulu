# Kuutiokoulu

Verkkosovellus, joka opettaa 3x3-kuution ratkaisun GANin Bluetooth-kuutiolla. Käyttöliittymä on suomeksi ja pystynäytölle.

## Komennot
- `npm install`
- `node build.mjs` rakentaa yhden tiedoston: `dist/index.html`
- `node test/coach.test.mjs 1000` ratkaisee satunnaisia kuutioita joka tasolla
- `node test/ui.test.mjs` ajaa sovelluksen Chromessa valekuutiolla (Chrome: CHROME_PATH tai oletuksena /Applications/Google Chrome.app)

## Rakenne
- `src/logic.js` siirrot, `Guide` (seuraa siirtoja ja korjaa virheet), keskiarvot
- `src/coach.js` opetuksen vaiheet, kaavat ja seuraavan askeleen haku
- `src/view.js` 3D-kuutio, nuoli ja gyroskooppi
- `src/app.js` yhteys ja näkymät
- `test/mock.js` valekuutio, joka lähettää salattuja Gen2-paketteja

## Säännöt
- Tila on Kociemba-jono URFDLB. Rungossa U on valkoinen ja F vihreä. Oppilas pitää keltaista ylhäällä.
- Kaavat ovat oppilaan kirjaimin. `toBody` muuttaa ne rungon siirroiksi.
- Älä käytä kaavoissa siirtoja M, r tai x. Kuutio ilmoittaa vain sivujen käännökset.
- Aja molemmat testit ennen julkaisua.

## Julkaisu
Web Bluetooth vaatii HTTPS-osoitteen. iPhonessa sivu toimii Bluefy-selaimessa, jossa on päällä Enable BLE Advertisements.

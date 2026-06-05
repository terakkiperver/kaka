/**
 * Voice-clone calibration passages: targeted for ~60s natural read-aloud.
 * Shown inline on the recording step and reused as `transcript_text`.
 */
import type { SampleLanguage } from './types';

export const CALIBRATION_SCRIPT_EN = `On a quiet evening, I walked down a small street where warm lights were hanging above every door. The air smelled like rain and bread, and I could hear distant laughter from an open window. A friendly neighbor waved and asked if I had seen the orange cat that always naps near the bakery. I smiled, pointed to the corner bench, and there it was, curled like a tiny cloud. We stood there for a moment, listening to the wind and the soft sound of bicycle bells. Then I continued home, made a cup of tea, and opened the window to let in the cool night air. Before going to sleep, I wrote one simple line in my notebook: today was calm, kind, and full of little wonders.`;

export const CALIBRATION_SCRIPT_TR = `Sakin bir akşamüstü, küçük bir sokakta yürürken her kapının üstünde sıcak ışıkların yandığını gördüm. Havada yağmurdan sonra kalan toprak kokusu vardı ve açık bir pencereden hafif bir kahkaha sesi geliyordu. Karşı komşu bana gülümseyip fırının önünde uyuyan turuncu kediyi görüp görmediğimi sordu. Ben de köşedeki banka işaret ettim; kedi orada, küçük bir bulut gibi kıvrılmış yatıyordu. Bir süre rüzgarın uğultusunu ve uzaktan gelen bisiklet zillerini dinledik. Sonra eve döndüm, kendime bir fincan çay koydum ve serin gece havası içeri girsin diye pencereyi araladım. Uyumadan önce defterime tek bir cümle yazdım: bugün sakin, nazik ve küçük güzelliklerle dolu bir gündü.`;

export const CALIBRATION_SCRIPT_DE = `An einem ruhigen Abend ging ich durch eine kleine Straße, in der über jeder Tür ein warmes Licht hing. Die Luft roch nach Regen und frischem Brot, und aus einem offenen Fenster hörte ich leises Lachen. Eine Nachbarin winkte mir zu und fragte, ob ich die orangefarbene Katze gesehen hätte, die immer vor der Bäckerei schläft. Ich zeigte auf die Bank an der Ecke, und dort lag sie, zusammengerollt wie eine kleine Wolke. Wir blieben kurz stehen und hörten dem Wind und den fernen Fahrradklingeln zu. Danach ging ich nach Hause, machte mir eine Tasse Tee und öffnete das Fenster, damit die kühle Nachtluft hereinkam. Bevor ich schlafen ging, schrieb ich einen Satz in mein Notizbuch: Heute war ein stiller, freundlicher Tag voller kleiner Wunder.`;

export const CALIBRATION_SCRIPT_ES = `En una tarde tranquila caminé por una calle pequeña donde cada puerta tenía una luz cálida. El aire olía a lluvia y a pan recién hecho, y desde una ventana abierta se escuchaba una risa suave. Una vecina me saludó y me preguntó si había visto al gato naranja que siempre duerme cerca de la panadería. Sonreí, señalé el banco de la esquina y allí estaba, hecho una bolita como una nube pequeña. Nos quedamos un momento escuchando el viento y el sonido lejano de las bicicletas. Después seguí a casa, preparé una taza de té y abrí la ventana para que entrara el aire fresco de la noche. Antes de dormir escribí una sola frase en mi cuaderno: hoy fue un día tranquilo, amable y lleno de pequeños milagros.`;

export const CALIBRATION_BY_LANG: Record<SampleLanguage, string> = {
  tr: CALIBRATION_SCRIPT_TR,
  en: CALIBRATION_SCRIPT_EN,
  de: CALIBRATION_SCRIPT_DE,
  es: CALIBRATION_SCRIPT_ES,
};

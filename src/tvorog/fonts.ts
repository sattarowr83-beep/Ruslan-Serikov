import '@fontsource/manrope/500.css';
import '@fontsource/manrope/700.css';
import '@fontsource/manrope/800.css';
import '@fontsource/cormorant-garamond/600.css';
import '@fontsource/cormorant-garamond/700.css';
import '@fontsource/cormorant-garamond/600-italic.css';
import {continueRender, delayRender} from 'remotion';

export const SANS = 'Manrope, Arial, sans-serif';
export const SERIF = '"Cormorant Garamond", Georgia, serif';

const sample = 'АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯабвгдеёжзийклмнопрстуфхцчшщъыьэюя 2024';
const handle = delayRender('Загрузка шрифтов');
Promise.all([
  document.fonts.load(`500 40px Manrope`, sample),
  document.fonts.load(`700 40px Manrope`, sample),
  document.fonts.load(`800 40px Manrope`, sample),
  document.fonts.load(`600 40px "Cormorant Garamond"`, sample),
  document.fonts.load(`700 40px "Cormorant Garamond"`, sample),
  document.fonts.load(`italic 600 40px "Cormorant Garamond"`, sample),
])
  .then(() => continueRender(handle))
  .catch((e) => {
    console.error(e);
    continueRender(handle);
  });

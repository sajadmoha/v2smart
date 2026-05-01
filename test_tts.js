import * as googleTTS from 'google-tts-api';
(async () => {
try {
        const base64AudioArray = await googleTTS.getAllAudioBase64("مرحبا", {
            lang: 'ar',
            slow: false,
            host: 'https://translate.google.com',
            timeout: 10000,
        });

        // Combine base64 pieces and convert to buffer
        const combinedBase64 = base64AudioArray.map(audio => audio.base64).join('');
        const buffer = Buffer.from(combinedBase64, 'base64');
console.log(buffer.length);
} catch (e) {
  console.log(e);
}
})();

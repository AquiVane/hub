import test from 'node:test';
import assert from 'node:assert/strict';
import { driveId, miniaturaDrive, vistaPreviaHtml, esCarpetaDrive, carpetaId, instagramDe, embedInstagram } from '../js/vista-previa-drive.js';
const ID = '1AbCdEfGhIjKlMnOpQrStUv_-9';

test('reconoce los formatos de link de archivo de Drive', () => {
  for (const u of [`https://drive.google.com/file/d/${ID}/view?usp=sharing`, `https://drive.google.com/file/d/${ID}/preview`, `https://drive.google.com/open?id=${ID}`, `https://drive.google.com/uc?export=download&id=${ID}`, `https://drive.google.com/u/0/file/d/${ID}/view`, `https://docs.google.com/document/d/${ID}/edit`, `  https://drive.google.com/file/d/${ID}/view  `]) assert.equal(driveId(u), ID, u);
});
test('no inventa vista previa para lo que no es un archivo de Drive', () => {
  for (const u of ['', null, undefined, 'hola', 'https://drive.google.com/drive/folders/' + ID, 'https://drive.google.com/drive/u/0/folders/' + ID, 'https://www.dropbox.com/s/abc/x.mp4', `https://evil.example/file/d/${ID}/view`, `https://drive.google.com.evil.example/file/d/${ID}/view`, 'javascript:alert(1)', 'https://drive.google.com/file/d/corto/view', 'https://drive.google.com/open?id=<script>']) assert.equal(driveId(u), '', String(u));
  assert.equal(esCarpetaDrive('https://drive.google.com/drive/folders/' + ID), true); assert.equal(esCarpetaDrive(`https://drive.google.com/file/d/${ID}/view`), false);
});
test('miniatura: URL de Drive con ancho acotado', () => {
  assert.equal(miniaturaDrive(`https://drive.google.com/file/d/${ID}/view`), `https://drive.google.com/thumbnail?id=${ID}&sz=w480`);
  assert.match(miniaturaDrive(`https://drive.google.com/file/d/${ID}/view`, 99999), /sz=w1000$/); assert.equal(miniaturaDrive('https://x.invalid'), '');
});
test('HTML: imagen enlazada con aviso de error; carpeta explica; otros links no muestran nada; todo escapado', () => {
  const h = vistaPreviaHtml(`https://drive.google.com/file/d/${ID}/view?a="x"&b=<y>`);
  assert.match(h, /<img src="https:\/\/drive\.google\.com\/thumbnail\?id=/); assert.match(h, /onerror="vpDriveError\(this\)"/); assert.match(h, /referrerpolicy="no-referrer"/); assert.doesNotMatch(h, /<y>|"x"/);
  assert.match(vistaPreviaHtml('https://drive.google.com/drive/folders/' + ID), /embeddedfolderview\?id=1AbCdEfGhIjKlMnOpQrStUv_-9#grid/); assert.equal(vistaPreviaHtml('https://youtube.com/x'), ''); assert.equal(vistaPreviaHtml(''), '');
});

test('carrusel: una carpeta de Drive se reconoce y se muestra como grilla; nada de otros sitios', () => {
  assert.equal(carpetaId(`https://drive.google.com/drive/folders/${ID}?usp=sharing`), ID); assert.equal(carpetaId(`https://drive.google.com/drive/u/1/folders/${ID}`), ID);
  assert.equal(carpetaId(`https://evil.example/drive/folders/${ID}`), ''); assert.equal(carpetaId(`https://drive.google.com/file/d/${ID}/view`), ''); assert.equal(carpetaId('https://drive.google.com/drive/folders/x'), '');
  assert.doesNotMatch(vistaPreviaHtml('https://drive.google.com/drive/folders/' + ID + '?x="><script>'), /<script>/);
});

test('Instagram: reels, posts y tv se reconocen y se muestran con el embed oficial; otros sitios no', () => {
  for (const [u, e] of [['https://www.instagram.com/reel/C8abcDEF123/', 'https://www.instagram.com/reel/C8abcDEF123/embed/'], ['https://instagram.com/reels/C8abcDEF123/?igsh=xyz', 'https://www.instagram.com/reel/C8abcDEF123/embed/'], ['https://www.instagram.com/p/C8abcDEF123/', 'https://www.instagram.com/p/C8abcDEF123/embed/'], ['https://www.instagram.com/cuenta.demo/reel/C8abcDEF123/', 'https://www.instagram.com/reel/C8abcDEF123/embed/'], ['https://www.instagram.com/tv/C8abcDEF123/', 'https://www.instagram.com/reel/C8abcDEF123/embed/']]) assert.equal(embedInstagram(u), e, u);
  for (const u of ['https://www.instagram.com/cuenta.demo/', 'https://instagram.com.evil.example/reel/C8abcDEF123/', 'https://evil.example/instagram.com/reel/C8abcDEF123/', 'javascript:alert(1)', '']) assert.equal(instagramDe(u), null, u);
  const h = vistaPreviaHtml('https://www.instagram.com/reel/C8abcDEF123/?x="><script>'); assert.match(h, /<iframe src="https:\/\/www\.instagram\.com\/reel\/C8abcDEF123\/embed\/"/); assert.doesNotMatch(h, /<script>/);
});

test('visor de Drive (para archivos privados): solo para archivos de drive.google.com', async () => {
  const { visorDrive } = await import('../js/vista-previa-drive.js');
  assert.equal(visorDrive(`https://drive.google.com/open?id=${ID}`), `https://drive.google.com/file/d/${ID}/preview`);
  assert.equal(visorDrive(`https://docs.google.com/document/d/${ID}/edit`), ''); assert.equal(visorDrive('https://drive.google.com/drive/folders/' + ID), ''); assert.equal(visorDrive('https://evil.example/file/d/' + ID), '');
  assert.match(vistaPreviaHtml(`https://drive.google.com/file/d/${ID}/view`), /data-visor="https:\/\/drive\.google\.com\/file\/d\/[^"]+\/preview"/);
});

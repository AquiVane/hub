// Importar Prospección desde CSV (22/12/2026). TODO con datos ficticios.
import test from 'node:test';
import assert from 'node:assert/strict';
import { parsearCsv, filasDesdeCsv, detectarSeparador, plantillaCsv, csvDeFichas, CAB_EXPORT, COLUMNAS } from '../js/prospeccion-csv.js';

const EVID = 'https://ejemplo.invalid/a; https://ejemplo.invalid/b';
const NOTAS = 'ASUNTO: demo\nTexto; segunda línea';

test('caso reportado: CSV con comas y encabezados internos → 6 campos completos (comas, «;» y salto de línea dentro de comillas son contenido)', () => {
  const csv = `negocio,tiene,oportunidad,evidencia,vertical,notas\nDemo,"Tienda; agenda","Mejora, simple","${EVID}","Brújula","${NOTAS}"\n`;
  const r = filasDesdeCsv(csv);
  assert.equal(r.filas.length, 1); assert.equal(r.separador, ',');
  assert.deepEqual(r.filas[0], { negocio: 'Demo', tiene: 'Tienda; agenda', oportunidad: 'Mejora, simple', evidencia: EVID, vertical: 'Brújula', notas: NOTAS });
});

test('el mismo caso con «;», con BOM y fin de línea de Windows (como lo guarda Excel en español)', () => {
  const csv = `\uFEFFnegocio;tiene;oportunidad;evidencia;vertical;notas\r\nDemo;"Tienda; agenda";Mejora, simple;"${EVID}";Brújula;"${NOTAS.replace('\n', '\r\n')}"\r\n`;
  const r = filasDesdeCsv(csv);
  assert.equal(r.separador, ';'); assert.deepEqual(r.filas[0], { negocio: 'Demo', tiene: 'Tienda; agenda', oportunidad: 'Mejora, simple', evidencia: EVID, vertical: 'Brújula', notas: NOTAS }, 'la coma sin comillas NO parte la columna cuando el separador es «;»');
});

test('con separador «,» un «;» sin comillas tampoco parte la columna (antes sí)', () => {
  const r = filasDesdeCsv('negocio,notas\nDemo,uno; dos; tres\n'); assert.deepEqual(r.filas[0], { negocio: 'Demo', notas: 'uno; dos; tres' });
});

test('encabezados del Excel exportado (con tildes y mayúsculas) y BOM: ya no se omiten por «falta el nombre»', () => {
  const csv = '\uFEFFNegocio;Rubro;País;Email comercial;Ya tiene;Evidencia;Vertical;Prioridad;Estado;Preparación;Demo;Canal de envío;WhatsApp verificado;Notas;Cliente (id)\nTienda Demo;Ropa;ar;INFO@Demo.test;Web;"a; b";Brújula;Alta;En conversación;En curso;Demo lista;WhatsApp;Sí;"Nota; larga";c1\n';
  const r = filasDesdeCsv(csv);
  assert.deepEqual(r.filas[0], { negocio: 'Tienda Demo', rubro: 'Ropa', pais: 'ar', emailComercial: 'INFO@Demo.test', tiene: 'Web', evidencia: 'a; b', vertical: 'Brújula', prioridad: 'alta', estado: 'en_conversacion', preparacion: 'en_curso', demoEstado: 'lista', envioCanal: 'whatsapp', whatsappVerificado: true, notas: 'Nota; larga' });
  assert.deepEqual(r.noReconocidas, []);
});

test('tabulador, comillas dobles escapadas, líneas en blanco y última fila sin salto final', () => {
  const r = filasDesdeCsv('negocio\tnotas\n\nDemo\t"dijo ""hola""\ny chau"\n\nOtro\tsin comillas');
  assert.deepEqual(r.filas, [{ negocio: 'Demo', notas: 'dijo "hola"\ny chau' }, { negocio: 'Otro', notas: 'sin comillas' }]);
  assert.equal(detectarSeparador('a\tb\tc'), '\t'); assert.equal(detectarSeparador('"a;b",c'), ',', 'un «;» entre comillas no cuenta');
});

test('celdas vacías no pisan nada (se omiten) y un estado inválido avisa en vez de inventar', () => {
  const r = filasDesdeCsv('Negocio,Estado,Vertical,Canal de envío\nDemo,Cualquier cosa,,—\n');
  assert.deepEqual(r.filas[0], { negocio: 'Demo' }); assert.match(r.avisos[0], /Fila 2.*Cualquier cosa.*Estado/);
});

test('archivos que no se pueden leer con seguridad se rechazan SIN importar nada', () => {
  assert.throws(() => filasDesdeCsv(''), /vacío/);
  assert.throws(() => filasDesdeCsv('nombre completo,telefono\nA,1'), /Negocio/);   // sin columna Negocio (ni alias)
  assert.throws(() => filasDesdeCsv('negocio,notas\nDemo,"comilla sin cerrar\nOtro,x,y,z\n'), /no se puede leer con seguridad|tienen más columnas/);
  assert.throws(() => filasDesdeCsv('negocio,notas\nDemo,a,b,c\n'), /filas 2.*más columnas/);
  assert.deepEqual(filasDesdeCsv('negocio,notas\nDemo,a,,\n').filas, [{ negocio: 'Demo', notas: 'a' }], 'columnas vacías de sobra no molestan');
});

test('alias y columnas desconocidas: se reconocen las comunes y se avisa de las que se ignoran', () => {
  const r = filasDesdeCsv('Nombre;Web;Mail;Color favorito\nDemo;https://ejemplo.invalid;a@demo.test;azul\n');
  assert.deepEqual(r.filas[0], { negocio: 'Demo', sitio: 'https://ejemplo.invalid', emailComercial: 'a@demo.test' }); assert.deepEqual(r.noReconocidas, ['Color favorito']);
});

test('plantilla descargable: abre con BOM, trae las 32 columnas del export y se vuelve a leer sin filas', () => {
  const t = plantillaCsv(); assert.ok(t.startsWith('\uFEFFNegocio;Rubro;')); assert.equal(CAB_EXPORT.length, 32);
  assert.equal(parsearCsv(t).filas[0].length, 32); assert.deepEqual(filasDesdeCsv(t + 'Demo\r\n').filas, [{ negocio: 'Demo' }]);
});

test('IDA Y VUELTA: lo que exporta Prospección (con ; , comillas y saltos de línea) vuelve idéntico al importarlo, con «;» y con «,»', () => {
  const fichas = [
    { negocio: 'Demo Uno', rubro: 'Ropa', ciudad: 'Rosario', pais: 'AR', sitio: 'https://uno.invalid', instagram: 'https://instagram.com/uno', whatsapp: '+5493410000001', whatsappVerificado: true, emailComercial: 'uno@demo.test', emailVerificado: false, fuente: 'Maps', fuenteFecha: '2026-12-01', tiene: 'Tienda; agenda', oportunidad: 'Mejora, simple', evidencia: EVID, vertical: 'Brújula', oferta: 'Web "express"', prioridad: 'alta', estado: 'en_conversacion', preparacion: 'en_curso', demoEstado: 'lista', demoVerificada: true, demoUrl: 'https://demo.invalid/x', envioFecha: '2026-12-10', envioCanal: 'whatsapp', respuestaTexto: 'Dijo: "sí;\nlo veo"', respuestaFecha: '2026-12-11', ultimaFecha: '2026-12-11', proximaAccion: 'Llamar', proximaAccionFecha: '2026-12-20', notas: NOTAS, clienteId: 'c9' },
    { negocio: 'Demo Dos', prioridad: 'media', estado: 'por_verificar', preparacion: 'sin_empezar', demoEstado: 'sin_demo', envioCanal: '', notas: '' },
  ];
  const CAMPOS = COLUMNAS.map(c => c[1]).filter(Boolean);
  const esperado = fichas.map(f => Object.fromEntries(CAMPOS.map(c => [c, f[c]]).filter(([c, v]) => v !== undefined && v !== '' && v !== false && !(c === 'prioridad' && false))));
  for (const sep of [';', ',']) {
    const r = filasDesdeCsv(csvDeFichas(fichas, sep));
    assert.equal(r.separador, sep); assert.equal(r.filas.length, 2); assert.deepEqual(r.noReconocidas, []); assert.deepEqual(r.avisos, []);
    const quitarFalsos = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== false));   // «No» se lee como false; para un alta nueva da igual que falte
    assert.deepEqual(quitarFalsos(r.filas[0]), { ...esperado[0] }); assert.deepEqual(quitarFalsos(r.filas[1]), { negocio: 'Demo Dos', prioridad: 'media', estado: 'por_verificar', preparacion: 'sin_empezar', demoEstado: 'sin_demo' });
  }
});

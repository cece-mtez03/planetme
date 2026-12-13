'use strict';
/* ---------- Estantería de hobbies ----------
   Cada hobby es un objeto dibujado (SVG) sobre un estante; al pulsarlo se abre su tarjeta. */
// clases de color: a = principal, b = claro, c = oscuro, k = tinta, w = marfil, g = verde fijo, s = contorno
const OBJ = {
  books: ['Libros', '<rect class="a s" x="9" y="22" width="12" height="35" rx="2"/><rect class="b s" x="22" y="12" width="13" height="45" rx="2"/><rect class="c s" x="36" y="24" width="11" height="33" rx="2"/><g transform="rotate(12 53 57)"><rect class="a s" x="47" y="24" width="9" height="33" rx="2"/></g><path class="s" fill="none" d="M12 31h6M25 22h7M39 33h5"/>'],
  easel: ['Caballete', '<path class="s" fill="none" d="M20 58l9-20M44 58l-9-20M32 42v16"/><rect class="w s" x="12" y="8" width="40" height="32" rx="2"/><circle class="a" cx="25" cy="19" r="4"/><path class="c" d="M15 38l11-13 8 9 6-6 9 10z"/>'],
  pad: ['Videojuegos', '<rect class="a s" x="5" y="20" width="54" height="28" rx="14"/><path class="w" d="M16 30h4v-4h4v4h4v4h-4v4h-4v-4h-4z"/><circle class="b s" cx="43" cy="30" r="3.4"/><circle class="b s" cx="50" cy="37" r="3.4"/>'],
  guitar: ['Guitarra', '<g transform="rotate(38 32 32)"><rect class="c s" x="29" y="1" width="6" height="28" rx="1.5"/><rect class="k" x="27.500" y="-1" width="9" height="8" rx="2"/><path class="a s" d="M32 22c-8 0-10 5-9 9-5 3-8 8-6 13 2 6 9 8 15 8s13-2 15-8c2-5-1-10-6-13 1-4-1-9-9-9z"/><circle class="k" cx="32" cy="40" r="4.500"/></g>'],
  note: ['Música', '<path class="s" fill="none" d="M24 46V14l26-6v32"/><ellipse class="a s" cx="17" cy="47" rx="8" ry="6"/><ellipse class="a s" cx="43" cy="41" rx="8" ry="6"/>'],
  phones: ['Podcast', '<path class="s" fill="none" d="M12 42v-8a20 20 0 0 1 40 0v8"/><rect class="a s" x="7" y="38" width="13" height="19" rx="5"/><rect class="a s" x="44" y="38" width="13" height="19" rx="5"/>'],
  plant: ['Planta', '<path class="a s" d="M20 40h24l-3 18H23z"/><path class="g s" d="M32 40C32 28 22 22 14 22c0 10 8 18 18 18z"/><path class="g s" d="M32 40c0-14 8-24 18-26 0 12-8 24-18 26z"/><path class="s" fill="none" d="M32 40v-12"/>'],
  yarn: ['Ovillo', '<circle class="a s" cx="30" cy="36" r="20"/><path class="s" fill="none" d="M14 28c10 4 24 4 34-2M12 38c12 4 26 4 38-2M18 50c8 2 18 0 26-6"/><path class="s" fill="none" d="M46 54c8 0 12-6 10-12"/>'],
  lego: ['Lego', '<rect class="a s" x="8" y="30" width="48" height="26" rx="3"/><rect class="a s" x="14" y="22" width="9" height="8" rx="2"/><rect class="a s" x="27" y="22" width="9" height="8" rx="2"/><rect class="a s" x="40" y="22" width="9" height="8" rx="2"/><rect class="b s" x="18" y="8" width="28" height="14" rx="3"/><rect class="b s" x="22" y="2" width="8" height="6" rx="2"/><rect class="b s" x="34" y="2" width="8" height="6" rx="2"/>'],
  nook: ['Book nook', '<rect class="c s" x="6" y="8" width="52" height="50" rx="3"/><rect class="a s" x="14" y="16" width="36" height="34" rx="2"/><path class="b s" d="M20 50V32l6-6 6 6v18zM36 50V36h8v14z"/><circle class="g s" cx="42" cy="24" r="3"/><path class="s" fill="none" d="M26 50v-8M6 58h52"/>'],
  wood3d: ['Puzle 3D de madera', '<path class="c s" d="M32 6 56 18v22L32 52 8 40V18z"/><path class="a s" d="M8 18l24 12 24-12M32 30v22"/><path class="b s" d="M16 26l10 5v10l-10-5zM38 33l10-5v10l-10 5z"/><path class="s" fill="none" d="M20 58h24"/>'],
  puzzle: ['Puzle', '<path class="a s" d="M12 20h14a6 6 0 1 1 12 0h14v14a6 6 0 1 1 0 12v12H38a6 6 0 1 1-12 0H12V46a6 6 0 1 0 0-12z"/>'],
  camera: ['Cámara', '<rect class="a s" x="6" y="20" width="52" height="34" rx="6"/><path class="a s" d="M22 20l4-7h12l4 7"/><circle class="w s" cx="32" cy="37" r="11"/><circle class="c" cx="32" cy="37" r="6"/><circle class="b" cx="50" cy="27" r="2.500"/>'],
  weight: ['Pesas', '<rect class="a s" x="6" y="21" width="10" height="22" rx="3"/><rect class="a s" x="48" y="21" width="10" height="22" rx="3"/><rect class="b s" x="16" y="26" width="5" height="12" rx="1.500"/><rect class="b s" x="43" y="26" width="5" height="12" rx="1.500"/><rect class="c s" x="21" y="29.500" width="22" height="5" rx="2"/>'],
  shoe: ['Zapatilla', '<path class="a s" d="M6 44V22l9 7 8-8 9 8c8 3 18 5 26 12v3z"/><rect class="w s" x="4" y="44" width="56" height="9" rx="4.500"/><path class="s" fill="none" d="M20 26l3 5M27 27l3 5"/>'],
  mug: ['Taza', '<path class="a s" d="M12 24h32v20a12 12 0 0 1-12 12h-8a12 12 0 0 1-12-12z"/><path class="s" fill="none" d="M44 30h5a7 7 0 0 1 0 14h-6M22 8c-3 4 3 6 0 10M32 8c-3 4 3 6 0 10"/>'],
  clap: ['Cine', '<rect class="a s" x="8" y="28" width="48" height="28" rx="3"/><g transform="rotate(-9 8 26)"><rect class="k" x="8" y="14" width="48" height="11" rx="2"/><path class="sw" d="M19 14l-4 11M31 14l-4 11M43 14l-4 11"/></g><path class="w" d="M27 36l12 7-12 7z"/>'],
  tv: ['Tele', '<rect class="a s" x="6" y="12" width="52" height="34" rx="5"/><rect class="w" x="12" y="18" width="40" height="22" rx="2"/><path class="b" d="M12 18h40v8H12z"/><path class="s" fill="none" d="M24 56h16M32 46v10"/>'],
  book: ['Cuaderno', '<rect class="a s" x="12" y="8" width="36" height="48" rx="4"/><path class="s" fill="none" d="M20 8v48"/><path class="w" d="M26 19h16v3H26zM26 27h16v3H26zM26 35h10v3H26z"/><g transform="rotate(32 50 40)"><rect class="b s" x="47" y="20" width="7" height="30" rx="1"/><path class="k" d="M47 50h7l-3.500 7z"/></g>'],
  lotus: ['Loto', '<path class="a s" d="M32 12c9 7 10 18 0 30-10-12-9-23 0-30z"/><path class="b s" d="M30 42C22 40 14 32 12 22c10 0 18 6 18 20z"/><path class="b s" d="M34 42c8-2 16-10 18-20-10 0-18 6-18 20z"/><ellipse class="c s" cx="32" cy="52" rx="20" ry="5"/>'],
  chef: ['Cocina', '<path class="w s" d="M16 36a10 10 0 0 1 4-20 12 12 0 0 1 24 0 10 10 0 0 1 4 20v10H16z"/><rect class="a s" x="16" y="45" width="32" height="11" rx="2"/><path class="s" fill="none" d="M26 28v7M32 27v8M38 28v7"/>'],
  globe: ['Idiomas', '<circle class="a s" cx="32" cy="29" r="20"/><path class="s" fill="none" d="M12 29h40M32 9c-10 12-10 28 0 40M32 9c10 12 10 28 0 40"/><path class="c s" d="M22 53h20l3 6H19z"/>'],
  bike: ['Bici', '<circle class="w s" cx="14" cy="42" r="11"/><circle class="w s" cx="50" cy="42" r="11"/><path class="s" fill="none" d="M14 42l11-19h16l9 19M25 23l9 19H14M22 17h9M41 23l-3-7h7"/><circle class="a" cx="34" cy="42" r="3.500"/>'],
  dice: ['Dados', '<rect class="w s" x="8" y="12" width="36" height="36" rx="7"/><circle class="a" cx="19" cy="23" r="3.200"/><circle class="a" cx="26" cy="30" r="3.200"/><circle class="a" cx="33" cy="37" r="3.200"/><g transform="rotate(14 47 46)"><rect class="a s" x="36" y="34" width="22" height="22" rx="5"/><circle class="w" cx="43" cy="41" r="2.400"/><circle class="w" cx="51" cy="49" r="2.400"/></g>'],
  hills: ['Montaña', '<circle class="b" cx="48" cy="15" r="6"/><path class="a s" d="M3 54L23 18l13 21 8-12 17 27z"/><path class="w" d="M23 18l-6 11 6-3 5 4z"/>'],
  moon: ['Luna', '<path class="a s" d="M42 8a24 24 0 1 0 14 40A20 20 0 0 1 42 8z"/><path class="b" d="M16 12l2 4 4 1-4 1-2 4-2-4-4-1 4-1zM50 46l1.500 3 3 1-3 1-1.500 3-1.500-3-3-1 3-1z"/>'],
  novel: ['Libro', '<rect class="a s" x="13" y="5" width="38" height="52" rx="3"/><rect class="c" x="14" y="6" width="8" height="50" rx="2"/><rect class="w" x="27" y="15" width="19" height="13" rx="2"/><path class="sw" d="M28 38h17M28 44h10"/>'],
  openbook: ['Libro abierto', '<path class="w s" d="M32 14c-6-4-16-5-25-3v39c9-2 19-1 25 3z"/><path class="w s" d="M32 14c6-4 16-5 25-3v39c-9-2-19-1-25 3z"/><path class="s" fill="none" d="M13 22c5-1 10 0 14 2M13 30c5-1 10 0 14 2M37 24c4-2 9-3 14-2M37 32c4-2 9-3 14-2"/><path class="a s" d="M42 11v15l3.500-3 3.500 3V12z"/>'],
  handheld: ['Consola portátil', '<rect class="k s" x="4" y="14" width="56" height="34" rx="8"/><rect class="a s" x="4" y="14" width="13" height="34" rx="6.500"/><rect class="b s" x="47" y="14" width="13" height="34" rx="6.500"/><rect class="w s" x="17" y="17" width="30" height="28" rx="2"/><circle class="w" cx="10.500" cy="26" r="2.600"/><circle class="w" cx="53.500" cy="34" r="2.600"/>'],
  joystick: ['Arcade', '<rect class="a s" x="9" y="38" width="46" height="19" rx="4"/><path class="s" fill="none" d="M32 38V20"/><circle class="b s" cx="32" cy="14" r="9"/><circle class="w s" cx="20" cy="47" r="3.200"/><circle class="w s" cx="32" cy="47" r="3.200"/><circle class="w s" cx="44" cy="47" r="3.200"/>'],
  palette: ['Paleta', '<path class="w s" d="M32 6C16 6 5 17 5 31c0 13 9 26 23 26 5 0 7-4 4-7-3-4 0-8 5-8h9c8 0 13-4 13-11C59 16 47 6 32 6z"/><circle class="a" cx="19" cy="24" r="4.500"/><circle class="b" cx="32" cy="17" r="4.500"/><circle class="c" cx="46" cy="22" r="4.500"/><circle class="k" cx="17" cy="38" r="4"/>'],
  brush: ['Pincel', '<g transform="rotate(38 32 32)"><rect class="c s" x="29" y="2" width="7" height="32" rx="3"/><rect class="w s" x="28" y="30" width="9" height="7"/><path class="a s" d="M28 37h9v5c0 7-2 13-4.500 18C30 55 28 49 28 42z"/></g>'],
  pencils: ['Lápices', '<g transform="rotate(-10 23 34)"><rect class="b s" x="19" y="12" width="7" height="24" rx="1"/><path class="k" d="M19 12l3.500-8 3.500 8z"/></g><rect class="a s" x="29" y="8" width="7" height="28" rx="1"/><path class="k" d="M29 8l3.500-8 3.500 8z"/><g transform="rotate(10 43 34)"><rect class="c s" x="39" y="12" width="7" height="24" rx="1"/><path class="k" d="M39 12l3.500-8 3.500 8z"/></g><path class="w s" d="M14 32h36l-3 25H17z"/><path class="sw" d="M20 42h24"/>'],
  paint: ['Pintura', '<rect class="w s" x="23" y="4" width="18" height="9" rx="2"/><path class="a s" d="M18 13h28l-3 41H21z"/><path class="k s" d="M19 54h26v5H19z"/><path class="sw" d="M25 26h14M25 34h14"/>'],
  scissors: ['Tijeras', '<path class="b s" d="M24 38L46 6l5 3.500L30 42zM40 38L18 6l-5 3.500L34 42z"/><circle class="a s" cx="19" cy="49" r="8"/><circle class="a s" cx="45" cy="49" r="8"/>'],
  vinyl: ['Vinilo', '<circle class="k s" cx="32" cy="32" r="26"/><circle class="a" cx="32" cy="32" r="10"/><circle class="w" cx="32" cy="32" r="2.600"/><path class="sw" d="M12 26a22 22 0 0 1 11-12M52 38a22 22 0 0 1-11 12"/>'],
  mic: ['Micro', '<rect class="a s" x="21" y="4" width="22" height="32" rx="11"/><path class="s" fill="none" d="M13 28v4a19 19 0 0 0 38 0v-4M32 52v7M23 59h18"/><path class="sw" d="M27 13h10M27 20h10M27 27h10"/>'],
  keys: ['Piano', '<rect class="w s" x="5" y="12" width="54" height="40" rx="3"/><path class="s" fill="none" d="M18 36v16M32 36v16M46 36v16"/><rect class="k" x="14" y="12" width="9" height="25" rx="1.500"/><rect class="k" x="28" y="12" width="9" height="25" rx="1.500"/><rect class="k" x="42" y="12" width="9" height="25" rx="1.500"/>'],
  telescope: ['Telescopio', '<g transform="rotate(-24 30 26)"><rect class="c s" x="2" y="21" width="9" height="9" rx="2"/><rect class="a s" x="10" y="18" width="30" height="15" rx="3"/><rect class="b s" x="38" y="14" width="16" height="23" rx="3"/></g><path class="s" fill="none" d="M30 36l-9 22M30 36l9 22M30 36v22"/>'],
  candle: ['Vela', '<path class="a s" d="M32 5c7 6 7 11 0 15-7-4-7-9 0-15z"/><path class="s" fill="none" d="M32 20v5"/><rect class="w s" x="20" y="25" width="24" height="32" rx="3"/><path class="b" d="M21 34c4 4 8 4 11 0 3 4 7 4 11 0v-5H21z"/>'],
  laptop: ['Portátil', '<rect class="a s" x="11" y="10" width="42" height="30" rx="3"/><rect class="w" x="15" y="14" width="34" height="22" rx="1"/><path class="s" fill="none" d="M21 21l4 4-4 4M29 29h9"/><path class="c s" d="M3 44h58l-4 9H7z"/>'],
  paw: ['Mascota', '<path class="a s" d="M32 28c-9 0-16 8-16 15 0 6 5 8 9 7 3-1 5-2 7-2s4 1 7 2c4 1 9-1 9-7 0-7-7-15-16-15z"/><ellipse class="a s" cx="12" cy="30" rx="5" ry="7" transform="rotate(-18 12 30)"/><ellipse class="a s" cx="24" cy="15" rx="5" ry="7.500"/><ellipse class="a s" cx="40" cy="15" rx="5" ry="7.500"/><ellipse class="a s" cx="52" cy="30" rx="5" ry="7" transform="rotate(18 52 30)"/>'],
  cards: ['Cartas', '<g transform="rotate(-14 24 34)"><rect class="w s" x="9" y="10" width="28" height="42" rx="4"/><circle class="k" cx="23" cy="31" r="3.500"/></g><g transform="rotate(12 42 34)"><rect class="w s" x="27" y="10" width="28" height="42" rx="4"/><path class="a s" d="M41 25c-3-5-10-2-7 4l7 8 7-8c3-6-4-9-7-4z"/></g>'],
  heart: ['Corazón', '<path class="a s" d="M32 57C9 41 5 29 9 19c4-9 17-9 23 2 6-11 19-11 23-2 4 10 0 22-23 38z"/><path class="sw" d="M16 22c2-4 6-4 9-1"/>'],
  gift: ['Regalo', '<rect class="a s" x="10" y="28" width="44" height="28" rx="3"/><rect class="b s" x="7" y="19" width="50" height="10" rx="3"/><path class="w s" d="M32 19v37"/><path class="b s" d="M32 19c-9-13-20-7-11 0zM32 19c9-13 20-7 11 0z"/>'],
  star: ['Estrella', '<path class="a s" d="M32 5l8 16.500 18 2.500-13 12.500 3 18L32 46l-16 8.500 3-18L6 24l18-2.500z"/>']
};
const OBJ_RULES = [ // palabras clave → objeto (lo más concreto primero)
  [/biblioteca|libros|comic|manga|novela grafica/, 'books'], [/novela|\blibro\b|club de lectura|audiolibro/, 'novel'], [/leer|lectura|leyendo/, 'openbook'],
  [/acuarela|oleo|\bpintar\b|pintura|\barte\b|mandala/, 'palette'], [/lienzo|cuadro|caballete/, 'easel'], [/colorear|dibujar|dibujo|sketch|ilustrar|boceto|dibujos/, 'pencils'],
  [/caligrafia|lettering|pincel|bullet journal/, 'brush'], [/bricolaje|\bdiy\b|restaurar|decorar|pintar paredes/, 'paint'], [/manualidad|collage|scrapbook|recortar|origami|papiroflexia/, 'scissors'],
  [/switch|nintendo|portatil|3ds|steam deck/, 'handheld'], [/arcade|recreativa|retro|pacman/, 'joystick'], [/videojuego|consola|playstation|ps5|xbox|gaming|partida|minecraft|zelda/, 'pad'],
  [/guitarra|ukelele|violin|bateria/, 'guitar'], [/piano|teclado|organo/, 'keys'], [/cantar|karaoke|micro|stand up|monologo/, 'mic'], [/vinilo|discos|\bdj\b/, 'vinyl'], [/musica|instrumento|componer/, 'note'],
  [/podcast|escuchar/, 'phones'], [/jardin|plantas|huerto|regar|cultivar/, 'plant'], [/tejer|ganchillo|crochet|bordar|coser|costura|macrame|punto de cruz|calceta|lana/, 'yarn'],
  [/lego|bloques de construccion|construcciones|playmobil|duplo/, 'lego'], [/book ?nook|nook|diorama|miniatura|casita de libros/, 'nook'], [/3d|maqueta|robotime|ensamblar/, 'wood3d'], [/puzzle|rompecabezas|crucigrama|sudoku|murdoku|pasatiempo|sopa de letras/, 'puzzle'], [/fotografia|fotos|\bfoto\b|revelar/, 'camera'], [/gimnasio|\bgym\b|pesas|crossfit|entrenar|fuerza/, 'weight'],
  [/correr|running|trotar|padel|tenis|futbol|baloncesto|escalada|nadar|natacion|patinar/, 'shoe'], [/ciclismo|bici/, 'bike'], [/estrellas|astronomia|telescopio|cielo/, 'telescope'],
  [/velas|aromaterapia|incienso|relajar|relax|banera|bano/, 'candle'], [/programar|codigo|\bweb\b|ordenador|blog|disenar|diseno|edicion|editar/, 'laptop'],
  [/mascota|perro|gato|veterinari/, 'paw'], [/cartas|poker|solitario|tarot|baraja/, 'cards'], [/juegos? de mesa|parchis|ajedrez|domino|dados|rol\b/, 'dice'],
  [/regalo|cumple|sorpresa|fiesta/, 'gift'], [/pareja|\bcita\b|familia|voluntariado|amor|abuela|abuelo/, 'heart'],
  [/\bcafe\b|amigos|amigas|quedar|llamar|\bte\b|infusion|merienda|desayuno/, 'mug'], [/pelicula|\bpeli\b|cine|documental|serie|netflix|anime/, 'clap'], [/\btele\b|television|\btv\b|youtube|tiktok|redes sociales/, 'tv'],
  [/escribir|diario|journaling|poesia|relato|apuntes/, 'book'], [/yoga|pilates|estiramiento|meditar|meditacion|mindfulness|respiracion|spa\b|masaje|skincare|mascarilla|autocuidado|bailar|baile|zumba/, 'lotus'],
  [/cocinar|cocina|reposteria|hornear|receta|tarta/, 'chef'], [/idioma|ingles|frances|aleman|italiano|duolingo|curso|aprender|estudiar|japones|coreano/, 'globe'],
  [/senderismo|excursion|montana|\bruta\b|trekking|pasear|paseo|caminar|\bandar\b|naturaleza/, 'hills'], [/siesta|descansar|dormir|dormir/, 'moon']
];
const OBJ_COLORS = [['#E8C9BB', 'Melocotón'], ['#9289B5', 'Lavanda'], ['#A8C8B4', 'Salvia'], ['#9BB8D6', 'Cielo'], ['#EBD9A0', 'Mantequilla'], ['#D9A0B4', 'Rosa'], ['#F0A98C', 'Coral'], ['#7FA8A0', 'Menta']];
function objOf(a) {
  if (a.obj && OBJ[a.obj]) return a.obj;
  const n = norm(a.name || '');
  for (const [re, id] of OBJ_RULES) if (re.test(n)) return id;
  return a.stack === REST_CAT ? 'moon' : 'star';
}
function shadeHex(hex, amt) { // amt > 0 aclara hacia blanco, amt < 0 oscurece
  const n = parseInt(hex.slice(1), 16), t = amt < 0 ? 0 : 255, p = Math.abs(amt);
  const ch = s => Math.round(((n >> s) & 255) + (t - ((n >> s) & 255)) * p);
  return '#' + [16, 8, 0].map(s => ch(s).toString(16).padStart(2, '0')).join('');
}
function objColor(a) { return /^#[0-9a-f]{6}$/i.test(a.ocolor || '') ? a.ocolor : catColor(a.stack); }
function objStyle(a) { const c = objColor(a); return `--oc:${c};--oc2:${shadeHex(c, .5)};--oc3:${shadeHex(c, -.28)}`; }
const objSvg = (id, cls = '') => `<svg class="ob ${cls}" viewBox="-4 -4 72 72" aria-hidden="true" focusable="false">${(OBJ[id] || OBJ.star)[1]}</svg>`;
const hobbyView = () => { try { return localStorage.getItem('planetme-hview') === 'list' ? 'list' : 'shelf'; } catch (e) { return 'shelf'; } };

function objBtn(a) {
  const done = logsOf(a.id).some(l => l.date === today()), sel = same(ui.shelfSel, a.id);
  return `<button type="button" class="obj${sel ? ' sel' : ''}" style="${objStyle(a)}" data-act="shelf-pick" data-id="${esc(a.id)}" aria-pressed="${sel}" aria-label="${esc(a.name)}" title="${esc(a.name)}">${objSvg(objOf(a))}${done ? '<i class="obj-ok" aria-hidden="true">✓</i>' : ''}<span class="obj-lab">${esc(a.name)}</span></button>`;
}
function shelfSheet(a) {
  const wk = weekCount(a.id), g = goalOf(a), id = esc(a.id), ll = a.listId && byId(data.lists, a.listId);
  const it = pickItem(a, 'shelf'), editing = same(ui.editActivity, a.id), tn = logsOf(a.id).filter(l => l.date === today()).length;
  return `<div class="shelf-sheet" role="dialog" aria-label="${esc(a.name)}" style="${objStyle(a)}">
    <button type="button" class="sheet-x" data-act="shelf-close" aria-label="Cerrar">×</button>
    ${editing ? activityEditForm(a) : `
    <div class="sheet-head">${objSvg(objOf(a), 'big')}<div><h3>${esc(a.name)}</h3>
      <p>${esc(a.minutes)} min · Energía ${esc(a.energy.toLowerCase())}${g ? ` · objetivo ${g}/semana` : ''}</p>
      <p class="trk-line">Esta semana: ${wk}${g ? '/' + g : ''} · última vez: ${ago(lastDone(a.id))}${tn ? ` · hoy ✓${tn > 1 ? ' ×' + tn : ''}` : ''}</p></div></div>
    ${ll ? `<p class="sheet-item">${it ? `☰ <b>${esc(it.i.text)}</b> <button type="button" class="text-button" data-act="item-swap" data-id="i|shelf">🎲 Otra</button>` : `<span class="muted">☰ ${esc(ll.name)}: nada pendiente</span>`}
      <button type="button" class="chip list-chip" data-act="hobby-list" data-id="${id}" aria-expanded="${same(ui.hobbyList, a.id)}">Ver «${esc(ll.name)}» ${same(ui.hobbyList, a.id) ? '▴' : '▾'}</button></p>${same(ui.hobbyList, a.id) ? miniList(ll) : ''}` : ''}
    <div class="sheet-actions"><button type="button" class="primary small" data-act="plan-hobby-auto" data-id="${id}"${it ? ` data-item="${esc(it.l.id + '|' + it.i.id)}"` : ''}>▶ Hacer ahora</button><button type="button" class="primary small ghost" data-act="hobby-plan" data-id="${id}">▦ Agendar</button><button type="button" class="primary small ghost" data-act="log-hobby" data-id="${id}">✓ Hecho hoy</button></div>
    ${same(ui.hobbyPlan, a.id) ? hobbyPlanForm(a) : ''}
    <div class="sheet-more"><button type="button" class="text-button" data-act="edit-activity" data-id="${id}">✎ Editar</button><button type="button" class="text-button danger" data-act="del-activity" data-id="${id}">× Eliminar</button></div>`}
  </div>`;
}
function shelfHtml() {
  const per = window.innerWidth >= 760 ? 6 : 4;
  const out = orderedCats().map(cat => {
    const acts = data.activities.filter(a => a.stack === cat && hobbyVisible(a));
    if (!acts.length) return '';
    const rows = []; for (let i = 0; i < acts.length; i += per) rows.push(acts.slice(i, i + per));
    return `<section class="bc-sec" style="--cc:${catColor(cat)}"><h3 class="bc-title"><i></i>${esc(cat)}</h3><div class="bookcase">${rows.map(r => `<div class="shelf" style="--n:${per}">${r.map(objBtn).join('')}</div>`).join('')}</div></section>`;
  }).join('');
  const sel = byId(data.activities, ui.shelfSel);
  return `<div class="shelves">${out || (data.activities.length ? '<section class="panel"><p class="empty">No hay hobbies que coincidan.</p></section>' : '<section class="panel"><p class="empty">Tu estantería está vacía. Añade tu primer hobby aquí abajo y aparecerá como un objeto.</p></section>')}</div>${sel ? shelfSheet(sel) : ''}`;
}
function viewToggle() {
  const v = hobbyView();
  return `<div class="seg hseg view-toggle" role="group" aria-label="Vista">${[['shelf', 'Estantería'], ['list', 'Lista']].map(([k, n]) => `<button type="button" class="${v === k ? 'on' : ''}" aria-pressed="${v === k}" data-act="hview" data-id="${k}">${n}</button>`).join('')}</div>`;
}
function objPicker(a) {
  const cur = objOf(a), col = /^#[0-9a-f]{6}$/i.test(a.ocolor || '') ? a.ocolor : '';
  return `<div class="fld span2"><span>Objeto en la estantería</span><div class="obj-pick">${Object.keys(OBJ).map(k => `<label class="op" title="${esc(OBJ[k][0])}" style="--oc:#9289B5;--oc2:#c9c4dc;--oc3:#6a6290"><input type="radio" name="obj" value="${k}"${k === cur ? ' checked' : ''} aria-label="${esc(OBJ[k][0])}">${objSvg(k)}</label>`).join('')}</div></div>
    <div class="fld span2"><span>Color del objeto</span><div class="col-pick"><label class="cp auto"><input type="radio" name="ocolor" value=""${col ? '' : ' checked'} aria-label="Color de la categoría"><i style="background:${catColor(a.stack)}"></i><small>Como la categoría</small></label>${OBJ_COLORS.map(([c, n]) => `<label class="cp"><input type="radio" name="ocolor" value="${c}"${col.toLowerCase() === c.toLowerCase() ? ' checked' : ''} aria-label="${n}"><i style="background:${c}"></i></label>`).join('')}</div></div>`;
}

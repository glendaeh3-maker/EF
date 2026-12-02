import * as THREE from 'three';
import { crearEnemigos, aplicarDificultadPacto } from './enemigos.js';
import { desbloquearLogro, obtenerLogros } from './achievements.js';
import { crearControladorExtras, obtenerProgresoExtras, registrarVictoriaExtras } from './extras.js';

// Aqui lo que hace es definir constantes, como la casa en nuestro menu (que se vea lejos) y que se vea pixeleado
const OX = 100;    // la casa exterior (menú e introducción) queda lejos de la casa interior (juego)
const PIXEL = 4;   // estilo pixelado: 3 = suave, 4 = equilibrado, 6 = muy grueso

// Ajustes del juego (aquí se cambia la dificultad)
const CONFIG = {
  segundosPorHora: 60,      // 60 = noche de 8 minutos
  horaFinal: 8,
  consumoGenerador: 0.5,    // % de combustible que pierde por segundo
    puertasAbiertas: false,   // true = todas las puertas empiezan abiertas
    velocidadViaje: 3.6,      // metros por segundo al caminar entre puntos (más bajo = noche más difícil)
    multiCorrer: 1.5,         // al mantener Shift caminas esta cantidad de veces más rápido
    velocidadGiro: 2.5,       // radianes por segundo al girar con el mouse en el borde de la pantalla (más alto = gira más rápido)
    zonaMuertaGiro: 0.6,      // 0.6 = el mouse solo gira en el 20% de cada lado de la pantalla
    pausaEntreEventos: 20,           // segundos de calma entre un evento (J.P., Danielle o Blanca) y el siguiente
};
const CONFIG_BASE = { ...CONFIG };
let modoPactoActual = null;

// Medidas de la casa
const ALTO_PISO = 3.2, ALTO_MURO = 3.0, GROSOR = 0.2, ANCHO_PUERTA = 1.2, ALTO_PUERTA = 2.4;
const ESC = { x0: 7, x1: 9, z0: 0, z1: 6 };   // la escalera sube de z = 6 (abajo) a z = 0 (arriba)

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const suave = x => x * x * (3 - 2 * x);
const frenar = x => 1 - Math.pow(1 - x, 3);
const acelerar = x => x * x * x;

// Como de costumbre definimos los colores de fondo y la niebla para el menú y el juego
const COLOR_MENU = new THREE.Color(0x15171a);
const COLOR_JUEGO = new THREE.Color(0x000000);
const fogMenu = new THREE.Fog(0x15171a, 2, 28);
const fogJuego = new THREE.Fog(0x000000, 5, 26);

const scene = new THREE.Scene();
scene.background = COLOR_MENU;
scene.fog = fogMenu;

const camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.1, 50);
camera.position.set(OX, 1.7, 7);
camera.rotation.order = 'YXZ';
scene.add(camera);   // necesario para que la linterna (hija de la cámara) alumbre

const renderer = new THREE.WebGLRenderer({ antialias: false });
renderer.setPixelRatio(1);
renderer.setSize(Math.floor(innerWidth / PIXEL), Math.floor(innerHeight / PIXEL), false);
document.body.appendChild(renderer.domElement);
const canvas = renderer.domElement;

function setResolucionExtras(alta) {
  const esc = alta ? 1 : PIXEL;
  renderer.setScissorTest(false);
  renderer.setSize(Math.max(1, Math.floor(innerWidth / esc)), Math.max(1, Math.floor(innerHeight / esc)), false);
  if (!alta) renderer.setViewport(0, 0, Math.max(1, Math.floor(innerWidth / PIXEL)), Math.max(1, Math.floor(innerHeight / PIXEL)));
}

addEventListener('resize', () => {
  setResolucionExtras(estado.fase === 'extras');
  ajustarVista();
});

// En el menú se corre la imagen a la izquierda para que la casa quede del lado opuesto al menú
function ajustarVista() {
  camera.aspect = innerWidth / innerHeight;
  if (estado.fase === 'menu' && innerWidth > innerHeight) {
    camera.setViewOffset(innerWidth, innerHeight, innerWidth * 0.23, 0, innerWidth, innerHeight);
  } else {
    camera.clearViewOffset();
  }
  camera.updateProjectionMatrix();
}

// Registro de Luces en la casa
const ambiente = new THREE.AmbientLight(0x303040, 0.9);
scene.add(ambiente);

// Cada cuarto tiene su propia luz de techo (y = 2.6 abajo, 5.8 arriba) y todas dependen del generador
const lucesCasa = [];
function luzCasa(x, y, z, color = 0xffd9a0, intensidad = 8, rango = 9) {
  const l = new THREE.PointLight(color, intensidad, rango);
  l.position.set(x, y, z);
  scene.add(l);
  lucesCasa.push({ luz: l, base: intensidad });
  return l;
}
// Planta baja
[-6, 0, 6].forEach(x => luzCasa(x, 2.6, 3.5));            // sala principal
luzCasa(-7, 2.6, -3.5);                                    // baño 1
luzCasa(-3, 2.3, -3, 0xff9a50, 6, 9);                      // cuarto del generador (luz naranja)
luzCasa(1.5, 2.6, -3.5);                                   // cuarto 1
luzCasa(6.5, 2.6, -3.5);                                   // cuarto 2
// Planta alta
[-4.5, 4.5].forEach(x => luzCasa(x, 5.8, 2.5, 0xb8c8ff));  // pasillo y sala de estar
luzCasa(-6.75, 5.8, -4.5);                                 // cuarto 3
luzCasa(-2.25, 5.8, -4.5);                                 // cuarto 4
luzCasa(2, 5.8, -4.5);                                     // baño 2
luzCasa(6.5, 5.8, -4.5, 0xffd9a0, 5, 9);                   // trastero (más tenue)

// Linterna del jugador (se enciende y apaga con F)
const linterna = new THREE.SpotLight(0xfff2cc, 0, 16, 0.55, 0.5, 1.5);
linterna.position.set(0.15, -0.1, 0);
camera.add(linterna);
camera.add(linterna.target);
linterna.target.position.set(0, 0, -1);

// Diseñamos la casa por dentro y por fuera, con sus materiales y luces
// (la casa por dentro tiene 2 pisos)
const interior = new THREE.Group();
scene.add(interior);
const colisiones = [[], []];   // cajas de colisión de cada piso: { x0, x1, z0, z1 }

const matPared = new THREE.MeshStandardMaterial({ color: 0x4a4540, roughness: 1 });
const matSuelo = new THREE.MeshStandardMaterial({ color: 0x2a2018, roughness: 1 });
const matTecho = new THREE.MeshStandardMaterial({ color: 0x1f1f23, roughness: 1 });
const matMueble = new THREE.MeshStandardMaterial({ color: 0x3b2a1e, roughness: 0.9 });
const matTela = new THREE.MeshStandardMaterial({ color: 0x3a2a36, roughness: 1 });
const matArmario = new THREE.MeshStandardMaterial({ color: 0x2e2118, roughness: 0.9 });
const matPorcelana = new THREE.MeshStandardMaterial({ color: 0x8d9296, roughness: 0.6 });
const matEscalon = new THREE.MeshStandardMaterial({ color: 0x34302b, roughness: 1 });
const matAzulejo = new THREE.MeshStandardMaterial({ color: 0x7a8a86, roughness: 0.5 });
const matAzulejoSuelo = new THREE.MeshStandardMaterial({ color: 0x4a4f4d, roughness: 0.6 });
const matEspejo = new THREE.MeshStandardMaterial({ color: 0x9fb4c0, roughness: 0.15, metalness: 0.8 });
const matCortina = new THREE.MeshStandardMaterial({ color: 0x6a8a96, roughness: 1 });
const matToalla = new THREE.MeshStandardMaterial({ color: 0x8a2a2a, roughness: 1 });
const matAgua = new THREE.MeshStandardMaterial({ color: 0x2a3a44, roughness: 0.3 });
const matAlfombra = new THREE.MeshStandardMaterial({ color: 0x4a1c1c, roughness: 1 });
const matPiedra = new THREE.MeshStandardMaterial({ color: 0x5a5651, roughness: 1 });
const matHollin = new THREE.MeshBasicMaterial({ color: 0x050403 });
const matFuego = new THREE.MeshBasicMaterial({ color: 0xff7a1a });
const matMadera = new THREE.MeshStandardMaterial({ color: 0x5a3d28, roughness: 0.9 });
const matCeramica = new THREE.MeshStandardMaterial({ color: 0x8a9a96, roughness: 0.5 });
const matMaceta = new THREE.MeshStandardMaterial({ color: 0x6a3a22, roughness: 1 });
const matVerde = new THREE.MeshStandardMaterial({ color: 0x1f4a26, roughness: 1 });
const matPantalla = new THREE.MeshStandardMaterial({ color: 0xcfae7a, roughness: 1 });
const matCuadro = new THREE.MeshStandardMaterial({ color: 0x1a1410, roughness: 1 });
const matCuadroInt = new THREE.MeshStandardMaterial({ color: 0x3a4a5a, roughness: 1 });
const matMetal = new THREE.MeshStandardMaterial({ color: 0x2a2c30, roughness: 0.5, metalness: 0.7 });
const matsLibros = [0x5a1a1a, 0x1a3a5a, 0x3a4a2a, 0x6a5a2a, 0x2a2a2a]
  .map(c => new THREE.MeshStandardMaterial({ color: c, roughness: 1 }));
  
const matArmarioBlanco = new THREE.MeshStandardMaterial({ color: 0xd8d2c4, roughness: 0.8 });
const matAlmohada = new THREE.MeshStandardMaterial({ color: 0xe8e2da, roughness: 1 });
const matAzulPared = new THREE.MeshStandardMaterial({ color: 0x4a78b5, roughness: 1 });
const matCoral = new THREE.MeshStandardMaterial({ color: 0xe27a66, roughness: 1 });
const matCrema = new THREE.MeshStandardMaterial({ color: 0xe9e0c8, roughness: 1 });
const matCelesteJade = new THREE.MeshStandardMaterial({ color: 0xa8c0e8, roughness: 1 });
const matEscritorioBlanco = new THREE.MeshStandardMaterial({ color: 0xe6e1d8, roughness: 0.8 });
const matPisoJade = new THREE.MeshStandardMaterial({ color: 0xb8946a, roughness: 0.9 });
const matAlfombraClara = new THREE.MeshStandardMaterial({ color: 0xefe8d8, roughness: 1 });
const matPantallaTele = new THREE.MeshBasicMaterial({ color: 0x2a6bff });

function caja(w, h, d, cx, cy, cz, mat) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(cx, cy, cz);
  interior.add(m);
  return m;
}

function bloqueaPiso(piso, x0, x1, z0, z1) { colisiones[piso].push({ x0, x1, z0, z1 }); }

// Puertas de los cuartos (se abren y cierran con E)
const listaPuertas = [];
const matPuerta = new THREE.MeshStandardMaterial({ color: 0x3a2515, roughness: 0.9 });
const matPomo = new THREE.MeshStandardMaterial({ color: 0xb08a3a, roughness: 0.4, metalness: 0.8 });

function crearPuerta(h0, h1, z, piso) {
  const ancho = h1 - h0 - 0.04, alto = ALTO_PUERTA - 0.04;
  const pivote = new THREE.Group();
  pivote.position.set(h0 + 0.02, piso * ALTO_PISO, z);        // la bisagra queda en el lado de x menor
  const hoja = new THREE.Mesh(new THREE.BoxGeometry(ancho, alto, 0.05), matPuerta);
  hoja.position.set(ancho / 2, 0.02 + alto / 2, 0);
  pivote.add(hoja);
  [-1, 1].forEach(lado => {                                   // pomo en las dos caras
    const pomo = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 0.08), matPomo);
    pomo.position.set(ancho - 0.12, 1.05, lado * 0.05);
    pivote.add(pomo);
  });
  const col = { x0: h0, x1: h1, z0: z - GROSOR / 2, z1: z + GROSOR / 2 };   // bloquea el paso mientras está cerrada
  const d = { abierta: false, angulo: 0, col, piso, pivote };
  pivote.userData = { tipo: 'puerta', d };
  interior.add(pivote);
  listaPuertas.push(d);
  if (CONFIG.puertasAbiertas) { d.abierta = true; d.angulo = Math.PI / 2; pivote.rotation.y = d.angulo; }
  else colisiones[piso].push(col);
}

function alternarPuerta(d) {
  if (!d.abierta) {
    d.abierta = true;
    const i = colisiones[d.piso].indexOf(d.col);
    if (i >= 0) colisiones[d.piso].splice(i, 1);
    return;
  }
  if (modoPactoActual?.pactos?.bisagrasRotas) {
    aviso('Las bisagras están rotas por el Pacto.');
    return;
  }
  // No se puede cerrar si el jugador está parado en el marco
  const dx = jugador.x - clamp(jugador.x, d.col.x0, d.col.x1);
  const dz = jugador.z - clamp(jugador.z, d.col.z0, d.col.z1);
  if (jugador.piso === d.piso && dx * dx + dz * dz < 0.35 * 0.35) { aviso('Algo te impide cerrar la puerta.'); return; }
  d.abierta = false;
  colisiones[d.piso].push(d.col);
}

// Muro recto de (x1,z1) a (x2,z2) con huecos de puerta (puertas) y de ventana (ventanas) en las posiciones indicadas
const ANCHO_VENT = 1.2, ALTO_VENT = 1.4, Y_VENT = 1.8;   // las ventanas miden lo mismo que las de la casa por fuera
const matVidrio = new THREE.MeshBasicMaterial({ color: 0x141c2c, side: THREE.DoubleSide });
const matMarcoVent = new THREE.MeshStandardMaterial({ color: 0x1a1410, roughness: 1 });

function muro(x1, z1, x2, z2, piso, puertas = [], ventanas = []) {
  const y0 = piso * ALTO_PISO;
  const horiz = z1 === z2;                                  // true: recorre el eje x
  const a = horiz ? Math.min(x1, x2) : Math.min(z1, z2);
  const b = horiz ? Math.max(x1, x2) : Math.max(z1, z2);
  const fijo = horiz ? z1 : x1;
  const huecos = [
    ...puertas.map(c => ({ c, v: false })),
    ...ventanas.map(c => ({ c, v: true })),
  ].sort((p, q) => p.c - q.c).map(({ c, v }) => {
    const m = (v ? ANCHO_VENT : ANCHO_PUERTA) / 2;
    return { h0: c - m, h1: c + m, v };
  });

  const tramos = [];
  let cursor = a;
  huecos.forEach(({ h0, h1 }) => { if (h0 > cursor) tramos.push([cursor, h0]); cursor = h1; });
  if (cursor < b) tramos.push([cursor, b]);

  tramos.forEach(([s, e]) => {
    const largo = e - s, c = (s + e) / 2;
    if (horiz) {
      caja(largo, ALTO_MURO, GROSOR, c, y0 + ALTO_MURO / 2, fijo, matPared);
      bloqueaPiso(piso, s, e, fijo - GROSOR / 2, fijo + GROSOR / 2);
    } else {
      caja(GROSOR, ALTO_MURO, largo, fijo, y0 + ALTO_MURO / 2, c, matPared);
      bloqueaPiso(piso, fijo - GROSOR / 2, fijo + GROSOR / 2, s, e);
    }
  });

  huecos.forEach(({ h0, h1, v }) => {
    const largo = h1 - h0, c = (h0 + h1) / 2;
    if (!v) {
      // Dintel sobre cada puerta
      const alto = ALTO_MURO - ALTO_PUERTA;
      if (horiz) caja(largo, alto, GROSOR, c, y0 + ALTO_PUERTA + alto / 2, fijo, matPared);
      else caja(GROSOR, alto, largo, fijo, y0 + ALTO_PUERTA + alto / 2, c, matPared);
      if (horiz) crearPuerta(h0, h1, fijo, piso);    // la hoja de la puerta
      return;
    }
    // Ventana: pared bajo el alféizar, pared sobre el marco, vidrio y cruz (no se puede pasar por ella)
    const yBajo = Y_VENT - ALTO_VENT / 2, yAlto = Y_VENT + ALTO_VENT / 2;
    const hAlto = ALTO_MURO - yAlto;
    if (horiz) {
      caja(largo, yBajo, GROSOR, c, y0 + yBajo / 2, fijo, matPared);
      caja(largo, hAlto, GROSOR, c, y0 + yAlto + hAlto / 2, fijo, matPared);
      const vid = new THREE.Mesh(new THREE.PlaneGeometry(largo, ALTO_VENT), matVidrio);
      vid.position.set(c, y0 + Y_VENT, fijo);
      interior.add(vid);
      caja(0.06, ALTO_VENT, 0.08, c, y0 + Y_VENT, fijo, matMarcoVent);
      caja(largo, 0.06, 0.08, c, y0 + Y_VENT, fijo, matMarcoVent);
      bloqueaPiso(piso, h0, h1, fijo - GROSOR / 2, fijo + GROSOR / 2);
    } else {
      caja(GROSOR, yBajo, largo, fijo, y0 + yBajo / 2, c, matPared);
      caja(GROSOR, hAlto, largo, fijo, y0 + yAlto + hAlto / 2, c, matPared);
      const vid = new THREE.Mesh(new THREE.PlaneGeometry(largo, ALTO_VENT), matVidrio);
      vid.rotation.y = Math.PI / 2;
      vid.position.set(fijo, y0 + Y_VENT, c);
      interior.add(vid);
      bloqueaPiso(piso, fijo - GROSOR / 2, fijo + GROSOR / 2, h0, h1);
    }
  });
}

// Mueble con colisión
function mueble(w, h, d, x, z, piso, mat = matMueble) {
  const m = caja(w, h, d, x, piso * ALTO_PISO + h / 2, z, mat);
  bloqueaPiso(piso, x - w / 2, x + w / 2, z - d / 2, z + d / 2);
  return m;
}

// Armario = escondite (pegado a la pared norte del cuarto, con la puerta mirando al sur)
function armario(x, piso, mat = matArmario) {
  const zc = -7 + 0.45;
  const m = mueble(1.4, 2.2, 0.7, x, zc, piso, mat);
    m.userData = {
    tipo: 'escondite',
    nombre: 'en el armario',
    piso,
    interior: { x, z: zc },
    salida: { x, z: zc + 1.15 },
    altura: 1.5,
    mirar: Math.PI,        // mira hacia afuera del armario (al sur)
  };
  return m;
}

// Escondites: guarda aquí todos para que el alma pueda saber dónde puedes estar
const escondites = [];
const matTrigger = new THREE.MeshBasicMaterial({ visible: false });

// Zona invisible que se puede apuntar con la mira para esconderse (se pone encima de un mueble)
function escondite(piso, w, h, d, x, z, datos) {
  const t = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), matTrigger);
  t.position.set(x, piso * ALTO_PISO + h / 2, z);
  t.userData = { tipo: 'escondite', piso, altura: 1.6, ...datos };
  interior.add(t);
  escondites.push(t);
  return t;
}

// Mesa con mantel que cuelga: te metes debajo (sin colisión adentro, porque el jugador se teletransporta)
function mesaConMantel(x, z, w, d, piso = 0, identificador = 'mesa') {
  const y0 = piso * ALTO_PISO;
  caja(w, 0.08, d, x, y0 + 0.84, z, matMadera);                          // tablero
  caja(w + 0.04, 0.5, 0.03, x, y0 + 0.58, z - d / 2, matTela);           // mantel norte
  caja(w + 0.04, 0.5, 0.03, x, y0 + 0.58, z + d / 2, matTela);           // mantel sur
  caja(0.03, 0.5, d, x - w / 2, y0 + 0.58, z, matTela);                  // mantel oeste
  caja(0.03, 0.5, d, x + w / 2, y0 + 0.58, z, matTela);                  // mantel este
  bloqueaPiso(piso, x - w / 2, x + w / 2, z - d / 2, z + d / 2);
  escondite(piso, w + 0.1, 0.95, d + 0.1, x, z, {
    nombre: 'debajo de la mesa',
    identificador,
    interior: { x, z },
    salida: { x, z: z + d / 2 + 0.8 },
    altura: 0.55,
  });
}

// Sofá o sillón: dir = hacia dónde mira (-1 = mira al norte, +1 = mira al sur)
function sofa(x, z, largo, dir = -1, piso = 0) {
  const y0 = piso * ALTO_PISO;
  mueble(largo, 0.45, 1.0, x, z, piso, matTela);                                                  // asiento (con colisión)
  caja(largo, 0.5, 0.25, x, y0 + 0.7, z - dir * 0.4, matTela);                                    // respaldo
  [-1, 1].forEach(l => caja(0.22, 0.3, 1.0, x + l * (largo / 2 - 0.11), y0 + 0.6, z, matTela));   // brazos
}

// Silla de comedor: dir = hacia dónde mira
function silla(x, z, dir, piso = 0) {
  mueble(0.45, 0.45, 0.45, x, z, piso, matMadera);
  caja(0.45, 0.5, 0.06, x, piso * ALTO_PISO + 0.7, z - dir * 0.2, matMadera);
}

function planta(x, z, piso = 0) {
  const y0 = piso * ALTO_PISO;
  const maceta = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.17, 0.4, 8), matMaceta);
  maceta.position.set(x, y0 + 0.2, z);
  const hojas = new THREE.Mesh(new THREE.IcosahedronGeometry(0.4, 0), matVerde);
  hojas.position.set(x, y0 + 0.85, z);
  interior.add(maceta, hojas);
  bloqueaPiso(piso, x - 0.25, x + 0.25, z - 0.25, z + 0.25);
}

function lamparaPie(x, z, piso = 0) {
  const y0 = piso * ALTO_PISO;
  const poste = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.6, 6), matMadera);
  poste.position.set(x, y0 + 0.8, z);
  const pantalla = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.3, 0.35, 8), matPantalla);
  pantalla.position.set(x, y0 + 1.7, z);
  interior.add(poste, pantalla);
  bloqueaPiso(piso, x - 0.2, x + 0.2, z - 0.2, z + 0.2);
}

// Cuadro colgado: enPared 'x' = pared norte/sur (el ancho va en x), 'z' = pared este/oeste (el ancho va en z)
function cuadro(x, y, z, ancho, alto, enPared) {
  const marco = enPared === 'x' ? [ancho, alto, 0.04] : [0.04, alto, ancho];
  const lienzo = enPared === 'x' ? [ancho - 0.15, alto - 0.15, 0.05] : [0.05, alto - 0.15, ancho - 0.15];
  caja(...marco, x, y, z, matCuadro);
  caja(...lienzo, x, y, z, matCuadroInt);
}

const cargadorTex = new THREE.TextureLoader();
function cuadroImagen(x, y, z, ancho, alto, rotY, ruta) {
  const tex = cargadorTex.load(ruta + '.png');
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;   // mantiene el estilo pixelado

  const grupo = new THREE.Group();
  grupo.position.set(x, y, z);
  grupo.rotation.y = rotY;

  const marco = new THREE.Mesh(new THREE.BoxGeometry(ancho, alto, 0.04), matCuadro);
  const foto = new THREE.Mesh(
    new THREE.PlaneGeometry(ancho - 0.15, alto - 0.15),
    new THREE.MeshStandardMaterial({ map: tex, roughness: 1 })
  );
  foto.position.z = 0.025;   // un poquito adelante del marco para que no parpadee
  grupo.add(marco, foto);
  interior.add(grupo);
  return grupo;
}

function pintarX(x0, x1, z, y0, y1, mat) { caja(x1 - x0, y1 - y0, 0.03, (x0 + x1) / 2, (y0 + y1) / 2, z, mat); }   // pared norte/sur
function pintarZ(z0, z1, x, y0, y1, mat) { caja(0.03, y1 - y0, z1 - z0, x, (y0 + y1) / 2, (z0 + z1) / 2, mat); }   // pared este/oeste

// Libros en la estantería: cada fila (y) lleva una tabla y libros de tamaños y colores al azar
function libros(cx, zFrente, ancho, filas) {
  filas.forEach(y => {
    caja(ancho, 0.04, 0.16, cx, y, zFrente - 0.06, matMadera);
    let px = cx - ancho / 2 + 0.05;
    while (px < cx + ancho / 2 - 0.15) {
      const w = 0.07 + Math.random() * 0.08, h = 0.25 + Math.random() * 0.15;
      caja(w, h, 0.12, px + w / 2, y + 0.02 + h / 2, zFrente - 0.06, matsLibros[Math.floor(Math.random() * matsLibros.length)]);
      px += w + 0.01;
    }
  });
}

// Pisos, techos y escalera
caja(18, 0.2, 14, 0, -0.1, 0, matSuelo);     // piso de la planta baja
caja(16, 0.2, 14, -1, 3.1, 0, matSuelo);     // suelo de arriba (A): x de -9 a 7
caja(2, 0.2, 7, 8, 3.1, -3.5, matSuelo);     // suelo de arriba (B): x 7..9, z -7..0
caja(2, 0.2, 1, 8, 3.1, 6.5, matSuelo);      // suelo de arriba (C): x 7..9, z 6..7
caja(18, 0.2, 14, 0, 6.3, 0, matTecho);      // techo de la casa

const N_ESC = 14;
for (let i = 0; i < N_ESC; i++) {
  const alto = ALTO_PISO * (i + 1) / N_ESC, paso = (ESC.z1 - ESC.z0) / N_ESC;
  caja(2, alto, paso, 8, alto / 2, ESC.z1 - (i + 0.5) * paso, matEscalon);
}

// Muros exteriores (ambos pisos)
[0, 1].forEach(p => {
  muro(-9, -7, 9, -7, p, [], p === 1 ? [-0.95] : [5.2]);   // ventana del cuarto 4 (solo arriba)
  muro(-9, 7, 9, 7, p, [], p === 0 ? [-6.5, 3.2, 6.5] : [-6.5, -3.2, 0, 3.2, 6.5]);   // fachada: mismas ventanas que se ven desde afuera
  muro(-9, -7, -9, 7, p);
  muro(9, -7, 9, 7, p);
});

// Planta baja
muro(-9, 0, 9, 0, 0, [-7, -3, 1.5, 5.5]);    // divide la sala de los cuartos (puertas: baño, generador, cuarto 1, cuarto 2)
muro(-5, -7, -5, 0, 0);                       // baño | generador
muro(-1, -7, -1, 0, 0);                       // generador | cuarto 1
muro(4, -7, 4, 0, 0);                         // cuarto 1 | cuarto 2
muro(7, 0, 7, 5, 0);                          // pared de la escalera (deja libre el pie de la escalera)

// Planta alta 
muro(-9, -2, 4, -2, 1, [-6.75, -2.25, 2]);   // pasillo | cuartos (puertas: cuarto 3, cuarto 4, baño). Desde x = 4 queda abierto el descanso de la escalera
muro(-4.5, -7, -4.5, -2, 1);
muro(0, -7, 0, -2, 1);
muro(4, -7, 4, -2, 1);
muro(7, 0, 7, 6, 1);                          // pared de la escalera
muro(7, 6, 9, 6, 1);                          // cierra el hueco de la escalera

// Sala principal (PB)
// Chimenea de piedra en la pared de los cuartos (entre las puertas del baño y del generador)
mueble(2.2, 1.3, 0.7, -5, 0.45, 0, matPiedra);                  // base y repisa
caja(1.6, 1.7, 0.4, -5, 2.15, 0.3, matPiedra);                  // conducto que sube hasta el techo
caja(1.1, 0.8, 0.03, -5, 0.5, 0.805, matHollin);                // boca del hogar
caja(0.9, 0.6, 0.03, -5, 0.5, 0.825, matFuego);                 // fuego
caja(0.6, 0.1, 0.12, -5, 0.2, 0.84, matMadera);                 // tronco
cuadro(-5, 2.1, 0.52, 1.0, 0.7, 'x');                           // cuadro sobre la chimenea

// Zona de estar, mirando a la chimenea
caja(4.4, 0.02, 3.6, -5, 0.01, 3.6, matAlfombra);               // alfombra
sofa(-5, 4.6, 3.0, -1);                                         // sofá
sofa(-7.6, 4.6, 1.0, -1);                                       // sillón
lamparaPie(-3.0, 4.6);
mueble(1.6, 0.45, 0.8, -5, 2.9, 0, matMadera);                  // mesa baja

// Pared del frente: estantería con libros y aparador (debajo del alféizar de las ventanas)
mueble(2.4, 2.2, 0.5, -3.4, 6.6, 0);                            // estantería
libros(-3.4, 6.35, 2.3, [0.45, 0.95, 1.45]);
mueble(2.0, 0.9, 0.6, 4.9, 6.6, 0, matMadera);                  // aparador
caja(0.2, 0.35, 0.2, 4.5, 1.075, 6.6, matCeramica);             // jarrón

// Comedor
caja(3.6, 0.02, 2.4, 2.5, 0.01, 3.5, matAlfombra);              // alfombra
silla(1.9, 2.55, 1); silla(3.1, 2.55, 1);                       // sillas del lado norte (miran al sur)
silla(1.9, 4.45, -1); silla(3.1, 4.45, -1);                     // sillas del lado sur (miran al norte)
mesaConMantel(2.5, 3.5, 2.2, 1.2, 0, 'mesaComedor');            // mesa de comedor (escondite)
caja(0.2, 0.3, 0.2, 2.5, 1.03, 3.5, matCeramica);               // florero sobre la mesa

// Ropero junto a la puerta (escondite, se sale hacia la sala)
const roperoPB = mueble(1.4, 2.2, 0.7, 1.8, 6.55, 0, matArmario);
roperoPB.userData = {
  tipo: 'escondite', nombre: 'en el ropero', piso: 0,
  interior: { x: 1.8, z: 6.55 }, salida: { x: 1.8, z: 5.4 },
  altura: 1.5, mirar: 0,
};
escondites.push(roperoPB);

// Detrás del sofá grande
escondite(0, 3.2, 1.2, 1.4, -5, 4.6, {
  nombre: 'detrás del sofá',
  interior: { x: -5, z: 5.7 }, salida: { x: -5, z: 6.0 },
  altura: 0.75, mirar: 0,
});

// Decoración
planta(-8.3, 6.3); planta(-8.3, 0.8); planta(6.5, 0.8);
cuadro(-8.87, 1.9, 2.0, 1.2, 0.8, 'z');
cuadro(-8.87, 1.9, 5.5, 1.2, 0.8, 'z');

// Puerta principal
const puertaPrincipal = caja(1.4, 2.4, 0.12, 0, 1.2, 6.84, new THREE.MeshStandardMaterial({ color: 0x2b1a10 }));
puertaPrincipal.userData = {
  tipo: 'info',
  nombre: 'puertaPrincipal',
  texto: 'La puerta principal está cerrada con llave. Solo queda aguantar hasta las 8:00 AM.',
};

// Piso y azulejos de pared (hasta 1.4 m)
caja(3.8, 0.02, 6.8, -7, 0.01, -3.5, matAzulejoSuelo);          // piso
caja(3.8, 1.4, 0.03, -7, 0.7, -6.885, matAzulejo);              // pared norte
caja(0.03, 1.4, 6.8, -8.885, 0.7, -3.5, matAzulejo);            // pared oeste
caja(0.03, 1.4, 6.8, -5.115, 0.7, -3.5, matAzulejo);            // pared este
caja(1.3, 1.4, 0.03, -8.25, 0.7, -0.115, matAzulejo);           // pared sur, a la izquierda de la puerta
caja(1.3, 1.4, 0.03, -5.75, 0.7, -0.115, matAzulejo);           // pared sur, a la derecha de la puerta

// Bañera en la esquina noroeste, con cortina de ducha
mueble(0.78, 0.55, 1.8, -8.48, -6.0, 0, matPorcelana);          // cuerpo
caja(0.6, 0.02, 1.6, -8.48, 0.56, -6.0, matAgua);               // fondo oscuro (da sensación de hueco)
caja(0.05, 0.25, 0.05, -8.48, 0.68, -6.8, matMetal);            // grifo
caja(0.03, 0.03, 1.8, -8.1, 2.1, -6.0, matMetal);               // riel de la cortina
caja(0.03, 1.5, 1.1, -8.1, 1.3, -5.45, matCortina);             // cortina (a medio correr)

// Inodoro en la pared norte
caja(0.4, 0.4, 0.18, -7.4, 0.65, -6.8, matPorcelana);           // tanque
caja(0.32, 0.4, 0.5, -7.4, 0.2, -6.58, matPorcelana);           // base
caja(0.4, 0.05, 0.5, -7.4, 0.43, -6.55, matPorcelana);          // asiento
bloqueaPiso(0, -7.62, -7.18, -6.9, -6.3);

// Lavabo con espejo
mueble(0.7, 0.8, 0.45, -6.1, -6.65, 0, matMadera);              // mueble
caja(0.75, 0.05, 0.5, -6.1, 0.825, -6.65, matPorcelana);        // cubierta
caja(0.45, 0.02, 0.3, -6.1, 0.855, -6.62, matAgua);             // pileta
caja(0.04, 0.15, 0.04, -6.1, 0.93, -6.8, matMetal);             // grifo
caja(0.78, 0.98, 0.02, -6.1, 1.7, -6.89, matMadera);            // marco del espejo
caja(0.7, 0.9, 0.03, -6.1, 1.7, -6.885, matEspejo);             // espejo

// Pared este: repisa con toallas y toallero
caja(0.18, 0.04, 0.9, -5.19, 1.5, -4.0, matMadera);             // repisa
caja(0.16, 0.12, 0.4, -5.19, 1.58, -3.8, matToalla);            // toallas dobladas
caja(0.1, 0.18, 0.1, -5.19, 1.61, -4.2, matCeramica);           // frasco
caja(0.03, 0.04, 0.8, -5.15, 1.3, -2.2, matMetal);              // barra del toallero
caja(0.04, 0.6, 0.5, -5.13, 1.0, -2.2, matToalla);              // toalla colgada

// Detalles de piso
caja(0.6, 0.02, 1.0, -7.6, 0.025, -5.9, matCortina);            // tapete frente a la bañera
caja(0.9, 0.02, 0.6, -6.1, 0.025, -5.95, matCortina);           // tapete frente al lavabo
const cesto = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.11, 0.3, 8), matMetal);
cesto.position.set(-5.45, 0.15, -6.55);
interior.add(cesto);
bloqueaPiso(0, -5.6, -5.3, -6.7, -6.4);

// Cuarto 1 y cuarto 2 (PB) 

// ===== Cuarto 2 (Jade), abajo =====
// Escritorio blanco en L bajo la ventana
caja(1.9, 0.05, 0.6, 5.05, 0.75, -6.6, matEscritorioBlanco);        // tablero norte
caja(0.6, 0.05, 1.5, 4.4, 0.75, -5.55, matEscritorioBlanco);        // tablero oeste
[[5.95, -6.85], [5.95, -6.35], [4.15, -6.85], [4.15, -4.85], [4.65, -4.85]]
  .forEach(([x, z]) => caja(0.05, 0.75, 0.05, x, 0.375, z, matEscritorioBlanco));   // patas
bloqueaPiso(0, 4.1, 6.0, -6.9, -6.3);
bloqueaPiso(0, 4.1, 4.7, -6.3, -4.8);
caja(0.45, 0.03, 0.3, 5.2, 0.79, -6.5, matMetal);                   // laptop (base)
caja(0.45, 0.3, 0.02, 5.2, 0.95, -6.65, matPantallaTele);           // laptop (pantalla)
caja(0.03, 0.35, 0.03, 5.8, 0.97, -6.7, matMetal);                  // lámpara de escritorio
caja(0.22, 0.12, 0.22, 5.8, 1.2, -6.7, matPantalla);
silla(5.0, -5.7, -1);                                               // silla del escritorio

mueble(1.4, 2.2, 0.7, 6.8, -6.55, 0, matArmarioBlanco);             // closet decorativo

// Cama celeste contra la pared este, con peluche
mueble(1.0, 0.45, 2.0, 8.35, -5.85, 0, matCelesteJade);
caja(0.8, 0.1, 0.4, 8.35, 0.5, -6.5, matAlmohada);                  // almohada
caja(1.0, 0.06, 1.1, 8.35, 0.48, -5.2, matCrema);                   // manta
caja(0.18, 0.22, 0.15, 8.1, 0.56, -5.85, matAlmohada);              // peluche: cuerpo
caja(0.15, 0.15, 0.15, 8.1, 0.75, -5.85, matAlmohada);              // peluche: cabeza
[8.05, 8.15].forEach(x => caja(0.04, 0.16, 0.04, x, 0.91, -5.85, matAlmohada));   // orejas

// Sillón crema en la pared este, con cojín
mueble(0.9, 0.45, 1.4, 8.4, -2.6, 0, matCrema);                     // asiento
caja(0.25, 0.55, 1.4, 8.725, 0.72, -2.6, matCrema);                 // respaldo
[-3.2, -2.0].forEach(z => caja(0.9, 0.3, 0.2, 8.4, 0.6, z, matCrema));   // brazos
caja(0.12, 0.3, 0.3, 8.52, 0.62, -2.6, matCelesteJade);             // cojín

// Alfombra con cuadritos azules, puf y revista
caja(2.0, 0.02, 2.6, 6.2, 0.03, -4.3, matAlfombraClara);
for (let i = 0; i < 4; i++) for (let j = 0; j < 5; j++)
  if ((i + j) % 2 === 0) caja(0.28, 0.01, 0.28, 5.45 + i * 0.5, 0.045, -5.4 + j * 0.5, matCelesteJade);
mueble(0.5, 0.4, 0.5, 7.4, -3.7, 0, matCelesteJade);                // puf
caja(0.3, 0.03, 0.22, 7.4, 0.415, -3.7, matCrema);                  // revista

// Estantería alta en la pared oeste, con libros
mueble(0.4, 2.0, 2.0, 4.3, -3.4, 0, matMadera);
[0.55, 1.05, 1.55].forEach(y => {
  caja(0.2, 0.04, 2.0, 4.52, y, -3.4, matMadera);                   // tabla
  for (let z = -4.3; z < -2.5; z += 0.22) {
    const h = 0.25 + Math.random() * 0.15;
    caja(0.16, h, 0.14, 4.52, y + 0.02 + h / 2, z, matsLibros[Math.floor(Math.random() * matsLibros.length)]);
  }
});
planta(8.5, -0.7);

// Paredes crema (dejando libres la ventana y la puerta) y piso de madera
pintarZ(-6.9, -0.1, 4.115, 0, ALTO_MURO, matCrema);                 // oeste
pintarZ(-6.9, -0.1, 8.885, 0, ALTO_MURO, matCrema);                 // este
pintarX(4.1, 4.6, -6.885, 0, ALTO_MURO, matCrema);                  // norte, izquierda de la ventana
pintarX(5.8, 8.9, -6.885, 0, ALTO_MURO, matCrema);                  // norte, derecha de la ventana
pintarX(4.6, 5.8, -6.885, 0, 1.1, matCrema);                        // norte, bajo la ventana
pintarX(4.6, 5.8, -6.885, 2.5, ALTO_MURO, matCrema);                // norte, sobre la ventana
pintarX(4.1, 4.9, -0.115, 0, ALTO_MURO, matCrema);                  // sur, izquierda de la puerta
pintarX(6.1, 8.9, -0.115, 0, ALTO_MURO, matCrema);                  // sur, derecha de la puerta
pintarX(4.9, 6.1, -0.115, ALTO_PUERTA, ALTO_MURO, matCrema);        // sur, sobre la puerta
caja(4.8, 0.02, 6.8, 6.5, 0.01, -3.5, matPisoJade);                 // piso

// ===== Cuarto 1 (Glenda y el jefe), abajo =====
const matCamaGlenda = new THREE.MeshStandardMaterial({ color: 0xd9b8a8, roughness: 1 });
const matCabecera = new THREE.MeshStandardMaterial({ color: 0x1a1a1f, roughness: 0.8 });
const matColcha = new THREE.MeshStandardMaterial({ color: 0xd6a6a0, roughness: 1 });
const matCortinaAmarilla = new THREE.MeshStandardMaterial({ color: 0xe6cf7a, roughness: 1 });
const matAlfombraRosa = new THREE.MeshStandardMaterial({ color: 0xe0b8b0, roughness: 1 });
const matTele = new THREE.MeshStandardMaterial({ color: 0x0c0c0e, roughness: 0.4 });

// Dos camas separadas, con la cabecera contra la pared este
// Cama de Glenda (norte)
mueble(2.0, 0.45, 1.0, 2.8, -5.6, 0, matCamaGlenda);
caja(0.15, 0.9, 1.0, 3.9, 0.65, -5.6, matCabecera);                 // cabecera
caja(0.45, 0.1, 0.7, 3.5, 0.5, -5.6, matAlmohada);                  // almohada
caja(1.5, 0.08, 0.95, 2.5, 0.5, -5.6, matColcha);                   // colcha

// Cama del jefe (sur): vacía, sin almohada marcada
mueble(2.0, 0.45, 1.0, 2.8, -3.6, 0, matCamaGlenda);
caja(0.15, 0.9, 1.0, 3.9, 0.65, -3.6, matCabecera);
caja(1.5, 0.08, 0.95, 2.5, 0.5, -3.6, matColcha);
caja(0.45, 0.1, 0.7, 3.5, 0.5, -3.6, matAlmohada);   // almohada del jefe

// Tele y gaming en la pared oeste
mueble(0.4, 0.5, 2.0, -0.7, -4.0, 0, matMadera);                     // mueble de la tele
caja(0.1, 0.9, 1.5, -0.7, 0.95, -4.0, matTele);                       // tele
caja(0.05, 0.75, 1.3, -0.65, 0.95, -4.0, matPantallaTele);            // pantalla azul
mueble(0.4, 0.35, 0.4, -0.7, -5.4, 0, matMadera);                     // mesita con la consola

// Closet sin escondite y alfombra rosa
mueble(1.4, 2.2, 0.7, 0.5, -6.55, 0, matArmarioBlanco);               // closet decorativo
caja(2.2, 0.02, 3.2, 1.6, 0.01, -3.8, matAlfombraRosa);               // alfombra

// Paredes coral
pintarZ(-6.9, -0.1, -0.885, 0, ALTO_MURO, matCoral);             // oeste
pintarZ(-6.9, -0.1, 3.885, 0, ALTO_MURO, matCoral);              // este
pintarX(-0.9, 3.9, -6.885, 0, ALTO_MURO, matCoral);              // norte
pintarX(-0.9, 0.9, -0.115, 0, ALTO_MURO, matCoral);              // sur, izquierda de la puerta
pintarX(2.1, 3.9, -0.115, 0, ALTO_MURO, matCoral);               // sur, derecha de la puerta
pintarX(0.9, 2.1, -0.115, ALTO_PUERTA, ALTO_MURO, matCoral);     // sur, sobre la puerta
  
// Cuadros con fotos de la familia (sobre las camas y en la pared norte)
cuadroImagen(3.84, 1.9, -5.6, 1.0, 0.7, -Math.PI / 2, './cuadros/foto3Pixelart-convertido-a-pequeño');   // sobre la cama de Glenda
cuadroImagen(3.84, 1.9, -3.6, 1.0, 0.7, -Math.PI / 2, './cuadros/foto4Pixelart-convertido-a-pequeño');    // sobre la cama del jefe              // pared norte

// ===== Cuarto 3 (JP) y cuarto 4 (Daniel y Blanca), arriba =====
const p0 = ALTO_PISO, p1 = ALTO_PISO + ALTO_MURO;

// Materiales (tienen que ir antes de usarse)
const matEscritorio = new THREE.MeshStandardMaterial({ color: 0xb89a74, roughness: 0.9 });
const matSalvia = new THREE.MeshStandardMaterial({ color: 0x8fa58f, roughness: 1 });
const matPisoClaro = new THREE.MeshStandardMaterial({ color: 0xa88458, roughness: 0.9 });
const matCamaRosa = new THREE.MeshStandardMaterial({ color: 0xd9a79a, roughness: 1 });
const matCamaAzul = new THREE.MeshStandardMaterial({ color: 0x2f4a7a, roughness: 1 });

// --- Cuarto 3 (JP): simple, una cama, un escritorio y un armario ---
mueble(1.2, 0.45, 2.0, -8.0, -5.2, 1, matCamaAzul);                  // cama
caja(0.7, 0.1, 0.4, -8.0, p0 + 0.5, -5.9, matAlmohada);              // almohada
armario(-5.4, 1);                                                     // armario (escondite)
mueble(1.2, 0.75, 0.55, -6.7, -6.6, 1, matMadera);                   // escritorio sencillo
silla(-6.7, -5.9, -1, 1);   // silla de JP, frente a su escritorio

// Paredes azules del cuarto 3 (dejando libre la puerta)
pintarZ(-6.9, -2.1, -8.885, p0, p1, matAzulPared);               // oeste
pintarZ(-6.9, -2.1, -4.615, p0, p1, matAzulPared);               // este
pintarX(-8.9, -4.6, -6.885, p0, p1, matAzulPared);               // norte
pintarX(-8.9, -7.35, -2.115, p0, p1, matAzulPared);              // sur, izquierda de la puerta
pintarX(-6.15, -4.6, -2.115, p0, p1, matAzulPared);              // sur, derecha de la puerta
pintarX(-7.35, -6.15, -2.115, p0 + 2.4, p1, matAzulPared);       // sur, sobre la puerta

// --- Cuarto 4 (Daniel y Blanca): litera, closet blanco, escritorio y ventana ---
// Litera pegada a la pared oeste
mueble(1.0, 0.45, 2.0, -3.9, -5.0, 1, matCamaRosa);                  // cama de abajo
caja(1.0, 0.15, 2.0, -3.9, p0 + 1.35, -5.0, matCamaRosa);            // cama de arriba, flotando
[[-4.35, -6.0], [-3.45, -6.0], [-4.35, -4.0], [-3.45, -4.0]]
  .forEach(([x, z]) => caja(0.06, 1.7, 0.06, x, p0 + 0.85, z, matMadera));   // postes
caja(0.8, 0.1, 0.4, -3.9, p0 + 0.5, -5.7, matAlmohada);              // almohada de abajo
caja(0.8, 0.1, 0.4, -3.9, p0 + 1.5, -5.7, matAlmohada);              // almohada de arriba
[-5.3, -4.9].forEach(z => caja(0.04, 1.4, 0.04, -3.38, p0 + 0.75, z, matMadera));      // rieles de la escalerita
[0.4, 0.8, 1.2].forEach(h => caja(0.04, 0.04, 0.4, -3.38, p0 + h, -5.1, matMadera));   // peldaños

armario(-2.5, 1, matArmarioBlanco);                                   // closet blanco (escondite)

// Escritorio bajo la ventana, con dos sillas
caja(1.5, 0.05, 0.6, -0.95, p0 + 0.75, -6.6, matEscritorio);         // tablero
[[-1.65, -6.85], [-0.25, -6.85], [-1.65, -6.35], [-0.25, -6.35]]
  .forEach(([x, z]) => caja(0.05, 0.75, 0.05, x, p0 + 0.375, z, matEscritorio));     // patas
bloqueaPiso(1, -1.7, -0.2, -6.9, -6.3);
silla(-1.4, -5.8, -1, 1); silla(-0.5, -5.8, -1, 1);

// Paredes verde salvia del cuarto 4 (dejando libres la ventana y la puerta)
pintarZ(-6.9, -2.1, -4.385, p0, p1, matSalvia);              // oeste
pintarZ(-6.9, -2.1, -0.115, p0, p1, matSalvia);              // este
pintarX(-4.4, -1.55, -6.885, p0, p1, matSalvia);             // norte, izquierda de la ventana
pintarX(-0.35, -0.1, -6.885, p0, p1, matSalvia);             // norte, derecha de la ventana
pintarX(-1.55, -0.35, -6.885, p0, p0 + 1.1, matSalvia);      // norte, bajo la ventana
pintarX(-1.55, -0.35, -6.885, p0 + 2.5, p1, matSalvia);      // norte, sobre la ventana
pintarX(-4.4, -2.85, -2.115, p0, p1, matSalvia);             // sur, izquierda de la puerta
pintarX(-1.65, -0.1, -2.115, p0, p1, matSalvia);             // sur, derecha de la puerta
pintarX(-2.85, -1.65, -2.115, p0 + 2.4, p1, matSalvia);      // sur, sobre la puerta
caja(4.3, 0.02, 4.8, -2.25, p0 + 0.01, -4.5, matPisoClaro);  // piso

// Cuadros en las paredes del cuarto 4 (Daniel y Blanca)
cuadroImagen(-0.16, p0 + 1.8, -4.4, 1.2, 0.8, -Math.PI / 2, './cuadros/foto1Pixelart-convertido-a-pequeño');   // pared este
cuadroImagen(-4.34, p0 + 2.2, -5.0, 0.9, 0.6, Math.PI / 2, './cuadros/foto2Pixelart-convertido-a-pequeño');    // pared oeste, sobre la litera

// Baño 2 y trastero (arriba)
const yb = ALTO_PISO;
// Piso y azulejos de pared (hasta 1.4 m)
caja(3.8, 0.02, 4.8, 2, yb + 0.01, -4.5, matAzulejoSuelo);         // piso
caja(3.8, 1.4, 0.03, 2, yb + 0.7, -6.885, matAzulejo);             // pared norte
caja(0.03, 1.4, 4.8, 0.115, yb + 0.7, -4.5, matAzulejo);           // pared oeste
caja(0.03, 1.4, 4.8, 3.885, yb + 0.7, -4.5, matAzulejo);           // pared este
caja(1.3, 1.4, 0.03, 0.75, yb + 0.7, -2.115, matAzulejo);          // pared sur, a la izquierda de la puerta
caja(1.3, 1.4, 0.03, 3.25, yb + 0.7, -2.115, matAzulejo);          // pared sur, a la derecha de la puerta

// Bañera pegada a la pared este, con cortina
mueble(0.78, 0.55, 1.8, 3.5, -6.0, 1, matPorcelana);
caja(0.6, 0.02, 1.6, 3.5, yb + 0.56, -6.0, matAgua);               // fondo oscuro
caja(0.05, 0.25, 0.05, 3.5, yb + 0.68, -6.8, matMetal);            // grifo
caja(0.03, 0.03, 1.8, 3.1, yb + 2.1, -6.0, matMetal);              // riel de la cortina
caja(0.03, 1.5, 1.1, 3.1, yb + 1.3, -5.45, matCortina);            // cortina a medio correr

// Inodoro en la pared norte
caja(0.4, 0.4, 0.18, 0.7, yb + 0.65, -6.8, matPorcelana);          // tanque
caja(0.32, 0.4, 0.5, 0.7, yb + 0.2, -6.58, matPorcelana);          // base
caja(0.4, 0.05, 0.5, 0.7, yb + 0.43, -6.55, matPorcelana);         // asiento
bloqueaPiso(1, 0.48, 0.92, -6.9, -6.3);

// Lavabo con espejo
mueble(0.7, 0.8, 0.45, 2.1, -6.65, 1, matMadera);
caja(0.75, 0.05, 0.5, 2.1, yb + 0.825, -6.65, matPorcelana);       // cubierta
caja(0.45, 0.02, 0.3, 2.1, yb + 0.855, -6.62, matAgua);            // pileta
caja(0.04, 0.15, 0.04, 2.1, yb + 0.93, -6.8, matMetal);            // grifo
caja(0.78, 0.98, 0.02, 2.1, yb + 1.7, -6.89, matMadera);           // marco del espejo
caja(0.7, 0.9, 0.03, 2.1, yb + 1.7, -6.885, matEspejo);            // espejo

// Pared oeste: repisa con toallas y toallero
caja(0.18, 0.04, 0.9, 0.19, yb + 1.5, -4.0, matMadera);            // repisa
caja(0.16, 0.12, 0.4, 0.19, yb + 1.58, -3.8, matToalla);           // toallas dobladas
caja(0.1, 0.18, 0.1, 0.19, yb + 1.61, -4.2, matCeramica);          // frasco
caja(0.03, 0.04, 0.8, 0.15, yb + 1.3, -5.2, matMetal);             // barra del toallero
caja(0.04, 0.6, 0.5, 0.17, yb + 1.0, -5.2, matToalla);             // toalla colgada

// Detalles de piso
caja(0.5, 0.02, 1.0, 2.85, yb + 0.025, -5.95, matCortina);         // tapete frente a la bañera
caja(0.9, 0.02, 0.6, 2.1, yb + 0.025, -5.95, matCortina);          // tapete frente al lavabo
const cesto2 = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.11, 0.3, 8), matMetal);
cesto2.position.set(0.35, yb + 0.15, -5.6);
interior.add(cesto2);
bloqueaPiso(1, 0.2, 0.5, -5.75, -5.45);

// ===== Almacén / trastero (arriba): la zona del descanso, x 4..9, z -7..-2 =====
const matBlancoEstante = new THREE.MeshStandardMaterial({ color: 0x9a948a, roughness: 0.8 });
const matPisoAlmacen = new THREE.MeshStandardMaterial({ color: 0x8c8a86, roughness: 0.9 });
const matCanasta = new THREE.MeshStandardMaterial({ color: 0xb08a5a, roughness: 1 });
const matFrasco = new THREE.MeshStandardMaterial({ color: 0xc8d0d0, roughness: 0.3, transparent: true, opacity: 0.75 });
const matPino = new THREE.MeshStandardMaterial({ color: 0x2d6a35, roughness: 1 });
const matsCajas = [0x9a7a52, 0x8a6a45, 0x8a1c1c, 0x1f4a2a, 0xb08a3a]    // cartón, rojo y verde de Navidad, dorado
  .map(c => new THREE.MeshStandardMaterial({ color: c, roughness: 1 }));

// Estantería blanca con tablas, divisiones y cosas encima. eje 'z' = pegada a pared este/oeste, 'x' = pared norte/sur
function estanteria(cx, cz, largo, fondo, eje, piso = 1) {
  const y0 = piso * ALTO_PISO;
  const w = eje === 'x' ? largo : fondo;     // medida en x
  const d = eje === 'x' ? fondo : largo;     // medida en z
  const alturas = [0.1, 0.6, 1.1, 1.6, 2.1];
  alturas.forEach(y => caja(w, 0.04, d, cx, y0 + y, cz, matBlancoEstante));      // tablas

  const n = Math.max(2, Math.round(largo / 1.3) + 1);                           // divisiones verticales
  for (let i = 0; i < n; i++) {
    const t = -largo / 2 + 0.02 + (largo - 0.04) * i / (n - 1);
    if (eje === 'x') caja(0.04, 2.1, fondo, cx + t, y0 + 1.1, cz, matBlancoEstante);
    else caja(fondo, 2.1, 0.04, cx, y0 + 1.1, cz + t, matBlancoEstante);
  }
  bloqueaPiso(piso, cx - w / 2, cx + w / 2, cz - d / 2, cz + d / 2);

  // Cosas en cada repisa (cajas, canastas y frascos de tamaños al azar)
  alturas.slice(0, 4).forEach(y => {
    let p = -largo / 2 + 0.08;
    while (p < largo / 2 - 0.3) {
      const ancho = 0.22 + Math.random() * 0.2;
      const r = Math.random();
      if (r < 0.85) {
        const h = 0.2 + Math.random() * 0.2;
        const px = eje === 'x' ? cx + p + ancho / 2 : cx;
        const pz = eje === 'x' ? cz : cz + p + ancho / 2;
        const py = y0 + y + 0.02 + h / 2;
        if (r < 0.25) {                                                          // frasco
          const f = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, h, 8), matFrasco);
          f.position.set(px, py, pz);
          interior.add(f);
        } else {                                                                 // canasta o caja
          const mat = r < 0.5 ? matCanasta : matsCajas[Math.floor(Math.random() * matsCajas.length)];
          const medidas = eje === 'x' ? [ancho, h, fondo - 0.12] : [fondo - 0.12, h, ancho];
          caja(...medidas, px, py, pz, mat);
        }
      }
      p += ancho + 0.06;
    }
  });
}

// Arbolito de Navidad guardado en la esquina
function arbolNavidad(x, z, piso = 1) {
  const y0 = piso * ALTO_PISO;
  const tronco = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.3, 6), matMadera);
  tronco.position.set(x, y0 + 0.15, z);
  interior.add(tronco);
  [[0.45, 0.9, 0.7], [0.35, 0.8, 1.3], [0.25, 0.7, 1.8]].forEach(([r, h, y]) => {   // [radio, alto, altura]
    const cono = new THREE.Mesh(new THREE.ConeGeometry(r, h, 8), matPino);
    cono.position.set(x, y0 + y, z);
    interior.add(cono);
  });
  const colores = [0xd02020, 0xe0b030, 0x3060d0];
  for (let i = 0; i < 9; i++) {                                                      // bolitas
    const a = i * 0.9, rad = 0.4 - i * 0.035;
    const bola = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 5), new THREE.MeshBasicMaterial({ color: colores[i % 3] }));
    bola.position.set(x + Math.cos(a) * rad, y0 + 0.6 + i * 0.17, z + Math.sin(a) * rad);
    interior.add(bola);
  }
  const estrella = new THREE.Mesh(new THREE.OctahedronGeometry(0.08), new THREE.MeshBasicMaterial({ color: 0xffd84a }));
  estrella.position.set(x, y0 + 2.2, z);
  interior.add(estrella);
  bloqueaPiso(piso, x - 0.4, x + 0.4, z - 0.4, z + 0.4);
}

// Estanterías en L (oeste y norte), como en la foto
estanteria(4.35, -4.95, 3.9, 0.5, 'z');                                       // pared oeste
estanteria(6.3, -6.7, 3.4, 0.4, 'x');                                         // pared norte

// Árbol, cajas apiladas y corona en la pared este
arbolNavidad(8.45, -6.4);
mueble(0.7, 0.5, 0.6, 8.5, -4.9, 1, matsCajas[0]);                            // caja grande
caja(0.5, 0.35, 0.45, 8.5, p0 + 0.675, -4.9, matsCajas[2]);                   // caja roja encima
const corona = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.07, 6, 14), matPino);
corona.rotation.y = Math.PI / 2;
corona.position.set(8.84, p0 + 1.9, -3.4);
interior.add(corona);
caja(0.05, 0.12, 0.22, 8.82, p0 + 1.62, -3.4, matsCajas[2]);                  // moño rojo

// Sala de estar (arriba)
const ya = ALTO_PISO;                                              // altura del piso de arriba

// Alfombras
caja(11, 0.02, 1.6, -1.5, ya + 0.01, 0.9, matAlfombra);            // alfombra larga del pasillo
caja(4.2, 0.02, 3.2, -6, ya + 0.01, 4.0, matAlfombra);             // alfombra de la zona de estar

// Zona de estar (el sofá queda en el mismo sitio donde está el escondite)
sofa(-6, 5.5, 2.6, -1, 1);
mueble(1.4, 0.4, 0.8, -6, 3.7, 1, matMadera);                      // mesa baja
caja(0.3, 0.05, 0.22, -6.2, ya + 0.425, 3.7, matsLibros[0]);       // libro
caja(0.1, 0.1, 0.1, -5.7, ya + 0.45, 3.75, matCeramica);           // taza
mueble(0.5, 0.45, 0.5, -4.2, 3.7, 1, matTela);                     // pufs
mueble(0.5, 0.45, 0.5, -7.8, 3.7, 1, matTela);
lamparaPie(-8.3, 5.8, 1);
planta(-3.4, 6.3, 1);
cuadro(-8.87, ya + 1.9, 2.6, 1.2, 0.8, 'z');                       // cuadros en la pared oeste
cuadro(-8.87, ya + 1.9, 4.4, 1.2, 0.8, 'z');

// Pared de las puertas: dos consolas con cuadros
mueble(1.6, 0.8, 0.4, -4.5, -1.68, 1, matMadera);
caja(0.2, 0.3, 0.2, -4.9, ya + 0.95, -1.68, matCeramica);          // jarrón
cuadro(-4.5, ya + 1.9, -1.93, 1.4, 0.9, 'x');
mueble(1.4, 0.8, 0.4, -0.1, -1.68, 1, matMadera);
caja(0.15, 0.3, 0.15, -0.1, ya + 0.95, -1.68, matMadera);          // lámpara de mesa (base y pantalla)
caja(0.3, 0.22, 0.3, -0.1, ya + 1.2, -1.68, matPantalla);
cuadro(-0.1, ya + 1.9, -1.93, 1.0, 0.7, 'x');

// Junto a las escaleras: banco, cuadro y planta
mueble(0.5, 0.45, 1.6, 6.55, 3.0, 1, matMadera);
cuadro(6.87, ya + 1.9, 3.0, 1.2, 0.8, 'z');
planta(6.5, 5.3, 1);

// Florero sobre la mesa del pasillo (la que creaste con mesaConMantel(3.0, 3.5, 2.0, 1.1, 1))
caja(0.2, 0.3, 0.2, 3.0, ya + 1.03, 3.5, matCeramica);

// Escondites del pasillo de arriba
mesaConMantel(3.0, 3.5, 2.0, 1.1, 1);                           // mesa del pasillo

const roperoPA = mueble(0.7, 2.2, 1.4, -8.55, 1.0, 1, matArmario);   // ropero en la pared oeste
roperoPA.userData = {
  tipo: 'escondite', nombre: 'en el ropero', piso: 1,
  interior: { x: -8.55, z: 1.0 }, salida: { x: -7.4, z: 1.0 },
  altura: 1.5, mirar: -Math.PI / 2,       // mira al este
};
escondites.push(roperoPA);

escondite(1, 2.6, 1.0, 1.1, -6, 5.5, {                          // detrás del sofá de la sala de estar
  nombre: 'detrás del sofá',
  interior: { x: -6, z: 6.45 }, salida: { x: -4.4, z: 6.2 },
  altura: 0.7, mirar: 0,
});

// Lámparas de techo (se ven encendidas o apagadas según el generador)
const matLampara = new THREE.MeshBasicMaterial({ color: 0xfff0c8 });
lucesCasa.forEach(({ luz }) => {
  const arriba = luz.position.y > ALTO_PISO;
  caja(0.5, 0.08, 0.5, luz.position.x, (arriba ? 2 * ALTO_PISO - 0.2 : ALTO_MURO) - 0.04, luz.position.z, matLampara);
});

// Cuarto del generador (abajo)
const matLamparaGen = new THREE.MeshBasicMaterial({ color: 0x33ff66 });
const generador = new THREE.Group();
generador.position.set(-3, 0, -5.2);
generador.userData = { tipo: 'generador' };
const matGen = new THREE.MeshStandardMaterial({ color: 0x8a3b12, roughness: 0.6, metalness: 0.5 });
function parteGen(geo, mat, x, y, z) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  generador.add(m);
}
parteGen(new THREE.BoxGeometry(1.6, 0.9, 0.9), matGen, 0, 0.65, 0);                   // cuerpo
parteGen(new THREE.BoxGeometry(1.7, 0.2, 1.0), matMetal, 0, 0.1, 0);                  // base
parteGen(new THREE.CylinderGeometry(0.07, 0.07, 0.8, 8), matMetal, 0.55, 1.5, -0.2);  // tubo de escape
parteGen(new THREE.BoxGeometry(0.5, 0.3, 0.05), matMetal, -0.4, 0.8, 0.46);           // panel
parteGen(new THREE.BoxGeometry(0.12, 0.12, 0.05), matLamparaGen, -0.4, 0.8, 0.5);     // luz indicadora
interior.add(generador);
bloqueaPiso(0, -3.8, -2.2, -5.65, -4.75);

[[-4.4, -6.4], [-1.6, -6.4]].forEach(([x, z]) => {    // barriles
  const b = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 1, 10), matMetal);
  b.position.set(x, 0.5, z);
  interior.add(b);
  bloqueaPiso(0, x - 0.35, x + 0.35, z - 0.35, z + 0.35);
});

// Reloj de pared (analógico, avanza con la noche)
const cvReloj = document.createElement('canvas');
cvReloj.width = cvReloj.height = 128;
const ctxR = cvReloj.getContext('2d');
const texReloj = new THREE.CanvasTexture(cvReloj);
texReloj.magFilter = THREE.NearestFilter;

function dibujarReloj(minutosJuego) {
  const h = Math.floor(minutosJuego / 60), m = minutosJuego % 60;
  ctxR.clearRect(0, 0, 128, 128);
  ctxR.fillStyle = '#d9d2bf';
  ctxR.beginPath(); ctxR.arc(64, 64, 60, 0, Math.PI * 2); ctxR.fill();
  ctxR.strokeStyle = '#2a1d14'; ctxR.lineWidth = 6; ctxR.stroke();
  ctxR.lineWidth = 3;
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * Math.PI * 2;
    ctxR.beginPath();
    ctxR.moveTo(64 + Math.sin(a) * 50, 64 - Math.cos(a) * 50);
    ctxR.lineTo(64 + Math.sin(a) * 58, 64 - Math.cos(a) * 58);
    ctxR.stroke();
  }
  const mano = (ang, largo, grosor, color) => {
    ctxR.strokeStyle = color; ctxR.lineWidth = grosor;
    ctxR.beginPath(); ctxR.moveTo(64, 64);
    ctxR.lineTo(64 + Math.sin(ang) * largo, 64 - Math.cos(ang) * largo);
    ctxR.stroke();
  };
  mano(((h % 12) + m / 60) / 12 * Math.PI * 2, 30, 6, '#1a1410');   // hora
  mano(m / 60 * Math.PI * 2, 46, 3, '#8a1010');                      // minutos
  texReloj.needsUpdate = true;
}
dibujarReloj(0);

const matReloj = new THREE.MeshBasicMaterial({ map: texReloj, transparent: true, color: 0xcccccc });
const relojes = {};   // los relojes de pared: { malla, piso }; Blanca hace sonar uno de ellos
function colocarReloj(id, piso, x, y, z) {
  const grupo = new THREE.Group();
  grupo.position.set(x, y, z);

  const r = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.8), matReloj);
  r.userData = { tipo: 'reloj', id };
  const objetivo = new THREE.Mesh(
    new THREE.PlaneGeometry(1.2, 1.2),
    new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  objetivo.position.z = 0.03;
  objetivo.userData = { tipo: 'reloj', id };
  grupo.add(r, objetivo);
  interior.add(grupo);
  relojes[id] = { malla: r, piso };
}
colocarReloj('sala', 0, -2, 2.2, 0.12);          // sala principal (pared que da a los cuartos)
colocarReloj('arriba', 1, 3.5, 5.4, -1.88);        // sala de estar de arriba

// --- Los hermanos: cuerpos físicos (su inteligencia está en enemigos.js) ---
// Cada cuerpo se dibuja donde dice su IA: acostado en su cama si duerme, o caminando por la casa si anda suelto
function crearCuerpo(d, destino = scene) {
  const raiz = new THREE.Group();            // posición y giro en la casa
  const cuerpo = new THREE.Group();          // todo el cuerpo va aquí dentro, para poder acostarlo o inclinarlo
  raiz.add(cuerpo);
  const mat = c => (typeof c === 'number' ? new THREE.MeshStandardMaterial({ color: c, roughness: 1 }) : c);
  const parte = (geo, color, x, y, z) => {
    const m = new THREE.Mesh(geo, mat(color));
    m.position.set(x, y, z);
    cuerpo.add(m);
    return m;
  };
  parte(new THREE.CapsuleGeometry(0.26, 0.8, 4, 10), d.ropa, 0, 0.78, 0);                      // torso
  parte(new THREE.SphereGeometry(0.2, 10, 8), d.piel, 0, 1.62, 0);                             // cabeza
  [-1, 1].forEach(l => {
    parte(new THREE.CapsuleGeometry(0.07, 0.55, 3, 6), d.ropa, l * 0.36, 0.85, 0).rotation.z = l * 0.08;   // brazos
    if (!d.falda) parte(new THREE.CapsuleGeometry(0.1, 0.6, 3, 6), d.pantalon || d.ropa, l * 0.13, 0.32, 0);   // piernas
  });
  if (d.falda) parte(new THREE.CylinderGeometry(0.3, 0.48, 0.75, 10), d.ropa, 0, 0.4, 0);       // camisón largo
  parte(new THREE.SphereGeometry(0.22, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), d.pelo, 0, 1.66, -0.01);   // pelo (media esfera arriba)
  if (d.peloLargo) parte(new THREE.BoxGeometry(0.38, 0.95, 0.12), d.pelo, 0, 1.2, -0.17);       // pelo largo por la espalda
  if (d.flequillo) parte(new THREE.BoxGeometry(0.4, 0.3, 0.05), d.pelo, 0, 1.6, 0.2);           // pelo que le tapa la cara
  if (d.ojos !== null) {
    const ojo = new THREE.MeshBasicMaterial({ color: d.ojos });                                 // los ojos se ven aunque esté oscuro
    [-1, 1].forEach(l => parte(new THREE.BoxGeometry(0.06, 0.04, 0.03), ojo, l * 0.07, 1.6, 0.19));
  }
  if (d.sonrisa) parte(new THREE.BoxGeometry(0.14, 0.025, 0.03), new THREE.MeshBasicMaterial({ color: 0xe8e8e8 }), 0, 1.53, 0.195);
  cuerpo.scale.set(d.ancho, d.alto, d.ancho);
  raiz.visible = false;                      // se muestra cuando empieza la noche
  destino.add(raiz);
  return { raiz, cuerpo, ...d, cola: [], vel: 2, piso: 0, camina: false, listo: false };
}

const DATOS_CUERPOS = {
  jp:       { ropa: 0x7a1a1a, pantalon: 0x1a1a22, piel: 0xc89a7c, pelo: 0x14100d, ojos: 0xffffff, sonrisa: true, ancho: 1, alto: 1 },
  danielle: { ropa: 0xcfcfd8, piel: 0xd8d0c8, pelo: 0x050505, ojos: null, falda: true, peloLargo: true, flequillo: true, ancho: 0.95, alto: 1.05 },
  glenda:   { ropa: 0x24201c, pantalon: 0x14110f, piel: 0xb08a70, pelo: 0x2a1a12, ojos: 0xff2a1a, ancho: 1.3, alto: 1, inclina: 0.28 },
  jade:     { ropa: 0x2a6a4a, piel: 0xc89a7c, pelo: 0x3a2412, ojos: 0xfff2a0, ancho: 0.85, alto: 0.85 },
  blanca:   { ropa: 0xe8e8e8, piel: 0xe8e0d8, pelo: 0xf2f2f2, ojos: 0x000000, falda: true, peloLargo: true, ancho: 0.8, alto: 1.12 },
};
const cuerpos = {};
Object.keys(DATOS_CUERPOS).forEach(id => { cuerpos[id] = crearCuerpo(DATOS_CUERPOS[id]); });

// Dónde duerme cada quien (x, z, piso, yaw = hacia dónde queda la cabeza, alto = altura de la cama)
const CAMAS = {
  glenda:   { x: 2.8,  z: -5.6,  piso: 0, yaw: -Math.PI / 2, alto: 0.55 },   // cuarto 1, cama norte, cabeza al este
  jade:     { x: 8.35, z: -5.85, piso: 0, yaw: 0,            alto: 0.52 },   // cuarto 2, cama celeste
  jp:       { x: -8.0, z: -5.2,  piso: 1, yaw: 0,            alto: 0.46 },   // cuarto 3, cama azul
  danielle: { x: -3.9, z: -4.95, piso: 1, yaw: 0,            alto: 0.46 },   // cuarto 4, litera de abajo
  blanca:   { x: -3.9, z: -4.95, piso: 1, yaw: 0,            alto: 1.43 },   // cuarto 4, litera de arriba
};

const restante = (c, pts) => pts.reduce((suma, p, i) => {                  // metros que le faltan por recorrer
  const [ax, az] = i === 0 ? [c.raiz.position.x, c.raiz.position.z] : pts[i - 1];
  return suma + Math.hypot(p[0] - ax, p[1] - az);
}, 0);

let tCuerpos = 0;
function actualizarCuerpos(dt) {
  tCuerpos += dt;
  enemigos.lista.forEach(e => {
    const c = cuerpos[e.id], cama = CAMAS[e.id];

    if (!c.listo) {                                    // primera vez: cada uno empieza en su cama
      c.listo = true;
      c.nodoVisto = e.nodo;
      c.enCama = e.enCama;
      c.piso = cama.piso;
      c.raiz.position.set(cama.x, 0, cama.z);
      c.raiz.visible = true;
    }

    // Si la IA cambió de punto, el cuerpo recorre ese camino (a la velocidad justa para llegar cuando ella "llega")
    if (e.nodo !== c.nodoVisto) {
      const con = conexiones(c.nodoVisto).find(k => k.a === e.nodo);
      c.cola.push(...(con ? con.ruta : [posNodo(e.nodo)]));
      c.nodoVisto = e.nodo;
      c.vel = Math.min(7, Math.max(1.4, restante(c, c.cola) / (0.85 * e.pasoDuracion)));
    }
    // Se levanta (va al centro del cuarto) o vuelve a su cama
    if (e.enCama !== c.enCama) {
      c.enCama = e.enCama;
      if (e.enCama) c.cola.push([cama.x, cama.z]);
      else c.cola = [posNodo(e.habitacion)];
      if (c.cola.length === 1) c.vel = 2;
    }

    // Caminar hacia el siguiente punto
    c.camina = false;
    const meta = c.cola[0];
    if (meta) {
      const dx = meta[0] - c.raiz.position.x, dz = meta[1] - c.raiz.position.z, d = Math.hypot(dx, dz), paso = c.vel * dt;
      if (d <= paso) { c.raiz.position.x = meta[0]; c.raiz.position.z = meta[1]; c.cola.shift(); }
      else {
        c.raiz.position.x += dx / d * paso;
        c.raiz.position.z += dz / d * paso;
        c.mira = Math.atan2(dx, dz);
        c.camina = true;
      }
    }
    const x = c.raiz.position.x, z = c.raiz.position.z;
    if (enEscalera(x, z)) c.piso = alturaEn(x, z, c.piso) > ALTO_PISO / 2 ? 1 : 0;
    else if (!c.cola.length) c.piso = e.enCama ? cama.piso : NODOS[e.nodo].piso;

    // Postura: acostado en la cama, sentada (Jade despierta) o de pie
    const acostado = e.enCama && !c.cola.length;
    const bob = c.camina ? Math.abs(Math.sin(tCuerpos * 6)) * 0.05 : 0;
    if (acostado && !e.sentada) {
      c.raiz.rotation.y = cama.yaw;
      c.cuerpo.rotation.set(-Math.PI / 2, 0, 0);
      c.cuerpo.position.set(0, 0, 0.9 * c.alto);
      c.raiz.position.y = cama.piso * ALTO_PISO + cama.alto + 0.26 * c.ancho + 0.03;
    } else {
      c.cuerpo.rotation.set(c.inclina || 0, 0, c.camina ? Math.sin(tCuerpos * 6) * 0.06 : 0);
      c.cuerpo.position.set(0, 0, 0);
      if (acostado) {                                  // Jade se incorpora mirando hacia la puerta
        c.raiz.rotation.y = 0;
        c.raiz.position.y = cama.piso * ALTO_PISO + cama.alto - 0.55;
      } else {                                         // camina mirando hacia donde va; parada, te mira
        const mirar = c.camina ? c.mira : Math.atan2(jugador.x - x, jugador.z - z);
        c.raiz.rotation.y += angulo(mirar - c.raiz.rotation.y) * Math.min(1, dt * 8);
        c.raiz.position.y = alturaEn(x, z, c.piso) + bob;
      }
    }
  });

  // El reloj que suena tiembla
  Object.keys(relojes).forEach(id => {
    relojes[id].malla.rotation.z = enemigos.blanca.sonando && enemigos.blanca.reloj === id ? Math.sin(tCuerpos * 55) * 0.06 : 0;
  });
}

// Susto: al perder, el cuerpo de quien te atrapó aparece pegado a la cámara un momento antes de la pantalla final
let susto = null;
const luzSusto = new THREE.PointLight(0xff3020, 0, 7);
camera.add(luzSusto);
function actualizarSusto(dt) {
  if (!susto) return;
  susto.t += dt;
  const c = susto.cuerpo, dir = new THREE.Vector3();
  camera.getWorldDirection(dir);
  dir.y = 0;
  if (dir.lengthSq() > 0) dir.normalize();
  const esc = 1.1;
  c.cuerpo.rotation.set(0, 0, 0);
  c.cuerpo.position.set(0, 0, 0);
  c.raiz.scale.setScalar(esc);
  c.raiz.rotation.y = Math.atan2(-dir.x, -dir.z);
  c.raiz.position.set(
    camera.position.x + dir.x * 0.9 + (Math.random() - 0.5) * 0.05,
    camera.position.y - 0.05 - 1.62 * c.alto * esc,
    camera.position.z + dir.z * 0.9 + (Math.random() - 0.5) * 0.05
  );
  luzSusto.intensity = 6 + Math.random() * 4;
  if (susto.t > 1.6) {
    luzSusto.intensity = 0;
    c.raiz.scale.setScalar(1);
    c.raiz.visible = false;
    const alTerminar = susto.alTerminar;
    susto = null;
    if (alTerminar) alTerminar();
    else elFin.classList.remove('oculto');
  }
}

// Hacemos la casa por fuera por nuestro menu, con su camino, calle, árboles y luces
const exterior = new THREE.Group();
scene.add(exterior);

function agregar(geo, mat, x, y, z) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(OX + x, y, z);
  exterior.add(m);
  return m;
}

// Suelo, camino hacia la calle y calle
const suelo = agregar(new THREE.PlaneGeometry(200, 200), new THREE.MeshStandardMaterial({ color: 0x0e100e }), 0, 0, 0);
suelo.rotation.x = -Math.PI / 2;
const camino = agregar(new THREE.PlaneGeometry(1.8, 14), new THREE.MeshStandardMaterial({ color: 0x1b1915 }), 0, 0.01, 3);
camino.rotation.x = -Math.PI / 2;
const calle = agregar(new THREE.PlaneGeometry(200, 5), new THREE.MeshStandardMaterial({ color: 0x0b0c0e }), 0, 0.02, 10.5);
calle.rotation.x = -Math.PI / 2;

// Cuerpo, techo a dos aguas, chimenea y porche (mismo tamaño que la casa por dentro: 18 x 6.4 x 14, dos pisos)
agregar(new THREE.BoxGeometry(18, 6.4, 14), new THREE.MeshStandardMaterial({ color: 0x221f1f, roughness: 1 }), 0, 3.2, -10);

const forma = new THREE.Shape();
forma.moveTo(-9.6, 0); forma.lineTo(9.6, 0); forma.lineTo(0, 3.4); forma.closePath();
const geoTecho = new THREE.ExtrudeGeometry(forma, { depth: 14.8, bevelEnabled: false });
geoTecho.translate(0, 0, -7.4);
agregar(geoTecho, new THREE.MeshStandardMaterial({ color: 0x120f10 }), 0, 6.4, -10);

agregar(new THREE.BoxGeometry(1, 3, 1), new THREE.MeshStandardMaterial({ color: 0x151212 }), 5.5, 8.6, -12);
agregar(new THREE.BoxGeometry(3.2, 0.3, 2), new THREE.MeshStandardMaterial({ color: 0x1a1816 }), 0, 0.15, -2);
agregar(new THREE.BoxGeometry(1.4, 2.4, 0.12), new THREE.MeshStandardMaterial({ color: 0x2b1a10 }), 0, 1.2, -2.94);

// Ventanas encendidas (parpadean) con su marco: 3 abajo (más la puerta) y 5 arriba, las mismas que hay por dentro
const matMarco = new THREE.MeshStandardMaterial({ color: 0x0a0807 });
const matsVentana = [];
function ventana(x, y) {
  const mat = new THREE.MeshBasicMaterial({ color: 0xffb45a });
  matsVentana.push(mat);
  agregar(new THREE.BoxGeometry(1.2, 1.4, 0.1), mat, x, y, -2.95);
  agregar(new THREE.BoxGeometry(1.2, 0.08, 0.12), matMarco, x, y, -2.9);
  agregar(new THREE.BoxGeometry(0.08, 1.4, 0.12), matMarco, x, y, -2.9);
}
[-6.5, 3.2, 6.5].forEach(x => ventana(x, 1.8));
[-6.5, -3.2, 0, 3.2, 6.5].forEach(x => ventana(x, 5.0));

// Árboles muertos
function arbol(x, z, h) {
  const mat = new THREE.MeshStandardMaterial({ color: 0x0a0807 });
  agregar(new THREE.CylinderGeometry(0.07, 0.22, h, 5), mat, x, h / 2, z);
  for (let i = 0; i < 3; i++) {
    const r = agregar(new THREE.CylinderGeometry(0.02, 0.07, h * 0.45, 4), mat, x, h * (0.55 + i * 0.12), z);
    r.rotation.z = (i % 2 ? 1 : -1) * (0.7 + i * 0.15);
    r.rotation.y = i * 2;
  }
}
arbol(-12, -2, 6); arbol(12.5, -1, 5.5); arbol(-16, -9, 7);
arbol(15, -10, 6.5); arbol(-7.5, 2, 4.5); arbol(7.5, 3, 5);

// Luz cálida de las ventanas y luz fría de luna
const lucesFrente = [];
[-5, 5].forEach(x => {
  const luzFrente = new THREE.PointLight(0xff9a40, 10, 16);
  luzFrente.position.set(OX + x, 3, -1.2);
  exterior.add(luzFrente);
  lucesFrente.push(luzFrente);
});
const luna = new THREE.DirectionalLight(0x5a6a99, 0.6);
luna.position.set(OX + 5, 14, 12);
exterior.add(luna);

// Ceniza cayendo (Matematica :"v)
const N_CENIZA = 350;
const posCeniza = new Float32Array(N_CENIZA * 3);
for (let i = 0; i < N_CENIZA; i++) {
  posCeniza[i * 3]     = OX + (Math.random() - 0.5) * 24;
  posCeniza[i * 3 + 1] = Math.random() * 8;
  posCeniza[i * 3 + 2] = -10 + Math.random() * 20;
}
const geoCeniza = new THREE.BufferGeometry();
geoCeniza.setAttribute('position', new THREE.BufferAttribute(posCeniza, 3));
exterior.add(new THREE.Points(geoCeniza,
  new THREE.PointsMaterial({ color: 0xaaaaaa, size: 0.08, transparent: true, opacity: 0.6 })));

function animarCeniza(dt) {
  for (let i = 0; i < N_CENIZA; i++) {
    posCeniza[i * 3 + 1] -= dt * 0.6;
    posCeniza[i * 3] += dt * 0.15;
    if (posCeniza[i * 3 + 1] < 0) posCeniza[i * 3 + 1] = 8;
    if (posCeniza[i * 3] > OX + 12) posCeniza[i * 3] = OX - 12;
  }
  geoCeniza.attributes.position.needsUpdate = true;
}

// Hacemos el taxi para nuestra introduccion
const taxi = new THREE.Group();
const matTaxi = new THREE.MeshStandardMaterial({ color: 0xc9941a, roughness: 0.7 });
function parteTaxi(geo, mat, x, y, z) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  taxi.add(m);
  return m;
}
parteTaxi(new THREE.BoxGeometry(4.2, 0.8, 1.9), matTaxi, 0, 0.75, 0);                                                  // carrocería
parteTaxi(new THREE.BoxGeometry(2.2, 0.7, 1.75), new THREE.MeshStandardMaterial({ color: 0x1a1d22 }), -0.3, 1.5, 0);   // ventanas
parteTaxi(new THREE.BoxGeometry(2.3, 0.1, 1.85), matTaxi, -0.3, 1.9, 0);                                               // techo
parteTaxi(new THREE.BoxGeometry(0.6, 0.22, 0.3), new THREE.MeshBasicMaterial({ color: 0xffe08a }), -0.3, 2.06, 0);     // cartel TAXI
const matRueda = new THREE.MeshStandardMaterial({ color: 0x0b0b0b });
[[1.3, 0.95], [1.3, -0.95], [-1.3, 0.95], [-1.3, -0.95]].forEach(([x, z]) => {
  parteTaxi(new THREE.CylinderGeometry(0.38, 0.38, 0.3, 10), matRueda, x, 0.38, z).rotation.x = Math.PI / 2;
});
const matFaro = new THREE.MeshBasicMaterial({ color: 0xfff2c0 });
const matPiloto = new THREE.MeshBasicMaterial({ color: 0xcc1111 });
parteTaxi(new THREE.BoxGeometry(0.1, 0.22, 0.4), matFaro, 2.1, 0.8, 0.6);
parteTaxi(new THREE.BoxGeometry(0.1, 0.22, 0.4), matFaro, 2.1, 0.8, -0.6);
parteTaxi(new THREE.BoxGeometry(0.1, 0.22, 0.4), matPiloto, -2.1, 0.8, 0.6);
parteTaxi(new THREE.BoxGeometry(0.1, 0.22, 0.4), matPiloto, -2.1, 0.8, -0.6);
const luzTaxi = new THREE.PointLight(0xffe2a0, 6, 12);
luzTaxi.position.set(2.8, 1.0, 0);
taxi.add(luzTaxi);
taxi.position.set(OX - 60, 0, 9.6);       // empieza lejos, fuera de la vista
exterior.add(taxi);

// Diseñamos al dueño de nuestra casa para tambien la animacion de la introduccion, con su maleta y su traje elegante (Yo lol)
const dueno = new THREE.Group();
const matTraje = new THREE.MeshStandardMaterial({ color: 0x1e2230 });
const cuerpoDueno = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.9, 4, 10), matTraje);
cuerpoDueno.position.y = 0.73;
const cabezaDueno = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), new THREE.MeshStandardMaterial({ color: 0xc89a7c }));
cabezaDueno.position.y = 1.62;
const matOjoDueno = new THREE.MeshBasicMaterial({ color: 0x050505 });
const ojoD1 = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.03), matOjoDueno);
const ojoD2 = ojoD1.clone();
ojoD1.position.set(-0.07, 1.65, 0.18);
ojoD2.position.set(0.07, 1.65, 0.18);
const maleta = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.4, 0.5), new THREE.MeshStandardMaterial({ color: 0x4a2f1b }));
maleta.position.set(0.38, 0.3, 0);
dueno.add(cuerpoDueno, cabezaDueno, ojoD1, ojoD2, maleta);
dueno.position.set(OX + 1.0, 0, 4.2);
dueno.visible = false;                    // solo aparece en la introducción
exterior.add(dueno);

function mirarA(obj, x, z) { obj.lookAt(x, obj.position.y, z); }

// Aqui definimos el estado del juego, que nos permite saber si la puerta esta cerrada o abierta y en que fase del juego estamos
// fase: 'menu' -> 'intro' -> 'nota' -> 'juego' -> 'fin'
const estado = {
  fase: 'menu', pausado: false,
  tiempoNoche: 0, minutos: 0,
  combustible: 100, pctMostrado: -1,
  linterna: false, escondido: null, apagon: false, nodo: 'sala',
  apagonJP: false, minijuego: false, movimientos: 0,   // luces apagadas por J.P., minijuego del reloj abierto, y cuántas acciones hiciste (Jade lo vigila)
};
function crearProgresoLogros() {
  return {
    recargas: 0,
    generadorAgotado: false,
    recargadoTrasApagon: false,
    linternaEnApagon: 0,
    habitacionesVisitadas: [],
    relojesApagados: [],
    jpActivo: false,
    jpEscondido: false,
    jpDebajoMesa: false,
    danielleActiva: false,
    danielleFueraSala: false,
    jadeDespiertaEnCuarto: false,
    jadeDurmioEnCuarto: false,
    jadeSeMovio: false,
    jadeMovimientos: 0,
    ultimoNodo: estado.nodo,
  };
}
let progresoLogros = crearProgresoLogros();
const jugador = { x: -2, z: 4.5, y: 0, piso: 0, yaw: 0, pitch: 0, bob: 0, moviendo: false, ojos: 1.6 };
ajustarVista();

// Controles point-and-click: el jugador se mueve entre puntos y mira con el mouse.
const raycaster = new THREE.Raycaster();
raycaster.far = 12;
const raton = new THREE.Vector2(0, 0);
const centroVista = new THREE.Vector2(0, 0);
const sensibilidadRatonBloqueado = 0.002;   // más bajo = gira más lento
const MAX_SALTO_RATON = 250;                // el navegador a veces manda saltos enormes; así no se van a la luna
const angulo = a => Math.atan2(Math.sin(a), Math.cos(a));

const elPausa = document.getElementById('pausa');
const controlesMovil = document.getElementById('controlesMovil');
function actualizarCursor() {
  canvas.style.cursor = estado.fase === 'juego' && !estado.pausado ? 'none' : '';
}

function bloquearRaton() {
  if (document.pointerLockElement === canvas) return;
  if (navigator.maxTouchPoints > 0 && matchMedia('(pointer: coarse)').matches) return;
  if (!canvas.requestPointerLock) {
    aviso('Este navegador no permite bloquear el mouse. Puedes seguir jugando con el mouse normal.');
    return;
  }
  try {
    const solicitud = canvas.requestPointerLock();
    if (solicitud && typeof solicitud.catch === 'function') {
      solicitud.catch(error => {
        console.error('No se pudo bloquear el mouse:', error);
        aviso('No se pudo bloquear el mouse. Presiona L para volver a intentarlo.');
      });
    }
  } catch (error) {
    console.error('No se pudo bloquear el mouse:', error);
    aviso('No se pudo bloquear el mouse. Presiona L para volver a intentarlo.');
  }
}

function ponerPausa(si) {
  estado.pausado = si;
  actualizarCursor();
  if (si && document.pointerLockElement === canvas) document.exitPointerLock();
  else if (!si && estado.fase === 'juego') bloquearRaton();
  elPausa.classList.toggle('oculto', !si);
  if (si && estado.fase === 'juego') guardarPartida();
}

function actualizarRaton(e) {
  raton.set((e.clientX / innerWidth) * 2 - 1, -((e.clientY / innerHeight) * 2 - 1));
}
addEventListener('pointermove', e => {
  if (document.pointerLockElement === canvas) {
    if (estado.fase === 'juego' && !estado.pausado && !estado.minijuego && viaje.destino === null) {
      const mx = clamp(e.movementX || 0, -MAX_SALTO_RATON, MAX_SALTO_RATON);
      const my = clamp(e.movementY || 0, -MAX_SALTO_RATON, MAX_SALTO_RATON);
      jugador.yaw -= mx * sensibilidadRatonBloqueado;
      raton.y = clamp(raton.y - my * 2 / innerHeight, -1, 1);
    }
    return;
  }
  if (!e.target.closest('#controlesMovil')) actualizarRaton(e);
});
document.addEventListener('pointerlockchange', () => raton.set(0, 0));
addEventListener('pointerdown', e => {
  if (e.target.closest('#controlesMovil')) return;
  if (estado.fase !== 'juego' || estado.pausado) return;
  if (document.pointerLockElement !== canvas) {
    actualizarRaton(e);
    bloquearRaton();   // si el mouse se soltó, un clic lo vuelve a bloquear
  }
  if (e.button === 0) interactuar();
  else if (e.button === 2) puertaRapida();
});
addEventListener('pointerup', e => { if (e.pointerType === 'touch') raton.set(0, 0); });
document.addEventListener('mouseleave', () => raton.set(0, 0));

const teclas = {};
function sostenerGiro(id, tecla) {
  const boton = document.getElementById(id);
  boton.addEventListener('pointerdown', e => {
    e.preventDefault();
    if (estado.fase === 'juego' && !estado.pausado) teclas[tecla] = true;
    boton.setPointerCapture(e.pointerId);
  });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(tipo => {
    boton.addEventListener(tipo, () => { teclas[tecla] = false; });
  });
}
sostenerGiro('btnGirarIzq', 'ArrowLeft');
sostenerGiro('btnGirarDer', 'ArrowRight');
document.getElementById('btnLinternaMovil').addEventListener('click', () => {
  if (estado.fase === 'juego' && !estado.pausado) estado.linterna = !estado.linterna;
});
document.getElementById('btnPuertaMovil').addEventListener('click', () => {
  if (estado.fase === 'juego' && !estado.pausado) puertaRapida();
});
document.getElementById('btnPausaMovil').addEventListener('click', () => {
  if (estado.fase === 'juego') ponerPausa(!estado.pausado);
});
addEventListener('keydown', e => {
  teclas[e.code] = true;
  if (estado.fase !== 'juego' || estado.minijuego) return;
  if (e.code === 'Escape' || e.code === 'KeyP') ponerPausa(!estado.pausado);
  if (estado.pausado) return;
  if (e.code === 'KeyL' && !e.repeat) {
    if (document.pointerLockElement === canvas) document.exitPointerLock();
    else bloquearRaton();
  }
  if (e.code === 'KeyF') estado.linterna = !estado.linterna;
  if (e.code === 'KeyC') puertaRapida();                       // abre o cierra la puerta
  if (e.code === 'Space' && viaje.destino === null && !estado.escondido) {
    const o = objetoMirado();
   if (e.code === 'Space' && viaje.destino === null && !estado.escondido) {
    const o = objetoMirado();
    console.log('Espacio:', { mirando: o?.userData?.id ?? o?.userData?.tipo ?? null, suena: enemigos.blanca.reloj, fase: enemigos.blanca.fase });
    }
  }
  if (e.code === 'Space') {                                    // media vuelta rápida
    e.preventDefault();
    if (viaje.destino === null) viaje.yawMeta = jugador.yaw + Math.PI;
  }
});
addEventListener('keyup', e => { teclas[e.code] = false; });
addEventListener('blur', () => {
  for (const k in teclas) teclas[k] = false;
  if (estado.fase === 'juego') ponerPausa(true);
});
addEventListener('contextmenu', e => { if (estado.fase === 'juego') e.preventDefault(); });   // el clic derecho no abre el menú del navegador
elPausa.addEventListener('click', () => ponerPausa(false));

// Puntos de la casa a los que puedes ir (yaw = hacia dónde miras al llegar)
const NODOS = {
  sala:      { x: -2,    z: 4.5,  piso: 0, yaw: 0,            nombre: 'la sala' },
  escPie:    { x: 6,     z: 5.8,  piso: 0, yaw: -Math.PI / 2, nombre: 'el pie de la escalera' },
  bano1:     { x: -7,    z: -3.2, piso: 0, yaw: 0,            nombre: 'el baño' },
  gen:       { x: -3,    z: -3.0, piso: 0, yaw: 0,            nombre: 'el cuarto del generador' },
  cuarto1:   { x: 1.5,   z: -3.0, piso: 0, yaw: 0,            nombre: 'el cuarto 1' },
  cuarto2:   { x: 6.5,   z: -3.0, piso: 0, yaw: 0,            nombre: 'el cuarto 2' },
  arribaEsc: { x: 8,     z: -1.0, piso: 1, yaw: 0,            nombre: 'lo alto de la escalera' },
  descanso:  { x: 7,     z: -4.0, piso: 1, yaw: 0,            nombre: 'el descanso' },
  pasillo:   { x: 0.5,   z: 1.0,  piso: 1, yaw: Math.PI / 2,  nombre: 'el pasillo' },
  salaEstar: { x: -3,    z: 2.0,  piso: 1, yaw: Math.PI,      nombre: 'la sala de estar' },
  cuarto3:   { x: -6.75, z: -3.0, piso: 1, yaw: 0,            nombre: 'el cuarto 3' },
  cuarto4:   { x: -2.25, z: -3.0, piso: 1, yaw: 0,            nombre: 'el cuarto 4' },
  bano2:     { x: 2,     z: -3.2, piso: 1, yaw: 0,            nombre: 'el baño de arriba' },
};

const ARISTAS = [
  { de: 'sala', a: 'bano1', puerta: [-7, 0], ruta: [[-2, 2.0], [-7, 1.7], [-7, -1.0], [-7, -3.2]] },
  { de: 'sala', a: 'gen', puerta: [-3, 0], ruta: [[-2, 2.0], [-3, 1.2], [-3, -1.0], [-3, -3.0]] },
  { de: 'sala', a: 'cuarto1', puerta: [1.5, 0], ruta: [[-2, 2.0], [1.5, 1.6], [1.5, -1.0], [1.5, -3.0]] },
  { de: 'sala', a: 'cuarto2', puerta: [5.5, 0], ruta: [[-2, 2.0], [5.5, 1.6], [5.5, -1.0], [6.5, -3.0]] },
  { de: 'sala', a: 'escPie', ruta: [[2.5, 5.4], [6, 5.8]] },
  { de: 'escPie', a: 'arribaEsc', ruta: [[8, 5.8], [8, 0], [8, -1.0]], marcaDe: [8, 5.0], marcaA: [8, 0.8] },
  { de: 'arribaEsc', a: 'descanso', ruta: [[8, -2.5], [7, -4.0]] },
  { de: 'arribaEsc', a: 'pasillo', ruta: [[6, -1.0], [0.5, 1.0]] },
  { de: 'descanso', a: 'pasillo', ruta: [[6, -1.0], [0.5, 1.0]] },
  { de: 'pasillo', a: 'salaEstar', ruta: [[-3, 2.0]] },
  { de: 'pasillo', a: 'cuarto3', puerta: [-6.75, -2], ruta: [[-6.75, 0.5], [-6.75, -1.0], [-6.75, -3.0]] },
  { de: 'pasillo', a: 'cuarto4', puerta: [-2.25, -2], ruta: [[-2.25, 0.5], [-2.25, -1.0], [-2.25, -3.0]] },
  { de: 'pasillo', a: 'bano2', puerta: [2, -2], ruta: [[2, 0.5], [2, -1.0], [2, -3.2]] },
];

const posNodo = id => [NODOS[id].x, NODOS[id].z];

function conexiones(id) {
  const out = [];
  ARISTAS.forEach(e => {
    if (e.de === id) {
      out.push({ a: e.a, ruta: e.ruta, puerta: e.puerta, marca: e.marcaDe || e.puerta || posNodo(e.a) });
    } else if (e.a === id) {
      const vuelta = [...e.ruta].reverse().slice(1).concat([posNodo(e.de)]);
      out.push({ a: e.de, ruta: vuelta, puerta: e.puerta, marca: e.marcaA || e.puerta || posNodo(e.de) });
    }
  });
  return out;
}

function enEscalera(x, z) { return x >= ESC.x0 && x <= ESC.x1 && z >= ESC.z0 && z <= ESC.z1; }
function alturaEn(x, z, piso) {
  return enEscalera(x, z) ? ALTO_PISO * (1 - (z - ESC.z0) / (ESC.z1 - ESC.z0)) : piso * ALTO_PISO;
}

function puertaEn(piso, [x, z]) {
  return listaPuertas.find(d => d.piso === piso && x >= d.col.x0 && x <= d.col.x1 &&
    Math.abs(z - (d.col.z0 + d.col.z1) / 2) < 0.2);
}

const marcadores = [];
for (let i = 0; i < 6; i++) {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.OctahedronGeometry(0.16),
    new THREE.MeshBasicMaterial({ color: 0x66ccff, fog: false, transparent: true, opacity: 0.85 })));
  g.add(new THREE.Mesh(new THREE.SphereGeometry(0.5, 8, 6), new THREE.MeshBasicMaterial({ visible: false })));
  g.userData = { tipo: '' };
  g.position.y = -50;
  g.visible = false;
  interior.add(g);
  marcadores.push(g);
}

function ocultarMarcadores() {
  marcadores.forEach(m => { m.visible = false; m.position.y = -50; m.userData = { tipo: '' }; });
}

function mostrarMarcadores() {
  ocultarMarcadores();
  if (estado.escondido) return;
  const n = NODOS[estado.nodo];
  conexiones(estado.nodo).forEach((con, i) => {
    const m = marcadores[i];
    let [x, z] = con.marca;
    if (con.puerta) {
      const dx = n.x - x, dz = n.z - z, l = Math.hypot(dx, dz) || 1;
      x += dx / l * 0.5; z += dz / l * 0.5;
    }
    m.position.set(x, alturaEn(x, z, n.piso) + 1.15, z);
    m.userData = { tipo: 'nodo', con, d: con.puerta ? puertaEn(n.piso, con.puerta) : null };
    m.visible = true;
  });
}

const viaje = { puntos: [], i: 0, destino: null, alinear: 0, yawMeta: null };

function iniciarViaje(con) {
  estado.movimientos++;
  viaje.puntos = con.ruta.map(([x, z]) => ({ x, z }));
  viaje.i = 0;
  viaje.destino = con.a;
  ocultarMarcadores();
}

function moverJugador(dt) {
  jugador.moviendo = false;

  if (viaje.destino === null) {
    if (viaje.alinear > 0) {
      viaje.alinear -= dt;
      jugador.yaw += angulo(NODOS[estado.nodo].yaw - jugador.yaw) * Math.min(1, dt * 5);
    } else if (viaje.yawMeta !== null) {
      const dif = angulo(viaje.yawMeta - jugador.yaw);       // media vuelta con Espacio
      jugador.yaw += dif * Math.min(1, dt * 10);
      if (Math.abs(dif) < 0.02) viaje.yawMeta = null;
    } else if (!estado.minijuego) {
      // Giro: mouse cerca de los bordes (desde el 30% hacia afuera) o teclas A / D / flechas
      const borde = Math.max(0, Math.abs(raton.x) - CONFIG.zonaMuertaGiro) / (1 - CONFIG.zonaMuertaGiro);
      const teclado = (teclas.KeyA || teclas.ArrowLeft ? 1 : 0) - (teclas.KeyD || teclas.ArrowRight ? 1 : 0);
      jugador.yaw += (teclado * 2.6 - Math.sign(raton.x) * borde * borde * CONFIG.velocidadGiro) * dt;    }
      jugador.pitch += (raton.y * 0.4 - jugador.pitch) * Math.min(1, dt * 10);
    return;
  }

  const p = viaje.puntos[viaje.i];
  const dx = p.x - jugador.x, dz = p.z - jugador.z, d = Math.hypot(dx, dz);
  const corre = teclas.ShiftLeft || teclas.ShiftRight;
  const enEscaleraAhora = enEscalera(jugador.x, jugador.z);
  const paso = CONFIG.velocidadViaje * (corre ? CONFIG.multiCorrer : 1) * (enEscaleraAhora ? 2.5 : 1) * dt;
  if (d > 0.05) jugador.yaw += angulo(Math.atan2(-dx, -dz) - jugador.yaw) * Math.min(1, dt * 8);
  jugador.pitch += (0 - jugador.pitch) * Math.min(1, dt * 4);
  if (d <= paso) { jugador.x = p.x; jugador.z = p.z; viaje.i++; }
  else { jugador.x += dx / d * paso; jugador.z += dz / d * paso; }

  jugador.moviendo = true;
  jugador.bob += dt * (corre ? 11 : 8);
  if (enEscalera(jugador.x, jugador.z)) {
    jugador.y = alturaEn(jugador.x, jugador.z, jugador.piso);
    jugador.piso = jugador.y > ALTO_PISO / 2 ? 1 : 0;
  } else {
    jugador.y = jugador.piso * ALTO_PISO;
  }

  if (viaje.i >= viaje.puntos.length) {
    const n = NODOS[viaje.destino];
    estado.nodo = viaje.destino;
    Object.assign(jugador, { x: n.x, z: n.z, piso: n.piso, y: n.piso * ALTO_PISO });
    registrarHabitacionVisitada(estado.nodo);
    viaje.destino = null;
    viaje.alinear = 0.35;
    mostrarMarcadores();
  }
}

function colocarCamara(dt = 0.016) {
  const meta = estado.escondido ? estado.escondido.userData.altura : 1.6;
  jugador.ojos += (meta - jugador.ojos) * Math.min(1, dt * 8);
  const bob = jugador.moviendo ? Math.sin(jugador.bob) * 0.035 : 0;
  camera.position.set(jugador.x, jugador.y + jugador.ojos + bob, jugador.z);
  camera.rotation.set(jugador.pitch, jugador.yaw, 0);
}

const elPrompt = document.getElementById('prompt');
const elAviso = document.getElementById('aviso');
const elEscondido = document.getElementById('escondido');
const elGen = document.getElementById('hudGen');
const elGenValor = document.getElementById('hudGenValor');
const elGenRelleno = document.getElementById('hudGenRelleno');
const elGenBarra = document.getElementById('hudGenBarra');
const elHora = document.getElementById('hudHoraValor');
const elHudBlanca = document.getElementById('hudBlanca');
const elHudBlancaTexto = document.getElementById('hudBlancaTexto');
const elHudBlancaBarra = document.getElementById('hudBlancaBarra');
const elHudBlancaRelleno = document.getElementById('hudBlancaRelleno');
const elHudJuego = document.getElementById('hudJuego');
const elHudSuperior = document.getElementById('hudSuperior');
const elMira = document.getElementById('mira');
let ultimoPrompt = '';
let temporizadorAviso;

function actualizarHoraHud(minutos) {
  const hora24 = Math.floor(minutos / 60);
  const hora12 = hora24 % 12 || 12;
  const periodo = hora24 < 12 ? 'AM' : 'PM';
  elHora.textContent = `${hora12}:${String(minutos % 60).padStart(2, '0')} ${periodo}`;
}

actualizarHoraHud(estado.minutos);

function actualizarHudBlanca() {
  const blanca = enemigos.blanca;
  elHudBlanca.classList.toggle('oculto', !blanca.sonando);
  if (!blanca.sonando) return;

  const paciencia = Math.max(0, blanca.paciencia);
  const maximo = Math.max(1, blanca.pacienciaMaxima);
  const porcentaje = Math.min(100, paciencia / maximo * 100);
  elHudBlancaTexto.textContent = blanca.fase === 'furiosa' ? '¡FURIOSA!' : `${Math.ceil(paciencia)} s`;
  elHudBlancaRelleno.style.width = `${porcentaje}%`;
  elHudBlanca.classList.toggle('bajo', porcentaje <= 25);
  elHudBlancaBarra.setAttribute('aria-valuemax', String(maximo));
  elHudBlancaBarra.setAttribute('aria-valuenow', String(Math.ceil(paciencia)));
}

function aviso(texto) {
  if (modoPactoActual?.pactos?.instintoCiego && estado.fase === 'juego') return;
  elAviso.textContent = texto;
  elAviso.style.opacity = 1;
  clearTimeout(temporizadorAviso);
  temporizadorAviso = setTimeout(() => { elAviso.style.opacity = 0; }, 3000);
}

const DISTANCIA_MAX = { nodo: 12, puerta: 5, generador: 3.5, escondite: 6, info: 5, reloj: 9 };

function objetoMirado() {
  raycaster.setFromCamera(centroVista, camera);
  const hit = raycaster.intersectObjects(interior.children, true)[0];
  if (!hit) return null;
  let o = hit.object;
  while (o && !o.userData.tipo) o = o.parent;
  if (!o || !o.userData.tipo) return null;
  return hit.distance <= (DISTANCIA_MAX[o.userData.tipo] || 3) ? o : null;
}

function interactuar() {
  if (viaje.destino !== null || estado.minijuego) return;
  if (estado.escondido) { salirDelEscondite(); return; }
  const o = objetoMirado();
  if (!o) return;
  const u = o.userData;
  if (u.tipo === 'nodo') {
    if (u.d && !u.d.abierta) alternarPuerta(u.d);              // si está cerrada, se abre y sigues caminando
    iniciarViaje(u.con);
  } else if (u.tipo === 'generador') {
    if (modoPactoActual?.pactos?.apagonPerpetuo) {
      elAviso.textContent = 'El generador está destruido por el Pacto.';
      elAviso.style.opacity = 1;
      clearTimeout(temporizadorAviso);
      temporizadorAviso = setTimeout(() => { elAviso.style.opacity = 0; }, 2500);
      return;
    }
    if (estado.combustible > 98) aviso('El generador ya está lleno.');
    else {
      progresoLogros.recargas++;
      if (progresoLogros.recargas >= 1) darLogro('primera-recarga');
      if (progresoLogros.recargas >= 2) darLogro('tecnico-nocturno');
      if (progresoLogros.generadorAgotado) progresoLogros.recargadoTrasApagon = true;
      estado.combustible = 100;
      estado.apagon = false;
      aviso('Recargaste el generador.');
    }
  } else if (u.tipo === 'puerta') {
    alternarPuerta(u.d);
  } else if (u.tipo === 'escondite') {
    esconderse(o);
  } else if (u.tipo === 'reloj') {
    if (!enemigos.blanca.alClickReloj(u.id)) aviso('El reloj marca la hora.');
  } else if (u.tipo === 'info') {
    if (u.nombre === 'puertaPrincipal') darLogro('curiosidad-peligrosa');
    aviso(u.texto);
  }
}

// Abre o cierra la puerta que apuntas; si no apuntas a ninguna, cierra la puerta abierta más cercana
function puertaRapida() {
  if (viaje.destino !== null || estado.escondido || estado.minijuego) return;
  const o = objetoMirado();
  let d = o && (o.userData.tipo === 'nodo' || o.userData.tipo === 'puerta') ? o.userData.d : null;
  if (!d) {
    const n = NODOS[estado.nodo];
    const dist = p => Math.hypot((p.col.x0 + p.col.x1) / 2 - jugador.x, (p.col.z0 + p.col.z1) / 2 - jugador.z);
    d = conexiones(estado.nodo).filter(c => c.puerta).map(c => puertaEn(n.piso, c.puerta))
      .filter(p => p && p.abierta).sort((a, b) => dist(a) - dist(b))[0];
  }
  if (!d) return;
  const estabaAbierta = d.abierta;
  alternarPuerta(d);
  if (d.abierta !== estabaAbierta) aviso(d.abierta ? 'Abriste la puerta.' : 'Cerraste la puerta.');
}

function esconderse(o) {
  estado.movimientos++;
  const u = o.userData;
  estado.escondido = o;
  jugador.x = u.interior.x;
  jugador.z = u.interior.z;
  if (u.mirar !== undefined) { jugador.yaw = u.mirar; jugador.pitch = 0; }
  ocultarMarcadores();
  elEscondido.classList.remove('oculto');
}

function salirDelEscondite() {
  estado.movimientos++;
  const n = NODOS[estado.nodo];
  estado.escondido = null;
  jugador.x = n.x;
  jugador.z = n.z;
  elEscondido.classList.add('oculto');
  mostrarMarcadores();
}

function actualizarPrompt() {
  let texto = '';
  if (viaje.destino !== null) {
    texto = '';
  } else if (estado.escondido) {
    texto = '[Clic] Salir';
  } else {
    const o = objetoMirado();
    if (o) {
      const u = o.userData;
      if (u.tipo === 'nodo') {
        if (!u.d) texto = '[Clic] Ir a ' + NODOS[u.con.a].nombre;
        else if (u.d.abierta) texto = '[Clic] Ir a ' + NODOS[u.con.a].nombre + '   ·   [Clic derecho] Cerrar puerta';
        else texto = '[Clic] Abrir e ir a ' + NODOS[u.con.a].nombre;
      }
      else if (u.tipo === 'generador') texto = `[Clic] Recargar generador (${Math.round(estado.combustible)}%)`;
      else if (u.tipo === 'puerta') texto = u.d.abierta ? '[Clic] Cerrar puerta' : '[Clic] Abrir puerta';
      else if (u.tipo === 'escondite') texto = '[Clic] Esconderte ' + u.nombre;
      else if (u.tipo === 'reloj') texto = enemigos.blanca.puedeApagar(u.id) ? '[Clic / Espacio] Apagar reloj' : '';
      else if (u.tipo === 'info') texto = '[Clic] Examinar';
    }
  }
  marcadores.forEach(m => {
    if (m.visible) m.children[0].material.color.setHex(m.userData.d && !m.userData.d.abierta ? 0xffaa33 : 0x66ccff);
  });
  if (texto !== ultimoPrompt) { ultimoPrompt = texto; elPrompt.textContent = texto; }
}

//Luces de la casa, que dependen del generador y de la linterna
function actualizarLuces() {
  const on = estado.combustible > 0 && !estado.apagonJP;   // el apagón de J.P. no cuenta como generador vacío
  let f = on ? 1 : 0;
  if (on && estado.combustible < 15) f = Math.random() > 0.12 ? 1 : 0.15;   // parpadean con poco combustible
  lucesCasa.forEach(({ luz, base }) => { luz.intensity = base * f; });
  matLampara.color.setHex(f > 0.5 ? 0xfff0c8 : 0x1a1a1a);
  ambiente.intensity = on ? 0.9 : 0.06;   // sin generador la casa queda casi a oscuras: ahí sirve la linterna
  linterna.intensity = estado.linterna ? 40 : 0;
  matLamparaGen.color.set(estado.combustible > 0 ? (estado.combustible < 25 ? 0xffaa00 : 0x33ff66) : 0xff2222);
  matFuego.color.setRGB(1, 0.35 + Math.random() * 0.25, 0.08);   // el fuego de la chimenea parpadea
  linterna.intensity = estado.linterna && !estado.escondido ? 40 : 0; //La linterna se apaga si estas escondido
}

// Aqui es el tiempo de juego
const elFin = document.getElementById('fin');

function actualizarJuego(dt) {
  if (estado.pausado) return;

  // Reloj: 1 hora del juego = CONFIG.segundosPorHora segundos reales
  estado.tiempoNoche += dt;
  const minutos = Math.floor(estado.tiempoNoche / CONFIG.segundosPorHora * 60);
  if (minutos !== estado.minutos) {
    estado.minutos = minutos;
    dibujarReloj(minutos);
    actualizarHoraHud(minutos);
  }
  if (minutos >= 60) darLogro('primera-hora');
  if (minutos >= CONFIG.horaFinal * 60) { terminar(true); return; }

  // Generador
  estado.combustible = Math.max(0, estado.combustible - dt * CONFIG.consumoGenerador);
  if (estado.combustible === 0 && !estado.apagon) { estado.apagon = true; aviso('Se fue la luz. Enciende la linterna con F y recarga el generador.'); }
  const pct = Math.ceil(estado.combustible);
  if (pct !== estado.pctMostrado) {
    estado.pctMostrado = pct;
    elGenValor.textContent = pct + '%';
    elGen.classList.toggle('bajo', pct < 25);
  }
  elGenRelleno.style.width = `${estado.combustible}%`;
  elGenBarra.setAttribute('aria-valuenow', String(pct));
    listaPuertas.forEach(d => {                                  // las puertas giran suave hacia abierta o cerrada
    d.angulo += ((d.abierta ? Math.PI / 2 : 0) - d.angulo) * Math.min(1, dt * 12);
    d.pivote.rotation.y = d.angulo;
  });

  enemigos.actualizar(dt);
  actualizarHudBlanca();
  director.actualizar(dt, enemigos.lista);
  actualizarCuerpos(dt);
  moverJugador(dt);
  actualizarProgresoLogros(dt);
  actualizarPrompt();

  temporizadorGuardado += dt;
  if (temporizadorGuardado >= 10) {
    temporizadorGuardado = 0;
    guardarPartida();
  }
}

function terminar(gano, causa = '', quien = null) {
  localStorage.removeItem(CLAVE_GUARDADO);
  let textoFinal = causa;
  if (gano) {
    darLogro('amanecio');
    if (!progresoLogros.generadorAgotado && estado.combustible > 0) darLogro('sin-apagones');
    if (progresoLogros.generadorAgotado && progresoLogros.recargadoTrasApagon) {
      darLogro('apagón-controlado');
    }
    const { paga } = registrarVictoriaExtras(modoPactoActual);
    actualizarEstrellasMenu();
    textoFinal = modoPactoActual
      ? `Sobreviviste hasta las 8:00 AM. Paga cobrada: $${paga} USD.`
      : `Sobreviviste hasta las 8:00 AM. La casa queda en paz... por ahora. (Paga: $${paga} USD)`;
  }
  controlesMovil.classList.add('oculto');
  estado.fase = 'fin';
  actualizarCursor();
  if (document.pointerLockElement === canvas) document.exitPointerLock();
  enemigos.blanca.cerrarMinijuego();
  elHudJuego.classList.add('oculto');
  elEscondido.classList.add('oculto');
  document.getElementById('finTitulo').textContent = gano ? 'AMANECIÓ' : 'GAME OVER';
  document.getElementById('finTexto').textContent = textoFinal;
  if (!gano && quien && cuerpos[quien.id]) susto = { cuerpo: cuerpos[quien.id], t: 0 };   // primero el susto, luego la pantalla final
  else elFin.classList.remove('oculto');
}
document.getElementById('btnVolver').addEventListener('click', () => location.reload());

// Diseñamos el titulo, con su estilo pixeleado y sangre (Dolor de cabeza parte 1)
function crearTitulo() {
  const cv = document.getElementById('titulo');
  const W = 200, H = 110;            // resolución real: cada píxel se estira después
  cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d', { willReadFrequently: true });
  const FUENTE = "'Press Start 2P', monospace";

  // Este es el tamaño de nuestro canvas, que se ajusta al tamaño de la ventana y se mantiene proporcional
  const escalar = () => {
    const disponible = innerWidth > innerHeight ? innerWidth * 0.5 : innerWidth * 0.9;
    const w = Math.min(640, disponible);
    const esc = w / W;
    cv.style.width = (esc >= 2 ? W * Math.floor(esc) : w) + 'px';
  };
  escalar();
  addEventListener('resize', escalar);

  // Texto en blanco sobre fondo transparente
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.letterSpacing = '6px';
  ctx.font = `16px ${FUENTE}`;
  ctx.fillText('BEFORE', W / 2, 20);
  ctx.letterSpacing = '0px';
  ctx.font = `24px ${FUENTE}`;
  ctx.fillText('DAYLIGHT', W / 2, 62);

  // Se quita el suavizado: cada píxel es sólido o no existe
  const d = ctx.getImageData(0, 0, W, H).data;
  const solido = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) solido[i] = d[i * 4 + 3] > 110 ? 1 : 0;

  const out = ctx.createImageData(W, H);
  const o = out.data;
  const poner = (x, y, r, g, b) => {
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    const k = (y * W + x) * 4;
    o[k] = r; o[k + 1] = g; o[k + 2] = b; o[k + 3] = 255;
  };
  const esSolido = (x, y) => x >= 0 && y >= 0 && x < W && y < H && solido[y * W + x] === 1;

  // Color: carne pálida, con pocas manchas de sangre (más hacia abajo)
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (!solido[y * W + x]) continue;
      const abajo = Math.min(Math.max((y - 40) / 30, 0), 1);   // 0 arriba, 1 abajo
      if (Math.random() < 0.02 + abajo * 0.16) {
        poner(x, y, 0x9a, 0x10, 0x10);                          // mancha roja
      } else {
        const c = Math.round(abajo * 30);
        poner(x, y, 0xe6 - c, 0xc4 - c, 0xb8 - c);
      }
    }
  }

  // Contorno oscuro de 1 píxel (ayuda a leer las letras)
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (solido[y * W + x]) continue;
      if (esSolido(x - 1, y) || esSolido(x + 1, y) || esSolido(x, y - 1) || esSolido(x, y + 1)) {
        poner(x, y, 0x1c, 0x04, 0x04);
      }
    }
  }

  // Goteos de sangre e hilos colgantes desde el borde inferior de "DAYLIGHT"
  for (let x = 0; x < W; x++) {
    let fondo = -1;
    for (let y = 36; y < 70; y++) if (solido[y * W + x]) fondo = y;
    if (fondo < 0) continue;
    const r = Math.random();
    if (r < 0.10) {                                    // goteo de sangre
      const largo = 3 + Math.floor(Math.random() * 12);
      for (let k = 1; k <= largo; k++) {
        const punta = k === largo;
        poner(x, fondo + k, punta ? 0xb0 : 0x7a, punta ? 0x18 : 0x0e, punta ? 0x18 : 0x0e);
      }
    } else if (r < 0.16) {                             // hilo colgante
      let px = x;
      const largo = 8 + Math.floor(Math.random() * 22);
      for (let k = 1; k <= largo; k++) {
        if (Math.random() < 0.15) px += Math.random() < 0.5 ? -1 : 1;
        poner(px, fondo + k, 0x5a, 0x34, 0x3c);
      }
    }
  }

  ctx.putImageData(out, 0, 0);
}

// Se espera a que cargue la fuente; si no hay internet, usa la de respaldo (Por emergencia)
if (document.fonts && document.fonts.load) {
  document.fonts.load("24px 'Press Start 2P'").then(crearTitulo, crearTitulo);
} else {
  crearTitulo();
}

// Aqui va la funcionalidad de los botones del menu, como el boton de aceptar y el boton de como jugar
const menu = document.getElementById('menu');
const panelComo = document.getElementById('comoJugar');

document.getElementById('btnAcepto').addEventListener('click', () => {
  document.getElementById('advertencia').classList.add('oculto');
});
document.getElementById('btnComo').addEventListener('click', () => panelComo.classList.remove('oculto'));
document.getElementById('btnCerrarComo').addEventListener('click', () => panelComo.classList.add('oculto'));

// Introduccion parte que aprendi gracias a youtube, que es la parte donde el dueño de la casa se va y nos deja solos
const fade = document.getElementById('fade');
const subtitulo = document.getElementById('subtitulo');
const btnSaltar = document.getElementById('btnSaltar');
const panelNota = document.getElementById('nota');

// Tiempos de la animación, en segundos: [inicio, fin], siendo el tiempo de duracion de cada tramo
const T = {
  taxiLlega: [1, 5.5],
  camGiraDueno: [5.5, 7.5],
  camSigue: [21, 26],
  camina: [21.5, 26],
  taxiSale: [28, 34],
  giro: [31, 34.5],
  entra: [34.5, 40],
  fin: 41.5,
};
const Z_DUENO = [4.2, 8.4];   // el dueño camina de aquí hasta el taxi
const X_PARADA = 1.0;         // dónde se detiene el taxi (respecto a la casa)

// Los guiones de nuestro dueño que se muestran en la introducción, con su tiempo de inicio y fin
const LINEAS = [
  { de: 7.0,  a: 11.5, texto: 'Ya llegó mi taxi. Gracias por aceptar cuidar la casa mientras estoy de viaje.' },
  { de: 12.0, a: 16.0, texto: 'Te dejé las luces encendidas para que no te pierdas.' },
  { de: 16.5, a: 21.0, texto: 'En la sala principal te dejé una nota. Léela con calma y haz exactamente lo que dice.' },
  { de: 21.5, a: 25.5, texto: 'Que tengas buena noche. Nos vemos al amanecer.' },
];

const tramo = (v, [a, b]) => clamp((v - a) / (b - a), 0, 1);
const intro = { t: 0, linea: -2 };

//Aqui empieza la introducción, con el dueño de la casa y su taxi, que deja al jugador solo en la casa
function iniciarIntro() {
  estado.fase = 'intro';
  exterior.visible = true;
  interior.visible = true;
  scene.background = COLOR_MENU;
  scene.fog = fogMenu;
  intro.t = 0;
  intro.linea = -2;
  menu.classList.add('oculto');
  btnSaltar.classList.remove('oculto');
  dueno.visible = true;
  fade.style.opacity = 1;
  ajustarVista();
}

// Animación de la introducción, que se llama en el ciclo principal

function actualizarIntro(dt) {
  intro.t += dt;
  const ti = intro.t;

  // Como toda introductoria hacemos un fading de entrada y salida lol
  fade.style.opacity = clamp(1 - tramo(ti, [0.5, 2.5]) + tramo(ti, [T.fin - 2, T.fin]), 0, 1);

  // El taxi llega frenando y al final se aleja acelerando
  let xTaxi;
  if (ti < T.taxiSale[0]) xTaxi = X_PARADA - 46 * (1 - frenar(tramo(ti, T.taxiLlega)));
  else xTaxi = X_PARADA + 70 * acelerar(tramo(ti, T.taxiSale));
  taxi.position.set(OX + xTaxi, 0, 9.6);

  // Dueño: primero mira la calle, luego te mira a ti, luego camina al taxi
  const caminando = ti > T.camina[0] && ti < T.camina[1];
  dueno.position.set(
    OX + 1.0,
    caminando ? Math.abs(Math.sin(ti * 8)) * 0.05 : 0,
    Z_DUENO[0] + (Z_DUENO[1] - Z_DUENO[0]) * suave(tramo(ti, T.camina))
  );
  dueno.visible = ti < T.camina[1] + 0.2;      // se sube al taxi
  if (ti < 6) mirarA(dueno, OX + X_PARADA, 12);
  else if (ti < T.camina[0]) mirarA(dueno, camera.position.x, camera.position.z);
  else mirarA(dueno, OX + X_PARADA, 10);

  // Aqui hacemos que la camara siga al dueño, con algo de movimiento para que no seamos tan robots lol
  let yaw = Math.PI + 0.25;
  yaw += 0.3 * suave(tramo(ti, T.camGiraDueno));
  yaw -= 0.3 * suave(tramo(ti, T.camSigue));
  yaw += (2 * Math.PI - yaw) * suave(tramo(ti, T.giro));
  yaw += Math.sin(ti * 0.6) * 0.02;
  const pitch = Math.sin(ti * 0.4) * 0.015;

  const avance = suave(tramo(ti, T.entra));
  const pasos = ti > T.entra[0] && ti < T.entra[1];
  camera.position.set(
    OX - 0.2 + 0.2 * avance,
    1.7 + (pasos ? Math.sin(ti * 7) * 0.04 : 0),
    2.6 - 4.0 * avance
  );
  camera.rotation.set(pitch, yaw, 0);

  // Aqui agregamos los subtitulos del dueño los cuales ya definimos lineas antes
  const i = LINEAS.findIndex(l => ti >= l.de && ti < l.a);
  if (i !== intro.linea) {
    intro.linea = i;
    subtitulo.innerHTML = i >= 0 ? `<b>JEFE:</b> ${LINEAS[i].texto}` : '';
    subtitulo.style.opacity = i >= 0 ? 1 : 0;
  }

  if (ti >= T.fin) entrarASala();
}

// Aqui el jugador entra a la sala y nos muestra la nota.
function entrarASala() {
  estado.fase = 'nota';
  exterior.visible = false;
  scene.fog = fogJuego;
  scene.background = COLOR_JUEGO;
  Object.assign(jugador, { x: -2, z: 4.5, y: 0, piso: 0, yaw: 0, pitch: 0 });
  fade.style.opacity = 0;
  subtitulo.style.opacity = 0;
  btnSaltar.classList.add('oculto');
  panelNota.classList.remove('oculto');
  ajustarVista();
}

document.getElementById('btnJugar').addEventListener('click', () => {
  aplicarModoPacto(null);
  iniciarIntro();
});
btnSaltar.addEventListener('click', entrarASala);
document.getElementById('btnEntendido').addEventListener('click', () => {
  progresoLogros = crearProgresoLogros();
  panelNota.classList.add('oculto');
  estado.fase = 'juego';
  estado.pausado = false;
  actualizarCursor();
  bloquearRaton();
  controlesMovil.classList.remove('oculto');
  elHudJuego.classList.remove('oculto');
  mostrarMarcadores();
  guardarPartida();
});

const panelLogros = document.getElementById('panelLogros');
document.getElementById('btnLogros').addEventListener('click', () => {
  actualizarInterfazLogros();
  panelLogros.classList.remove('oculto');
});
document.getElementById('btnCerrarLogros').addEventListener('click', () => {
  panelLogros.classList.add('oculto');
});
actualizarInterfazLogros();

// Aqui se muestra la animación principal del juego, que se llama en cada frame y actualiza la posición de la cámara, la luz y los objetos
// Los hermanos (la IA está en enemigos.js); este objeto es lo único que ven de main.js
const juego = {
  estado, jugador, relojes, conexiones, terminar, aviso, registrarLogro: registrarEventoLogro,
  nodoJugador: () => (viaje.destino === null ? estado.nodo : null),          // null mientras caminas: nadie te atrapa a medio camino
  nodoObjetivoJugador: () => (viaje.destino !== null ? viaje.destino : estado.nodo),
  puertaDe: (a, b) => {
    const c = conexiones(a).find(x => x.a === b);
    return c && c.puerta ? puertaEn(NODOS[a].piso, c.puerta) : null;
  },
  abrirPuerta: d => { if (!d.abierta) alternarPuerta(d); },
};
// Director: evita que J.P., Danielle y Blanca comiencen eventos al mismo tiempo.
// pausaEntreEventos cuenta desde que termina el evento anterior.
const director = {
  activo: null,
  pausa: 0,
  puede(enemigo) {
    if (this.activo || this.pausa > 0) return false;
    this.activo = enemigo.id;
    return true;
  },
  actualizar(dt, lista) {
    this.pausa = Math.max(0, this.pausa - dt);
    if (!this.activo) return;

    const enemigo = lista.find(e => e.id === this.activo);
    if (!enemigo) { this.activo = null; this.pausa = CONFIG.pausaEntreEventos; return; }

    const termino =
      (enemigo.id === 'jp' && enemigo.fase === 'dormido') ||
      (enemigo.id === 'danielle' && enemigo.fase === 'dormida') ||
      (enemigo.id === 'blanca' && enemigo.fase === 'quieta');

    if (termino) {
      this.activo = null;
      this.pausa = CONFIG.pausaEntreEventos;
    }
  },
};
juego.director = director;
const enemigos = crearEnemigos(juego);

function actualizarEstrellasMenu() {
  const { estrellas } = obtenerProgresoExtras();
  const cont = document.getElementById('estrellasMenu');
  if (!cont) return;
  cont.replaceChildren();
  for (let i = 0; i < 3; i++) {
    const estrella = document.createElement('span');
    estrella.textContent = i < estrellas ? '★' : '☆';
    if (i < estrellas) estrella.className = 'activa';
    cont.appendChild(estrella);
  }
}
actualizarEstrellasMenu();

function aplicarVisibilidadHudPacto() {
  const ciego = Boolean(modoPactoActual?.pactos?.instintoCiego);
  elHudSuperior.style.display = ciego ? 'none' : '';
  elMira.style.display = ciego ? 'none' : '';
}

function sincronizarPuertasPorConfig() {
  listaPuertas.forEach(d => {
    const abrir = Boolean(CONFIG.puertasAbiertas);
    d.abierta = abrir;
    d.angulo = abrir ? Math.PI / 2 : 0;
    d.pivote.rotation.y = d.angulo;
    const idx = colisiones[d.piso].indexOf(d.col);
    if (abrir && idx >= 0) colisiones[d.piso].splice(idx, 1);
    if (!abrir && idx < 0) colisiones[d.piso].push(d.col);
  });
}

function aplicarModoPacto(modo) {
  modoPactoActual = modo || null;
  Object.assign(CONFIG, CONFIG_BASE);
  const pactos = modoPactoActual?.pactos || {};
  CONFIG.puertasAbiertas = Boolean(pactos.bisagrasRotas);
  aplicarDificultadPacto(modoPactoActual?.niveles, pactos);
  sincronizarPuertasPorConfig();
  enemigos.reiniciar();
  director.activo = null;
  director.pausa = 0;

  Object.assign(estado, {
    tiempoNoche: 0,
    minutos: 0,
    combustible: pactos.apagonPerpetuo ? 0 : 100,
    pctMostrado: -1,
    linterna: false,
    escondido: null,
    apagon: Boolean(pactos.apagonPerpetuo),
    apagonJP: false,
    minijuego: false,
    movimientos: 0,
    nodo: 'sala',
  });
  dibujarReloj(0);
  actualizarHoraHud(0);
  elGenRelleno.style.width = `${estado.combustible}%`;
  elGenValor.textContent = `${Math.ceil(estado.combustible)}%`;
  elGen.classList.toggle('bajo', estado.combustible < 25);
  aplicarVisibilidadHudPacto();
}

function iniciarPruebaSusto(id, alTerminar) {
  const c = cuerpos[id];
  if (!c) return;
  exterior.visible = false;
  interior.visible = false;
  scene.background = new THREE.Color(0x020203);
  scene.fog = new THREE.Fog(0x020203, 2, 10);
  renderer.setScissorTest(false);
  renderer.setViewport(0, 0, innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.clearViewOffset();
  camera.updateProjectionMatrix();
  camera.position.set(-120, 1.4, 2.5);
  camera.rotation.set(0, 0, 0);

  c.raiz.visible = true;
  ambiente.intensity = 0.08;
  linterna.intensity = 0;
  susto = {
    cuerpo: c,
    t: 0,
    alTerminar: () => {
      c.listo = false;
      if (alTerminar) alTerminar();
    },
  };
}

const extras = crearControladorExtras({
  THREE, scene, renderer, camera, interior, exterior, ambiente, linterna,
  lucesCasa, matLampara, matLamparaGen, matFuego, relojes,
  crearCuerpo, DATOS_CUERPOS, CAMAS, ALTO_PISO, estado, cuerpos,
  ajustarVista,
  setResolucionExtras,
  iniciarPruebaSusto,
  iniciarPartidaPacto: modo => {
    luna.intensity = 0.6;
    lucesFrente.forEach(l => { l.intensity = 10; });
    aplicarModoPacto(modo);
    iniciarIntro();
  },
  volverAMenu: () => {
    estado.fase = 'menu';
    luna.intensity = 0.6;
    lucesFrente.forEach(l => { l.intensity = 10; });
    ambiente.intensity = 0.9;
    scene.background = COLOR_MENU;
    scene.fog = fogMenu;
    menu.classList.remove('oculto');
    ajustarVista();
  },
});

document.getElementById('btnExtras').addEventListener('click', () => {
  menu.classList.add('oculto');
  extras.abrir();
});

const CLAVE_GUARDADO = 'before-daylight-partida';
let temporizadorGuardado = 0;
let temporizadorNotificacionLogro;

function actualizarInterfazLogros() {
  const logros = obtenerLogros();
  const total = logros.filter(logro => logro.desbloqueado).length;
  document.getElementById('btnLogros').textContent = `LOGROS ${total}/${logros.length}`;
  document.getElementById('contadorLogros').textContent = `${total}/${logros.length}`;

  const lista = document.getElementById('listaLogros');
  lista.replaceChildren();
  logros.forEach(logro => {
    const tarjeta = document.createElement('article');
    tarjeta.className = `logro${logro.desbloqueado ? '' : ' bloqueado'}`;
    const nombre = document.createElement('strong');
    const descripcion = document.createElement('p');
    if (logro.secreto && !logro.desbloqueado) {
      nombre.textContent = '???';
      descripcion.textContent = 'Logro secreto';
    } else {
      nombre.textContent = `${logro.desbloqueado ? '✓ ' : '🔒 '}${logro.nombre}`;
      descripcion.textContent = logro.descripcion;
    }
    tarjeta.append(nombre, descripcion);
    lista.append(tarjeta);
  });
}

function darLogro(id) {
  const logro = desbloquearLogro(id);
  if (!logro) return;
  actualizarInterfazLogros();
  const notificacion = document.getElementById('notificacionLogro');
  notificacion.textContent = `LOGRO DESBLOQUEADO: ${logro.nombre}`;
  notificacion.classList.add('visible');
  clearTimeout(temporizadorNotificacionLogro);
  temporizadorNotificacionLogro = setTimeout(() => notificacion.classList.remove('visible'), 3500);
}

function registrarEventoLogro(evento, datos = {}) {
  if (evento !== 'reloj-apagado' || estado.fase !== 'juego') return;

  darLogro('a-tiempo-blanca');
  darLogro('pulso-firme');
  if (datos.paciencia >= 30) darLogro('no-la-hagas-esperar');
  if (datos.paciencia > 0 && datos.paciencia <= 5) darLogro('al-borde-del-desastre');
  if (!progresoLogros.relojesApagados.includes(datos.reloj)) {
    progresoLogros.relojesApagados.push(datos.reloj);
  }
  if (progresoLogros.relojesApagados.includes('sala') &&
      progresoLogros.relojesApagados.includes('arriba')) darLogro('dos-campanadas');
}

function registrarHabitacionVisitada(nodo) {
  const habitaciones = ['cuarto1', 'cuarto2', 'cuarto3', 'cuarto4', 'bano2'];
  if (!habitaciones.includes(nodo) || progresoLogros.habitacionesVisitadas.includes(nodo)) return;
  progresoLogros.habitacionesVisitadas.push(nodo);
  if (habitaciones.every(habitacion => progresoLogros.habitacionesVisitadas.includes(habitacion))) {
    darLogro('inspector-nocturno');
  }
}

function actualizarProgresoLogros(dt) {
  if (estado.fase !== 'juego') return;

  if (estado.combustible <= 0) progresoLogros.generadorAgotado = true;
  if (estado.combustible <= 0 && estado.linterna) {
    progresoLogros.linternaEnApagon += dt;
    if (progresoLogros.linternaEnApagon >= 15) darLogro('linterna-emergencia');
  }

  const jp = enemigos.lista.find(enemigo => enemigo.id === 'jp');
  if (!progresoLogros.jpActivo && jp.fase !== 'dormido') {
    progresoLogros.jpActivo = true;
    progresoLogros.jpEscondido = false;
    progresoLogros.jpDebajoMesa = false;
  }
  if (progresoLogros.jpActivo && jp.fase === 'busca' && estado.escondido) {
    progresoLogros.jpEscondido = true;
    if (estado.escondido.userData.identificador === 'mesaComedor') progresoLogros.jpDebajoMesa = true;
  }
  if (progresoLogros.jpActivo && jp.fase === 'dormido') {
    if (progresoLogros.jpEscondido) darLogro('escondite-perfecto');
    if (progresoLogros.jpDebajoMesa) darLogro('debajo-de-la-mesa');
    progresoLogros.jpActivo = false;
  }

  const danielle = enemigos.lista.find(enemigo => enemigo.id === 'danielle');
  if (!progresoLogros.danielleActiva && danielle.fase !== 'dormida') {
    progresoLogros.danielleActiva = true;
    progresoLogros.danielleFueraSala = false;
  }
  if (progresoLogros.danielleActiva && danielle.fase === 'mira') {
    const jugadorEnSala = viaje.destino === 'sala' ||
      (viaje.destino === null && estado.nodo === 'sala');
    if (!jugadorEnSala) progresoLogros.danielleFueraSala = true;
  }
  if (progresoLogros.danielleActiva && danielle.fase === 'dormida') {
    if (progresoLogros.danielleFueraSala) darLogro('fuera-de-la-sala');
    progresoLogros.danielleActiva = false;
  }

  const jade = enemigos.lista.find(enemigo => enemigo.id === 'jade');
  if (estado.nodo === 'cuarto1' && jade.despierta) {
    if (!progresoLogros.jadeDespiertaEnCuarto) {
      progresoLogros.jadeDespiertaEnCuarto = true;
      progresoLogros.jadeMovimientos = estado.movimientos;
      progresoLogros.jadeSeMovio = false;
    } else if (estado.movimientos !== progresoLogros.jadeMovimientos) {
      progresoLogros.jadeSeMovio = true;
    }
  } else if (estado.nodo === 'cuarto1' && progresoLogros.jadeDespiertaEnCuarto &&
      !jade.despierta && !progresoLogros.jadeSeMovio) {
    progresoLogros.jadeDurmioEnCuarto = true;
  }

  if (progresoLogros.ultimoNodo === 'cuarto1' && estado.nodo !== 'cuarto1') {
    if (progresoLogros.jadeDurmioEnCuarto) darLogro('ni-un-movimiento');
    progresoLogros.jadeDespiertaEnCuarto = false;
    progresoLogros.jadeDurmioEnCuarto = false;
    progresoLogros.jadeSeMovio = false;
  }
  progresoLogros.ultimoNodo = estado.nodo;
}

function restaurarProgresoLogros(guardado) {
  progresoLogros = Object.assign(crearProgresoLogros(), guardado || {});
  ['habitacionesVisitadas', 'relojesApagados'].forEach(campo => {
    if (!Array.isArray(progresoLogros[campo])) progresoLogros[campo] = [];
  });
}

function guardarPartida() {
  if (!enemigos || estado.fase !== 'juego') return;

  const datos = {
    version: 1,
    modoPacto: modoPactoActual,
    estado: {
      tiempoNoche: estado.tiempoNoche,
      minutos: estado.minutos,
      combustible: estado.combustible,
      linterna: estado.linterna,
      escondidoNombre: estado.escondido?.userData?.nombre || null,
      apagon: estado.apagon,
      apagonJP: estado.apagonJP,
      nodo: estado.nodo,
      movimientos: estado.movimientos,
    },
    jugador: {
      x: jugador.x, z: jugador.z, y: jugador.y,
      piso: jugador.piso, yaw: jugador.yaw, pitch: jugador.pitch,
    },
    puertas: listaPuertas.map(d => d.abierta),
    director: { activo: director.activo, pausa: director.pausa },
    progresoLogros,
    enemigos: enemigos.lista.map(e => ({
      id: e.id,
      fase: e.fase,
      nodo: e.nodo,
      temporizador: e.temporizador,
      espera: e.espera,
      ruta: e.ruta,
      paradas: e.paradas,
      objetivo: e.objetivo,
      crujido: e.crujido,
      cazando: e.cazando,
      despierta: e.despierta,
      gracia: e.gracia,
      estabaAqui: e.estabaAqui,
      vistos: e.vistos,
      reloj: e.reloj,
      paciencia: e.paciencia,
      timbre: e.timbre,
      fallos: e.fallos,
    })),
  };

  localStorage.setItem(CLAVE_GUARDADO, JSON.stringify(datos));
  document.getElementById('btnContinuar').hidden = false;
}

function cargarPartida() {
  let datos;
  try {
    datos = JSON.parse(localStorage.getItem(CLAVE_GUARDADO));
  } catch {
    localStorage.removeItem(CLAVE_GUARDADO);
    return false;
  }
  if (!datos || datos.version !== 1) return false;

  aplicarModoPacto(datos.modoPacto || null);

  Object.assign(estado, datos.estado, {
    fase: 'juego',
    pausado: false,
    escondido: null,
    minijuego: false,
    pctMostrado: -1,
  });
  actualizarCursor();
  restaurarProgresoLogros(datos.progresoLogros);
  Object.assign(jugador, datos.jugador);
  viaje.destino = null;
  viaje.puntos = [];
  viaje.i = 0;

  datos.puertas?.forEach((abierta, i) => {
    const d = listaPuertas[i];
    if (!d) return;
    d.abierta = abierta;
    d.angulo = abierta ? Math.PI / 2 : 0;
    d.pivote.rotation.y = d.angulo;
    const colIndex = colisiones[d.piso].indexOf(d.col);
    if (abierta && colIndex >= 0) colisiones[d.piso].splice(colIndex, 1);
    if (!abierta && colIndex < 0) colisiones[d.piso].push(d.col);
  });

  datos.enemigos?.forEach(datosEnemigo => {
    const enemigo = enemigos.lista.find(e => e.id === datosEnemigo.id);
    if (enemigo) Object.assign(enemigo, datosEnemigo);
  });

  director.activo = datos.director?.activo || null;
  director.pausa = datos.director?.pausa || 0;

  if (datos.estado.escondidoNombre) {
    const escondite = escondites.find(e => e.userData.nombre === datos.estado.escondidoNombre);
    if (escondite) {
      estado.escondido = escondite;
      jugador.x = escondite.userData.interior.x;
      jugador.z = escondite.userData.interior.z;
      elEscondido.classList.remove('oculto');
    }
  }

  exterior.visible = false;
  menu.classList.add('oculto');
  panelNota.classList.add('oculto');
  controlesMovil.classList.remove('oculto');
  fade.style.opacity = 0;
  scene.fog = fogJuego;
  scene.background = COLOR_JUEGO;
  elHudJuego.classList.remove('oculto');
  dibujarReloj(estado.minutos);
  actualizarHoraHud(estado.minutos);
  ocultarMarcadores();
  if (!estado.escondido) mostrarMarcadores();
  ajustarVista();
  temporizadorGuardado = 0;
  return true;
}

const btnContinuar = document.getElementById('btnContinuar');
btnContinuar.hidden = !localStorage.getItem(CLAVE_GUARDADO);
btnContinuar.addEventListener('click', cargarPartida);

const reloj = new THREE.Clock();
let t = 0;

const COLOR_FONDO_EXTRAS = new THREE.Color(0x060709);
const fogFondoExtras = new THREE.Fog(0x060709, 2, 26);

function animar() {
  requestAnimationFrame(animar);
  const dt = Math.min(reloj.getDelta(), 0.1);
  t += dt;

  // Este es el exterior con la ceniza animada y las ventanas parpadeando, la cual vemos en nuestro menu
  if (exterior.visible || (estado.fase === 'extras' && !susto)) {
    animarCeniza(dt);
    const brillo = estado.fase === 'extras' ? 0.24 : 1;
    matsVentana.forEach((mat, i) => {
      let f = 0.75 + 0.25 * Math.sin(t * 3 + i * 2);
      if (Math.random() > 0.985) f *= 0.25;
      f *= brillo;
      mat.color.setRGB(f, 0.7 * f, 0.35 * f);
    });
  }

  let renderizar = true;

  if (estado.fase === 'menu') {
    // Aqui nuestra camara se mueve suavemente en el menu para que se vea comodo
    camera.position.set(OX, 1.7, 11 - Math.sin(t * 0.12) * 0.5);
    camera.rotation.set(0.06 + Math.sin(t * 0.2) * 0.02, Math.sin(t * 0.25) * 0.12, 0);
  } else if (estado.fase === 'extras') {
    if (susto) {
      renderer.setScissorTest(false);
      renderer.setViewport(0, 0, innerWidth, innerHeight);
      actualizarSusto(dt);
    } else {
      // Pasada 1: casa exterior tenue con ceniza cayendo detrás del panel de Extras (como en Logros)
      renderer.setScissorTest(false);
      renderer.setViewport(0, 0, innerWidth, innerHeight);
      exterior.visible = true;
      interior.visible = false;
      extras.ocultar3D();
      scene.background = COLOR_FONDO_EXTRAS;
      scene.fog = fogFondoExtras;
      ambiente.intensity = 0.14;
      linterna.intensity = 0;
      luna.intensity = 0.12;
      lucesFrente.forEach(l => { l.intensity = 1.8; });
      camera.aspect = innerWidth / innerHeight;
      camera.clearViewOffset();
      camera.updateProjectionMatrix();
      camera.position.set(OX, 1.7, 11 - Math.sin(t * 0.12) * 0.5);
      camera.rotation.set(0.06 + Math.sin(t * 0.2) * 0.02, Math.sin(t * 0.25) * 0.12, 0);
      renderer.render(scene, camera);

      // Pasada 2: contenido interactivo de Extras (y recorte 3D dentro de #extrasVisor si aplica)
      extras.actualizar(dt, t);
      renderizar = extras.necesitaRender3D();
    }
  } else if (estado.fase === 'intro') {
    actualizarIntro(dt);
  } else {
    if (estado.fase === 'juego') actualizarJuego(dt);
    colocarCamara();
    actualizarLuces();
    actualizarSusto(dt);
  }

  if (renderizar) renderer.render(scene, camera);
}
document.getElementById('btnJugar').disabled = false;
document.getElementById('btnExtras').disabled = false;
document.getElementById('estadoCarga')?.remove();
animar();
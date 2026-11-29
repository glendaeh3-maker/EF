import * as THREE from 'three';

// Aqui lo que hace es definir constantes, como la casa en nuestro menu (que se vea lejos) y que se vea pixeleado
const OX = 100;    // la casa exterior (menú e introducción) queda lejos de la casa interior (juego)
const PIXEL = 4;   // estilo pixelado: 3 = suave, 4 = equilibrado, 6 = muy grueso

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const suave = x => x * x * (3 - 2 * x);
const frenar = x => 1 - Math.pow(1 - x, 3);
const acelerar = x => x * x * x;

// Como de costumbre definimos los colores de fondo y la niebla para el menú y el juego
const COLOR_MENU = new THREE.Color(0x15171a);
const COLOR_JUEGO = new THREE.Color(0x000000);
const fogMenu = new THREE.Fog(0x15171a, 2, 17);
const fogJuego = new THREE.Fog(0x000000, 3, 18);

const scene = new THREE.Scene();
scene.background = COLOR_MENU;
scene.fog = fogMenu;

const camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.1, 50);
camera.position.set(OX, 1.7, 7);
camera.rotation.order = 'YXZ';

const renderer = new THREE.WebGLRenderer({ antialias: false });
renderer.setPixelRatio(1);
renderer.setSize(Math.floor(innerWidth / PIXEL), Math.floor(innerHeight / PIXEL), false);
document.body.appendChild(renderer.domElement);

addEventListener('resize', () => {
  renderer.setSize(Math.floor(innerWidth / PIXEL), Math.floor(innerHeight / PIXEL), false);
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

// Diseñamos la casa por dentro y por fuera, con sus materiales y luces
const matSala = new THREE.MeshStandardMaterial({ color: 0x3a3a42 });
const matPasillo = new THREE.MeshStandardMaterial({ color: 0x1a1a20 });

function bloque(w, h, d, x, y, z, mat) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  scene.add(m);
  return m;
}

// Sala (6 x 3 x 6)
bloque(6, 0.2, 6, 0, -0.1, 0, matSala);         // piso
bloque(6, 0.2, 6, 0, 3.1, 0, matSala);          // techo
bloque(6, 3, 0.2, 0, 1.5, 3.1, matSala);        // pared de atrás
bloque(0.2, 3, 6, -3.1, 1.5, 0, matSala);       // pared izquierda
bloque(0.2, 3, 6, 3.1, 1.5, 0, matSala);        // pared derecha
bloque(2.1, 3, 0.2, -1.95, 1.5, -3.1, matSala); // frente, izquierda
bloque(2.1, 3, 0.2, 1.95, 1.5, -3.1, matSala);  // frente, derecha
bloque(1.8, 0.5, 0.2, 0, 2.75, -3.1, matSala);  // frente, arriba (deja el hueco de la puerta)

// Pasillo (3.4 de ancho, 16 de largo)
bloque(3.4, 0.2, 16, 0, -0.1, -11.2, matPasillo);
bloque(3.4, 0.2, 16, 0, 3.1, -11.2, matPasillo);
bloque(0.2, 3, 16, -1.7, 1.5, -11.2, matPasillo);
bloque(0.2, 3, 16, 1.7, 1.5, -11.2, matPasillo);
bloque(3.4, 3, 0.2, 0, 1.5, -19.3, matPasillo);

// Puerta (abierta = arriba, cerrada = baja a y = 1.25) - Posdata: esto cambiara
const puerta = bloque(1.8, 2.5, 0.14, 0, 3.8, -3.1,
  new THREE.MeshStandardMaterial({ color: 0x555a60, metalness: 0.6, roughness: 0.4 }));
puerta.userData.accion = 'puerta';

// Botón rojo (puerta) e interruptor amarillo (luz, se activa en el paso 2) - Posdata esto cambiara
const boton = bloque(0.3, 0.3, 0.1, 2.0, 1.5, -2.9,
  new THREE.MeshStandardMaterial({ color: 0xff2222, emissive: 0x550000 }));
boton.userData.accion = 'puerta';

const interruptor = bloque(0.3, 0.3, 0.1, -2.0, 1.5, -2.9,
  new THREE.MeshStandardMaterial({ color: 0xffcc00, emissive: 0x554400 }));
interruptor.userData.accion = 'luz';

const interactivos = [puerta, boton, interruptor];

// Registro de Luces en la casa
scene.add(new THREE.AmbientLight(0x202030, 0.6));
const luzSala = new THREE.PointLight(0xffe0a0, 12, 9);
luzSala.position.set(0, 2.7, 0);
scene.add(luzSala);
const luzPasillo = new THREE.PointLight(0x4466ff, 6, 12);
luzPasillo.position.set(0, 2.5, -8);
scene.add(luzPasillo);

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

// Cuerpo, techo a dos aguas, chimenea y porche
agregar(new THREE.BoxGeometry(8, 4.5, 6), new THREE.MeshStandardMaterial({ color: 0x221f1f, roughness: 1 }), 0, 2.25, -6);

const forma = new THREE.Shape();
forma.moveTo(-4.6, 0); forma.lineTo(4.6, 0); forma.lineTo(0, 2.8); forma.closePath();
const geoTecho = new THREE.ExtrudeGeometry(forma, { depth: 6.8, bevelEnabled: false });
geoTecho.translate(0, 0, -3.4);
agregar(geoTecho, new THREE.MeshStandardMaterial({ color: 0x120f10 }), 0, 4.5, -6);

agregar(new THREE.BoxGeometry(0.8, 2, 0.8), new THREE.MeshStandardMaterial({ color: 0x151212 }), 2.6, 5.6, -7);
agregar(new THREE.BoxGeometry(2.4, 0.3, 1.6), new THREE.MeshStandardMaterial({ color: 0x1a1816 }), 0, 0.15, -2.2);
agregar(new THREE.BoxGeometry(1.2, 2.2, 0.12), new THREE.MeshStandardMaterial({ color: 0x2b1a10 }), 0, 1.1, -2.94);

// Ventanas encendidas (parpadean) con su marco
const matMarco = new THREE.MeshStandardMaterial({ color: 0x0a0807 });
const matsVentana = [];
[-2.4, 2.4].forEach(x => {
  const mat = new THREE.MeshBasicMaterial({ color: 0xffb45a });
  matsVentana.push(mat);
  agregar(new THREE.BoxGeometry(1.1, 1.3, 0.1), mat, x, 2.5, -2.95);
  agregar(new THREE.BoxGeometry(1.1, 0.08, 0.12), matMarco, x, 2.5, -2.9);
  agregar(new THREE.BoxGeometry(0.08, 1.3, 0.12), matMarco, x, 2.5, -2.9);
});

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
arbol(-6, -2, 6); arbol(6.5, -1, 5.5); arbol(-11, -8, 7);
arbol(10, -9, 6.5); arbol(-3.5, 2, 4.5); arbol(4, 3, 5);

// Luz cálida de las ventanas y luz fría de luna
const luzFrente = new THREE.PointLight(0xff9a40, 10, 12);
luzFrente.position.set(OX, 2.4, -1.2);
exterior.add(luzFrente);
const luna = new THREE.DirectionalLight(0x5a6a99, 0.6);
luna.position.set(OX + 5, 10, 8);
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
// fase: 'menu' -> 'intro' -> 'nota' -> 'juego'
const estado = { puertaCerrada: false, fase: 'menu' };
ajustarVista();

// Aqui definimos los controles (Point n click) - mi objetivo principal
const LIM_YAW = 0.9, LIM_PITCH = 0.25;
const raycaster = new THREE.Raycaster();
const objetivo = { yaw: 0, pitch: 0 };
let arrastrando = false, ultimoX = 0, ultimoY = 0, movio = 0;
const canvas = renderer.domElement;

canvas.addEventListener('pointerdown', e => {
  arrastrando = true;
  ultimoX = e.clientX; ultimoY = e.clientY; movio = 0;
  canvas.setPointerCapture(e.pointerId);
});

canvas.addEventListener('pointermove', e => {
  if (e.pointerType === 'mouse') {
    // PC: la cámara sigue la posición del mouse
    objetivo.yaw = -((e.clientX / innerWidth) * 2 - 1) * LIM_YAW;
    objetivo.pitch = -((e.clientY / innerHeight) * 2 - 1) * LIM_PITCH;
  }
});

canvas.addEventListener('pointerup', e => {
  arrastrando = false;
  if (movio < 10) clic(e.clientX, e.clientY);   // fue un clic o un toque, no un arrastre
});

function clic(x, y) {
  const m = new THREE.Vector2((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1);
  raycaster.setFromCamera(m, camera);
  const hit = raycaster.intersectObjects(interactivos)[0];
  if (hit) alInteractuar(hit.object.userData.accion);
}

function alInteractuar(accion) {
  if (estado.fase !== 'juego') return;
  if (accion === 'puerta') estado.puertaCerrada = !estado.puertaCerrada;
}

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
  { de: 7.0,  a: 11.5, texto: 'Bueno ya llego el taxi, enserio agradezco que me ayudaras con mi casa...' },
  { de: 12.0, a: 16.0, texto: 'No te preocupes, la puerta esta semiabierta, con luces abiertas para que no te pierdas' },
  { de: 16.5, a: 21.0, texto: 'En la sala principal te dejé una nota con las llaves. Léela con calma y haz exactamente lo que dice.' },
  { de: 21.5, a: 25.5, texto: 'Que tengas buena noche. Nos vemos al amanecer.' },
];

const tramo = (v, [a, b]) => clamp((v - a) / (b - a), 0, 1);
const intro = { t: 0, linea: -2 };

//Aqui empieza la introducción, con el dueño de la casa y su taxi, que deja al jugador solo en la casa
function iniciarIntro() {
  estado.fase = 'intro';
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
  camera.position.set(0, 1.5, 0);
  camera.rotation.set(0, 0, 0);
  objetivo.yaw = 0; objetivo.pitch = 0;
  fade.style.opacity = 0;
  subtitulo.style.opacity = 0;
  btnSaltar.classList.add('oculto');
  panelNota.classList.remove('oculto');
  ajustarVista();
}

document.getElementById('btnJugar').addEventListener('click', iniciarIntro);
btnSaltar.addEventListener('click', entrarASala);
document.getElementById('btnEntendido').addEventListener('click', () => {
  panelNota.classList.add('oculto');
  estado.fase = 'juego';
});

// Aqui se muestra la animación principal del juego, que se llama en cada frame y actualiza la posición de la cámara, la luz y los objetos
const reloj = new THREE.Clock();
let t = 0;

function animar() {
  requestAnimationFrame(animar);
  const dt = Math.min(reloj.getDelta(), 0.1);
  t += dt;

  // Este es el exterior con la ceniza animada y las ventanas parpadeando, la cual vemos en nuestro menu
  if (exterior.visible) {
    animarCeniza(dt);
    matsVentana.forEach((mat, i) => {
      let f = 0.75 + 0.25 * Math.sin(t * 3 + i * 2);
      if (Math.random() > 0.985) f *= 0.25;
      mat.color.setRGB(f, 0.7 * f, 0.35 * f);
    });
  }

  // Aqui nuestra camara se mueve suavemente en el menu para que se vea comodo
  if (estado.fase === 'menu') {
    objetivo.yaw = Math.sin(t * 0.25) * 0.12;
    objetivo.pitch = 0.06 + Math.sin(t * 0.2) * 0.02;
    camera.position.set(OX, 1.7, 6.5 - Math.sin(t * 0.12) * 0.5);
  }

  if (estado.fase === 'intro') {
    actualizarIntro(dt);   // la animación controla la cámara
  } else {
    // Aqui la camara se mueve hacia donde el jugador mueve con el mouse
    camera.rotation.y += (objetivo.yaw - camera.rotation.y) * 0.08;
    camera.rotation.x += (objetivo.pitch - camera.rotation.x) * 0.08;
  }

  // Los controles de la puerta, Posdata: La cual quitare porque fue prueba inicial, no quiero que sea tan fnaf
  const yDestino = estado.puertaCerrada ? 1.25 : 3.8;
  puerta.position.y += (yDestino - puerta.position.y) * 0.12;

  // La sala parpadea que miedoo
  luzSala.intensity = 10 + Math.sin(t * 20) * (Math.random() > 0.97 ? 8 : 0.5);

  renderer.render(scene, camera);
}
animar();
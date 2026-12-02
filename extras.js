// Sistema de Extras estilo FNAF (basado fielmente en el diseño extras-premium-fnaf):
// 1) Recuerdos Rotos (Ilustración sombreada con linterna real + toggle a Modelo 3D + Jumpscare 3D)
// 2) Central CCTV Corrupta (Cámaras reales 3D en la casa + estática VHS + sabotajes cerca del lente)
// 3) El Pacto de las 8 Horas (Altar carmesí con retratos corrompidos + maldiciones jugables)

import { sonidos, ambienteExtras } from './sonido.js';

const CLAVE_EXTRAS = 'before-daylight-extras';
const OX_EXTRAS = -120;

export const HERMANOS_INFO = [
  {
    id: 'jp', nombre: 'J.P.', cuarto: 'Cuarto 3', rol: 'El ladrón de luz',
    coat: '#681212', skin: '#c89a7c', hair: '#110d0b', eye: '#ffffff', smile: true,
    lore: 'Odia ver encendidas las bombillas de la casa. Cuando baja el interruptor, escucha cerca de las puertas.',
  },
  {
    id: 'danielle', nombre: 'Danielle', cuarto: 'Cuarto 4', rol: 'La sombra del pasillo',
    coat: '#bdbdc7', skin: '#d8d0c8', hair: '#070709', eye: null, bangs: true, dress: true,
    lore: 'Su cama rechina segundos antes de caminar directo a la sala. Ni el ropero te oculta de su mirada.',
  },
  {
    id: 'glenda', nombre: 'Glenda', cuarto: 'Cuarto 1', rol: 'La bestia del apagón',
    coat: '#26201c', skin: '#9d7963', hair: '#21130d', eye: '#ff2211', wide: 1.25,
    lore: 'Duerme mientras el motor ruge. Si el tanque llega a 0%, no hay escondite seguro bajo este techo.',
  },
  {
    id: 'jade', nombre: 'Jade', cuarto: 'Cuarto 2', rol: 'La vigía inmóvil',
    coat: '#22593e', skin: '#c89a7c', hair: '#382211', eye: '#fff08a', small: 0.88,
    lore: 'No persigue a nadie: espera sentada en su cama. Si das un paso mientras te mira, estás muerto.',
  },
  {
    id: 'blanca', nombre: 'Blanca', cuarto: 'Cuarto 4', rol: 'La obsesión del tiempo',
    coat: '#dedede', skin: '#e8e0d8', hair: '#efefef', eye: '#050505', tall: 1.1, dress: true,
    lore: 'Cada campanada agota su paciencia. Si dejas sonar el reloj demasiado tiempo, te alcanzará.',
  },
];

export const PACTOS_INFO = [
  { id: 'apagonPerpetuo', nombre: 'Apagón Perpetuo', pago: 220, desc: 'Generador roto al 0% toda la noche. Solo linterna y oído.' },
  { id: 'bisagrasRotas', nombre: 'Bisagras Rotas', pago: 160, desc: 'Las puertas no se pueden cerrar (sin freno de 2.5s).' },
  { id: 'instintoCiego', nombre: 'Instinto Ciego', pago: 140, desc: 'Sin HUD superior, sin mira y sin avisos de texto.' },
  { id: 'doblePendulo', nombre: 'Doble Péndulo', pago: 180, desc: 'Paciencia de Blanca reducida a 18s y descansos más cortos.' },
];

const NIVELES_ROMANOS = ['OFF', 'I', 'II', 'III', 'PESADILLA'];

const CAMARAS = [
  { id: 'CAM 01', nombre: 'Sala Principal', desc: 'Chimenea · Mesa · Reloj #1', pos: [6.2, 2.55, 6.2], look: [-2.5, 1.0, 2.0], evento: 'Sombra en la sala', sib: 'danielle' },
  { id: 'CAM 02', nombre: 'Cuarto Generador', desc: 'Motor diésel · Barriles', pos: [-1.35, 2.55, -0.45], look: [-3.0, 0.7, -5.2], evento: 'Vaciar Tanque (0%)', sib: 'glenda' },
  { id: 'CAM 03', nombre: 'Cuarto 1 (Glenda)', desc: 'Camas · TV azul · Fotos', pos: [-0.5, 2.55, -0.5], look: [2.4, 0.85, -4.8], evento: 'Despertar a Glenda', sib: 'glenda' },
  { id: 'CAM 04', nombre: 'Cuarto 2 (Jade)', desc: 'Cama celeste · Laptop', pos: [4.4, 2.55, -0.5], look: [7.5, 0.75, -5.3], evento: 'Jade te observa', sib: 'jade' },
  { id: 'CAM 05', nombre: 'Cuarto 3 (J.P.)', desc: 'Cama azul · Escritorio', pos: [-4.85, 5.75, -2.4], look: [-7.6, 4.0, -5.5], evento: 'Cortar Luces (J.P.)', sib: 'jp' },
  { id: 'CAM 06', nombre: 'Cuarto 4 (Litera)', desc: 'Litera · Fotos de familia', pos: [-0.35, 5.75, -2.4], look: [-3.2, 4.2, -5.0], evento: 'Rechinar Litera', sib: 'danielle' },
  { id: 'CAM 07', nombre: 'Baño 2', desc: 'Bañera · Reloj #2', pos: [0.35, 5.75, -2.4], look: [2.6, 4.1, -5.6], evento: 'Aparición de Blanca', sib: 'blanca' },
  { id: 'CAM 08', nombre: 'Trastero (Secreto)', desc: 'Árbol navideño · Cajas', pos: [4.8, 5.75, -2.2], look: [7.6, 4.2, -5.8], evento: 'Susurro en el trastero', sib: null },
];

function leerProgreso() {
  try {
    const raw = JSON.parse(localStorage.getItem(CLAVE_EXTRAS) || '{}');
    return {
      estrellas: Math.min(3, Math.max(0, Number(raw.estrellas) || 0)),
      mejorPaga: Math.max(0, Number(raw.mejorPaga) || 0),
      nochesGanadas: Math.max(0, Number(raw.nochesGanadas) || 0),
      pactosGanados: Array.isArray(raw.pactosGanados) ? raw.pactosGanados : [],
    };
  } catch {
    return { estrellas: 0, mejorPaga: 0, nochesGanadas: 0, pactosGanados: [] };
  }
}

export function obtenerProgresoExtras() {
  return leerProgreso();
}

export function calcularPaga(niveles, pactos) {
  const sumaNiveles = Object.values(niveles).reduce((acc, v) => acc + v * 25, 0);
  const sumaPactos = PACTOS_INFO.reduce((acc, p) => acc + (pactos[p.id] ? p.pago : 0), 0);
  return 120 + sumaNiveles + sumaPactos;
}

export function registrarVictoriaExtras(modoPacto) {
  const actual = leerProgreso();
  const niveles = modoPacto?.niveles || { jp: 2, danielle: 2, glenda: 2, jade: 2, blanca: 2 };
  const pactos = modoPacto?.pactos || {};
  const activos = Object.keys(pactos).filter(k => pactos[k]);
  const paga = calcularPaga(niveles, pactos);
  const todosPesadilla = Object.values(niveles).every(n => n === 4);

  let estrellasRun = 1;
  if (activos.length >= 1 || Object.values(niveles).every(n => n >= 3)) estrellasRun = 2;
  if (activos.length >= 2 || todosPesadilla) estrellasRun = 3;

  const pactosUnicos = Array.from(new Set([...actual.pactosGanados, ...activos]));
  const actualizado = {
    estrellas: Math.max(actual.estrellas, estrellasRun),
    mejorPaga: Math.max(actual.mejorPaga, paga),
    nochesGanadas: actual.nochesGanadas + 1,
    pactosGanados: pactosUnicos,
  };
  localStorage.setItem(CLAVE_EXTRAS, JSON.stringify(actualizado));
  return { paga, estrellasRun, actualizado };
}

export function crearControladorExtras(deps) {
  const {
    THREE, scene, renderer, camera, interior, exterior, ambiente, linterna,
    lucesCasa, matLampara, matLamparaGen, matFuego, relojes,
    crearCuerpo, DATOS_CUERPOS, CAMAS, ALTO_PISO, estado,
    ajustarVista, setResolucionExtras, iniciarPruebaSusto, iniciarPartidaPacto, volverAMenu,
  } = deps;

  const panel = document.getElementById('panelExtras');
  const visor = document.getElementById('extrasVisor');
  const stage = document.getElementById('extrasStage');
  const ctx = stage ? stage.getContext('2d') : null;
  const panelLateral = document.getElementById('extrasPanel');
  const hintEl = document.getElementById('extrasHint');
  const secretHintEl = document.getElementById('extrasSecretHint');
  const btnAudio = document.getElementById('btnAudioExtras');

  // Escenario 3D aislado para la vista opcional "Modelo 3D Real" en Recuerdos Rotos
  const escenaExtras = new THREE.Group();
  escenaExtras.visible = false;
  scene.add(escenaExtras);

  const sueloExtras = new THREE.Mesh(
    new THREE.PlaneGeometry(24, 24),
    new THREE.MeshStandardMaterial({ color: 0x09090b, roughness: 1 })
  );
  sueloExtras.rotation.x = -Math.PI / 2;
  sueloExtras.position.set(OX_EXTRAS, 0, 0);
  escenaExtras.add(sueloExtras);

  const luzFoco = new THREE.PointLight(0xff1e1e, 0, 12);
  luzFoco.position.set(OX_EXTRAS + 0.4, 1.3, 2.2);
  escenaExtras.add(luzFoco);

  const modelos = {};
  Object.keys(DATOS_CUERPOS).forEach(id => {
    const m = crearCuerpo(DATOS_CUERPOS[id], escenaExtras);
    m.raiz.position.set(OX_EXTRAS, 0, 0);
    m.raiz.visible = false;
    modelos[id] = m;
  });

  const fogRecuerdos = new THREE.Fog(0x020203, 3, 13);
  const fogCctv = new THREE.Fog(0x030704, 4, 22);
  const colorRecuerdos = new THREE.Color(0x020203);
  const colorCctv = new THREE.Color(0x030704);

  const ex = {
    abierto: false,
    tab: 'recuerdos',        // 'recuerdos' | 'cctv' | 'pacto'
    vista: 'ilustracion',    // 'ilustracion' | '3d'
    audio: true,
    hermanoIdx: 0,
    luz: 'linterna',         // 'linterna' | 'rojo' | 'apagon' | 'estrobo'
    pose: 'pie',             // 'pie' | 'dormido' | 'acecho'
    autoGiro: true,
    rotY: 0.3,
    arrastrando: false,
    ultimoX: 0,
    mouseX: 0.5,             // 0..1 dentro de #extrasVisor
    mouseY: 0.5,
    mouseInside: false,
    tiempoMirado: 0,
    espasmo: 0,
    secreto: false,
    camIdx: 0,
    sabotajeT: 0,
    sabotajeMsg: '',
    signalLoss: 0,
    niveles: { jp: 2, danielle: 2, glenda: 2, jade: 2, blanca: 2 },
    pactos: { apagonPerpetuo: false, bisagrasRotas: false, instintoCiego: false, doblePendulo: false },
  };

  function sincronizarTamanoCanvas() {
    if (!stage) return;
    const r = visor.getBoundingClientRect();
    const w = Math.max(480, Math.round(r.width || 640));
    const h = Math.max(300, Math.round(r.height || 400));
    if (stage.width !== w || stage.height !== h) {
      stage.width = w;
      stage.height = h;
    }
  }

  // Dibujo anatómico estilizado idéntico al mockup extras-premium-fnaf
  function drawHorrorFigure(cx, cy, scale, sib, opts = {}) {
    if (!ctx) return;
    const {
      headTilt = 0, lookX = 0, lookY = 0, twitch = 0,
      onlyEyes = false, corruption = 0, ghostAlpha = 1,
    } = opts;

    const w = scale * (sib.wide || 1) * (sib.small || 1);
    const h = scale * (sib.tall || 1) * (sib.small || 1);

    ctx.save();
    ctx.globalAlpha = ghostAlpha;
    ctx.translate(cx + twitch * 8, cy + Math.abs(twitch) * 4);

    if (!onlyEyes) {
      const bodyGrad = ctx.createLinearGradient(0, -h * 0.65, 0, h * 0.45);
      bodyGrad.addColorStop(0, sib.coat);
      bodyGrad.addColorStop(1, '#040406');

      ctx.fillStyle = bodyGrad;
      ctx.beginPath();
      ctx.moveTo(-w * 0.28, h * 0.42);
      ctx.lineTo(-w * 0.24, -h * 0.26);
      ctx.quadraticCurveTo(0, -h * 0.36, w * 0.24, -h * 0.26);
      ctx.lineTo(w * 0.28, h * 0.42);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#090708';
      ctx.fillRect(-w * 0.06, -h * 0.38, w * 0.12, h * 0.14);

      if (sib.dress) {
        ctx.fillStyle = sib.hair;
        ctx.beginPath();
        ctx.roundRect(-w * 0.19, -h * 0.66, w * 0.38, h * 0.56, 12);
        ctx.fill();
      }
    }

    ctx.save();
    ctx.translate(0, -h * 0.52);
    ctx.rotate(headTilt + twitch * 0.18);

    if (!onlyEyes) {
      const faceGrad = ctx.createRadialGradient(-w * 0.03, -h * 0.03, w * 0.02, 0, 0, w * 0.18);
      faceGrad.addColorStop(0, sib.skin);
      faceGrad.addColorStop(0.75, '#47362c');
      faceGrad.addColorStop(1, '#080607');
      ctx.fillStyle = faceGrad;
      ctx.beginPath();
      ctx.ellipse(0, 0, w * 0.145, h * 0.165, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = sib.hair;
      ctx.beginPath();
      ctx.ellipse(0, -h * 0.07, w * 0.155, h * 0.11, 0, Math.PI, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#050406';
      ctx.beginPath();
      ctx.ellipse(-w * 0.055, -h * 0.015, w * 0.036, h * 0.028, 0, 0, Math.PI * 2);
      ctx.ellipse(w * 0.055, -h * 0.015, w * 0.036, h * 0.028, 0, 0, Math.PI * 2);
      ctx.fill();

      if (sib.bangs) {
        ctx.fillStyle = '#050507';
        for (let i = -3; i <= 3; i++) {
          ctx.beginPath();
          ctx.moveTo(i * w * 0.042, -h * 0.12);
          ctx.lineTo(i * w * 0.042 + w * 0.02, h * 0.05 + (i % 2) * 8);
          ctx.lineTo(i * w * 0.042 - w * 0.02, h * 0.04);
          ctx.closePath();
          ctx.fill();
        }
      }
    }

    const eyeGlow = corruption >= 3 ? '#ff1e1e' : (sib.eye || (corruption >= 2 ? '#ffffff' : null));
    if (eyeGlow) {
      const px = lookX * w * 0.014;
      const py = lookY * h * 0.01;
      ctx.save();
      ctx.shadowColor = eyeGlow;
      ctx.shadowBlur = onlyEyes ? 18 : 10;
      ctx.fillStyle = eyeGlow;
      const er = onlyEyes ? w * 0.018 : w * 0.015;
      ctx.beginPath();
      ctx.arc(-w * 0.055 + px, -h * 0.015 + py, er, 0, Math.PI * 2);
      ctx.arc(w * 0.055 + px, -h * 0.015 + py, er, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    if ((sib.smile || corruption >= 2) && !onlyEyes) {
      ctx.strokeStyle = corruption >= 3 ? '#991b1b' : '#e5e7eb';
      ctx.lineWidth = 1.6 + corruption * 0.4;
      ctx.beginPath();
      const mouthW = w * (0.055 + corruption * 0.012);
      ctx.arc(0, h * 0.05, mouthW, 0.15, Math.PI - 0.15);
      ctx.stroke();
    }

    if (corruption >= 2 && !onlyEyes) {
      ctx.strokeStyle = '#7f1d1d';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-w * 0.09, -h * 0.08);
      ctx.lineTo(-w * 0.06, -h * 0.02);
      ctx.lineTo(-w * 0.08, h * 0.04);
      if (corruption >= 4) {
        ctx.moveTo(w * 0.07, -h * 0.06);
        ctx.lineTo(w * 0.04, h * 0.02);
        ctx.lineTo(w * 0.08, h * 0.08);
      }
      ctx.stroke();
    }

    ctx.restore();
    ctx.restore();
  }

  function drawFilmGrainAndVignette(W, H, t, grainAmt = 0.06) {
    if (!ctx) return;
    for (let i = 0; i < 90; i++) {
      const x = (Math.sin(i * 91.7 + t * 13) * 0.5 + 0.5) * W;
      const y = (Math.cos(i * 47.3 + t * 19) * 0.5 + 0.5) * H;
      ctx.fillStyle = i % 2 ? `rgba(255,255,255,${grainAmt})` : `rgba(0,0,0,${grainAmt * 2})`;
      ctx.fillRect(x, y, 2, 1.5);
    }
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    for (let y = 0; y < H; y += 3) ctx.fillRect(0, y, W, 1);
    const v = ctx.createRadialGradient(W / 2, H / 2, H * 0.22, W / 2, H / 2, W * 0.72);
    v.addColorStop(0, 'rgba(0,0,0,0)');
    v.addColorStop(1, 'rgba(0,0,0,0.88)');
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, W, H);
  }

  function renderRecuerdosCanvas(W, H, t, dt) {
    if (!ctx) return;
    const sib = HERMANOS_INFO[ex.hermanoIdx];

    if (ex.vista === '3d') {
      // Fondo transparente para mostrar el modelo 3D real debajo
      ctx.clearRect(0, 0, W, H);
      if (ex.luz === 'apagon') {
        if (ex.secreto) {
          ctx.fillStyle = 'rgba(220,38,38,0.9)';
          ctx.font = 'bold 12px monospace';
          ctx.textAlign = 'center';
          ctx.fillText('"...NO SOY EL ÚNICO QUE REGRESA A LAS 8:00 AM..." — EL JEFE', W / 2, H - 24);
        } else {
          ctx.fillStyle = 'rgba(255,255,255,0.28)';
          ctx.font = '10px monospace';
          ctx.textAlign = 'center';
          ctx.fillText('(Haz clic en la oscuridad para buscar mensajes ocultos)', W / 2, H - 18);
        }
      }
      ctx.textAlign = 'left';
      ctx.fillStyle = 'rgba(226,232,240,0.78)';
      ctx.font = 'bold 13px monospace';
      ctx.fillText(`ARCHIVO // ${sib.nombre.toUpperCase()} (3D)`, 18, 28);
      ctx.fillStyle = 'rgba(248,113,113,0.82)';
      ctx.font = '10px monospace';
      ctx.fillText(sib.rol.toUpperCase(), 18, 43);
      drawFilmGrainAndVignette(W, H, t, 0.045);
      return;
    }

    // Modo Ilustración fiel al mockup extras-premium-fnaf
    ctx.fillStyle = '#030305';
    ctx.fillRect(0, 0, W, H);

    const mx = (ex.mouseInside ? ex.mouseX : 0.5 + Math.sin(t * 0.7) * 0.14) * W;
    const my = (ex.mouseInside ? ex.mouseY : 0.42 + Math.cos(t * 0.5) * 0.08) * H;
    const distFace = Math.hypot(mx - W * 0.52, my - H * 0.36);

    if (distFace < H * 0.24 && ex.luz === 'linterna') {
      ex.tiempoMirado += dt;
      if (Math.random() > 0.94) ex.espasmo = (Math.random() - 0.5) * 1.4;
    } else {
      ex.tiempoMirado = Math.max(0, ex.tiempoMirado - dt);
    }
    ex.espasmo *= 0.85;

    const lookX = (mx - W * 0.52) / W;
    const lookY = (my - H * 0.36) / H;
    const tilt = ex.tiempoMirado > 1.2 ? -0.22 : Math.sin(t * 0.8) * 0.04;

    if (ex.luz === 'apagon') {
      drawHorrorFigure(W * 0.52, H * 0.66, H * 0.86, sib, { headTilt: tilt, lookX, lookY, twitch: ex.espasmo, onlyEyes: true });
      if (ex.secreto) {
        ctx.fillStyle = 'rgba(220,38,38,0.88)';
        ctx.font = 'bold 12px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('"...NO SOY EL ÚNICO QUE REGRESA A LAS 8:00 AM..." — EL JEFE', W / 2, H - 24);
      } else {
        ctx.fillStyle = 'rgba(255,255,255,0.24)';
        ctx.font = '10px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('(Haz clic en la oscuridad para buscar mensajes ocultos)', W / 2, H - 18);
      }
    } else if (ex.luz === 'linterna') {
      drawHorrorFigure(W * 0.52, H * 0.66, H * 0.86, sib, { headTilt: tilt, lookX, lookY, twitch: ex.espasmo, onlyEyes: true });
      ctx.save();
      ctx.beginPath();
      const rad = H * 0.34;
      ctx.arc(mx, my, rad, 0, Math.PI * 2);
      ctx.clip();
      const beam = ctx.createRadialGradient(mx, my, 10, mx, my, rad);
      beam.addColorStop(0, 'rgba(255, 240, 200, 0.25)');
      beam.addColorStop(0.7, 'rgba(200, 180, 140, 0.08)');
      beam.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = beam;
      ctx.fillRect(0, 0, W, H);
      drawHorrorFigure(W * 0.52, H * 0.66, H * 0.86, sib, { headTilt: tilt, lookX, lookY, twitch: ex.espasmo });
      ctx.restore();
    } else if (ex.luz === 'rojo') {
      const rg = ctx.createRadialGradient(W * 0.52, H * 0.5, 10, W * 0.52, H * 0.5, H * 0.65);
      rg.addColorStop(0, 'rgba(185, 28, 28, 0.35)');
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = rg;
      ctx.fillRect(0, 0, W, H);
      drawHorrorFigure(W * 0.52, H * 0.66, H * 0.86, sib, { headTilt: tilt, lookX, lookY, twitch: ex.espasmo });
    } else {
      const on = Math.sin(t * 28) > 0.25;
      if (on) {
        ctx.fillStyle = 'rgba(220,230,255,0.12)';
        ctx.fillRect(0, 0, W, H);
        drawHorrorFigure(W * 0.52, H * 0.66, H * 0.86, sib, { headTilt: (Math.random() - 0.5) * 0.3, lookX, lookY, twitch: (Math.random() - 0.5) * 2 });
      } else {
        drawHorrorFigure(W * 0.52, H * 0.66, H * 0.86, sib, { headTilt: tilt, lookX, lookY, onlyEyes: true });
      }
    }

    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(226,232,240,0.75)';
    ctx.font = 'bold 13px monospace';
    ctx.fillText(`ARCHIVO // ${sib.nombre.toUpperCase()}`, 18, 28);
    ctx.fillStyle = 'rgba(248,113,113,0.8)';
    ctx.font = '10px monospace';
    ctx.fillText(sib.rol.toUpperCase(), 18, 43);

    drawFilmGrainAndVignette(W, H, t, 0.05);
  }

  function renderCctvOverlay(W, H, t) {
    if (!ctx) return;
    const cam = CAMARAS[ex.camIdx];
    ctx.clearRect(0, 0, W, H);

    // Ruido VHS horizontal (tracking bar)
    if (ex.signalLoss > 0 || Math.random() > 0.9) {
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      const ty = Math.random() * H;
      ctx.fillRect(0, ty, W, 6 + Math.random() * 14);
    }

    // Marco sutil de seguridad
    ctx.strokeStyle = 'rgba(134, 239, 172, 0.24)';
    ctx.lineWidth = 1;
    ctx.strokeRect(10, 10, W - 20, H - 20);

    // HUD cámara VHS
    ctx.textAlign = 'left';
    ctx.fillStyle = Math.sin(t * 3.5) > 0 ? '#ef4444' : 'transparent';
    ctx.beginPath(); ctx.arc(24, 26, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 12px monospace';
    ctx.fillText(`REC  ${cam.id} — ${cam.nombre.toUpperCase()}`, 36, 30);

    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(226,232,240,0.78)';
    ctx.font = '11px monospace';
    const seg = Math.floor(t % 60).toString().padStart(2, '0');
    ctx.fillText(`03:14:${seg} AM`, W - 20, 30);

    if (ex.sabotajeT > 0) {
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ef4444';
      ctx.font = 'bold 12px monospace';
      ctx.fillText(`⚠ EVENTO ACTIVADO: ${ex.sabotajeMsg.toUpperCase()}`, W / 2, H - 20);
    }

    drawFilmGrainAndVignette(W, H, t, 0.075);
  }

  function renderPactoCanvas(W, H, t) {
    if (!ctx) return;
    const bg = ctx.createRadialGradient(W / 2, H * 0.4, 20, W / 2, H * 0.5, W * 0.7);
    bg.addColorStop(0, '#1f080a');
    bg.addColorStop(1, '#050406');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#e5e7eb';
    ctx.font = 'bold 12px monospace';
    ctx.fillText('EL PACTO DE LAS 8 HORAS // PAGA DEL JEFE', 18, 26);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 14px monospace';
    ctx.fillText(`$${calcularPaga(ex.niveles, ex.pactos)} USD`, W - 18, 26);

    const margin = 16;
    const gap = 10;
    const cw = (W - margin * 2 - gap * 4) / 5;
    const ch = H * 0.56;
    const topY = 48;

    HERMANOS_INFO.forEach((sib, i) => {
      const x = margin + i * (cw + gap);
      const lv = ex.niveles[sib.id];
      const yOff = lv === 4 ? Math.sin(t * 28 + i) * 1.5 : 0;

      ctx.fillStyle = lv === 0 ? '#0c0c0f' : '#12090b';
      ctx.fillRect(x, topY + yOff, cw, ch);
      ctx.strokeStyle = lv === 4 ? '#ef4444' : (lv >= 2 ? '#991b1b' : '#3f3f46');
      ctx.lineWidth = lv === 4 ? 2.2 : 1.4;
      ctx.strokeRect(x, topY + yOff, cw, ch);

      ctx.save();
      ctx.beginPath();
      ctx.rect(x + 3, topY + 3 + yOff, cw - 6, ch - 34);
      ctx.clip();
      drawHorrorFigure(x + cw / 2, topY + ch * 0.62 + yOff, ch * 0.72, sib, {
        headTilt: lv >= 3 ? (i % 2 ? 0.14 : -0.14) : 0,
        twitch: lv === 4 && Math.random() > 0.88 ? (Math.random() - 0.5) * 0.8 : 0,
        corruption: lv,
        ghostAlpha: lv === 0 ? 0.22 : 1,
      });
      ctx.restore();

      ctx.textAlign = 'center';
      ctx.fillStyle = lv === 0 ? '#6b7280' : '#f3f4f6';
      ctx.font = 'bold 10px monospace';
      ctx.fillText(sib.nombre, x + cw / 2, topY + ch - 18);
      ctx.fillStyle = lv === 4 ? '#ef4444' : (lv > 0 ? '#fbbf24' : '#52525b');
      ctx.font = 'bold 9px monospace';
      ctx.fillText(NIVELES_ROMANOS[lv], x + cw / 2, topY + ch - 6);
    });

    const activos = PACTOS_INFO.filter(p => ex.pactos[p.id]);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#a1a1aa';
    ctx.font = '10px monospace';
    ctx.fillText('SELLOS ROTOS EN ESTE TURNO:', 18, topY + ch + 26);

    if (!activos.length) {
      ctx.fillStyle = '#52525b';
      ctx.fillText('Ninguno (Turno sin maldiciones adicionales)', 18, topY + ch + 44);
    } else {
      const pw = Math.min(155, (W - 36 - (activos.length - 1) * 8) / activos.length);
      activos.forEach((p, idx) => {
        const sx = 18 + idx * (pw + 8);
        const sy = topY + ch + 34;
        ctx.fillStyle = 'rgba(153, 27, 27, 0.25)';
        ctx.fillRect(sx, sy, pw, 26);
        ctx.strokeStyle = '#dc2626';
        ctx.strokeRect(sx, sy, pw, 26);
        ctx.fillStyle = '#fca5a5';
        ctx.font = 'bold 9px monospace';
        ctx.fillText(`☠ ${p.nombre}`, sx + 8, sy + 16);
      });
    }

    drawFilmGrainAndVignette(W, H, t, 0.05);
  }

  function actualizarVisibilidadModelos() {
    const activo = HERMANOS_INFO[ex.hermanoIdx].id;
    Object.keys(modelos).forEach(id => {
      modelos[id].raiz.visible = ex.tab === 'recuerdos' && ex.vista === '3d' && id === activo;
    });
  }

  function configurarEscenaPorTab() {
    if (!ex.abierto) return;
    if (ex.tab === 'recuerdos') {
      exterior.visible = false;
      interior.visible = false;
      escenaExtras.visible = ex.vista === '3d';
      scene.background = colorRecuerdos;
      scene.fog = fogRecuerdos;
      hintEl.textContent = ex.vista === 'ilustracion'
        ? 'Mueve el cursor por la oscuridad para alumbrar con la linterna.'
        : 'Vista 3D real: arrastra para girar o apunta con el cursor.';
      secretHintEl.textContent = ex.luz === 'apagon' ? 'Haz clic en los ojos / oscuridad' : '';
    } else if (ex.tab === 'cctv') {
      exterior.visible = false;
      interior.visible = true;
      escenaExtras.visible = false;
      scene.background = colorCctv;
      scene.fog = fogCctv;
      hintEl.textContent = 'Cambia entre cámaras de la casa o dispara sabotajes en vivo.';
      secretHintEl.textContent = '';
    } else {
      exterior.visible = false;
      interior.visible = false;
      escenaExtras.visible = false;
      hintEl.textContent = 'Cada nivel altera visualmente el retrato y aumenta la paga del Jefe.';
      secretHintEl.textContent = '';
    }
    actualizarVisibilidadModelos();
    ajustarVista();
  }

  function renderPanelLateral() {
    panel.querySelectorAll('[data-etab]').forEach(b => {
      b.classList.toggle('activo', b.dataset.etab === ex.tab);
    });

    if (ex.tab === 'recuerdos') {
      const h = HERMANOS_INFO[ex.hermanoIdx];
      panelLateral.innerHTML = `
        <div style="display:flex;flex-direction:column;gap:12px;">
          <div>
            <h3 class="ex-sec-title">1. Recuerdos Rotos</h3>
            <p class="ex-desc">Explora la silueta sombreada en penumbra con tu <b>linterna</b> y observa cómo reaccionan al enfocarlos, o alterna al modelo 3D.</p>
          </div>
          <div class="ex-pills">
            ${HERMANOS_INFO.map((s, i) => `
              <button class="ex-btn${i === ex.hermanoIdx ? ' activo' : ''}" data-hsel="${i}">${s.nombre}</button>
            `).join('')}
          </div>
          <div class="ex-box">
            <div style="font-weight:700;color:#f3f4f6;">${h.nombre} — <span style="color:#f87171;">${h.rol}</span></div>
            <div style="color:#fbbf24;font-size:11px;margin:2px 0 6px;">${h.cuarto}</div>
            <div style="color:#9ca3af;">${h.lore}</div>
          </div>
          <div>
            <div style="font-size:12px;font-weight:700;margin-bottom:6px;">Modo de Iluminación:</div>
            <div class="ex-grid2">
              ${[
                ['linterna', 'Linterna (Mouse)'],
                ['rojo', 'Foco Susto'],
                ['apagon', 'Apagón (Secreto)'],
                ['estrobo', 'Estroboscópico'],
              ].map(([id, lbl]) => `
                <button class="ex-btn${ex.luz === id ? ' warn' : ''}" data-luz="${id}">${lbl}</button>
              `).join('')}
            </div>
          </div>
          <div class="ex-grid2">
            <button class="ex-btn${ex.vista === 'ilustracion' ? ' ok' : ''}" id="btnVistaIlu">Arte Sombras</button>
            <button class="ex-btn${ex.vista === '3d' ? ' ok' : ''}" id="btnVista3D">Modelo 3D</button>
          </div>
          <button class="ex-btn peligro" id="btnTestSusto" style="width:100%;padding:9px 12px;">
            ▶ PROBAR JUMPSCARE 3D (${h.nombre.toUpperCase()})
          </button>
        </div>
        <div class="ex-foot">
          <b>Tip:</b> En <b>Apagón (Secreto)</b>, haz clic en la oscuridad del visor para descubrir el mensaje oculto del Jefe.
        </div>
      `;

      panelLateral.querySelectorAll('[data-hsel]').forEach(b => {
        b.onclick = () => {
          ex.hermanoIdx = Number(b.dataset.hsel);
          ex.tiempoMirado = 0;
          sonidos.clickMenu();
          actualizarVisibilidadModelos();
          renderPanelLateral();
        };
      });
      panelLateral.querySelectorAll('[data-luz]').forEach(b => {
        b.onclick = () => {
          ex.luz = b.dataset.luz;
          sonidos.clickMenu();
          configurarEscenaPorTab();
          renderPanelLateral();
        };
      });
      document.getElementById('btnVistaIlu').onclick = () => {
        ex.vista = 'ilustracion';
        sonidos.clickMenu();
        configurarEscenaPorTab();
        renderPanelLateral();
      };
      document.getElementById('btnVista3D').onclick = () => {
        ex.vista = '3d';
        sonidos.clickMenu();
        configurarEscenaPorTab();
        renderPanelLateral();
      };
      document.getElementById('btnTestSusto').onclick = () => {
        const id = HERMANOS_INFO[ex.hermanoIdx].id;
        Object.values(modelos).forEach(m => { m.raiz.visible = false; });
        panel.classList.add('oculto');
        sonidos.susto();
        iniciarPruebaSusto(id, () => {
          if (ex.abierto) {
            panel.classList.remove('oculto');
            configurarEscenaPorTab();
          }
        });
      };
    }

    else if (ex.tab === 'cctv') {
      const cam = CAMARAS[ex.camIdx];
      panelLateral.innerHTML = `
        <div style="display:flex;flex-direction:column;gap:12px;">
          <div>
            <h3 class="ex-sec-title">2. Central CCTV Corrupta</h3>
            <p class="ex-desc">Vigila las habitaciones reales de la casa en 3D y <b>provoca eventos</b> para ver aparecer a cada hermano frente al lente.</p>
          </div>
          <div class="ex-grid2">
            ${CAMARAS.map((c, i) => `
              <button class="ex-btn${i === ex.camIdx ? ' ok' : ''}" data-cam="${i}" style="text-align:left;">
                <div style="font-weight:700;">${c.id}</div>
                <div style="font-size:11px;opacity:.78;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${c.nombre}</div>
              </button>
            `).join('')}
          </div>
          <div class="ex-box" style="display:flex;flex-direction:column;gap:10px;">
            <div><b>${cam.nombre}</b> · <span style="color:#9ca3af;">${cam.desc}</span></div>
            <button class="ex-btn peligro" id="btnSabotear" style="width:100%;padding:9px 12px;">
              ⚡ PROVOCAR: ${cam.evento.toUpperCase()}
            </button>
          </div>
        </div>
        <div class="ex-foot">
          Cámara en vivo conectada a los cuartos modelados en <code style="color:#f3f4f6;">main.js</code> (chimenea, generador, litera, bañera y trastero).
        </div>
      `;

      panelLateral.querySelectorAll('[data-cam]').forEach(b => {
        b.onclick = () => {
          ex.camIdx = Number(b.dataset.cam);
          ex.sabotajeT = 0;
          ex.signalLoss = 0.25;
          sonidos.cambioCamara();
          configurarEscenaPorTab();
          renderPanelLateral();
        };
      });
      document.getElementById('btnSabotear').onclick = () => {
        ex.sabotajeT = 3.5;
        ex.sabotajeMsg = cam.evento;
        ex.signalLoss = 0.22;
        if (cam.sib === 'jp' || cam.id === 'CAM 02') sonidos.apagon();
        else if (cam.sib === 'blanca') sonidos.timbreReloj(0.22);
        else if (cam.sib === 'danielle') sonidos.crujidoCama();
        else sonidos.selloPacto();
      };
    }

    else {
      const prog = leerProgreso();
      const paga = calcularPaga(ex.niveles, ex.pactos);
      panelLateral.innerHTML = `
        <div style="display:flex;flex-direction:column;gap:10px;">
          <div>
            <h3 class="ex-sec-title">3. El Pacto de las 8 Horas</h3>
            <p class="ex-desc">Retratos que se corrompen y maldiciones que cambian las reglas reales de la partida.</p>
          </div>
          <div style="display:flex;flex-direction:column;gap:4px;">
            ${HERMANOS_INFO.map(s => `
              <div class="ex-row">
                <span style="font-weight:700;">${s.nombre}</span>
                <div style="display:flex;align-items:center;gap:6px;">
                  <button class="ex-btn" data-nv="${s.id}:-1" style="padding:2px 8px;">-</button>
                  <span style="min-width:68px;text-align:center;font-weight:700;color:${ex.niveles[s.id] === 4 ? '#f87171' : '#fbbf24'};">${NIVELES_ROMANOS[ex.niveles[s.id]]}</span>
                  <button class="ex-btn" data-nv="${s.id}:1" style="padding:2px 8px;">+</button>
                </div>
              </div>
            `).join('')}
          </div>
          <div style="display:flex;flex-direction:column;gap:5px;">
            <div style="font-size:12px;font-weight:700;">Maldiciones / Pactos:</div>
            ${PACTOS_INFO.map(p => `
              <button class="ex-pact${ex.pactos[p.id] ? ' activo' : ''}" data-pacto="${p.id}">
                <div>
                  <div class="ex-pact-t">${ex.pactos[p.id] ? '☠' : '○'} ${p.nombre}</div>
                  <div class="ex-pact-d">${p.desc}</div>
                </div>
                <span class="ex-pact-pay">+$${p.pago}</span>
              </button>
            `).join('')}
          </div>
          <div class="ex-grid2">
            <button class="ex-btn" id="preNormal">Normal</button>
            <button class="ex-btn" id="prePesadilla">Pesadilla 5/5</button>
          </div>
          <button class="ex-btn peligro" id="btnFirmarPacto" style="width:100%;padding:10px 12px;">
            ✍ FIRMAR Y EMPEZAR ($${paga})
          </button>
        </div>
        <div class="ex-foot">
          Estrellas: <b style="color:#fbbf24;">${'★'.repeat(prog.estrellas)}${'☆'.repeat(3 - prog.estrellas)}</b> · Récord: <b style="color:#fbbf24;">$${prog.mejorPaga}</b> · Victorias: <b>${prog.nochesGanadas}</b>
        </div>
      `;

      panelLateral.querySelectorAll('[data-nv]').forEach(btn => {
        btn.onclick = () => {
          const [id, delta] = btn.dataset.nv.split(':');
          ex.niveles[id] = Math.max(0, Math.min(4, ex.niveles[id] + Number(delta)));
          sonidos.selloPacto();
          renderPanelLateral();
        };
      });
      panelLateral.querySelectorAll('[data-pacto]').forEach(btn => {
        btn.onclick = () => {
          const id = btn.dataset.pacto;
          ex.pactos[id] = !ex.pactos[id];
          sonidos.selloPacto();
          renderPanelLateral();
        };
      });
      const aplicarPreset = (nv, pac = {}) => {
        Object.keys(ex.niveles).forEach(k => { ex.niveles[k] = nv[k] ?? 2; });
        PACTOS_INFO.forEach(p => { ex.pactos[p.id] = Boolean(pac[p.id]); });
        sonidos.selloPacto();
        renderPanelLateral();
      };
      document.getElementById('preNormal').onclick = () => aplicarPreset({ jp: 2, danielle: 2, glenda: 2, jade: 2, blanca: 2 });
      document.getElementById('prePesadilla').onclick = () => aplicarPreset({ jp: 4, danielle: 4, glenda: 4, jade: 4, blanca: 4 }, { bisagrasRotas: true, doblePendulo: true });
      document.getElementById('btnFirmarPacto').onclick = () => {
        sonidos.acierto();
        const copiaNiveles = { ...ex.niveles };
        const copiaPactos = { ...ex.pactos };
        cerrar(true);
        iniciarPartidaPacto({ niveles: copiaNiveles, pactos: copiaPactos, paga });
      };
    }
  }

  function restaurarEstadoEscena() {
    escenaExtras.visible = false;
    interior.visible = true;
    exterior.visible = true;
    ambiente.intensity = 0.9;
    lucesCasa.forEach(({ luz, base }) => { luz.intensity = base; });
    matLampara.color.setHex(0xfff0c8);
    luzFoco.intensity = 0;
    linterna.intensity = 0;
    linterna.color.setHex(0xfff2cc);
    linterna.angle = 0.55;
    linterna.penumbra = 0.5;
    linterna.target.position.set(0, 0, -1);
    matLamparaGen.color.setHex(0x33ff66);
    Object.values(relojes).forEach(r => { r.malla.rotation.z = 0; });
    Object.keys(modelos).forEach(id => { modelos[id].raiz.visible = false; });
    Object.keys(DATOS_CUERPOS).forEach(id => {
      if (estado.fase !== 'juego') {
        const c = deps.cuerpos[id];
        if (c) { c.raiz.visible = false; c.listo = false; }
      }
    });
  }

  function abrir() {
    ex.abierto = true;
    ex.tab = 'recuerdos';
    ex.secreto = false;
    ex.sabotajeT = 0;
    estado.fase = 'extras';
    setResolucionExtras(true);
    panel.classList.remove('oculto');
    if (ex.audio) ambienteExtras(true);
    btnAudio.textContent = `Audio Terror: ${ex.audio ? 'ON' : 'OFF'}`;
    btnAudio.className = `ex-btn ${ex.audio ? 'ok' : 'warn'}`;
    sincronizarTamanoCanvas();
    renderPanelLateral();
    configurarEscenaPorTab();
  }

  function cerrar(silencioso = false) {
    ex.abierto = false;
    panel.classList.add('oculto');
    ambienteExtras(false);
    setResolucionExtras(false);
    restaurarEstadoEscena();
    if (!silencioso) volverAMenu();
  }

  panel.querySelectorAll('[data-etab]').forEach(btn => {
    btn.onclick = () => {
      ex.tab = btn.dataset.etab;
      ex.sabotajeT = 0;
      sonidos.clickMenu();
      configurarEscenaPorTab();
      renderPanelLateral();
    };
  });

  btnAudio.onclick = () => {
    ex.audio = !ex.audio;
    btnAudio.textContent = `Audio Terror: ${ex.audio ? 'ON' : 'OFF'}`;
    btnAudio.className = `ex-btn ${ex.audio ? 'ok' : 'warn'}`;
    ambienteExtras(ex.abierto && ex.audio);
  };

  document.getElementById('btnCerrarExtras').onclick = () => {
    sonidos.clickMenu();
    cerrar(false);
  };

  addEventListener('keydown', e => {
    if (e.code === 'Escape' && ex.abierto && !panel.classList.contains('oculto')) {
      sonidos.clickMenu();
      cerrar(false);
    }
  });

  visor.addEventListener('click', () => {
    if (!ex.abierto || ex.tab !== 'recuerdos' || ex.luz !== 'apagon') return;
    ex.secreto = !ex.secreto;
    sonidos.selloPacto();
  });
  visor.addEventListener('keydown', e => {
    if (!ex.abierto || ex.tab !== 'recuerdos' || ex.luz !== 'apagon') return;
    if (e.code === 'Enter' || e.code === 'Space') {
      e.preventDefault();
      ex.secreto = !ex.secreto;
      sonidos.selloPacto();
    }
  });
  visor.addEventListener('pointerdown', e => {
    if (!ex.abierto || ex.tab !== 'recuerdos' || ex.luz === 'apagon') return;
    if (ex.vista === '3d') {
      ex.arrastrando = true;
      ex.ultimoX = e.clientX;
    }
  });
  visor.addEventListener('pointermove', e => {
    const r = visor.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) {
      ex.mouseX = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
      ex.mouseY = Math.max(0, Math.min(1, (e.clientY - r.top) / r.height));
      ex.mouseInside = true;
    }
    if (ex.arrastrando) {
      ex.autoGiro = false;
      ex.rotY += (e.clientX - ex.ultimoX) * 0.012;
      ex.ultimoX = e.clientX;
    }
  });
  visor.addEventListener('pointerleave', () => { ex.mouseInside = false; });
  addEventListener('pointerup', () => { ex.arrastrando = false; });

  function aplicarScissorVisor() {
    const rect = visor.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0 || rect.bottom <= 0 || rect.top >= innerHeight) {
      return false;
    }
    const x = Math.round(rect.left);
    const y = Math.round(innerHeight - rect.bottom);
    const w = Math.max(1, Math.round(rect.width));
    const h = Math.max(1, Math.round(rect.height));
    renderer.setViewport(x, y, w, h);
    renderer.setScissor(x, y, w, h);
    renderer.setScissorTest(true);
    camera.aspect = w / h;
    camera.clearViewOffset();
    camera.updateProjectionMatrix();
    return true;
  }

  function ocultar3D() {
    escenaExtras.visible = false;
  }

  function necesitaRender3D() {
    return ex.abierto && ((ex.tab === 'recuerdos' && ex.vista === '3d') || ex.tab === 'cctv');
  }

  function actualizar(dt, t) {
    if (!ex.abierto) return;
    sincronizarTamanoCanvas();
    const W = stage.width, H = stage.height;

    if (ex.tab === 'recuerdos') {
      if (ex.vista === '3d') {
        exterior.visible = false;
        interior.visible = false;
        escenaExtras.visible = true;
        scene.background = colorRecuerdos;
        scene.fog = fogRecuerdos;
        actualizarVisibilidadModelos();
        aplicarScissorVisor();
        camera.position.set(OX_EXTRAS, 1.32, 2.5);
        camera.lookAt(OX_EXTRAS, 1.12, 0);

        const id = HERMANOS_INFO[ex.hermanoIdx].id;
        const m = modelos[id];
        if (ex.autoGiro) ex.rotY += dt * 0.55;
        const rx = ex.mouseX * 2 - 1;
        const ry = -(ex.mouseY * 2 - 1);
        const mirandoCara = ex.luz === 'linterna' && Math.abs(rx) < 0.3 && ry > -0.1 && ry < 0.6;
        if (mirandoCara) {
          ex.tiempoMirado += dt;
          if (Math.random() > 0.92) ex.espasmo = (Math.random() - 0.5) * 0.14;
        } else {
          ex.tiempoMirado = Math.max(0, ex.tiempoMirado - dt * 1.5);
          ex.espasmo *= 0.85;
        }

        m.raiz.position.set(OX_EXTRAS + ex.espasmo * 0.35, 0, 0);
        m.raiz.rotation.y = ex.rotY + (mirandoCara && ex.tiempoMirado > 1.2 ? Math.sin(t * 24) * 0.06 : 0);
        m.cuerpo.position.set(0, 0, 0);
        m.cuerpo.rotation.set(m.inclina || 0, 0, (mirandoCara && ex.tiempoMirado > 1.0 ? -0.18 : 0) + ex.espasmo);

        if (ex.luz === 'linterna') {
          ambiente.intensity = 0.015;
          luzFoco.intensity = 0;
          linterna.color.setHex(0xfff2cc);
          linterna.angle = 0.34;
          linterna.penumbra = 0.65;
          linterna.intensity = 46;
          linterna.target.position.set(rx * 1.2, ry * 1.0 - 0.12, -2.5);
        } else if (ex.luz === 'rojo') {
          ambiente.intensity = 0.04;
          linterna.intensity = 0;
          luzFoco.color.setHex(0xff1e1e);
          luzFoco.intensity = 10 + Math.sin(t * 5) * 3;
        } else if (ex.luz === 'apagon') {
          ambiente.intensity = 0.004;
          linterna.intensity = 0;
          luzFoco.intensity = 0;
        } else {
          ambiente.intensity = 0.01;
          linterna.intensity = 0;
          luzFoco.color.setHex(0xdbeafe);
          luzFoco.intensity = Math.sin(t * 36) > 0.3 ? 18 : 0;
        }
      }
      renderRecuerdosCanvas(W, H, t, dt);
      return;
    }

    if (ex.tab === 'cctv') {
      exterior.visible = false;
      interior.visible = true;
      escenaExtras.visible = false;
      scene.background = colorCctv;
      scene.fog = fogCctv;
      aplicarScissorVisor();
      const cam = CAMARAS[ex.camIdx];
      camera.position.set(cam.pos[0], cam.pos[1], cam.pos[2]);
      camera.lookAt(cam.look[0] + Math.sin(t * 0.45) * 0.45, cam.look[1], cam.look[2]);

      if (ex.sabotajeT > 0) ex.sabotajeT = Math.max(0, ex.sabotajeT - dt);
      if (ex.signalLoss > 0) ex.signalLoss = Math.max(0, ex.signalLoss - dt);

      const sabActivo = ex.sabotajeT > 0;
      const apagonSab = sabActivo && (cam.id === 'CAM 02' || cam.id === 'CAM 05');
      const factorLuz = apagonSab ? 0 : (cam.id === 'CAM 08' && sabActivo ? 0.85 : 0.35);

      ambiente.intensity = apagonSab ? 0.03 : 0.24;
      lucesCasa.forEach(({ luz, base }) => { luz.intensity = base * factorLuz; });
      matLampara.color.setHex(factorLuz > 0.2 ? 0xfff0c8 : 0x1a1a1a);
      matLamparaGen.color.setHex(sabActivo && cam.id === 'CAM 02' ? 0xff2222 : 0x33ff66);
      matFuego.color.setRGB(1, 0.35 + Math.random() * 0.25, 0.08);

      linterna.color.setHex(0xc8ffd4);
      linterna.angle = 0.65;
      linterna.penumbra = 0.55;
      linterna.target.position.set(0, 0, -1);
      linterna.intensity = apagonSab ? 8 : 26;

      // Posicionar hermanos en cama o precipitándose hacia el lente si la cámara fue saboteada
      const dirCam = new THREE.Vector3();
      camera.getWorldDirection(dirCam);
      Object.keys(DATOS_CUERPOS).forEach(id => {
        const c = deps.cuerpos[id];
        const cama = CAMAS[id];
        if (!c || !cama) return;
        c.raiz.visible = true;

        if (sabActivo && cam.sib === id) {
          const avance = Math.min(1, (3.5 - ex.sabotajeT) * 1.6);
          const dist = 2.0 - avance * 0.9;
          c.cuerpo.position.set(0, 0, 0);
          c.cuerpo.rotation.set(c.inclina || 0, 0, Math.sin(t * 36) * 0.08);
          c.raiz.position.set(
            cam.pos[0] + dirCam.x * dist + (Math.random() - 0.5) * 0.03,
            cam.pos[1] - 1.55 * c.alto,
            cam.pos[2] + dirCam.z * dist + (Math.random() - 0.5) * 0.03
          );
          c.raiz.lookAt(cam.pos[0], c.raiz.position.y, cam.pos[2]);
        } else {
          c.raiz.rotation.y = cama.yaw;
          c.cuerpo.rotation.set(-Math.PI / 2, 0, 0);
          c.cuerpo.position.set(0, 0, 0.9 * c.alto);
          c.raiz.position.set(cama.x, cama.piso * ALTO_PISO + cama.alto + 0.26 * c.ancho + 0.03, cama.z);
        }
      });

      Object.keys(relojes).forEach(rid => {
        const sonar = sabActivo && ((cam.id === 'CAM 01' && rid === 'sala') || (cam.id === 'CAM 07' && rid === 'arriba'));
        relojes[rid].malla.rotation.z = sonar ? Math.sin(t * 55) * 0.08 : 0;
      });

      renderCctvOverlay(W, H, t);
      return;
    }

    // Tab Pacto: altar carmesí con retratos corrompidos y sellos
    renderPactoCanvas(W, H, t);
  }

  return {
    abrir,
    cerrar,
    actualizar,
    ocultar3D,
    necesitaRender3D,
  };
}

// La IA de los hermanos: aquí solo está su INTELIGENCIA (dónde están, qué deciden, cuándo te atrapan).
import { sonidos } from './sonido.js';
import { abrirMinijuegoReloj } from './minijuegoReloj.js';

// Dónde duerme cada hermano (son puntos de NODOS en main.js). Cambia aquí si mueves a alguien.
export const HABITACIONES = {
  jp: 'cuarto3', danielle: 'cuarto4', blanca: 'cuarto4',
  jade: 'cuarto2', glenda: 'cuarto1',
};

// Ajustes de la noche (segundos reales). Aquí se cambia la dificultad de cada uno.
export const AJUSTES = {
  avisos: true,                    // true = además del sonido sale un texto de aviso
  puertaCerrada: 2.5,              // segundos extra que tarda cualquiera en abrir una puerta cerrada
  jp:       { habilitado: true, primeraSalida: 70,  descanso: [60, 100], paso: 4, paradas: 2, lingerEscondido: 5 },
  danielle: { habilitado: true, primeraSalida: 120, descanso: [100, 140], aviso: 7, paso: 3.5, espera: 6 },
  glenda:   { habilitado: true, paso: 3.5 },
  jade:     { habilitado: true, descanso: [15, 30], despierta: [6, 9], gracia: 1.5 },
  blanca:   { habilitado: true, primerTimbre: 150, descanso: [110, 160], paciencia: 40, paso: 3.5 },
};

const AJUSTES_BASE = JSON.parse(JSON.stringify(AJUSTES));

export function aplicarDificultadPacto(niveles = {}, pactos = {}) {
  const esc = (v, f) => Math.round(v * f * 10) / 10;
  const rango = ([a, b], f) => [esc(a, f), esc(b, f)];

  Object.assign(AJUSTES, {
    avisos: !pactos.instintoCiego,
    puertaCerrada: pactos.bisagrasRotas ? 0 : AJUSTES_BASE.puertaCerrada,
  });

  const tablaTiempo = [1, 1.4, 1, 0.72, 0.5];
  const tablaPaso = [1, 1.25, 1, 0.8, 0.65];

  const nv = id => (niveles[id] === undefined ? 2 : niveles[id]);

  // J.P.
  const nJP = nv('jp');
  AJUSTES.jp = {
    ...AJUSTES_BASE.jp,
    habilitado: nJP > 0,
    primeraSalida: esc(AJUSTES_BASE.jp.primeraSalida, tablaTiempo[nJP]),
    descanso: rango(AJUSTES_BASE.jp.descanso, tablaTiempo[nJP]),
    paso: esc(AJUSTES_BASE.jp.paso, tablaPaso[nJP]),
    paradas: nJP >= 3 ? 3 : AJUSTES_BASE.jp.paradas,
    lingerEscondido: nJP === 4 ? 3 : AJUSTES_BASE.jp.lingerEscondido,
  };

  // Danielle
  const nDa = nv('danielle');
  AJUSTES.danielle = {
    ...AJUSTES_BASE.danielle,
    habilitado: nDa > 0,
    primeraSalida: esc(AJUSTES_BASE.danielle.primeraSalida, tablaTiempo[nDa]),
    descanso: rango(AJUSTES_BASE.danielle.descanso, tablaTiempo[nDa]),
    aviso: nDa === 4 ? 5 : AJUSTES_BASE.danielle.aviso,
    paso: esc(AJUSTES_BASE.danielle.paso, tablaPaso[nDa]),
    espera: nDa === 4 ? 4.5 : AJUSTES_BASE.danielle.espera,
  };

  // Glenda
  const nGl = nv('glenda');
  AJUSTES.glenda = {
    habilitado: nGl > 0 || Boolean(pactos.apagonPerpetuo),
    esperaApagon: pactos.apagonPerpetuo ? 10 : 2,
    paso: pactos.apagonPerpetuo
      ? Math.max(5.2, esc(AJUSTES_BASE.glenda.paso, tablaPaso[Math.max(1, nGl)]))
      : esc(AJUSTES_BASE.glenda.paso, tablaPaso[nGl]),
  };

  // Jade
  const nJa = nv('jade');
  AJUSTES.jade = {
    habilitado: nJa > 0,
    descanso: rango(AJUSTES_BASE.jade.descanso, tablaTiempo[nJa]),
    despierta: nJa === 4 ? [8, 13] : (nJa === 3 ? [7, 11] : (nJa === 1 ? [4.5, 6.5] : [...AJUSTES_BASE.jade.despierta])),
    gracia: nJa === 4 ? 0.9 : (nJa === 3 ? 1.2 : (nJa === 1 ? 2.0 : AJUSTES_BASE.jade.gracia)),
  };

  // Blanca
  const nBl = nv('blanca');
  AJUSTES.blanca = {
    habilitado: nBl > 0 || Boolean(pactos.doblePendulo),
    primerTimbre: esc(AJUSTES_BASE.blanca.primerTimbre, tablaTiempo[Math.max(1, nBl)]),
    descanso: rango(AJUSTES_BASE.blanca.descanso, tablaTiempo[Math.max(1, nBl)] * (pactos.doblePendulo ? 0.55 : 1)),
    paciencia: pactos.doblePendulo ? 18 : (nBl === 4 ? 22 : (nBl === 3 ? 30 : (nBl === 1 ? 50 : AJUSTES_BASE.blanca.paciencia))),
    paso: esc(AJUSTES_BASE.blanca.paso, tablaPaso[Math.max(1, nBl)]),
  };
}

const azar = ([a, b]) => a + Math.random() * (b - a);
const elegir = lista => lista[Math.floor(Math.random() * lista.length)];

class Enemigo {
  constructor(juego, id, nombre, habitacion) {
    this.juego = juego;
    this.id = id;                  // el mismo nombre que usa main.js para su cuerpo 3D
    this.nombre = nombre;
    this.pasoDuracion = 3;         // cuánto dura su último paso (main lo usa para animar la caminata)
    this.habitacion = habitacion;
    this.nodo = habitacion;        // en qué punto de la casa está
    this.espera = 0;               // segundos antes de moverse otra vez
    this.ruta = [];
  }

  // Camino más corto entre dos puntos, recorriendo las conexiones de la casa
  rutaHasta(destino) {
    const previo = { [this.nodo]: null };
    const cola = [this.nodo];
    while (cola.length) {
      const id = cola.shift();
      if (id === destino) break;
      this.juego.conexiones(id).forEach(c => {
        if (!(c.a in previo)) { previo[c.a] = id; cola.push(c.a); }
      });
    }
    const ruta = [];
    for (let id = destino; id && id !== this.nodo; id = previo[id]) ruta.unshift(id);
    return ruta;
  }

  // Da un paso hacia el destino. Si la puerta está cerrada, la abre y espera un poco. Devuelve true si ya llegó.
  avanzar(destino, segundosPorPaso) {
    if (this.nodo === destino) { this.ruta = []; return true; }
    if (!this.ruta.length || this.ruta[this.ruta.length - 1] !== destino) this.ruta = this.rutaHasta(destino);
    const siguiente = this.ruta[0];
    const puerta = this.juego.puertaDe(this.nodo, siguiente);
    if (puerta && !puerta.abierta) {
      this.juego.abrirPuerta(puerta);
      this.espera = AJUSTES.puertaCerrada;
      return false;
    }
    this.ruta.shift();
    this.nodo = siguiente;
    this.espera = segundosPorPaso;
    this.pasoDuracion = segundosPorPaso;
    return this.nodo === destino;
  }

  esperando(dt) { this.espera -= dt; return this.espera > 0; }
  mismoLugar() { return this.juego.nodoJugador() === this.nodo; }

  atrapa(causa) {
    if (this.juego.estado.fase !== 'juego') return;
    sonidos.susto();
    this.juego.terminar(false, `${this.nombre} ${causa}`, this);   // 'this' para que main muestre su cuerpo en el susto
  }

  actualizar(dt) {}                // cada hermano lo reemplaza
}

// J.P.: cuando sale de su cuarto se apagan las luces. Si te encuentra fuera de un escondite, pierdes.
export class JP extends Enemigo {
  constructor(juego) {
    super(juego, 'jp', 'J.P.', HABITACIONES.jp);
    this.fase = 'dormido';         // dormido -> busca -> vuelve
    this.temporizador = AJUSTES.jp.primeraSalida;
    this.paradas = [];
    this.objetivo = null;
  }

  get enCama() { return this.fase === 'dormido'; }
  get activo() { return this.fase !== 'dormido'; }    // JP
  get activo() { return this.fase !== 'dormida'; }    // Danielle
  get activo() { return this.fase !== 'quieta'; }     // Blanca

  salir() {
    const e = this.juego.estado;
    this.fase = 'busca';
    this.paradas = [];
    const sitios = ['pasillo', 'salaEstar', 'descanso', 'escPie', 'sala', 'gen', 'bano1', 'bano2'];
    for (let i = 0; i < AJUSTES.jp.paradas; i++) this.paradas.push(elegir(sitios));
    this.objetivo = this.paradas.shift();
    this.ruta = [];
    this.espera = 4;                                                 // margen para que alcances a esconderte
    e.apagonJP = true;
    sonidos.apagon();
    if (AJUSTES.avisos) this.juego.aviso('Se apagaron las luces. J.P. salió de su cuarto: escóndete.');
  }

  reiniciar() {
    this.nodo = this.habitacion;
    this.espera = 0;
    this.ruta = [];
    this.fase = 'dormido';
    this.temporizador = AJUSTES.jp.primeraSalida;
    this.paradas = [];
    this.objetivo = null;
  }

  actualizar(dt) {
    const A = AJUSTES.jp, e = this.juego.estado;
    if (!A.habilitado) return;
    if (this.fase === 'dormido') {
      this.temporizador -= dt;
      if (this.temporizador <= 0 && this.juego.director.puede(this)) this.salir();
      return;
    }
    if (this.mismoLugar() && !e.escondido) { this.atrapa('te encontró.'); return; }
    if (this.esperando(dt)) return;

    if (this.fase === 'busca') {
      if (this.avanzar(this.objetivo, A.paso)) {
        this.objetivo = this.paradas.shift() || null;
        if (!this.objetivo) this.fase = 'vuelve';
        this.espera += 1.5;                                          // mira a su alrededor
      }
    } else if (this.avanzar(this.habitacion, A.paso)) {              // vuelve a su cuarto y las luces regresan
      this.fase = 'dormido';
      this.temporizador = azar(A.descanso);
      e.apagonJP = false;
      if (AJUSTES.avisos) this.juego.aviso('Las luces volvieron.');
    }
    if (this.mismoLugar() && e.escondido) this.espera += A.lingerEscondido;   // llegó donde te escondes: se queda husmeando
  }
}

// Danielle: avisa con el rechinido de una cama y va a la sala. Si te ve (aunque te escondas), pierdes. Las luces NO se apagan.
export class Danielle extends Enemigo {
  constructor(juego) {
    super(juego, 'danielle', 'Danielle', HABITACIONES.danielle);
    this.fase = 'dormida';         // dormida -> aviso -> va -> mira -> vuelve
    this.temporizador = AJUSTES.danielle.primeraSalida;
  }

  get enCama() { return this.fase === 'dormida' || this.fase === 'aviso'; }

  reiniciar() {
    this.nodo = this.habitacion;
    this.espera = 0;
    this.ruta = [];
    this.fase = 'dormida';
    this.temporizador = AJUSTES.danielle.primeraSalida;
  }

  actualizar(dt) {
    const A = AJUSTES.danielle;
    if (!A.habilitado) return;
    if (this.fase !== 'dormida' && this.fase !== 'aviso' && this.mismoLugar()) { this.atrapa('te vio.'); return; }

    if (this.fase === 'dormida') {
      this.temporizador -= dt;
      if (this.temporizador <= 0 && this.juego.director.puede(this)) {
        this.fase = 'aviso';
        this.temporizador = A.aviso;
        this.crujido = 0;
      }
    } else if (this.fase === 'aviso') {
      this.temporizador -= dt;
      this.crujido -= dt;
      if (this.crujido <= 0) {                                       // la cama rechina varias veces antes de que salga
        sonidos.crujidoCama();
        this.crujido = 2.5;
        if (AJUSTES.avisos) this.juego.aviso('Rechina una cama... sal de la sala.');
      }
      if (this.temporizador <= 0) { this.fase = 'va'; this.espera = 0; this.ruta = []; }
    } else if (this.fase === 'va') {
      if (this.esperando(dt)) return;
      if (this.avanzar('sala', A.paso)) { this.fase = 'mira'; this.espera = A.espera; }
    } else if (this.fase === 'mira') {
      if (this.esperando(dt)) return;
      this.fase = 'vuelve';
      this.ruta = [];
    } else if (this.fase === 'vuelve') {
      if (this.esperando(dt)) return;
      if (this.avanzar(this.habitacion, A.paso)) { this.fase = 'dormida'; this.temporizador = azar(A.descanso); }
    }
  }
}

// Glenda: si el generador se queda sin combustible sale a buscarte y no sirve esconderse. Recarga y se vuelve a su cuarto.
export class Glenda extends Enemigo {
  constructor(juego) {
    super(juego, 'glenda', 'Glenda', HABITACIONES.glenda);
    this.cazando = false;
  }

  get enCama() { return !this.cazando; }

  reiniciar() {
    this.nodo = this.habitacion;
    this.espera = 0;
    this.ruta = [];
    this.cazando = false;
  }

  actualizar(dt) {
    if (!AJUSTES.glenda.habilitado) return;
    const sinLuz = this.juego.estado.combustible <= 0;
    if (sinLuz && !this.cazando) { this.cazando = true; this.espera = AJUSTES.glenda.esperaApagon ?? 2; this.ruta = []; }
    if (this.cazando && this.mismoLugar()) { this.atrapa('te encontró en la oscuridad.'); return; }
    if (!this.cazando || this.esperando(dt)) return;
    const objetivo = sinLuz ? this.juego.nodoObjetivoJugador() : this.habitacion;
    if (this.avanzar(objetivo, AJUSTES.glenda.paso) && !sinLuz) this.cazando = false;
  }
}

// Jade: a ratos está despierta. Si estás en su cuarto y haces cualquier cosa (caminar, esconderte) mientras está despierta, pierdes.
export class Jade extends Enemigo {
  constructor(juego) {
    super(juego, 'jade', 'Jade', HABITACIONES.jade);
    this.despierta = false;
    this.temporizador = azar([10, 20]);
    this.gracia = 0;
    this.estabaAqui = false;
    this.vistos = 0;
  }

  get enCama() { return true; }                 // Jade nunca sale de su cuarto
  get sentada() { return this.despierta; }      // despierta se incorpora en la cama

  reiniciar() {
    this.nodo = this.habitacion;
    this.espera = 0;
    this.ruta = [];
    this.despierta = false;
    this.temporizador = azar([10, 20]);
    this.gracia = 0;
    this.estabaAqui = false;
    this.vistos = 0;
  }

  actualizar(dt) {
    const A = AJUSTES.jade, e = this.juego.estado;
    if (!A.habilitado) return;
    this.temporizador -= dt;
    this.gracia = Math.max(0, this.gracia - dt);
    if (this.temporizador <= 0) {
      this.despierta = !this.despierta;
      this.temporizador = this.despierta ? azar(A.despierta) : azar(A.descanso);
      this.gracia = A.gracia;
      if (this.despierta && e.nodo === this.habitacion && AJUSTES.avisos) this.juego.aviso('Jade se despertó. No te muevas.');
    }

    const aqui = e.nodo === this.habitacion;
    if (aqui && !this.estabaAqui) {                                  // acabas de entrar a su cuarto
      this.gracia = A.gracia;
      if (this.despierta && AJUSTES.avisos) this.juego.aviso('Jade está despierta. No te muevas.');
    }
    this.estabaAqui = aqui;

    if (aqui && this.despierta && this.gracia <= 0 && e.movimientos !== this.vistos) { this.atrapa('vio que te movías.'); return; }
    this.vistos = e.movimientos;
  }
}

// Blanca: a veces suena un reloj. Su paciencia baja mientras suene. Si se acaba, te ataca; apagarlo (minijuego) la calma.
export class Blanca extends Enemigo {
  constructor(juego) {
    super(juego, 'blanca', 'Blanca', HABITACIONES.blanca);
    this.fase = 'quieta';          // quieta -> sonando -> furiosa -> vuelve
    this.temporizador = AJUSTES.blanca.primerTimbre;
    this.reloj = null;             // 'sala' o 'arriba'
    this.paciencia = 0;
    this.pacienciaMaxima = AJUSTES.blanca.paciencia;
    this.timbre = 0;
    this.t = 0;
    this.cierre = null;
    this.fallos = 0;
  }

  get enCama() { return this.fase === 'quieta' || this.fase === 'sonando'; }
  get sonando() { return this.fase === 'sonando' || this.fase === 'furiosa'; }
  puedeApagar(id) { return this.sonando && id === this.reloj; }

  empezar() {
    this.reloj = elegir(Object.keys(this.juego.relojes));
    this.fase = 'sonando';
    this.paciencia = this.pacienciaMaxima = AJUSTES.blanca.paciencia;
    this.timbre = 0;
    this.fallos = 0;
    if (AJUSTES.avisos) this.juego.aviso('Un reloj empezó a sonar. Apúntalo con la mira y pulsa Espacio.');
  }

  apagar() {
    this.reloj = null;
    this.ruta = [];
    this.fase = this.fase === 'furiosa' ? 'vuelve' : 'quieta';
    if (this.fase === 'quieta') this.temporizador = azar(AJUSTES.blanca.descanso);
    sonidos.acierto();
    if (AJUSTES.avisos) this.juego.aviso('Apagaste el reloj.');
  }

  // main.js llama a esto al interactuar con un reloj. Devuelve true si estaba sonando.
  alClickReloj(id, presionesIniciales = 0) {
    if (!this.puedeApagar(id) || this.cierre) return false;
    const e = this.juego.estado;
    e.minijuego = true;
    e.movimientos++;
    this.cierre = abrirMinijuegoReloj({
      texto: () => `Paciencia de Blanca: ${Math.max(0, Math.ceil(this.paciencia))} s`,
      presionesIniciales,
      alGanar: () => {
        this.cierre = null;
        e.minijuego = false;
        this.juego.registrarLogro('reloj-apagado', {
          reloj: id,
          fallos: this.fallos,
          paciencia: this.paciencia,
        });
        this.apagar();
      },
      alCancelar: () => { this.cierre = null; e.minijuego = false; },
    });
    return true;
  }

  // Por si terminas la partida con el minijuego abierto
  cerrarMinijuego() {
    if (this.cierre) { this.cierre(); this.cierre = null; }
    this.juego.estado.minijuego = false;
  }

  reiniciar() {
    this.cerrarMinijuego();
    this.nodo = this.habitacion;
    this.espera = 0;
    this.ruta = [];
    this.fase = 'quieta';
    this.temporizador = AJUSTES.blanca.primerTimbre;
    this.reloj = null;
    this.paciencia = 0;
    this.pacienciaMaxima = AJUSTES.blanca.paciencia;
    this.timbre = 0;
    this.fallos = 0;
  }

  actualizar(dt) {
    const A = AJUSTES.blanca;
    if (!A.habilitado) return;
    this.t += dt;

    if (this.fase === 'quieta') {
      this.temporizador -= dt;
      if (this.temporizador <= 0 && this.juego.director.puede(this)) this.empezar();
      return;
    }

    if (this.sonando) {
      const r = this.juego.relojes[this.reloj];
      this.timbre -= dt;
      if (this.timbre <= 0) {
        this.timbre = 1.4;
        sonidos.timbreReloj(this.juego.jugador.piso === r.piso ? 0.22 : 0.08);
      }
    }

    if (this.fase === 'sonando') {
      this.paciencia -= dt;
      if (this.paciencia <= 0) {
        this.fase = 'furiosa';
        this.espera = 1;
        this.ruta = [];
        if (AJUSTES.avisos) this.juego.aviso('Blanca perdió la paciencia.');
      }
    } else if (this.fase === 'furiosa') {
      if (this.mismoLugar()) { this.atrapa('perdió la paciencia y te alcanzó.'); return; }
      if (this.esperando(dt)) return;
      this.avanzar(this.juego.nodoObjetivoJugador(), A.paso);
    } else if (this.fase === 'vuelve') {
      if (this.esperando(dt)) return;
      if (this.avanzar(this.habitacion, A.paso)) { this.fase = 'quieta'; this.temporizador = azar(A.descanso); }
    }
  }
}

export function crearEnemigos(juego) {
  const blanca = new Blanca(juego);
  const lista = [new JP(juego), new Danielle(juego), new Glenda(juego), new Jade(juego), blanca];
  return {
    lista,
    blanca,
    actualizar(dt) { lista.forEach(e => e.actualizar(dt)); },
    reiniciar() { lista.forEach(e => e.reiniciar()); },
  };
}

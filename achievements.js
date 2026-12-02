export const LOGROS = [
  { id: 'primera-hora', nombre: 'Primera hora', descripcion: 'Sobrevive hasta la 1:00 AM.' },
  { id: 'amanecio', nombre: 'Amaneció', descripcion: 'Sobrevive hasta las 8:00 AM.' },
  { id: 'primera-recarga', nombre: 'Manos a la obra', descripcion: 'Recarga el generador por primera vez.' },
  { id: 'tecnico-nocturno', nombre: 'Técnico nocturno', descripcion: 'Recarga el generador dos veces en una misma partida.' },
  { id: 'sin-apagones', nombre: 'Luces toda la noche', descripcion: 'Sobrevive sin que el generador llegue a cero.' },
  { id: 'apagón-controlado', nombre: 'Apagón controlado', descripcion: 'Recarga el generador después de que llegue a cero y sobrevive.' },
  { id: 'linterna-emergencia', nombre: 'Linterna de emergencia', descripcion: 'Usa la linterna durante 15 segundos con el generador agotado.' },
  { id: 'escondite-perfecto', nombre: 'Escondite perfecto', descripcion: 'Sobrevive a la búsqueda de J.P. mientras estás escondido.' },
  { id: 'fuera-de-la-sala', nombre: 'Fuera de la sala', descripcion: 'Evita la sala durante la visita de Danielle y sobrevive.' },
  { id: 'ni-un-movimiento', nombre: 'Ni un movimiento', descripcion: 'Quédate quieto en el cuarto de Jade hasta que vuelva a dormirse.' },
  { id: 'a-tiempo-blanca', nombre: 'A tiempo, Blanca', descripcion: 'Apaga un reloj que esté sonando.' },
  { id: 'pulso-firme', nombre: 'Pulso firme', descripcion: 'Apaga un reloj sin fallar ningún intento del minijuego.' },
  { id: 'no-la-hagas-esperar', nombre: 'No la hagas esperar', descripcion: 'Apaga el reloj con al menos 30 segundos de paciencia.' },
  { id: 'inspector-nocturno', nombre: 'Inspector nocturno', descripcion: 'Visita los cuartos de los cinco habitantes en una partida.' },
  { id: 'curiosidad-peligrosa', nombre: 'Curiosidad peligrosa', descripcion: 'Examina la puerta principal cerrada.' },
  { id: 'debajo-de-la-mesa', nombre: 'Debajo de la mesa', descripcion: 'Secreto', secreto: true },
  { id: 'dos-campanadas', nombre: 'Dos campanadas', descripcion: 'Secreto', secreto: true },
  { id: 'al-borde-del-desastre', nombre: 'Al borde del desastre', descripcion: 'Secreto', secreto: true },
];

const CLAVE_LOGROS = 'before-daylight-logros';
const idsValidos = new Set(LOGROS.map(logro => logro.id));

let desbloqueados;
try {
  const guardados = JSON.parse(localStorage.getItem(CLAVE_LOGROS) || '[]');
  desbloqueados = new Set(Array.isArray(guardados) ? guardados.filter(id => idsValidos.has(id)) : []);
} catch {
  localStorage.removeItem(CLAVE_LOGROS);
  desbloqueados = new Set();
}

export function desbloquearLogro(id) {
  const logro = LOGROS.find(item => item.id === id);
  if (!logro || desbloqueados.has(id)) return null;

  desbloqueados.add(id);
  localStorage.setItem(CLAVE_LOGROS, JSON.stringify([...desbloqueados]));
  return logro;
}

export function obtenerLogros() {
  return LOGROS.map(logro => ({ ...logro, desbloqueado: desbloqueados.has(logro.id) }));
}

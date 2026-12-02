const TOTAL_PRESIONES = 3;

export function abrirMinijuegoReloj({ texto, alGanar, alCancelar, presionesIniciales = 0 }) {
  const overlay = document.createElement('div');
  Object.assign(overlay.style, {
    position: 'fixed',
    inset: '0',
    zIndex: '20',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '18px',
    padding: '24px',
    boxSizing: 'border-box',
    background: 'rgba(0, 0, 0, .92)',
    color: '#f2ece0',
    textAlign: 'center',
    font: "26px 'VT323', monospace",
  });

  const title = document.createElement('div');
  title.textContent = 'DETÉN EL RELOJ';
  title.style.fontSize = '40px';

  const instructions = document.createElement('div');
  instructions.textContent = `Pulsa ESPACIO ${TOTAL_PRESIONES} veces para apagar el reloj.`;

  const status = document.createElement('div');
  const closeButton = document.createElement('button');
  closeButton.className = 'btn';
  closeButton.textContent = 'CANCELAR';

  overlay.append(title, instructions, status, closeButton);
  document.body.appendChild(overlay);

  let closed = false;
  let animationFrame = 0;
  let presiones = Math.min(presionesIniciales, TOTAL_PRESIONES - 1);

  function close() {
    if (closed) return;
    closed = true;
    cancelAnimationFrame(animationFrame);
    window.removeEventListener('keydown', onKeyDown);
    closeButton.removeEventListener('click', onCancel);
    overlay.remove();
  }

  function onCancel() {
    close();
    alCancelar();
  }

  function onKeyDown(event) {
    if (event.code === 'Escape') {
      event.preventDefault();
      onCancel();
      return;
    }
    if (event.code !== 'Space' || event.repeat) return;
    event.preventDefault();
    presiones++;
    if (presiones >= TOTAL_PRESIONES) {
      close();
      alGanar();
    }
  }

  function actualizarEstado() {
    status.textContent = presiones >= TOTAL_PRESIONES - 1
      ? `¡Casi lo apagas! ${presiones}/${TOTAL_PRESIONES} · Una pulsación más. ${texto()}`
      : `Pulsaciones: ${presiones}/${TOTAL_PRESIONES} · ${texto()}`;
    animationFrame = requestAnimationFrame(actualizarEstado);
  }

  closeButton.addEventListener('click', onCancel);
  window.addEventListener('keydown', onKeyDown);
  animationFrame = requestAnimationFrame(actualizarEstado);
  return close;
}

export function abrirMinijuegoReloj({ texto, alGanar, alFallar, alCancelar }) {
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
  instructions.textContent = 'Pulsa ESPACIO cuando el indicador esté en la zona roja.';

  const status = document.createElement('div');
  const track = document.createElement('div');
  Object.assign(track.style, {
    position: 'relative',
    width: 'min(420px, 80vw)',
    height: '24px',
    border: '2px solid #d8d2c4',
    background: '#222',
  });

  const target = document.createElement('div');
  Object.assign(target.style, {
    position: 'absolute',
    left: '42%',
    width: '16%',
    height: '100%',
    background: '#a22',
  });

  const marker = document.createElement('div');
  Object.assign(marker.style, {
    position: 'absolute',
    top: '-5px',
    left: '0%',
    width: '4px',
    height: '34px',
    background: '#fff',
  });
  track.append(target, marker);

  const closeButton = document.createElement('button');
  closeButton.className = 'btn';
  closeButton.textContent = 'CANCELAR';

  overlay.append(title, instructions, status, track, closeButton);
  document.body.appendChild(overlay);

  let closed = false;
  let animationFrame = 0;
  let startTime = performance.now();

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
    const position = parseFloat(marker.style.left);
    if (position >= 42 && position <= 58) {
      close();
      alGanar();
    } else {
      alFallar();
    }
  }

  function animate(now) {
    if (closed) return;
    const progress = ((now - startTime) / 1400) % 2;
    const position = progress <= 1 ? progress * 100 : (2 - progress) * 100;
    marker.style.left = `${position}%`;
    status.textContent = texto();
    animationFrame = requestAnimationFrame(animate);
  }

  closeButton.addEventListener('click', onCancel);
  window.addEventListener('keydown', onKeyDown);
  animationFrame = requestAnimationFrame(animate);
  return close;
}

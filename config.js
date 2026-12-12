const API = `http://${window.location.hostname || 'localhost'}:5000`;

function esc(value) {
  const d = document.createElement('div');
  d.textContent = value ?? '';
  return d.innerHTML;
}
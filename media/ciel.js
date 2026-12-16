// Le ciel du menu de tdf : quelques étoiles, toujours aux mêmes places.
const ciel = document.getElementById('ciel');
for (let i = 0; i < 36; i++) {
  const etoile = document.createElement('span');
  etoile.textContent = i % 4 === 0 ? '*' : '·';
  etoile.style.left = `${(i * i * 13.7 + i * 61.8) % 100}%`;
  etoile.style.top = `${(i * 37.7) % 100}%`;
  etoile.style.animationDelay = `${-(i % 7)}s`;
  ciel.append(etoile);
}

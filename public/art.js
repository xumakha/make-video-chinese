// Seeded ridgelines keep preview and exported frames identical.
function landscape(theme, icon = false) {
  const surface = document.createElement("canvas");
  surface.width = 1080;
  surface.height = icon ? 1080 : 1920;
  const g = surface.getContext("2d");
  if (icon) {
    g.beginPath();
    g.roundRect(0, 0, 1080, 1080, 222);
    g.clip();
  }
  if (!theme) {
    g.fillRect(0, 0, 1080, 1920);
    return surface;
  }
  const warm = theme === 1;
  const sky = g.createLinearGradient(0, 0, 0, 1920);
  sky.addColorStop(0, warm ? "#d6af89" : "#152e56");
  sky.addColorStop(0.44, warm ? "#ffe3ba" : "#88b6c8");
  sky.addColorStop(1, "#224952");
  g.fillStyle = sky;
  g.fillRect(0, 0, 1080, 1920);
  g.fillStyle = warm ? "#ed744c" : "#fff8e4";
  g.beginPath();
  if (icon) g.arc(672, 309, 180, 0, 7);
  else g.arc(740, 365, 102, 0, 7);
  g.fill();
  let seed = 99;
  function random() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  }
  for (let j = 0; j < 8; j++) {
    if (icon) {
      if (![0, 2, 4, 7].includes(j)) continue;
      g.setTransform(1, 0, 0, 0.9, 0, -52 - j * 85);
    }
    const fog = g.createLinearGradient(0, 420 + j * 170, 0, 1070 + j * 170);
    fog.addColorStop(
      0,
      "rgb(" +
        (89 - j * 12) +
        "," +
        (123 - j * 12) +
        "," +
        (129 - j * 11) +
        ")",
    );
    fog.addColorStop(1, j > 5 ? "#0c2228" : warm ? "#f7dcc1" : "#94b8c6");
    g.fillStyle = fog;
    g.beginPath();
    g.moveTo(0, 1920);
    for (let x = 0; x <= 1080; x += 2) {
      let y = 640 + j * 170;
      for (let k = 1; k < (icon ? 4 : 90); k *= 2)
        y += (125 / k) * Math.sin((x * k) / 103 + j * 45 + k);
      g.lineTo(x, icon ? y : y - random() * (3 + j));
    }
    g.lineTo(1080, 1920);
    g.fill();
  }
  return surface;
}

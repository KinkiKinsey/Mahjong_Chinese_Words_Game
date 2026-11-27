const marks = ['东', '南', '西', '北'];
const inks = ['#c23b3b', '#1f8a4c', '#2456a6', '#2a2a2a'];
const canvases = [];
const urls = [];

export function avatarCanvas(index) {
  const i = ((index % 4) + 4) % 4;
  if (!canvases[i]) {
    const canvas = document.createElement('canvas');
    canvas.width = 96;
    canvas.height = 120;
    paint(canvas.getContext('2d'), i);
    canvases[i] = canvas;
  }
  return canvases[i];
}

export function avatarURL(index) {
  const i = ((index % 4) + 4) % 4;
  if (!urls[i]) urls[i] = avatarCanvas(i).toDataURL();
  return urls[i];
}

function paint(pen, i) {
  pen.clearRect(0, 0, 96, 120);
  pen.fillStyle = '#f7f0df';
  round(pen, 4, 4, 88, 112, 10);
  pen.fill();
  pen.strokeStyle = inks[i];
  pen.lineWidth = 4;
  round(pen, 8, 8, 80, 104, 8);
  pen.stroke();
  pen.fillStyle = '#24372e';
  if (i === 0) {
    eye(pen, 32, 48, 7);
    eye(pen, 64, 48, 7);
    pen.strokeStyle = '#c23b3b';
    pen.lineWidth = 3;
    pen.beginPath();
    pen.arc(48, 68, 14, 0.15 * Math.PI, 0.85 * Math.PI);
    pen.stroke();
  } else if (i === 1) {
    pen.strokeStyle = '#24372e';
    pen.lineWidth = 3;
    pen.beginPath();
    pen.moveTo(24, 42);
    pen.lineTo(40, 50);
    pen.moveTo(72, 42);
    pen.lineTo(56, 50);
    pen.stroke();
    eye(pen, 32, 54, 5);
    eye(pen, 64, 54, 5);
    pen.beginPath();
    pen.moveTo(30, 74);
    pen.lineTo(40, 68);
    pen.lineTo(56, 76);
    pen.lineTo(66, 68);
    pen.stroke();
  } else if (i === 2) {
    pen.strokeStyle = '#2456a6';
    pen.lineWidth = 2;
    pen.beginPath();
    pen.arc(32, 48, 9, 0, Math.PI * 2);
    pen.arc(64, 48, 9, 0, Math.PI * 2);
    pen.stroke();
    eye(pen, 34, 48, 3);
    eye(pen, 62, 48, 3);
    pen.beginPath();
    pen.arc(48, 72, 8, 0, Math.PI * 2);
    pen.stroke();
  } else {
    eye(pen, 30, 50, 9);
    eye(pen, 66, 46, 4);
    pen.strokeStyle = '#24372e';
    pen.lineWidth = 3;
    pen.beginPath();
    pen.moveTo(34, 74);
    pen.lineTo(64, 74);
    pen.stroke();
    pen.fillStyle = '#7eb6d6';
    pen.beginPath();
    pen.arc(74, 64, 4, 0, Math.PI * 2);
    pen.fill();
  }
  pen.fillStyle = inks[i];
  pen.font = '700 22px "Songti SC","STSong",serif';
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  pen.fillText(marks[i], 48, 96);
}

function eye(pen, x, y, r) {
  pen.beginPath();
  pen.arc(x, y, r, 0, Math.PI * 2);
  pen.fill();
}

function round(pen, x, y, w, h, r) {
  pen.beginPath();
  pen.moveTo(x + r, y);
  pen.arcTo(x + w, y, x + w, y + h, r);
  pen.arcTo(x + w, y + h, x, y + h, r);
  pen.arcTo(x, y + h, x, y, r);
  pen.arcTo(x, y, x + w, y, r);
  pen.closePath();
}

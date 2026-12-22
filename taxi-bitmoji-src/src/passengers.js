import snapchat from '@snap/web-lens-api';

const STAND_INS = [
  { name: 'Maya', skin: '#f1c27d', hair: '#3b2314', shirt: '#ef476f' },
  { name: 'Jonas', skin: '#e0ac69', hair: '#1d1d1d', shirt: '#118ab2' },
  { name: 'Priya', skin: '#c68642', hair: '#2b1b12', shirt: '#ffd166' },
  { name: 'Leo', skin: '#ffdbac', hair: '#c9a227', shirt: '#06d6a0' },
  { name: 'Amina', skin: '#8d5524', hair: '#1a120c', shirt: '#9b5de5' },
  { name: 'Noah', skin: '#f3d2b3', hair: '#5c3a21', shirt: '#f78c6b' },
  { name: 'Sofia', skin: '#d9a066', hair: '#4a2c2a', shirt: '#00bbf9' },
  { name: 'Kenji', skin: '#e8b88a', hair: '#111111', shirt: '#f15bb5' },
];

function loadImage(url) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('avatar image failed'));
    image.src = url;
  });
}

function standInCast() {
  return STAND_INS.map((person) => ({
    ...person,
    image: null,
    source: 'stand-in',
  }));
}

export async function loadPassengerCast() {
  const fallback = standInCast();
  try {
    await snapchat.init();
  } catch {
    return { cast: fallback, mode: 'stand-in' };
  }

  const insideSnapchat = !snapchat.isStub && snapchat.isSupported('bitmoji', 2);
  if (!insideSnapchat) {
    return { cast: fallback, mode: 'stand-in' };
  }

  let friends = [];
  try {
    ({ avatars: friends } = await snapchat.bitmoji.getFriendAvatars({ count: 8 }));
  } catch {
    friends = [];
  }

  const loaded = [];
  for (const friend of friends) {
    try {
      const { url } = await snapchat.bitmoji.get2DAvatar({ ...friend, size: 'medium' });
      const image = await loadImage(url);
      const named =
        snapchat.isSupported('bitmoji', 3) && friend.firstName
          ? friend.firstName
          : 'Friend';
      loaded.push({
        name: named,
        image,
        source: 'bitmoji',
        skin: '#f1c27d',
        hair: '#3b2314',
        shirt: '#ffd23a',
      });
    } catch {
      // Keep going; a missing friend is filled with a stand-in below.
    }
  }

  const cast = [...loaded];
  for (const person of fallback) {
    if (cast.length >= 8) break;
    cast.push(person);
  }
  return {
    cast,
    mode: loaded.length ? 'bitmoji' : 'stand-in',
  };
}

export function drawPerson(ctx, person, x, y, scale = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  if (person.image) {
    ctx.drawImage(person.image, -18, -36, 36, 36);
  } else {
    ctx.fillStyle = person.shirt;
    ctx.beginPath();
    ctx.ellipse(0, -6, 11, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = person.skin;
    ctx.beginPath();
    ctx.arc(0, -22, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = person.hair;
    ctx.beginPath();
    ctx.arc(0, -25, 9, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#1b1b1b';
    ctx.fillRect(-4, -23, 2, 2);
    ctx.fillRect(2, -23, 2, 2);
  }
  ctx.restore();
}

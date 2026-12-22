const WHEELBASE = 34;
const MAX_STEER = 0.62;
const ENGINE = 240;
const BRAKE = 420;
const ROLLING = 1.35;
const DRAG = 0.018;
const MAX_SPEED = 220;
const STEER_RESPONSE = 7;

export function createCar(start) {
  return {
    x: start.x,
    y: start.y,
    heading: start.heading,
    speed: 0,
    steer: 0,
    steerInput: 0,
  };
}

export function stepCar(car, input, dt, { grip = 1 } = {}) {
  const target = Math.max(-1, Math.min(1, input.steer || 0)) * MAX_STEER;
  car.steer += (target - car.steer) * Math.min(1, dt * STEER_RESPONSE);
  car.steerInput = input.steer || 0;

  if (input.gas) car.speed += ENGINE * dt;
  if (input.brake) car.speed = Math.max(0, car.speed - BRAKE * dt);

  const drag = ROLLING * grip + Math.abs(car.speed) * DRAG;
  car.speed -= car.speed * drag * dt;
  if (!input.gas && Math.abs(car.speed) < 6) car.speed = 0;

  car.speed = Math.max(0, Math.min(MAX_SPEED / grip, car.speed));

  const turn = (car.speed / WHEELBASE) * Math.tan(car.steer);
  car.heading += turn * dt;
  const moved = car.speed * dt;
  car.x += Math.cos(car.heading) * moved;
  car.y += Math.sin(car.heading) * moved;
  return Math.abs(moved);
}

const WHEELBASE = 32;
const MAX_STEER = 0.7;
const ENGINE = 390;
const BRAKE = 520;
const ROLLING = 1.15;
const DRAG = 0.014;
const MAX_SPEED = 340;
const STEER_RESPONSE = 8;
const DRIFT_STEER = 0.42;
const DRIFT_SPEED = 90;

export function createCar(start) {
  return {
    x: start.x,
    y: start.y,
    heading: start.heading,
    speed: 0,
    slip: 0,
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

  const hardTurn = Math.abs(car.steer) >= DRIFT_STEER && car.speed >= DRIFT_SPEED;
  const yawBoost = hardTurn ? 1.28 : 1;
  const turn = (car.speed / WHEELBASE) * Math.tan(car.steer) * yawBoost;
  car.heading += turn * dt;

  if (hardTurn) {
    car.slip += car.steer * car.speed * 1.7 * dt;
  }
  const latGrip = (hardTurn ? 2.4 : 11) * grip;
  car.slip *= Math.exp(-latGrip * dt);
  if (Math.abs(car.slip) < 1.2) car.slip = 0;
  car.slip = Math.max(-160, Math.min(160, car.slip));

  const forwardX = Math.cos(car.heading);
  const forwardY = Math.sin(car.heading);
  const sideX = -forwardY;
  const sideY = forwardX;
  car.x += (forwardX * car.speed + sideX * car.slip) * dt;
  car.y += (forwardY * car.speed + sideY * car.slip) * dt;
  return Math.abs(car.speed * dt);
}

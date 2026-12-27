/** Shared numbers, and suggested names. Keep the points in step with server/src/routes/game.routes.ts. */
export const STAR_POINTS = 25;
export const CLOSE_POINTS = 15;
export const START_SPEED = 13;
export const TOP_SPEED = 30;
export const FIRST = ['Swift', 'Cosmic', 'Turbo', 'Neon', 'Silent', 'Lucky', 'Electric', 'Golden', 'Midnight', 'Rapid', 'Solar', 'Stellar', 'Brave', 'Clever', 'Frosty', 'Atomic'];
export const SECOND = ['Falcon', 'Comet', 'Tiger', 'Panda', 'Rocket', 'Dolphin', 'Phoenix', 'Otter', 'Lynx', 'Raven', 'Koala', 'Cheetah', 'Dragon', 'Fox', 'Orca', 'Gecko'];

export interface Tally { distance: number; stars: number; close: number }
export const scoreOf = ({ distance, stars, close }: Tally) => distance + stars * STAR_POINTS + close * CLOSE_POINTS;

const pick = (list: string[]) => list[Math.floor(Math.random() * list.length)];
export const randomName = () => `${pick(FIRST)} ${pick(SECOND)} ${1 + Math.floor(Math.random() * 99)}`;

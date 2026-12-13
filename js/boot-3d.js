// index.html's entry: the 3D site, on a screen wide enough (js/narrow-screen.js: a phone gets a sheet saying so)
import { gate } from './narrow-screen.js';
gate(() => import('./site-3d.js'));

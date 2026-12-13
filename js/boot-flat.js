// flat.html's entry: the flat map, on a screen wide enough (js/narrow-screen.js: a phone gets a sheet saying so)
import { gate } from './narrow-screen.js';
gate(() => import('./site.js'));

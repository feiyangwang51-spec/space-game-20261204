// main.js — bootstrap: find the canvas and start the survey.

import { startGame } from './game.js';

const canvas = document.getElementById('game');
if (canvas) startGame(canvas);

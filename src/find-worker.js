// Looks for the corners apart from the screen, so that the app stays quick to touch.
import { findPuzzle } from './find.js';

onmessage = ({ data: { picture, task } }) => postMessage(findPuzzle(picture, task));

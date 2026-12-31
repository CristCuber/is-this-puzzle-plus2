// Looks for the corners apart from the screen, so that the app stays quick to touch.
import { findPuzzle } from './find.js';
import { secondSide } from './second.js';

onmessage = ({ data: { picture, task } }) => postMessage(task.second ? secondSide(picture, task) : findPuzzle(picture, task));
postMessage({ loaded: true });

// Looks for the corners, and follows them on the live camera, apart from the screen, so that the app stays quick to touch.
import { findPuzzle } from './find.js';
import { secondSide } from './second.js';
import { follow } from './track.js';

onmessage = ({ data: { picture, task } }) => postMessage(task.follow ? follow(picture, task.puzzle, task.state, task) : task.second ? secondSide(picture, task) : findPuzzle(picture, task));
postMessage({ loaded: true });

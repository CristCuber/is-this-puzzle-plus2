// The colours of the app and the job each one has. style.css has the same list in :root; test/theme.test.js keeps the two alike.
export const COLOURS = {
  field: '#14285a', // large areas behind the title and the list of puzzles
  onField: '#ffffff', // words on them
  ink: '#14285a', // words, buttons and the needle
  within: '#cfe0ff', // within the limit, the part of the outline that is turned, and "puzzle seen" on the camera
  over: '#c94a00', // over the limit, and the puzzle that is chosen
  onOver: '#ffffff', // words on it
  bad: '#b3101a', // a wrong point, a warning, the cross in the magnifier, and "not clear" on the camera
  third: '#ffe08a', // the third part, a side to look at, and the circle that fills while the phone is held still
  caught: '#7ee09a', // "found it" on the camera
  tint: '#e6eeff', // quiet areas inside a white panel
  photo: '#5a6172', // behind a photo
};

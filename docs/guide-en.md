# User guide: is this puzzle +2?

[ไทย](guide-th.md) | [Back to README](../README.md)

This app helps judges and Delegates measure how many degrees a puzzle's layers are misaligned, and compares that with the limit.

> **Not a WCA app.** Use it only as an aid. Results can be wrong. The judge decides.

**Open the app:** https://cristcuber.github.io/is-this-puzzle-plus2/

Contents: [Before you start](#before-you-start) · [Measure in 5 steps](#measure-in-5-steps) · [Read the result](#read-the-result) · [Place the points yourself](#place-the-points-yourself) · [Skewb and Square-1](#skewb-and-square-1) · [When some layers are hidden](#when-some-layers-are-hidden) · [Undo a slip](#undo-a-slip) · [Troubleshooting](#troubleshooting)

## Before you start

- **Do not touch the puzzle.** Move around it instead.
- Find enough light. Edges are hard to see in a dark photo.
- Open the app once with an internet connection. After that it works offline.
- You can add it to your home screen:
  - iPhone (Safari): tap Share, then "Add to Home Screen".
  - Android (Chrome): open the ⋮ menu, then choose to add it to the home screen.
- Tap **Guide** on the start or camera screen to read a short version in the app. It works offline.
- Switch language at any time with **ไทย / EN** at the top right.

Photos stay on your phone. The app does not send them anywhere, and does not keep them after you close it.

## Measure in 5 steps

### 1. Choose the puzzle

Tap **I understand, start**, then **Change puzzle** to pick the type. The app starts on 3x3 the first time, and later on the last type you chose.

<p>
<img src="images/en/start.jpg" width="240" alt="Start screen with the warning that this is not a WCA app, the Guide button and the version">
<img src="images/en/pick.jpg" width="240" alt="List of puzzles to choose from">
</p>

### 2. Let the camera catch the puzzle

1. Fill the circle with the puzzle. Look from a slant, so that you see both the layer that is off and the part next to it.
2. The app looks for the puzzle by itself, which takes a few seconds. When it finds it, lines appear on the puzzle.
3. Hold still until the yellow ring is full. The app takes the picture itself and goes on to the check.

While it looks, a white line goes round the circle, the label on the picture says what the app sees, and the line below the picture says what to do. The colour of the label changes with it:
- **No puzzle in the circle yet:** (dark blue) the picture looks like background only. Aim so that the puzzle is in the middle.
- **Something is there, checking it:** (dark blue) the app is searching. Some puzzles take several seconds.
- **Starting to see the puzzle:** (light blue) the lines begin to fit. Hold still, or tilt to show the layer that is off.
- **Almost there, keep this view:** (light blue) the lines nearly fit. A little longer often does it.
- **No layer seen that is off:** (dark blue) from here the app sees no layer that is off. Try another side. This is not a result, and does not mean that there is no +2.
- **Not clear, try another view:** (red) the app keeps looking. Try another view, or tap **Shoot it**. A puzzle with straight layers is never found.
- **Move closer, Move back a little, Move the phone left / right / up / down:** (red) move the phone that way. The words go away once the puzzle is in place. They only appear when the app is fairly sure of the way.
- **Found it, hold still:** (green) hold still until the yellow ring is full. The app takes the picture itself.
- **Blurred, hold still a bit more:** (green) it is found, but the picture is not sharp enough yet. The app takes it once it is sharp.

If you already have a photo, tap **Choose photo**.

For a Square-1 that is off both ways at once, tap **Shoot it**. If the live camera cannot open, you see an outline instead of the circle. Tap the arrows until its turned layer is the one that is off, then take the photo.

<p><img src="images/en/camera.jpg" width="240" alt="Camera screen: the app has found a 3x3, with lines on the puzzle and a yellow ring filling up"></p>

### 3. Check the points the app placed

When the camera catches the puzzle, this screen opens by itself. For a photo you took or chose, the app needs a few seconds to find the corners, and longer on puzzles with many layers. If you do not want to wait, tap **Choose layer myself**.

When it says **All correct?**, look at the points and the layers first:

1. **Points:** every point is on a real corner of the puzzle. Drag any that are off, and pinch to zoom.
2. **Layers:** what the app calls Off or Aligned matches the real puzzle. If not, tap **Change layer** and [place the points yourself](#place-the-points-yourself).

If the photo is blurred or part of the puzzle is missing, tap **Find again** or **Retake**.

If the app is not sure, it places nothing and asks you to [place the points yourself](#place-the-points-yourself).

<p>
<img src="images/en/find.jpg" width="240" alt="The app is finding the corners, with a button to choose the layer yourself">
<img src="images/en/check.jpg" width="240" alt="The app placed the points, says layers 1 and 2 are off and layers 2 and 3 aligned, and shows circles A and B on blue">
</p>

### 4. Check the colours

You can usually do this on the same screen as the points. Circles **A** and **B** on the puzzle are the A and B in the text below. Both must be on sides of the **same colour**, and that colour must be the one written there. If two gaps are off, **C** and **D** belong to the second one.

- If they are right, tap **Correct, measure**.
- If the colours differ, tap **Colours don’t match**. The app tries the next pair.

If the app reads two different colours, or if you placed the points yourself, the colours have a screen of their own. **See photo** means the app is not sure what the colour is called, so look at the photo yourself.

Take care here: if the wrong sides are paired, the angle is wrong too. Some puzzles do not have this step.

<p><img src="images/en/colour.jpg" width="240" alt="The separate colour check, with circles A and B on sides of the same colour and the colour names below"></p>

#### Megaminx: is another side off too?

A Megaminx is measured one side at a time. If another side looks turned too, the app outlines it in yellow and asks before it shows the result. Check the real puzzle, then choose:

- If that side is straight, tap **Aligned**.
- If it is turned, tap **Off too**. The result then says **Not final**, because the app did not measure that side.

The app may not ask even though another side is off, so always check the other sides on the real puzzle.

### 5. See the result

The result shows the measured angle, its margin and what it means under the limit. Tap **Show points** to look back at what was measured.

<p>
<img src="images/en/result-ok.jpg" width="240" alt="Result: 34 degrees, within limit, and all colours in view match">
<img src="images/en/points.jpg" width="240" alt="The points that were measured">
</p>

#### Colours in view

The app compares the colours of every piece in the photo by itself and says on the result what it found.

| Text | Meaning | If the app is mistaken |
|---|---|---|
| **All colours in view match** | No wrong piece on the sides in view. It does not mean that the puzzle is solved | Tap **Not solved** |
| **Circled colours off: 1 move left** | Counts like one pair over the limit | Tap **Wrong** |
| **Circled colours off: 2+ moves left** | The result is DNF | Tap **Wrong** |
| **Colours not clear** | Colours are not counted. Check the real puzzle | Tap **1 move left** if you see that one is left |

- **Megaminx:** not all sides can be seen. If colours do not match, the result is **Not final**.
- **Pyraminx:** if another tip is off too, the app outlines it in yellow. The result is **Not final**, because the angle of that tip is not measured.
- **Square-1:** show two of its sides. Red and orange are close, so with only one side in view the app may miss a layer that is half a turn round.

## Read the result

| Result | Meaning | What next |
|---|---|---|
| **Within limit** | No pair is over the limit | The judge decides |
| **+2** | One pair is over the limit, or 1 move is left | The judge decides |
| **DNF** | Two or more pairs are over the limit, 2 or more moves are left, or 1 move is left and one pair is over the limit | The judge decides |
| **Unclear** | The angle is too close to the limit for the app to say | Add a photo from another angle, or check the real puzzle |
| **Not all seen** | A pair has not been seen and could change the result | Tap **Add a photo** |
| **Not final** | Another side of a Megaminx or a tip of a Pyraminx is off and was not measured, or colours on a Megaminx do not match | Check what the app points out on the real puzzle. The judge decides |

<p>
<img src="images/en/result-plus2.jpg" width="240" alt="Result: 56 degrees, +2">
<img src="images/en/result-unclear.jpg" width="240" alt="Result: 45 degrees, unclear">
<img src="images/en/result-not-seen.jpg" width="240" alt="Result: not all seen">
</p>

**± 3°** is how far the real angle may be from the measured one. The app uses at least 3°, and more when the points do not fix the angle well. If this range crosses the limit, the app says Unclear instead of picking a side.

**On the photo:** light blue is within the limit, orange is over it, and the dark needle is the measured angle. If the dial would look too flat from where you stood, the app shows a straight scale instead.

### Limits used by the app

| Puzzle | Limit | Regulation |
|---|---|---|
| 2x2 to 7x7 | 45° | 10f1 |
| Megaminx | 36° | 10f2 |
| Pyraminx, Skewb, FTO | 60° | 10f3 |
| Square-1, top or bottom layer | 45° | 10f4 |
| Square-1, slash / | 90° | 10f4 |

The limits and numbers are for the Regulations of 2 January 2027. They were read from the WCA's **draft** and have not yet been compared with the published version. Always follow the [official WCA Regulations](https://www.worldcubeassociation.org/regulations/). Clock is not supported.

## Place the points yourself

Do this when the app could not place the points, after you tap **Choose layer myself** or **Change layer**. For Skewb, turn the outline first: see the [next section](#skewb-and-square-1).

### Say which layer is off

Compare the layer numbers on the photo and choose one answer for each pair:

- **Off**: the pair you want to measure.
- **Aligned**: you can see that the pair is aligned.
- **Can’t see**: the pair is not clear in this photo.

Then tap **Place points**. If the puzzle has only one gap to measure, the app may skip this screen.

<p><img src="images/en/layer.jpg" width="240" alt="Choosing the layer that is off, with layers 1 to 3 numbered on the photo"></p>

### Drag points onto the corners

1. Drag each point onto a real corner of the puzzle. The magnifier shows what is under your finger.
2. Round points belong to part 1, square points to part 2. Place about 4 on each part.
3. Drag slowly for fine steps, or pinch to zoom.
4. The lower button shows how many are left. When there are enough, tap **Check colours** or **Measure**.

The other points follow by themselves, so you do not need to place them all. Choose corners that are far apart and place them carefully: nothing affects the angle more.

<p>
<img src="images/en/drag.jpg" width="240" alt="Dragging a point, with the magnifier at the top left">
<img src="images/en/placed.jpg" width="240" alt="Enough points placed, the Check colours button is active">
</p>

When enough points are placed, go on with [checking the colours](#4-check-the-colours).

## Skewb and Square-1

The camera catches both by itself. Show one colour of a Skewb on both parts. A Square-1 is caught when it is off at the top or bottom layer or along the slash, but not both at once. When you place the points yourself, there is one more step first: turning the outline.

**Skewb**
1. When the camera catches it, follow the 5 normal steps. If the app cannot place the points, go on here.
2. Swipe left or right to turn the outline. Use two fingers to move or zoom the photo.
3. If no angle fits, switch between **Twist left** and **Twist right**.
4. When it is close, tap **Place points**.

**Square-1 slash**
1. When the camera catches it, follow the 5 normal steps. Turned by almost 90°, it may not be found from every side: try another view.
2. If the app cannot place the points, the screen **Which layer is off?** opens. Tap the arrows until it says **Slash /**, then tap **Place points**.
3. Swipe to turn the outline, then move the **How far twisted** slider until it is twisted like the puzzle.
4. If the slash is on the wrong side, tap **Flip outline**.
5. When it is close, tap **Place points**.

<p>
<img src="images/en/skewb.jpg" width="240" alt="Turning the outline for a Skewb">
<img src="images/en/square-1.jpg" width="240" alt="Turning the outline for the Square-1 slash, with the slider and the Flip outline button">
</p>

## When some layers are hidden

1. On the **Which layer is off?** screen (tap **Choose layer myself**, or **Change layer** if the app already placed the points), choose **Can’t see** for the pair that is not clear, and measure the pair you can see first.
2. If the result says **Not all seen**, tap **Add a photo**. The app tells you which pair to show.
3. Walk around without touching the puzzle. The app catches it again by itself.
4. The app numbers the layers like the first photo. If it is not sure, it shows both so that you can compare. If the numbers are the other way round, tap **Swap layer numbers**.

The app combines all photos into one result.

<p><img src="images/en/hidden.jpg" width="240" alt="Can’t see chosen for layers 2 and 3"></p>

## Undo a slip

- **Tapped New puzzle by mistake:** tap **Back to result** at the top right of the camera picture. It stays until you take or choose a new photo. If the camera caught the puzzle first, tap **Find again** and the button is still there. On short screens it is a return arrow.
- **Want the screen before:** use the Back button of your phone or browser. The app goes back one screen at a time.
- **Wrong point or wrong colours confirmed:** on the result, tap **Show points**, then **Edit points**.
- **Want to place all points again:** tap **Start over** while placing points.
- **The lower buttons fade for a moment:** this is normal. They rest for 0.7 seconds after each screen change so that a double tap does nothing.

<p><img src="images/en/back.jpg" width="240" alt="The Back to result button on the camera screen"></p>

## Troubleshooting

| Problem | What to do |
|---|---|
| The camera does not open | Allow the camera for this site in your browser settings and close other apps that use it, or tap **Choose photo** |
| It says Not clear, try another view | A puzzle with straight layers is never found. If a layer is off, fill the circle and look from another slant in good light, or tap **Shoot it** |
| The app could not place points on this photo | Place them yourself, or take a new photo with the whole puzzle in the picture, filling the circle |
| "The points do not fit the shape of the puzzle" | Check the red point first. If none is red, zoom in and check them all, and check that you chose the right layer |
| Points end up on the wrong corners | Tap **Change layer** or **Turn outline**, bring the outline close to the puzzle, then place them again |
| Always Unclear | The angle may really be close to the limit. Try another angle and place the points more carefully. If it stays the same, check the real puzzle |
| Screens differ from this guide | Connect to the internet, leave the app open for a moment, then close and open it again |

---

Every picture is a real screen of the app. Photos of real puzzles stood in for the live camera while the screens were captured.

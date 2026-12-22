/*
   Just Dance: Ballet Edition (Carol of the Bells)
   A VR ballet game where the player tries their best to follow the dancer's movements. Their head and hands
   are tracked and compared to the dancer's movements.

   TWO MODES:
   - 'record' mode: Press the left trigger to start recording your movements. Every frame, head positions, 
      both controller positions, and facing direction
      are recorded. When the song ends, the recording is saved to media/ballet/recording.json.
   - 'play' mode: A winter scene loads with the dancer and a score panel placed in front of wherever the 
      player is facing. Press the left trigger to start the song and video.  

   SCORING:
   -  Hands: each hand's position relative to the player's head is compared to the recording's, turned to face
      the same way as the player. Full credit is given within HAND_PERFECT, sliding down to none at HAND_GOOD.
      Distances related to depth are weighted by DEPTH_WEIGHT, as it it harder to judge from a flat video.
   -  Head: how far the player's head has moved up or down from their starting height is compared to the recording's,
      so scoring is not dependent on height. Full credit is given within HEAD_PERFECT, sliding down to none at HEAD_GOOD.
   -  Timing window: the player's movements are compared to the recording within a certain time window, allowing for slight delays or early movements.   
   -  Overall score: points earned / total time scored, shown as a percentage with a rating at the end.

   The hand spheres turn green within HAND_PERFECT and yellow within HAND_GOOD.
*/

import * as cg from "../render/core/cg.js";

const MODE = 'play';                      // 'record' or 'play' mode
const SONG = '../../media/sound/carol.mp3';
const SAVE_PATH = 'media/ballet/recording.json';
const GHOST_DISTANCE = 2.5;

const VIDEO = '../../media/ballet/dance.webm';
const HEIGHT = 2.0;
const VIDEO_LEFT = 0.2;
const VIDEO_BEHIND = 0.2;
const DEPTH_WEIGHT = 0.4;

// WITHIN THIS DISTANCE, THE HANDS ARE CONSIDERED PERFECT OR GOOD
const HAND_PERFECT = 0.20;
const HAND_GOOD = 0.40;

// WITHIN THIS DISTANCE, THE HEAD IS CONSIDERED PERFECT OR GOOD
const HEAD_PERFECT = 0.08;
const HEAD_GOOD = 0.18;

export const init = async model => {

   let song = new Audio(SONG);

   // STOP ANY SONG OR VIDEO LEFT PLAYING FROM BEFORE THE SCENE RELOADS
   if (window.balletSong) {
      window.balletSong.pause();
   }
   window.balletSong = song;
   if (window.balletVideo) {
      window.balletVideo.pause();
   }

   // HIDDEN VIDEO PLAYER
    let video = document.createElement('video');
    video.src = VIDEO;
    video.playsInline = true;
    video.muted = true;
    video.preload = 'auto';
    window.balletVideo = video;

   // CREATES HIDDEN CANVAS THAT VIDEO FRAMES ARE COPIED ONTO
   let canvas = document.createElement('canvas');
   let ctx = canvas.getContext('2d');

   // GAME VARIABLES
   let running = false;
   let recording = [];
   let frameIndex = 0; // WHERE WE ARE IN THE RECORDING
   let totalTime = 0;
   let pointsEarned = 0;
   let lastTime = 0; // LAST FRAME TIME
   let lastVideoTime = -1; // LAST VIDEO FRAME TIME
   let placed = false;
   let wasPressed = true;
   let myHeadY = null; // STARTING HEAD HEIGHT

   // FUNCTION TO CREATE A TREE IN THE SCENE
   const makeTree = (x, z, size) => {
      const part = (shape, color, y, sx, sy, sz) => {
         const obj = model.add(shape);
         obj.color(...color);
         obj.identity()
            .move(x, y * size, z)
            .scale(sx * size, sy * size, sz * size);
      };

      part('tubeY', [0.4, 0.2, 0], 0.7, 0.1, 0.3, 0.1);
      part('coneY', [0, 0.6, 0], 1, 0.7, 0.5, 0.7);
      part('coneY', [0, 0.7, 0], 1.35, 0.5, 0.45, 0.5);
      part('coneY', [0, 0.8, 0], 1.65, 0.35, 0.4, 0.35);
      part('pyramidY', [1, 0.9, 0.1], 2.2, 0.18, 0.18, 0.18);
      part('tubeY', [0.4, 0.2, 0], 0.35, 0.15, 0.5, 0.15);   

      // HOW WIDE THE TREE IS AT HEIGHT h
      let treeRadius = h => {
         let r1 = 0.7  * (1.5  - h) / 1.0; // BOTTOM
         let r2 = 0.5  * (1.8  - h) / 0.9; // MIDDLE
         let r3 = 0.35 * (2.05 - h) / 0.8; // TOP
         return Math.max(0, r1, r2, r3);
      };

      let bulbColors = [[1, 0.2, 0.2], [1, 0.85, 0.2], [0.3, 0.7, 1], [0.4, 1, 0.4], [1, 0.4, 0.9]];
      let BULBS = 20;         
      let TURNS = 3;           

      for (let i = 0; i < BULBS; i++) {
         let t = i / BULBS; // HOW FAR ALONG STRING IS -> 0 BOTTOM, 1 TOP
         let h = 0.6 + t * 1.3; // HEIGHT
         let angle = t * TURNS * 2 * Math.PI; // GO AROUND TURNS TIMES ON THE WAY UP
         let r = treeRadius(h) + 0.005; // JUST OUTSIDE THE BRANCHES
         let bulb = model.add('sphere').color(...bulbColors[i % bulbColors.length]);
         bulb.identity()
            .move(x + Math.cos(angle) * r * size, h * size, z + Math.sin(angle) * r * size)
            .scale(0.04 * size);
      }
  };

   // CREATE 12 TREES IN THE SCENE
   const trees = [     
      [-4.5, -3.5, 1.0],
      [-3.2, -6.0, 1.3],
      [-4.0, -8.2, 0.9],
      [-2.6, -8.8, 1.0],
      [-1.2, -7.5, 1.4],
      [0.6, -6.8, 0.8],
      [1.0, -8.5, 1.1],
      [2.4, -6.5, 1.2],
      [3.0, -4.2, 0.9],
      [3.8, -8.0, 1.5],
      [4.5, -5.5, 1.0],
      [4.6, -3.4, 0.8],
   ];
 
   // CREATE THE SCENE IF IN PLAY MODE
   let snow = [];
   if (MODE == 'play'){
      trees.forEach(([x, z, size]) => makeTree(x, z, size)); 

      // SCENE ALL AROUND
      const SKY = [0.1, 0.5, 1];
      const R = 12;
      const H = 12;

      model.add('cube').identity().move(0, H / 2, -R).scale(R, H / 2, 0.1).color(...SKY).dull(); // FRONT
      model.add('cube').identity().move(0, H / 2,  R).scale(R, H / 2, 0.1).color(...SKY).dull(); // BACK
      model.add('cube').identity().move(-R, H / 2, 0).scale(0.1, H / 2, R).color(...SKY).dull(); // LEFT
      model.add('cube').identity().move( R, H / 2, 0).scale(0.1, H / 2, R).color(...SKY).dull(); // RIGHT
      model.add('cube').identity().move(0, H, 0).scale(R, 0.1, R).color(...SKY).dull(); // CEILING
      model.add('cube').identity().move(0, -0.05, 0).scale(R, 0.05, R).color(0.85, 0.9, 1).dull(); // FLOOR
   
      // FALLING SNOW
      for (let i = 0; i < 100; i++){
         snow.push({
            ball: model.add('sphere').color(1, 1, 1),
            x: Math.random() * 10 - 5,
            y: Math.random() * 6,
            z: Math.random() * 10 - 9,
            speed: 0.3 + Math.random() * 0.4,
            phase: Math.random() * 6.4,
         });
      }
   }

   // CREATE THE HAND SPHERES
   let myHands = {
        left: model.add('sphere'),
        right: model.add('sphere'),
   }

   // VIDEO AND SCORE PANEL
   let panel = model.add('cube');
   let scoreCanvas = document.createElement('canvas');
   scoreCanvas.width = 512;
   scoreCanvas.height = 256;
   let scoreCtx = scoreCanvas.getContext('2d');

   let scorePanel = model.add('cube');
   let finalText = '';
   let lastDrawn = '';

   model.txtrSrc(1, canvas); // VIDEO CANVAS
   model.txtrSrc(2, scoreCanvas); // SCORE CANVAS

   // GET POSITION OUT OF 4 BY 4 MATRIX
   let pos = mat => {
      if (Array.isArray(mat)) {
         return mat.slice(12, 15);
      } else {
         return null;
      }
   };

   // FIND CURRENT DIRECTION THE HEAD IS FACING
   let facing = m => {
    if (! Array.isArray(m)){
        return null;
    }
    let len = Math.hypot(m[8], m[10]);
    if (len < 0.001){
        return null;
    }
    return [-m[8] / len, 0, -m[10] / len];
   };

   // FORMAT TIME AS MINUTES:SECONDS
   let formatTime = s => {
      let minutes = Math.floor(s / 60);
      let seconds = Math.floor(s % 60);
      let secText = '' + seconds;
      if (seconds < 10) {
         secText = '0' + seconds;
      }
      return minutes + ':' + secText;
   };

   // CURRENT HEAD AND HANDS
   let myPose = () => {
      let controllers = ! clientState.isHand(clientID);
      let headMat = clientState.head(clientID);
      let pose = {
         head : pos(headMat),
         fwd: facing(headMat),
         left : null,
         right: null,
      };
      if (controllers) {
         pose.left  = pos(clientState.hand(clientID, 'left'));
         pose.right = pos(clientState.hand(clientID, 'right'));
      }
      return pose;
   };

   // SENDS THE RECORDING TO THE SERVER TO BE SAVED WHEN IN RECORD MODE
    let save = () => {
      let form = new FormData();
      form.append('fileName', SAVE_PATH);
      form.append('contents', JSON.stringify(JSON.stringify(recording)));
      fetch('/writeFile', { method: 'POST', body: form })
   };

   // LOAD RECORDING IF IN PLAY MODE
   if (MODE == 'play') {
      try {
         recording = await (await fetch('/' + SAVE_PATH + '?' + Date.now())).json();
      } catch (err) {}
   }

   // STARTING SPOT AND FORWARD DIRECTION
   let spot  = [0, 0, -GHOST_DISTANCE];
   let forward = [0, 0, -1];

   // SETS THE DANCER'S SPOT IN FRONT OF WHEREVER THE USER IS FACING
   let placeInFrontOfMe = () => {
      let m = clientState.head(clientID);
      let f = facing(m);
      if (f == null){
        return;
      }
      forward = f;
      spot = [m[12] + forward[0] * GHOST_DISTANCE, 0, m[14] + forward[2] * GHOST_DISTANCE];
   };
    
   // TURN A DIRECTION INTO AN ANGLE
   let angleOf = v => Math.atan2(v[0], v[2]);

   // SPINS A POINT p AROUND THE VERTICAL AXIS BY ANGLE a
   let rotateY = (p, a) => {
      let c = Math.cos(a), s = Math.sin(a);
      return [p[0] * c + p[2] * s, p[1], -p[0] * s + p[2] * c];
   };

   // HOW TO TURN THE WHOLE RECORDING SO IT ALIGNS WITH USER'S FACING DIRECTION
   let turnAngle = () => {
      let recordedAngle = 0;
      if (recording[0].fwd) {
         recordedAngle = angleOf(recording[0].fwd);
      }
      return angleOf(forward) - recordedAngle;
   };

   // DISTANCE BETWEEN TWO POINTS, WEIGHTING THE DEPTH COMPONENT SINCE DEPTH IS HARD TO JUDGE FROM 2D VIDEO
   let gap = (a, b) => {
      let diff = cg.subtract(a, b);
      let along = diff[0] * forward[0] + diff[2] * forward[2];
      let side = [diff[0] - along * forward[0], diff[1], diff[2] - along * forward[2]];
      return Math.hypot(side[0], side[1], side[2], along * DEPTH_WEIGHT);
   };

   // MOVE RECORDED POINT IN FRONT OF USER, FACING USER
   let place = p => {
      let start = recording[0].head;
      let rel = rotateY([p[0] - start[0], p[1], p[2] - start[2]], turnAngle() + Math.PI);
      return cg.add(spot, rel);
   };

   // DETERMINES WHERE THE RECORDING'S HEAD AND HANDS WERE AT SONG TIME t, BLENDING BETWEEN SNAPSHOTS
   let poseAt = t => {
      while (frameIndex > 0 && recording[frameIndex].t > t){
        frameIndex--;
      }
      while (frameIndex < recording.length - 2 && recording[frameIndex + 1].t < t) {
         frameIndex++;
      }
      let a = recording[frameIndex]
      let b = recording[frameIndex + 1];
      if (!b) {
         return a;
      }
      let s = 1;
      if (b.t > a.t) {
         s = Math.max(0, Math.min(1, (t - a.t) / (b.t - a.t)));
      }
      let mix = (p, q) => {
         if (p && q) {
            return cg.mix(p, q, s);
         } else if (p) {
            return p;
         } else {
            return q;
         }
      };
      return { head: mix(a.head, b.head), left: mix(a.left, b.left), right: mix(a.right, b.right) };
   };

   // SAVES AT VERY END IF RECORD MODE, SHOWS FINAL SCORE AND COMMENT IF PLAY MODE
   song.onended = () => {
      running = false;
      video.pause();
      if (MODE == 'record') {
         save();
      }
      if (MODE == 'play'){
        let percent = 0;
        if (totalTime > 0){
            percent = Math.round(100 * pointsEarned / totalTime);
        }
        let rating = 'Keep practicing!';
        if (percent >= 80){
            rating = 'Prima Ballerina!';
        }
        else if (percent >= 60){
            rating = 'Beautiful!';
        }
        else if (percent >= 40){
            rating = 'Nice Work!';
        }
        finalText = percent + '%  ' + rating;
      }
   };

   // ANIMATION LOOP
   model.animate(() => {

      // MEASURES TIME
      let dt = model.time - lastTime;
      lastTime = model.time;

      // CHECKS IF THE LEFT TRIGGER WAS JUST PRESSED
      let pressed = clientState.button(clientID, 'left', 0);
      let justPressed = pressed && !wasPressed;
      wasPressed = pressed;

      // SETS ALL VARIABLES FOR A NEW SONG PLAYBACK WHETHER PLAY OR RECORD MODE
      if (!running && justPressed) {
         running = true;
         frameIndex = 0;
         totalTime = 0;
         pointsEarned = 0;
         finalText = '';
         myHeadY = null;

         if (MODE == 'record'){
            recording = [];
         } 
         song.currentTime = 0;
         song.play().catch(err => {
            running = false;
         });
         video.currentTime = 0;
         video.play();
      }

      // ADD SNAPSHOTS TO RECORDING DURING RECORD MODE, ELSE PLACE THE DANCER ONCE
      if (MODE == 'record') {
         let me = myPose();
         if (running && me.head) {
            recording.push({ t: song.currentTime, head: me.head, fwd: me.fwd, left: me.left, right: me.right });
         }
      } 
      else if (recording.length > 0) {
         if (!placed && clientState.head(clientID)) {
            placeInFrontOfMe();
            placed = true;
         }
      }

      // POSES TO SCORE AGAINST: 7 MOMENTS FROM THE LAST 0.65 SECONDS
      let scorePose = [];
      if (running && recording.length > 0){
         for (let prev of [0.05, 0.15, 0.25, 0.35, 0.45, 0.55, 0.65]){
            scorePose.push(poseAt(Math.max(0, song.currentTime - prev)));
         }
      }

      // COPIES CURRENT VIDEO FRAME ONTO THE PANEL AND PLACES PANEL BEHIND THE DANCER'S SPOT
      let turn = Math.atan2(-forward[0], -forward[2]);
      if (MODE == 'play' && video.readyState >= 2){
         if (canvas.width != video.videoWidth || canvas.height != video.videoHeight){
            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;
         }
         if (video.currentTime != lastVideoTime){
            lastVideoTime = video.currentTime;
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            window._canvas_txtr[1].counter = 1;
         }

         let width = HEIGHT * canvas.width / canvas.height;
         let left = [forward[2], 0, -forward[0]];
         let videoSpot = [spot[0] + forward[0] * VIDEO_BEHIND + left[0] * VIDEO_LEFT, HEIGHT / 2, spot[2] + forward[2] * VIDEO_BEHIND + left[2] * VIDEO_LEFT];
         panel.identity().move(videoSpot).turnY(turn).scale(width / 2, HEIGHT / 2, 0.001).txtr(1);
      }
      else{
         panel.identity().scale(0);
      }

      // HEAD SCORING
      let me = myPose();
      if (running && scorePose.length > 0 && me.head){
         if (myHeadY == null){
            myHeadY = me.head[1]; // KEEP TRACK OF STANDING HEIGHT
         }
         let myChange  = me.head[1] - myHeadY; // HOW FAR I'VE GONE UP (+) OR DOWN (-)
         let recStartY = recording[0].head[1]; // THE RECORDED STANDING HEIGHT

         let dh = 999;
         for (let sp of scorePose){
            if (sp && sp.head){
               let recChange = sp.head[1] - recStartY;
               dh = Math.min(dh, Math.abs(myChange - recChange));
            }
         }
         if (dh < 999){
            totalTime += dt;
            let credit = 1;
            if (dh > HEAD_PERFECT){
               credit = Math.max(0, (1 - (dh - HEAD_PERFECT) / (HEAD_GOOD - HEAD_PERFECT)));
            }
            pointsEarned += dt * credit;
         }
      }
      // HAND SCORING AND HAND SPHERE COLORS
      for (let hand of ['left', 'right']){
         let ball = myHands[hand].identity();
         if (!me[hand]){
            ball.scale(0);
            continue;
         }
         ball.move(me[hand]).scale(0.04).color(1, 1, 1);

         if (running && scorePose.length > 0 && me.head){
            let mine = cg.subtract(me[hand], me.head);

            let d = 999;
            for (let sp of scorePose){
               if (sp && sp.head && sp[hand]){
                  let same = cg.subtract(place(sp[hand]), place(sp.head));
                  same = [-same[0], same[1], -same[2]];
                  d = Math.min(d, gap(mine, same));
               }
            }
            if (d < 999){
               totalTime += dt;
               let credit = 1;
               if (d > HAND_PERFECT){
                     credit = Math.max(0, 1 - ((d - HAND_PERFECT) / (HAND_GOOD - HAND_PERFECT)));
               }
               pointsEarned += dt * credit;
            }
            if (d < HAND_PERFECT){
                ball.color(0.3, 1, 0.3); // GREEN
            }
            else if (d < HAND_GOOD){
                ball.color(1, 1, 0.2); // YELLOW
            }
         }
      }

      // FALLING SNOWFLAKES
      for (let s of snow){
         s.y -= s.speed * dt;
         if (s.y < 0){
            s.y = 6; // RECYCLING THE SNOWFLAKES
         }
         let sway = Math.sin(s.phase + model.time) * 0.15;
         s.ball.identity().move(s.x + sway, s.y, s.z).scale(0.02, 0.02, 0.02);
      }

      // DISPLAYS TITLE, PROGRESS, BAR, TIME, LIVE SCORE, INSTRUCTIONS, FINAL RATING
      if (MODE == 'play'){
         let text = '';
         if (running){
            let percent = 0;
            if (totalTime > 0){
               percent = Math.round(100 * pointsEarned / totalTime);
            }
            text = 'Score: ' + percent + '%';
         }
         else if (finalText != ''){
            text = finalText;
         }  
         else{
            text = 'Press left trigger to dance!';
         }
         
         let progress = 0;
         let length = 0;
         if (song.duration > 0){
            length = song.duration;
            progress = song.currentTime / song.duration;
         }
         let barWidth = Math.round(Math.min(progress, 1) * 440);
         let timeText = formatTime(song.currentTime) + ' / ' + formatTime(length);
         
         let now = text + '|' + barWidth + '|' + timeText;
         if (now != lastDrawn){
            lastDrawn = now;

            scoreCtx.clearRect(0, 0, 512, 256);
            scoreCtx.fillStyle = 'rgb(134, 39, 242)';
            scoreCtx.beginPath();
            scoreCtx.roundRect(0, 0, 512, 256, 40);
            scoreCtx.fill();
            scoreCtx.textAlign = 'center';
            scoreCtx.textBaseline = 'middle';

            // TITLE
            scoreCtx.fillStyle = 'white';
            scoreCtx.font = 'bold 40px serif';
            scoreCtx.fillText('Carol of the Bells', 256, 45, 480);

            // PROGRESS BAR: FAINT TRACK, THEN THE FILLED PART
            scoreCtx.fillStyle = 'rgba(255, 255, 255, 0.25)';
            scoreCtx.fillRect(36, 90, 440, 20);
            scoreCtx.fillStyle = 'rgb(160, 220, 255)';
            scoreCtx.fillRect(36, 90, barWidth, 20);

            // TIME
            scoreCtx.fillStyle = 'white';
            scoreCtx.font = '26px sans-serif';
            scoreCtx.fillText(timeText, 256, 140, 480);

            // SCORE, INSTRUCTIONS, OR FINAL RATING
            scoreCtx.font = 'bold 38px sans-serif';
            scoreCtx.fillText(text, 256, 200, 480);

            window._canvas_txtr[2].counter = 1;
         }
         scorePanel.identity().move(spot[0], 2.8, spot[2]).turnY(turn).scale(0.6, 0.30, 0.001).txtr(2);
      }
      else {
         scorePanel.identity().scale(0);
      }
   });
}
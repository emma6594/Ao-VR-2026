import * as cg from "../render/core/cg.js";

const MODE      = 'play';                      // 'record' or 'play'
const SONG      = '../../media/sound/carol.mp3';
const SAVE_PATH = 'media/ballet/recording.json'; // relative to repo root
const GHOST_DISTANCE = 1.5;   // meters: how far the ghost stands in front of you


export const init = async model => {

   let song = new Audio(SONG);
   let running = false;
   let recording = [];
   let frameIndex = 0;

   let balls = {
      head : model.add('sphere').color(.6, .9, .8),
      left : model.add('sphere').color(.6, .9, .8),
      right: model.add('sphere').color(.6, .9, .8),
   };

   // GET POSITION OUT OF 4 BY 4 MATRIX
   let pos = mat => {
      if (Array.isArray(mat)) {
         return mat.slice(12, 15);
      } else {
         return null;
      }
   };

   // RECORD MY HEAD AND CONTROLLERS, SAVE AT THE END

   let myPose = () => {
      let controllers = ! clientState.isHand(clientID);
      let pose = {
         head : pos(clientState.head(clientID)),
         left : null,
         right: null,
      };
      if (controllers) {
         pose.left  = pos(clientState.hand(clientID, 'left'));
         pose.right = pos(clientState.hand(clientID, 'right'));
      }
      return pose;
   };

    let save = () => {
      let form = new FormData();
      form.append('fileName', SAVE_PATH);
      form.append('contents', JSON.stringify(JSON.stringify(recording)));
      fetch('/writeFile', { method: 'POST', body: form })
         .then(res => {
            if (res.ok) {
               console.log('saved', recording.length, 'frames');
            } else {
               console.log('SAVE FAILED', recording.length, 'frames');
            }
         })
         .catch(err => console.log('SAVE FAILED:', err));
   };

   // PLAY RECORDING IN FRONT OF ME

   if (MODE == 'play') {
      try {
         recording = await (await fetch('/' + SAVE_PATH + '?' + Date.now())).json();
      } catch (err) {
         console.log('NO RECORDING FOUND. Use record mode first.', err);
      }
   }

   let anchor  = [0, 0, -GHOST_DISTANCE];
   let forward = [0, 0, -1];

   let placeInFrontOfMe = () => {
      let m = clientState.head(clientID);
      if (! Array.isArray(m)) {
         return;
      }
      let len = Math.hypot(m[8], m[10]);
      if (len < .001) {
         return;
      }
      forward = [-m[8] / len, 0, -m[10] / len];
      anchor  = [m[12] + forward[0] * GHOST_DISTANCE, 0, m[14] + forward[2] * GHOST_DISTANCE];
   };

   // MOVE RECORDED POINT IN FRONT OF ME SO ITS MIRRORED
   let place = p => {
      let start = recording[0].head;
      let x = p[0] - start[0], z = p[2] - start[2];
      let along = x * forward[0] + z * forward[2];
      return cg.add(anchor, [x - 2 * along * forward[0], p[1], z - 2 * along * forward[2]]);
   };

   // find the pose at song time t, blending between the two nearest frames
   let poseAt = t => {
      while (frameIndex < recording.length - 2 && recording[frameIndex + 1].t < t) {
         frameIndex++;
      }
      let a = recording[frameIndex], b = recording[frameIndex + 1];
      if (! b) {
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

    song.onended = () => {
      running = false;
      if (MODE == 'record') {
         save();
      }
   };

   // ANIMATION LOOP

   model.animate(() => {

      // LEFT TRIGGER STARTS THE SONG
      if (! running && clientState.button(clientID, 'left', 0)) {
         running = true;
         frameIndex = 0;
         if (MODE == 'record') recording = [];
         song.currentTime = 0;
         song.play().catch(err => {
            running = false;
            console.log('SONG WOULD NOT PLAY:', err);
         });
      }

      let pose = null;

      if (MODE == 'record') {
         let me = myPose();
         if (running && me.head) {
            recording.push({ t: song.currentTime, ...me });
         }
      } else if (recording.length > 0) {
         if (! running) {
            placeInFrontOfMe();
         }
         if (running) {
            pose = poseAt(song.currentTime);
         } else {
            pose = recording[0];
         }
      }

      for (let part in balls) {
         let ball = balls[part].identity();
         if (pose && pose[part]) {
            ball.move(place(pose[part]));
            if (part == 'head') {
               ball.scale(.12);
            } else {
               ball.scale(.07);
            }
         } else {
            ball.scale(0);   // hide
         }
      }
   });
}
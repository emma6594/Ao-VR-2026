
/*

    A virtual decoration of my dorm room, lined with the physical room.
    - 4 translucent walls, corner posts, and a floor built to help align with the physical room
    - Tilt left thumbstick to slide the room and the right thumbstick to rotate it until the virtual walls line up with the real ones
    - The ceiling is a night sky with twinkling stars and slowly glowing, turning nebulas
    - Drawing paper: bring a controller to the white paper, hold the trigger, and move to draw
       - Touch a color square under the paper and pull the trigger to change the ink color
       - Pick the pink square to use the eraser, then rub over a line to erase it --> it will erase the whole stroke
       - Touch the red square next to the paper and pull the trigger to clear the whole page
    - Building blocks: put a controller inside a block on the floor, hold the trigger to pick it up, and let go to place it
       - Blocks stay exactly where they are released, so they can be stacked into towers or left floating in the air

*/
import * as cg from "../render/core/cg.js"
import { joyStickState } from "../render/core/controllerInput.js";

// THUMBSTICKS SLIDE AND ROTATE THE ROOM
const ALIGN_WITH_STICK = true;
const TEST_COLORS = true;

export const init = async model => {

    // MY ROOM SIZE IN METERS
    const W = 5.86; // width
    const D = 6.81; // depth
    const H = 4.90; // height

    const room = model.add();
    const wall = c => {
        let wallColor;
        let wallOpacity;
        
        if (TEST_COLORS) {
            wallColor = c;
            wallOpacity = 0.6;
        }
        else{
            wallColor = 'white';
            wallOpacity = 0.3;
        }
        return room.add('square').color(wallColor).opacity(wallOpacity);
    }

    // COLORED TRANSLUCENT WALLS TO HELP LINE UP WITH WALLS OF ROOM
    wall('red'   ).move(0, H/2, -D/2).scale(W/2, H/2, 1);
    wall('blue'  ).move(0, H/2, D/2).turnY(Math.PI).scale(W/2, H/2, 1);
    wall('green' ).move(-W/2, H/2, 0).turnY(Math.PI/2).scale(D/2, H/2, 1);
    wall('yellow').move(W/2, H/2, 0).turnY(-Math.PI/2).scale(D/2, H/2, 1);

    // WHITE POSTS TO HELP LINE UP WITH ROOM'S CORNERS
    for (let x of [-W/2, W/2]){
        for (let z of [-D/2, D/2]){
            room.add('tubeY').move(x, H/2, z).scale(0.03, H/2, 0.03).color('white');
        }
    }
    // GRAY FLOOR
    room.add('square').move(0, 0.011, 0).turnX(-Math.PI/2).scale(W/2, D/2, 1).color(0.3, 0.3, 0.3);


    // ROOM ALIGNMENT
    let roomX = 0, roomZ = 0, roomAngle = 0;

    // TAKES HAND AND RETURNS THUMBSTICK'S POSITION AS [X, Y]
    const stick = hand => {
        let s = joyStickState && joyStickState[hand];
        if (!s){
            return [0, 0];
        }
        let v;
        
        if (Array.isArray(s)){
            v = [s[0] || 0, s[1] || 0];
        }
        else{
            v = [s.x || 0, s.y || 0];
        }

        let result = [];
        for (let i = 0; i < v.length; i++) {
            let a = v[i];

            if (Math.abs(a) < 0.15) {
                result.push(0);
            }
            else {
                result.push(a);
            }
        }
        return result;
    }

    // NIGHT SKY ON THE CEILING
    room.add('cube').move(0, H-0.15, 0).scale(W/2, 0.05, D/2).color(0.03, 0.03, 0.12).dull();
    
    // STARS: SMALL SPHERES ACROSS THE CEILING, EACH TWINKLING AT ITS OWN SPEED
    const stars = []
    for (let i = 0; i < 150; i++){
        let starColor;
        if (Math.random() < 0.8){
            starColor = [1, 1, 0.85];
        }
        else{
            starColor = [0.7, 0.85, 1];
        }
        stars.push({
            node: room.add('sphere'),
            x: (Math.random() - 0.5) * (W - 0.1), 
            z: (Math.random() - 0.5) * (D - 0.1),
            size: 0.006 + Math.random() * 0.014,
            speed: 1 + Math.random() * 3,
            phase: Math.random() * 2 * Math.PI,
            color: starColor, 
        });
    }

    // NEBULAS: BIG, FLAT, SEE-THROUGH COLORED CLOUDS THAT SLOWLY PULSE AND TURN
    const nebulaColors = [
        [0.2, 0.4, 1], // blue
        [0.6, 0.2, 0.9], // purple
        [1, 0.3, 0.7], // pink
        [0.2, 0.8, 0.9], // teal
        [0.5, 0.3, 1], // violet
    ];

    const nebulas = [];
    for (let i = 0; i < 7; i++){
        nebulas.push({
            node: room.add('sphere'),
            x: (Math.random() - 0.5) * (W - 1), 
            z: (Math.random() - 0.5) * (D - 1),
            sx: 0.4 + Math.random() * 0.5,
            sz: 0.3 + Math.random() * 0.4,
            angle: Math.random() * Math.PI,
            phase: Math.random() * 2 * Math.PI,
            color: nebulaColors[i % nebulaColors.length],
        });
    }
    
    // OBJECT HOLDING PAPER'S SETTINGS
    const paper = { x: 0, y: 1.3, z: -0.7, w: 0.25, h: 0.18 };

    const REACH_FRONT = 0.15; // pen draws when controller is up to 15 cm in front of the paper
    const REACH_BACK = 0.05;
    const INK_WIDTH = 0.003;
    const ERASER_RADIUS = 0.02;

    // WHITE PAPER
    model.add('square').move(paper.x, paper.y, paper.z).scale(paper.w, paper.h, 1).color(1, 1, 1);

    // CLEAR ALL RED BUTTON
    const clearPos = [paper.x + paper.w + 0.08, paper.y - paper.h + 0.04, paper.z];
    model.add('square').move(clearPos).scale(0.04).color(1, 0.2, 0.2);

    const inkColors = [
        [0, 0, 0], // black
        [0.9, 0.1, 0.1], //red 
        [1, 0.5, 0], // orange
        [1, 0.85, 0], // yellow
        [0.1, 0.7, 0.2], // green
        [0.1, 0.3, 1], // blue
        [0.6, 0.2, 0.8], // purple
    ]

    // PINK ERASER
    const ERASER = inkColors.length;
    const eraserColor = [1, 0.6, 0.75];

    // 8 SWATCHES FOR 7 COLORS AND 1 ERASER
    const swatches = [];
    const nSwatches = inkColors.length + 1;
    for (let i = 0; i < nSwatches; i++){
        let x = paper.x - paper.w + (i + 0.5) * (2 * paper.w / nSwatches);
        let pos = [x, paper.y - paper.h - 0.05, paper.z]
        swatches.push({pos: pos, node: model.add('square')});
    }
    let tool = 0; // currently selected swatch (0 = black)

    // SMALL DOT TO SHOW WHERE YOUR PEN WILL TOUCH
    const cursor = model.add('sphere');
    // KEEPS A VALUE WITHIN PAPER'S BORDER (BETWEEN lo AND hi)
    const border = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

    // RETURNS TRUE IF CONTROLLER POSITION IS CLOSE ENOUGH TO PAPER TO DRAW
    const onPaper = p => p[2] < paper.z + REACH_FRONT && p[2] > paper.z - REACH_BACK &&
                         Math.abs(p[0] - paper.x) < paper.w + 0.05 && Math.abs(p[1] - paper.y) < paper.h + 0.05;

    // TURNS CONTROLLER POSITION INTO A POINT ON THE PAPER
    const toPaper = p => [border(p[0], paper.x - paper.w, paper.x + paper.w), border(p[1], paper.y - paper.h, paper.y + paper.h), paper.z + 0.003];

    // LIST OF EVERY LINE ON THE PAPER
    let strokes = [];
    // LINE EACH HAND IS DRAWING RIGHT NOW
    let current = {left: null, right: null};
    // NUMBER OF STROKES THAT HAVE EVER BEEN MADE
    let strokeCount = 0;

    // CREATING A NEW STROKE
    const newStroke = () => {
        let z = paper.z + 0.003 + 0.0002 * (strokeCount % 100);
        let s = {pts: [], z: z,  color: inkColors[tool], name: 'stroke' + strokeCount++, node: null};
        strokes.push(s);
        return s;
    }

    // REDRAWS A STROKE AFTER A NEW POINT IS ADDED
    const updateStroke = s => {
        if (s.node){
            model.remove(s.node);
            s.node = null;
        }
        if (s.pts.length < 2){
            return;
        }
        clay.definePathsMesh(s.name, INK_WIDTH, [s.pts]);
        s.node = model.add(s.name).color(s.color);

    }

    // REMOVES STROKE FROM THE SCENE
    const removeStroke = s => {
        if (s.node){
            model.remove(s.node);
        }
        strokes = strokes.filter(t => t !== s);
    }

    // ERASE STROKES THAT PASS UNDER ERASER
    const eraseAt = q => {
        for (let s of strokes.slice()){
            if (s.pts.some(pt => Math.hypot(pt[0] - q[0], pt[1] - q[1]) < ERASER_RADIUS)){
                removeStroke(s);
            }
        }
    }

    // BUILDING BLOCKS
    const BLOCK = 0.04;
    const GRAB_RADIUS = 0.07;

    const pile = {x: 0.6, y: 0.012, z: -0.5};

    const blockColors = [
        [1, 0.4, 0.4], [1, 0.7, 0.3], [1, 0.95, 0.4], [0.5, 0.9, 0.5],
        [0.4, 0.75, 1], [0.7, 0.5, 1],
    ];
    const blocks = [];

    // ADDING BLOCK
    const addBlock = pos => blocks.push({
        pos: pos,
        color: blockColors[blocks.length % blockColors.length],
        node: model.add('cube'),
    });

    const NUM_BLOCKS = 22;

    // CREATING PILE OF BLOCKS IN STACKED 3 BY 3 LAYERS
    for (let k = 0; k < NUM_BLOCKS; k++){
        let layer = Math.floor(k / 9);
        let i = k % 3;
        let j = Math.floor(k / 3) % 3;
        addBlock([pile.x + (i - 1) * 0.1,
            pile.y + BLOCK + layer * (2 * BLOCK + 0.002),
            pile.z + (j - 1) * 0.1]);
    }
     
    // WHICH BLOCK EACH HAND IS HOLDING
    let heldBlock = {left: null, right: null};
    // KEEPS BLOCK FROM JUMPING TO HAND
    let grabOffset = {left: null, right: null};

    // FIND CLOSEST BLOCK TO HAND, IF ONE IS CLOSE ENOUGH TO GRAB
    const findBlock = p => {
        let best = null;
        let bestD = GRAB_RADIUS;
        for (let b of blocks){
            if (b === heldBlock.left || b === heldBlock.right){
                continue;
            }
            let d = cg.distance(p, b.pos);
            if (d < bestD){
                best = b;
                bestD = d;
            }
        }
        return best;
    }

    // CONTROLLER EVENTS SHARED BY THE PAPER AND THE BLOCKS
    inputEvents.onPress = hand => {
        let p = inputEvents.pos(hand);

        // CLEAR BUTTON
        if (cg.distance(p, clearPos) < 0.07){
            for (let s of strokes.slice()){
                removeStroke(s);
            }
            current.left = current.right = null;
            return;
        }

        // PALETTE OF COLORS
        for (let i = 0; i < swatches.length; i++){
            if (cg.distance(p, swatches[i].pos) < 0.04){
                tool = i;
                return;
            }
        }

        // BLOCKS: GRAB THE NEAREST ONE
        let b = findBlock(p);
        if (b){
            heldBlock[hand] = b;
            grabOffset[hand] = [b.pos[0] - p[0], b.pos[1] - p[1], b.pos[2] - p[2]]
            return;
        }
        
        // PAPER: IF CONTROLLER AT ERASER, ERASE, AND IF COLOR, DRAW
        if (onPaper(p)){
            if (tool == ERASER){
                eraseAt(toPaper(p));
            }
            else{
                current[hand] = newStroke();
                let q = toPaper(p);
                current[hand].pts.push([q[0], q[1], current[hand].z]);
            }
        }
    }

    inputEvents.onDrag = hand => {
        let p = inputEvents.pos(hand);

        // MOVING A BLOCK
        if (heldBlock[hand]){
            let o = grabOffset[hand];
            heldBlock[hand].pos = [p[0] + o[0], p[1] + o[1], p[2] + o[2]];
            return;
        }

        // DRAWING OR ERASING   
        if (! onPaper(p)){
            current[hand] = null;
            return;
        }
        let q = toPaper(p);

        if (tool == ERASER){
            eraseAt(q);
            return;
        }

        // IF NO STROKE YET, START ONE ON THE PAPER
        if (! current[hand]){
            current[hand] = newStroke();
        }
        let s = current[hand];
        let q2 = [q[0], q[1], s.z];
        if (s.pts.length == 0 || cg.distance(q2, s.pts[s.pts.length - 1]) > 0.002){
            s.pts.push(q2);
            updateStroke(s);
        }

    }

    // LETTING GO: BLOCK STAYS WHERE IT IS AND END DRAWING STROKE
    inputEvents.onRelease = hand => {
        current[hand] = null;
        heldBlock[hand] = null;
    }

    // ANIMATION LOOP
    model.animate (() => {
        let t = model.time;

        // ROOM ALIGNMENT WITH JOYSTICK
        if (ALIGN_WITH_STICK){
            let dt = Math.min(model.deltaTime, 0.1);
            let L = stick('left');
            let R = stick('right');
            roomX += 0.5 * dt * L[0];
            roomZ += 0.5 * dt * L[1];
            roomAngle += 0.4 * dt * R[0];
        }
        room.identity().move(roomX, 0, roomZ).turnY(roomAngle);
        
        // TWINKLING STARS  
        for (let s of stars){
            let twinkle = 0.6 + 0.4 * Math.sin(s.speed * t + s.phase);
            s.node.identity().move(s.x, H - 0.22, s.z).scale(s.size * twinkle).color(s.color);
        }

        // GLOWING NEBULAS 
        for (let n of nebulas){
            let glow = 0.45 + 0.15 * Math.sin(0.5 * t + n.phase);
            n.node.identity().move(n.x, H - 0.25, n.z).turnY(n.angle + 0.05 * t).scale(n.sx, 0.01, n.sz).color(n.color).opacity(glow);
        }

        // BLOCKS: HELD BLOCK GLOWS SLIGHTLY BRIGHTER
        for (let b of blocks){
            let isHeld = b === heldBlock.left || b === heldBlock.right;
            let c = isHeld ? b.color.map(v => Math.min(1, v + 0.2)) : b.color;
            b.node.identity().move(b.pos).scale(BLOCK).color(c);
        }

        // DRAW THE PALETTE, SELECTED SWATCH ENLARGES
        for (let i = 0; i < swatches.length; i++){
            let sw = swatches[i];
            let size = i == tool ? 0.03 : 0.02;
            sw.node.identity().move(sw.pos).scale(size).color(i == ERASER ? eraserColor : inkColors[i]);
        }

        // SHOW DOT WHERE PEN WOULD TOUCH THE PAPER IN THE COLOR AND ERASER SHOWS BIGGER PINK DOT
        let shown = false;
        for (let hand of ['right', 'left']){
            let p = inputEvents.pos(hand);
            if (p && onPaper(p)){
                if (tool == ERASER){
                    cursor.identity().move(toPaper(p)).scale(ERASER_RADIUS).color(eraserColor);
                }
                else{
                    cursor.identity().move(toPaper(p)).scale(0.006).color(inkColors[tool]);
                }
                shown = true;
                break;
            }
        }
        if (!shown){
            cursor.identity().scale(0);
        }
    });
};
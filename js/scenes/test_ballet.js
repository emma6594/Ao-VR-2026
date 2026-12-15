
import * as cg from "../render/core/cg.js";

export const init = async model => {

    let position = mat => {
        if (Array.isArray(mat)){
            return mat.slice(12, 15);
        } 
        else{
            return null;
        }
    };

    let headBall = model.add('sphere').color(.6, .9, .8);
    let leftHandBall = model.add('sphere');
    let rightHandBall = model.add('sphere');

    let lastLog = 0;

    model.animate(() => {
        let head = position(clientState.head(clientID));
        let left = null;
        let right = null;
        if(! clientState.isHand(clientID)) {
            left = position(clientState.hand(clientID, 'left'))
            right = position(clientState.hand(clientID, 'right'))
        }

        headBall.identity();
        let headMat = clientState.head(clientID);
        if (head && Array.isArray(headMat)) {
            let forward = [-headMat[8], -headMat[9], -headMat[10]];
            let front = cg.add(head, cg.scale(forward, .6));
            headBall.move(front).scale(0.05);
        }
        else{
            headBall.scale(0);
        }

        for (let [ball, hand] of [[leftHandBall, left], [rightHandBall, right]]) {
            ball.identity();
            if (!hand){
                ball.scale(0);
                continue;
            }
            ball.move(hand).scale(0.03);
            if (head && hand[1] > head[1]){
                ball.color(0.3, 1, 0.3);
            }
            else{
                ball.color(1, 1, 1);
            }
        }

        if (model.time - lastLog > 1){
            lastLog = model.time;
            console.log('head', head, 'left', left, 'right', right);
        }
    });

}
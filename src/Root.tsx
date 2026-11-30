import React from 'react';
import {Composition} from 'remotion';
import {MuslimFoodReels} from './MuslimFoodReels';
import {DURATION, FPS, H, W} from './timing';
import {TvorogReels, DURATION as TV_DURATION, FPS as TV_FPS, H as TV_H, W as TV_W} from './tvorog/TvorogReels';

export const RemotionRoot: React.FC = () => (
  <>
    <Composition id="MuslimFoodReels" component={MuslimFoodReels} durationInFrames={DURATION} fps={FPS} width={W} height={H} />
    <Composition id="TvorogReels" component={TvorogReels} durationInFrames={TV_DURATION} fps={TV_FPS} width={TV_W} height={TV_H} />
  </>
);

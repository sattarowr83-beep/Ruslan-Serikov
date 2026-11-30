import React from 'react';
import {Composition} from 'remotion';
import {MuslimFoodReels} from './MuslimFoodReels';
import {GLauncherReels} from './glauncher/GLauncherReels';
import {GLauncherReelsV2} from './glauncher/GLauncherReelsV2';
import {DURATION, FPS, H, W} from './timing';

export const RemotionRoot: React.FC = () => (
  <>
    <Composition
      id="MuslimFoodReels"
      component={MuslimFoodReels}
      durationInFrames={DURATION}
      fps={FPS}
      width={W}
      height={H}
    />
    <Composition
      id="GLauncherReels"
      component={GLauncherReels}
      durationInFrames={450}
      fps={30}
      width={1080}
      height={1920}
      defaultProps={{showSafe: false}}
    />
    <Composition
      id="GLauncherReelsV2"
      component={GLauncherReelsV2}
      durationInFrames={450}
      fps={30}
      width={1080}
      height={1920}
      defaultProps={{showSafe: false}}
    />
  </>
);

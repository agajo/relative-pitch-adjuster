import React from 'react';
import { Composition } from 'remotion';
import { Promo } from './Promo';
import timeline from './timeline.json';

export const Root: React.FC = () => (
  <Composition
    id="Promo"
    component={Promo}
    durationInFrames={timeline.fps * timeline.durationSec}
    fps={timeline.fps}
    width={1080}
    height={1920}
  />
);

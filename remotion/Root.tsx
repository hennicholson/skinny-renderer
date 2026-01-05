import React from 'react';
import { Composition } from 'remotion';

// This is a placeholder - the actual component is dynamically loaded
const Placeholder: React.FC = () => {
  return (
    <div style={{
      width: '100%',
      height: '100%',
      backgroundColor: '#0D0D0D',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      color: 'white',
      fontFamily: 'system-ui',
    }}>
      Loading...
    </div>
  );
};

export const RemotionRoot: React.FC = () => {
  return (
    <Composition
      id="SkinnyMotion"
      component={Placeholder}
      durationInFrames={150}
      fps={30}
      width={1920}
      height={1080}
    />
  );
};

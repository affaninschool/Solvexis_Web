import React from 'react';

interface SunStrideLogoProps {
  className?: string;
  size?: number | string;
  variant?: 'full' | 'symbol' | 'monochrome';
  darkTheme?: boolean;
  zoom?: number;
}

export const SunStrideLogo: React.FC<SunStrideLogoProps> = ({
  className = '',
  size = 38,
  darkTheme = false,
  zoom = 1,
}) => {
  const dimensionStyle: React.CSSProperties =
    typeof size === 'number'
      ? { height: size, width: 'auto', transform: zoom !== 1 ? `scale(${zoom})` : undefined }
      : { height: size, width: 'auto', transform: zoom !== 1 ? `scale(${zoom})` : undefined };

  return (
    <img
      src="/assets/aistudio/Solvexis_Smart_Eco_Station_eb894e2f.png"
      alt="Solvexis Smart Station Official Logo"
      style={dimensionStyle}
      className={`inline-block object-contain shrink-0 rounded-md transition-transform ${
        darkTheme
          ? 'drop-shadow-[0_2px_10px_rgba(255,180,46,0.25)]'
          : 'drop-shadow-xs'
      } ${className}`}
      loading="eager"
      decoding="async"
    />
  );
};

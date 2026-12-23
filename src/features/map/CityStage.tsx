import { memo } from 'react';

import { CITY_IMAGE, CITY_IMAGE_BLUR, CITY_LIGHTS, CITY_SHADES } from '@/constants/city.constants';
import { getAssetPath } from '@/lib/utils';
import type { MapBuildingId } from '@/types/map.types';

const centered = ([x, y, w, h]: readonly [number, number, number, number]) => ({
  left: `${x - w / 2}%`,
  top: `${y - h / 2}%`,
  width: `${w}%`,
  height: `${h}%`,
});

/** Fensterlichter an den Türmen, die an- und ausgehen. Feste Plätze, damit nichts springt. */
const WINDOWS = [
  [79.5, 22.6], [84.2, 27.9], [88.8, 24.1], [92.4, 31.2], [81.6, 32.4],
  [46.4, 22.8], [50.1, 26.4], [53.8, 21.2], [47.4, 28.6],
  [5.6, 53.2], [14.4, 56.8], [22.6, 50.6],
] as const;

const JETS = Array.from({ length: 12 }, (_, i) => ({ x: (i % 6) - 2.5, delay: -i * 0.125 }));

/** Unscharfe Fassung hinter der Karte: füllt breite Bildschirme links und rechts. */
export const CityBackdrop = memo(function CityBackdrop() {
  return (
    <div
      aria-hidden
      className="city-backdrop"
      style={{ backgroundImage: `url(${getAssetPath(CITY_IMAGE_BLUR)})` }}
    />
  );
});

/**
 * Das Gemälde mit seinem Leben: atmende Schilder, Fenster, Springbrunnen, Dunst. Rendert nur neu,
 * wenn ein Haus öffnet, nicht beim Einkommen jede Sekunde. Bei reduzierter Bewegung steht alles
 * (index.css).
 */
export const CityArt = memo(
  function CityArt({ locked }: { locked: readonly MapBuildingId[] }) {
    return (
      <div aria-hidden className="absolute inset-0 pointer-events-none">
        <div className="city-image" style={{ backgroundImage: `url(${getAssetPath(CITY_IMAGE)})` }} />

        {locked.map((id) => {
          const shade = CITY_SHADES[id];
          return shade && <span key={id} className="city-shade" style={centered(shade)} />;
        })}

        {CITY_LIGHTS.filter((light) => !locked.includes(light.id)).map((light) => (
          <span
            key={light.id}
            className={light.flicker ? 'city-light city-light-flicker' : 'city-light'}
            style={{
              ...centered(light.box),
              background: `radial-gradient(closest-side, ${light.color}, transparent)`,
              animationDuration: `${light.seconds}s`,
            }}
          />
        ))}

        {WINDOWS.map(([x, y], i) => (
          <span
            key={`${x}-${y}`}
            className="city-window"
            style={{ left: `${x}%`, top: `${y}%`, animationDelay: `${-i * 1.7}s`, animationDuration: `${6 + (i % 5) * 1.3}s` }}
          />
        ))}

        {JETS.map((jet) => (
          <span
            key={jet.delay}
            className="city-jet"
            style={{ ['--jet-x' as string]: `${jet.x * 9}px`, animationDelay: `${jet.delay}s` }}
          />
        ))}

        <span className="city-fog" style={{ top: '40%' }} />
        <span className="city-fog city-fog-back" style={{ top: '60%' }} />
      </div>
    );
  },
  (prev, next) => prev.locked.join() === next.locked.join(),
);

/**
 * Ref für offene Menüs und Auswahllisten (Portal neben `#root`). Radix blendet die App dahinter nur
 * per `aria-hidden` aus, ihre Knöpfe blieben für Screenreader fokussierbar; `inert` schließt das.
 */
export const inertAppWhileMounted = (node: HTMLElement | null) => {
  const root = document.getElementById('root')
  if (root) root.inert = node !== null
}

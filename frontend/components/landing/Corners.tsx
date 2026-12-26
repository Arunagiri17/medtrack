const CORNERS = ["top-0 left-0 border-t-4 border-l-4 rounded-tl-3xl", "top-0 right-0 border-t-4 border-r-4 rounded-tr-3xl", "bottom-0 left-0 border-b-4 border-l-4 rounded-bl-3xl", "right-0 bottom-0 border-r-4 border-b-4 rounded-br-3xl"];

/** The scanner's viewfinder. Fills its positioned parent. */
export function Corners() {
  return CORNERS.map((corner) => <span key={corner} className={`absolute size-12 border-white ${corner}`} />);
}

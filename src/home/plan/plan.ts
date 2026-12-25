import { has, layOut, northOf, openingsOf, parkingOf, parseDoors, parsePieces, scaleOf, scaleRect, turnOf } from "./geometry.ts";
import type { Listing, Piece, Plan, Room, RoomRecord, Template } from "./types.ts";

/** Fits a home's template to its size, with the furniture that the solver worked out for it. */
export function createPlan(home: Listing, template: Template, { pieces, doors }: RoomRecord): Plan {
  const scale = scaleOf(home, template);
  const rooms = template.rooms.map(([kind, ...rects]): Room => [kind, ...rects.map((r) => scaleRect(r, scale))]);
  const balcony = has(home, "balcony") && template.bal ? scaleRect(template.bal, scale) : null;
  const parking = parkingOf(home, template, scale[1]);
  const openings = openingsOf(home, template);
  if (doors) for (const [index, ...door] of parseDoors(doors)) openings[index] = door;
  const walls = layOut(rooms);
  const { turn, tall, extent } = turnOf(home, template, scale, walls.box, balcony, parking);
  return {
    ...walls,
    home,
    template,
    scale,
    rooms,
    openings,
    pieces: parsePieces(pieces).map(([kind, x, y, w, h, back]): Piece => [kind, x / 100, y / 100, w / 100, h / 100, back]),
    balcony,
    parking,
    turn,
    tall,
    extent,
    north: northOf(home, template, turn),
  };
}

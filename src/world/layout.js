// Where each station sits in the world and where the camera stands to look at it.
// anchor = centre of the set piece; cam / look are offsets from the anchor.
// Order and ids must match STATIONS in data/content.js.
const GAP = 78

// pull = how much further back the camera stands on portrait phones (0.55 = 55 % further).
// Keep it small for stations whose camera is already far out, or it ends up inside the previous station.
const L = (i, x, cam, look, fov = 44, pull = 0.55) => ({ anchor: [x, 0, -GAP * i], cam, look, fov, pull })

export const LAYOUT = [
  L(0, 0, [1.2, 3.1, 20.5], [0, 5.4, -4], 57), //               hero
  L(1, -9, [-5, 7.5, 31], [0, 6.6, 0]), //                      about
  L(2, 9, [-27, 9.5, 35], [10, 4.5, -2]), //                    exit10
  L(3, -9, [15, 11, 47], [4, 3, -2]), //                        marina
  L(4, 9, [33, 19, 68], [-3, 5, -12]), //                       airport
  L(5, -9, [20, 10, 40], [4, 6, 0]), //                         qiddiya
  L(6, 9, [-8, 13, 66], [0, 17, 0]), //                         zood
  L(7, -9, [15, 12, 64], [6, 20, 0], 56, 0.12), //                        cma (tall tower)
  L(8, 9, [-3, 8, 33], [1.2, 6, 0]), //                          drawings
  L(9, -9, [6, 10, 50], [2, 8, 0]), //                          titan (mirrored: card now on the right)
  L(10, 9, [-10, 9, 47], [-5, 6.5, 0]), //                      grasshopper (mirrored: card now on the left)
  L(11, -9, [9, 9, 33], [3, 4.5, 0]), //                        navis
  L(12, 9, [0, 6.5, 40], [0, 4, 0]), //                         web
  L(13, 0, [0, 14, 64], [0, 17, 0]), //                         contact
]

export const anchorOf = (i) => LAYOUT[i].anchor


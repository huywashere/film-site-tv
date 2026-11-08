import { describe, expect, it } from 'vitest';
import { findNextFocus, type FocusRect } from '../src/index';

const rect = (id: string, left: number, top: number, row: number): FocusRect => ({
  id,
  left,
  top,
  width: 120,
  height: 60,
  row,
});

describe('MovieDetail Spatial Navigation Ladder', () => {
  // Setup full MovieDetail navigation tree
  // Row 0: Back
  const back = rect('detail-back', 40, 40, 0);

  // Row 1: Actions
  const playBtn = rect('detail-play-primary', 40, 300, 1);
  const saveBtn = rect('detail-save', 200, 300, 1);

  // Row 2: Server tabs
  const serverTab1 = rect('source-kkphim-1', 40, 450, 2);
  const serverTab2 = rect('source-nguonc-1', 200, 450, 2);

  // Row 3: Episode row 1 (episodes 1-8)
  const ep1 = rect('detail-ep-1', 40, 560, 3);
  const ep2 = rect('detail-ep-2', 200, 560, 3);

  // Row 4: Episode row 2 (episodes 9-16)
  const ep9 = rect('detail-ep-9', 40, 680, 4);
  const ep10 = rect('detail-ep-10', 200, 680, 4);

  // Row 5: Cast & Crew (castRow = 3 + epRows = 3 + 2 = 5)
  const cast0 = rect('cast-0', 40, 800, 5);
  const cast1 = rect('cast-1', 200, 800, 5);
  const cast2 = rect('cast-2', 360, 800, 5);

  // Row 6: Related Movies (relatedRow = castRow + 1 = 6)
  const rel0 = rect('related-movie-1', 40, 1000, 6);
  const rel1 = rect('related-movie-2', 240, 1000, 6);

  const allElements = [
    back,
    playBtn,
    saveBtn,
    serverTab1,
    serverTab2,
    ep1,
    ep2,
    ep9,
    ep10,
    cast0,
    cast1,
    cast2,
    rel0,
    rel1,
  ];

  it('navigates cleanly down through Back -> Play -> Server -> Episodes -> Cast -> Related', () => {
    // Row 0 -> Row 1
    const nextFromBack = findNextFocus(back, allElements, 'down');
    expect(nextFromBack?.id).toBe('detail-play-primary');

    // Row 1 -> Row 2
    const nextFromPlay = findNextFocus(playBtn, allElements, 'down');
    expect(nextFromPlay?.id).toBe('source-kkphim-1');

    // Row 2 -> Row 3
    const nextFromServer = findNextFocus(serverTab1, allElements, 'down');
    expect(nextFromServer?.id).toBe('detail-ep-1');

    // Row 3 -> Row 4
    const nextFromEp1 = findNextFocus(ep1, allElements, 'down');
    expect(nextFromEp1?.id).toBe('detail-ep-9');

    // Row 4 -> Row 5 (Cast & Crew)
    const nextFromEp9 = findNextFocus(ep9, allElements, 'down');
    expect(nextFromEp9?.id).toBe('cast-0');

    // Row 5 -> Row 6 (Related Movies)
    const nextFromCast = findNextFocus(cast0, allElements, 'down');
    expect(nextFromCast?.id).toBe('related-movie-1');
  });

  it('navigates cleanly up through Related -> Cast -> Episodes -> Server -> Play -> Back', () => {
    // Row 6 -> Row 5 (Cast & Crew)
    const nextFromRel = findNextFocus(rel0, allElements, 'up');
    expect(nextFromRel?.id).toBe('cast-0');

    // Row 5 -> Row 4 (Episodes)
    const nextFromCast = findNextFocus(cast0, allElements, 'up');
    expect(nextFromCast?.id).toBe('detail-ep-9');

    // Row 4 -> Row 3
    const nextFromEp9 = findNextFocus(ep9, allElements, 'up');
    expect(nextFromEp9?.id).toBe('detail-ep-1');

    // Row 3 -> Row 2
    const nextFromEp1 = findNextFocus(ep1, allElements, 'up');
    expect(nextFromEp1?.id).toBe('source-kkphim-1');

    // Row 2 -> Row 1
    const nextFromServer = findNextFocus(serverTab1, allElements, 'up');
    expect(nextFromServer?.id).toBe('detail-play-primary');

    // Row 1 -> Row 0
    const nextFromPlay = findNextFocus(playBtn, allElements, 'up');
    expect(nextFromPlay?.id).toBe('detail-back');
  });

  it('cycles horizontally within Cast & Crew rail without leaving the row', () => {
    const moveRight = findNextFocus(cast0, allElements, 'right');
    expect(moveRight?.id).toBe('cast-1');

    const moveRightAgain = findNextFocus(cast1, allElements, 'right');
    expect(moveRightAgain?.id).toBe('cast-2');

    const moveLeft = findNextFocus(cast2, allElements, 'left');
    expect(moveLeft?.id).toBe('cast-1');
  });

  it('cycles horizontally within More Like This rail without leaving the row', () => {
    const moveRight = findNextFocus(rel0, allElements, 'right');
    expect(moveRight?.id).toBe('related-movie-2');

    const moveLeft = findNextFocus(rel1, allElements, 'left');
    expect(moveLeft?.id).toBe('related-movie-1');
  });

  it('handles movies with 0 episodes without focus trap (Row 2 jumps directly to Row 3 Cast)', () => {
    const castNoEp = rect('cast-0', 40, 600, 3);
    const relNoEp = rect('related-1', 40, 800, 4);
    const elementsNoEp = [back, playBtn, serverTab1, castNoEp, relNoEp];

    const nextFromServer = findNextFocus(serverTab1, elementsNoEp, 'down');
    expect(nextFromServer?.id).toBe('cast-0');

    const nextFromCast = findNextFocus(castNoEp, elementsNoEp, 'up');
    expect(nextFromCast?.id).toBe('source-kkphim-1');
  });
});

/** What Dibber understands in a grid puzzle, as the learner calls it. */
export const SKILLS = {
  'forward()': 'one square ahead',
  'left()': 'quarter turn left, on the spot',
  'right()': 'quarter turn right, on the spot',
  'plant()': 'plants a seed where it stands',
  'on_spot()': 'is it on a marked spot?',
  'blocked()': 'is a rock or the edge just ahead?',
} as const;
export type Skill = keyof typeof SKILLS;

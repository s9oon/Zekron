// Backend's local view of the types shared with the frontend.
// Type-only, so this is erased at runtime and needs no shared/ copy in the image.
export type {
  Clip,
  ClipRequest,
  Answer,
  AnswerReveal,
  GuessInput,
  GuessOutcome,
} from '../../shared/types.ts';

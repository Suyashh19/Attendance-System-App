import {
  DEFAULT_REVIEW_STATE,
  parseReviewState,
  REVIEW_COOLDOWN_MS,
  REVIEW_MILESTONE_COUNT,
  shouldPromptForReview,
} from '../services/storeReview';

describe('storeReview helpers', () => {
  it('defaults safely on missing or corrupt stored values', () => {
    expect(parseReviewState(null)).toEqual(DEFAULT_REVIEW_STATE);
    expect(parseReviewState('')).toEqual(DEFAULT_REVIEW_STATE);
    expect(parseReviewState('{invalid json')).toEqual(DEFAULT_REVIEW_STATE);
    expect(parseReviewState('42')).toEqual(DEFAULT_REVIEW_STATE);
  });

  it('parses valid persisted state and clamps negative counts', () => {
    expect(
      parseReviewState(
        JSON.stringify({ successCount: 4, lastPromptedAt: 1700000000000, optedOut: false })
      )
    ).toEqual({
      successCount: 4,
      lastPromptedAt: 1700000000000,
      optedOut: false,
    });

    expect(
      parseReviewState(JSON.stringify({ successCount: -3, lastPromptedAt: 'bad', optedOut: 1 }))
    ).toEqual({
      successCount: 0,
      lastPromptedAt: null,
      optedOut: true,
    });
  });

  it('prompts only after milestone is reached and respects opt-out and 90-day cooldown', () => {
    const now = 1_750_000_000_000;

    expect(
      shouldPromptForReview({ successCount: REVIEW_MILESTONE_COUNT - 1, lastPromptedAt: null, optedOut: false }, now)
    ).toBe(false);

    expect(
      shouldPromptForReview({ successCount: REVIEW_MILESTONE_COUNT, lastPromptedAt: null, optedOut: false }, now)
    ).toBe(true);

    expect(
      shouldPromptForReview({ successCount: 10, lastPromptedAt: null, optedOut: true }, now)
    ).toBe(false);

    expect(
      shouldPromptForReview(
        { successCount: 10, lastPromptedAt: now - REVIEW_COOLDOWN_MS + 1000, optedOut: false },
        now
      )
    ).toBe(false);

    expect(
      shouldPromptForReview(
        { successCount: 10, lastPromptedAt: now - REVIEW_COOLDOWN_MS, optedOut: false },
        now
      )
    ).toBe(true);
  });
});

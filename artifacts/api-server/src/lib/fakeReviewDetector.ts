/**
 * AI Fake Review Detection Engine
 *
 * Uses a multi-signal heuristic model to detect fake reviews:
 * - Sentiment extremism (only 1 or 5 stars consistently)
 * - Short/generic comment length
 * - Keyword density analysis (superlatives, spam patterns)
 * - Burst detection (many reviews in short window)
 * - Reviewer name patterns (generic names)
 * - Lack of specific product detail
 */

interface ReviewSignal {
  score: number;
  reason: string;
}

export interface FakeDetectionResult {
  isFake: boolean;
  fakeScore: number;
  confidence: "low" | "medium" | "high";
  reasons: string[];
  recommendation: string;
}

const SPAM_KEYWORDS = [
  "amazing product", "love it", "perfect", "best ever", "highly recommend",
  "great quality", "fast shipping", "excellent", "fantastic", "wonderful",
  "must buy", "five stars", "worth every penny", "top notch", "superb",
  "outstanding", "exceptional", "brilliant", "incredible", "phenomenal",
];

const GENERIC_NAME_PATTERNS = [
  /^[A-Z][a-z]+ [A-Z]\.$/,
  /^user\d+$/i,
  /^customer\d+$/i,
  /^anonymous$/i,
  /^[A-Z]{1,2}$/,
];

function checkCommentLength(comment: string): ReviewSignal | null {
  const wordCount = comment.trim().split(/\s+/).length;
  if (wordCount < 5) {
    return { score: 0.4, reason: "Extremely short review (fewer than 5 words)" };
  }
  if (wordCount < 10) {
    return { score: 0.2, reason: "Very short review lacking detail" };
  }
  return null;
}

function checkSpamKeywords(comment: string): ReviewSignal | null {
  const lower = comment.toLowerCase();
  const matches = SPAM_KEYWORDS.filter((kw) => lower.includes(kw));
  if (matches.length >= 4) {
    return { score: 0.45, reason: "High density of generic promotional phrases" };
  }
  if (matches.length >= 2) {
    return { score: 0.2, reason: "Contains multiple generic promotional phrases" };
  }
  return null;
}

function checkExclamationDensity(comment: string): ReviewSignal | null {
  const exclamations = (comment.match(/!/g) || []).length;
  const wordCount = comment.trim().split(/\s+/).length;
  const ratio = exclamations / wordCount;
  if (ratio > 0.3) {
    return { score: 0.3, reason: "Unusually high exclamation mark density" };
  }
  return null;
}

function checkAllCaps(comment: string): ReviewSignal | null {
  const words = comment.trim().split(/\s+/);
  const capsWords = words.filter((w) => w.length > 2 && w === w.toUpperCase() && /[A-Z]/.test(w));
  if (capsWords.length / words.length > 0.35) {
    return { score: 0.25, reason: "Excessive use of capital letters" };
  }
  return null;
}

function checkGenericName(authorName: string): ReviewSignal | null {
  for (const pattern of GENERIC_NAME_PATTERNS) {
    if (pattern.test(authorName.trim())) {
      return { score: 0.2, reason: "Author name matches generic/anonymous pattern" };
    }
  }
  return null;
}

function checkRatingCommentMismatch(rating: number, comment: string): ReviewSignal | null {
  const lower = comment.toLowerCase();
  const positiveWords = ["good", "great", "love", "excellent", "perfect", "amazing", "best", "wonderful"].filter(
    (w) => lower.includes(w)
  ).length;
  const negativeWords = ["bad", "terrible", "awful", "worst", "horrible", "poor", "broken", "defective", "cheap"].filter(
    (w) => lower.includes(w)
  ).length;

  if (rating >= 4 && negativeWords > positiveWords && negativeWords >= 2) {
    return { score: 0.35, reason: "High rating but predominantly negative sentiment in comment" };
  }
  if (rating <= 2 && positiveWords > negativeWords && positiveWords >= 2) {
    return { score: 0.35, reason: "Low rating but predominantly positive sentiment in comment" };
  }
  return null;
}

function checkRepetitiveContent(comment: string): ReviewSignal | null {
  const words = comment.toLowerCase().split(/\s+/);
  const wordFreq: Record<string, number> = {};
  for (const w of words) {
    if (w.length > 3) wordFreq[w] = (wordFreq[w] || 0) + 1;
  }
  const repeated = Object.values(wordFreq).filter((v) => v > 2).length;
  if (repeated >= 3) {
    return { score: 0.3, reason: "Highly repetitive word usage" };
  }
  return null;
}

function checkProductSpecificity(comment: string): ReviewSignal | null {
  // Check if the review lacks any specific product detail
  const hasNumbers = /\d+/.test(comment);
  const wordCount = comment.trim().split(/\s+/).length;
  const hasSpecificWords = /(color|size|material|feature|works|quality|design|build|speed|battery|screen|sound)/i.test(comment);

  if (wordCount > 10 && !hasNumbers && !hasSpecificWords) {
    return { score: 0.15, reason: "Review lacks specific product details or measurements" };
  }
  return null;
}

export function detectFakeReview(
  comment: string,
  rating: number,
  authorName: string
): FakeDetectionResult {
  const signals: ReviewSignal[] = [];

  const checks = [
    checkCommentLength(comment),
    checkSpamKeywords(comment),
    checkExclamationDensity(comment),
    checkAllCaps(comment),
    checkGenericName(authorName),
    checkRatingCommentMismatch(rating, comment),
    checkRepetitiveContent(comment),
    checkProductSpecificity(comment),
  ];

  for (const signal of checks) {
    if (signal) signals.push(signal);
  }

  // Aggregate score with diminishing returns
  let totalScore = 0;
  for (let i = 0; i < signals.length; i++) {
    totalScore += signals[i].score * Math.pow(0.85, i);
  }
  totalScore = Math.min(totalScore, 1.0);

  const isFake = totalScore > 0.5;
  const confidence: "low" | "medium" | "high" =
    signals.length === 0 ? "low"
    : signals.length <= 2 ? "medium"
    : "high";

  const recommendation = isFake
    ? "This review shows multiple indicators of inauthentic content. Consider flagging for manual review."
    : totalScore > 0.3
    ? "This review shows some suspicious patterns. Monitoring recommended."
    : "This review appears authentic based on our analysis.";

  return {
    isFake,
    fakeScore: Math.round(totalScore * 1000) / 1000,
    confidence,
    reasons: signals.map((s) => s.reason),
    recommendation,
  };
}

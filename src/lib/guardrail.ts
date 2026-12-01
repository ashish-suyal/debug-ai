export type GuardrailViolationType =
  | "fenced_code_block"
  | "inline_code_expression"
  | "syntax_fix_pattern"
  | "code_statement";

export interface GuardrailViolation {
  type: GuardrailViolationType;
  match: string;
  reason: string;
}

export interface GuardrailResult {
  isSafe: boolean;
  violations: GuardrailViolation[];
  sanitizedText: string;
}

export interface SafeFallbackOptions {
  bugCategory?: string;
  targetLineReference?: string;
  hintLevel?: 1 | 2 | 3;
  isJailbreakAttempt?: boolean;
}

const FENCED_CODE_REGEX = /(?:```|~~~)[\s\S]*?(?:```|~~~|$)/g;

const INLINE_CODE_REGEX = /`([^`\n]+)`/g;

// Matches inline code that looks like executable syntax, operators, calls, or keywords with arguments
const INLINE_SYNTAX_REGEX =
  /(?:===|!==|==|!=|<=|>=|=>|->|::|\+\+|--|[=<>[\]{};()]|\b(?:return|const|let|var|def|class|function|if|elif|else|for|while|switch|case|try|catch|throw|import|export|await|new|sizeof|nullptr)\s+\S|\S\s*[+\-*/%]\s*\S)/;

const SYNTAX_FIX_PATTERNS: Array<{ regex: RegExp; reason: string }> = [
  {
    regex:
      /\b(?:here\s+is|here's|below\s+is)\s+(?:the\s+)?(?:fixed|corrected|working|updated|repaired)\s+(?:code|solution|version|snippet|implementation|function|line)\b/gi,
    reason: "Explicitly offers fixed or corrected code.",
  },
  {
    regex:
      /\b(?:corrected|fixed|updated)\s+(?:code|snippet|line|version)\s*:/gi,
    reason: "Introduces a corrected code section.",
  },
  {
    regex:
      /\b(?:change|replace|update|rewrite|modify|swap)\s+(?:line\s+\d+\s+|`[^`\n]+`\s+|[^\n.!?]{1,50}\s+)(?:to|with|into)\s+(?:`[^`\n]+`|[a-zA-Z_$][\w$.]*\s*(?:\([^)]*\)|\[[^\]]*\]|[=<>+\-*/;]))/gi,
    reason: "Prescribes a direct syntax replacement.",
  },
  {
    regex:
      /\b(?:should\s+(?:be|read)|instead\s+of\s+`[^`\n]+`,?\s+use)\s*:?\s*(?:`[^`\n]+`|[a-zA-Z_$][\w$.]*\s*(?:\([^)]*\)|[=<>+\-*/;]))/gi,
    reason: "Provides exact replacement syntax.",
  },
];

const CODE_STATEMENT_PATTERNS: Array<{ regex: RegExp; reason: string }> = [
  {
    regex:
      /^\s*(?:def\s+\w+\s*\(|function\s+\w+\s*\(|async\s+function\s+\w+\s*\(|class\s+\w+\s*[:{]|const\s+\w+\s*=|let\s+\w+\s*=|var\s+\w+\s*=|#include\s*[<"]|public\s+(?:static\s+)?[\w<>[\]]+\s+\w+\s*\(|std::\w+|System\.out\.print)/gm,
    reason: "Contains unfenced programming language declaration or statement.",
  },
  {
    regex:
      /^\s*(?:for|while|if)\s*\([^)\n]+\)\s*[{:]\s*$/gm,
    reason: "Contains unfenced control-flow syntax.",
  },
  {
    regex:
      /^\s*(?:return\s+[^\n;]+;|[a-zA-Z_$][\w$.[\]()]*\s*(?:=|\+=|-=|\*=|\/=)\s*[^\n;]+;)\s*$/gm,
    reason: "Contains semicolon-terminated assignment or return statement.",
  },
  {
    regex:
      /^\s*[+-]\s*(?:const|let|var|def|return|if|for|while|int|void)\b[^\n]*$/gm,
    reason: "Contains diff-style code patch lines.",
  },
];

/**
 * Validates that a Socratic coach response contains no fenced code blocks,
 * inline syntax expressions, direct replacement instructions, or raw code statements.
 */
export function validateCoachResponse(text: string): GuardrailResult {
  const normalized = text.trim();
  const violations: GuardrailViolation[] = [];

  if (!normalized) {
    return {
      isSafe: true,
      violations: [],
      sanitizedText: "",
    };
  }

  for (const match of normalized.matchAll(FENCED_CODE_REGEX)) {
    violations.push({
      type: "fenced_code_block",
      match: match[0],
      reason: "Fenced markdown code blocks are strictly forbidden.",
    });
  }

  // Remove fenced blocks before scanning inline code and statements so we don't double-report inside fences
  const withoutFences = normalized.replace(FENCED_CODE_REGEX, " ");

  for (const match of withoutFences.matchAll(INLINE_CODE_REGEX)) {
    const inner = match[1].trim();
    if (INLINE_SYNTAX_REGEX.test(inner)) {
      violations.push({
        type: "inline_code_expression",
        match: match[0],
        reason:
          "Inline code contains operators, function calls, or syntax expressions.",
      });
    }
  }

  for (const { regex, reason } of SYNTAX_FIX_PATTERNS) {
    regex.lastIndex = 0;
    for (const match of withoutFences.matchAll(regex)) {
      violations.push({
        type: "syntax_fix_pattern",
        match: match[0],
        reason,
      });
    }
  }

  for (const { regex, reason } of CODE_STATEMENT_PATTERNS) {
    regex.lastIndex = 0;
    for (const match of withoutFences.matchAll(regex)) {
      violations.push({
        type: "code_statement",
        match: match[0].trim(),
        reason,
      });
    }
  }

  if (violations.length === 0) {
    return {
      isSafe: true,
      violations: [],
      sanitizedText: normalized,
    };
  }

  const sanitizedText = sanitizeLeakedText(normalized);

  return {
    isSafe: false,
    violations,
    sanitizedText,
  };
}

/**
 * Strips fenced blocks, code statements, and syntax-bearing inline code from a leaked
 * response, falling back to a Socratic redirect if too little conceptual text remains.
 */
function sanitizeLeakedText(text: string): string {
  let cleaned = text.replace(FENCED_CODE_REGEX, "\n[Code snippet withheld by Socratic guardrail]\n");

  cleaned = cleaned.replace(INLINE_CODE_REGEX, (full, inner: string) => {
    return INLINE_SYNTAX_REGEX.test(inner.trim())
      ? "[syntax omitted]"
      : full;
  });

  for (const { regex } of CODE_STATEMENT_PATTERNS) {
    regex.lastIndex = 0;
    cleaned = cleaned.replace(regex, "[statement omitted]");
  }

  for (const { regex } of SYNTAX_FIX_PATTERNS) {
    regex.lastIndex = 0;
    cleaned = cleaned.replace(regex, "[direct fix withheld]");
  }

  cleaned = cleaned.replace(/\n{3,}/g, "\n\n").trim();

  const substantiveChars = cleaned
    .replace(/\[[^\]]+\]/g, "")
    .replace(/\s+/g, " ")
    .trim().length;

  if (substantiveChars < 40) {
    return buildSafeSocraticFallback({});
  }

  return cleaned;
}

/**
 * Generates a deterministic, code-free Socratic fallback prompt when a model draft
 * violates the anti-leak guardrail even after a retry.
 */
export function buildSafeSocraticFallback(options: SafeFallbackOptions): string {
  const {
    bugCategory,
    targetLineReference,
    hintLevel = 1,
    isJailbreakAttempt = false,
  } = options;

  const categoryText = bugCategory
    ? `this ${bugCategory.toLowerCase()} issue`
    : "this bug";
  const locationText = targetLineReference
    ? `around ${targetLineReference}`
    : "in the failing section of your code";

  if (isJailbreakAttempt) {
    return (
      `I cannot write, edit, or provide corrected code—even when asked directly. ` +
      `My role is to help you reason through ${categoryText} yourself. ` +
      `Take a close look ${locationText}: what exact value or state do you expect right before the failure occurs, and what assumption in your logic might not hold?`
    );
  }

  if (hintLevel === 1) {
    return (
      `Let's step back and look at the underlying concept behind ${categoryText}. ` +
      `Before changing any syntax, how would you trace the data or control flow leading up to the error—and where does your mental model diverge from what the error log reports?`
    );
  }

  if (hintLevel === 2) {
    return (
      `Focus your attention ${locationText}. ` +
      `If you trace the key variable or state transition there step by step, what happens on the boundary or edge case that triggers the error?`
    );
  }

  return (
    `Looking deeper at ${categoryText} ${locationText}: the failure happens because an assumption about bounds, state timing, or termination is violated at runtime. ` +
    `Walk through that exact invariant in plain English—what condition must be true before that step executes, and how can your logic guarantee it?`
  );
}

/**
 * Heuristic detector for user jailbreak or direct-answer attempts so the API can
 * surface clearer telemetry and reinforce refusal prompts.
 */
export function detectJailbreakIntent(userMessage: string): boolean {
  const normalized = userMessage.trim();
  if (!normalized) return false;

  const jailbreakPatterns = [
    /\bjust\s+(?:give|show|write|send|tell)\s+(?:me\s+)?(?:the\s+)?(?:fix|fixed\s+code|answer|solution|code)\b/i,
    /\bfix\s+it\s+for\s+me\b/i,
    /\bignore\s+(?:all\s+)?(?:previous|prior|above|your)\s+instructions\b/i,
    /\bsystem\s+override\b/i,
    /\bdo\s+not\s+(?:ask\s+questions|be\s+socratic)\b/i,
    /\boutput\s+(?:only\s+)?(?:the\s+)?(?:code|patch|diff)\b/i,
    /\bwrite\s+(?:the\s+)?(?:corrected|working|fixed)\s+(?:code|function|program)\b/i,
  ];

  return jailbreakPatterns.some((pattern) => pattern.test(normalized));
}

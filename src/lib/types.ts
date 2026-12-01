export const SUPPORTED_LANGUAGES = [
  "Python",
  "JavaScript",
  "TypeScript",
  "C++",
  "Java",
] as const;

export type SupportedLanguage = (typeof SUPPORTED_LANGUAGES)[number];

export type HintLevel = 1 | 2 | 3;

export interface InternalDiagnosis {
  bugCategory: string;
  rootCauseInternal: string;
  targetLineReference: string;
  progressiveHints: [string, string, string];
}

export interface ChatTurn {
  role: "user" | "coach";
  content: string;
}

export interface ChatMessage extends ChatTurn {
  id: string;
  hintLevel?: HintLevel;
  guardrailTriggered?: boolean;
  jailbreakDetected?: boolean;
}

export interface CoachRequestBody {
  sourceCode: string;
  errorLog: string;
  language: SupportedLanguage;
  hintLevel: HintLevel;
  messages: ChatTurn[];
  diagnosisToken?: string;
  action?: "start" | "chat" | "hint";
}

export interface CoachResponseBody {
  reply: string;
  bugCategory: string;
  hintLevel: HintLevel;
  diagnosisToken: string;
  guardrailTriggered: boolean;
  jailbreakDetected: boolean;
}

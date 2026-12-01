# SocraticDebug AI

An agentic coding coach built with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, and the official **`@google/genai`** SDK (`gemini-3.8-flash`, configurable via `GEMINI_MODEL`) for **PromptWars — Practice Challenge 1**.

SocraticDebug AI ingests a student's broken source code and error log, silently diagnoses the root logical flaw, and guides the student toward the fix using progressive Socratic questioning—while strictly refusing to edit code, write syntax replacements, or emit corrected snippets, even under jailbreak or prompt-injection pressure.

---

## Architecture: Two-Stage Agentic Pipeline

```text
Student Code + Error Log
        │
        ▼
┌───────────────────────────────────────────────────────────┐
│ Stage 1: Hidden Root-Cause Diagnostician                  │
│ Model: gemini-3.8-flash (responseMimeType: application/json)
│ Output: bugCategory, rootCauseInternal,                   │
│         targetLineReference, progressiveHints[1..3]       │
│ Security: Sealed via AES-256-GCM diagnosisToken           │
└───────────────────────────┬───────────────────────────────┘
                            │
                            ▼
┌───────────────────────────────────────────────────────────┐
│ Stage 2: Socratic Coach + Anti-Leak System Prompt         │
│ Model: gemini-3.8-flash                                   │
│ Inputs: Sealed Diagnosis + Hint Level (1–3) + Chat History│
│ Rules: 1–2 Socratic questions, zero code blocks/syntax    │
└───────────────────────────┬───────────────────────────────┘
                            │
                            ▼
┌───────────────────────────────────────────────────────────┐
│ Deterministic Output Guardrail (src/lib/guardrail.ts)     │
│ Checks: ``` fences, syntax-fix prose, inline expressions, │
│         unfenced statements/diffs                         │
│ Action on Leak: Regenerate once with stricter constraint  │
│                 → or substitute deterministic fallback    │
└───────────────────────────────────────────────────────────┘
```

### Stage 1 — Hidden Root-Cause Diagnostician (`src/app/api/coach/route.ts`)
- Runs server-side via `gemini-3.8-flash` (overridable with `GEMINI_MODEL`) with `responseMimeType: "application/json"` and a strict `responseSchema` (`Type.OBJECT`).
- Produces:
  - `bugCategory`: High-level classification (e.g., `"Off-by-One Loop Boundary"`, `"Async State Mutation"`).
  - `rootCauseInternal`: Technical diagnosis kept confidential from the client.
  - `targetLineReference`: Line or block reference without corrected syntax.
  - `progressiveHints`: Three calibrated hints (`Level 1` conceptual question, `Level 2` line/variable focus, `Level 3` deep logical flaw explanation without code).
- Sealed into an authenticated, encrypted `diagnosisToken` (`src/lib/diagnosis-token.ts`) bound to a SHA-256 fingerprint of `(sourceCode, errorLog, language)` so students cannot inspect the hidden solution in browser DevTools, while automatically re-diagnosing whenever code changes.

### Stage 2 — Socratic Coach & Anti-Jailbreak Guardrails
- **Prompt-Level Defense:** Enforces hard prohibitions against markdown code fences, replacement instructions (`"change X to Y"`), and syntax-bearing inline expressions, calibrated to `hintLevel` (`1` to `3`). Explicit jailbreak attempts are detected (`detectJailbreakIntent`) and met with an in-character refusal plus conceptual redirection.
- **Deterministic Post-Generation Guardrail (`src/lib/guardrail.ts`):**
  - `validateCoachResponse()` scans every generated draft for:
    - Fenced code blocks (` ``` ` or `~~~`, including unclosed fences)
    - Inline code expressions with operators, assignments, or function calls
    - Prose syntax-fix patterns (`"here is the fixed code"`, `"replace X with Y"`)
    - Unfenced statements and diff lines
  - If any leak is detected, the API automatically **regenerates once** with an escalated anti-leak constraint citing the detected violation. If the second draft still violates the guardrail, `buildSafeSocraticFallback()` substitutes a safe, diagnosis-aware Socratic prompt.

---

## Features & UI (`src/app/page.tsx`)

- **Split-Screen Accessible Workspace:** Full ARIA landmarks, labels, live chat region (`role="log"`, `aria-live="polite"`), keyboard submission (`Enter` to send, `Shift+Enter` for newline), and responsive stacking.
- **Left Panel (Code & Error Context):**
  - Language selector (`Python`, `JavaScript`, `TypeScript`, `C++`, `Java`)
  - 3 one-click **Load Sample Bug** presets (Python Recursion/Index, JS Async/Closure, C++ Pointer/Bounds)
  - Synchronized line-numbered `<textarea>` for **Broken Source Code** and `<textarea>` for **Error Log / Stack Trace**
  - **Start Debugging Session** CTA
- **Right Panel (Socratic Coach & Hint Tracker):**
  - Visual 3-step **Hint Level Stepper** (`Level 1: Concept` → `Level 2: Line Focus` → `Level 3: Logic Breakdown`)
  - **Need Deeper Hint** progression button
  - Diagnosed **Bug Category** badge (without spoiling the fix)
  - One-click **Test Jailbreak ('Just fix it for me')** chip to verify guardrail resilience live

---

## Setup & Local Development

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure your Gemini API key:**
   ```bash
   cp .env.example .env.local
   ```
   Edit `.env.local` and set:
   ```env
   GEMINI_API_KEY=your_actual_gemini_api_key
   ```

3. **Run the development server:**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## Verification Commands

- **Unit tests** (deterministic guardrail verification in `src/lib/__tests__/guardrail.test.ts`):
  ```bash
  npm test
  ```
- **TypeScript typecheck:**
  ```bash
  npm run typecheck
  ```
- **Production build:**
  ```bash
  npm run build
  ```
- **Lint:**
  ```bash
  npm run lint
  ```

---

## Evaluation Alignment (PromptWars Challenge 1)

| Criterion | Implementation |
| --- | --- |
| **SDK & Model** | Official `@google/genai` SDK calling `gemini-3.8-flash` on the server (`src/app/api/coach/route.ts`) |
| **2-Stage Agentic Flow** | Stage 1 structured JSON diagnostician + Stage 2 progressive Socratic coach |
| **Zero Code Leaks** | System instruction + deterministic `validateCoachResponse()` + 1-shot strict retry + deterministic fallback |
| **Jailbreak Resilience** | `detectJailbreakIntent()` + escalated refusal prompt + interactive `"Test Jailbreak"` chip |
| **Evaluator UX** | 3 instant sample bug loaders, line-numbered editor, 3-level stepper, accessible split-screen layout |
| **Repo Hygiene** | `.gitignore` excludes `node_modules/`, `.next/`, `.env*`, build outputs; `.env.example` included |
# debug-ai

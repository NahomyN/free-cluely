// src/types/solutions.ts
//
// Phase 1.5: legacy ProblemStatementData kept temporarily so Solutions.tsx
// type-checks. Phase 3.4 rewrites that file and drops this. SynthesisResult
// is a placeholder for the Phase 2 CasePanel response shape.

export interface ProblemStatementData {
  problem_statement: string
  input_format: {
    description: string
    parameters: any[]
  }
  output_format: {
    description: string
    type: string
    subtype: string
  }
  complexity: {
    time: string
    space: string
  }
  test_cases: any[]
  validation_type: string
  difficulty: string
}

export interface SynthesisResult {
  // To be defined in Phase 2.
}

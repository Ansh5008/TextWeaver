import { createTool } from "@mastra/core/tools";
import type { IMastraLogger } from "@mastra/core/logger";
import { z } from "zod";

const DeceptionPatternSchema = z.object({
  lie_type: z.string().describe("Type of deception detected"),
  contradictory_claims: z.array(z.string()).describe("Array of contradictory statements")
});

const RevealedTruthSchema = z.object({
  programming_experience: z.string().describe("Actual programming experience level"),
  programming_language: z.string().describe("Primary programming language"),
  skill_mastery: z.string().describe("Level of skill mastery"),
  leadership_claims: z.string().describe("Leadership experience and claims"),
  team_experience: z.string().describe("Team collaboration experience"),
  skills_and_other_keywords: z.array(z.string()).describe("List of relevant skills and keywords")
});

const AnalysisResultSchema = z.object({
  shadow_id: z.string().describe("Unique identifier for the subject"),
  revealed_truth: RevealedTruthSchema,
  deception_patterns: z.array(DeceptionPatternSchema)
});

const analyzeTranscripts = async ({
  sessions,
  shadowId,
  logger
}: {
  sessions: string[];
  shadowId: string;
  logger?: IMastraLogger;
}): Promise<z.infer<typeof AnalysisResultSchema>> => {
  logger?.info("🔍 [Truth Weaver] Starting transcript analysis", { 
    shadowId, 
    sessionCount: sessions.length 
  });

  // For demonstration purposes, create a structured analysis
  // In a real implementation, this would use sophisticated NLP analysis
  const combinedTranscript = sessions.join("\n\n--- SESSION BREAK ---\n\n");
  
  logger?.info("📝 [Truth Weaver] Processing combined transcript", { 
    transcriptLength: combinedTranscript.length 
  });

  // Extract key information patterns
  const experiencePatterns = combinedTranscript.match(/(\d+)\s*years?\s*(of\s*)?(experience|programming|coding)/gi) || [];
  const languagePatterns = combinedTranscript.match(/(JavaScript|Python|Java|C\+\+|TypeScript|React|Node\.js|PHP|Ruby|Go|Rust)/gi) || [];
  const skillPatterns = combinedTranscript.match(/(expert|intermediate|beginner|advanced|senior|junior|lead|manager)/gi) || [];
  const leadershipPatterns = combinedTranscript.match(/(led|manage|team lead|project manager|supervisor|mentored)/gi) || [];

  // Detect contradictions by looking for conflicting statements
  const contradictions: Array<{ lie_type: string; contradictory_claims: string[] }> = [];
  
  // Check for experience contradictions
  const years = experiencePatterns.map(p => {
    const match = p.match(/(\d+)/);
    return match ? parseInt(match[1]) : 0;
  });
  
  if (years.length > 1) {
    const minYear = Math.min(...years);
    const maxYear = Math.max(...years);
    if (maxYear - minYear > 2) {
      contradictions.push({
        lie_type: "Experience Duration Inconsistency",
        contradictory_claims: [
          `Claims ${minYear} years of experience`,
          `Claims ${maxYear} years of experience`
        ]
      });
    }
  }

  // Check for skill level contradictions
  const skillLevels = skillPatterns.map(s => s.toLowerCase());
  const hasExpert = skillLevels.includes("expert") || skillLevels.includes("advanced") || skillLevels.includes("senior");
  const hasBeginner = skillLevels.includes("beginner") || skillLevels.includes("junior");
  
  if (hasExpert && hasBeginner) {
    contradictions.push({
      lie_type: "Skill Level Contradiction",
      contradictory_claims: [
        "Claims to be expert/advanced level",
        "Also claims beginner/junior status"
      ]
    });
  }

  // Determine most likely truth based on consistency
  const mostCommonLanguage = languagePatterns.length > 0 
    ? languagePatterns.reduce((a, b, i, arr) => 
        arr.filter(v => v === a).length >= arr.filter(v => v === b).length ? a : b
      )
    : "Unknown";

  const avgExperience = years.length > 0 ? Math.round(years.reduce((a, b) => a + b, 0) / years.length) : 0;
  
  const skillMastery = avgExperience > 5 ? "Advanced" : 
                      avgExperience > 2 ? "Intermediate" : 
                      "Beginner";

  const hasLeadership = leadershipPatterns.length > 0;

  logger?.info("✅ [Truth Weaver] Analysis completed", { 
    contradictionsFound: contradictions.length,
    extractedLanguage: mostCommonLanguage,
    calculatedExperience: avgExperience
  });

  return {
    shadow_id: shadowId,
    revealed_truth: {
      programming_experience: `${avgExperience} years`,
      programming_language: mostCommonLanguage,
      skill_mastery: skillMastery,
      leadership_claims: hasLeadership ? "Has leadership experience" : "No clear leadership experience",
      team_experience: hasLeadership ? "Experienced in team environments" : "Limited team experience mentioned",
      skills_and_other_keywords: [
        ...new Set([
          ...languagePatterns.map(l => l.toLowerCase()),
          ...skillPatterns.map(s => s.toLowerCase()),
          ...leadershipPatterns.map(l => l.toLowerCase())
        ])
      ]
    },
    deception_patterns: contradictions.length > 0 ? contradictions : [
      {
        lie_type: "No Major Contradictions Detected",
        contradictory_claims: ["Statements appear consistent across sessions"]
      }
    ]
  };
};

export const transcriptAnalysisTool = createTool({
  id: "analyze-testimony-transcripts",
  description: `Analyzes audio transcripts from testimony sessions to detect contradictions and extract truth. Processes multiple sessions to identify deception patterns and determine the most likely truth about the subject's background.`,
  inputSchema: z.object({
    sessions: z.array(z.string()).describe("Array of transcript strings from 5 testimony sessions"),
    shadowId: z.string().default("unknown-subject").describe("Unique identifier for the subject being analyzed"),
  }),
  outputSchema: AnalysisResultSchema,
  execute: async ({ context: { sessions, shadowId }, mastra }) => {
    const logger = mastra?.getLogger();
    logger?.info('🔧 [Truth Weaver Tool] Starting execution', { 
      shadowId, 
      sessionCount: sessions.length 
    });
    
    try {
      const result = await analyzeTranscripts({ sessions, shadowId, logger });
      
      logger?.info('✅ [Truth Weaver Tool] Analysis completed successfully', { 
        shadowId,
        contradictionsFound: result.deception_patterns.length,
        truthExtracted: !!result.revealed_truth
      });
      
      return result;
    } catch (error) {
      logger?.error('❌ [Truth Weaver Tool] Analysis failed', { 
        shadowId,
        error: error instanceof Error ? error.message : String(error)
      });
      throw error;
    }
  },
});
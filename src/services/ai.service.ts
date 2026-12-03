import { DEFAULT_LLM_MODEL } from '../infrastructure/llm/config/models';
import { entryAnalysisSchema } from '../validators/entryAnalysis.validator';
import { achievementRegenerateResponseSchema } from '../validators/achievement.validator';

import { SYSTEM_PROMPT } from '../infrastructure/llm/prompts/systemPrompt';
import { OUTPUT_PROMPT } from '../infrastructure/llm/prompts/outputPrompt';
import { REGENERATE_ACHIEVEMENT_PROMPT } from '../infrastructure/llm/prompts/regenerateAchievementPrompt';

import { llmService } from '../infrastructure/llm/llm.service';

interface AnalyzeWorkEntryInput {
  jobRole: string;
  professionalLevel: string | null;
  industry: string | null;
  jobContent: string;
  tools: string[];
}

interface RegenerateAchievementInput {
  jobRole: string;
  professionalLevel: string | null;
  industry: string | null;
  jobContent: string;
  tools: string[];
  currentStatement: string;
  currentSkills: string[];
  feedback: string;
}

function parseJsonResponse(content: string): unknown {
  const rawContent = content.trim();

  try {
    return JSON.parse(rawContent);
  } catch {
    const jsonMatch = rawContent.match(/\{[\s\S]*\}/);

    if (!jsonMatch) {
      throw new Error('LLM returned invalid JSON');
    }

    return JSON.parse(jsonMatch[0]);
  }
}

export const aiService = {
  async analyzeWorkEntry(input: AnalyzeWorkEntryInput) {
    const userPrompt = `
      ${OUTPUT_PROMPT}

      Job Role: ${input.jobRole}
      Professional Level: ${input.professionalLevel ?? 'Not specified'}
      Industry: ${input.industry ?? 'Not specified'}

      Work Description:
      ${input.jobContent}

      Tools Used:
      ${input.tools.join(', ')}
    `;

    const response = await llmService.generate({
      providerModel: DEFAULT_LLM_MODEL,
      systemPrompt: SYSTEM_PROMPT,
      userPrompt,
      temperature: 0.2,
      maxTokens: 1500,
      format: 'json',
    });

    const parsed = entryAnalysisSchema.parse(
      parseJsonResponse(response.content)
    );

    return {
      ...parsed,
      provider: response.provider,
      model: response.model,
      usage: response.usage,
      costUsd: response.costUsd ?? 0,
    };
  },

  async regenerateAchievement(input: RegenerateAchievementInput) {
    const userPrompt = `
      ### PROFESSIONAL CONTEXT

      Job Role: ${input.jobRole}
      Professional Level: ${input.professionalLevel ?? 'Not specified'}
      Industry: ${input.industry ?? 'Not specified'}

      ### ORIGINAL WORK ENTRY

      ${input.jobContent}

      ### TOOLS USED

      ${input.tools.join(', ') || 'Not specified'}

      ### CURRENT ACHIEVEMENT

      ${input.currentStatement}

      ### CURRENT SKILLS

      ${input.currentSkills.join(', ') || 'Not specified'}

      ### USER FEEDBACK

      ${input.feedback}

      Improve the current achievement based on the user's feedback.
      Use the original work entry as the factual source.
    `;

    const response = await llmService.generate({
      providerModel: DEFAULT_LLM_MODEL,
      systemPrompt: REGENERATE_ACHIEVEMENT_PROMPT,
      userPrompt,
      temperature: 0.2,
      maxTokens: 1000,
      format: 'json',
    });

    const parsed = achievementRegenerateResponseSchema.parse(
      parseJsonResponse(response.content)
    );

    return {
      ...parsed,
      provider: response.provider,
      model: response.model,
      usage: response.usage,
      costUsd: response.costUsd ?? 0,
    };
  },
};





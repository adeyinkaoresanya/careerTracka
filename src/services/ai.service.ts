// 


import { DEFAULT_LLM_MODEL } from '../infrastructure/llm/config/models';
import { entryAnalysisSchema } from '../validators/entryAnalysis.validator';
import { SYSTEM_PROMPT } from '../infrastructure/llm/prompts/systemPrompt';
import { OUTPUT_PROMPT } from '../infrastructure/llm/prompts/outputPrompt';
import { llmService } from '../infrastructure/llm/llm.service';

interface AnalyzeWorkEntryInput {
  jobRole: string;
  professionalLevel: string | null;
  industry: string | null;
  jobContent: string;
  tools: string[];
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

    let parsedPayload: unknown;
    const rawContent = response.content.trim();

    try {
      parsedPayload = JSON.parse(rawContent);
    } catch {
      const jsonMatch = rawContent.match(/\{[\s\S]*\}/);

      if (!jsonMatch) {
        throw new Error('LLM returned invalid JSON for work-entry analysis');
      }

      parsedPayload = JSON.parse(jsonMatch[0]);
    }

    const parsed = entryAnalysisSchema.parse(parsedPayload);

    return {
      ...parsed,
      provider: response.provider,
      model: response.model,
      usage: response.usage,
      costUsd: response.costUsd ?? 0,
    };
  },
};
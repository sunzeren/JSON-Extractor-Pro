import { GoogleGenAI } from "@google/genai";

export const repairJsonWithGemini = async (brokenJson: string): Promise<string> => {
  const apiKey = process.env.API_KEY;
  if (!apiKey) {
    throw new Error("API_KEY not found in environment variables.");
  }

  const ai = new GoogleGenAI({ apiKey });
  
  const prompt = `
    I have a broken or malformed JSON string extracted from a log file. 
    Please repair it into valid JSON.
    
    Rules:
    1. Output ONLY the valid JSON string. No markdown, no explanations.
    2. Fix missing quotes, trailing commas, Python-style Booleans (True->true, None->null).
    3. If it is cut off, try to close it reasonably.
    
    Broken JSON:
    ${brokenJson}
  `;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
      config: {
        maxOutputTokens: 8192,
        temperature: 0.1, // Low temperature for deterministic output
      }
    });

    let text = response.text || "";
    // Clean up potential markdown code blocks if the model ignores instruction
    text = text.replace(/```json/g, '').replace(/```/g, '').trim();
    return text;
  } catch (error) {
    console.error("Gemini Repair Error:", error);
    throw new Error("AI 修复失败，请检查网络或 API Key。");
  }
};

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/

import { GoogleGenAI } from "@google/genai";
import { AnalysisResult, GeneratedImage } from "../types";

export const generateInfographic = async (query: string): Promise<GeneratedImage> => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

  const prompt = `
Создай визуально насыщенное изображение на тему: "${query}"

ВАЖНЫЕ СТИЛИСТИЧЕСКИЕ ПРАВИЛА:
- Это должна быть схема, инфографика или детальная визуализация, НО С МИНИМУМОМ ТЕКСТА на самом изображении.
- Сосредоточься на эстетике: драматичное освещение, глубокие цвета, кинематографическая композиция.
- Представь это как концепт-арт для научного журнала или высокобюджетного фильма.
- Изображение должно быть атмосферным и захватывающим.
- Если тема научная (например, бактериофаг), изобрази структуру детально и реалистично.

Сгенерируй потрясающий визуал, который передает суть темы через образы, а не слова.`;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash-image',
      contents: prompt,
      config: {
        imageConfig: {
          aspectRatio: '16:9',
        },
      },
    });

    // Extract Image
    let imageBase64: string | undefined;
    let mimeType = 'image/png';

    const parts = response.candidates?.[0]?.content?.parts;
    
    if (parts) {
      for (const part of parts) {
        if (part.inlineData) {
            imageBase64 = part.inlineData.data;
            mimeType = part.inlineData.mimeType || 'image/png';
            break;
        }
      }
    }

    if (!imageBase64) {
      throw new Error("Не удалось сгенерировать изображение.");
    }

    const groundingUrls: Array<{ title: string; uri: string }> = [];
    return {
      base64: imageBase64,
      mimeType,
      groundingUrls
    };

  } catch (error) {
    console.error("Image Generation Error:", error);
    throw error;
  }
};

export const analyzeImageRegions = async (query: string, imageBase64: string): Promise<AnalysisResult> => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

  const prompt = `
Проанализируй это изображение на тему "${query}" и выдели интересные области для аннотаций.
Используй Google Search, чтобы проверить факты, статистику и найти надежные источники.

ОБЯЗАТЕЛЬНО ИСПОЛЬЗУЙ РУССКИЙ ЯЗЫК ДЛЯ ВСЕХ ПОЛЕЙ.

Выдели 4-6 ключевых визуальных зон. Для каждой зоны подготовь данные виджета.

ПРАВИЛА КОНТЕНТА:
- **БОГАТЫЕ ОПИСАНИЯ:** Не пиши короткие фразы. Описания должны быть 2-3 предложениями, образовательными и увлекательными. Объясни, *почему* эта часть важна.
- **ИКОНКИ:** "icon" должен быть ОДНИМ подходящим эмодзи.
- **ТОН:** Научный, футуристичный, но доступный.
- **ЯЗЫК:** Весь текст в JSON должен быть на РУССКОМ.

Форматы на выбор:
- "compact": Стандартная карточка.
- "stats": Для числовых данных или фактов.
- "detailed": Подробное объяснение главного объекта.

Структура сегмента:
- "label": Название (1-4 слова на русском)
- "format": "compact" | "stats" | "detailed"
- "description": Текст на русском (30-50 слов).
- "category": "concept" | "data" | "process" | "structure"
- "icon": Эмодзи (например, 🧬, ⚡, 🌌).
- "stats": Массив фактов (для stats/detailed) { "label": "название на русском", "value": "значение" }
- "sourceUrl": URL из Wikipedia или образовательного ресурса.
- "bounds": { "x": 0-100, "y": 0-100, "width": 0-100, "height": 0-100 }

Смешивай форматы. Убедись, что "bounds" точно указывают на элементы изображения.

Верни только валидный JSON:
{
  "segments": [ ... ]
}
`;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash', 
      contents: [
        {
          role: 'user',
          parts: [
            { text: prompt },
            {
              inlineData: {
                mimeType: 'image/png',
                data: imageBase64,
              },
            },
          ],
        },
      ],
      config: {
          tools: [{ googleSearch: {} }]
      }
    });

    const text = response.text;
    if (!text) throw new Error("Анализ не получен");

    const cleanText = text.replace(/```json/g, '').replace(/```/g, '').trim();
    return JSON.parse(cleanText) as AnalysisResult;

  } catch (error) {
    console.error("Image Analysis Error:", error);
    throw error;
  }
};
